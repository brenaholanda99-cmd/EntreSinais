import type { LessonPlan, SchoolClass, StudentProgressRecord } from '../types/entresinais';
import { computeTurmaPlanCounts } from './schoolMetrics.ts';

export function slugifyFilename(raw: string, fallback = 'arquivo'): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || fallback
  );
}

export function downloadBlobFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Escapa uma célula CSV (padrão RFC-4180) e neutraliza fórmulas (=, +, -, @, tab, CR)
 * para evitar execução acidental em planilhas ao abrir dados digitados por usuários.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '""';
  }
  const normalized = value.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(normalized) ? `'${normalized}` : normalized;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function formatDateBr(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Gera planilha CSV compatível com Excel em português (UTF-8 com BOM e separador ';')
 * respeitando exatamente a lista filtrada de estudantes exibida no painel docente.
 */
export function buildCohortCsv(students: StudentProgressRecord[]): string {
  const headers = [
    'Estudante',
    'Turma',
    'Etapa',
    'Acertos Sinais 3D',
    'Erros Sinais 3D',
    'Total Respostas Sinais 3D',
    'Taxa Acerto Sinais (%)',
    'Dúvidas Marcadas',
    'Dicas Sinais 3D',
    'Acertos Quiz',
    'Erros Quiz',
    'Total Respostas Quiz',
    'Taxa Acerto Quiz (%)',
    'Dicas Quiz',
    'Taxa Geral (%)',
    'Letras A-Z Praticadas',
    'Última Atualização',
  ];

  const rows = students.map((sp) => {
    const signCorrect = sp.signCorrectIds.length;
    const signWrong = sp.signWrongIds.length;
    const signTotal = signCorrect + signWrong;
    const signPct = signTotal > 0 ? Math.round((signCorrect / signTotal) * 100) : '';

    const quizCorrect = sp.quizCorrectIds.length;
    const quizWrong = sp.quizWrongIds.length;
    const quizTotal = quizCorrect + quizWrong;
    const quizPct = quizTotal > 0 ? Math.round((quizCorrect / quizTotal) * 100) : '';

    const overallTotal = signTotal + quizTotal;
    const overallPct =
      overallTotal > 0 ? Math.round(((signCorrect + quizCorrect) / overallTotal) * 100) : '';

    return [
      escapeCsvCell(sp.displayName || 'Estudante'),
      escapeCsvCell(sp.turmaNome || 'Sem turma'),
      escapeCsvCell(sp.etapa || 'Não informada'),
      escapeCsvCell(signCorrect),
      escapeCsvCell(signWrong),
      escapeCsvCell(signTotal),
      escapeCsvCell(signPct),
      escapeCsvCell(sp.signDoubtMarks.length),
      escapeCsvCell(sp.signHintIds.length),
      escapeCsvCell(quizCorrect),
      escapeCsvCell(quizWrong),
      escapeCsvCell(quizTotal),
      escapeCsvCell(quizPct),
      escapeCsvCell(sp.quizHintIds.length),
      escapeCsvCell(overallPct),
      escapeCsvCell(sp.alphabetPracticed.length),
      escapeCsvCell(formatDateBr(sp.updatedAtIso)),
    ].join(';');
  });

  // Prefixo BOM (\uFEFF) garante acentuação correta ao abrir direto no Microsoft Excel
  return `\uFEFF${[headers.map(escapeCsvCell).join(';'), ...rows].join('\r\n')}`;
}

/**
 * Gera planilha CSV institucional das turmas e cobertura de planos liberados (Gestão Escolar).
 */
export function buildSchoolReportCsv(turmas: SchoolClass[], planos: LessonPlan[]): string {
  const counts = computeTurmaPlanCounts(turmas, planos);
  const headers = [
    'Turma',
    'Etapa',
    'Disciplina',
    'Docente',
    'Participação (%)',
    'Planos Liberados',
    'Total de Planos (Etapa/Disciplina)',
    'Situação da Cobertura',
  ];

  const rows = turmas.map((t) => {
    const c = counts.get(t.id) || { released: 0, total: 0 };
    const pct = Math.max(0, Math.min(100, Number.parseInt(t.participacao, 10) || 0));
    const status = c.released > 0 ? 'Coberta' : 'Sem plano liberado';

    return [
      escapeCsvCell(t.nome),
      escapeCsvCell(t.etapa),
      escapeCsvCell(t.disciplina),
      escapeCsvCell(t.docente),
      escapeCsvCell(pct),
      escapeCsvCell(c.released),
      escapeCsvCell(c.total),
      escapeCsvCell(status),
    ].join(';');
  });

  return `\uFEFF${[headers.map(escapeCsvCell).join(';'), ...rows].join('\r\n')}`;
}
