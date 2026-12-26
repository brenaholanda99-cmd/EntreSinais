import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  LessonPlan,
  RoleAssignment,
  SchoolInfo,
  SchoolClass,
  UserAccount,
} from '../types/entresinais';
import { slugifyFilename } from './exportHelpers';
import {
  COLORS,
  CONTENT_W,
  MARGIN,
  PAGE_W,
  applyPageFooters,
  drawHeaderBanner,
  drawKpiCards,
  drawSectionHeading,
  ensureSpace,
  formatTodayBr,
  getLastAutoTableY,
  safePdfText,
} from './pdfCore';
import {
  computeCurriculumCoverage,
  computeSchoolAccessSummary,
  computeSchoolParticipationAvg,
  computeTurmaPlanCounts,
} from './schoolMetrics';

function drawClassParticipationChart(
  doc: jsPDF,
  turmas: SchoolClass[],
  startY: number
): number {
  const rows = turmas
    .map((t) => ({
      label: t.nome,
      pct: Math.max(0, Math.min(100, Number.parseInt(t.participacao, 10) || 0)),
    }))
    .slice(0, 10);

  if (rows.length === 0) return startY;

  const rowH = 7.6;
  const chartHeaderH = 9;
  const chartFooterH = 7;
  const boxH = chartHeaderH + rows.length * rowH + chartFooterH;
  const y0 = ensureSpace(doc, startY, boxH + 14);
  const y = drawSectionHeading(doc, 'Participação Média por Turma (%)', y0);

  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.1);
  doc.setTextColor(...COLORS.muted);
  doc.text('Indicador institucional agregado sem exposição individual.', MARGIN + 4, y + 6);

  const labelW = 48;
  const rightPad = 14;
  const trackX = MARGIN + labelW + 2;
  const trackW = CONTENT_W - labelW - rightPad - 6;
  const gridTop = y + chartHeaderH;
  const gridBottom = gridTop + rows.length * rowH;

  [0, 25, 50, 75, 100].forEach((pct) => {
    const gx = trackX + (pct / 100) * trackW;
    doc.setDrawColor(pct === 0 ? 185 : 225, pct === 0 ? 198 : 232, pct === 0 ? 212 : 240);
    doc.setLineWidth(0.2);
    doc.line(gx, gridTop - 0.5, gx, gridBottom);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(`${pct}%`, gx, gridBottom + 4.2, { align: 'center' });
  });

  rows.forEach((row, idx) => {
    const ry = gridTop + idx * rowH;
    const trimmed = doc.splitTextToSize(safePdfText(row.label), labelW - 2)[0] || safePdfText(row.label);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(trimmed, MARGIN + labelW - 0.5, ry + 4.9, { align: 'right' });

    doc.setFillColor(...COLORS.tint);
    doc.rect(trackX, ry + 1.9, trackW, 3.6, 'F');
    const barW = Math.max(0.8, (row.pct / 100) * trackW);
    doc.setFillColor(...(row.pct >= 70 ? COLORS.green : row.pct >= 40 ? COLORS.navy : COLORS.gold));
    doc.rect(trackX, ry + 1.9, barW, 3.6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.ink);
    doc.text(`${row.pct}%`, trackX + trackW + 2, ry + 4.8);
  });

  return y + boxH + 8;
}

export function generateSchoolReportPdf(opts: {
  schoolInfo: SchoolInfo;
  turmas: SchoolClass[];
  planos: LessonPlan[];
  userAccounts: UserAccount[];
  roleAssignments: RoleAssignment[];
}): string {
  const { schoolInfo, turmas, planos, userAccounts, roleAssignments } = opts;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const today = formatTodayBr();
  const dateStamp = new Date().toISOString().slice(0, 10);
  const schoolName = schoolInfo.nome?.trim() || 'Instituição EntreSinais';
  const schoolMeta = [schoolInfo.rede?.trim(), schoolInfo.uf?.trim()].filter(Boolean).join(' · ');

  const coverage = computeCurriculumCoverage(planos);
  const turmaCounts = computeTurmaPlanCounts(turmas, planos);
  const accessSummary = computeSchoolAccessSummary(userAccounts, roleAssignments);
  const mediaParticipacao = computeSchoolParticipationAvg(turmas);
  const docentesUnicos = new Set(
    turmas.map((t) => t.docente.trim().toLowerCase()).filter(Boolean)
  ).size;
  const turmasSemPlano = turmas.filter((t) => (turmaCounts.get(t.id)?.released ?? 0) === 0).length;

  let y = drawHeaderBanner(doc, {
    eyebrow: 'EntreSinais · Relatório Institucional',
    title: 'Gestão Escolar e Cobertura em Libras',
    subtitle: `${turmas.length} ${turmas.length === 1 ? 'turma' : 'turmas'} · ${planos.length} ${planos.length === 1 ? 'plano cadastrado' : 'planos cadastrados'}`,
    schoolName,
    schoolMeta,
    dateStr: today,
    statusLabel:
      turmasSemPlano > 0
        ? `${turmasSemPlano} ${turmasSemPlano === 1 ? 'turma sem plano' : 'turmas sem plano'}`
        : 'Cobertura em dia',
  });

  y = drawKpiCards(
    doc,
    [
      {
        label: 'TURMAS ATIVAS',
        value: String(turmas.length),
        sub: `${turmasSemPlano} sem plano liberado`,
        accent: COLORS.navy,
      },
      {
        label: 'DOCENTES',
        value: String(docentesUnicos),
        sub: 'Com turmas vinculadas',
        accent: COLORS.green,
      },
      {
        label: 'PLANOS LIBERADOS',
        value: `${coverage.totalReleased}/${planos.length}`,
        sub: `${coverage.totalBlocked} bloqueado(s)`,
        accent: COLORS.navy,
      },
      {
        label: 'PARTICIPAÇÃO MÉDIA',
        value: `${mediaParticipacao}%`,
        sub: 'Indicador agregado',
        accent: COLORS.gold,
      },
    ],
    y
  );

  // Gráfico de barras de participação por turma
  y = drawClassParticipationChart(doc, turmas, y);

  // Tabela de turmas e cobertura de planos
  y = ensureSpace(doc, y, 22);
  y = drawSectionHeading(doc, `Turmas e Cobertura de Planos (${turmas.length})`, y);
  if (turmas.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.8);
    doc.setTextColor(...COLORS.muted);
    doc.text('Nenhuma turma cadastrada até o momento.', MARGIN, y);
    y += 7;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN, bottom: 18 },
      head: [['Turma', 'Etapa', 'Disciplina', 'Docente', 'Part. (%)', 'Planos lib.']],
      body: turmas.map((t) => {
        const c = turmaCounts.get(t.id) || { released: 0, total: 0 };
        return [
          safePdfText(t.nome),
          safePdfText(t.etapa),
          safePdfText(t.disciplina),
          safePdfText(t.docente),
          `${Number.parseInt(t.participacao, 10) || 0}%`,
          `${c.released}/${c.total}`,
        ];
      }),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.9,
        cellPadding: 2.4,
        textColor: COLORS.body,
        lineColor: COLORS.border,
        lineWidth: 0.25,
      },
      headStyles: { fillColor: COLORS.navy, textColor: COLORS.white, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: COLORS.tint },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: COLORS.ink },
        4: { halign: 'right', cellWidth: 20 },
        5: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const released = Number.parseInt(String(data.cell.raw).split('/')[0], 10);
          if (released === 0) {
            data.cell.styles.textColor = COLORS.amberText;
          } else {
            data.cell.styles.textColor = COLORS.green;
          }
        }
      },
    });
    y = getLastAutoTableY(doc, y) + 8;
  }

  // Cobertura curricular por etapa
  y = ensureSpace(doc, y, 24);
  y = drawSectionHeading(doc, 'Cobertura de Planos por Etapa Escolar', y);
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN, right: MARGIN, bottom: 18 },
    head: [['Etapa Escolar', 'Liberados aos alunos', 'Bloqueados (uso interno)', 'Total']],
    body: coverage.byStage.map((s) => [
      safePdfText(s.etapa),
      String(s.released),
      String(s.blocked),
      String(s.total),
    ]),
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.1,
      cellPadding: 2.4,
      textColor: COLORS.body,
      lineColor: COLORS.border,
      lineWidth: 0.25,
    },
    headStyles: { fillColor: COLORS.green, textColor: COLORS.white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: COLORS.tintGreen },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: COLORS.ink },
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
    },
  });
  y = getLastAutoTableY(doc, y) + 8;

  // Situação dos acessos (agregada, sem expor dados pessoais)
  y = ensureSpace(doc, y, 28);
  y = drawSectionHeading(doc, 'Situação dos Acessos Institucionais', y);
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN, right: MARGIN, bottom: 18 },
    head: [['Indicador de Acesso', 'Quantidade']],
    body: [
      ['Gestores autorizados', String(accessSummary.gestoresAutorizados)],
      ['Professores autorizados', String(accessSummary.professoresAutorizados)],
      ['Estudantes autorizados', String(accessSummary.estudantesAutorizados)],
      ['Solicitações pendentes de aprovação', String(accessSummary.pendentes)],
      ['Contas recusadas ou bloqueadas', String(accessSummary.recusadosOuBloqueados)],
      [
        'Pré-autorizações ativas / total',
        `${accessSummary.preAutorizacoesAtivas} / ${accessSummary.preAutorizacoesTotal}`,
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.1,
      cellPadding: 2.4,
      textColor: COLORS.body,
      lineColor: COLORS.border,
      lineWidth: 0.25,
    },
    headStyles: { fillColor: COLORS.navyDark, textColor: COLORS.white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: COLORS.tint },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: COLORS.ink },
      1: { halign: 'right', cellWidth: 34, fontStyle: 'bold' },
    },
  });
  y = getLastAutoTableY(doc, y) + 8;

  // Encaminhamentos da gestão
  y = ensureSpace(doc, y, 32);
  y = drawSectionHeading(doc, 'Encaminhamentos da Gestão Escolar', y);
  doc.setDrawColor(190, 202, 216);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y + 8, PAGE_W - MARGIN, y + 8);
  doc.line(MARGIN, y + 16, PAGE_W - MARGIN, y + 16);

  applyPageFooters(
    doc,
    `Uso institucional agregado (LGPD e ECA) · ${schoolName} · EntreSinais`
  );

  const filename = `entresinais-relatorio-escola-${slugifyFilename(schoolName, 'instituicao')}-${dateStamp}.pdf`;
  doc.save(filename);
  return filename;
}
