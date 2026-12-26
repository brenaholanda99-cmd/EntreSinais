import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createHandPhysicsState, resetHandPhysics, stepHandPhysics } from './handPhysics';
import type { ArmPoseTarget, FingerAngles, HandShapePose, SignPoseSample } from './signPoses';

export interface FingerJointChain {
  mcpPivot: THREE.Group;
  pipPivot: THREE.Group;
  dipPivot: THREE.Group;
}

export interface HandRig {
  wristPivot: THREE.Group;
  thumbBase: THREE.Group;
  thumbMid: THREE.Group;
  thumbTip: THREE.Group;
  index: FingerJointChain;
  middle: FingerJointChain;
  ring: FingerJointChain;
  pinky: FingerJointChain;
}

export interface ArmRig {
  side: 'left' | 'right';
  shoulderPos: THREE.Vector3;
  upperLen: number;
  foreLen: number;
  upperArmGroup: THREE.Group;
  foreArmGroup: THREE.Group;
  hand: HandRig;
}

export interface InterpreterRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftEyebrow: THREE.Mesh;
  rightEyebrow: THREE.Mesh;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  smileMesh: THREE.Mesh;
  leftArm: ArmRig;
  rightArm: ArmRig;
  trajectoryGroup: THREE.Group;
  applyPose: (
    pose: SignPoseSample,
    isBlinking: boolean,
    showTrajectory: boolean,
    options?: { physicsSolved?: boolean; dtSec?: number; signId?: string }
  ) => void;
  resetPhysics: (pose: SignPoseSample, signId?: string) => void;
  dispose: () => void;
}

// Objetos matemáticos pré-alocados para zero alocação por quadro no loop WebGL
// Pálpebra: ângulo (rad) aberta e fechada; sobrancelha: altura base no rosto
const LID_OPEN = -1.22;
const LID_CLOSED = 0.98;
const BROW_BASE_Y = 0.188;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _q1 = new THREE.Quaternion();
const _handAxis = new THREE.Vector3();
const _forePole = new THREE.Vector3();

function createCapsule(radius: number, length: number, radSegs = 12, capSegs = 6): THREE.CapsuleGeometry {
  return new THREE.CapsuleGeometry(radius, length, capSegs, radSegs);
}

function buildFingerChain(
  baseX: number,
  baseY: number,
  radius: number,
  len1: number,
  len2: number,
  len3: number,
  skinMat: THREE.Material,
  nailMat: THREE.Material
): FingerJointChain {
  const mcpPivot = new THREE.Group();
  mcpPivot.position.set(baseX, baseY, 0.002);

  const knuckle = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.05, 10, 8), skinMat);
  mcpPivot.add(knuckle);

  const seg1 = new THREE.Mesh(
    createCapsule(radius, Math.max(0.004, len1 - radius * 1.35), 10, 5),
    skinMat
  );
  seg1.position.y = len1 * 0.5;
  seg1.castShadow = true;
  mcpPivot.add(seg1);

  const pipPivot = new THREE.Group();
  pipPivot.position.y = len1;
  mcpPivot.add(pipPivot);

  const seg2 = new THREE.Mesh(
    createCapsule(radius * 0.92, Math.max(0.003, len2 - radius * 1.25), 10, 5),
    skinMat
  );
  seg2.position.y = len2 * 0.5;
  seg2.castShadow = true;
  pipPivot.add(seg2);

  const dipPivot = new THREE.Group();
  dipPivot.position.y = len2;
  pipPivot.add(dipPivot);

  const seg3 = new THREE.Mesh(
    createCapsule(radius * 0.84, Math.max(0.002, len3 - radius * 1.15), 10, 5),
    skinMat
  );
  seg3.position.y = len3 * 0.48;
  seg3.castShadow = true;
  dipPivot.add(seg3);

  // Unha oval rente à superfície do dedo (evita quinas de caixa atravessando a pele)
  const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), nailMat);
  nail.scale.set(radius * 0.5, len3 * 0.24, radius * 0.2);
  nail.position.set(0, len3 * 0.6, -radius * 0.8);
  dipPivot.add(nail);

  return { mcpPivot, pipPivot, dipPivot };
}

function buildHandRig(side: 'left' | 'right', skinMat: THREE.Material, nailMat: THREE.Material): HandRig {
  // Mão DIREITA anatômica (no lado -X do palco quando palma +Z): polegar medial em +X, mínimo em -X.
  // Mão ESQUERDA anatômica (no lado +X do palco quando palma +Z): polegar medial em -X, mínimo em +X.
  const thumbSide = side === 'right' ? 1 : -1;

  const wristPivot = new THREE.Group();

  // Junção carpal ovalada para transição contínua entre antebraço e palma ao dobrar o punho
  const carpalBridge = new THREE.Mesh(new THREE.SphereGeometry(0.0215, 12, 10), skinMat);
  carpalBridge.scale.set(1.22, 0.85, 0.62);
  carpalBridge.position.set(0, 0.004, 0);
  carpalBridge.castShadow = true;
  wristPivot.add(carpalBridge);

  // Palma arredondada (sem quinas) para leitura clara da configuração de mão
  const palmMesh = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.08, 0.025, 4, 0.0115), skinMat);
  palmMesh.position.set(0, 0.042, 0);
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  wristPivot.add(palmMesh);

  const palmPad = new THREE.Mesh(createCapsule(0.013, 0.046, 10, 6), skinMat);
  palmPad.rotation.z = Math.PI / 2;
  palmPad.position.set(0, 0.072, 0);
  palmPad.castShadow = true;
  wristPivot.add(palmPad);

  const thenarPad = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), skinMat);
  thenarPad.scale.set(1, 1.32, 0.75);
  thenarPad.position.set(thumbSide * 0.02, 0.03, 0.006);
  wristPivot.add(thenarPad);

  // Cadeia articulada do polegar com ordem YXZ para oposição anatômica real em direção aos dedos
  const thumbBase = new THREE.Group();
  thumbBase.rotation.order = 'YXZ';
  thumbBase.position.set(thumbSide * 0.031, 0.024, 0.009);
  wristPivot.add(thumbBase);

  const thumbSeg1 = new THREE.Mesh(createCapsule(0.0112, 0.015, 12, 6), skinMat);
  thumbSeg1.position.y = 0.014;
  thumbSeg1.castShadow = true;
  thumbBase.add(thumbSeg1);

  const thumbMid = new THREE.Group();
  thumbMid.position.y = 0.028;
  thumbBase.add(thumbMid);

  const thumbSeg2 = new THREE.Mesh(createCapsule(0.0100, 0.012, 12, 6), skinMat);
  thumbSeg2.position.y = 0.012;
  thumbSeg2.castShadow = true;
  thumbMid.add(thumbSeg2);

  const thumbTip = new THREE.Group();
  thumbTip.position.y = 0.024;
  thumbMid.add(thumbTip);

  const thumbSeg3 = new THREE.Mesh(createCapsule(0.0090, 0.008, 12, 6), skinMat);
  thumbSeg3.position.y = 0.01;
  thumbSeg3.castShadow = true;
  thumbTip.add(thumbSeg3);

  const thumbNail = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), nailMat);
  thumbNail.scale.set(0.0048, 0.0062, 0.0019);
  thumbNail.position.set(thumbSide * 0.003, 0.013, -0.0078);
  thumbTip.add(thumbNail);

  // Quatro dedos proporcionais
  const index = buildFingerChain(thumbSide * 0.0235, 0.082, 0.0089, 0.033, 0.023, 0.017, skinMat, nailMat);
  const middle = buildFingerChain(thumbSide * 0.0078, 0.085, 0.0091, 0.037, 0.026, 0.018, skinMat, nailMat);
  const ring = buildFingerChain(-thumbSide * 0.0085, 0.083, 0.0087, 0.033, 0.023, 0.016, skinMat, nailMat);
  const pinky = buildFingerChain(-thumbSide * 0.0245, 0.079, 0.0079, 0.026, 0.018, 0.014, skinMat, nailMat);

  wristPivot.add(index.mcpPivot, middle.mcpPivot, ring.mcpPivot, pinky.mcpPivot);

  return {
    wristPivot,
    thumbBase,
    thumbMid,
    thumbTip,
    index,
    middle,
    ring,
    pinky,
  };
}

function applyFingerPose(chain: FingerJointChain, pose: FingerAngles, spreadSign: number) {
  chain.mcpPivot.rotation.set(pose.mcp, 0, (pose.spread ?? 0) * spreadSign);
  chain.pipPivot.rotation.set(pose.pip, 0, 0);
  chain.dipPivot.rotation.set(pose.dip, 0, 0);
}

function applyHandShape(hand: HandRig, shape: HandShapePose, side: 'left' | 'right') {
  const thumbSide = side === 'right' ? 1 : -1;

  // Ordem YXZ: Z inclina lateralmente, X avança em +Z (fora da palma), Y gira plano de flexão rumo aos dedos
  hand.thumbBase.rotation.set(
    shape.thumbForward,
    -thumbSide * shape.thumbTwist,
    -thumbSide * shape.thumbSplay
  );
  hand.thumbMid.rotation.set(shape.thumbCurl * 0.65, 0, 0);
  hand.thumbTip.rotation.set(shape.thumbCurl * 0.78, 0, 0);

  const spreadSign = side === 'right' ? 1 : -1;
  applyFingerPose(hand.index, shape.index, spreadSign);
  applyFingerPose(hand.middle, shape.middle, spreadSign);
  applyFingerPose(hand.ring, shape.ring, spreadSign);
  applyFingerPose(hand.pinky, shape.pinky, spreadSign);
}

function orientSegmentAlong(
  group: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  poleHint: THREE.Vector3
) {
  _yAxis.subVectors(end, start).normalize();
  _xAxis.crossVectors(poleHint, _yAxis);
  if (_xAxis.lengthSq() < 1e-5) {
    _xAxis.set(1, 0, 0);
  } else {
    _xAxis.normalize();
  }
  _zAxis.crossVectors(_xAxis, _yAxis).normalize();
  _mat4.makeBasis(_xAxis, _yAxis, _zAxis);
  group.position.copy(start);
  group.quaternion.setFromRotationMatrix(_mat4);
}

function solveArmIK(arm: ArmRig, target: ArmPoseTarget) {
  const S = arm.shoulderPos;
  const W = _v1.set(target.wristPos[0], target.wristPos[1], target.wristPos[2]);
  const l1 = arm.upperLen;
  const l2 = arm.foreLen;

  _dir.subVectors(W, S);
  const maxReach = (l1 + l2) * 0.992;
  const minReach = Math.abs(l1 - l2) + 0.04;
  let dist = _dir.length();
  if (dist < 1e-4) {
    _dir.set(0, -1, 0);
    dist = minReach;
  }
  _dir.divideScalar(dist);
  dist = THREE.MathUtils.clamp(dist, minReach, maxReach);
  W.copy(S).addScaledVector(_dir, dist);

  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const hSq = Math.max(0, l1 * l1 - a * a);
  const h = Math.sqrt(hSq);

  // Polo anatômico: cotovelo aponta naturalmente para baixo, levemente para fora e para trás
  const sideX = arm.side === 'right' ? -0.36 : 0.36;
  _pole.set(sideX, -1.0, -0.22).normalize();

  const dot = _pole.dot(_dir);
  _v2.copy(_pole).addScaledVector(_dir, -dot);
  if (_v2.lengthSq() < 1e-5) {
    _v2.set(sideX, -1, 0).normalize();
  } else {
    _v2.normalize();
  }

  _elbow.copy(S).addScaledVector(_dir, a).addScaledVector(_v2, h);

  orientSegmentAlong(arm.upperArmGroup, S, _elbow, _pole);

  // Pronação/supinação suave do antebraço acompanhando a rotação real da mão
  _q1.set(target.handQuat[0], target.handQuat[1], target.handQuat[2], target.handQuat[3]);
  _handAxis.set(0, 0, -1).applyQuaternion(_q1);
  _forePole.copy(_pole).multiplyScalar(0.45).addScaledVector(_handAxis, 0.55);
  if (_forePole.lengthSq() < 1e-4) {
    _forePole.copy(_pole);
  } else {
    _forePole.normalize();
  }
  orientSegmentAlong(arm.foreArmGroup, _elbow, W, _forePole);

  arm.hand.wristPivot.position.copy(W);
  arm.hand.wristPivot.quaternion.copy(_q1);

  applyHandShape(arm.hand, target.handShape, arm.side);
}

/**
 * Constrói a personagem feminina intérprete em 3D, um avatar original do EntreSinais:
 * mulher negra de cabelos crespos curtos, óculos arredondados modernos, sorriso acolhedor
 * e blusa clara de alto contraste para destacar com nitidez as mãos e os dedos em frente ao tronco.
 */
export function createInterpreterRig(): InterpreterRig {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Materiais PBR do avatar original EntreSinais (paleta da identidade do projeto) ---
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa66747,
      roughness: 0.54,
      metalness: 0.02,
    })
  );
  const skinShadowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8f5337,
      roughness: 0.6,
      metalness: 0.02,
    })
  );
  const nailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6a084,
      roughness: 0.5,
      metalness: 0.04,
    })
  );
  // Camiseta verde da identidade EntreSinais: alto contraste com as mãos diante do tronco e sheen suave de tecido
  const blouseMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2f9a80,
      roughness: 0.78,
      metalness: 0.02,
      sheen: 0.36,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0x5ec9af),
    })
  );
  const blouseSeamMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x227965,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const blouseInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x184f44,
      roughness: 0.9,
      metalness: 0,
      side: THREE.DoubleSide,
    })
  );
  const blouseTrimMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0b85c,
      roughness: 0.62,
      metalness: 0.04,
      sheen: 0.22,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(0xfce1a6),
    })
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e130e,
      roughness: 0.85,
      metalness: 0.02,
    })
  );
  const browMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x190f0b,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  const scleraMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfaf8f6,
      roughness: 0.2,
      metalness: 0,
    })
  );
  // Íris procedural com anel limbal escuro e textura radial âmbar-castanho
  const irisTexture = track(
    (() => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const c = size / 2;
        const bgGrad = ctx.createRadialGradient(c, c, size * 0.08, c, c, c);
        bgGrad.addColorStop(0.0, '#0a0504');
        bgGrad.addColorStop(0.32, '#1f1009');
        bgGrad.addColorStop(0.56, '#4d2b18');
        bgGrad.addColorStop(0.8, '#2d170c');
        bgGrad.addColorStop(0.92, '#120805');
        bgGrad.addColorStop(1.0, '#0c0503');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, size, size);

        // Estrias radiais sutis para dar profundidade ao olhar
        for (let i = 0; i < 64; i++) {
          const angle = (i / 64) * Math.PI * 2;
          const alpha = 0.08 + (i % 3) * 0.045;
          ctx.strokeStyle = i % 2 === 0 ? `rgba(176, 114, 68, ${alpha})` : `rgba(24, 10, 6, ${alpha})`;
          ctx.lineWidth = 2 + (i % 2);
          ctx.beginPath();
          ctx.moveTo(c + Math.cos(angle) * size * 0.19, c + Math.sin(angle) * size * 0.19);
          ctx.lineTo(c + Math.cos(angle) * size * 0.43, c + Math.sin(angle) * size * 0.43);
          ctx.stroke();
        }
        // Anel limbal suave
        ctx.strokeStyle = 'rgba(10, 5, 4, 0.78)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(c, c, size * 0.46, 0, Math.PI * 2);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return tex;
    })()
  );
  const irisMat = track(
    new THREE.MeshPhysicalMaterial({
      map: irisTexture,
      roughness: 0.12,
      metalness: 0.02,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    })
  );
  const pupilMat = track(
    new THREE.MeshStandardMaterial({ color: 0x090504, roughness: 0.12, metalness: 0.04 })
  );
  const glintMat = track(
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const mouthMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3a0f0c, roughness: 0.62, metalness: 0 })
  );
  const smileMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x9c463b,
      roughness: 0.44,
      metalness: 0,
      clearcoat: 0.18,
      clearcoatRoughness: 0.48,
    })
  );
  const pedestalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b3b60,
      roughness: 0.65,
      metalness: 0.12,
    })
  );
  const pedestalRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.4,
      metalness: 0.2,
    })
  );

  // --- Base de estúdio ---
  const baseDisc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.4, 0.44, 0.04, 36)),
    pedestalMat
  );
  baseDisc.position.set(0, 0.74, 0.02);
  baseDisc.receiveShadow = true;
  root.add(baseDisc);

  const baseRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.41, 0.008, 10, 48)),
    pedestalRingMat
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.set(0, 0.76, 0.02);
  root.add(baseRing);

  // --- Tronco Feminino Anatômico / Camiseta Esculpida (LatheGeometry, sem alterar pivôs do rig) ---
  const torsoGroup = new THREE.Group();
  root.add(torsoGroup);

  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.76),
    new THREE.Vector2(0.138, 0.762),
    new THREE.Vector2(0.149, 0.785),
    new THREE.Vector2(0.143, 0.835),
    new THREE.Vector2(0.13, 0.905),
    new THREE.Vector2(0.121, 0.975), // cintura suave
    new THREE.Vector2(0.128, 1.045),
    new THREE.Vector2(0.144, 1.125), // costelas / tórax
    new THREE.Vector2(0.155, 1.198), // peito suave
    new THREE.Vector2(0.156, 1.258), // linha alta dos ombros
    new THREE.Vector2(0.136, 1.318), // trapézio suave (encurta o pescoço visualmente)
    new THREE.Vector2(0.096, 1.354),
    new THREE.Vector2(0.076, 1.366), // abertura do pescoço
    new THREE.Vector2(0.064, 1.352), // dobra interna da gola
  ];
  const sculptedTorsoGeo = track(new THREE.LatheGeometry(torsoProfile, 40));
  const sculptedTorso = new THREE.Mesh(sculptedTorsoGeo, blouseMat);
  sculptedTorso.scale.set(1.09, 1, 0.67);
  sculptedTorso.castShadow = true;
  sculptedTorso.receiveShadow = true;
  torsoGroup.add(sculptedTorso);

  // Barra inferior discreta da camiseta apoiada suavemente no quadril
  const hemBand = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.146, 0.008, 10, 40)),
    blouseSeamMat
  );
  hemBand.rotation.x = Math.PI / 2;
  hemBand.scale.set(1.09, 0.67, 1);
  hemBand.position.set(0, 0.774, 0);
  torsoGroup.add(hemBand);

  // Costura discreta na cintura/lateral (ajuda a ler a silhueta em ângulos 3/4)
  for (const sx of [-1, 1]) {
    const seamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.144 * 1.09, 0.785, 0),
      new THREE.Vector3(sx * 0.123 * 1.09, 0.975, 0),
      new THREE.Vector3(sx * 0.151 * 1.09, 1.198, 0),
    ]);
    const sideSeam = new THREE.Mesh(
      track(new THREE.TubeGeometry(seamCurve, 14, 0.0032, 6, false)),
      blouseSeamMat
    );
    torsoGroup.add(sideSeam);
  }

  // Ponte superior suave entre os ombros para encaixe contínuo das mangas
  const shoulderBridge = new THREE.Mesh(
    track(createCapsule(0.07, 0.245, 16, 8)),
    blouseMat
  );
  shoulderBridge.rotation.z = Math.PI / 2;
  shoulderBridge.scale.set(1, 0.9, 0.7);
  shoulderBridge.position.set(0, 1.286, 0);
  shoulderBridge.castShadow = true;
  shoulderBridge.receiveShadow = true;
  torsoGroup.add(shoulderBridge);

  // Gola careca mais alta com leve curva frontal e forro interno para dar espessura de tecido
  const innerCollar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.068, 0.073, 0.024, 28, 1, true)),
    blouseInnerMat
  );
  innerCollar.scale.set(1.06, 1, 0.86);
  innerCollar.position.set(0, 1.36, 0.009);
  torsoGroup.add(innerCollar);

  const collarPoints: THREE.Vector3[] = [];
  const collarSamples = 32;
  for (let i = 0; i <= collarSamples; i++) {
    const a = (i / collarSamples) * Math.PI * 2;
    const x = Math.sin(a) * 0.076;
    const z = Math.cos(a) * 0.069 + 0.01;
    // Leve queda frontal suave sem expor pescoço em excesso
    const frontFactor = Math.max(0, Math.cos(a));
    const vDip = Math.pow(frontFactor, 2.4) * 0.018;
    const y = 1.368 - vDip + Math.abs(Math.sin(a)) * 0.003;
    collarPoints.push(new THREE.Vector3(x, y, z));
  }
  const collarCurve = new THREE.CatmullRomCurve3(collarPoints, true);
  const collarRib = new THREE.Mesh(
    track(new THREE.TubeGeometry(collarCurve, 44, 0.011, 10, true)),
    blouseTrimMat
  );
  collarRib.castShadow = true;
  torsoGroup.add(collarRib);

  const collarStitch = new THREE.Mesh(
    track(new THREE.TubeGeometry(collarCurve, 44, 0.0126, 8, true)),
    blouseSeamMat
  );
  collarStitch.position.set(0, -0.0085, 0);
  collarStitch.scale.set(1.04, 0.72, 1.04);
  torsoGroup.add(collarStitch);

  // Ombros arredondados escondem a junção dos braços e dão silhueta natural
  const shoulderGeo = track(new THREE.SphereGeometry(0.053, 22, 18));
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Mesh(shoulderGeo, blouseMat);
    shoulder.scale.set(1.02, 0.96, 0.9);
    shoulder.position.set(sx * 0.188, 1.268, 0.005);
    shoulder.castShadow = true;
    shoulder.receiveShadow = true;
    torsoGroup.add(shoulder);
  }

  // --- Pescoço e cabeça (headGroup mantém posição exata para preservar poses no rosto) ---
  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.054, 0.066, 0.115, 24)),
    skinShadowMat
  );
  neck.position.set(0, 1.394, 0.007);
  neck.castShadow = true;
  root.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.435, 0.01);
  root.add(headGroup);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.118, 32, 24)), skinMat);
  cranium.scale.set(0.89, 1.07, 0.92);
  cranium.position.set(0, 0.122, 0);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(track(new THREE.SphereGeometry(0.062, 24, 18)), skinMat);
  jaw.scale.set(0.98, 0.8, 0.94);
  jaw.position.set(0, 0.05, 0.008);
  jaw.castShadow = true;
  headGroup.add(jaw);

  // Orelhas esculpidas com hélice curva, lóbulo suave e concha interna sombreada
  const earHelixGeo = track(new THREE.TorusGeometry(0.017, 0.0056, 10, 22, Math.PI * 1.48));
  const earConchaGeo = track(new THREE.SphereGeometry(0.0135, 14, 12));
  const earLobeGeo = track(new THREE.SphereGeometry(0.0085, 12, 10));
  for (const sx of [-1, 1]) {
    const earGrp = new THREE.Group();
    earGrp.position.set(sx * 0.104, 0.114, -0.004);
    earGrp.rotation.y = sx * -0.22;
    earGrp.rotation.z = sx * -0.08;

    const concha = new THREE.Mesh(earConchaGeo, skinShadowMat);
    concha.scale.set(0.36, 1.16, 0.72);
    concha.position.set(sx * -0.002, -0.001, -0.002);
    earGrp.add(concha);

    const helix = new THREE.Mesh(earHelixGeo, skinMat);
    helix.scale.set(0.75, 1.18, 0.85);
    helix.rotation.y = Math.PI / 2;
    helix.rotation.z = sx > 0 ? -Math.PI * 0.28 : -Math.PI * 0.22;
    helix.position.set(sx * 0.001, 0.004, -0.001);
    helix.castShadow = true;
    earGrp.add(helix);

    const lobe = new THREE.Mesh(earLobeGeo, skinMat);
    lobe.scale.set(0.68, 1.05, 0.85);
    lobe.position.set(sx * 0.001, -0.018, 0.001);
    earGrp.add(lobe);

    headGroup.add(earGrp);
  }

  // Cabelo crespo curto, recuado para deixar a testa e as sobrancelhas visíveis
  const hairBase = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.124, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    hairMat
  );
  hairBase.scale.set(0.96, 1.04, 1.0);
  hairBase.position.set(0, 0.138, -0.014);
  hairBase.rotation.x = -0.5;
  hairBase.castShadow = true;
  headGroup.add(hairBase);

  const curlPositions: [number, number, number, number][] = [
    [0, 0.262, -0.02, 0.05],
    [-0.058, 0.25, -0.012, 0.046],
    [0.058, 0.25, -0.012, 0.046],
    [-0.098, 0.218, -0.03, 0.044],
    [0.098, 0.218, -0.03, 0.044],
    [-0.108, 0.17, -0.05, 0.04],
    [0.108, 0.17, -0.05, 0.04],
    [-0.06, 0.232, -0.07, 0.048],
    [0.06, 0.232, -0.07, 0.048],
    [0, 0.226, -0.09, 0.052],
    [-0.03, 0.272, 0.03, 0.034],
    [0.034, 0.27, 0.03, 0.034],
  ];
  const curlGeo = track(new THREE.SphereGeometry(1, 14, 12));
  for (const [cx, cy, cz, cr] of curlPositions) {
    const curl = new THREE.Mesh(curlGeo, hairMat);
    curl.scale.setScalar(cr);
    curl.position.set(cx, cy, cz);
    curl.castShadow = true;
    headGroup.add(curl);
  }

  // Nariz arredondado
  const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.0125, 14, 12)), skinShadowMat);
  nose.scale.set(1.08, 0.92, 0.95);
  nose.position.set(0, 0.104, 0.106);
  headGroup.add(nose);

  // Olhos grandes com íris detalhada (anel limbal + estrias), brilho duplo e pálpebras
  const lidGeo = track(new THREE.SphereGeometry(0.0232, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58));
  const scleraGeo = track(new THREE.SphereGeometry(0.0205, 22, 18));
  const irisGeo = track(new THREE.CircleGeometry(0.0124, 24));
  const irisPos = irisGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < irisPos.count; i++) {
    const ix = irisPos.getX(i);
    const iy = irisPos.getY(i);
    const r2 = ix * ix + iy * iy;
    irisPos.setZ(i, -r2 * 15.5);
  }
  irisGeo.computeVertexNormals();
  const pupilGeo = track(new THREE.CircleGeometry(0.0061, 18));
  const pupilPos = pupilGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pupilPos.count; i++) {
    const px = pupilPos.getX(i);
    const py = pupilPos.getY(i);
    pupilPos.setZ(i, -(px * px + py * py) * 15.5);
  }
  pupilGeo.computeVertexNormals();
  const glintGeo = track(new THREE.SphereGeometry(0.0029, 8, 8));
  const glintSmallGeo = track(new THREE.SphereGeometry(0.0014, 8, 8));
  const eyeLids: THREE.Group[] = [];
  const buildEye = (xOffset: number) => {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(xOffset, 0.132, 0.092);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.05, 1, 0.72);
    eyeGrp.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 0.0149);
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 0.0153);
    eyeGrp.add(pupil);

    // Brilho principal + reflexo secundário suave para olhar atento em Libras
    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(0.0044, 0.0046, 0.0159);
    eyeGrp.add(glint);

    const glintSmall = new THREE.Mesh(glintSmallGeo, glintMat);
    glintSmall.position.set(-0.0038, -0.0036, 0.0156);
    eyeGrp.add(glintSmall);

    const lidPivot = new THREE.Group();
    const lid = new THREE.Mesh(lidGeo, skinMat);
    lid.scale.set(1.05, 1, 0.76);
    lidPivot.add(lid);
    lidPivot.rotation.x = LID_OPEN;
    eyeGrp.add(lidPivot);
    eyeLids.push(lidPivot);

    return eyeGrp;
  };
  const leftEye = buildEye(0.038);
  const rightEye = buildEye(-0.038);
  headGroup.add(leftEye, rightEye);

  // Sobrancelhas afiladas nas pontas e levemente arqueadas (mantém pivô/eixo Y idêntico ao rig)
  const browProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.0245),
    new THREE.Vector2(0.0028, -0.021),
    new THREE.Vector2(0.0056, -0.012),
    new THREE.Vector2(0.0068, 0.0),
    new THREE.Vector2(0.0064, 0.011),
    new THREE.Vector2(0.0042, 0.02),
    new THREE.Vector2(0.0, 0.024),
  ];
  const browGeo = track(new THREE.LatheGeometry(browProfile, 14));
  // Leve curvatura frontal no arco da sobrancelha para acompanhar a testa
  const browPosAttr = browGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < browPosAttr.count; i++) {
    const py = browPosAttr.getY(i);
    const px = browPosAttr.getX(i);
    const archX = -Math.pow(py / 0.024, 2) * 0.0046;
    browPosAttr.setX(i, px + archX);
  }
  browGeo.computeVertexNormals();

  const leftEyebrow = new THREE.Mesh(browGeo, browMat);
  leftEyebrow.scale.set(0.85, 1, 0.72);
  leftEyebrow.rotation.set(-0.32, 0, Math.PI / 2 - 0.09);
  leftEyebrow.position.set(0.039, BROW_BASE_Y, 0.0885);

  const rightEyebrow = new THREE.Mesh(browGeo, browMat);
  rightEyebrow.scale.set(0.85, 1, 0.72);
  rightEyebrow.rotation.set(-0.32, 0, Math.PI / 2 + 0.09);
  rightEyebrow.position.set(-0.039, BROW_BASE_Y, 0.0885);
  headGroup.add(leftEyebrow, rightEyebrow);

  // Boca esculpida: interior escuro, dentes superiores, arco do cupido e lábio inferior suave
  const mouthInterior = new THREE.Mesh(track(new THREE.SphereGeometry(0.02, 18, 12)), mouthMat);
  mouthInterior.scale.set(1.05, 0.34, 0.22);
  mouthInterior.position.set(0, 0.07, 0.0985);
  headGroup.add(mouthInterior);

  const teeth = new THREE.Mesh(track(new THREE.SphereGeometry(0.017, 16, 10)), scleraMat);
  teeth.scale.set(1, 0.18, 0.2);
  teeth.position.set(0, 0.0745, 0.1);
  headGroup.add(teeth);

  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022, -0.0022, -0.001),
    new THREE.Vector3(-0.011, 0.0018, 0.0016),
    new THREE.Vector3(-0.0045, 0.0032, 0.0028), // pico esquerdo do arco do cupido
    new THREE.Vector3(0, 0.0014, 0.0026),       // vale central suave
    new THREE.Vector3(0.0045, 0.0032, 0.0028),  // pico direito do arco do cupido
    new THREE.Vector3(0.011, 0.0018, 0.0016),
    new THREE.Vector3(0.022, -0.0022, -0.001),
  ]);
  const upperLipGeo = track(new THREE.TubeGeometry(upperLipCurve, 28, 0.0042, 10, false));
  const upperLipAttr = upperLipGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < upperLipAttr.count; i++) {
    const px = upperLipAttr.getX(i);
    const t = Math.min(1, Math.abs(px) / 0.022);
    const taper = 1 - Math.pow(t, 2.2) * 0.62;
    const centerY = Math.sin((1 - t) * Math.PI * 0.5) * 0.001;
    upperLipAttr.setY(i, centerY + (upperLipAttr.getY(i) - centerY) * taper);
    upperLipAttr.setZ(i, upperLipAttr.getZ(i) * (0.78 + 0.22 * taper));
  }
  upperLipGeo.computeVertexNormals();
  const upperLip = new THREE.Mesh(upperLipGeo, smileMat);
  upperLip.position.set(0, 0.0772, 0.0985);
  headGroup.add(upperLip);

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0205, -0.0082, -0.0012),
    new THREE.Vector3(-0.011, -0.016, 0.0022),
    new THREE.Vector3(0, -0.0185, 0.0034),
    new THREE.Vector3(0.011, -0.016, 0.0022),
    new THREE.Vector3(0.0205, -0.0082, -0.0012),
  ]);
  const lowerLipGeo = track(new THREE.TubeGeometry(lowerLipCurve, 28, 0.0056, 10, false));
  const lowerLipAttr = lowerLipGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lowerLipAttr.count; i++) {
    const px = lowerLipAttr.getX(i);
    const t = Math.min(1, Math.abs(px) / 0.0205);
    const taper = 1 - Math.pow(t, 2.0) * 0.64;
    const baseCurveY = -0.0185 + Math.pow(t, 1.8) * 0.0103;
    lowerLipAttr.setY(i, baseCurveY + (lowerLipAttr.getY(i) - baseCurveY) * taper);
  }
  lowerLipGeo.computeVertexNormals();
  const smileMesh = new THREE.Mesh(lowerLipGeo, smileMat);
  smileMesh.position.set(0, 0.0825, 0.0985);
  headGroup.add(smileMesh);

  // --- Braços Femininos Articulados (IK 2 segmentos + mãos 5 dedos) ---
  const buildArm = (side: 'left' | 'right'): ArmRig => {
    const upperLen = 0.26;
    const foreLen = 0.245;
    const shoulderX = side === 'right' ? -0.188 : 0.188;

    const upperArmGroup = new THREE.Group();
    // Manga curta esculpida (LatheGeometry) com costura discreta e barra na borda
    const sleeveProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.0495, -0.004),
      new THREE.Vector2(0.0505, 0.022),
      new THREE.Vector2(0.0485, 0.058),
      new THREE.Vector2(0.045, 0.096),
      new THREE.Vector2(0.0432, 0.114),
    ];
    const sleeve = new THREE.Mesh(
      track(new THREE.LatheGeometry(sleeveProfile, 24)),
      blouseMat
    );
    sleeve.castShadow = true;
    sleeve.receiveShadow = true;
    upperArmGroup.add(sleeve);

    const sleeveStitch = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0442, 0.0022, 8, 24)),
      blouseSeamMat
    );
    sleeveStitch.rotation.x = Math.PI / 2;
    sleeveStitch.position.y = 0.102;
    upperArmGroup.add(sleeveStitch);

    const sleeveRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.043, 0.0056, 10, 24)),
      blouseTrimMat
    );
    sleeveRim.rotation.x = Math.PI / 2;
    sleeveRim.position.y = 0.113;
    upperArmGroup.add(sleeveRim);

    const upperSkin = new THREE.Mesh(
      track(createCapsule(0.032, upperLen - 0.125, 12, 6)),
      skinMat
    );
    upperSkin.position.y = 0.175;
    upperSkin.castShadow = true;
    upperArmGroup.add(upperSkin);

    const elbowJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.031, 12, 10)), skinMat);
    elbowJoint.position.y = upperLen;
    upperArmGroup.add(elbowJoint);

    const foreArmGroup = new THREE.Group();
    const foreSkin = new THREE.Mesh(
      track(createCapsule(0.027, foreLen - 0.045, 12, 6)),
      skinMat
    );
    foreSkin.scale.set(1.06, 1, 0.86);
    foreSkin.position.y = foreLen * 0.5;
    foreSkin.castShadow = true;
    foreArmGroup.add(foreSkin);

    const wristSphere = new THREE.Mesh(track(new THREE.SphereGeometry(0.021, 10, 10)), skinMat);
    wristSphere.position.y = foreLen;
    foreArmGroup.add(wristSphere);

    const hand = buildHandRig(side, skinMat, nailMat);
    hand.wristPivot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        track(obj.geometry);
      }
    });

    root.add(upperArmGroup, foreArmGroup, hand.wristPivot);

    return {
      side,
      shoulderPos: new THREE.Vector3(shoulderX, 1.27, 0.008),
      upperLen,
      foreLen,
      upperArmGroup,
      foreArmGroup,
      hand,
    };
  };

  const rightArm = buildArm('right');
  const leftArm = buildArm('left');

  // --- Guia Visual de Trajetória 3D ---
  const trajectoryGroup = new THREE.Group();
  root.add(trajectoryGroup);

  const arrowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.85,
      roughness: 0.3,
    })
  );
  let activeTubeMesh: THREE.Mesh | null = null;
  let activeConeMesh: THREE.Mesh | null = null;
  let lastTrajSignature = '';

  const updateTrajectory = (points: [number, number, number][], color: number, visible: boolean) => {
    trajectoryGroup.visible = visible && points.length >= 2;
    if (!trajectoryGroup.visible) return;

    arrowMat.color.setHex(color);
    arrowMat.emissive.setHex(color);

    const sig = points.map((p) => p.map((n) => n.toFixed(3)).join(',')).join('|');
    if (sig === lastTrajSignature) return;
    lastTrajSignature = sig;

    if (activeTubeMesh) {
      trajectoryGroup.remove(activeTubeMesh);
      activeTubeMesh.geometry.dispose();
      activeTubeMesh = null;
    }
    if (activeConeMesh) {
      trajectoryGroup.remove(activeConeMesh);
      activeConeMesh.geometry.dispose();
      activeConeMesh = null;
    }

    const vecPoints = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(vecPoints);
    const tubeGeo = new THREE.TubeGeometry(curve, 22, 0.0052, 8, false);
    activeTubeMesh = new THREE.Mesh(tubeGeo, arrowMat);
    trajectoryGroup.add(activeTubeMesh);

    const endPt = vecPoints[vecPoints.length - 1];
    const prevPt = vecPoints[vecPoints.length - 2];
    _v3.subVectors(endPt, prevPt).normalize();
    const coneGeo = new THREE.ConeGeometry(0.013, 0.03, 12);
    activeConeMesh = new THREE.Mesh(coneGeo, arrowMat);
    activeConeMesh.position.copy(endPt);
    activeConeMesh.quaternion.setFromUnitVectors(_upY, _v3);
    trajectoryGroup.add(activeConeMesh);
  };

  const internalPhysics = createHandPhysicsState();

  const applyPose = (
    pose: SignPoseSample,
    isBlinking: boolean,
    showTrajectory: boolean,
    options?: { physicsSolved?: boolean; dtSec?: number; signId?: string }
  ) => {
    const activePose = options?.physicsSolved
      ? pose
      : stepHandPhysics(
          internalPhysics,
          pose,
          options?.dtSec ?? 1 / 60,
          options?.signId ?? ''
        );

    solveArmIK(leftArm, activePose.leftArm);
    solveArmIK(rightArm, activePose.rightArm);

    headGroup.rotation.set(activePose.headPitch, activePose.headYaw, 0);

    const browY = BROW_BASE_Y + activePose.eyebrowLift * 0.014;
    leftEyebrow.position.y = browY;
    rightEyebrow.position.y = browY;
    leftEyebrow.rotation.z = Math.PI / 2 - 0.09 - activePose.eyebrowLift * 0.14;
    rightEyebrow.rotation.z = Math.PI / 2 + 0.09 + activePose.eyebrowLift * 0.14;

    // Piscar fecha a pálpebra; sorriso aperta levemente os olhos (bochechas sobem)
    const lidAngle = isBlinking ? LID_CLOSED : LID_OPEN + activePose.smileAmount * 0.12;
    for (const lid of eyeLids) lid.rotation.x = lidAngle;

    const smile = activePose.smileAmount;
    smileMesh.scale.set(0.88 + smile * 0.22, 0.68 + smile * 0.42, 1);
    mouthInterior.scale.set(1.05 + smile * 0.18, 0.34 + smile * 0.3, 0.22);
    teeth.scale.set(1 + smile * 0.15, Math.max(0.01, (smile - 0.25) * 0.3), 0.2);
    upperLip.scale.set(0.9 + smile * 0.25, 1, 1);

    updateTrajectory(activePose.trajectoryPoints, activePose.trajectoryColor, showTrajectory);
  };

  const resetPhysics = (pose: SignPoseSample, signId = '') => {
    resetHandPhysics(internalPhysics, pose, signId);
  };

  const dispose = () => {
    if (activeTubeMesh) activeTubeMesh.geometry.dispose();
    if (activeConeMesh) activeConeMesh.geometry.dispose();
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    root,
    headGroup,
    leftEyebrow,
    rightEyebrow,
    leftEye,
    rightEye,
    smileMesh,
    leftArm,
    rightArm,
    trajectoryGroup,
    applyPose,
    resetPhysics,
    dispose,
  };
}
