import type { HandShapeId } from './SignMotionPlayer';

interface ArticulatedHandProps {
  shape: HandShapeId;
  x: number;
  y: number;
  rotation?: number;
  scale?: number;
  mirror?: boolean;
  bookOpenT?: number;
  skinGradId?: string;
  shadowId?: string;
}

export function VolumetricHand({
  shape,
  x,
  y,
  rotation = 0,
  scale = 1,
  mirror = false,
  bookOpenT = 0,
  skinGradId = 'es-skin-grad',
  shadowId,
}: ArticulatedHandProps) {
  const skinBase = `url(#${skinGradId})`;
  const skinShadow = '#CF8E67';
  const stroke = '#6A3B21';
  const nailFill = '#F8DFCF';
  const filterAttr = shadowId ? `url(#${shadowId})` : undefined;

  const transform = `translate(${x}, ${y}) rotate(${rotation}) scale(${
    mirror ? -scale : scale
  }, ${scale})`;

  if (shape === 'B_PALM' || shape === 'B_BACK') {
    const isBack = shape === 'B_BACK';
    return (
      <g transform={transform} filter={filterAttr}>
        {/* Pulso com sombra */}
        <rect x="-11" y="13" width="22" height="15" rx="6" fill={skinShadow} stroke={stroke} strokeWidth="1.5" />
        {/* Palma arredondada */}
        <rect x="-16" y="-7" width="32" height="25" rx="9" fill={skinBase} stroke={stroke} strokeWidth="1.7" />
        {/* Indicador, Médio, Anelar, Mínimo */}
        <rect x="-14.5" y="-36" width="7.2" height="32" rx="3.6" fill={skinBase} stroke={stroke} strokeWidth="1.5" />
        <rect x="-7.2" y="-39" width="7.2" height="35" rx="3.6" fill={skinBase} stroke={stroke} strokeWidth="1.5" />
        <rect x="0.1" y="-37" width="7.2" height="33" rx="3.6" fill={skinBase} stroke={stroke} strokeWidth="1.5" />
        <rect x="7.4" y="-30" width="6.8" height="26" rx="3.4" fill={skinBase} stroke={stroke} strokeWidth="1.5" />

        {isBack ? (
          <g stroke={stroke} strokeWidth="1" fill={nailFill}>
            <rect x="-13" y="-34.5" width="4.2" height="4.8" rx="1.6" />
            <rect x="-5.7" y="-37.5" width="4.2" height="4.8" rx="1.6" />
            <rect x="1.6" y="-35.5" width="4.2" height="4.8" rx="1.6" />
            <rect x="8.7" y="-28.5" width="4" height="4.2" rx="1.5" />
            <line x1="-13" y1="-21" x2="13" y2="-21" strokeWidth="1" opacity="0.45" />
          </g>
        ) : (
          <g stroke={stroke} strokeWidth="1" opacity="0.55" fill="none">
            <line x1="-13" y1="-22" x2="-9" y2="-22" />
            <line x1="-5.5" y1="-24" x2="-1.5" y2="-24" />
            <line x1="1.8" y1="-22" x2="5.8" y2="-22" />
            <line x1="9" y1="-19" x2="12.5" y2="-19" />
            <path d="M -11 2 Q 0 6 11 1" strokeWidth="1.2" />
          </g>
        )}

        {/* Polegar dobrado na palma */}
        {!isBack ? (
          <path
            d="M -16 9 C -16 0, -6 -2, 3 3 C 6 5, 5 11, -2 11 L -14 11 Z"
            fill={skinShadow}
            stroke={stroke}
            strokeWidth="1.5"
          />
        ) : (
          <path
            d="M -16 11 C -20 6, -19 0, -14 -3"
            fill="none"
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        )}
      </g>
    );
  }

  if (shape === 'D_INDEX') {
    return (
      <g transform={transform} filter={filterAttr}>
        <rect x="-10" y="13" width="20" height="15" rx="6" fill={skinShadow} stroke={stroke} strokeWidth="1.5" />
        <rect x="-15" y="-6" width="30" height="23" rx="9" fill={skinBase} stroke={stroke} strokeWidth="1.7" />
        {/* Indicador estendido vertical */}
        <rect x="-13.5" y="-42" width="7.8" height="39" rx="3.9" fill={skinBase} stroke={stroke} strokeWidth="1.6" />
        <line x1="-12" y1="-27" x2="-7.5" y2="-27" stroke={stroke} strokeWidth="1.1" opacity="0.55" />
        <line x1="-12" y1="-16" x2="-7.5" y2="-16" stroke={stroke} strokeWidth="1.1" opacity="0.55" />

        {/* Médio, anelar e mínimo curvados fechados */}
        <rect x="-5" y="-10" width="6.8" height="15" rx="3.4" fill={skinShadow} stroke={stroke} strokeWidth="1.5" />
        <rect x="1.8" y="-9" width="6.8" height="14" rx="3.4" fill={skinShadow} stroke={stroke} strokeWidth="1.5" />
        <rect x="8.6" y="-7" width="6.2" height="13" rx="3.1" fill={skinShadow} stroke={stroke} strokeWidth="1.5" />

        {/* Polegar encontrando os dedos médios (aro do D) */}
        <path
          d="M -14 8 C -16 0, -7 -2, -1 2 C 2 5, -1 11, -8 11 Z"
          fill={skinBase}
          stroke={stroke}
          strokeWidth="1.5"
        />
      </g>
    );
  }

  if (shape === 'FIST_THUMB') {
    return (
      <g transform={transform} filter={filterAttr}>
        <rect x="-11" y="13" width="22" height="15" rx="6" fill={skinShadow} stroke={stroke} strokeWidth="1.5" />
        <rect x="-16" y="-8" width="32" height="25" rx="9" fill={skinBase} stroke={stroke} strokeWidth="1.7" />
        {/* Polegar estendido para cima */}
        <path
          d="M -13 -6 L -13 -31 C -13 -36, -4.5 -36, -4.5 -31 L -4.5 -6 Z"
          fill={skinBase}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <line x1="-11" y1="-21" x2="-6.5" y2="-21" stroke={stroke} strokeWidth="1.1" opacity="0.55" />

        {/* 4 dedos dobrados com volume */}
        <rect x="-4" y="-8" width="19" height="6.2" rx="3.1" fill={skinShadow} stroke={stroke} strokeWidth="1.4" />
        <rect x="-4" y="-1.8" width="19" height="6.2" rx="3.1" fill={skinBase} stroke={stroke} strokeWidth="1.4" />
        <rect x="-4" y="4.4" width="18" height="6" rx="3" fill={skinShadow} stroke={stroke} strokeWidth="1.4" />
        <rect x="-4" y="10.2" width="16" height="5.6" rx="2.8" fill={skinBase} stroke={stroke} strokeWidth="1.4" />
      </g>
    );
  }

  if (shape === 'BOOK_HALF') {
    const tilt = bookOpenT * 10;
    return (
      <g
        transform={`translate(${x}, ${y}) rotate(${rotation + tilt}) scale(${
          mirror ? -scale : scale
        }, ${scale})`}
        filter={filterAttr}
      >
        <rect x="-14" y="-6" width="28" height="17" rx="6" fill={skinBase} stroke={stroke} strokeWidth="1.6" />
        <rect x="-30" y="-6" width="19" height="5" rx="2.5" fill={skinBase} stroke={stroke} strokeWidth="1.3" />
        <rect x="-32" y="-1" width="21" height="5" rx="2.5" fill={skinBase} stroke={stroke} strokeWidth="1.3" />
        <rect x="-30" y="4" width="19" height="5" rx="2.5" fill={skinBase} stroke={stroke} strokeWidth="1.3" />
        <rect x="-25" y="9" width="14" height="4.6" rx="2.3" fill={skinBase} stroke={stroke} strokeWidth="1.3" />
        <rect x="-8" y="-12" width="13" height="6" rx="3" fill={skinShadow} stroke={stroke} strokeWidth="1.3" />
      </g>
    );
  }

  return (
    <g transform={transform} filter={filterAttr}>
      <rect x="-23" y="-5" width="40" height="13" rx="6.5" fill={skinBase} stroke={stroke} strokeWidth="1.6" />
      <rect x="13" y="-5" width="18" height="4.4" rx="2.2" fill={skinBase} stroke={stroke} strokeWidth="1.3" />
      <rect x="14" y="-0.6" width="20" height="4.4" rx="2.2" fill={skinBase} stroke={stroke} strokeWidth="1.3" />
      <rect x="13" y="3.8" width="18" height="4.4" rx="2.2" fill={skinBase} stroke={stroke} strokeWidth="1.3" />
      <rect x="-10" y="-11" width="15" height="6" rx="3" fill={skinShadow} stroke={stroke} strokeWidth="1.3" />
    </g>
  );
}

/**
 * Calcula um braço articulado em dois segmentos (ombro -> cotovelo -> punho),
 * criando movimento anatômico natural no estilo do intérprete 3D/2.5D do Hand Talk.
 */
export function ArticulatedArm({
  shoulderX,
  shoulderY,
  wristX,
  wristY,
  elbowOffsetX,
  elbowOffsetY,
  sleeveColor = '#1E3C60',
}: {
  shoulderX: number;
  shoulderY: number;
  wristX: number;
  wristY: number;
  elbowOffsetX: number;
  elbowOffsetY: number;
  sleeveColor?: string;
}) {
  const elbowX = (shoulderX + wristX) / 2 + elbowOffsetX;
  const elbowY = Math.max(shoulderY, wristY) + elbowOffsetY;

  // Ponto médio da manga curta
  const sleeveEndX = shoulderX + (elbowX - shoulderX) * 0.58;
  const sleeveEndY = shoulderY + (elbowY - shoulderY) * 0.58;

  return (
    <g>
      {/* Antebraço */}
      <path
        d={`M ${sleeveEndX} ${sleeveEndY} Q ${elbowX} ${elbowY} ${wristX} ${wristY}`}
        fill="none"
        stroke="url(#es-skin-grad)"
        strokeWidth="15"
        strokeLinecap="round"
      />
      <path
        d={`M ${sleeveEndX} ${sleeveEndY} Q ${elbowX} ${elbowY} ${wristX} ${wristY}`}
        fill="none"
        stroke="#6A3B21"
        strokeWidth="15.5"
        strokeLinecap="round"
        opacity="0.15"
      />
      {/* Manga da camisa contrastante */}
      <line
        x1={shoulderX}
        y1={shoulderY}
        x2={sleeveEndX}
        y2={sleeveEndY}
        stroke={sleeveColor}
        strokeWidth="22"
        strokeLinecap="round"
      />
    </g>
  );
}
