import * as THREE from 'three';
import { computeArmSnapshotWorld, type ArmKinematicsSnapshot } from './handPhysics';
import type { ArmPoseTarget, SignPoseSample } from './signPoses';

export type ViewAngle2D = 'geral' | 'foco' | 'lateral';

interface ProjPt {
  x: number;
  y: number;
  z: number; // profundidade na câmera (maior = mais perto do observador)
}

interface ViewTransform {
  cx: number;
  cy: number;
  cz: number;
  cosYaw: number;
  sinYaw: number;
  cosPitch: number;
  sinPitch: number;
  scale: number;
  halfW: number;
  halfH: number;
  camForward: [number, number, number];
}

function buildViewTransform(width: number, height: number, angle: ViewAngle2D): ViewTransform {
  // Alinhado com os presets da câmera 3D (geral, foco, lateral)
  let yaw = 0;
  let pitch = 0.06;
  let cx = 0;
  let cy = 1.29;
  let cz = 0.14;
  let zoom = 1.18;

  if (angle === 'foco') {
    yaw = 0.03;
    pitch = 0.04;
    cx = 0.01;
    cy = 1.335;
    cz = 0.22;
    zoom = 1.66;
  } else if (angle === 'lateral') {
    yaw = 0.62; // câmera deslocada para +X olhando para o centro -> perfil 3/4 nítido
    pitch = 0.08;
    cx = 0;
    cy = 1.31;
    cz = 0.2;
    zoom = 1.32;
  }

  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);

  // Vetor da cena para o observador (usado para testar se a palma está voltada para a tela)
  const camForward: [number, number, number] = [
    sinYaw * cosPitch,
    sinPitch,
    cosYaw * cosPitch,
  ];

  return {
    cx,
    cy,
    cz,
    cosYaw,
    sinYaw,
    cosPitch,
    sinPitch,
    scale: height * zoom,
    halfW: width * 0.5,
    halfH: height * 0.5,
    camForward,
  };
}

function projectPoint(p: readonly [number, number, number], vt: ViewTransform): ProjPt {
  const dx = p[0] - vt.cx;
  const dy = p[1] - vt.cy;
  const dz = p[2] - vt.cz;

  // Rotação ao redor do eixo Y (leva o mundo para o plano da câmera)
  const vx = dx * vt.cosYaw - dz * vt.sinYaw;
  const vz0 = dx * vt.sinYaw + dz * vt.cosYaw;

  // Rotação suave ao redor do eixo X (pitch)
  const vy = dy * vt.cosPitch - vz0 * vt.sinPitch;
  const vz = dy * vt.sinPitch + vz0 * vt.cosPitch;

  return {
    x: vt.halfW + vx * vt.scale,
    y: vt.halfH - vy * vt.scale,
    z: vz,
  };
}

function drawCapsule2D(
  ctx: CanvasRenderingContext2D,
  a: ProjPt,
  b: ProjPt,
  radiusPx: number,
  fill: string,
  stroke: string,
  strokeWidth = 1.8
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) {
    ctx.beginPath();
    ctx.arc(a.x, a.y, radiusPx, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    return;
  }

  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -radiusPx);
  ctx.lineTo(len, -radiusPx);
  ctx.arc(len, 0, radiusPx, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(0, radiusPx);
  ctx.arc(0, 0, radiusPx, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function drawHand2D(
  ctx: CanvasRenderingContext2D,
  armPose: ArmPoseTarget,
  snap: ArmKinematicsSnapshot,
  vt: ViewTransform
) {
  const quat = new THREE.Quaternion(...armPose.handQuat).normalize();
  const wrist = new THREE.Vector3(...armPose.wristPos);

  const palmFacingDot =
    snap.palmNormal[0] * vt.camForward[0] +
    snap.palmNormal[1] * vt.camForward[1] +
    snap.palmNormal[2] * vt.camForward[2];
  const isPalmFront = palmFacingDot > 0.05;

  const skinFront = '#B97856';
  const skinBack = '#9A5C3F';
  const skinFill = isPalmFront ? skinFront : skinBack;
  const fingerFill = isPalmFront ? '#AE6E4D' : '#96593C';
  const outline = '#3B1F14';

  // Canto da palma em espaço local da mão para contorno fiel em 2D
  const palmLocalCorners: [number, number, number][] = [
    [-0.033, 0.006, 0],
    [0.033, 0.006, 0],
    [0.034, 0.078, 0],
    [-0.034, 0.078, 0],
  ];
  const palmProj = palmLocalCorners.map((lc) => {
    const w = new THREE.Vector3(lc[0], lc[1], lc[2]).applyQuaternion(quat).add(wrist);
    return projectPoint([w.x, w.y, w.z], vt);
  });
  const palmCenterProj = projectPoint(snap.palmCenter, vt);

  // Lista de elementos com profundidade média (painter's algorithm para oclusão 2D realista)
  interface DrawItem {
    z: number;
    draw: () => void;
  }
  const items: DrawItem[] = [];

  // 1. Palma
  items.push({
    z: palmCenterProj.z,
    draw: () => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(palmProj[0].x, palmProj[0].y);
      ctx.lineTo(palmProj[1].x, palmProj[1].y);
      ctx.lineTo(palmProj[2].x, palmProj[2].y);
      ctx.lineTo(palmProj[3].x, palmProj[3].y);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(7, vt.scale * 0.015);
      ctx.strokeStyle = outline;
      ctx.stroke();
      ctx.lineWidth = Math.max(4, vt.scale * 0.011);
      ctx.strokeStyle = skinFill;
      ctx.stroke();
      ctx.fillStyle = skinFill;
      ctx.fill();

      // Linha sutil da palma (ajuda a identificar imediatamente quando a palma está visível)
      if (isPalmFront) {
        ctx.beginPath();
        const lx1 = palmProj[0].x * 0.35 + palmProj[3].x * 0.65;
        const ly1 = palmProj[0].y * 0.35 + palmProj[3].y * 0.65;
        const lx2 = palmProj[1].x * 0.55 + palmProj[2].x * 0.45;
        const ly2 = palmProj[1].y * 0.55 + palmProj[2].y * 0.45;
        ctx.moveTo(lx1, ly1);
        ctx.quadraticCurveTo(palmCenterProj.x, palmCenterProj.y, lx2, ly2);
        ctx.strokeStyle = 'rgba(74, 34, 18, 0.38)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    },
  });

  // 2. Polegar (3 falanges)
  const thumbProj = snap.thumbPoints.map((pt) => projectPoint(pt, vt));
  for (let s = 0; s < 3; s++) {
    const a = thumbProj[s];
    const b = thumbProj[s + 1];
    const zAvg = (a.z + b.z) * 0.5 + 0.002;
    const rad = vt.scale * (s === 0 ? 0.011 : s === 1 ? 0.0098 : 0.0088);
    items.push({
      z: zAvg,
      draw: () => {
        drawCapsule2D(ctx, a, b, rad, fingerFill, outline, 1.5);
        if (s === 2 && !isPalmFront) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, rad * 0.52, 0, Math.PI * 2);
          ctx.fillStyle = '#E0AA8D';
          ctx.fill();
        }
      },
    });
  }

  // 3. Quatro dedos (3 falanges cada)
  const fingerRadii = [0.0088, 0.009, 0.0086, 0.0078];
  for (let f = 0; f < 4; f++) {
    const pts = snap.fingerPoints[f].map((pt) => projectPoint(pt, vt));
    const baseR = fingerRadii[f];
    for (let s = 0; s < 3; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const zAvg = (a.z + b.z) * 0.5;
      const rad = vt.scale * baseR * (s === 0 ? 1 : s === 1 ? 0.92 : 0.84);
      items.push({
        z: zAvg,
        draw: () => {
          drawCapsule2D(ctx, a, b, rad, fingerFill, outline, 1.45);
          if (s === 2 && !isPalmFront) {
            ctx.beginPath();
            ctx.arc(b.x, b.y, rad * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = '#E0AA8D';
            ctx.fill();
          }
        },
      });
    }
  }

  items.sort((a, b) => a.z - b.z);
  for (const item of items) {
    item.draw();
  }
}

function drawArmSegmentAndHand(
  ctx: CanvasRenderingContext2D,
  armPose: ArmPoseTarget,
  snap: ArmKinematicsSnapshot,
  vt: ViewTransform
) {
  const s = projectPoint(snap.shoulderPos, vt);
  const e = projectPoint(snap.elbowPos, vt);
  const w = projectPoint(snap.wristPos, vt);

  const upperR = vt.scale * 0.032;
  const foreR = vt.scale * 0.025;
  const outline = '#3B1F14';

  // Ordem simples dentro do próprio braço por profundidade
  const elbowBehindWrist = e.z <= w.z;

  const drawUpper = () => {
    drawCapsule2D(ctx, s, e, upperR, '#A66747', outline, 1.8);
    // Manga verde da camiseta sobre a metade superior do braço
    const sleeveEnd: ProjPt = {
      x: s.x + (e.x - s.x) * 0.44,
      y: s.y + (e.y - s.y) * 0.44,
      z: s.z + (e.z - s.z) * 0.44,
    };
    drawCapsule2D(ctx, s, sleeveEnd, vt.scale * 0.044, '#2F9A80', '#184F42', 1.8);
    // Friso âmbar na barra da manga
    ctx.beginPath();
    ctx.arc(sleeveEnd.x, sleeveEnd.y, vt.scale * 0.042, 0, Math.PI * 2);
    ctx.strokeStyle = '#F0B85C';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  };

  const drawFore = () => {
    drawCapsule2D(ctx, e, w, foreR, '#A66747', outline, 1.8);
  };

  if (elbowBehindWrist) {
    drawUpper();
    drawFore();
  } else {
    drawFore();
    drawUpper();
  }

  drawHand2D(ctx, armPose, snap, vt);
}

function drawTorsoAndHead2D(
  ctx: CanvasRenderingContext2D,
  pose: SignPoseSample,
  isBlinking: boolean,
  vt: ViewTransform
) {
  const outline = '#183630';
  const skinOutline = '#3B1F14';

  const hipL = projectPoint([-0.145, 0.78, 0], vt);
  const hipR = projectPoint([0.145, 0.78, 0], vt);
  const waistL = projectPoint([-0.125, 0.96, 0], vt);
  const waistR = projectPoint([0.125, 0.96, 0], vt);
  const shL = projectPoint([-0.19, 1.27, 0.008], vt);
  const shR = projectPoint([0.19, 1.27, 0.008], vt);
  const collarCenter = projectPoint([0, 1.32, 0.02], vt);
  const collarTip = projectPoint([0, 1.23, 0.06], vt);

  // Tronco / Camiseta EntreSinais
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(hipL.x, hipL.y);
  ctx.quadraticCurveTo(waistL.x, waistL.y, shL.x, shL.y);
  ctx.quadraticCurveTo(collarCenter.x, collarCenter.y - vt.scale * 0.02, shR.x, shR.y);
  ctx.quadraticCurveTo(waistR.x, waistR.y, hipR.x, hipR.y);
  ctx.closePath();
  ctx.fillStyle = '#2F9A80';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = outline;
  ctx.stroke();

  // Gola em V com friso âmbar
  ctx.beginPath();
  ctx.moveTo(collarCenter.x - vt.scale * 0.062, collarCenter.y);
  ctx.lineTo(collarTip.x, collarTip.y);
  ctx.lineTo(collarCenter.x + vt.scale * 0.062, collarCenter.y);
  ctx.strokeStyle = '#F0B85C';
  ctx.lineWidth = Math.max(2.5, vt.scale * 0.008);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  // Pescoço
  const neckBot = projectPoint([0, 1.315, 0.006], vt);
  const neckTop = projectPoint([0, 1.44, 0.01], vt);
  drawCapsule2D(ctx, neckBot, neckTop, vt.scale * 0.044, '#8F5337', skinOutline, 1.6);

  // Cabeça (acompanha headYaw / headPitch levemente)
  const yawShiftX = Math.sin(pose.headYaw) * 0.028;
  const pitchShiftY = Math.sin(pose.headPitch) * -0.022;
  const headCenter = projectPoint([yawShiftX, 1.56 + pitchShiftY, 0.012], vt);
  const headRx = vt.scale * 0.104;
  const headRy = vt.scale * 0.125;

  // Cabelo crespo escuro ao redor da cabeça (deixando o rosto e testa livres)
  const hairCurls: [number, number, number][] = [
    [0, -1.06, 0.5],
    [-0.58, -0.96, 0.44],
    [0.58, -0.96, 0.44],
    [-0.95, -0.58, 0.42],
    [0.95, -0.58, 0.42],
    [-1.08, -0.1, 0.36],
    [1.08, -0.1, 0.36],
  ];
  ctx.save();
  ctx.fillStyle = '#1E130E';
  ctx.strokeStyle = '#120A07';
  ctx.lineWidth = 1.6;
  for (const [ox, oy, cr] of hairCurls) {
    ctx.beginPath();
    ctx.arc(headCenter.x + ox * headRx, headCenter.y + oy * headRy, cr * headRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Rosto oval
  ctx.beginPath();
  ctx.ellipse(headCenter.x, headCenter.y, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#A66747';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = skinOutline;
  ctx.stroke();

  // Olhos + Pálpebras + Sobrancelhas
  const eyeOffsetX = headRx * 0.38;
  const eyeY = headCenter.y - headRy * 0.06;
  const eyeR = headRx * 0.17;
  const browLiftPx = pose.eyebrowLift * headRy * 0.12;

  for (const sx of [-1, 1]) {
    const ex = headCenter.x + sx * eyeOffsetX + yawShiftX * vt.scale * 0.45;
    if (isBlinking) {
      ctx.beginPath();
      ctx.arc(ex, eyeY, eyeR * 0.85, 0.15, Math.PI - 0.15);
      ctx.strokeStyle = '#1E130E';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeR * 1.05, eyeR * 0.92, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FDFDFD';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#2B160E';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ex, eyeY, eyeR * 0.56, 0, Math.PI * 2);
      ctx.fillStyle = '#24140D';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ex + eyeR * 0.2, eyeY - eyeR * 0.2, eyeR * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }

    // Sobrancelha expressiva (eleva em sinais interrogativos como "Tudo bem?")
    const browY = headCenter.y - headRy * 0.34 - browLiftPx;
    ctx.beginPath();
    ctx.moveTo(ex - eyeR * 1.1, browY + 2);
    ctx.quadraticCurveTo(ex, browY - 4 - browLiftPx * 0.25, ex + eyeR * 1.1, browY + 2);
    ctx.strokeStyle = '#1A100C';
    ctx.lineWidth = Math.max(2.2, headRx * 0.075);
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Nariz discreto
  const noseX = headCenter.x + yawShiftX * vt.scale * 0.65;
  const noseY = headCenter.y + headRy * 0.14;
  ctx.beginPath();
  ctx.arc(noseX, noseY, headRx * 0.1, 0.2, Math.PI - 0.2);
  ctx.strokeStyle = '#6B3A24';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Sorriso acolhedor
  const mouthX = headCenter.x + yawShiftX * vt.scale * 0.55;
  const mouthY = headCenter.y + headRy * 0.42;
  const mouthW = headRx * (0.28 + pose.smileAmount * 0.08);
  const mouthDrop = headRy * (0.08 + pose.smileAmount * 0.1);
  ctx.beginPath();
  ctx.moveTo(mouthX - mouthW, mouthY);
  ctx.quadraticCurveTo(mouthX, mouthY + mouthDrop, mouthX + mouthW, mouthY);
  if (pose.smileAmount > 0.35) {
    ctx.quadraticCurveTo(mouthX, mouthY + mouthDrop * 0.3, mouthX - mouthW, mouthY);
    ctx.fillStyle = '#FDFDFD';
    ctx.fill();
  }
  ctx.strokeStyle = '#8F3B31';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawTrajectory2D(
  ctx: CanvasRenderingContext2D,
  points: [number, number, number][],
  colorHex: number,
  vt: ViewTransform
) {
  if (points.length < 2) return;
  const proj = points.map((p) => projectPoint(p, vt));
  const hex = `#${colorHex.toString(16).padStart(6, '0')}`;

  ctx.save();
  ctx.strokeStyle = hex;
  ctx.fillStyle = hex;
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 5]);
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(proj[0].x, proj[0].y);
  if (proj.length === 2) {
    ctx.lineTo(proj[1].x, proj[1].y);
  } else {
    for (let i = 1; i < proj.length - 1; i++) {
      const xc = (proj[i].x + proj[i + 1].x) * 0.5;
      const yc = (proj[i].y + proj[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(proj[i].x, proj[i].y, xc, yc);
    }
    const last = proj[proj.length - 1];
    ctx.lineTo(last.x, last.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Ponto inicial
  ctx.beginPath();
  ctx.arc(proj[0].x, proj[0].y, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Ponta de seta direcional no fim
  const end = proj[proj.length - 1];
  const prev = proj[proj.length - 2];
  const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
  const headLen = 11;
  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(end.x - headLen * Math.cos(ang - Math.PI / 6), end.y - headLen * Math.sin(ang - Math.PI / 6));
  ctx.lineTo(end.x - headLen * Math.cos(ang + Math.PI / 6), end.y - headLen * Math.sin(ang + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Renderizador vetorial 2D sincronizado quadro a quadro com o solver de física das mãos.
 */
export function renderSign2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pose: SignPoseSample,
  isBlinking: boolean,
  showTrajectory: boolean,
  angle: ViewAngle2D
) {
  ctx.clearRect(0, 0, width, height);

  // Fundo limpo em tom estúdio com halo suave e guias anatômicos discretos (Testa / Queixo / Peito)
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    height * 0.08,
    width * 0.5,
    height * 0.5,
    width * 0.72
  );
  grad.addColorStop(0, '#1B385B');
  grad.addColorStop(1, '#102238');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const vt = buildViewTransform(width, height, angle);

  // Guias horizontais discretas de altura espacial em Libras
  const guides: [number, string][] = [
    [1.59, 'Testa'],
    [1.45, 'Queixo'],
    [1.2, 'Peito'],
  ];
  ctx.save();
  ctx.font = '600 10px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const [gy, label] of guides) {
    const gp = projectPoint([0, gy, 0.18], vt);
    if (gp.y > 28 && gp.y < height - 18) {
      ctx.beginPath();
      ctx.setLineDash([4, 6]);
      ctx.moveTo(16, gp.y);
      ctx.lineTo(width - 54, gp.y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.34)';
      ctx.fillText(label, width - 12, gp.y);
    }
  }
  ctx.restore();

  const leftSnap = computeArmSnapshotWorld(pose.leftArm, 'left');
  const rightSnap = computeArmSnapshotWorld(pose.rightArm, 'right');

  const bodyDepth = projectPoint([0, 1.3, 0.02], vt).z;
  const leftDepth = projectPoint(leftSnap.palmCenter, vt).z;
  const rightDepth = projectPoint(rightSnap.palmCenter, vt).z;

  const layers: { z: number; draw: () => void }[] = [
    {
      z: bodyDepth,
      draw: () => drawTorsoAndHead2D(ctx, pose, isBlinking, vt),
    },
    {
      z: leftDepth,
      draw: () => drawArmSegmentAndHand(ctx, pose.leftArm, leftSnap, vt),
    },
    {
      z: rightDepth,
      draw: () => drawArmSegmentAndHand(ctx, pose.rightArm, rightSnap, vt),
    },
  ];
  layers.sort((a, b) => a.z - b.z);
  for (const layer of layers) {
    layer.draw();
  }

  if (showTrajectory) {
    drawTrajectory2D(ctx, pose.trajectoryPoints, pose.trajectoryColor, vt);
  }
}
