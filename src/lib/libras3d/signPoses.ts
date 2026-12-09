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

const _bx = new THREE.Vector3();
const _by = new THREE.Vector3();
const _bz = new THREE.Vector3();
const _bm = new THREE.Matrix4();
const _bq = new THREE.Quaternion();

/**
 * Constrói quaternion da mão diretamente a partir dos eixos anatômicos no espaço do intérprete:
 * - fingerDir: direção dos dedos estendidos (+Y local da mão)
 * - palmDir: normal da palma da mão (+Z local da mão)
 */
function qFromHandAxes(
  fingerDir: [number, number, number],
  palmDir: [number, number, number]
): [number, number, number, number] {
  _by.set(fingerDir[0], fingerDir[1], fingerDir[2]).normalize();
  _bz.set(palmDir[0], palmDir[1], palmDir[2]);
  _bz.addScaledVector(_by, -_bz.dot(_by));
  if (_bz.lengthSq() < 1e-6) {
    _bz.set(0, 0, 1).addScaledVector(_by, -_by.z);
  }
  _bz.normalize();
  _bx.crossVectors(_by, _bz).normalize();
  _bm.makeBasis(_bx, _by, _bz);
  _bq.setFromRotationMatrix(_bm);
  return [_bq.x, _bq.y, _bq.z, _bq.w];
}

// --- Configurações de Mão Reais em Libras (baseadas frame a frame no canal Incluir Tecnologia) ---

export const HAND_RELAXED: HandShapePose = {
  id: 'RELAXED',
  legenda: 'Mão relaxada em repouso ou apoio suave',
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

/** Mão aberta com palma estendida (término de BOM e apoio em Estudar) */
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

/** Mão plana com 4 dedos juntos e polegar aberto naturalmente (Obrigado, Por favor, Ajudar) */
export const HAND_FLAT_THUMB_OUT: HandShapePose = {
  id: 'FLAT_THUMB_OUT',
  legenda: '4 dedos juntos estendidos com polegar aberto lateralmente',
  thumbForward: 0.16,
  thumbTwist: 0.22,
  thumbSplay: 0.72,
  thumbCurl: 0.06,
  index: { mcp: 0.03, pip: 0.04, dip: 0.02, spread: -0.02 },
  middle: { mcp: 0.03, pip: 0.04, dip: 0.02, spread: 0 },
  ring: { mcp: 0.04, pip: 0.05, dip: 0.03, spread: 0.02 },
  pinky: { mcp: 0.05, pip: 0.06, dip: 0.03, spread: 0.04 },
};

/** Mão plana com dedos e polegar unidos (telhado de Casa) */
export const HAND_FLAT_TOGETHER: HandShapePose = {
  id: 'FLAT_TOGETHER',
  legenda: 'Mão plana com todos os dedos juntos e estendidos',
  thumbForward: 0.28,
  thumbTwist: 0.58,
  thumbSplay: 0.24,
  thumbCurl: 0.14,
  index: { mcp: 0.03, pip: 0.04, dip: 0.02, spread: -0.03 },
  middle: { mcp: 0.03, pip: 0.04, dip: 0.02, spread: 0 },
  ring: { mcp: 0.04, pip: 0.05, dip: 0.03, spread: 0.02 },
  pinky: { mcp: 0.05, pip: 0.06, dip: 0.03, spread: 0.04 },
};

/** Letra D do alfabeto manual: indicador estendido reto; polegar unido às pontas dos outros 3 dedos em círculo */
export const HAND_LETTER_D: HandShapePose = {
  id: 'LETTER_D',
  legenda: 'Letra D: indicador estendido e polegar fechado em círculo com os demais dedos (DIA)',
  thumbForward: 0.6,
  thumbTwist: 0.6,
  thumbSplay: 0.04,
  thumbCurl: 0.34,
  index: { mcp: 0.02, pip: 0.02, dip: 0.02, spread: 0.05 },
  middle: { mcp: 0.96, pip: 1.05, dip: 0.66, spread: 0 },
  ring: { mcp: 1.03, pip: 1.1, dip: 0.7, spread: 0 },
  pinky: { mcp: 1.08, pip: 1.14, dip: 0.74, spread: 0 },
};

/** Punho fechado com polegar estendido para cima (Tudo bem) */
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

/** Mão esquerda em configuração "1" (apenas indicador estendido horizontalmente para apoiar a base da outra mão em Ajudar) */
export const HAND_HELP_SUPPORT: HandShapePose = {
  id: 'HELP_SUPPORT',
  legenda: 'Apenas dedo indicador estendido horizontalmente como apoio sob a base da outra mão; demais dedos fechados',
  thumbForward: 0.44,
  thumbTwist: 0.92,
  thumbSplay: 0.06,
  thumbCurl: 0.56,
  index: { mcp: 0.04, pip: 0.04, dip: 0.02, spread: 0 },
  middle: { mcp: 1.48, pip: 1.54, dip: 1.14, spread: 0 },
  ring: { mcp: 1.52, pip: 1.56, dip: 1.16, spread: 0 },
  pinky: { mcp: 1.54, pip: 1.58, dip: 1.18, spread: 0 },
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
  handQuat: qFromHandAxes([-0.05, -0.86, 0.5], [0.95, 0.04, 0.25]),
  handShape: HAND_RELAXED,
};

const LEFT_ARM_REST: ArmPoseTarget = {
  wristPos: [0.21, 0.94, 0.08],
  handQuat: qFromHandAxes([0.05, -0.86, 0.5], [-0.95, 0.04, 0.25]),
  handShape: HAND_RELAXED,
};

/**
 * Calcula poses 3D para cada sinal em `progress` [0..1] usando os vídeos do canal
 * Incluir Tecnologia (@incluirtecnologia) analisados frame a frame:
 * - Bom dia: 0Blw0JGc59I
 * - Tudo bem: UvWb6tBUx6w / ix4-tXaO2Ck
 * - Obrigado: HqAhzPbdn8w / _X2i1MXPCkA
 * - Por favor: nbPUilZ0tcA / ZONwauXiwRc
 * - Escola (Casa + Estudar): xjxjTMBoNjE + bNjQVwyxSGk
 * - Ajudar: nbWILiYKk5I
 */
export function sampleSignPose(signId: string, rawProgress: number): SignPoseSample {
  const progress = ((rawProgress % 1) + 1) % 1;
  const stepIdx: 0 | 1 = progress < 0.5 ? 0 : 1;
  const rawLocal = stepIdx === 0 ? progress * 2 : (progress - 0.5) * 2;
  const t = easeInOut(rawLocal);

  // 1. BOM DIA (Incluir Tecnologia: 0Blw0JGc59I)
  if (signId === 'sign-bom-dia') {
    // Frame 1: pinça fechada encostando junto ao queixo/boca
    const bomStart: ArmPoseTarget = {
      wristPos: [-0.03, 1.385, 0.17],
      handQuat: qFromHandAxes([0.06, 0.96, -0.26], [0.34, 0.25, -0.9]),
      handShape: HAND_PINCH_CLOSED,
    };
    // Abertura de BOM para frente com palma para cima
    const bomEnd: ArmPoseTarget = {
      wristPos: [-0.045, 1.31, 0.34],
      handQuat: qFromHandAxes([0.22, 0.36, 0.91], [-0.12, 0.94, -0.32]),
      handShape: HAND_OPEN_SPREAD,
    };

    // Waypoint anatômico de pronação: palma vira para a esquerda (+X) enquanto fecha em D
    const bomToDiaMid: ArmPoseTarget = {
      wristPos: [0.03, 1.24, 0.3],
      handQuat: qFromHandAxes([0.48, 0.72, 0.5], [0.88, -0.36, -0.32]),
      handShape: HAND_LETTER_D,
    };

    // Frame 2 (hqdefault.jpg de 0Blw0JGc59I): mão em D cruza na frente do peito à esquerda (+X), dorso voltado para cima/frente e indicador diagonal
    const diaStart: ArmPoseTarget = {
      wristPos: [0.1, 1.18, 0.26],
      handQuat: qFromHandAxes([0.6, 0.76, 0.24], [0.32, -0.68, 0.66]),
      handShape: HAND_LETTER_D,
    };
    // Frame 3 (3.jpg de 0Blw0JGc59I): varredura horizontal até o lado direito (-X) com indicador erguido e palma aberta à frente
    const diaEnd: ArmPoseTarget = {
      wristPos: [-0.21, 1.32, 0.27],
      handQuat: qFromHandAxes([-0.06, 0.98, 0.18], [0.16, -0.12, 0.98]),
      handShape: HAND_LETTER_D,
    };

    if (stepIdx === 0) {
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
            ? 'Pinça fechada encostando junto à boca/queixo (início de BOM)'
            : 'Dedos abrindo para frente com palma para cima (conclusão de BOM)',
        trajectoryPoints: [
          [-0.02, 1.44, 0.17],
          [-0.03, 1.4, 0.26],
          [-0.04, 1.35, 0.37],
        ],
        trajectoryColor: 0x38bdf8,
      };
    }

    let armDia: ArmPoseTarget;
    if (t < 0.14) {
      armDia = lerpArm(bomEnd, bomToDiaMid, easeInOut(t / 0.14));
    } else if (t < 0.28) {
      armDia = lerpArm(bomToDiaMid, diaStart, easeInOut((t - 0.14) / 0.14));
    } else {
      armDia = lerpArm(diaStart, diaEnd, easeInOut((t - 0.28) / 0.72));
    }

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
        'Letra D cruzando do lado esquerdo do peito até o ombro direito (DIA)',
      trajectoryPoints: [
        [0.11, 1.25, 0.27],
        [-0.06, 1.29, 0.3],
        [-0.22, 1.38, 0.27],
      ],
      trajectoryColor: 0x2dd4bf,
    };
  }

  // 2. TUDO BEM (Incluir Tecnologia: UvWb6tBUx6w / ix4-tXaO2Ck)
  if (signId === 'sign-tudo-bem') {
    const step1Start: ArmPoseTarget = {
      wristPos: [-0.03, 1.385, 0.17],
      handQuat: qFromHandAxes([0.06, 0.96, -0.26], [0.34, 0.25, -0.9]),
      handShape: HAND_PINCH_CLOSED,
    };
    // Frame 2 de ix4-tXaO2Ck / UvWb6tBUx6w: mão abre diante do queixo/boca antes de fechar no positivo
    const step1End: ArmPoseTarget = {
      wristPos: [-0.04, 1.34, 0.3],
      handQuat: qFromHandAxes([0.16, 0.72, 0.67], [-0.15, 0.58, -0.8]),
      handShape: HAND_OPEN_SPREAD,
    };
    // Frame 3 / hqdefault de UvWb6tBUx6w: punho fechado com polegar para cima à frente do peito direito
    const step2Start: ArmPoseTarget = {
      wristPos: [-0.08, 1.23, 0.3],
      handQuat: qFromHandAxes([0.66, 0.22, 0.72], [0.74, 0, -0.67]),
      handShape: HAND_THUMBS_UP,
    };
    const step2Peak: ArmPoseTarget = {
      wristPos: [-0.08, 1.28, 0.33],
      handQuat: qFromHandAxes([0.62, 0.3, 0.72], [0.75, -0.05, -0.66]),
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
        fingerLegend: 'Pinça fechada junto ao queixo abrindo diante da boca (BOM / TUDO)',
        trajectoryPoints: [
          [-0.02, 1.43, 0.17],
          [-0.035, 1.4, 0.24],
          [-0.04, 1.37, 0.32],
        ],
        trajectoryColor: 0x38bdf8,
      };
    }

    const liftPhase = Math.sin(t * Math.PI);
    const armPose =
      t < 0.28
        ? lerpArm(step1End, step2Start, easeInOut(t / 0.28))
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
      fingerLegend: 'Punho fechado com polegar erguido diante do peito + sobrancelhas interrogativas',
      trajectoryPoints: [
        [-0.08, 1.25, 0.31],
        [-0.08, 1.33, 0.34],
      ],
      trajectoryColor: 0x2dd4bf,
    };
  }

  // 3. OBRIGADO / OBRIGADA (Incluir Tecnologia: HqAhzPbdn8w / _X2i1MXPCkA)
  if (signId === 'sign-obrigado') {
    // Frame 1..2 de HqAhzPbdn8w: mão esquerda horizontal sobre o centro do peito (palma para o peito, polegar para cima)
    const leftChestBase: ArmPoseTarget = {
      wristPos: [0.135, 1.13, 0.195],
      handQuat: qFromHandAxes([-0.82, 0.48, 0.3], [-0.15, 0.24, -0.96]),
      handShape: HAND_FLAT_THUMB_OUT,
    };
    // Frame 3 / hqdefault de HqAhzPbdn8w: leve inclinação relaxada da mão esquerda no peito ao concluir
    const leftChestFinish: ArmPoseTarget = {
      wristPos: [0.115, 1.1, 0.22],
      handQuat: qFromHandAxes([-0.74, 0.56, 0.37], [-0.1, 0.42, -0.9]),
      handShape: HAND_FLAT_THUMB_OUT,
    };

    // Frame 1 (1.jpg de HqAhzPbdn8w): mão direita parte de baixo diante do lado direito do tronco
    const rightStartLow: ArmPoseTarget = {
      wristPos: [-0.17, 1.07, 0.24],
      handQuat: qFromHandAxes([0.14, 0.9, 0.41], [0.88, -0.24, -0.41]),
      handShape: HAND_FLAT_THUMB_OUT,
    };
    // Frame 2 (2.jpg de HqAhzPbdn8w): mão direita sobe à lateral direita da testa (dedos diagonais sem tampar os olhos)
    const foreheadTouch: ArmPoseTarget = {
      wristPos: [-0.145, 1.475, 0.185],
      handQuat: qFromHandAxes([0.66, 0.72, -0.2], [-0.18, 0.18, -0.97]),
      handShape: HAND_FLAT_THUMB_OUT,
    };
    // Frame 3 / hqdefault de HqAhzPbdn8w: mão direita afasta-se da testa para frente e levemente à direita
    const forwardThank: ArmPoseTarget = {
      wristPos: [-0.165, 1.43, 0.34],
      handQuat: qFromHandAxes([0.64, 0.7, 0.32], [-0.18, -0.08, -0.98]),
      handShape: HAND_FLAT_THUMB_OUT,
    };

    if (stepIdx === 0) {
      // Sobe do tronco até encostar na testa (0..0.45) e mantém toque nítido na testa (0.45..1.0)
      const riseT = Math.min(1, t / 0.45);
      return {
        stepIdx,
        localT: t,
        leftArm: leftChestBase,
        rightArm: lerpArm(rightStartLow, foreheadTouch, easeInOut(riseT)),
        headPitch: lerp(0.02, -0.02, riseT),
        headYaw: 0,
        eyebrowLift: 0.1,
        smileAmount: 0.78,
        fingerLegend:
          'Mão esquerda sobre o peito; mão direita sobe do tronco até tocar a lateral da testa',
        trajectoryPoints: [
          [-0.17, 1.12, 0.24],
          [-0.16, 1.34, 0.22],
          [-0.1, 1.56, 0.17],
        ],
        trajectoryColor: 0xf59e0b,
      };
    }

    return {
      stepIdx,
      localT: t,
      leftArm: lerpArm(leftChestBase, leftChestFinish, t),
      rightArm: lerpArm(foreheadTouch, forwardThank, t),
      headPitch: lerp(-0.02, 0.1, Math.sin(t * Math.PI * 0.85)),
      headYaw: 0,
      eyebrowLift: 0.15,
      smileAmount: 0.9,
      fingerLegend:
        'Mão direita sai da lateral da testa para frente enquanto a esquerda apoia o peito',
      trajectoryPoints: [
        [-0.1, 1.56, 0.17],
        [-0.13, 1.52, 0.26],
        [-0.15, 1.48, 0.36],
      ],
      trajectoryColor: 0x38bdf8,
    };
  }

  // 4. POR FAVOR (Incluir Tecnologia: nbPUilZ0tcA / ZONwauXiwRc)
  if (signId === 'sign-por-favor') {
    // Frame 1..3 / hqdefault de nbPUilZ0tcA: duas mãos horizontais diante do peito, palmas para o corpo, pontas dos dedos se encontrando e polegares para cima
    const rightBase: ArmPoseTarget = {
      wristPos: [-0.145, 1.24, 0.25],
      handQuat: qFromHandAxes([0.88, 0.14, 0.45], [-0.45, -0.02, -0.89]),
      handShape: HAND_FLAT_THUMB_OUT,
    };
    const leftBase: ArmPoseTarget = {
      wristPos: [0.145, 1.24, 0.25],
      handQuat: qFromHandAxes([-0.88, 0.14, 0.45], [0.45, -0.02, -0.89]),
      handShape: HAND_FLAT_THUMB_OUT,
    };

    const bowPulse = stepIdx === 0 ? lerp(-0.03, 0.02, t) : Math.sin(t * Math.PI * 2) * 0.022;
    const pullZ = stepIdx === 0 ? lerp(0.03, 0, t) : Math.sin(t * Math.PI) * -0.035;

    const rightCur: ArmPoseTarget = {
      ...rightBase,
      wristPos: [
        rightBase.wristPos[0],
        rightBase.wristPos[1] + bowPulse,
        rightBase.wristPos[2] + pullZ,
      ],
    };
    const leftCur: ArmPoseTarget = {
      ...leftBase,
      wristPos: [
        leftBase.wristPos[0],
        leftBase.wristPos[1] + bowPulse,
        leftBase.wristPos[2] + pullZ,
      ],
    };

    return {
      stepIdx,
      localT: t,
      leftArm: leftCur,
      rightArm: rightCur,
      headPitch: stepIdx === 1 ? 0.09 * Math.sin(t * Math.PI) : 0.02,
      headYaw: stepIdx === 1 ? 0.05 * Math.sin(t * Math.PI) : 0,
      eyebrowLift: stepIdx === 1 ? 0.35 * Math.sin(t * Math.PI) : 0.1,
      smileAmount: 0.65,
      fingerLegend:
        'Ambas as mãos horizontais com palmas para o peito, polegares para cima e pontas unidas',
      trajectoryPoints: [
        [0, 1.18, 0.31],
        [0, 1.24, 0.27],
      ],
      trajectoryColor: 0x2dd4bf,
    };
  }

  // 5. ESCOLA = CASA (xjxjTMBoNjE) + ESTUDAR (bNjQVwyxSGk)
  if (signId === 'sign-escola') {
    // Frame de Casa (xjxjTMBoNjE): mãos inclinadas formando telhado, dorsos voltados para o observador
    const rightRoofStart: ArmPoseTarget = {
      wristPos: [-0.14, 1.2, 0.27],
      handQuat: qFromHandAxes([0.64, 0.74, 0.2], [0.58, -0.42, -0.7]),
      handShape: HAND_FLAT_TOGETHER,
    };
    const leftRoofStart: ArmPoseTarget = {
      wristPos: [0.14, 1.2, 0.27],
      handQuat: qFromHandAxes([-0.64, 0.74, 0.2], [-0.58, -0.42, -0.7]),
      handShape: HAND_FLAT_TOGETHER,
    };
    const rightRoofPeak: ArmPoseTarget = {
      ...rightRoofStart,
      wristPos: [-0.105, 1.245, 0.255],
    };
    const leftRoofPeak: ArmPoseTarget = {
      ...leftRoofStart,
      wristPos: [0.105, 1.245, 0.255],
    };

    // Frame de Estudar (bNjQVwyxSGk_hqdefault.jpg): palma esquerda aberta para cima + mão direita batendo suavemente por cima
    const leftStudyBase: ArmPoseTarget = {
      wristPos: [0.075, 1.13, 0.29],
      handQuat: qFromHandAxes([-0.58, 0.14, 0.8], [0.14, 0.98, -0.1]),
      handShape: HAND_OPEN_SPREAD,
    };
    const rightStudyUp: ArmPoseTarget = {
      wristPos: [-0.04, 1.225, 0.3],
      handQuat: qFromHandAxes([0.58, 0.2, 0.79], [-0.36, 0.93, 0.04]),
      handShape: HAND_OPEN_SPREAD,
    };
    const rightStudyTap: ArmPoseTarget = {
      wristPos: [-0.015, 1.155, 0.3],
      handQuat: qFromHandAxes([0.58, 0.16, 0.8], [-0.28, 0.95, 0.04]),
      handShape: HAND_OPEN_SPREAD,
    };

    if (stepIdx === 0) {
      return {
        stepIdx,
        localT: t,
        leftArm: lerpArm(leftRoofStart, leftRoofPeak, t),
        rightArm: lerpArm(rightRoofStart, rightRoofPeak, t),
        headPitch: 0,
        headYaw: 0,
        eyebrowLift: 0.12,
        smileAmount: 0.6,
        fingerLegend: 'CASA: pontas dos dedos unidas no alto formando telhado (dorsos visíveis)',
        trajectoryPoints: [
          [-0.14, 1.28, 0.28],
          [0, 1.37, 0.26],
          [0.14, 1.28, 0.28],
        ],
        trajectoryColor: 0x38bdf8,
      };
    }

    // Desce de CASA para ESTUDAR (0..0.34) e realiza 2 toques da mão direita sobre a palma esquerda (0.34..1.0)
    const tapOsc = (Math.sin((t - 0.34) * Math.PI * 4) + 1) / 2;
    const dropT = Math.min(1, t / 0.34);
    const lArm = t < 0.34 ? lerpArm(leftRoofPeak, leftStudyBase, easeInOut(dropT)) : leftStudyBase;
    const rArm =
      t < 0.34
        ? lerpArm(rightRoofPeak, rightStudyUp, easeInOut(dropT))
        : lerpArm(rightStudyTap, rightStudyUp, tapOsc);

    return {
      stepIdx,
      localT: t,
      leftArm: lArm,
      rightArm: rArm,
      headPitch: 0.08,
      headYaw: 0,
      eyebrowLift: 0.08,
      smileAmount: 0.55,
      fingerLegend:
        'ESTUDAR: palma esquerda aberta para cima recebendo toques da mão direita',
      trajectoryPoints: [
        [0, 1.32, 0.28],
        [-0.02, 1.18, 0.31],
      ],
      trajectoryColor: 0x2dd4bf,
    };
  }

  // 6. AJUDA / AJUDAR (Incluir Tecnologia: nbWILiYKk5I)
  // Frame 1 (1.jpg): mãos partem baixas junto ao tronco;
  // Frame 2 / hqdefault: mão esquerda embaixo fecha os dedos deixando APENAS o dedo indicador estendido horizontalmente,
  // enquanto a mão direita plana erguida (palma para frente/cima) apoia a base diretamente sobre esse dedo indicador.
  const rightHelpLow: ArmPoseTarget = {
    wristPos: [-0.095, 1.06, 0.235],
    handQuat: qFromHandAxes([0.18, 0.98, -0.08], [-0.06, 0.1, 0.99]),
    handShape: HAND_FLAT_TOGETHER,
  };
  const leftHelpLow: ArmPoseTarget = {
    wristPos: [0.14, 1.045, 0.225],
    handQuat: qFromHandAxes([-0.9, -0.08, 0.43], [0.1, 0.36, -0.93]),
    handShape: HAND_HELP_SUPPORT,
  };

  const rightHelpStart: ArmPoseTarget = {
    wristPos: [-0.012, 1.132, 0.285],
    handQuat: qFromHandAxes([0.2, 0.94, -0.26], [-0.08, 0.28, 0.96]),
    handShape: HAND_FLAT_TOGETHER,
  };
  const leftHelpSupportStart: ArmPoseTarget = {
    wristPos: [0.095, 1.076, 0.255],
    handQuat: qFromHandAxes([-0.97, -0.02, 0.24], [0.06, 0.36, -0.93]),
    handShape: HAND_HELP_SUPPORT,
  };

  const rightHelpEnd: ArmPoseTarget = {
    wristPos: [-0.012, 1.158, 0.405],
    handQuat: qFromHandAxes([0.2, 0.95, -0.22], [-0.08, 0.24, 0.97]),
    handShape: HAND_FLAT_TOGETHER,
  };
  const leftHelpSupportEnd: ArmPoseTarget = {
    wristPos: [0.095, 1.102, 0.375],
    handQuat: qFromHandAxes([-0.97, -0.02, 0.24], [0.06, 0.36, -0.93]),
    handShape: HAND_HELP_SUPPORT,
  };

  if (stepIdx === 0) {
    // Sobe e apoia a mão direita sobre o dedo indicador estendido da mão esquerda (0..0.44) e sustenta (0.44..1.0)
    const joinT = Math.min(1, t / 0.44);
    const eJoin = easeInOut(joinT);
    return {
      stepIdx,
      localT: t,
      leftArm: lerpArm(leftHelpLow, leftHelpSupportStart, eJoin),
      rightArm: lerpArm(rightHelpLow, rightHelpStart, eJoin),
      headPitch: 0.03,
      headYaw: 0,
      eyebrowLift: 0.15,
      smileAmount: 0.65,
      fingerLegend:
        'Mão esquerda embaixo mostrando apenas o indicador estendido; mão direita plana apoiada sobre esse dedo',
      trajectoryPoints: [
        [-0.14, 1.05, 0.21],
        [-0.06, 1.13, 0.26],
        [-0.012, 1.18, 0.29],
      ],
      trajectoryColor: 0xf59e0b,
    };
  }

  return {
    stepIdx,
    localT: t,
    leftArm: lerpArm(leftHelpSupportStart, leftHelpSupportEnd, t),
    rightArm: lerpArm(rightHelpStart, rightHelpEnd, t),
    headPitch: lerp(0.03, 0.08, t),
    headYaw: 0,
    eyebrowLift: 0.25,
    smileAmount: 0.72,
    fingerLegend: 'Mão direita apoiada no indicador esquerdo avançando juntas à frente ("Eu ajudo você")',
    trajectoryPoints: [
      [-0.012, 1.18, 0.29],
      [-0.012, 1.2, 0.42],
    ],
    trajectoryColor: 0x2dd4bf,
  };
}
