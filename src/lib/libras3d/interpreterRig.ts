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
  // Camiseta verde da identidade EntreSinais: alto contraste com as mãos diante do tronco
  const blouseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2f9a80,
      roughness: 0.72,
      metalness: 0.03,
    })
  );
  const blouseTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf0b85c,
      roughness: 0.64,
      metalness: 0.06,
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
  const pupilMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0b0605, roughness: 0.15, metalness: 0.05 })
  );
  const mouthMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3a0f0c, roughness: 0.6, metalness: 0 })
  );
  const smileMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa04a3d,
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

  // Ombros arredondados escondem a junção dos braços e dão silhueta mais natural
  const shoulderGeo = track(new THREE.SphereGeometry(0.052, 20, 16));
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Mesh(shoulderGeo, blouseMat);
    shoulder.scale.set(1, 0.95, 0.9);
    shoulder.position.set(sx * 0.188, 1.268, 0.006);
    shoulder.castShadow = true;
    torsoGroup.add(shoulder);
  }

  // --- Pescoço e cabeça (rosto livre: testa, sobrancelhas e olhos legíveis para as marcações não-manuais) ---
  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.048, 0.056, 0.14, 24)),
    skinShadowMat
  );
  neck.position.set(0, 1.375, 0.006);
  neck.castShadow = true;
  root.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.435, 0.01);
  root.add(headGroup);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.118, 56, 40)), skinMat);
  cranium.scale.set(0.89, 1.07, 0.92);
  cranium.position.set(0, 0.122, 0);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(track(new THREE.SphereGeometry(0.062, 48, 32)), skinMat);
  jaw.scale.set(0.98, 0.8, 0.94);
  jaw.position.set(0, 0.05, 0.008);
  jaw.castShadow = true;
  headGroup.add(jaw);

  const earGeo = track(new THREE.SphereGeometry(0.021, 14, 12));
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.45, 1, 0.65);
    ear.position.set(sx * 0.105, 0.112, 0);
    headGroup.add(ear);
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

  // Olhos grandes com pálpebras: o piscar fecha a pálpebra em vez de achatar o olho
  const lidGeo = track(new THREE.SphereGeometry(0.0232, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58));
  const scleraGeo = track(new THREE.SphereGeometry(0.0205, 20, 16));
  const irisGeo = track(new THREE.SphereGeometry(0.0132, 18, 14));
  const pupilGeo = track(new THREE.SphereGeometry(0.0072, 14, 10));
  const glintGeo = track(new THREE.SphereGeometry(0.0029, 8, 8));
  const eyeLids: THREE.Group[] = [];
  const buildEye = (xOffset: number) => {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(xOffset, 0.132, 0.092);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.05, 1, 0.72);
    eyeGrp.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.scale.set(1, 1, 0.5);
    iris.position.set(0, 0, 0.0092);
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(1, 1, 0.5);
    pupil.position.set(0, 0, 0.0124);
    eyeGrp.add(pupil);

    const glint = new THREE.Mesh(glintGeo, scleraMat);
    glint.position.set(0.0042, 0.0046, 0.0148);
    eyeGrp.add(glint);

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

  // Sobrancelhas animáveis sobre a pele da testa
  const browGeo = track(createCapsule(0.0064, 0.034, 10, 6));
  const leftEyebrow = new THREE.Mesh(browGeo, browMat);
  leftEyebrow.rotation.set(-0.32, 0, Math.PI / 2 - 0.09);
  leftEyebrow.position.set(0.039, BROW_BASE_Y, 0.086);

  const rightEyebrow = new THREE.Mesh(browGeo, browMat);
  rightEyebrow.rotation.set(-0.32, 0, Math.PI / 2 + 0.09);
  rightEyebrow.position.set(-0.039, BROW_BASE_Y, 0.086);
  headGroup.add(leftEyebrow, rightEyebrow);

  // Boca: interior escuro, dentes superiores, lábio superior e curva do sorriso (lábio inferior)
  const mouthInterior = new THREE.Mesh(track(new THREE.SphereGeometry(0.02, 18, 12)), mouthMat);
  mouthInterior.scale.set(1.05, 0.34, 0.22);
  mouthInterior.position.set(0, 0.07, 0.0985);
  headGroup.add(mouthInterior);

  const teeth = new THREE.Mesh(track(new THREE.SphereGeometry(0.017, 16, 10)), scleraMat);
  teeth.scale.set(1, 0.18, 0.2);
  teeth.position.set(0, 0.0745, 0.1);
  headGroup.add(teeth);

  const upperLip = new THREE.Mesh(track(createCapsule(0.0041, 0.03, 8, 6)), smileMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, 0.0785, 0.0985);
  headGroup.add(upperLip);

  const smileMesh = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.022, 0.0052, 10, 22, Math.PI * 0.74)),
    smileMat
  );
  smileMesh.rotation.z = Math.PI + Math.PI * 0.13;
  smileMesh.position.set(0, 0.0825, 0.0985);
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
