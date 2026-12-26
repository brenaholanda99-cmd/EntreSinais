import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCohortCsv,
  buildSchoolReportCsv,
  escapeCsvCell,
  slugifyFilename,
} from '../src/utils/exportHelpers.ts';
import { formatPct, safePdfText } from '../src/utils/pdfCore.ts';
import {
  computeCurriculumCoverage,
  computeSchoolAccessSummary,
  computeSchoolParticipationAvg,
  computeTurmaPlanCounts,
  normalizeSchoolText,
} from '../src/utils/schoolMetrics.ts';
import {
  buildMonthCalendarGrid,
  formatPlannedDateBr,
  getRelativeDateStatus,
  groupPlansBySchedule,
  isValidIsoDate,
  sortPlansBySchedule,
} from '../src/utils/lessonSchedule.ts';

test('slugifyFilename normaliza acentos, símbolos e usa fallback', () => {
  assert.equal(slugifyFilename('Célula e Membrana — 6º Ano!'), 'celula-e-membrana-6-ano');
  assert.equal(slugifyFilename('   ---   ', 'plano'), 'plano');
  assert.equal(slugifyFilename('', 'arquivo'), 'arquivo');
});

test('escapeCsvCell neutraliza fórmulas e escapa aspas/quebras de linha', () => {
  assert.equal(escapeCsvCell('=SOMA(A1:A2)'), '"\'=SOMA(A1:A2)"');
  assert.equal(escapeCsvCell('+1+1'), '"\'+1+1"');
  assert.equal(escapeCsvCell('@CMD'), '"\'@CMD"');
  assert.equal(escapeCsvCell('Linha 1\n"Linha 2"'), '"Linha 1 ""Linha 2"""');
  assert.equal(escapeCsvCell(42), '42');
  assert.equal(escapeCsvCell(null), '""');
});

test('safePdfText remove emojis e normaliza pontuação fora de Latin-1 mantendo acentos pt-BR', () => {
  assert.equal(safePdfText('Olá “Célula” — A → B… 📚'), 'Olá "Célula" - A -> B...');
  assert.equal(safePdfText('Educação inclusiva • Libras'), 'Educação inclusiva - Libras');
  assert.equal(safePdfText(null), '');
});

test('formatPct calcula percentual inteiro e trata divisão por zero', () => {
  assert.equal(formatPct(0, 0), '-');
  assert.equal(formatPct(3, 4), '75%');
  assert.equal(formatPct(2, 3), '67%');
});

test('buildCohortCsv gera BOM UTF-8, separador ";" e métricas corretas por estudante', () => {
  const csv = buildCohortCsv([
    {
      uid: 'u1',
      displayName: 'Maria Silva',
      turmaNome: '6º Ano A',
      etapa: 'Fundamental II',
      signCorrectIds: ['s1', 's2', 's3'],
      signWrongIds: ['s4'],
      signDoubtMarks: ['s4|etapa1'],
      signErrorEvents: ['s4|etapa1'],
      signHintIds: ['s2'],
      quizCorrectIds: ['q1'],
      quizWrongIds: ['q2'],
      quizErrorIds: ['q2'],
      quizHintIds: [],
      alphabetPracticed: ['A', 'B', 'C'],
      updatedAtIso: '2026-12-26T12:00:00.000Z',
    },
  ]);

  assert.equal(csv.startsWith('\uFEFF'), true);
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^"Estudante";"Turma";"Etapa"/);
  assert.match(lines[1], /"Maria Silva";"6º Ano A";"Fundamental II";3;1;4;75;1;1;1;1;2;50;0;67;3;/);
});

test('normalizeSchoolText remove acentos e espaços extras', () => {
  assert.equal(normalizeSchoolText('  Ciências da Natureza  '), 'ciencias da natureza');
  assert.equal(normalizeSchoolText('Português'), 'portugues');
});

test('computeCurriculumCoverage e computeTurmaPlanCounts cruzam etapa e disciplina corretamente', () => {
  const planos = [
    {
      id: 'p1',
      titulo: 'Célula',
      disciplina: 'Ciências',
      etapa: 'Fundamental II',
      serie: '6º ano',
      tema: 'Biologia',
      objetivos: '',
      roteiro: '',
      recursoId: '',
      liberadaParaAlunos: true,
    },
    {
      id: 'p2',
      titulo: 'Ecossistemas',
      disciplina: 'Ciencias',
      etapa: 'Fundamental II',
      serie: '7º ano',
      tema: 'Ecologia',
      objetivos: '',
      roteiro: '',
      recursoId: '',
      liberadaParaAlunos: false,
    },
    {
      id: 'p3',
      titulo: 'Leitura Visual',
      disciplina: 'Português',
      etapa: 'Fundamental I',
      serie: '4º ano',
      tema: 'Texto',
      objetivos: '',
      roteiro: '',
      recursoId: '',
      liberadaParaAlunos: true,
    },
  ];

  const turmas = [
    {
      id: 't1',
      nome: '6º Ano A',
      etapa: 'Fundamental II',
      docente: 'Ana',
      disciplina: 'Ciências',
      participacao: '80',
    },
    {
      id: 't2',
      nome: '1º Ano EM',
      etapa: 'Ensino Médio',
      docente: 'Carlos',
      disciplina: 'Matemática',
      participacao: '60',
    },
  ];

  const coverage = computeCurriculumCoverage(planos);
  assert.equal(coverage.totalReleased, 2);
  assert.equal(coverage.totalBlocked, 1);
  const fundII = coverage.byStage.find((s) => s.etapa === 'Fundamental II');
  assert.deepEqual(fundII, { etapa: 'Fundamental II', total: 2, released: 1, blocked: 1 });

  const counts = computeTurmaPlanCounts(turmas, planos);
  assert.deepEqual(counts.get('t1'), { released: 1, total: 2 });
  assert.deepEqual(counts.get('t2'), { released: 0, total: 0 });

  assert.equal(computeSchoolParticipationAvg(turmas), 70);
  assert.equal(computeSchoolParticipationAvg([]), 0);

  const schoolCsv = buildSchoolReportCsv(turmas, planos);
  assert.equal(schoolCsv.startsWith('\uFEFF'), true);
  assert.match(schoolCsv, /"6º Ano A";"Fundamental II";"Ciências";"Ana";80;1;2;"Coberta"/);
  assert.match(schoolCsv, /"1º Ano EM";"Ensino Médio";"Matemática";"Carlos";60;0;0;"Sem plano liberado"/);
});

test('computeSchoolAccessSummary agrega perfis, pendências e pré-autorizações', () => {
  const summary = computeSchoolAccessSummary(
    [
      { uid: '1', email: 'g@e.br', displayName: 'G', role: 'gestor', status: 'autorizado', etapa: 'Todas', turmaNome: '' },
      { uid: '2', email: 'p@e.br', displayName: 'P', role: 'professor', status: 'autorizado', etapa: 'Todas', turmaNome: '' },
      { uid: '3', email: 'a1@e.br', displayName: 'A1', role: 'estudante', status: 'autorizado', etapa: 'Fundamental II', turmaNome: '6A' },
      { uid: '4', email: 'a2@e.br', displayName: 'A2', role: 'pendente', status: 'pendente', etapa: 'Fundamental II', turmaNome: '' },
      { uid: '5', email: 'x@e.br', displayName: 'X', role: 'estudante', status: 'suspenso', etapa: 'Ensino Médio', turmaNome: '' },
    ],
    [
      { id: 'r1', email: 'p2@e.br', nome: 'P2', role: 'professor', etapa: 'Todas', turmaNome: '', ativo: true },
      { id: 'r2', email: 'p3@e.br', nome: 'P3', role: 'professor', etapa: 'Todas', turmaNome: '', ativo: false },
    ]
  );

  assert.deepEqual(summary, {
    gestoresAutorizados: 1,
    professoresAutorizados: 1,
    estudantesAutorizados: 1,
    pendentes: 1,
    recusadosOuBloqueados: 1,
    preAutorizacoesAtivas: 1,
    preAutorizacoesTotal: 2,
  });
});

test('isValidIsoDate e formatPlannedDateBr validam datas reais e anos bissextos', () => {
  assert.equal(isValidIsoDate('2026-12-26'), true);
  assert.equal(isValidIsoDate('2024-02-29'), true);
  assert.equal(isValidIsoDate('2026-02-29'), false);
  assert.equal(isValidIsoDate('2026-02-31'), false);
  assert.equal(isValidIsoDate('26/12/2026'), false);
  assert.equal(isValidIsoDate(''), false);
  assert.equal(formatPlannedDateBr('2026-12-26'), '26/12/2026');
  assert.equal(formatPlannedDateBr('invalida'), '');
});

test('getRelativeDateStatus classifica hoje, futuras e passadas corretamente', () => {
  assert.deepEqual(getRelativeDateStatus('2026-12-26', '2026-12-26'), {
    bucket: 'hoje',
    label: 'Hoje',
    diffDays: 0,
  });
  assert.deepEqual(getRelativeDateStatus('2026-12-27', '2026-12-26'), {
    bucket: 'proxima',
    label: 'Amanhã',
    diffDays: 1,
  });
  assert.deepEqual(getRelativeDateStatus('2026-12-30', '2026-12-26'), {
    bucket: 'proxima',
    label: 'Em 4 dias',
    diffDays: 4,
  });
  assert.deepEqual(getRelativeDateStatus('2026-12-25', '2026-12-26'), {
    bucket: 'passada',
    label: 'Ontem',
    diffDays: -1,
  });
  assert.deepEqual(getRelativeDateStatus('2026-12-20', '2026-12-26'), {
    bucket: 'passada',
    label: 'Há 6 dias',
    diffDays: -6,
  });
});

test('sortPlansBySchedule e groupPlansBySchedule ordenam e agrupam aulas corretamente', () => {
  const mk = (id, titulo, dataPrevista) => ({
    id,
    titulo,
    disciplina: 'Ciências',
    etapa: 'Fundamental II',
    serie: '6º ano',
    tema: '',
    objetivos: '',
    roteiro: '',
    recursoId: '',
    liberadaParaAlunos: true,
    dataPrevista,
  });

  const plans = [
    mk('u1', 'Sem data', undefined),
    mk('p2', 'Futura distante', '2027-01-10'),
    mk('old1', 'Antiga 1', '2026-12-10'),
    mk('h1', 'Hoje', '2026-12-26'),
    mk('old2', 'Antiga 2', '2026-12-24'),
    mk('p1', 'Amanhã', '2026-12-27'),
  ];

  assert.deepEqual(
    sortPlansBySchedule(plans).map((p) => p.id),
    ['old1', 'old2', 'h1', 'p1', 'p2', 'u1']
  );

  const grouped = groupPlansBySchedule(plans, '2026-12-26');
  assert.deepEqual(grouped.hoje.map((p) => p.id), ['h1']);
  assert.deepEqual(grouped.proximas.map((p) => p.id), ['p1', 'p2']);
  assert.deepEqual(grouped.anteriores.map((p) => p.id), ['old2', 'old1']);
  assert.deepEqual(grouped.semData.map((p) => p.id), ['u1']);
});

test('buildMonthCalendarGrid retorna semanas completas alinhadas de domingo a sábado', () => {
  const cells = buildMonthCalendarGrid(2026, 11); // Dezembro 2026
  assert.equal(cells.length % 7, 0);
  const inMonth = cells.filter((c) => c.inCurrentMonth);
  assert.equal(inMonth.length, 31);
  assert.equal(inMonth[0].isoDate, '2026-12-01');
  assert.equal(inMonth[30].isoDate, '2026-12-31');
});

