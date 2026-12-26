import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  SchoolInfo,
  StudentProgressRecord,
  TeacherProfile,
} from '../types/entresinais';
import type { PrintTarget } from '../components/ProfessorPrintSheet';
import { slugifyFilename } from './exportHelpers';
import { formatPlannedDateBr, isValidIsoDate } from './lessonSchedule';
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
  formatPct,
  formatTodayBr,
  getLastAutoTableY,
  safePdfText,
} from './pdfCore';

export { generateStudentIndividualPdf, type StudentPdfDetailsInput } from './pdfStudentReport';
export { generateSchoolReportPdf } from './pdfSchoolReport';

interface ChartGroupRow {
  label: string;
  count: number;
  signPct: number | null;
  quizPct: number | null;
}

function drawPerformanceBarChart(
  doc: jsPDF,
  students: StudentProgressRecord[],
  startY: number
): number {
  const buckets = new Map<
    string,
    { label: string; count: number; sOk: number; sTot: number; qOk: number; qTot: number }
  >();

  for (const sp of students) {
    const label = sp.turmaNome?.trim() || sp.etapa || 'Sem turma';
    const existing = buckets.get(label) || {
      label,
      count: 0,
      sOk: 0,
      sTot: 0,
      qOk: 0,
      qTot: 0,
    };
    existing.count += 1;
    existing.sOk += sp.signCorrectIds.length;
    existing.sTot += sp.signCorrectIds.length + sp.signWrongIds.length;
    existing.qOk += sp.quizCorrectIds.length;
    existing.qTot += sp.quizCorrectIds.length + sp.quizWrongIds.length;
    buckets.set(label, existing);
  }

  const groups: ChartGroupRow[] = Array.from(buckets.values())
    .filter((b) => b.sTot > 0 || b.qTot > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((b) => ({
      label: b.label,
      count: b.count,
      signPct: b.sTot > 0 ? Math.round((b.sOk / b.sTot) * 100) : null,
      quizPct: b.qTot > 0 ? Math.round((b.qOk / b.qTot) * 100) : null,
    }));

  if (groups.length === 0) return startY;

  const rowH = 11.2;
  const chartHeaderH = 11;
  const chartFooterH = 7;
  const boxH = chartHeaderH + groups.length * rowH + chartFooterH;
  const y0 = ensureSpace(doc, startY, boxH + 14);
  const y = drawSectionHeading(doc, 'Desempenho por Turma / Etapa (%)', y0);

  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setFillColor(...COLORS.green);
  doc.roundedRect(PAGE_W - MARGIN - 45, y + 4, 3.2, 3.2, 0.5, 0.5, 'F');
  doc.setTextColor(...COLORS.body);
  doc.text('Sinais 3D', PAGE_W - MARGIN - 40.2, y + 6.7);

  doc.setFillColor(...COLORS.navy);
  doc.roundedRect(PAGE_W - MARGIN - 20.5, y + 4, 3.2, 3.2, 0.5, 0.5, 'F');
  doc.text('Quiz', PAGE_W - MARGIN - 15.8, y + 6.7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...COLORS.muted);
  doc.text(
    'Percentual médio de acertos entre estudantes com respostas registradas.',
    MARGIN + 4,
    y + 6.7
  );

  const labelW = 46;
  const rightPad = 14;
  const trackX = MARGIN + labelW + 2;
  const trackW = CONTENT_W - labelW - rightPad - 6;
  const gridTop = y + chartHeaderH;
  const gridBottom = gridTop + groups.length * rowH;

  [0, 25, 50, 75, 100].forEach((pct) => {
    const gx = trackX + (pct / 100) * trackW;
    doc.setDrawColor(pct === 0 ? 185 : 225, pct === 0 ? 198 : 232, pct === 0 ? 212 : 240);
    doc.setLineWidth(0.2);
    doc.line(gx, gridTop - 0.5, gx, gridBottom);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...COLORS.muted);
    doc.text(`${pct}%`, gx, gridBottom + 4.2, { align: 'center' });
  });

  groups.forEach((g, idx) => {
    const ry = gridTop + idx * rowH;
    const labelText = safePdfText(`${g.label} (${g.count})`);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...COLORS.ink);
    const trimmedLabel = doc.splitTextToSize(labelText, labelW - 1)[0] || labelText;
    doc.text(trimmedLabel, MARGIN + labelW - 0.5, ry + 5.7, { align: 'right' });

    const bar1Y = ry + 1.4;
    doc.setFillColor(...COLORS.tint);
    doc.rect(trackX, bar1Y, trackW, 3.2, 'F');
    if (g.signPct !== null) {
      const w1 = Math.max(0.8, (g.signPct / 100) * trackW);
      doc.setFillColor(...COLORS.green);
      doc.rect(trackX, bar1Y, w1, 3.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.7);
      doc.setTextColor(...COLORS.green);
      doc.text(`${g.signPct}%`, trackX + trackW + 2, bar1Y + 2.6);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...COLORS.muted);
      doc.text('-', trackX + trackW + 2, bar1Y + 2.6);
    }

    const bar2Y = ry + 5.6;
    doc.setFillColor(...COLORS.tint);
    doc.rect(trackX, bar2Y, trackW, 3.2, 'F');
    if (g.quizPct !== null) {
      const w2 = Math.max(0.8, (g.quizPct / 100) * trackW);
      doc.setFillColor(...COLORS.navy);
      doc.rect(trackX, bar2Y, w2, 3.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.7);
      doc.setTextColor(...COLORS.navy);
      doc.text(`${g.quizPct}%`, trackX + trackW + 2, bar2Y + 2.6);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...COLORS.muted);
      doc.text('-', trackX + trackW + 2, bar2Y + 2.6);
    }
  });

  return y + boxH + 8;
}

export function generateProfessionalPdf(opts: {
  target: PrintTarget;
  profConta: TeacherProfile;
  escolaInfo?: SchoolInfo;
}): string {
  const { target, profConta, escolaInfo } = opts;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const today = formatTodayBr();
  const schoolName = escolaInfo?.nome?.trim() || profConta.escola || 'EntreSinais';
  const schoolMeta = [escolaInfo?.rede?.trim(), escolaInfo?.uf?.trim()].filter(Boolean).join(' · ');
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (target.type === 'plan') {
    const { plan, linkedResource, videos } = target;
    let y = drawHeaderBanner(doc, {
      eyebrow: 'EntreSinais · Plano de Aula Inclusivo em Libras',
      title: plan.titulo,
      subtitle: `${plan.disciplina} · ${plan.etapa} (${plan.serie})`,
      schoolName,
      schoolMeta,
      dateStr: today,
      statusLabel: plan.liberadaParaAlunos ? 'Liberado aos alunos' : 'Uso interno (bloqueado)',
    });

    // Ficha técnica com cálculo dinâmico de altura por linha
    doc.setFontSize(8.8);
    doc.setFont('helvetica', 'normal');
    const col1X = MARGIN + 4.5;
    const col2X = MARGIN + CONTENT_W / 2 + 2;
    const metaLH = 4.2;

    const plannedDateLabel = isValidIsoDate(plan.dataPrevista)
      ? formatPlannedDateBr(plan.dataPrevista)
      : '';
    const docenteLines = doc.splitTextToSize(safePdfText(profConta.nome), 66) as string[];
    const discLines = doc.splitTextToSize(safePdfText(plan.disciplina), 64) as string[];
    const etapaLines = doc.splitTextToSize(
      safePdfText(`${plan.etapa} (${plan.serie})`),
      62
    ) as string[];
    const schoolCardLines = doc.splitTextToSize(safePdfText(schoolName), 64) as string[];
    const temaLines = doc.splitTextToSize(safePdfText(plan.tema), CONTENT_W - 32) as string[];

    const row1H = Math.max(docenteLines.length, discLines.length) * metaLH + 2.2;
    const row2H = Math.max(etapaLines.length, schoolCardLines.length) * metaLH + 2.2;
    const rowDateH = plannedDateLabel ? metaLH + 2.2 : 0;
    const row3H = Math.max(1, temaLines.length) * metaLH;
    const metaBoxH = 5.5 + row1H + row2H + rowDateH + row3H + 4;

    doc.setFillColor(...COLORS.tint);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.35);
    doc.roundedRect(MARGIN, y, CONTENT_W, metaBoxH, 2, 2, 'FD');

    let my = y + 6.5;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.navy);
    doc.text('Docente:', col1X, my);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.body);
    docenteLines.forEach((line, i) => doc.text(line, col1X + 16, my + i * metaLH));

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.navy);
    doc.text('Disciplina:', col2X, my);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.body);
    discLines.forEach((line, i) => doc.text(line, col2X + 18, my + i * metaLH));

    my += row1H;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.navy);
    doc.text('Etapa/Série:', col1X, my);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.body);
    etapaLines.forEach((line, i) => doc.text(line, col1X + 21, my + i * metaLH));

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.navy);
    doc.text('Instituição:', col2X, my);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.body);
    schoolCardLines.forEach((line, i) => doc.text(line, col2X + 19, my + i * metaLH));

    my += row2H;
    if (plannedDateLabel) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLORS.navy);
      doc.text('Data prevista:', col1X, my);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLORS.body);
      doc.text(plannedDateLabel, col1X + 23.5, my);
      my += rowDateH;
    }

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.navy);
    doc.text('Tema central:', col1X, my);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.body);
    temaLines.forEach((line, i) => doc.text(line, col1X + 23, my + i * metaLH));

    y += metaBoxH + 9;

    y = drawSectionHeading(doc, 'Objetivos Pedagógicos e Linguísticos', y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.body);
    const objLines = doc.splitTextToSize(safePdfText(plan.objetivos), CONTENT_W);
    for (const line of objLines) {
      y = ensureSpace(doc, y, 5.5);
      doc.text(line, MARGIN, y);
      y += 4.8;
    }
    y += 5;

    y = drawSectionHeading(doc, 'Roteiro de Aplicação em Sala', y);
    const steps = plan.roteiro
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (steps.length > 0) {
      steps.forEach((rawStep, idx) => {
        const cleaned = safePdfText(rawStep.replace(/^\d+[\).\-\s]+/, ''));
        const stepLines = doc.splitTextToSize(cleaned, CONTENT_W - 11);
        const stepH = Math.max(7, stepLines.length * 4.7 + 2);
        y = ensureSpace(doc, y, stepH + 2);

        doc.setFillColor(...COLORS.navy);
        doc.circle(MARGIN + 3, y - 1.1, 2.8, 'F');
        doc.setTextColor(...COLORS.white);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text(String(idx + 1), MARGIN + 3, y + 0.2, { align: 'center' });

        doc.setTextColor(...COLORS.body);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.3);
        doc.text(stepLines, MARGIN + 8.5, y);
        y += stepH;
      });
      y += 3;
    } else {
      const rLines = doc.splitTextToSize(safePdfText(plan.roteiro), CONTENT_W);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.3);
      doc.setTextColor(...COLORS.body);
      for (const line of rLines) {
        y = ensureSpace(doc, y, 5.5);
        doc.text(line, MARGIN, y);
        y += 4.7;
      }
      y += 4;
    }

    if (linkedResource) {
      const gramLines = doc.splitTextToSize(
        `Gramática da Libras: ${safePdfText(linkedResource.gramaticaLibras)}`,
        CONTENT_W - 9
      );
      const boxH = 12 + gramLines.length * 4.4;
      y = ensureSpace(doc, y, boxH + 6);

      doc.setFillColor(...COLORS.tintGreen);
      doc.setDrawColor(180, 218, 206);
      doc.setLineWidth(0.35);
      doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLORS.green);
      doc.text('MATERIAL DA BIBLIOTECA VINCULADO', MARGIN + 4.5, y + 5.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...COLORS.ink);
      doc.text(safePdfText(linkedResource.titulo), MARGIN + 4.5, y + 10.5, {
        maxWidth: CONTENT_W - 9,
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...COLORS.body);
      doc.text(gramLines, MARGIN + 4.5, y + 15.2);

      y += boxH + 8;
    }

    if (videos.length > 0) {
      y = drawSectionHeading(doc, 'Vídeos de Apoio (YouTube)', y);
      autoTable(doc, {
        startY: y,
        margin: { left: MARGIN, right: MARGIN, bottom: 18 },
        head: [['Título', 'Canal', 'Link (clicável)']],
        body: videos.map((v) => [
          safePdfText(v.titulo),
          safePdfText(v.canal),
          safePdfText(v.url),
        ]),
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8.2,
          cellPadding: 2.8,
          textColor: COLORS.body,
          lineColor: COLORS.border,
          lineWidth: 0.25,
        },
        headStyles: {
          fillColor: COLORS.navy,
          textColor: COLORS.white,
          fontStyle: 'bold',
          fontSize: 8.2,
        },
        alternateRowStyles: { fillColor: COLORS.tint },
        columnStyles: {
          0: { cellWidth: 66, fontStyle: 'bold' },
          1: { cellWidth: 40 },
          2: { cellWidth: CONTENT_W - 106, textColor: [29, 78, 216] },
        },
        didDrawCell: (data) => {
          if (data.section === 'body' && data.column.index === 2) {
            const url = videos[data.row.index]?.url;
            if (url && /^https?:\/\//i.test(url)) {
              doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, { url });
            }
          }
        },
      });
      y = getLastAutoTableY(doc, y) + 8;
    }

    y = ensureSpace(doc, y, 48);
    y = drawSectionHeading(doc, 'Anotações e Avaliação Pós-Aula', y);
    doc.setDrawColor(190, 202, 216);
    doc.setLineWidth(0.3);
    for (let i = 0; i < 3; i++) {
      y += 8;
      doc.line(MARGIN, y, PAGE_W - MARGIN, y);
    }

    y += 14;
    const sigW = (CONTENT_W - 18) / 2;
    doc.setDrawColor(...COLORS.ink);
    doc.setLineWidth(0.35);
    doc.line(MARGIN, y, MARGIN + sigW, y);
    doc.line(MARGIN + sigW + 18, y, PAGE_W - MARGIN, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text(`Docente: ${safePdfText(profConta.nome)}`, MARGIN + sigW / 2, y + 4.5, {
      align: 'center',
      maxWidth: sigW,
    });
    doc.text('Coordenação Pedagógica / Visto', MARGIN + sigW + 18 + sigW / 2, y + 4.5, {
      align: 'center',
    });

    applyPageFooters(doc, `${schoolName} · EntreSinais · Plano de Aula em Libras`);

    const filename = `entresinais-plano-${slugifyFilename(plan.titulo, 'aula')}-${dateStamp}.pdf`;
    doc.save(filename);
    return filename;
  }

  // --- RELATÓRIO FORMATIVO DA TURMA ---
  const { students, summary, filterLabel } = target;
  let y = drawHeaderBanner(doc, {
    eyebrow: 'EntreSinais · Relatório Formativo da Turma',
    title: 'Desempenho e Dúvidas em Libras',
    subtitle: filterLabel,
    schoolName,
    schoolMeta,
    dateStr: today,
    statusLabel: `${summary.totalStudents} ${summary.totalStudents === 1 ? 'estudante' : 'estudantes'}`,
  });

  y = drawKpiCards(
    doc,
    [
      {
        label: 'ESTUDANTES',
        value: String(summary.totalStudents),
        sub: 'No recorte filtrado',
        accent: COLORS.navy,
      },
      {
        label: 'ACERTO SINAIS 3D',
        value: summary.signAccuracyPct !== null ? `${summary.signAccuracyPct}%` : '-',
        sub: `${summary.totalSignCorrect}/${summary.totalSignAnswers} respostas`,
        accent: COLORS.green,
      },
      {
        label: 'ACERTO QUIZ',
        value: summary.quizAccuracyPct !== null ? `${summary.quizAccuracyPct}%` : '-',
        sub: `${summary.totalQuizCorrect}/${summary.totalQuizAnswers} respostas`,
        accent: COLORS.navy,
      },
      {
        label: 'DÚVIDAS MARCADAS',
        value: String(summary.totalDoubtMarks),
        sub: 'Pontos de revisão',
        accent: COLORS.gold,
      },
    ],
    y
  );

  y = drawPerformanceBarChart(doc, students, y);

  y = drawSectionHeading(doc, `Resumo por Estudante (${students.length})`, y);

  if (students.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.muted);
    doc.text('Nenhum estudante corresponde aos filtros atuais.', MARGIN, y);
    y += 8;
  } else {
    const rows = students.map((sp: StudentProgressRecord) => {
      const sTot = sp.signCorrectIds.length + sp.signWrongIds.length;
      const qTot = sp.quizCorrectIds.length + sp.quizWrongIds.length;
      return [
        safePdfText(sp.displayName || 'Estudante'),
        safePdfText(sp.turmaNome || 'Sem turma'),
        safePdfText(sp.etapa || '-'),
        `${sp.signCorrectIds.length}/${sTot} (${formatPct(sp.signCorrectIds.length, sTot)})`,
        `${sp.quizCorrectIds.length}/${qTot} (${formatPct(sp.quizCorrectIds.length, qTot)})`,
        String(sp.signDoubtMarks.length),
        `${sp.alphabetPracticed.length}/26`,
      ];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN, bottom: 18 },
      head: [['Estudante', 'Turma', 'Etapa', 'Sinais 3D', 'Quiz', 'Dúvidas', 'Alfabeto']],
      body: rows,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.8,
        cellPadding: 2.4,
        textColor: COLORS.body,
        lineColor: COLORS.border,
        lineWidth: 0.25,
      },
      headStyles: {
        fillColor: COLORS.navy,
        textColor: COLORS.white,
        fontStyle: 'bold',
        fontSize: 7.8,
      },
      alternateRowStyles: { fillColor: COLORS.tint },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: COLORS.ink },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'center' },
        6: { halign: 'center' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = Number.parseInt(String(data.cell.raw), 10);
          if (val > 0) {
            data.cell.styles.textColor = COLORS.amberText;
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
    });
    y = getLastAutoTableY(doc, y) + 8;
  }

  const topSigns = summary.signRankings.slice(0, 10);
  if (topSigns.length > 0) {
    y = ensureSpace(doc, y, 24);
    y = drawSectionHeading(doc, 'Sinais 3D com Maior Dúvida ou Erro', y);
    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN, bottom: 18 },
      head: [['Sinal', 'Etapa', 'Dúvidas', 'Erros', 'Dicas', 'Alunos afetados']],
      body: topSigns.map((r) => [
        safePdfText(r.title),
        safePdfText(r.stageLabel),
        String(r.doubts),
        String(r.errors),
        String(r.hints),
        String(r.impactedCount),
      ]),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 2.4,
        textColor: COLORS.body,
        lineColor: COLORS.border,
        lineWidth: 0.25,
      },
      headStyles: {
        fillColor: COLORS.green,
        textColor: COLORS.white,
        fontStyle: 'bold',
        fontSize: 8,
      },
      alternateRowStyles: { fillColor: COLORS.tintGreen },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: COLORS.ink },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
    });
    y = getLastAutoTableY(doc, y) + 8;
  }

  const topQuizzes = summary.quizRankings.slice(0, 8);
  if (topQuizzes.length > 0) {
    y = ensureSpace(doc, y, 24);
    y = drawSectionHeading(doc, 'Questões do Quiz com Maior Dificuldade', y);
    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN, bottom: 18 },
      head: [['Questão', 'Disciplina / Etapa', 'Erros', 'Dicas', 'Alunos afetados']],
      body: topQuizzes.map((r) => [
        safePdfText(r.title),
        safePdfText(r.meta),
        String(r.errors),
        String(r.hints),
        String(r.impactedCount),
      ]),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 2.4,
        textColor: COLORS.body,
        lineColor: COLORS.border,
        lineWidth: 0.25,
      },
      headStyles: {
        fillColor: COLORS.navyDark,
        textColor: COLORS.white,
        fontStyle: 'bold',
        fontSize: 8,
      },
      alternateRowStyles: { fillColor: COLORS.tint },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: COLORS.ink },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });
    y = getLastAutoTableY(doc, y) + 8;
  }

  y = ensureSpace(doc, y, 32);
  y = drawSectionHeading(doc, 'Encaminhamentos para Revisão em Sala', y);
  doc.setDrawColor(190, 202, 216);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y + 8, PAGE_W - MARGIN, y + 8);
  doc.line(MARGIN, y + 16, PAGE_W - MARGIN, y + 16);

  applyPageFooters(
    doc,
    `Uso pedagógico interno (LGPD e ECA) · ${schoolName} · EntreSinais`
  );

  const filename = `entresinais-relatorio-turma-${dateStamp}.pdf`;
  doc.save(filename);
  return filename;
}
