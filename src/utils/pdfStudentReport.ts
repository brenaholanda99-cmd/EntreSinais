import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  SchoolInfo,
  StudentProgressRecord,
  TeacherProfile,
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

export interface StudentPdfDetailsInput {
  doubtItems: { key: string; title: string; stageLabel: string; count: number }[];
  errorItems: { key: string; title: string; stageLabel: string; count: number }[];
  hintSigns: { id: string; title: string }[];
  practicedLetters: string[];
  flaggedLetters: string[];
  quizErrorItems: { id: string; pergunta: string; meta: string; count: number; usedHint: boolean }[];
  quizHintOnly: { id: string; pergunta: string; meta: string }[];
  signTotal: number;
  signAccuracyPct: number | null;
  quizTotal: number;
  quizAccuracyPct: number | null;
  alphabetPct: number;
}

export function generateStudentIndividualPdf(opts: {
  student: StudentProgressRecord;
  details: StudentPdfDetailsInput;
  profConta?: TeacherProfile;
  escolaInfo?: SchoolInfo;
}): string {
  const { student, details, profConta, escolaInfo } = opts;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const today = formatTodayBr();
  const dateStamp = new Date().toISOString().slice(0, 10);
  const schoolName = escolaInfo?.nome?.trim() || profConta?.escola || 'EntreSinais';
  const schoolMeta = [escolaInfo?.rede?.trim(), escolaInfo?.uf?.trim()].filter(Boolean).join(' · ');
  const updatedLabel = student.updatedAtIso
    ? `Atualizado em ${new Date(student.updatedAtIso).toLocaleDateString('pt-BR')}`
    : 'Acompanhamento formativo';

  let y = drawHeaderBanner(doc, {
    eyebrow: 'EntreSinais · Ficha Formativa Individual',
    title: student.displayName || 'Estudante',
    subtitle: `${student.turmaNome || 'Sem turma'} · ${student.etapa}`,
    schoolName,
    schoolMeta,
    dateStr: today,
    statusLabel: updatedLabel,
  });

  y = drawKpiCards(
    doc,
    [
      {
        label: 'SINAIS 3D',
        value: `${student.signCorrectIds.length}/${details.signTotal}`,
        sub:
          details.signAccuracyPct !== null
            ? `${details.signAccuracyPct}% de acerto`
            : 'Sem respostas',
        accent: COLORS.navy,
      },
      {
        label: 'ALFABETO A-Z',
        value: `${details.practicedLetters.length}/26`,
        sub: `${details.alphabetPct}% praticado`,
        accent: COLORS.green,
      },
      {
        label: 'QUIZ',
        value: `${student.quizCorrectIds.length}/${details.quizTotal}`,
        sub:
          details.quizAccuracyPct !== null
            ? `${details.quizAccuracyPct}% de acerto`
            : 'Sem respostas',
        accent: COLORS.navy,
      },
      {
        label: 'DÚVIDAS MARCADAS',
        value: String(student.signDoubtMarks.length),
        sub: `${details.errorItems.length} ${details.errorItems.length === 1 ? 'erro' : 'erros'} em sinais`,
        accent: COLORS.gold,
      },
    ],
    y
  );

  // Grade visual do Alfabeto Manual A–Z (13 colunas x 2 linhas)
  y = drawSectionHeading(doc, `Alfabeto Manual A-Z (${details.practicedLetters.length}/26)`, y);
  const practicedSet = new Set(details.practicedLetters.map((l) => l.toUpperCase()));
  const flaggedSet = new Set(details.flaggedLetters.map((l) => l.toUpperCase()));
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const cols = 13;
  const tileGap = 1.8;
  const tileW = (CONTENT_W - tileGap * (cols - 1)) / cols;
  const tileH = 9;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  const legendY = y + 1.5;
  doc.setFillColor(...COLORS.tintGreen);
  doc.setDrawColor(...COLORS.green);
  doc.setLineWidth(0.25);
  doc.rect(MARGIN, legendY - 2.6, 3.2, 3.2, 'FD');
  doc.setTextColor(...COLORS.body);
  doc.text('Praticada', MARGIN + 4.4, legendY);

  doc.setFillColor(...COLORS.tintAmber);
  doc.setDrawColor(...COLORS.amberBorder);
  doc.rect(MARGIN + 22, legendY - 2.6, 3.2, 3.2, 'FD');
  doc.text('Com dúvida/erro', MARGIN + 26.4, legendY);

  doc.setFillColor(...COLORS.tint);
  doc.setDrawColor(...COLORS.border);
  doc.rect(MARGIN + 52, legendY - 2.6, 3.2, 3.2, 'FD');
  doc.text('Não praticada', MARGIN + 56.4, legendY);

  y += 4.5;
  alphabet.forEach((letter, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const tx = MARGIN + col * (tileW + tileGap);
    const ty = y + row * (tileH + tileGap);
    const isFlagged = flaggedSet.has(letter);
    const isPracticed = practicedSet.has(letter);

    if (isFlagged) {
      doc.setFillColor(...COLORS.tintAmber);
      doc.setDrawColor(...COLORS.amberBorder);
      doc.setTextColor(...COLORS.amberText);
    } else if (isPracticed) {
      doc.setFillColor(...COLORS.tintGreen);
      doc.setDrawColor(...COLORS.green);
      doc.setTextColor(...COLORS.green);
    } else {
      doc.setFillColor(...COLORS.tint);
      doc.setDrawColor(...COLORS.border);
      doc.setTextColor(...COLORS.muted);
    }

    doc.setLineWidth(0.3);
    doc.roundedRect(tx, ty, tileW, tileH, 1.2, 1.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(letter, tx + tileW / 2, ty + 5.9, { align: 'center' });
  });

  y += tileH * 2 + tileGap + 8;

  // Dúvidas sinalizadas
  y = ensureSpace(doc, y, 20);
  y = drawSectionHeading(doc, `Dúvidas Sinalizadas (${details.doubtItems.length})`, y);
  if (details.doubtItems.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.6);
    doc.setTextColor(...COLORS.muted);
    doc.text('Nenhuma dúvida marcada manualmente pelo estudante.', MARGIN, y);
    y += 7;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN, bottom: 18 },
      head: [['Sinal', 'Etapa do movimento', 'Marcações']],
      body: details.doubtItems.map((d) => [
        safePdfText(d.title),
        safePdfText(d.stageLabel),
        `${d.count}x`,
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
      headStyles: { fillColor: COLORS.amberText, textColor: COLORS.white, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: COLORS.tintAmber },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: COLORS.ink, cellWidth: 58 },
        2: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
      },
    });
    y = getLastAutoTableY(doc, y) + 7;
  }

  // Erros nos Sinais 3D
  y = ensureSpace(doc, y, 20);
  y = drawSectionHeading(doc, `Erros nos Sinais 3D e Etapas (${details.errorItems.length})`, y);
  if (details.errorItems.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.6);
    doc.setTextColor(...COLORS.muted);
    doc.text('Nenhum erro registrado nos desafios de Sinais 3D.', MARGIN, y);
    y += 7;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN, bottom: 18 },
      head: [['Sinal', 'Etapa / Detalhe', 'Erros']],
      body: details.errorItems.map((e) => [
        safePdfText(e.title),
        safePdfText(e.stageLabel),
        String(e.count),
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
      headStyles: { fillColor: COLORS.danger, textColor: COLORS.white, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: COLORS.tintDanger },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: COLORS.ink, cellWidth: 58 },
        2: { halign: 'center', cellWidth: 20, fontStyle: 'bold' },
      },
    });
    y = getLastAutoTableY(doc, y) + 5;
  }

  if (details.hintSigns.length > 0) {
    const hintText = safePdfText(details.hintSigns.map((h) => h.title).join(', '));
    const hLines = doc.splitTextToSize(hintText, CONTENT_W - 9) as string[];
    const hBoxH = 9 + hLines.length * 4.2;
    y = ensureSpace(doc, y, hBoxH + 6);
    doc.setFillColor(...COLORS.tint);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(MARGIN, y, CONTENT_W, hBoxH, 1.8, 1.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.navy);
    doc.text(
      `Sinais em que consultou dica (${details.hintSigns.length}):`,
      MARGIN + 4.5,
      y + 5.2
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.1);
    doc.setTextColor(...COLORS.body);
    doc.text(hLines, MARGIN + 4.5, y + 9.6);
    y += hBoxH + 7;
  }

  // Questões do Quiz
  y = ensureSpace(doc, y, 20);
  y = drawSectionHeading(doc, `Questões do Quiz com Erro (${details.quizErrorItems.length})`, y);
  if (details.quizErrorItems.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.6);
    doc.setTextColor(...COLORS.muted);
    doc.text('Nenhuma questão errada no quiz até o momento.', MARGIN, y);
    y += 7;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN, bottom: 18 },
      head: [['Questão', 'Disciplina / Etapa', 'Erros', 'Dica']],
      body: details.quizErrorItems.map((q) => [
        safePdfText(q.pergunta),
        safePdfText(q.meta),
        String(q.count),
        q.usedHint ? 'Sim' : 'Não',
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
      headStyles: { fillColor: COLORS.navy, textColor: COLORS.white, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: COLORS.tint },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: COLORS.ink },
        1: { cellWidth: 42 },
        2: { halign: 'center', cellWidth: 16 },
        3: { halign: 'center', cellWidth: 16 },
      },
    });
    y = getLastAutoTableY(doc, y) + 5;
  }

  if (details.quizHintOnly.length > 0) {
    const qHintText = safePdfText(
      details.quizHintOnly.map((q) => `${q.pergunta} (${q.meta})`).join(' · ')
    );
    const qLines = doc.splitTextToSize(qHintText, CONTENT_W - 9) as string[];
    const qBoxH = 9 + qLines.length * 4.2;
    y = ensureSpace(doc, y, qBoxH + 6);
    doc.setFillColor(...COLORS.tint);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(MARGIN, y, CONTENT_W, qBoxH, 1.8, 1.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.navy);
    doc.text(
      `Questões respondidas com apoio de dica (${details.quizHintOnly.length}):`,
      MARGIN + 4.5,
      y + 5.2
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.body);
    doc.text(qLines, MARGIN + 4.5, y + 9.6);
    y += qBoxH + 7;
  }

  // Observações pedagógicas + linhas de assinatura
  y = ensureSpace(doc, y, 48);
  y = drawSectionHeading(doc, 'Observações e Plano de Apoio (Família / AEE / Coordenação)', y);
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
  doc.text(
    `Docente: ${safePdfText(profConta?.nome || 'Professor(a)')}`,
    MARGIN + sigW / 2,
    y + 4.5,
    { align: 'center', maxWidth: sigW }
  );
  doc.text('Coordenação / Responsável', MARGIN + sigW + 18 + sigW / 2, y + 4.5, {
    align: 'center',
  });

  applyPageFooters(
    doc,
    `Uso pedagógico confidencial (LGPD e ECA) · ${schoolName} · EntreSinais`
  );

  const filename = `entresinais-estudante-${slugifyFilename(student.displayName, 'aluno')}-${dateStamp}.pdf`;
  doc.save(filename);
  return filename;
}
