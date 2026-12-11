import * as THREE from 'three';
import type { ArmPoseTarget, FingerAngles, HandShapePose, SignPoseSample } from './signPoses';

export interface ArmKinematicsSnapshot {
  side: 'left' | 'right';
  shoulderPos: [number, number, number];
  elbowPos: [number, number, number];
  wristPos: [number, number, number];
  palmCenter: [number, number, number];
  palmNormal: [number, number, number];
  thumbPoints: [number, number, number][];
  fingerPoints: [number, number, number][][]; // 4 dedos x 4 pontos [mcp, pip, dip, tip]
}

export interface HandPhysicsState {
  initialized: boolean;
  lastSignId: string;
  leftWrist: THREE.Vector3;
  leftVel: THREE.Vector3;
  leftQuat: THREE.Quaternion;
  leftShape: HandShapePose;
  rightWrist: THREE.Vector3;
  rightVel: THREE.Vector3;
  rightQuat: THREE.Quaternion;
  rightShape: HandShapePose;
  outputPose: SignPoseSample;
}

const UPPER_LEN = 0.26;
const FORE_LEN = 0.245;
const SHOULDER_RIGHT = new THREE.Vector3(-0.188, 1.27, 0.008);
const SHOULDER_LEFT = new THREE.Vector3(0.188, 1.27, 0.008);

interface FingerGeom {
  baseX: number;
  baseY: number;
  radius: number;
  l1: number;
  l2: number;
  l3: number;
}

const FINGER_GEOMS: readonly FingerGeom[] = [
  { baseX: 0.0235, baseY: 0.082, radius: 0.0089, l1: 0.033, l2: 0.023, l3: 0.017 }, // index
  { baseX: 0.0078, baseY: 0.085, radius: 0.0091, l1: 0.037, l2: 0.026, l3: 0.018 }, // middle
  { baseX: -0.0085, baseY: 0.083, radius: 0.0087, l1: 0.033, l2: 0.023, l3: 0.016 }, // ring
  { baseX: -0.0245, baseY: 0.079, radius: 0.0079, l1: 0.026, l2: 0.018, l3: 0.014 }, // pinky
];

const FINGER_KEYS = ['index', 'middle', 'ring', 'pinky'] as const;

function cloneFinger(f: FingerAngles): FingerAngles {
  return { mcp: f.mcp, pip: f.pip, dip: f.dip, spread: f.spread ?? 0 };
}

function cloneShape(s: HandShapePose): HandShapePose {
  return {
    id: s.id,
    legenda: s.legenda,
    thumbForward: s.thumbForward,
    thumbTwist: s.thumbTwist,
    thumbSplay: s.thumbSplay,
    thumbCurl: s.thumbCurl,
    index: cloneFinger(s.index),
    middle: cloneFinger(s.middle),
    ring: cloneFinger(s.ring),
    pinky: cloneFinger(s.pinky),
  };
}

function copyFingerInto(dst: FingerAngles, src: FingerAngles) {
  dst.mcp = src.mcp;
  dst.pip = src.pip;
  dst.dip = src.dip;
  dst.spread = src.spread ?? 0;
}

function copyShapeInto(dst: HandShapePose, src: HandShapePose) {
  dst.id = src.id;
  dst.legenda = src.legenda;
  dst.thumbForward = src.thumbForward;
  dst.thumbTwist = src.thumbTwist;
  dst.thumbSplay = src.thumbSplay;
  dst.thumbCurl = src.thumbCurl;
  copyFingerInto(dst.index, src.index);
  copyFingerInto(dst.middle, src.middle);
  copyFingerInto(dst.ring, src.ring);
  copyFingerInto(dst.pinky, src.pinky);
}

function dampFinger(dst: FingerAngles, target: FingerAngles, alpha: number) {
  dst.mcp += (target.mcp - dst.mcp) * alpha;
  dst.pip += (target.pip - dst.pip) * alpha;
  dst.dip += (target.dip - dst.dip) * alpha;
  const ds = dst.spread ?? 0;
  const ts = target.spread ?? 0;
  dst.spread = ds + (ts - ds) * alpha;
}

function dampShape(dst: HandShapePose, target: HandShapePose, alpha: number) {
  dst.id = target.id;
  dst.legenda = target.legenda;
  dst.thumbForward += (target.thumbForward - dst.thumbForward) * alpha;
  dst.thumbTwist += (target.thumbTwist - dst.thumbTwist) * alpha;
  dst.thumbSplay += (target.thumbSplay - dst.thumbSplay) * alpha;
  dst.thumbCurl += (target.thumbCurl - dst.thumbCurl) * alpha;
  dampFinger(dst.index, target.index, alpha);
  dampFinger(dst.middle, target.middle, alpha);
  dampFinger(dst.ring, target.ring, alpha);
  dampFinger(dst.pinky, target.pinky, alpha);
}

export function createHandPhysicsState(initialPose?: SignPoseSample): HandPhysicsState {
  const emptyShape = cloneShape(
    initialPose?.rightArm.handShape ?? {
      id: 'RELAXED',
      legenda: '',
      thumbForward: 0.3,
      thumbTwist: 0.45,
      thumbSplay: 0.28,
      thumbCurl: 0.28,
      index: { mcp: 0.28, pip: 0.36, dip: 0.22, spread: 0.04 },
      middle: { mcp: 0.32, pip: 0.4, dip: 0.24, spread: 0 },
      ring: { mcp: 0.36, pip: 0.44, dip: 0.26, spread: -0.04 },
      pinky: { mcp: 0.4, pip: 0.46, dip: 0.28, spread: -0.08 },
    }
  );
  const leftShape = cloneShape(initialPose?.leftArm.handShape ?? emptyShape);
  const rightShape = cloneShape(initialPose?.rightArm.handShape ?? emptyShape);

  const state: HandPhysicsState = {
    initialized: false,
    lastSignId: '',
    leftWrist: new THREE.Vector3(...(initialPose?.leftArm.wristPos ?? [0.21, 0.94, 0.08])),
    leftVel: new THREE.Vector3(),
    leftQuat: new THREE.Quaternion(...(initialPose?.leftArm.handQuat ?? [0, 0, 0, 1])),
    leftShape,
    rightWrist: new THREE.Vector3(...(initialPose?.rightArm.wristPos ?? [-0.21, 0.94, 0.08])),
    rightVel: new THREE.Vector3(),
    rightQuat: new THREE.Quaternion(...(initialPose?.rightArm.handQuat ?? [0, 0, 0, 1])),
    rightShape,
    outputPose: {
      stepIdx: initialPose?.stepIdx ?? 0,
      localT: initialPose?.localT ?? 0,
      leftArm: {
        wristPos: [0.21, 0.94, 0.08],
        handQuat: [0, 0, 0, 1],
        handShape: leftShape,
      },
      rightArm: {
        wristPos: [-0.21, 0.94, 0.08],
        handQuat: [0, 0, 0, 1],
        handShape: rightShape,
      },
      headPitch: initialPose?.headPitch ?? 0,
      headYaw: initialPose?.headYaw ?? 0,
      eyebrowLift: initialPose?.eyebrowLift ?? 0,
      smileAmount: initialPose?.smileAmount ?? 0.65,
      fingerLegend: initialPose?.fingerLegend ?? '',
      trajectoryPoints: initialPose?.trajectoryPoints ?? [],
      trajectoryColor: initialPose?.trajectoryColor ?? 0x38bdf8,
    },
  };

  if (initialPose) {
    resetHandPhysics(state, initialPose);
  }
  return state;
}

export function resetHandPhysics(state: HandPhysicsState, pose: SignPoseSample, signId = '') {
  state.initialized = true;
  if (signId) state.lastSignId = signId;
  state.leftWrist.set(...pose.leftArm.wristPos);
  state.leftVel.set(0, 0, 0);
  state.leftQuat.set(...pose.leftArm.handQuat).normalize();
  copyShapeInto(state.leftShape, pose.leftArm.handShape);

  state.rightWrist.set(...pose.rightArm.wristPos);
  state.rightVel.set(0, 0, 0);
  state.rightQuat.set(...pose.rightArm.handQuat).normalize();
  copyShapeInto(state.rightShape, pose.rightArm.handShape);
}

// --- Cinemática local pré-alocada para autocolisão dos dedos/palma ---
const _eul = new THREE.Euler();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _pBase = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _dVec = new THREE.Vector3();

// Pontos locais de cada mão (4 dedos x 4 juntas + polegar x 4 juntas)
interface LocalHandPoints {
  thumb: THREE.Vector3[]; // base, mid, tipBase, tipEnd
  fingers: THREE.Vector3[][]; // 4 x [mcp, pip, dip, tipEnd]
}

function makeLocalHandPoints(): LocalHandPoints {
  return {
    thumb: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    fingers: Array.from({ length: 4 }, () => [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]),
  };
}

const _localL = makeLocalHandPoints();
const _localR = makeLocalHandPoints();

function computeLocalHandPoints(shape: HandShapePose, side: 'left' | 'right', out: LocalHandPoints) {
  const thumbSide = side === 'right' ? 1 : -1;

  // Polegar (YXZ)
  out.thumb[0].set(thumbSide * 0.031, 0.024, 0.009);
  _eul.set(shape.thumbForward, -thumbSide * shape.thumbTwist, -thumbSide * shape.thumbSplay, 'YXZ');
  _qA.setFromEuler(_eul);

  _p1.set(0, 0.028, 0).applyQuaternion(_qA).add(out.thumb[0]);
  out.thumb[1].copy(_p1);

  _eul.set(shape.thumbCurl * 0.65, 0, 0, 'XYZ');
  _qB.setFromEuler(_eul);
  _qB.premultiply(_qA);
  _p2.set(0, 0.024, 0).applyQuaternion(_qB).add(out.thumb[1]);
  out.thumb[2].copy(_p2);

  _eul.set(shape.thumbCurl * 0.78, 0, 0, 'XYZ');
  _qC.setFromEuler(_eul);
  _qC.premultiply(_qB);
  _p3.set(0, 0.018, 0).applyQuaternion(_qC).add(out.thumb[2]);
  out.thumb[3].copy(_p3);

  // 4 dedos (XYZ)
  for (let i = 0; i < 4; i++) {
    const g = FINGER_GEOMS[i];
    const f = shape[FINGER_KEYS[i]];
    const pts = out.fingers[i];

    pts[0].set(thumbSide * g.baseX, g.baseY, 0.002);
    _eul.set(f.mcp, 0, (f.spread ?? 0) * thumbSide, 'XYZ');
    _qA.setFromEuler(_eul);
    _p1.set(0, g.l1, 0).applyQuaternion(_qA).add(pts[0]);
    pts[1].copy(_p1);

    _eul.set(f.pip, 0, 0, 'XYZ');
    _qB.setFromEuler(_eul);
    _qB.premultiply(_qA);
    _p2.set(0, g.l2, 0).applyQuaternion(_qB).add(pts[1]);
    pts[2].copy(_p2);

    _eul.set(f.dip, 0, 0, 'XYZ');
    _qC.setFromEuler(_eul);
    _qC.premultiply(_qB);
    _p3.set(0, g.l3, 0).applyQuaternion(_qC).add(pts[2]);
    pts[3].copy(_p3);
  }
}

/**
 * Física intra-manual: impede que o polegar ou os 4 dedos atravessem a caixa da palma
 * ou penetrem uns nos outros durante transições rápidas e gestos fechados.
 */
function solveIntraHandCollision(shape: HandShapePose, side: 'left' | 'right', scratch: LocalHandPoints) {
  const thumbSide = side === 'right' ? 1 : -1;

  for (let iter = 0; iter < 3; iter++) {
    computeLocalHandPoints(shape, side, scratch);

    // 1. Polegar vs Palma (RoundedBox 0.07 x 0.08 x 0.025 em y=0.042, chanfro 0.0115 + eminência tenar)
    for (let ti = 1; ti <= 3; ti++) {
      const tp = scratch.thumb[ti];
      const rThumb = ti === 1 ? 0.0108 : ti === 2 ? 0.0098 : 0.009;
      // ti=1 (metacarpo) emerge naturalmente da borda tenar (x*thumbSide ~ 0.02..0.035); só bloqueia se invadir o miolo da palma
      const xLimit = ti === 1 ? 0.022 : 0.035 + rThumb * 0.6;
      const inPalmX = ti === 1 ? tp.x * thumbSide < xLimit && tp.x * thumbSide > -0.036 : Math.abs(tp.x) <= xLimit;
      if (tp.y >= 0.004 - rThumb * 0.5 && tp.y <= 0.082 + rThumb * 0.6 && inPalmX) {
        const dxEdge = Math.max(0, Math.abs(tp.x) - 0.0235);
        const dyEdge = Math.max(0, Math.abs(tp.y - 0.042) - 0.0285);
        const bevelSq = 0.0115 * 0.0115 - dxEdge * dxEdge - dyEdge * dyEdge;
        const boxFrontZ = bevelSq > 0 ? 0.001 + Math.sqrt(bevelSq) : 0.001;
        const thenarFrontZ =
          ti >= 2 && tp.y > 0.012 && tp.y < 0.048 && tp.x * thumbSide > 0.005 && tp.x * thumbSide < 0.033
            ? 0.0155
            : 0;
        const palmZ = Math.max(boxFrontZ, thenarFrontZ);
        const minFrontZ = palmZ + rThumb * (ti === 1 ? 0.65 : 0.92);
        if (tp.z > -0.011 && tp.z < minFrontZ) {
          const pen = minFrontZ - tp.z;
          // Na ordem YXZ, avanço em +Z escala com cos(thumbTwist); reduzir twist alto evita dobrar o polegar rumo ao punho
          const fwdGain = Math.max(0.25, Math.cos(shape.thumbTwist));
          shape.thumbForward = THREE.MathUtils.clamp(
            shape.thumbForward + pen * 16 * fwdGain,
            -0.35,
            1.08
          );
          if (shape.thumbTwist > 0.45) {
            shape.thumbTwist = Math.max(
              0.2,
              shape.thumbTwist - pen * 8 * Math.sin(shape.thumbTwist)
            );
          }
          if (ti >= 2 && shape.thumbCurl > 0.35) {
            shape.thumbCurl = Math.max(0.15, shape.thumbCurl - pen * 6);
          }
        }
      }
    }

    // 2. 4 Dedos vs Palma
    for (let i = 0; i < 4; i++) {
      const g = FINGER_GEOMS[i];
      const f = shape[FINGER_KEYS[i]];
      const pts = scratch.fingers[i];
      for (let j = 1; j <= 3; j++) {
        const fp = pts[j];
        const rF = g.radius * (j === 1 ? 0.96 : j === 2 ? 0.9 : 0.84);
        if (fp.y < 0.080 && fp.y > 0.004 && Math.abs(fp.x) < 0.037 + rF) {
          const minFrontZ = 0.0125 + rF;
          if (fp.z > -0.01 && fp.z < minFrontZ) {
            const pen = minFrontZ - fp.z;
            f.mcp = THREE.MathUtils.clamp(f.mcp - pen * 16, -0.25, 1.62);
            f.pip = THREE.MathUtils.clamp(f.pip - pen * 10, 0, 1.72);
          }
        }
      }
    }

    // Recomputa antes do teste polegar-dedos e dedo-dedo
    computeLocalHandPoints(shape, side, scratch);

    // 3. Polegar vs 4 Dedos (permite toque na ponta para pinça/D, mas bloqueia interseção profunda)
    for (let i = 0; i < 4; i++) {
      const g = FINGER_GEOMS[i];
      const f = shape[FINGER_KEYS[i]];
      const fPts = scratch.fingers[i];
      for (let ti = 1; ti <= 3; ti++) {
        const tp = scratch.thumb[ti];
        const rT = ti === 1 ? 0.0102 : ti === 2 ? 0.0094 : 0.0086;
        for (let fi = 1; fi <= 3; fi++) {
          const fp = fPts[fi];
          const rF = g.radius * (fi === 1 ? 0.94 : fi === 2 ? 0.88 : 0.82);
          const isTipPair = ti === 3 && fi === 3;
          const minDist = rT + rF - (isTipPair ? 0.0028 : 0.0004);
          _dVec.subVectors(tp, fp);
          const distSq = _dVec.lengthSq();
          if (distSq < minDist * minDist && distSq > 1e-9) {
            const dist = Math.sqrt(distSq);
            const pen = minDist - dist;
            _dVec.divideScalar(dist);
            // Afasta em +Z (thumbForward) e lateralmente (thumbSplay / finger.mcp)
            shape.thumbForward = THREE.MathUtils.clamp(
              shape.thumbForward + _dVec.z * pen * 18,
              -0.35,
              1.08
            );
            shape.thumbSplay = THREE.MathUtils.clamp(
              shape.thumbSplay + _dVec.x * thumbSide * pen * 14,
              -0.35,
              1.1
            );
            if (!isTipPair) {
              f.mcp = THREE.MathUtils.clamp(f.mcp + _dVec.z * pen * 10, -0.25, 1.62);
            }
          }
        }
      }
    }

    // 4. Dedo vs Dedo adjacente (index<->middle<->ring<->pinky)
    for (let i = 0; i < 3; i++) {
      const gA = FINGER_GEOMS[i];
      const gB = FINGER_GEOMS[i + 1];
      const fA = shape[FINGER_KEYS[i]];
      const fB = shape[FINGER_KEYS[i + 1]];
      const pA = scratch.fingers[i];
      const pB = scratch.fingers[i + 1];
      for (let j = 1; j <= 3; j++) {
        const rA = gA.radius * (j === 1 ? 0.92 : 0.84);
        const rB = gB.radius * (j === 1 ? 0.92 : 0.84);
        const minDist = rA + rB - 0.0008;
        _dVec.subVectors(pA[j], pB[j]);
        const dSq = _dVec.lengthSq();
        if (dSq < minDist * minDist && dSq > 1e-9) {
          const d = Math.sqrt(dSq);
          const pen = minDist - d;
          const sepAngle = pen * 8;
          // Em Three.js, rotZ positivo inclina o dedo em direção a -X; multiplicamos por -thumbSide para afastar A de B
          const pushDirX = pA[j].x >= pB[j].x ? 1 : -1;
          fA.spread = THREE.MathUtils.clamp(
            (fA.spread ?? 0) - pushDirX * thumbSide * sepAngle,
            -0.35,
            0.35
          );
          fB.spread = THREE.MathUtils.clamp(
            (fB.spread ?? 0) + pushDirX * thumbSide * sepAngle,
            -0.35,
            0.35
          );
        }
      }
    }
  }
}

// --- Esferas de colisão no espaço mundial (pré-alocadas: 15 por mão + antebraço) ---
const HAND_COLLIDER_COUNT = 15;
interface WorldColliderSet {
  pts: THREE.Vector3[];
  radii: Float32Array;
}

function makeColliderSet(): WorldColliderSet {
  return {
    pts: Array.from({ length: HAND_COLLIDER_COUNT }, () => new THREE.Vector3()),
    radii: new Float32Array(HAND_COLLIDER_COUNT),
  };
}

const _colL = makeColliderSet();
const _colR = makeColliderSet();
const _elbowL = new THREE.Vector3();
const _elbowR = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikPerp = new THREE.Vector3();

function computeApproxElbow(
  shoulder: THREE.Vector3,
  wrist: THREE.Vector3,
  side: 'left' | 'right',
  outElbow: THREE.Vector3
) {
  _ikDir.subVectors(wrist, shoulder);
  const maxReach = (UPPER_LEN + FORE_LEN) * 0.992;
  const minReach = Math.abs(UPPER_LEN - FORE_LEN) + 0.04;
  let dist = _ikDir.length();
  if (dist < 1e-4) {
    _ikDir.set(0, -1, 0);
    dist = minReach;
  } else {
    _ikDir.divideScalar(dist);
  }
  dist = THREE.MathUtils.clamp(dist, minReach, maxReach);
  const a = (UPPER_LEN * UPPER_LEN - FORE_LEN * FORE_LEN + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, UPPER_LEN * UPPER_LEN - a * a));
  const sideX = side === 'right' ? -0.36 : 0.36;
  _ikPole.set(sideX, -1.0, -0.22).normalize();
  const dot = _ikPole.dot(_ikDir);
  _ikPerp.copy(_ikPole).addScaledVector(_ikDir, -dot);
  if (_ikPerp.lengthSq() < 1e-5) _ikPerp.set(sideX, -1, 0).normalize();
  else _ikPerp.normalize();
  outElbow.copy(shoulder).addScaledVector(_ikDir, a).addScaledVector(_ikPerp, h);
}

// Offsets locais na palma para colisão precisa da placa da mão
const PALM_LOCAL_SAMPLES: readonly [number, number, number, number][] = [
  [0, 0.005, 0, 0.021], // punho/carpo
  [-0.017, 0.042, 0, 0.0155], // palma lado 1
  [0.017, 0.042, 0, 0.0155], // palma lado 2
  [-0.016, 0.071, 0, 0.014], // nó superior 1
  [0.016, 0.071, 0, 0.014], // nó superior 2
];

function fillWorldColliders(
  wrist: THREE.Vector3,
  quat: THREE.Quaternion,
  elbow: THREE.Vector3,
  localPts: LocalHandPoints,
  out: WorldColliderSet
) {
  let idx = 0;
  // 0..4: punho e placa da palma
  for (let i = 0; i < PALM_LOCAL_SAMPLES.length; i++) {
    const [lx, ly, lz, r] = PALM_LOCAL_SAMPLES[i];
    out.pts[idx].set(lx, ly, lz).applyQuaternion(quat).add(wrist);
    out.radii[idx] = r;
    idx++;
  }
  // 5..6: polegar mid & tip
  out.pts[idx].copy(localPts.thumb[1]).applyQuaternion(quat).add(wrist);
  out.radii[idx++] = 0.0105;
  out.pts[idx].copy(localPts.thumb[3]).applyQuaternion(quat).add(wrist);
  out.radii[idx++] = 0.0092;

  // 7..14: PIP e TIP dos 4 dedos
  for (let i = 0; i < 4; i++) {
    const r = FINGER_GEOMS[i].radius;
    out.pts[idx].copy(localPts.fingers[i][1]).applyQuaternion(quat).add(wrist);
    out.radii[idx++] = r * 0.94;
    out.pts[idx].copy(localPts.fingers[i][3]).applyQuaternion(quat).add(wrist);
    out.radii[idx++] = r * 0.85;
  }

  // Reutilizamos _elbow para antebraço distal sem aumentar array se quiser, mas 15 já cobre mão completa;
  // ponto extra 14 seria antebraço? Já usamos 5+2+8 = 15 exatos! Antebraço é testado com wrist/elbow.
  void elbow;
}

const _corr = new THREE.Vector3();
const _norm = new THREE.Vector3();
const _ellipLocal = new THREE.Vector3();
const _segVec = new THREE.Vector3();
const _closestPt = new THREE.Vector3();

function pushAgainstEllipsoid(
  p: THREE.Vector3,
  radius: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  wristToPush: THREE.Vector3
) {
  const erx = rx + radius;
  const ery = ry + radius;
  const erz = rz + radius;
  const dx = (p.x - cx) / erx;
  const dy = (p.y - cy) / ery;
  const dz = (p.z - cz) / erz;
  const dSq = dx * dx + dy * dy + dz * dz;
  if (dSq >= 1.0 || dSq < 1e-8) return;

  const d = Math.sqrt(dSq);
  // Ponto projetado na superfície externa do elipsoide expandido
  _ellipLocal.set(cx + (dx / d) * erx, cy + (dy / d) * ery, cz + (dz / d) * erz);
  _corr.subVectors(_ellipLocal, p);
  wristToPush.add(_corr);
}

function pushAgainstCapsule(
  p: THREE.Vector3,
  radius: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  capRadius: number,
  wristToPush: THREE.Vector3
) {
  _segVec.set(bx - ax, by - ay, bz - az);
  const lenSq = _segVec.lengthSq();
  let t = 0;
  if (lenSq > 1e-8) {
    t = ((p.x - ax) * _segVec.x + (p.y - ay) * _segVec.y + (p.z - az) * _segVec.z) / lenSq;
    t = THREE.MathUtils.clamp(t, 0, 1);
  }
  _closestPt.set(ax + _segVec.x * t, ay + _segVec.y * t, az + _segVec.z * t);
  _norm.subVectors(p, _closestPt);
  const minDist = radius + capRadius;
  const dSq = _norm.lengthSq();
  if (dSq >= minDist * minDist) return;

  if (dSq < 1e-9) {
    _norm.set(0, 0, 1);
  } else {
    _norm.divideScalar(Math.sqrt(dSq));
  }
  const pen = minDist - Math.sqrt(Math.max(0, dSq));
  wristToPush.addScaledVector(_norm, pen);
}

function clampWristReach(shoulder: THREE.Vector3, wrist: THREE.Vector3) {
  _ikDir.subVectors(wrist, shoulder);
  const maxReach = (UPPER_LEN + FORE_LEN) * 0.992;
  const minReach = Math.abs(UPPER_LEN - FORE_LEN) + 0.04;
  const dist = _ikDir.length();
  if (dist < 1e-4) {
    wrist.copy(shoulder).add(new THREE.Vector3(0, -minReach, 0));
    return;
  }
  if (dist > maxReach) {
    wrist.copy(shoulder).addScaledVector(_ikDir, maxReach / dist);
  } else if (dist < minReach) {
    wrist.copy(shoulder).addScaledVector(_ikDir, minReach / dist);
  }
}

const _foreMidL = new THREE.Vector3();
const _foreMidR = new THREE.Vector3();

/**
 * Executa um passo completo de física nas mãos e antebraços:
 * 1. Dinâmica massa-mola / amortecimento para transição natural sem teleporte.
 * 2. Autocolisão intra-manual (dedos x palma, polegar x dedos, dedo x dedo).
 * 3. Solver iterativo XPBD mão esquerda <-> mão direita e mãos <-> corpo/rosto.
 */
export function stepHandPhysics(
  state: HandPhysicsState,
  targetPose: SignPoseSample,
  dtSec: number,
  signId: string
): SignPoseSample {
  if (!state.initialized || (signId && signId !== state.lastSignId)) {
    resetHandPhysics(state, targetPose, signId);
  }

  const totalDt = THREE.MathUtils.clamp(dtSec, 0.004, 0.12);
  const subSteps = Math.max(1, Math.ceil(totalDt / 0.02));
  const dt = totalDt / subSteps;
  const stiffness = 310;
  const damping = 32;
  const rotAlpha = 1 - Math.exp(-26 * dt);
  const fingerAlpha = 1 - Math.exp(-30 * dt);

  for (let step = 0; step < subSteps; step++) {
    // 1. Integração mola-amortecedor dos punhos e suavização das orientações/dedos
    _pBase.set(...targetPose.leftArm.wristPos);
    _dVec.subVectors(_pBase, state.leftWrist);
    state.leftVel.addScaledVector(_dVec, stiffness * dt);
    state.leftVel.multiplyScalar(Math.max(0, 1 - damping * dt));
    state.leftWrist.addScaledVector(state.leftVel, dt);

    _pBase.set(...targetPose.rightArm.wristPos);
    _dVec.subVectors(_pBase, state.rightWrist);
    state.rightVel.addScaledVector(_dVec, stiffness * dt);
    state.rightVel.multiplyScalar(Math.max(0, 1 - damping * dt));
    state.rightWrist.addScaledVector(state.rightVel, dt);

    _qA.set(...targetPose.leftArm.handQuat).normalize();
    state.leftQuat.slerp(_qA, rotAlpha).normalize();

    _qB.set(...targetPose.rightArm.handQuat).normalize();
    state.rightQuat.slerp(_qB, rotAlpha).normalize();

    dampShape(state.leftShape, targetPose.leftArm.handShape, fingerAlpha);
    dampShape(state.rightShape, targetPose.rightArm.handShape, fingerAlpha);

    // 2. Autocolisão intra-manual (garante que dedos e polegar nunca atravessem a palma ou uns aos outros)
    solveIntraHandCollision(state.leftShape, 'left', _localL);
    solveIntraHandCollision(state.rightShape, 'right', _localR);

    // Calcula cinemática local pós-resolução de dedos
    computeLocalHandPoints(state.leftShape, 'left', _localL);
    computeLocalHandPoints(state.rightShape, 'right', _localR);

    // Pesos adaptativos: mão mais lenta/apoiada serve de suporte mais firme para a outra
    const speedL = state.leftVel.lengthSq();
    const speedR = state.rightVel.lengthSq();
    const wL = speedR > speedL + 0.02 ? 0.3 : speedL > speedR + 0.02 ? 0.7 : 0.5;
    const wR = 1 - wL;

    // 3. Solver iterativo XPBD: mão <-> mão + mão <-> corpo/cabeça
    for (let iter = 0; iter < 6; iter++) {
      computeApproxElbow(SHOULDER_LEFT, state.leftWrist, 'left', _elbowL);
      computeApproxElbow(SHOULDER_RIGHT, state.rightWrist, 'right', _elbowR);

      fillWorldColliders(state.leftWrist, state.leftQuat, _elbowL, _localL, _colL);
      fillWorldColliders(state.rightWrist, state.rightQuat, _elbowR, _localR, _colR);

      // A. Mão esquerda <-> Mão direita (todas as 15 esferas x 15 esferas)
      const wristAxisX = state.rightWrist.x - state.leftWrist.x;
      const wristAxisY = state.rightWrist.y - state.leftWrist.y;
      const wristAxisZ = state.rightWrist.z - state.leftWrist.z;
      const wristAxisLen = Math.hypot(wristAxisX, wristAxisY, wristAxisZ);

      for (let i = 0; i < HAND_COLLIDER_COUNT; i++) {
        const pL = _colL.pts[i];
        const rL = _colL.radii[i];
        for (let j = 0; j < HAND_COLLIDER_COUNT; j++) {
          const pR = _colR.pts[j];
          const rR = _colR.radii[j];
          const minDist = rL + rR;
          _norm.subVectors(pR, pL);
          const dSq = _norm.lengthSq();
          if (dSq < minDist * minDist) {
            let dist = Math.sqrt(dSq);
            if (dist < 1e-5) {
              _norm.set(-1, 0.25, 0.2).normalize();
              dist = 0;
            } else {
              _norm.divideScalar(dist);
            }
            // Se as pontas dos dedos já tiverem cruzado além do centro, empurra na direção dos punhos
            if (wristAxisLen > 1e-4) {
              const dotW =
                (_norm.x * wristAxisX + _norm.y * wristAxisY + _norm.z * wristAxisZ) / wristAxisLen;
              if (dotW < -0.15) {
                _norm.set(
                  wristAxisX / wristAxisLen,
                  wristAxisY / wristAxisLen,
                  wristAxisZ / wristAxisLen
                );
              }
            }
            const pen = minDist - dist;
            state.leftWrist.addScaledVector(_norm, -pen * wL);
            state.rightWrist.addScaledVector(_norm, pen * wR);
            // Atualiza pontos instantaneamente na iteração para convergência rápida
            pL.addScaledVector(_norm, -pen * wL);
            pR.addScaledVector(_norm, pen * wR);
          }
        }
      }

      // B. Antebraço distal oposto <-> Palma/punho (ex: Ajudar ou cruzamento de Bom Dia)
      _foreMidL.lerpVectors(_elbowL, state.leftWrist, 0.72);
      _foreMidR.lerpVectors(_elbowR, state.rightWrist, 0.72);
      for (let i = 0; i < 5; i++) {
        // Mão direita vs antebraço esquerdo
        const pR = _colR.pts[i];
        const minDR = _colR.radii[i] + 0.025;
        _norm.subVectors(pR, _foreMidL);
        const dSqR = _norm.lengthSq();
        if (dSqR < minDR * minDR && dSqR > 1e-8) {
          const d = Math.sqrt(dSqR);
          _norm.divideScalar(d);
          const pen = minDR - d;
          state.rightWrist.addScaledVector(_norm, pen * 0.65);
          state.leftWrist.addScaledVector(_norm, -pen * 0.35);
        }

        // Mão esquerda vs antebraço direito
        const pL = _colL.pts[i];
        const minDL = _colL.radii[i] + 0.025;
        _norm.subVectors(pL, _foreMidR);
        const dSqL = _norm.lengthSq();
        if (dSqL < minDL * minDL && dSqL > 1e-8) {
          const d = Math.sqrt(dSqL);
          _norm.divideScalar(d);
          const pen = minDL - d;
          state.leftWrist.addScaledVector(_norm, pen * 0.65);
          state.rightWrist.addScaledVector(_norm, -pen * 0.35);
        }
      }

      // C. Mãos <-> Corpo e Cabeça (tronco, pescoço, mandíbula e crânio)
      const resolveBodyForHand = (cols: WorldColliderSet, wrist: THREE.Vector3) => {
        for (let i = 0; i < HAND_COLLIDER_COUNT; i++) {
          const p = cols.pts[i];
          const r = cols.radii[i];
          // Tronco superior
          pushAgainstEllipsoid(p, r, 0, 1.13, 0, 0.162, 0.175, 0.100, wrist);
          // Tronco inferior
          pushAgainstEllipsoid(p, r, 0, 0.87, 0, 0.152, 0.115, 0.098, wrist);
          // Pescoço
          pushAgainstCapsule(p, r, 0, 1.31, 0.006, 0, 1.44, 0.008, 0.052, wrist);
          // Mandíbula / queixo
          pushAgainstEllipsoid(p, r, 0, 1.485, 0.018, 0.058, 0.048, 0.056, wrist);
          // Crânio / testa
          pushAgainstEllipsoid(p, r, 0, 1.557, 0.01, 0.104, 0.122, 0.106, wrist);
        }
      };

      resolveBodyForHand(_colL, state.leftWrist);
      resolveBodyForHand(_colR, state.rightWrist);

      // D. Mantém alcance físico possível dos braços
      clampWristReach(SHOULDER_LEFT, state.leftWrist);
      clampWristReach(SHOULDER_RIGHT, state.rightWrist);
    }

    // Amortecimento de velocidade após projeção para evitar vibração em contato contínuo
    state.leftVel.multiplyScalar(0.86);
    state.rightVel.multiplyScalar(0.86);
  }

  // Atualiza saída pré-alocada (zero garbage)
  const out = state.outputPose;
  out.stepIdx = targetPose.stepIdx;
  out.localT = targetPose.localT;
  out.leftArm.wristPos[0] = state.leftWrist.x;
  out.leftArm.wristPos[1] = state.leftWrist.y;
  out.leftArm.wristPos[2] = state.leftWrist.z;
  out.leftArm.handQuat[0] = state.leftQuat.x;
  out.leftArm.handQuat[1] = state.leftQuat.y;
  out.leftArm.handQuat[2] = state.leftQuat.z;
  out.leftArm.handQuat[3] = state.leftQuat.w;

  out.rightArm.wristPos[0] = state.rightWrist.x;
  out.rightArm.wristPos[1] = state.rightWrist.y;
  out.rightArm.wristPos[2] = state.rightWrist.z;
  out.rightArm.handQuat[0] = state.rightQuat.x;
  out.rightArm.handQuat[1] = state.rightQuat.y;
  out.rightArm.handQuat[2] = state.rightQuat.z;
  out.rightArm.handQuat[3] = state.rightQuat.w;

  out.headPitch = targetPose.headPitch;
  out.headYaw = targetPose.headYaw;
  out.eyebrowLift = targetPose.eyebrowLift;
  out.smileAmount = targetPose.smileAmount;
  out.fingerLegend = targetPose.fingerLegend;
  out.trajectoryPoints = targetPose.trajectoryPoints;
  out.trajectoryColor = targetPose.trajectoryColor;

  return out;
}

/**
 * Calcula posições mundiais completas de ambos os braços e dedos a partir de uma `SignPoseSample`
 * para o renderizador 2D sincronizado e scripts de inspeção cinemática.
 */
export function computeArmSnapshotWorld(
  armPose: ArmPoseTarget,
  side: 'left' | 'right'
): ArmKinematicsSnapshot {
  const shoulder = side === 'left' ? SHOULDER_LEFT : SHOULDER_RIGHT;
  const wrist = new THREE.Vector3(...armPose.wristPos);
  const elbow = new THREE.Vector3();
  computeApproxElbow(shoulder, wrist, side, elbow);

  const quat = new THREE.Quaternion(...armPose.handQuat).normalize();
  const local = makeLocalHandPoints();
  computeLocalHandPoints(armPose.handShape, side, local);

  const toWorld = (v: THREE.Vector3): [number, number, number] => {
    const w = v.clone().applyQuaternion(quat).add(wrist);
    return [w.x, w.y, w.z];
  };

  const palmCenter = toWorld(new THREE.Vector3(0, 0.042, 0));
  const palmNormalVec = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();

  return {
    side,
    shoulderPos: [shoulder.x, shoulder.y, shoulder.z],
    elbowPos: [elbow.x, elbow.y, elbow.z],
    wristPos: [wrist.x, wrist.y, wrist.z],
    palmCenter,
    palmNormal: [palmNormalVec.x, palmNormalVec.y, palmNormalVec.z],
    thumbPoints: local.thumb.map(toWorld),
    fingerPoints: local.fingers.map((chain) => chain.map(toWorld)),
  };
}
