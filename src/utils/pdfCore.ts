import type { jsPDF } from 'jspdf';

export const COLORS = {
  navy: [29, 79, 131] as [number, number, number],
  navyDark: [18, 39, 64] as [number, number, number],
  gold: [240, 184, 92] as [number, number, number],
  green: [37, 111, 91] as [number, number, number],
  amberText: [138, 90, 16] as [number, number, number],
  danger: [184, 58, 58] as [number, number, number],
  ink: [28, 49, 75] as [number, number, number],
  body: [45, 62, 82] as [number, number, number],
  muted: [94, 114, 136] as [number, number, number],
  border: [215, 225, 236] as [number, number, number],
  tint: [244, 247, 251] as [number, number, number],
  tintGreen: [234, 246, 242] as [number, number, number],
  tintAmber: [254, 248, 236] as [number, number, number],
  tintDanger: [253, 236, 236] as [number, number, number],
  amberBorder: [232, 184, 92] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};

export const PAGE_W = 210;
export const PAGE_H = 297;
export const MARGIN = 14;
export const CONTENT_W = PAGE_W - MARGIN * 2;
export const BOTTOM_LIMIT = PAGE_H - 18;

/**
 * Normaliza caracteres fora do repertório WinAnsi/Latin-1 (ex.: emojis, setas exóticas)
 * para garantir renderização limpa na tipografia nativa do PDF.
 */
export function safePdfText(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/–|—/g, '-')
    .replace(/•/g, '-')
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, '')
    .trim();
}

export function formatTodayBr(): string {
  return new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatPct(correct: number, total: number): string {
  if (total === 0) return '-';
  return `${Math.round((correct / total) * 100)}%`;
}

export function getLastAutoTableY(doc: jsPDF, fallbackY: number): number {
  const maybe = (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return typeof maybe?.finalY === 'number' ? maybe.finalY : fallbackY;
}

export function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > BOTTOM_LIMIT) {
    doc.addPage();
    return 18;
  }
  return y;
}

export function drawHeaderBanner(
  doc: jsPDF,
  opts: {
    eyebrow: string;
    title: string;
    subtitle?: string;
    schoolName: string;
    schoolMeta: string;
    dateStr: string;
    statusLabel: string;
  }
): number {
  const leftW = CONTENT_W * 0.56;
  const rightW = CONTENT_W * 0.39;
  const rightX = PAGE_W - MARGIN;

  // Pré-calcula quebras de linha de ambas as colunas antes de desenhar o fundo
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  const eyebrowText = safePdfText(opts.eyebrow).toUpperCase();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  const titleLines = doc.splitTextToSize(safePdfText(opts.title), leftW) as string[];
  const titleLH = 5.6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  const subLines = opts.subtitle
    ? (doc.splitTextToSize(safePdfText(opts.subtitle), leftW) as string[])
    : [];
  const subLH = 3.9;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  const schoolLines = doc.splitTextToSize(safePdfText(opts.schoolName), rightW) as string[];
  const schoolLH = 3.9;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  const metaLines = opts.schoolMeta
    ? (doc.splitTextToSize(safePdfText(opts.schoolMeta), rightW) as string[])
    : [];
  const metaLH = 3.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  const statusLines = doc.splitTextToSize(safePdfText(opts.statusLabel), rightW) as string[];
  const statusLH = 3.6;

  const leftStartY = 10;
  const leftBottom =
    leftStartY +
    7.2 +
    titleLines.length * titleLH +
    (subLines.length > 0 ? 1.4 + subLines.length * subLH : 0);

  const rightStartY = 10;
  const rightBottom =
    rightStartY +
    schoolLines.length * schoolLH +
    (metaLines.length > 0 ? 1.2 + metaLines.length * metaLH : 0) +
    1.8 +
    3.6 +
    1.4 +
    statusLines.length * statusLH;

  const bannerH = Math.max(34, Math.max(leftBottom, rightBottom) + 3.5);

  doc.setFillColor(...COLORS.navy);
  doc.rect(0, 0, PAGE_W, bannerH, 'F');

  doc.setFillColor(...COLORS.gold);
  doc.rect(0, bannerH, PAGE_W, 2.2, 'F');

  let ly = leftStartY;
  doc.setTextColor(...COLORS.gold);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text(eyebrowText, MARGIN, ly);
  ly += 7.2;

  doc.setTextColor(...COLORS.white);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  titleLines.forEach((line) => {
    doc.text(line, MARGIN, ly);
    ly += titleLH;
  });

  if (subLines.length > 0) {
    ly += 1.4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(220, 234, 248);
    subLines.forEach((line) => {
      doc.text(line, MARGIN, ly);
      ly += subLH;
    });
  }

  let ry = rightStartY;
  doc.setTextColor(...COLORS.white);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  schoolLines.forEach((line) => {
    doc.text(line, rightX, ry, { align: 'right' });
    ry += schoolLH;
  });

  if (metaLines.length > 0) {
    ry += 1.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(220, 234, 248);
    metaLines.forEach((line) => {
      doc.text(line, rightX, ry, { align: 'right' });
      ry += metaLH;
    });
  }

  ry += 1.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(220, 234, 248);
  doc.text(`Emitido em ${opts.dateStr}`, rightX, ry, { align: 'right' });
  ry += 3.6 + 1.4;

  doc.setTextColor(...COLORS.gold);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  statusLines.forEach((line) => {
    doc.text(line, rightX, ry, { align: 'right' });
    ry += statusLH;
  });

  return bannerH + 9;
}

export function drawSectionHeading(doc: jsPDF, title: string, y: number): number {
  const nextY = ensureSpace(doc, y, 12);
  doc.setFillColor(...COLORS.navy);
  doc.rect(MARGIN, nextY - 3.6, 2.2, 4.8, 'F');
  doc.setTextColor(...COLORS.ink);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(safePdfText(title).toUpperCase(), MARGIN + 4.5, nextY);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.35);
  doc.line(MARGIN, nextY + 2, PAGE_W - MARGIN, nextY + 2);
  return nextY + 7;
}

export interface PdfKpiCard {
  label: string;
  value: string;
  sub: string;
  accent: [number, number, number];
}

export function drawKpiCards(doc: jsPDF, kpis: PdfKpiCard[], y: number): number {
  const kpiGap = 3.5;
  const kpiW = (CONTENT_W - kpiGap * (kpis.length - 1)) / kpis.length;
  const kpiH = 22;

  kpis.forEach((kpi, idx) => {
    const x = MARGIN + idx * (kpiW + kpiGap);
    doc.setFillColor(...COLORS.tint);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, kpiW, kpiH, 1.8, 1.8, 'FD');

    doc.setFillColor(...kpi.accent);
    doc.rect(x, y, kpiW, 1.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.muted);
    doc.text(safePdfText(kpi.label), x + 3, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...COLORS.ink);
    doc.text(safePdfText(kpi.value), x + 3, y + 13.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.muted);
    doc.text(safePdfText(kpi.sub), x + 3, y + 18.8);
  });

  return y + kpiH + 9;
}

export function applyPageFooters(doc: jsPDF, leftLabel: string): void {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, PAGE_H - 12.5, PAGE_W - MARGIN, PAGE_H - 12.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(safePdfText(leftLabel), MARGIN, PAGE_H - 8.2);
    doc.setFont('helvetica', 'bold');
    doc.text(`Página ${i} de ${totalPages}`, PAGE_W - MARGIN, PAGE_H - 8.2, { align: 'right' });
  }
}
