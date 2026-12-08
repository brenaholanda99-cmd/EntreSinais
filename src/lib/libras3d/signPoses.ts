import * as THREE from 'three';

export interface FingerAngles {
  mcp: number;
  pip: number;
  dip: number;
  spread?: number;
}

export interface HandShapePose {
  id: string;
  legenda: string;
  /** Avanço do polegar para fora do plano da palma (+Z) */
  thumbForward: number;
  /** Rotação do polegar ao redor do eixo Y rumo aos dedos */
  thumbTwist: number;
  /** Abertura lateral do polegar (positivo = afasta do indicador; negativo = cruza palma) */
  thumbSplay: number;
  /** Flexão das falanges média e distal do polegar */
  thumbCurl: number;
  index: FingerAngles;
  middle: FingerAngles;
  ring: FingerAngles;
  pinky: FingerAngles;
}

export interface ArmPoseTarget {
  wristPos: [number, number, number];
  /** Quaternion [x, y, z, w] garantindo interpolação esférica (SLERP) sem giros bruscos */
  handQuat: [number, number, number, number];
  handShape: HandShapePose;
}

export interface SignPoseSample {
  stepIdx: 0 | 1;
  localT: number;
  leftArm: ArmPoseTarget;
  rightArm: ArmPoseTarget;
  headPitch: number;
  headYaw: number;
  eyebrowLift: number;
  smileAmount: number;
  fingerLegend: string;
  trajectoryPoints: [number, number, number][];
  trajectoryColor: number;
}

function qFromEuler(rx: number, ry: number, rz: number): [number, number, number, number] {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  return [q.x, q.y, q.z, q.w];
}

// --- Configurações de Mão Reais em Libras ---

export const HAND_RELAXED: HandShapePose = {
  id: 'RELAXED',
  legenda: 'Mão relaxada em repouso',
  thumbForward: 0.3,
  thumbTwist: 0.45,
  thumbSplay: 0.28,
  thumbCurl: 0.28,
  index: { mcp: 0.28, pip: 0.36, dip: 0.22, spread: 0.04 },
  middle: { mcp: 0.32, pip: 0.4, dip: 0.24, spread: 0 },
  ring: { mcp: 0.36, pip: 0.44, dip: 0.26, spread: -0.04 },
  pinky: { mcp: 0.4, pip: 0.46, dip: 0.28, spread: -0.08 },
};

/** Pinça fechada / "coxinha": todas as pontas dos dedos reunidas tocando o polegar (início de BOM) */
export const HAND_PINCH_CLOSED: HandShapePose = {
  id: 'PINCH_CLOSED',
  legenda: 'Pontas dos dedos reunidas tocando o polegar junto ao queixo/boca (início de BOM)',
  thumbForward: 0.68,
  thumbTwist: 1.05,
  thumbSplay: -0.02,
  thumbCurl: 0.26,
  index: { mcp: 0.88, pip: 0.56, dip: 0.28, spread: -0.1 },
  middle: { mcp: 0.9, pip: 0.58, dip: 0.28, spread: -0.02 },
  ring: { mcp: 0.93, pip: 0.62, dip: 0.3, spread: 0.06 },
  pinky: { mcp: 0.96, pip: 0.66, dip: 0.34, spread: 0.14 },
};

/** Mão aberta com palma voltada para cima/frente (término de BOM e livro aberto) */
export const HAND_OPEN_SPREAD: HandShapePose = {
  id: 'OPEN_SPREAD',
  legenda: 'Mão aberta com dedos estendidos para frente e palma para cima (término de BOM)',
  thumbForward: 0.28,
  thumbTwist: 0.38,
  thumbSplay: 0.62,
  thumbCurl: 0.08,
  index: { mcp: 0.04, pip: 0.05, dip: 0.03, spread: 0.08 },
  middle: { mcp: 0.03, pip: 0.04, dip: 0.03, spread: 0.01 },
  ring: { mcp: 0.04, pip: 0.05, dip: 0.03, spread: -0.04 },
  pinky: { mcp: 0.06, pip: 0.07, dip: 0.04, spread: -0.1 },
};

/** Mão plana com dedos juntos e estendidos */
export const HAND_FLAT_TOGETHER: HandShapePose = {
  id: 'FLAT_TOGETHER',
  legenda: 'Mão plana com os 4 dedos juntos e estendidos',
  thumbForward: 0.3,
  thumbTwist: 0.6,
  thumbSplay: 0.24,
  thumbCurl: 0.18,
  index: { mcp: 0.03, pip: 0.04, dip: 0.02, spread: -0.03 },
  middle: { mcp: 0.03, pip: 0.04, dip: 0.02, spread: 0 },
  ring: { mcp: 0.04, pip: 0.05, dip: 0.03, spread: 0.02 },
  pinky: { mcp: 0.05, pip: 0.06, dip: 0.03, spread: 0.04 },
};

/** Letra D do alfabeto manual: indicador estendido reto; polegar unido às pontas dos outros 3 dedos em círculo */
export const HAND_LETTER_D: HandShapePose = {
  id: 'LETTER_D',
  legenda: 'Letra D: indicador estendido e polegar fechado em círculo com os demais dedos (DIA)',
  thumbForward: 0.58,
  thumbTwist: 1.15,
  thumbSplay: 0.1,
  thumbCurl: 0.58,
  index: { mcp: 0.02, pip: 0.02, dip: 0.02, spread: 0.05 },
  middle: { mcp: 1.08, pip: 1.15, dip: 0.75, spread: 0 },
  ring: { mcp: 1.14, pip: 1.18, dip: 0.78, spread: 0 },
  pinky: { mcp: 1.18, pip: 1.2, dip: 0.8, spread: 0 },
};

/** Punho fechado com polegar estendido para cima (Positivo / Tudo bem / Ajudar) */
export const HAND_THUMBS_UP: HandShapePose = {
  id: 'THUMBS_UP',
  legenda: '4 dedos fechados na palma + polegar estendido para cima',
  thumbForward: 0.16,
  thumbTwist: 0.18,
  thumbSplay: 0.78,
  thumbCurl: 0.04,
  index: { mcp: 1.48, pip: 1.55, dip: 1.15, spread: 0 },
  middle: { mcp: 1.52, pip: 1.58, dip: 1.18, spread: 0 },
  ring: { mcp: 1.54, pip: 1.58, dip: 1.18, spread: 0 },
  pinky: { mcp: 1.56, pip: 1.6, dip: 1.2, spread: 0 },
};

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();

function slerpQuat(
  a: [number, number, number, number],
  b: [number, number, number, number],
  t: number
): [number, number, number, number] {
  _qa.set(a[0], a[1], a[2], a[3]);
  _qb.set(b[0], b[1], b[2], b[3]);
  _qa.slerp(_qb, t);
  return [_qa.x, _qa.y, _qa.z, _qa.w];
}

function lerpFinger(a: FingerAngles, b: FingerAngles, t: number): FingerAngles {
  return {
    mcp: lerp(a.mcp, b.mcp, t),
    pip: lerp(a.pip, b.pip, t),
    dip: lerp(a.dip, b.dip, t),
    spread: lerp(a.spread ?? 0, b.spread ?? 0, t),
  };
}

function lerpHandShape(a: HandShapePose, b: HandShapePose, t: number): HandShapePose {
  return {
    id: t < 0.5 ? a.id : b.id,
    legenda: t < 0.5 ? a.legenda : b.legenda,
    thumbForward: lerp(a.thumbForward, b.thumbForward, t),
    thumbTwist: lerp(a.thumbTwist, b.thumbTwist, t),
    thumbSplay: lerp(a.thumbSplay, b.thumbSplay, t),
    thumbCurl: lerp(a.thumbCurl, b.thumbCurl, t),
    index: lerpFinger(a.index, b.index, t),
    middle: lerpFinger(a.middle, b.middle, t),
    ring: lerpFinger(a.ring, b.ring, t),
    pinky: lerpFinger(a.pinky, b.pinky, t),
  };
}

function lerpArm(a: ArmPoseTarget, b: ArmPoseTarget, t: number): ArmPoseTarget {
  return {
    wristPos: lerp3(a.wristPos, b.wristPos, t),
    handQuat: slerpQuat(a.handQuat, b.handQuat, t),
    handShape: lerpHandShape(a.handShape, b.handShape, t),
  };
}

const RIGHT_ARM_REST: ArmPoseTarget = {
  wristPos: [-0.21, 0.94, 0.08],
  handQuat: qFromEuler(0.15, 0.25, 0.1),
  handShape: HAND_RELAXED,
};

const LEFT_ARM_REST: ArmPoseTarget = {
  wristPos: [0.21, 0.94, 0.08],
  handQuat: qFromEuler(0.15, -0.25, -0.1),
  handShape: HAND_RELAXED,
};

/**
 * Calcula poses 3D para cada sinal em `progress` [0..1].
 * Referência oficial de Bom dia: vídeo Incluir Tecnologia (https://youtu.be/0Blw0JGc59I)
 * - Etapa 1 (BOM): mão fechada em pinça junto ao queixo/boca (f1.jpg) abrindo para frente com palma para cima.
 * - Etapa 2 (DIA): mão em letra D inicia cruzando na frente do peito à esquerda do sinalizante (+X, f2.jpg)
 *   e desliza em arco horizontal até o lado direito (-X, f3.jpg) com indicador reto para cima.
 */
export function sampleSignPose(signId: string, rawProgress: number): SignPoseSample {
  const progress = ((rawProgress % 1) + 1) % 1;
  const stepIdx: 0 | 1 = progress < 0.5 ? 0 : 1;
  const rawLocal = stepIdx === 0 ? progress * 2 : (progress - 0.5) * 2;
  const t = easeInOut(rawLocal);

  if (signId === 'sign-bom-dia') {
    // Frame 1 (0Blw0JGc59I): pinça fechada encostando junto ao queixo/boca, costas da mão à frente-direita
    const bomStart: ArmPoseTarget = {
      wristPos: [-0.025, 1.385, 0.165],
      handQuat: qFromEuler(0.2, 2.75, 0.05),
      handShape: HAND_PINCH_CLOSED,
    };
    // Término de BOM: abre suavemente para frente com palma para cima (sem girar o punho lateralmente)
    const bomEnd: ArmPoseTarget = {
      wristPos: [-0.04, 1.32, 0.34],
      handQuat: qFromEuler(-1.18, 2.95, 0.04),
      handShape: HAND_OPEN_SPREAD,
    };

    // Frame 2 (0Blw0JGc59I): mão direita em D cruza à esquerda do peito (+X = +0.13) com indicador inclinado 38°
    const diaStart: ArmPoseTarget = {
      wristPos: [0.13, 1.18, 0.25],
      handQuat: qFromEuler(0.06, -0.35, -0.66),
      handShape: HAND_LETTER_D,
    };
    // Frame 3 (0Blw0JGc59I): varre horizontalmente pelo peito até o ombro/lado direito (-X = -0.25) com indicador para cima
    const diaEnd: ArmPoseTarget = {
      wristPos: [-0.25, 1.32, 0.25],
      handQuat: qFromEuler(0.06, -0.15, 0.14),
      handShape: HAND_LETTER_D,
    };

    if (stepIdx === 0) {
      // Pausa breve na pinça fechada junto ao queixo (t < 0.22) para leitura exata igual ao f1 do vídeo, depois abre para frente
      const openT = t < 0.2 ? 0 : easeInOut((t - 0.2) / 0.8);
      return {
        stepIdx,
        localT: t,
        leftArm: LEFT_ARM_REST,
        rightArm: lerpArm(bomStart, bomEnd, openT),
        headPitch: lerp(0.02, -0.02, openT),
        headYaw: 0,
        eyebrowLift: 0.15,
        smileAmount: 0.82,
        fingerLegend:
          openT < 0.4
            ? 'Pinça fechada encostando junto à boca/queixo (início de BOM — igual ao vídeo)'
            : 'Dedos abrindo para frente com palma para cima (conclusão de BOM)',
        trajectoryPoints: [
          [-0.02, 1.44, 0.17],
          [-0.03, 1.4, 0.26],
          [-0.04, 1.35, 0.38],
        ],
        trajectoryColor: 0x38bdf8,
      };
    }

    // Transição rápida para o lado esquerdo do peito (0..0.24) + movimento contínuo de varredura D da esquerda para a direita (0.24..1.0)
    const armDia =
      t < 0.24
        ? lerpArm(bomEnd, diaStart, easeInOut(t / 0.24))
        : lerpArm(diaStart, diaEnd, easeInOut((t - 0.24) / 0.76));

    return {
      stepIdx,
      localT: t,
      leftArm: LEFT_ARM_REST,
      rightArm: armDia,
      headPitch: -0.02,
      headYaw: lerp(0.04, -0.05, t),
      eyebrowLift: 0.2,
      smileAmount: 0.88,
      fingerLegend:
        'Letra D cruzando da esquerda do peito até o lado direito com indicador erguido (DIA)',
      trajectoryPoints: [
        [0.14, 1.25, 0.27],
        [-0.06, 1.29, 0.3],
        [-0.25, 1.38, 0.27],
      ],
      trajectoryColor: 0x2dd4bf,
    };
  }

  if (signId === 'sign-tudo-bem') {
    const step1Start: ArmPoseTarget = {
      wristPos: [-0.025, 1.385, 0.165],
      handQuat: qFromEuler(0.2, 2.75, 0.05),
      handShape: HAND_PINCH_CLOSED,
    };
    const step1End: ArmPoseTarget = {
      wristPos: [-0.045, 1.32, 0.34],
      handQuat: qFromEuler(-1.18, 2.95, 0.04),
      handShape: HAND_OPEN_SPREAD,
    };
    const step2Start: ArmPoseTarget = {
      wristPos: [-0.1, 1.21, 0.32],
      handQuat: qFromEuler(0.05, -0.35, 1.56),
      handShape: HAND_THUMBS_UP,
    };
    const step2Peak: ArmPoseTarget = {
      wristPos: [-0.1, 1.28, 0.37],
      handQuat: qFromEuler(-0.08, -0.3, 1.56),
      handShape: HAND_THUMBS_UP,
    };

    if (stepIdx === 0) {
      const openT = t < 0.2 ? 0 : easeInOut((t - 0.2) / 0.8);
      return {
        stepIdx,
        localT: t,
        leftArm: LEFT_ARM_REST,
        rightArm: lerpArm(step1Start, step1End, openT),
        headPitch: 0,
        headYaw: 0,
        eyebrowLift: 0.15,
        smileAmount: 0.7,
        fingerLegend: 'Pinça fechada junto à boca abrindo para frente (BOM / TUDO)',
        trajectoryPoints: [
          [-0.02, 1.43, 0.17],
          [-0.035, 1.39, 0.26],
          [-0.045, 1.35, 0.36],
        ],
        trajectoryColor: 0x38bdf8,
      };
    }

    const liftPhase = Math.sin(t * Math.PI);
    const armPose =
      t < 0.25
        ? lerpArm(step1End, step2Start, easeInOut(t / 0.25))
        : lerpArm(step2Start, step2Peak, liftPhase);

    return {
      stepIdx,
      localT: t,
      leftArm: LEFT_ARM_REST,
      rightArm: armPose,
      headPitch: lerp(0, -0.05, liftPhase),
      headYaw: lerp(0, 0.05, liftPhase),
      eyebrowLift: lerp(0.15, 1.0, liftPhase),
      smileAmount: 0.58,
      fingerLegend: 'Punho fechado com polegar estendido para cima + sobrancelhas interrogativas',
      trajectoryPoints: [
        [-0.1, 1.24, 0.33],
        [-0.1, 1.33, 0.37],
      ],
      trajectoryColor: 0x2dd4bf,
    };
  }

  if (signId === 'sign-obrigado') {
    const approachPose: ArmPoseTarget = {
      wristPos: [-0.07, 1.44, 0.25],
      handQuat: qFromEuler(-0.2, Math.PI - 0.35, 0),
      handShape: HAND_FLAT_TOGETHER,
    };
    const foreheadTouch: ArmPoseTarget = {
      wristPos: [-0.02, 1.49, 0.165],
      handQuat: qFromEuler(-0.26, Math.PI, 0),
      handShape: HAND_FLAT_TOGETHER,
    };
    const forwardThank: ArmPoseTarget = {
      wristPos: [-0.09, 1.3, 0.42],
      handQuat: qFromEuler(-0.95, Math.PI - 0.15, 0.08),
      handShape: HAND_FLAT_TOGETHER,
    };

    if (stepIdx === 0) {
      return {
        stepIdx,
        localT: t,
        leftArm: LEFT_ARM_REST,
        rightArm: lerpArm(approachPose, foreheadTouch, t),
        headPitch: lerp(0, -0.03, t),
        headYaw: 0,
        eyebrowLift: 0.1,
        smileAmount: 0.8,
        fingerLegend: 'Mão plana (4 dedos juntos e estendidos) tocando o centro da testa',
        trajectoryPoints: [
          [-0.07, 1.48, 0.26],
          [-0.02, 1.58, 0.17],
        ],
        trajectoryColor: 0xf59e0b,
      };
    }

    return {
      stepIdx,
      localT: t,
      leftArm: LEFT_ARM_REST,
      rightArm: lerpArm(foreheadTouch, forwardThank, t),
      headPitch: lerp(-0.03, 0.12, Math.sin(t * Math.PI * 0.85)),
      headYaw: 0,
      eyebrowLift: 0.15,
      smileAmount: 0.9,
      fingerLegend: 'Mão plana saindo da testa em arco suave para frente',
      trajectoryPoints: [
        [-0.02, 1.58, 0.17],
        [-0.055, 1.47, 0.32],
        [-0.09, 1.33, 0.44],
      ],
      trajectoryColor: 0x38bdf8,
    };
  }

  if (signId === 'sign-por-favor') {
    const rightJoin: ArmPoseTarget = {
      wristPos: [-0.022, 1.18, 0.31],
      handQuat: qFromEuler(0.14, 1.54, 0.12),
      handShape: HAND_FLAT_TOGETHER,
    };
    const leftJoin: ArmPoseTarget = {
      wristPos: [0.022, 1.18, 0.31],
      handQuat: qFromEuler(0.14, -1.54, -0.12),
      handShape: HAND_FLAT_TOGETHER,
    };

    const pullIn = stepIdx === 0 ? lerp(0.05, 0, t) : Math.sin(t * Math.PI) * -0.06;
    const dipY = stepIdx === 0 ? 0 : Math.sin(t * Math.PI) * -0.025;
    const rightCur: ArmPoseTarget = {
      ...rightJoin,
      wristPos: [
        rightJoin.wristPos[0] - (stepIdx === 0 ? lerp(0.05, 0, t) : 0),
        rightJoin.wristPos[1] + dipY,
        rightJoin.wristPos[2] + pullIn,
      ],
    };
    const leftCur: ArmPoseTarget = {
      ...leftJoin,
      wristPos: [
        leftJoin.wristPos[0] + (stepIdx === 0 ? lerp(0.05, 0, t) : 0),
        leftJoin.wristPos[1] + dipY,
        leftJoin.wristPos[2] + pullIn,
      ],
    };

    return {
      stepIdx,
      localT: t,
      leftArm: leftCur,
      rightArm: rightCur,
      headPitch: stepIdx === 1 ? 0.08 * Math.sin(t * Math.PI) : 0.02,
      headYaw: stepIdx === 1 ? 0.07 * Math.sin(t * Math.PI) : 0,
      eyebrowLift: stepIdx === 1 ? 0.35 * Math.sin(t * Math.PI) : 0.1,
      smileAmount: 0.65,
      fingerLegend: 'Duas mãos planas unidas palma a palma à frente do peito em gesto polido',
      trajectoryPoints: [
        [0, 1.24, 0.36],
        [0, 1.22, 0.26],
      ],
      trajectoryColor: 0x2dd4bf,
    };
  }

  if (signId === 'sign-escola') {
    const rightRoofStart: ArmPoseTarget = {
      wristPos: [-0.135, 1.26, 0.31],
      handQuat: qFromEuler(0.76, 1.48, 0.15),
      handShape: HAND_FLAT_TOGETHER,
    };
    const leftRoofStart: ArmPoseTarget = {
      wristPos: [0.135, 1.26, 0.31],
      handQuat: qFromEuler(0.76, -1.48, -0.15),
      handShape: HAND_FLAT_TOGETHER,
    };
    const rightRoofEnd: ArmPoseTarget = {
      ...rightRoofStart,
      wristPos: [-0.092, 1.31, 0.32],
    };
    const leftRoofEnd: ArmPoseTarget = {
      ...leftRoofStart,
      wristPos: [0.092, 1.31, 0.32],
    };

    const rightBookClosed: ArmPoseTarget = {
      wristPos: [-0.046, 1.14, 0.34],
      handQuat: qFromEuler(-1.42, 0.25, 2.55),
      handShape: HAND_FLAT_TOGETHER,
    };
    const leftBookClosed: ArmPoseTarget = {
      wristPos: [0.046, 1.14, 0.34],
      handQuat: qFromEuler(-1.42, -0.25, -2.55),
      handShape: HAND_FLAT_TOGETHER,
    };
    const rightBookOpen: ArmPoseTarget = {
      wristPos: [-0.082, 1.14, 0.34],
      handQuat: qFromEuler(-1.48, 0.12, Math.PI),
      handShape: HAND_OPEN_SPREAD,
    };
    const leftBookOpen: ArmPoseTarget = {
      wristPos: [0.082, 1.14, 0.34],
      handQuat: qFromEuler(-1.48, -0.12, -Math.PI),
      handShape: HAND_OPEN_SPREAD,
    };

    if (stepIdx === 0) {
      return {
        stepIdx,
        localT: t,
        leftArm: lerpArm(leftRoofStart, leftRoofEnd, t),
        rightArm: lerpArm(rightRoofStart, rightRoofEnd, t),
        headPitch: 0,
        headYaw: 0,
        eyebrowLift: 0.12,
        smileAmount: 0.6,
        fingerLegend: 'CASA: pontas dos dedos das duas mãos unidas formando telhado',
        trajectoryPoints: [
          [-0.135, 1.33, 0.32],
          [-0.02, 1.42, 0.32],
          [0.135, 1.33, 0.32],
        ],
        trajectoryColor: 0x38bdf8,
      };
    }

    const openOsc = (Math.sin(t * Math.PI * 2 - Math.PI / 2) + 1) / 2;
    const dropT = Math.min(1, t * 2.6);
    const lArm =
      t < 0.38
        ? lerpArm(leftRoofEnd, leftBookOpen, easeInOut(dropT))
        : lerpArm(leftBookClosed, leftBookOpen, openOsc);
    const rArm =
      t < 0.38
        ? lerpArm(rightRoofEnd, rightBookOpen, easeInOut(dropT))
        : lerpArm(rightBookClosed, rightBookOpen, openOsc);

    return {
      stepIdx,
      localT: t,
      leftArm: lArm,
      rightArm: rArm,
      headPitch: 0.08,
      headYaw: 0,
      eyebrowLift: 0.08,
      smileAmount: 0.55,
      fingerLegend: 'ESTUDAR: palmas voltadas para cima abrindo suavemente como um livro',
      trajectoryPoints: [
        [0, 1.37, 0.33],
        [0, 1.18, 0.36],
      ],
      trajectoryColor: 0x2dd4bf,
    };
  }

  // sign-ajuda ("Ajuda / Ajudar")
  const baseLeftStart: ArmPoseTarget = {
    wristPos: [0.02, 1.13, 0.3],
    handQuat: qFromEuler(-1.48, -0.25, -Math.PI),
    handShape: HAND_FLAT_TOGETHER,
  };
  const domRightStart: ArmPoseTarget = {
    wristPos: [-0.015, 1.19, 0.32],
    handQuat: qFromEuler(0.05, -0.35, 1.57),
    handShape: HAND_THUMBS_UP,
  };
  const baseLeftEnd: ArmPoseTarget = {
    ...baseLeftStart,
    wristPos: [0.02, 1.16, 0.45],
  };
  const domRightEnd: ArmPoseTarget = {
    ...domRightStart,
    wristPos: [-0.015, 1.22, 0.47],
  };

  if (stepIdx === 0) {
    const settleL = lerpArm(
      { ...baseLeftStart, wristPos: [0.08, 1.11, 0.27] },
      baseLeftStart,
      t
    );
    const settleR = lerpArm(
      { ...domRightStart, wristPos: [-0.1, 1.25, 0.28] },
      domRightStart,
      t
    );
    return {
      stepIdx,
      localT: t,
      leftArm: settleL,
      rightArm: settleR,
      headPitch: 0.04,
      headYaw: 0,
      eyebrowLift: 0.15,
      smileAmount: 0.7,
      fingerLegend: 'Punho com polegar levantado apoiando-se sobre a palma aberta da outra mão',
      trajectoryPoints: [
        [-0.08, 1.26, 0.29],
        [0, 1.21, 0.32],
      ],
      trajectoryColor: 0xf59e0b,
    };
  }

  return {
    stepIdx,
    localT: t,
    leftArm: lerpArm(baseLeftStart, baseLeftEnd, t),
    rightArm: lerpArm(domRightStart, domRightEnd, t),
    headPitch: lerp(0.04, 0.09, t),
    headYaw: 0,
    eyebrowLift: 0.25,
    smileAmount: 0.75,
    fingerLegend: 'Conjunto das duas mãos deslizando para frente ("Eu ajudo você")',
    trajectoryPoints: [
      [0, 1.2, 0.32],
      [0, 1.23, 0.48],
    ],
    trajectoryColor: 0x2dd4bf,
  };
}
