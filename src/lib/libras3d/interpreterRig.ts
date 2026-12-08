import * as THREE from 'three';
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
  applyPose: (pose: SignPoseSample, isBlinking: boolean, showTrajectory: boolean) => void;
  dispose: () => void;
}

// Objetos matemáticos pré-alocados para zero alocação por quadro no loop WebGL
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

  const knuckle = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.05, 10, 10), skinMat);
  knuckle.castShadow = true;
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

  const nail = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.12, len3 * 0.45, 0.0024), nailMat);
  nail.position.set(0, len3 * 0.62, -radius * 0.72);
  dipPivot.add(nail);

  return { mcpPivot, pipPivot, dipPivot };
}

function buildHandRig(side: 'left' | 'right', skinMat: THREE.Material, nailMat: THREE.Material): HandRig {
  // Mão DIREITA anatômica (no lado -X do palco quando palma +Z): polegar medial em +X, mínimo em -X.
  // Mão ESQUERDA anatômica (no lado +X do palco quando palma +Z): polegar medial em -X, mínimo em +X.
  const thumbSide = side === 'right' ? 1 : -1;

  const wristPivot = new THREE.Group();

  // Palma esguia e feminina
  const palmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.078, 0.021), skinMat);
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

  const thumbSeg1 = new THREE.Mesh(createCapsule(0.0096, 0.015, 10, 5), skinMat);
  thumbSeg1.position.y = 0.014;
  thumbSeg1.castShadow = true;
  thumbBase.add(thumbSeg1);

  const thumbMid = new THREE.Group();
  thumbMid.position.y = 0.028;
  thumbBase.add(thumbMid);

  const thumbSeg2 = new THREE.Mesh(createCapsule(0.0086, 0.012, 10, 5), skinMat);
  thumbSeg2.position.y = 0.012;
  thumbSeg2.castShadow = true;
  thumbMid.add(thumbSeg2);

  const thumbTip = new THREE.Group();
  thumbTip.position.y = 0.024;
  thumbMid.add(thumbTip);

  const thumbSeg3 = new THREE.Mesh(createCapsule(0.0078, 0.008, 10, 5), skinMat);
  thumbSeg3.position.y = 0.01;
  thumbSeg3.castShadow = true;
  thumbTip.add(thumbSeg3);

  const thumbNail = new THREE.Mesh(new THREE.BoxGeometry(0.0096, 0.0095, 0.0022), nailMat);
  thumbNail.position.set(thumbSide * 0.003, 0.013, -0.0065);
  thumbTip.add(thumbNail);

  // Quatro dedos proporcionais
  const index = buildFingerChain(thumbSide * 0.023, 0.081, 0.0078, 0.033, 0.023, 0.017, skinMat, nailMat);
  const middle = buildFingerChain(thumbSide * 0.0075, 0.084, 0.008, 0.037, 0.026, 0.018, skinMat, nailMat);
  const ring = buildFingerChain(-thumbSide * 0.0085, 0.082, 0.0076, 0.033, 0.023, 0.016, skinMat, nailMat);
  const pinky = buildFingerChain(-thumbSide * 0.024, 0.078, 0.0068, 0.026, 0.018, 0.014, skinMat, nailMat);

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

  const sideX = arm.side === 'right' ? -0.95 : 0.95;
  _pole.set(sideX, -0.78, -0.32).normalize();

  const dot = _pole.dot(_dir);
  _v2.copy(_pole).addScaledVector(_dir, -dot);
  if (_v2.lengthSq() < 1e-5) {
    _v2.set(sideX, -1, 0).normalize();
  } else {
    _v2.normalize();
  }

  _elbow.copy(S).addScaledVector(_dir, a).addScaledVector(_v2, h);

  orientSegmentAlong(arm.upperArmGroup, S, _elbow, _pole);
  orientSegmentAlong(arm.foreArmGroup, _elbow, W, _pole);

  arm.hand.wristPivot.position.copy(W);
  arm.hand.wristPivot.quaternion.set(
    target.handQuat[0],
    target.handQuat[1],
    target.handQuat[2],
    target.handQuat[3]
  );

  applyHandShape(arm.hand, target.handShape, arm.side);
}

/**
 * Constrói a personagem feminina intérprete em 3D inspirada na Maya (Hand Talk):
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

  // --- Materiais PBR inspirados na Maya (Hand Talk) ---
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
      color: 0xd9a78c,
      roughness: 0.36,
      metalness: 0.04,
    })
  );
  // Blusa azul-gelo clara estilo Hand Talk para alto contraste das mãos morenas diante do tronco
  const blouseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8e6f5,
      roughness: 0.72,
      metalness: 0.03,
    })
  );
  const blouseTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e4c7a,
      roughness: 0.64,
      metalness: 0.06,
    })
  );
  const blouseAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.55,
      metalness: 0.08,
    })
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e130e,
      roughness: 0.85,
      metalness: 0.02,
    })
  );
  const glassesMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b2838,
      roughness: 0.28,
      metalness: 0.35,
    })
  );
  const goldAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf0c15a,
      roughness: 0.25,
      metalness: 0.75,
    })
  );
  const browMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a100c,
      roughness: 0.75,
      metalness: 0.02,
    })
  );
  const scleraMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfdfdfd,
      roughness: 0.24,
      metalness: 0,
    })
  );
  const irisMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x24140d,
      roughness: 0.18,
      metalness: 0.05,
    })
  );
  const smileMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c362a,
      roughness: 0.48,
      metalness: 0,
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

  // --- Tronco Feminino / Blusa Casual Moderna ---
  const torsoGroup = new THREE.Group();
  root.add(torsoGroup);

  const upperTorso = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.152, 0.122, 0.34, 24)),
    blouseMat
  );
  upperTorso.scale.set(1.08, 1, 0.66);
  upperTorso.position.set(0, 1.13, 0);
  upperTorso.castShadow = true;
  upperTorso.receiveShadow = true;
  torsoGroup.add(upperTorso);

  const lowerTorso = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.122, 0.145, 0.22, 24)),
    blouseMat
  );
  lowerTorso.scale.set(1.06, 1, 0.68);
  lowerTorso.position.set(0, 0.87, 0);
  lowerTorso.castShadow = true;
  lowerTorso.receiveShadow = true;
  torsoGroup.add(lowerTorso);

  const shoulderBridge = new THREE.Mesh(
    track(createCapsule(0.072, 0.24, 14, 8)),
    blouseMat
  );
  shoulderBridge.rotation.z = Math.PI / 2;
  shoulderBridge.scale.set(1, 0.86, 0.7);
  shoulderBridge.position.set(0, 1.275, 0);
  shoulderBridge.castShadow = true;
  torsoGroup.add(shoulderBridge);

  // Gola em V elegante / detalhe casual
  const collarRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.068, 0.015, 10, 24)),
    blouseTrimMat
  );
  collarRing.rotation.x = Math.PI / 2 + 0.24;
  collarRing.position.set(0, 1.325, 0.018);
  torsoGroup.add(collarRing);

  // Pequeno broche de acessibilidade/Libras no peito esquerdo
  const lapelPin = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 16)),
    blouseAccentMat
  );
  lapelPin.rotation.x = Math.PI / 2;
  lapelPin.position.set(0.088, 1.22, 0.098);
  torsoGroup.add(lapelPin);

  // --- Pescoço delicado e Cabeça Feminina (Maya) ---
  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.041, 0.047, 0.105, 16)),
    skinShadowMat
  );
  neck.position.set(0, 1.36, 0.006);
  neck.castShadow = true;
  root.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.435, 0.01);
  root.add(headGroup);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.118, 26, 22)), skinMat);
  cranium.scale.set(0.89, 1.07, 0.92);
  cranium.position.set(0, 0.122, 0);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  const chin = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 16, 14)), skinMat);
  chin.scale.set(0.92, 0.72, 0.86);
  chin.position.set(0, 0.032, 0.026);
  headGroup.add(chin);

  // Orelhas com brincos dourados discretos
  const earGeo = track(new THREE.SphereGeometry(0.021, 12, 12));
  const earringGeo = track(new THREE.SphereGeometry(0.0085, 10, 10));
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinShadowMat);
    ear.scale.set(0.45, 1, 0.65);
    ear.position.set(sx * 0.105, 0.112, 0);
    headGroup.add(ear);

    const earring = new THREE.Mesh(earringGeo, goldAccentMat);
    earring.position.set(sx * 0.107, 0.09, 0.004);
    headGroup.add(earring);
  }

  // Cabelo crespo curto volumoso estilizado (Maya)
  const hairBase = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.128, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.65)),
    hairMat
  );
  hairBase.scale.set(0.95, 1.04, 0.96);
  hairBase.position.set(0, 0.142, -0.012);
  hairBase.rotation.x = -0.24;
  hairBase.castShadow = true;
  headGroup.add(hairBase);

  const curlPositions: [number, number, number, number][] = [
    [0, 0.255, 0.02, 0.048],
    [-0.055, 0.245, 0.03, 0.044],
    [0.055, 0.245, 0.03, 0.044],
    [-0.095, 0.21, 0.015, 0.042],
    [0.095, 0.21, 0.015, 0.042],
    [-0.11, 0.165, -0.015, 0.038],
    [0.11, 0.165, -0.015, 0.038],
    [-0.075, 0.225, -0.055, 0.046],
    [0.075, 0.225, -0.055, 0.046],
    [0, 0.235, -0.075, 0.05],
    [-0.03, 0.24, 0.068, 0.032],
    [0.038, 0.238, 0.066, 0.032],
  ];
  const curlGeo = track(new THREE.SphereGeometry(1, 12, 10));
  for (const [cx, cy, cz, cr] of curlPositions) {
    const curl = new THREE.Mesh(curlGeo, hairMat);
    curl.scale.setScalar(cr);
    curl.position.set(cx, cy, cz);
    curl.castShadow = true;
    headGroup.add(curl);
  }

  // Nariz sutil
  const nose = new THREE.Mesh(track(createCapsule(0.0105, 0.02, 8, 5)), skinShadowMat);
  nose.rotation.x = -0.28;
  nose.position.set(0, 0.108, 0.109);
  headGroup.add(nose);

  // Olhos expressivos com brilho
  const buildEye = (xOffset: number) => {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(xOffset, 0.132, 0.096);

    const sclera = new THREE.Mesh(track(new THREE.SphereGeometry(0.0155, 14, 12)), scleraMat);
    sclera.scale.set(1.12, 1, 0.55);
    eyeGrp.add(sclera);

    const iris = new THREE.Mesh(track(new THREE.SphereGeometry(0.0095, 12, 10)), irisMat);
    iris.scale.set(1, 1, 0.55);
    iris.position.set(0, 0, 0.006);
    eyeGrp.add(iris);

    const catchlight = new THREE.Mesh(track(new THREE.SphereGeometry(0.0026, 8, 8)), scleraMat);
    catchlight.position.set(0.003, 0.003, 0.0105);
    eyeGrp.add(catchlight);

    return eyeGrp;
  };
  const leftEye = buildEye(0.039);
  const rightEye = buildEye(-0.039);
  headGroup.add(leftEye, rightEye);

  // Óculos icônicos da Maya (aros arredondados + ponte + hastes laterais)
  const rimGeo = track(new THREE.TorusGeometry(0.026, 0.0036, 10, 24));
  const leftRim = new THREE.Mesh(rimGeo, glassesMat);
  leftRim.position.set(0.04, 0.131, 0.108);
  leftRim.rotation.y = 0.12;
  const rightRim = new THREE.Mesh(rimGeo, glassesMat);
  rightRim.position.set(-0.04, 0.131, 0.108);
  rightRim.rotation.y = -0.12;

  const glassesBridge = new THREE.Mesh(
    track(createCapsule(0.0028, 0.022, 6, 4)),
    glassesMat
  );
  glassesBridge.rotation.z = Math.PI / 2;
  glassesBridge.position.set(0, 0.134, 0.111);

  const templeGeo = track(createCapsule(0.0024, 0.088, 6, 4));
  const leftTemple = new THREE.Mesh(templeGeo, glassesMat);
  leftTemple.rotation.x = Math.PI / 2;
  leftTemple.position.set(0.078, 0.132, 0.062);
  const rightTemple = new THREE.Mesh(templeGeo, glassesMat);
  rightTemple.rotation.x = Math.PI / 2;
  rightTemple.position.set(-0.078, 0.132, 0.062);

  headGroup.add(leftRim, rightRim, glassesBridge, leftTemple, rightTemple);

  // Sobrancelhas animáveis (visíveis acima da armação)
  const browGeo = track(createCapsule(0.0052, 0.026, 8, 4));
  const leftEyebrow = new THREE.Mesh(browGeo, browMat);
  leftEyebrow.rotation.z = Math.PI / 2 - 0.09;
  leftEyebrow.position.set(0.041, 0.167, 0.1);

  const rightEyebrow = new THREE.Mesh(browGeo, browMat);
  rightEyebrow.rotation.z = Math.PI / 2 + 0.09;
  rightEyebrow.position.set(-0.041, 0.167, 0.1);
  headGroup.add(leftEyebrow, rightEyebrow);

  // Sorriso acolhedor
  const smileMesh = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.022, 0.0042, 8, 18, Math.PI * 0.74)),
    smileMat
  );
  smileMesh.rotation.z = Math.PI + Math.PI * 0.13;
  smileMesh.position.set(0, 0.072, 0.104);
  headGroup.add(smileMesh);

  // --- Braços Femininos Articulados (IK 2 segmentos + mãos 5 dedos) ---
  const buildArm = (side: 'left' | 'right'): ArmRig => {
    const upperLen = 0.26;
    const foreLen = 0.245;
    const shoulderX = side === 'right' ? -0.188 : 0.188;

    const upperArmGroup = new THREE.Group();
    const sleeve = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.049, 0.044, 0.115, 14)),
      blouseMat
    );
    sleeve.position.y = 0.055;
    sleeve.castShadow = true;
    upperArmGroup.add(sleeve);

    const sleeveRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.043, 0.0055, 8, 16)),
      blouseTrimMat
    );
    sleeveRim.rotation.x = Math.PI / 2;
    sleeveRim.position.y = 0.112;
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

  const applyPose = (pose: SignPoseSample, isBlinking: boolean, showTrajectory: boolean) => {
    solveArmIK(leftArm, pose.leftArm);
    solveArmIK(rightArm, pose.rightArm);

    headGroup.rotation.set(pose.headPitch, pose.headYaw, 0);

    const browY = 0.167 + pose.eyebrowLift * 0.012;
    leftEyebrow.position.y = browY;
    rightEyebrow.position.y = browY;
    leftEyebrow.rotation.z = Math.PI / 2 - 0.09 - pose.eyebrowLift * 0.12;
    rightEyebrow.rotation.z = Math.PI / 2 + 0.09 + pose.eyebrowLift * 0.12;

    const blinkScale = isBlinking ? 0.12 : 1;
    leftEye.scale.y = blinkScale;
    rightEye.scale.y = blinkScale;

    smileMesh.scale.set(0.88 + pose.smileAmount * 0.22, 0.68 + pose.smileAmount * 0.42, 1);

    updateTrajectory(pose.trajectoryPoints, pose.trajectoryColor, showTrajectory);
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
    dispose,
  };
}
