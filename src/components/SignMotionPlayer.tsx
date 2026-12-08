import { useEffect, useState } from 'react';
import { Gauge, Pause, Play, ZoomIn, ZoomOut } from 'lucide-react';
import type { SignPracticeItem } from '../types/entresinais';
import { ArticulatedArm, VolumetricHand } from './SigningAvatarSvg';

interface SignMotionPlayerProps {
  item: SignPracticeItem;
  hideLabelSpoiler?: boolean;
}

export type HandShapeId =
  | 'B_PALM'
  | 'B_BACK'
  | 'D_INDEX'
  | 'FIST_THUMB'
  | 'OPEN_PALM_UP'
  | 'BOOK_HALF';

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

interface FingerCueSummary {
  shape: HandShapeId;
  legenda: string;
}

export function SignMotionPlayer({ item, hideLabelSpoiler = false }: SignMotionPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(
    () => !document.body.classList.contains('reduce-motion')
  );
  const [slowMode, setSlowMode] = useState(false);
  const [focusZoom, setFocusZoom] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setProgress(0);
    setIsPlaying(!document.body.classList.contains('reduce-motion'));
  }, [item.id]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();
    const cycleMs = slowMode ? 6800 : 3800;

    const tick = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;
      setProgress((prev) => (prev + dt / cycleMs) % 1);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, slowMode]);

  const activeStepIdx = progress < 0.5 ? 0 : 1;
  const localT = easeInOut(activeStepIdx === 0 ? progress * 2 : (progress - 0.5) * 2);
  const activeStep = item.etapasMovimento[activeStepIdx] || item.etapasMovimento[0];

  // Piscar natural suave do personagem a cada ciclo
  const isBlinking = progress > 0.44 && progress < 0.47;

  const jumpToStep = (idx: number) => {
    setIsPlaying(false);
    setProgress(idx === 0 ? 0.25 : 0.78);
  };

  const getFingerCue = (): FingerCueSummary => {
    if (item.id === 'sign-bom-dia') {
      return activeStepIdx === 0
        ? { shape: 'B_PALM', legenda: '4 dedos retos unidos + polegar dobrado' }
        : { shape: 'D_INDEX', legenda: 'Indicador estendido (D); 3 dedos fechados' };
    }
    if (item.id === 'sign-escola') {
      return activeStepIdx === 0
        ? { shape: 'B_PALM', legenda: 'Ambas as mãos abertas em B tocando as pontas' }
        : { shape: 'BOOK_HALF', legenda: 'Palmas para cima abrindo como livro' };
    }
    if (item.id === 'sign-ajuda') {
      return activeStepIdx === 0
        ? { shape: 'FIST_THUMB', legenda: 'Punho fechado + polegar ereto na palma aberta' }
        : { shape: 'OPEN_PALM_UP', legenda: 'Mão de apoio horizontal sob o punho' };
    }
    if (item.id === 'sign-tudo-bem') {
      return { shape: 'FIST_THUMB', legenda: '4 dedos fechados + polegar para cima' };
    }
    if (item.id === 'sign-obrigado') {
      return { shape: 'B_PALM', legenda: 'Mão plana (4 dedos unidos) partindo da testa' };
    }
    return { shape: 'B_PALM', legenda: 'Duas mãos planas com palmas unidas' };
  };

  const fingerCue = getFingerCue();

  // Coordenadas dos ombros do intérprete
  const L_SHOULDER = { x: 112, y: 174 };
  const R_SHOULDER = { x: 248, y: 174 };

  const renderAvatarArmsAndHands = () => {
    if (item.id === 'sign-bom-dia') {
      // Braço esquerdo em repouso natural junto ao corpo
      const leftRest = (
        <ArticulatedArm
          shoulderX={L_SHOULDER.x}
          shoulderY={L_SHOULDER.y}
          wristX={116}
          wristY={254}
          elbowOffsetX={-16}
          elbowOffsetY={24}
        />
      );

      if (activeStepIdx === 0) {
        const hx = lerp(184, 232, localT);
        const hy = lerp(136, 154, localT);
        return (
          <g>
            {leftRest}
            {/* Ponto de referência no queixo */}
            <circle
              cx="180"
              cy="128"
              r={lerp(9, 3, localT)}
              fill="#F0B85C"
              opacity={1 - localT * 0.65}
            />
            <path
              d="M 184 134 Q 210 138 236 156"
              fill="none"
              stroke="#60A5FA"
              strokeWidth="3"
              strokeDasharray="5 5"
            />
            <polygon points="238,158 227,150 231,161" fill="#60A5FA" />
            <ArticulatedArm
              shoulderX={R_SHOULDER.x}
              shoulderY={R_SHOULDER.y}
              wristX={hx + 4}
              wristY={hy + 14}
              elbowOffsetX={28}
              elbowOffsetY={26}
            />
            <VolumetricHand
              shape="B_PALM"
              x={hx}
              y={hy}
              rotation={lerp(-22, 8, localT)}
              scale={0.96}
            />
          </g>
        );
      }

      // Etapa 2: Arco em D (indicador estendido)
      const angle = lerp(2.25, 0.72, localT);
      const hx = 212 + Math.cos(angle) * 50;
      const hy = 166 - Math.sin(angle) * 54;
      return (
        <g>
          {leftRest}
          <path
            d="M 184 126 Q 232 94 260 136"
            fill="none"
            stroke="#5EEAD4"
            strokeWidth="3"
            strokeDasharray="5 5"
          />
          <polygon points="262,140 253,129 264,128" fill="#5EEAD4" />
          <ArticulatedArm
            shoulderX={R_SHOULDER.x}
            shoulderY={R_SHOULDER.y}
            wristX={hx + 2}
            wristY={hy + 14}
            elbowOffsetX={28}
            elbowOffsetY={30}
          />
          <VolumetricHand
            shape="D_INDEX"
            x={hx}
            y={hy}
            rotation={lerp(-10, 14, localT)}
            scale={0.98}
          />
        </g>
      );
    }

    if (item.id === 'sign-escola') {
      if (activeStepIdx === 0) {
        const gap = lerp(12, 0, localT);
        const lx = 158 - gap * 0.6;
        const rx = 202 + gap * 0.6;
        const hy = 144 + gap * 0.3;
        return (
          <g>
            <path
              d={`M ${138 - gap} 154 L 178 ${118 + gap * 0.4}`}
              fill="none"
              stroke="#60A5FA"
              strokeWidth="2.8"
              strokeDasharray="4 4"
            />
            <path
              d={`M ${222 + gap} 154 L 182 ${118 + gap * 0.4}`}
              fill="none"
              stroke="#60A5FA"
              strokeWidth="2.8"
              strokeDasharray="4 4"
            />
            <ArticulatedArm
              shoulderX={L_SHOULDER.x}
              shoulderY={L_SHOULDER.y}
              wristX={lx - 10}
              wristY={hy + 14}
              elbowOffsetX={-24}
              elbowOffsetY={24}
            />
            <ArticulatedArm
              shoulderX={R_SHOULDER.x}
              shoulderY={R_SHOULDER.y}
              wristX={rx + 10}
              wristY={hy + 14}
              elbowOffsetX={24}
              elbowOffsetY={24}
            />
            <VolumetricHand shape="B_PALM" x={lx} y={hy} rotation={42} scale={0.92} />
            <VolumetricHand shape="B_PALM" x={rx} y={hy} rotation={-42} scale={0.92} mirror />
          </g>
        );
      }

      const dropY = lerp(148, 184, Math.min(1, localT * 1.4));
      const openPulse = Math.sin(localT * Math.PI * 2) * 0.8;
      return (
        <g>
          <path d="M 180 132 L 180 166" fill="none" stroke="#5EEAD4" strokeWidth="3" strokeDasharray="4 4" />
          <polygon points="180,170 174,160 186,160" fill="#5EEAD4" />
          <ArticulatedArm
            shoulderX={L_SHOULDER.x}
            shoulderY={L_SHOULDER.y}
            wristX={152}
            wristY={dropY + 6}
            elbowOffsetX={-24}
            elbowOffsetY={22}
          />
          <ArticulatedArm
            shoulderX={R_SHOULDER.x}
            shoulderY={R_SHOULDER.y}
            wristX={208}
            wristY={dropY + 6}
            elbowOffsetX={24}
            elbowOffsetY={22}
          />
          <VolumetricHand shape="BOOK_HALF" x={165} y={dropY} rotation={-8} scale={0.95} bookOpenT={openPulse} />
          <VolumetricHand shape="BOOK_HALF" x={195} y={dropY} rotation={8} scale={0.95} mirror bookOpenT={openPulse} />
        </g>
      );
    }

    if (item.id === 'sign-ajuda') {
      const forwardShift = activeStepIdx === 0 ? lerp(-6, 0, localT) : lerp(0, 30, localT);
      const yShift = activeStepIdx === 0 ? lerp(6, 0, localT) : lerp(0, -10, localT);
      return (
        <g>
          <path d="M 182 178 L 234 158" fill="none" stroke="#5EEAD4" strokeWidth="3" strokeDasharray="5 5" />
          <polygon points="239,156 228,155 232,164" fill="#5EEAD4" />
          <ArticulatedArm
            shoulderX={L_SHOULDER.x}
            shoulderY={L_SHOULDER.y}
            wristX={160 + forwardShift}
            wristY={190 + yShift}
            elbowOffsetX={-24}
            elbowOffsetY={22}
          />
          <ArticulatedArm
            shoulderX={R_SHOULDER.x}
            shoulderY={R_SHOULDER.y}
            wristX={192 + forwardShift}
            wristY={176 + yShift}
            elbowOffsetX={24}
            elbowOffsetY={22}
          />
          <VolumetricHand shape="OPEN_PALM_UP" x={176 + forwardShift} y={186 + yShift} scale={0.94} />
          <VolumetricHand shape="FIST_THUMB" x={180 + forwardShift} y={164 + yShift} scale={0.9} />
        </g>
      );
    }

    if (item.id === 'sign-obrigado') {
      const hx = activeStepIdx === 0 ? lerp(198, 180, localT) : lerp(180, 228, localT);
      const hy = activeStepIdx === 0 ? lerp(98, 76, localT) : lerp(76, 136, localT);
      return (
        <g>
          <ArticulatedArm
            shoulderX={L_SHOULDER.x}
            shoulderY={L_SHOULDER.y}
            wristX={116}
            wristY={254}
            elbowOffsetX={-16}
            elbowOffsetY={24}
          />
          {activeStepIdx === 0 && (
            <circle cx="180" cy="74" r={lerp(4, 10, localT)} fill="#F0B85C" opacity={localT * 0.75} />
          )}
          <path d="M 180 74 Q 214 92 230 136" fill="none" stroke="#60A5FA" strokeWidth="3" strokeDasharray="5 5" />
          <polygon points="232,141 224,132 234,130" fill="#60A5FA" />
          <ArticulatedArm
            shoulderX={R_SHOULDER.x}
            shoulderY={R_SHOULDER.y}
            wristX={hx + 8}
            wristY={hy + 14}
            elbowOffsetX={28}
            elbowOffsetY={24}
          />
          <VolumetricHand
            shape={activeStepIdx === 0 ? 'B_BACK' : 'B_PALM'}
            x={hx}
            y={hy}
            rotation={activeStepIdx === 0 ? -15 : lerp(-15, 22, localT)}
            scale={0.94}
          />
        </g>
      );
    }

    if (item.id === 'sign-tudo-bem') {
      const pulse = activeStepIdx === 0 ? 0 : Math.sin(localT * Math.PI) * -14;
      return (
        <g>
          <ArticulatedArm
            shoulderX={L_SHOULDER.x}
            shoulderY={L_SHOULDER.y}
            wristX={116}
            wristY={254}
            elbowOffsetX={-16}
            elbowOffsetY={24}
          />
          <path d="M 180 176 L 180 134" fill="none" stroke="#60A5FA" strokeWidth="3" strokeDasharray="5 5" />
          <polygon points="180,128 174,138 186,138" fill="#60A5FA" />
          <ArticulatedArm
            shoulderX={R_SHOULDER.x}
            shoulderY={R_SHOULDER.y}
            wristX={192}
            wristY={182 + pulse}
            elbowOffsetX={26}
            elbowOffsetY={24}
          />
          <VolumetricHand shape="FIST_THUMB" x={180} y={170 + pulse} scale={1} />
        </g>
      );
    }

    // sign-por-favor
    const bob = activeStepIdx === 0 ? 0 : Math.sin(localT * Math.PI) * 14;
    return (
      <g>
        <path d="M 180 144 L 180 188" fill="none" stroke="#5EEAD4" strokeWidth="3" strokeDasharray="5 5" />
        <polygon points="180,194 174,184 186,184" fill="#5EEAD4" />
        <ArticulatedArm
          shoulderX={L_SHOULDER.x}
          shoulderY={L_SHOULDER.y}
          wristX={164}
          wristY={176 + bob}
          elbowOffsetX={-24}
          elbowOffsetY={22}
        />
        <ArticulatedArm
          shoulderX={R_SHOULDER.x}
          shoulderY={R_SHOULDER.y}
          wristX={196}
          wristY={176 + bob}
          elbowOffsetX={24}
          elbowOffsetY={22}
        />
        <VolumetricHand shape="B_BACK" x={170} y={168 + bob} rotation={8} scale={0.92} />
        <VolumetricHand shape="B_BACK" x={190} y={168 + bob} rotation={-8} scale={0.92} mirror />
      </g>
    );
  };

  const eyebrowOffset =
    item.id === 'sign-tudo-bem' && activeStepIdx === 1 ? -4.5 * localT : 0;

  // Enquadramento estilo Hand Talk: Geral vs Foco nas Mãos e Rosto
  const activeViewBox = focusZoom ? '42 26 276 207' : '0 0 360 270';

  return (
    <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] overflow-hidden">
      {/* Palco estilo Hand Talk com fundo de contraste e camisa escura para destacar mãos e rosto */}
      <div className="relative aspect-[4/3] w-full bg-[#10263F]">
        <svg
          viewBox={activeViewBox}
          className="h-full w-full transition-all duration-200"
          role="img"
          aria-label={`Personagem intérprete demonstrando o movimento em Libras: ${activeStep.descricao}`}
        >
          <defs>
            <radialGradient id="es-studio-bg" cx="50%" cy="42%" r="65%">
              <stop offset="0%" stopColor="#264D79" />
              <stop offset="65%" stopColor="#173454" />
              <stop offset="100%" stopColor="#0E2238" />
            </radialGradient>

            <linearGradient id="es-shirt-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E3C60" />
              <stop offset="100%" stopColor="#12263F" />
            </linearGradient>

            <linearGradient id="es-skin-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F0B995" />
              <stop offset="55%" stopColor="#E4A379" />
              <stop offset="100%" stopColor="#CF8B62" />
            </linearGradient>

            <filter id="es-hand-shadow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#071220" floodOpacity="0.45" />
            </filter>
          </defs>

          {/* Cenário de Estúdio com halo luminoso suave atrás do intérprete */}
          <rect x="0" y="0" width="360" height="270" fill="url(#es-studio-bg)" />
          <circle cx="180" cy="136" r="108" fill="#3A6FA8" opacity="0.18" />

          {/* Tronco / Camisa polo escura (alto contraste como no Hand Talk) */}
          <path
            d="M 102 270 L 106 184 C 108 164 134 156 180 156 C 226 156 252 164 254 184 L 258 270 Z"
            fill="url(#es-shirt-grad)"
            stroke="#2D527C"
            strokeWidth="1.5"
          />
          {/* Gola e carcela polo */}
          <path d="M 155 157 L 180 183 L 205 157 L 194 152 L 180 165 L 166 152 Z" fill="#2A517D" />
          <line x1="180" y1="181" x2="180" y2="206" stroke="#2D527C" strokeWidth="2.5" strokeLinecap="round" />

          {/* Pescoço com sombra sob o queixo */}
          <rect x="167" y="138" width="26" height="28" rx="10" fill="#CF8B62" />
          <ellipse cx="180" cy="144" rx="14" ry="5" fill="#9D5E3C" opacity="0.4" />

          {/* Orelhas */}
          <ellipse cx="137" cy="108" rx="6" ry="11" fill="#CF8B62" stroke="#6A3B21" strokeWidth="1.5" />
          <ellipse cx="223" cy="108" rx="6" ry="11" fill="#CF8B62" stroke="#6A3B21" strokeWidth="1.5" />

          {/* Cabeça estilizada volumétrica */}
          <rect
            x="140"
            y="58"
            width="80"
            height="88"
            rx="38"
            fill="url(#es-skin-grad)"
            stroke="#6A3B21"
            strokeWidth="1.8"
          />

          {/* Cabelo moderno estilizado (inspiração amigável estilo app) */}
          <path
            d="M 139 98 C 136 62 156 44 182 44 C 208 44 224 62 221 98 C 216 78 202 68 180 68 C 158 68 145 78 139 98 Z"
            fill="#2B1B14"
          />
          <path
            d="M 154 52 Q 178 40 202 52"
            fill="none"
            stroke="#4B3328"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Sobrancelhas expressivas */}
          <path
            d={`M 152 ${93 + eyebrowOffset} Q 162 ${88 + eyebrowOffset} 171 ${93 + eyebrowOffset}`}
            fill="none"
            stroke="#2B1B14"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d={`M 189 ${93 + eyebrowOffset} Q 198 ${88 + eyebrowOffset} 208 ${93 + eyebrowOffset}`}
            fill="none"
            stroke="#2B1B14"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Olhos (com piscar natural) */}
          {isBlinking ? (
            <g stroke="#2B1B14" strokeWidth="2.5" strokeLinecap="round">
              <line x1="156" y1="104" x2="167" y2="104" />
              <line x1="193" y1="104" x2="204" y2="104" />
            </g>
          ) : (
            <g>
              <ellipse cx="162" cy="104" rx="5.5" ry="6" fill="#FFFFFF" />
              <circle cx="162" cy="104" r="3.4" fill="#2A1810" />
              <circle cx="163.3" cy="102.6" r="1.1" fill="#FFFFFF" />

              <ellipse cx="198" cy="104" rx="5.5" ry="6" fill="#FFFFFF" />
              <circle cx="198" cy="104" r="3.4" fill="#2A1810" />
              <circle cx="199.3" cy="102.6" r="1.1" fill="#FFFFFF" />
            </g>
          )}

          {/* Nariz sutil e Boca expressiva */}
          <path d="M 180 105 L 178 115 L 182 116" fill="none" stroke="#9D5E3C" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M 167 123 Q 180 133 193 123"
            fill="none"
            stroke="#6A3B21"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Braços articulados e mãos volumétricas */}
          {renderAvatarArmsAndHands()}
        </svg>

        {/* Zoom da Configuração de Mão (canto inferior esquerdo, sempre visível fora do SVG crop) */}
        <div className="absolute bottom-3 left-3 rounded-lg border border-white/25 bg-[#0D2136]/90 p-1.5 backdrop-blur-sm">
          <p className="text-[10px] font-bold text-[#F0B85C] text-center mb-0.5">
            Dedos ativos
          </p>
          <svg viewBox="0 0 64 62" className="h-12 w-12">
            <defs>
              <linearGradient id="es-skin-inset" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F0B995" />
                <stop offset="100%" stopColor="#CF8B62" />
              </linearGradient>
            </defs>
            <VolumetricHand
              shape={fingerCue.shape}
              x={32}
              y={40}
              scale={0.78}
              skinGradId="es-skin-inset"
            />
          </svg>
        </div>

        {/* Indicador superior */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 text-[11px] font-bold">
          <span className="rounded-md bg-[#0D2136]/85 border border-white/20 px-2.5 py-1 text-white">
            {hideLabelSpoiler ? activeStep.labelSemSpoiler : activeStep.labelCompleta}
          </span>
          <span className="rounded-md bg-[#0D2136]/85 border border-white/20 px-2 py-1 text-[#F0B85C] font-mono tabular-nums">
            {slowMode ? '0.5x' : '1x'}
          </span>
        </div>

        {/* Barra de progresso contínua */}
        <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/15">
          <div
            className="h-full bg-[#F0B85C]"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>

      {/* Controles do Player */}
      <div className="p-3.5 space-y-2.5">
        <p className="text-xs font-bold text-[var(--es-blue-dark)]">
          Dedos nesta etapa:{' '}
          <span className="font-semibold text-[var(--es-text)]">{fingerCue.legenda}</span>
        </p>
        <p className="text-xs text-[var(--es-text)] leading-relaxed">{activeStep.descricao}</p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reproduzir</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSlowMode((s) => !s)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                slowMode
                  ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{slowMode ? '0.5x' : 'Lento 0.5x'}</span>
            </button>

            <button
              type="button"
              onClick={() => setFocusZoom((z) => !z)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                focusZoom
                  ? 'border-[var(--es-blue)] bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              {focusZoom ? (
                <>
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enquadramento geral</span>
                </>
              ) : (
                <>
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Foco mãos/rosto</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1">
            {item.etapasMovimento.map((step, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => jumpToStep(idx)}
                className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  activeStepIdx === idx
                    ? 'bg-[var(--es-btn-blue)] text-white'
                    : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                }`}
                title={hideLabelSpoiler ? step.labelSemSpoiler : step.labelCompleta}
              >
                Etapa {idx + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
