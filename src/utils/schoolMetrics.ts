import type {
  LessonPlan,
  RoleAssignment,
  SchoolClass,
  SchoolStage,
  UserAccount,
} from '../types/entresinais';

export function normalizeSchoolText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface StageCoverageRow {
  etapa: SchoolStage;
  total: number;
  released: number;
  blocked: number;
}

export interface DisciplineCoverageRow {
  disciplina: string;
  total: number;
  released: number;
  blocked: number;
}

export interface CurriculumCoverageSummary {
  byStage: StageCoverageRow[];
  byDiscipline: DisciplineCoverageRow[];
  totalReleased: number;
  totalBlocked: number;
  maxDisciplineTotal: number;
  maxStageTotal: number;
}

export function computeCurriculumCoverage(planos: LessonPlan[]): CurriculumCoverageSummary {
  const stagesOrder: SchoolStage[] = ['Fundamental I', 'Fundamental II', 'Ensino Médio'];
  const byStage = stagesOrder.map((etapa) => {
    const items = planos.filter((p) => p.etapa === etapa);
    const released = items.filter((p) => p.liberadaParaAlunos).length;
    const blocked = items.length - released;
    return { etapa, total: items.length, released, blocked };
  });

  const disciplineMap = new Map<string, DisciplineCoverageRow>();
  for (const plan of planos) {
    const label = plan.disciplina.trim() || 'Interdisciplinar';
    const key = label.toLowerCase();
    const entry = disciplineMap.get(key) || {
      disciplina: label,
      total: 0,
      released: 0,
      blocked: 0,
    };
    entry.total += 1;
    if (plan.liberadaParaAlunos) entry.released += 1;
    else entry.blocked += 1;
    disciplineMap.set(key, entry);
  }

  const byDiscipline = Array.from(disciplineMap.values()).sort(
    (a, b) =>
      b.total - a.total ||
      b.released - a.released ||
      a.disciplina.localeCompare(b.disciplina, 'pt-BR')
  );

  const totalReleased = planos.filter((p) => p.liberadaParaAlunos).length;
  const totalBlocked = planos.length - totalReleased;
  const maxDisciplineTotal = byDiscipline[0]?.total || 1;
  const maxStageTotal = Math.max(1, ...byStage.map((s) => s.total));

  return {
    byStage,
    byDiscipline,
    totalReleased,
    totalBlocked,
    maxDisciplineTotal,
    maxStageTotal,
  };
}

export function computeTurmaPlanCounts(
  turmas: SchoolClass[],
  planos: LessonPlan[]
): Map<string, { released: number; total: number }> {
  const map = new Map<string, { released: number; total: number }>();
  for (const turma of turmas) {
    const discNorm = normalizeSchoolText(turma.disciplina);
    let released = 0;
    let total = 0;
    for (const plan of planos) {
      if (plan.etapa === turma.etapa && normalizeSchoolText(plan.disciplina) === discNorm) {
        total += 1;
        if (plan.liberadaParaAlunos) released += 1;
      }
    }
    map.set(turma.id, { released, total });
  }
  return map;
}

export function computeSchoolParticipationAvg(turmas: SchoolClass[]): number {
  if (turmas.length === 0) return 0;
  const total = turmas.reduce(
    (acc, t) => acc + Math.max(0, Math.min(100, Number.parseInt(t.participacao, 10) || 0)),
    0
  );
  return Math.round(total / turmas.length);
}

export interface SchoolAccessSummary {
  gestoresAutorizados: number;
  professoresAutorizados: number;
  estudantesAutorizados: number;
  pendentes: number;
  recusadosOuBloqueados: number;
  preAutorizacoesAtivas: number;
  preAutorizacoesTotal: number;
}

export function computeSchoolAccessSummary(
  userAccounts: UserAccount[],
  roleAssignments: RoleAssignment[]
): SchoolAccessSummary {
  let gestoresAutorizados = 0;
  let professoresAutorizados = 0;
  let estudantesAutorizados = 0;
  let pendentes = 0;
  let recusadosOuBloqueados = 0;

  for (const acc of userAccounts) {
    if (acc.status === 'pendente') {
      pendentes += 1;
    } else if (acc.status === 'recusado' || acc.status === 'suspenso') {
      recusadosOuBloqueados += 1;
    } else if (acc.status === 'autorizado') {
      if (acc.role === 'gestor') gestoresAutorizados += 1;
      else if (acc.role === 'professor') professoresAutorizados += 1;
      else if (acc.role === 'estudante') estudantesAutorizados += 1;
    }
  }

  return {
    gestoresAutorizados,
    professoresAutorizados,
    estudantesAutorizados,
    pendentes,
    recusadosOuBloqueados,
    preAutorizacoesAtivas: roleAssignments.filter((r) => r.ativo).length,
    preAutorizacoesTotal: roleAssignments.length,
  };
}
