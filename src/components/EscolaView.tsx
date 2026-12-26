import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FilterX,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import type {
  AccountRole,
  AccountStatus,
  LessonPlan,
  RoleAssignment,
  SchoolClass,
  SchoolInfo,
  SchoolStage,
  SchoolState,
  UserAccount,
  UserStage,
} from '../types/entresinais';
import { ConfirmDialog } from './ConfirmDialog';

interface EscolaViewProps {
  escola: SchoolState;
  planosCount: number;
  planos?: LessonPlan[];
  currentUid: string;
  userAccounts: UserAccount[];
  roleAssignments: RoleAssignment[];
  onCreateRoleAssignment: (input: {
    email: string;
    nome: string;
    role: 'gestor' | 'professor' | 'estudante';
    etapa: UserStage;
    turmaNome: string;
  }) => Promise<boolean | void>;
  onToggleRoleAssignment: (id: string, ativo: boolean) => Promise<boolean | void>;
  onDeleteRoleAssignment: (id: string) => Promise<boolean | void>;
  onUpdateUserRole: (
    uid: string,
    updates: {
      role: AccountRole;
      status: AccountStatus;
      turmaNome: string;
      etapa: UserStage;
    }
  ) => Promise<boolean | void>;
  onDeleteUserAccount: (uid: string) => Promise<boolean | void>;
  onClearAccessHistory: () => Promise<boolean | void>;
  onUpdateInfo: (info: SchoolInfo) => Promise<boolean | void> | void;
  onAddClass: (turma: SchoolClass) => Promise<boolean | void> | void;
  onDeleteClass: (id: string) => Promise<boolean | void> | void;
}

const ROLE_BADGE_LABEL: Record<AccountRole, string> = {
  gestor: 'Gestor Escolar',
  professor: 'Professor',
  estudante: 'Estudante',
  pendente: 'Sem perfil atribuído',
};

type AccountHistoryFilter = 'todos' | 'autorizados' | 'recusados_bloqueados';
type RoleFilter = 'todos' | 'gestor' | 'professor' | 'estudante';
type AssignmentStatusFilter = 'todos' | 'ativos' | 'inativos';
type AssignMode = 'individual' | 'lote';

interface PendingDeleteAction {
  title: string;
  description: string;
  itemLabel?: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
}

const EMAIL_EXTRACT_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function deriveNameFromEmail(email: string): string {
  const local = email.split('@')[0] || 'Integrante';
  const cleaned = local
    .replace(/[._-]+/g, ' ')
    .replace(/\d+/g, '')
    .trim();
  if (!cleaned) return 'Integrante Escolar';
  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
    .slice(0, 120);
}

interface ParsedBatchEntry {
  email: string;
  nome: string;
}

function parseBatchEmails(
  rawText: string,
  existingEmails: Set<string>
): {
  valid: ParsedBatchEntry[];
  duplicates: string[];
  invalid: string[];
} {
  const tokens = rawText
    .split(/[\n,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const valid: ParsedBatchEntry[] = [];
  const duplicates: string[] = [];
  const invalid: string[] = [];
  const seenInBatch = new Set<string>();

  for (const token of tokens) {
    const emailMatch = token.match(EMAIL_EXTRACT_REGEX);
    if (!emailMatch) {
      invalid.push(token);
      continue;
    }
    const email = emailMatch[0].toLowerCase();
    if (existingEmails.has(email) || seenInBatch.has(email)) {
      duplicates.push(email);
      continue;
    }
    seenInBatch.add(email);

    const leftover = token
      .replace(emailMatch[0], '')
      .replace(/[<>():"'-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const nome = leftover.length >= 2 ? leftover.slice(0, 120) : deriveNameFromEmail(email);
    valid.push({ email, nome });
  }

  return { valid, duplicates, invalid };
}

export function EscolaView({
  escola,
  planosCount,
  planos = [],
  currentUid,
  userAccounts,
  roleAssignments,
  onCreateRoleAssignment,
  onToggleRoleAssignment,
  onDeleteRoleAssignment,
  onUpdateUserRole,
  onDeleteUserAccount,
  onClearAccessHistory,
  onUpdateInfo,
  onAddClass,
  onDeleteClass,
}: EscolaViewProps) {
  const [nome, setNome] = useState(escola.info.nome);
  const [rede, setRede] = useState(escola.info.rede);
  const [uf, setUf] = useState(escola.info.uf);

  const curriculumCoverage = useMemo(() => {
    const stagesOrder: SchoolStage[] = ['Fundamental I', 'Fundamental II', 'Ensino Médio'];
    const byStage = stagesOrder.map((etapa) => {
      const items = planos.filter((p) => p.etapa === etapa);
      const released = items.filter((p) => p.liberadaParaAlunos).length;
      const blocked = items.length - released;
      return { etapa, total: items.length, released, blocked };
    });

    const disciplineMap = new Map<string, { disciplina: string; total: number; released: number; blocked: number }>();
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
      (a, b) => b.total - a.total || b.released - a.released || a.disciplina.localeCompare(b.disciplina, 'pt-BR')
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
  }, [planos]);

  const [turmaNome, setTurmaNome] = useState('');
  const [turmaEtapa, setTurmaEtapa] = useState<SchoolStage>('Fundamental I');
  const [turmaDocente, setTurmaDocente] = useState('');
  const [turmaDisciplina, setTurmaDisciplina] = useState('');

  // Designação de perfis (Gestor)
  const [assignMode, setAssignMode] = useState<AssignMode>('individual');
  const [assignEmail, setAssignEmail] = useState('');
  const [assignNome, setAssignNome] = useState('');
  const [assignRole, setAssignRole] = useState<'professor' | 'estudante' | 'gestor'>('professor');
  const [assignEtapa, setAssignEtapa] = useState<UserStage>('Fundamental II');
  const [assignTurma, setAssignTurma] = useState('');
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  // Pré-autorização em lote
  const [batchText, setBatchText] = useState('');
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [batchResult, setBatchResult] = useState<{
    added: number;
    duplicates: number;
    invalid: number;
    failed: number;
  } | null>(null);

  useEffect(() => {
    setNome(escola.info.nome);
    setRede(escola.info.rede);
    setUf(escola.info.uf);
  }, [escola.info]);

  const [historyFilter, setHistoryFilter] = useState<AccountHistoryFilter>('todos');
  const [historyRoleFilter, setHistoryRoleFilter] = useState<RoleFilter>('todos');
  const [userSearch, setUserSearch] = useState('');

  const [assignSearch, setAssignSearch] = useState('');
  const [assignRoleFilter, setAssignRoleFilter] = useState<RoleFilter>('todos');
  const [assignStatusFilter, setAssignStatusFilter] = useState<AssignmentStatusFilter>('todos');

  const [confirmAction, setConfirmAction] = useState<PendingDeleteAction | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [clearingHistory, setClearingHistory] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);
  const [savingTurma, setSavingTurma] = useState(false);

  const docentesUnicos = new Set(escola.turmas.map((t) => t.docente.trim().toLowerCase())).size;
  const mediaParticipacao = escola.turmas.length
    ? Math.round(
        escola.turmas.reduce((acc, t) => acc + (Number.parseInt(t.participacao, 10) || 0), 0) /
          escola.turmas.length
      )
    : 0;

  const existingAssignmentEmails = useMemo(
    () => new Set(roleAssignments.map((r) => r.email.trim().toLowerCase())),
    [roleAssignments]
  );

  const parsedBatch = useMemo(
    () => parseBatchEmails(batchText, existingAssignmentEmails),
    [batchText, existingAssignmentEmails]
  );

  const normalizedUserQuery = normalizeSearchText(userSearch);

  const pendingRequests = userAccounts.filter((u) => u.status === 'pendente');
  const filteredPendingRequests = pendingRequests.filter((u) => {
    if (!normalizedUserQuery) return true;
    return (
      normalizeSearchText(u.displayName).includes(normalizedUserQuery) ||
      normalizeSearchText(u.email).includes(normalizedUserQuery) ||
      normalizeSearchText(u.turmaNome || '').includes(normalizedUserQuery)
    );
  });

  const nonPendingAccounts = userAccounts.filter((u) => u.status !== 'pendente');
  const filteredHistoryAccounts = nonPendingAccounts.filter((u) => {
    if (historyFilter === 'autorizados' && u.status !== 'autorizado') return false;
    if (
      historyFilter === 'recusados_bloqueados' &&
      u.status !== 'recusado' &&
      u.status !== 'suspenso'
    ) {
      return false;
    }
    if (historyRoleFilter !== 'todos' && u.role !== historyRoleFilter) return false;
    if (normalizedUserQuery) {
      const matches =
        normalizeSearchText(u.displayName).includes(normalizedUserQuery) ||
        normalizeSearchText(u.email).includes(normalizedUserQuery) ||
        normalizeSearchText(u.turmaNome || '').includes(normalizedUserQuery);
      if (!matches) return false;
    }
    return true;
  });

  const hasUserFilters =
    userSearch.trim() !== '' || historyFilter !== 'todos' || historyRoleFilter !== 'todos';

  const normalizedAssignQuery = normalizeSearchText(assignSearch);
  const filteredRoleAssignments = roleAssignments.filter((item) => {
    if (assignRoleFilter !== 'todos' && item.role !== assignRoleFilter) return false;
    if (assignStatusFilter === 'ativos' && !item.ativo) return false;
    if (assignStatusFilter === 'inativos' && item.ativo) return false;
    if (normalizedAssignQuery) {
      const matches =
        normalizeSearchText(item.nome).includes(normalizedAssignQuery) ||
        normalizeSearchText(item.email).includes(normalizedAssignQuery) ||
        normalizeSearchText(item.turmaNome || '').includes(normalizedAssignQuery);
      if (!matches) return false;
    }
    return true;
  });

  const hasAssignFilters =
    assignSearch.trim() !== '' ||
    assignRoleFilter !== 'todos' ||
    assignStatusFilter !== 'todos';

  const clearableHistoryCount = userAccounts.filter(
    (u) => u.uid !== currentUid && (u.status === 'recusado' || u.status === 'suspenso')
  ).length;

  const runConfirmedDelete = async () => {
    if (!confirmAction || confirmLoading) return;
    setConfirmLoading(true);
    try {
      await confirmAction.onConfirm();
      setConfirmAction(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleClearHistoryClick = () => {
    setConfirmAction({
      title: 'Limpar histórico recusado/bloqueado?',
      description:
        'Esta ação remove permanentemente todos os registros de contas recusadas ou bloqueadas da lista de histórico.',
      itemLabel: `${clearableHistoryCount} ${
        clearableHistoryCount === 1 ? 'registro será apagado' : 'registros serão apagados'
      }`,
      confirmLabel: 'Apagar registros',
      onConfirm: async () => {
        setClearingHistory(true);
        try {
          await onClearAccessHistory();
        } finally {
          setClearingHistory(false);
        }
      },
    });
  };

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (assignSubmitting) return;

    if (assignMode === 'lote') {
      if (parsedBatch.valid.length === 0) return;
      setAssignSubmitting(true);
      setBatchResult(null);
      let added = 0;
      let failed = 0;
      const total = parsedBatch.valid.length;

      try {
        for (let i = 0; i < total; i++) {
          const entry = parsedBatch.valid[i];
          setBatchProgress({ current: i + 1, total });
          const ok = await onCreateRoleAssignment({
            email: entry.email,
            nome: entry.nome,
            role: assignRole,
            etapa: assignEtapa,
            turmaNome: assignTurma.trim(),
          });
          if (ok !== false) added += 1;
          else failed += 1;
        }
        setBatchResult({
          added,
          duplicates: parsedBatch.duplicates.length,
          invalid: parsedBatch.invalid.length,
          failed,
        });
        if (added > 0 && failed === 0) {
          setBatchText('');
          setAssignTurma('');
        }
      } finally {
        setBatchProgress(null);
        setAssignSubmitting(false);
      }
      return;
    }

    if (!assignEmail.trim() || !assignNome.trim()) return;
    setAssignSubmitting(true);
    try {
      const ok = await onCreateRoleAssignment({
        email: assignEmail.trim().toLowerCase(),
        nome: assignNome.trim(),
        role: assignRole,
        etapa: assignEtapa,
        turmaNome: assignTurma.trim(),
      });
      if (ok !== false) {
        setAssignEmail('');
        setAssignNome('');
        setAssignTurma('');
      }
    } finally {
      setAssignSubmitting(false);
    }
  };

  const handleSubmitInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingInfo) return;
    setSavingInfo(true);
    try {
      await onUpdateInfo({
        nome: nome.trim(),
        rede,
        uf: uf.trim(),
      });
    } finally {
      setSavingInfo(false);
    }
  };

  const handleSubmitTurma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingTurma) return;
    setSavingTurma(true);
    try {
      const uniqueTurmaId = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const ok = await onAddClass({
        id: uniqueTurmaId,
        nome: turmaNome.trim(),
        etapa: turmaEtapa,
        docente: turmaDocente.trim(),
        disciplina: turmaDisciplina.trim(),
        participacao: '75%',
      });
      if (ok !== false) {
        setTurmaNome('');
        setTurmaDocente('');
        setTurmaDisciplina('');
      }
    } finally {
      setSavingTurma(false);
    }
  };

  return (
    <section aria-labelledby="titulo-escola" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="titulo-escola"
            className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight"
          >
            Gestão Escolar
          </h1>
          <p className="mt-1 text-sm text-[var(--es-muted)]">
            Gerencie perfis de acesso e organize as turmas da instituição.
          </p>
        </div>
        <p className="text-xs font-semibold text-[var(--es-green)]">
          Acesso exclusivo da gestão
        </p>
      </div>

      {/* Painel Principal do Gestor: Designação de Professores e Alunos */}
      <div className="rounded-xl border border-[var(--es-blue)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--es-border)] pb-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--es-green)]" aria-hidden="true" />
              <span>Designar Quem é Professor e Quem é Estudante</span>
            </h2>
            <p className="text-xs sm:text-sm text-[var(--es-muted)]">
              Estudantes não conseguem acessar a Área do Professor nem visualizar atividades não
              liberadas. Pré-autorize o e-mail abaixo ou aprove quem já entrou com Google.
            </p>
          </div>
          {pendingRequests.length > 0 && (
            <span className="text-xs font-bold text-[var(--es-amber-text)]">
              {pendingRequests.length}{' '}
              {pendingRequests.length === 1
                ? 'pedido aguardando análise'
                : 'pedidos aguardando análise'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.95fr_1.15fr] items-start">
          {/* Formulário de pré-designação por e-mail (Individual ou em Lote) */}
          <form
            onSubmit={handleSubmitAssignment}
            className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-4 sm:p-5 space-y-4"
          >
            <div className="space-y-2.5">
              <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5">
                {assignMode === 'lote' ? (
                  <Users className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Pré-autorizar contas Google por e-mail</span>
              </h3>

              <div
                role="group"
                aria-label="Modo de pré-autorização"
                className="inline-flex rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] p-1 gap-1"
              >
                <button
                  type="button"
                  aria-pressed={assignMode === 'individual'}
                  onClick={() => {
                    setAssignMode('individual');
                    setBatchResult(null);
                  }}
                  className={`rounded-md px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                    assignMode === 'individual'
                      ? 'bg-[var(--es-btn-blue)] text-white'
                      : 'text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
                  }`}
                >
                  Individual
                </button>
                <button
                  type="button"
                  aria-pressed={assignMode === 'lote'}
                  onClick={() => {
                    setAssignMode('lote');
                    setBatchResult(null);
                  }}
                  className={`rounded-md px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                    assignMode === 'lote'
                      ? 'bg-[var(--es-btn-blue)] text-white'
                      : 'text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
                  }`}
                >
                  Em lote (vários e-mails)
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {assignMode === 'individual' ? (
                <>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="assign-nome" className="text-xs font-bold text-[var(--es-text)]">
                      Nome completo *
                    </label>
                    <input
                      id="assign-nome"
                      type="text"
                      required
                      maxLength={120}
                      value={assignNome}
                      onChange={(e) => setAssignNome(e.target.value)}
                      placeholder="Ex.: Profa. Carla Souza ou João Silva"
                      className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="assign-email" className="text-xs font-bold text-[var(--es-text)]">
                      E-mail da conta Google *
                    </label>
                    <input
                      id="assign-email"
                      type="email"
                      required
                      maxLength={150}
                      value={assignEmail}
                      onChange={(e) => setAssignEmail(e.target.value)}
                      placeholder="nome@escola.edu.br"
                      className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
                    />
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="assign-batch" className="text-xs font-bold text-[var(--es-text)]">
                    Lista de e-mails *
                  </label>
                  <textarea
                    id="assign-batch"
                    rows={5}
                    required
                    value={batchText}
                    onChange={(e) => {
                      setBatchText(e.target.value);
                      if (batchResult) setBatchResult(null);
                    }}
                    placeholder={
                      'Cole um por linha ou separados por vírgula/ponto e vírgula:\nana.silva@escola.edu.br\nJoão Pedro <joao@escola.edu.br>\ncarla@escola.edu.br'
                    }
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                  />
                  <p className="text-[11px] text-[var(--es-muted)]">
                    Aceita e-mails simples ou no formato <strong>Nome &lt;email@dominio&gt;</strong>.
                    E-mails já cadastrados serão ignorados automaticamente.
                  </p>

                  {batchText.trim() && (
                    <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs space-y-1">
                      <p className="font-bold text-[var(--es-blue-dark)] tabular-nums">
                        Prévia: {parsedBatch.valid.length}{' '}
                        {parsedBatch.valid.length === 1 ? 'novo válido' : 'novos válidos'}
                        {parsedBatch.duplicates.length > 0 && (
                          <span className="font-semibold text-[var(--es-muted)]">
                            {' '}
                            · {parsedBatch.duplicates.length}{' '}
                            {parsedBatch.duplicates.length === 1 ? 'duplicado' : 'duplicados'}
                          </span>
                        )}
                        {parsedBatch.invalid.length > 0 && (
                          <span className="font-semibold text-[var(--es-danger-text)]">
                            {' '}
                            · {parsedBatch.invalid.length}{' '}
                            {parsedBatch.invalid.length === 1 ? 'inválido' : 'inválidos'}
                          </span>
                        )}
                      </p>
                      {parsedBatch.invalid.length > 0 && (
                        <p className="text-[11px] text-[var(--es-danger-text)] break-words">
                          Verifique: {parsedBatch.invalid.slice(0, 3).join(', ')}
                          {parsedBatch.invalid.length > 3 ? '...' : ''}
                        </p>
                      )}
                    </div>
                  )}

                  {batchResult && (
                    <div
                      role="status"
                      className="rounded-lg border border-[var(--es-green)] bg-[var(--es-green-soft)] px-3 py-2 text-xs font-semibold text-[var(--es-green)]"
                    >
                      {batchResult.added}{' '}
                      {batchResult.added === 1
                        ? 'pré-autorização criada'
                        : 'pré-autorizações criadas'}
                      {batchResult.duplicates > 0
                        ? ` · ${batchResult.duplicates} já existiam`
                        : ''}
                      {batchResult.invalid > 0
                        ? ` · ${batchResult.invalid} inválidos ignorados`
                        : ''}
                      {batchResult.failed > 0 ? ` · ${batchResult.failed} falharam` : ''}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label htmlFor="assign-role" className="text-xs font-bold text-[var(--es-text)]">
                    Papel designado *
                  </label>
                  <select
                    id="assign-role"
                    value={assignRole}
                    onChange={(e) =>
                      setAssignRole(e.target.value as 'professor' | 'estudante' | 'gestor')
                    }
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
                  >
                    <option value="professor">Professor (Docente)</option>
                    <option value="estudante">Estudante (Aluno)</option>
                    <option value="gestor">Gestor Escolar</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="assign-etapa" className="text-xs font-bold text-[var(--es-text)]">
                    Etapa escolar
                  </label>
                  <select
                    id="assign-etapa"
                    value={assignEtapa}
                    onChange={(e) => setAssignEtapa(e.target.value as UserStage)}
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
                  >
                    <option value="Fundamental I">Fundamental I</option>
                    <option value="Fundamental II">Fundamental II</option>
                    <option value="Ensino Médio">Ensino Médio</option>
                    <option value="Geral">Geral / Todas</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="assign-turma" className="text-xs font-bold text-[var(--es-text)]">
                  Turma vinculada (opcional)
                </label>
                <input
                  id="assign-turma"
                  type="text"
                  maxLength={80}
                  value={assignTurma}
                  onChange={(e) => setAssignTurma(e.target.value)}
                  placeholder="Ex.: 7º Ano B"
                  className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={
                assignSubmitting || (assignMode === 'lote' && parsedBatch.valid.length === 0)
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {assignSubmitting
                  ? batchProgress
                    ? `Cadastrando ${batchProgress.current} de ${batchProgress.total}...`
                    : 'Salvando...'
                  : assignMode === 'lote'
                    ? parsedBatch.valid.length > 0
                      ? `Pré-autorizar ${parsedBatch.valid.length} ${
                          parsedBatch.valid.length === 1 ? 'conta' : 'contas'
                        }`
                      : 'Pré-autorizar em lote'
                    : 'Designar acesso'}
              </span>
            </button>
          </form>

          {/* Listas de Pedidos Pendentes, Histórico de Acessos e Pré-autorizações */}
          <div className="space-y-6">
            {/* Busca na lista de usuários */}
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[200px] flex flex-col gap-1">
                <label htmlFor="escola-busca-usuarios" className="text-xs font-bold text-[var(--es-text)]">
                  Buscar usuários (pendentes e histórico)
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--es-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    id="escola-busca-usuarios"
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Nome, e-mail ou turma..."
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] pl-8 pr-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                  />
                </div>
              </div>
              {hasUserFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setUserSearch('');
                    setHistoryFilter('todos');
                    setHistoryRoleFilter('todos');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                >
                  <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Limpar filtros</span>
                </button>
              )}
            </div>

            {/* 1. Pedidos de acesso pendentes */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)]">
                  Pedidos de acesso pendentes ({filteredPendingRequests.length}
                  {userSearch.trim() ? ` de ${pendingRequests.length}` : ''})
                </h3>
                <span className="text-[11px] text-[var(--es-muted)]">
                  Aprove, recuse ou apague o pedido
                </span>
              </div>

              {pendingRequests.length === 0 ? (
                <p className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3 text-xs text-[var(--es-muted)]">
                  Nenhum pedido pendente no momento.
                </p>
              ) : filteredPendingRequests.length === 0 ? (
                <p className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3 text-xs text-[var(--es-muted)]">
                  Nenhum pedido pendente corresponde à busca.
                </p>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {filteredPendingRequests.map((acc) => (
                    <div
                      key={acc.uid}
                      className="rounded-lg border border-[var(--es-amber)] bg-[var(--es-amber-soft)] p-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[var(--es-text)] truncate">
                            {acc.displayName}
                          </p>
                          <p className="text-[11px] text-[var(--es-muted)] truncate">{acc.email}</p>
                        </div>
                        <span className="text-[11px] font-bold text-[var(--es-amber-text)]">
                          Aguardando decisão
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateUserRole(acc.uid, {
                              role: 'professor',
                              status: 'autorizado',
                              turmaNome: acc.turmaNome,
                              etapa: acc.etapa,
                            })
                          }
                          className="rounded-md border border-[var(--es-green)] bg-[var(--es-btn-green)] px-2.5 py-1 text-[11px] font-bold text-white hover:brightness-110 cursor-pointer"
                        >
                          Aprovar Professor
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateUserRole(acc.uid, {
                              role: 'estudante',
                              status: 'autorizado',
                              turmaNome: acc.turmaNome,
                              etapa: acc.etapa,
                            })
                          }
                          className="rounded-md bg-[var(--es-btn-blue)] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer"
                        >
                          Aprovar Estudante
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateUserRole(acc.uid, {
                              role: 'gestor',
                              status: 'autorizado',
                              turmaNome: acc.turmaNome,
                              etapa: acc.etapa,
                            })
                          }
                          className="rounded-md border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                        >
                          Aprovar Gestor
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateUserRole(acc.uid, {
                              role: 'pendente',
                              status: 'recusado',
                              turmaNome: acc.turmaNome,
                              etapa: acc.etapa,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white cursor-pointer"
                        >
                          <UserX className="h-3 w-3" aria-hidden="true" />
                          <span>Recusar pedido</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              title: 'Apagar pedido de acesso?',
                              description:
                                'O pedido pendente desta conta será removido da lista do gestor.',
                              itemLabel: `${acc.displayName} (${acc.email})`,
                              confirmLabel: 'Apagar pedido',
                              onConfirm: async () => {
                                await onDeleteUserAccount(acc.uid);
                              },
                            })
                          }
                          aria-label={`Apagar pedido de ${acc.email}`}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--es-danger-text)] hover:bg-[var(--es-danger-bg)] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Apagar pedido</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Histórico de acessos e contas registradas */}
            <div className="space-y-2.5 pt-2 border-t border-[var(--es-border)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)]">
                  Histórico de acessos ({nonPendingAccounts.length})
                </h3>
                {clearableHistoryCount > 0 && (
                  <button
                    type="button"
                    disabled={clearingHistory}
                    onClick={handleClearHistoryClick}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white disabled:opacity-60 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {clearingHistory
                        ? 'Apagando...'
                        : `Apagar recusados/bloqueados (${clearableHistoryCount})`}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filtrar histórico de acessos"
                  className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-1"
                >
                  <button
                    type="button"
                    aria-pressed={historyFilter === 'todos'}
                    onClick={() => setHistoryFilter('todos')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      historyFilter === 'todos'
                        ? 'bg-[var(--es-btn-blue)] text-white'
                        : 'text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
                    }`}
                  >
                    Todos ({nonPendingAccounts.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={historyFilter === 'autorizados'}
                    onClick={() => setHistoryFilter('autorizados')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      historyFilter === 'autorizados'
                        ? 'bg-[var(--es-btn-blue)] text-white'
                        : 'text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
                    }`}
                  >
                    Autorizados
                  </button>
                  <button
                    type="button"
                    aria-pressed={historyFilter === 'recusados_bloqueados'}
                    onClick={() => setHistoryFilter('recusados_bloqueados')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      historyFilter === 'recusados_bloqueados'
                        ? 'bg-[var(--es-btn-blue)] text-white'
                        : 'text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
                    }`}
                  >
                    Recusados / Bloqueados
                  </button>
                </div>

                <label htmlFor="escola-filtro-papel-hist" className="sr-only">
                  Filtrar histórico por papel
                </label>
                <select
                  id="escola-filtro-papel-hist"
                  value={historyRoleFilter}
                  onChange={(e) => setHistoryRoleFilter(e.target.value as RoleFilter)}
                  className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--es-text)]"
                >
                  <option value="todos">Todos os papéis</option>
                  <option value="gestor">Gestor Escolar</option>
                  <option value="professor">Professor</option>
                  <option value="estudante">Estudante</option>
                </select>
              </div>

              {filteredHistoryAccounts.length === 0 ? (
                <p className="text-xs text-[var(--es-muted)]">
                  Nenhum registro encontrado neste filtro do histórico.
                </p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {filteredHistoryAccounts.map((acc) => {
                    const isSelf = acc.uid === currentUid;
                    const isRejectedOrBlocked =
                      acc.status === 'recusado' || acc.status === 'suspenso';

                    return (
                      <div
                        key={acc.uid}
                        className={`rounded-lg border p-3 flex flex-wrap items-center justify-between gap-3 ${
                          isRejectedOrBlocked
                            ? 'border-[var(--es-danger-border)] bg-[var(--es-danger-bg)]'
                            : 'border-[var(--es-border)] bg-[var(--es-bg)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[var(--es-text)] truncate">
                            {acc.displayName} {isSelf ? '(Você)' : ''}
                          </p>
                          <p className="text-[11px] text-[var(--es-muted)] truncate">{acc.email}</p>
                          <p className="mt-0.5 text-[11px] font-bold text-[var(--es-blue-dark)]">
                            {ROLE_BADGE_LABEL[acc.role]} ·{' '}
                            {acc.status === 'autorizado'
                              ? 'Autorizado'
                              : acc.status === 'recusado'
                              ? 'Pedido recusado'
                              : 'Bloqueado / Suspenso'}
                            {acc.turmaNome ? ` · ${acc.turmaNome}` : ''}
                          </p>
                        </div>

                        {!isSelf && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateUserRole(acc.uid, {
                                  role: 'gestor',
                                  status: 'autorizado',
                                  turmaNome: acc.turmaNome,
                                  etapa: acc.etapa,
                                })
                              }
                              className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                acc.role === 'gestor' && acc.status === 'autorizado'
                                  ? 'bg-[var(--es-blue-dark)] text-white'
                                  : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                              }`}
                            >
                              Gestor
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateUserRole(acc.uid, {
                                  role: 'professor',
                                  status: 'autorizado',
                                  turmaNome: acc.turmaNome,
                                  etapa: acc.etapa,
                                })
                              }
                              className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                acc.role === 'professor' && acc.status === 'autorizado'
                                  ? 'bg-[var(--es-btn-green)] text-white'
                                  : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-green-soft)]'
                              }`}
                            >
                              Professor
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateUserRole(acc.uid, {
                                  role: 'estudante',
                                  status: 'autorizado',
                                  turmaNome: acc.turmaNome,
                                  etapa: acc.etapa,
                                })
                              }
                              className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                acc.role === 'estudante' && acc.status === 'autorizado'
                                  ? 'bg-[var(--es-btn-blue)] text-white'
                                  : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                              }`}
                            >
                              Estudante
                            </button>
                            {acc.status !== 'recusado' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateUserRole(acc.uid, {
                                    role: 'pendente',
                                    status: 'recusado',
                                    turmaNome: acc.turmaNome,
                                    etapa: acc.etapa,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[var(--es-danger-border)] bg-[var(--es-surface)] px-2 py-1 text-[11px] font-bold text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white cursor-pointer"
                              >
                                <UserX className="h-3 w-3" aria-hidden="true" />
                                <span>Recusar</span>
                              </button>
                            )}
                            {acc.status === 'autorizado' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateUserRole(acc.uid, {
                                    role: acc.role,
                                    status: 'suspenso',
                                    turmaNome: acc.turmaNome,
                                    etapa: acc.etapa,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] px-2 py-1 text-[11px] font-bold text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white cursor-pointer"
                              >
                                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                                <span>Bloquear</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  title: 'Apagar registro do histórico?',
                                  description:
                                    'Esta conta será removida da lista de acessos registrados. Ela poderá solicitar acesso novamente se tentar entrar.',
                                  itemLabel: `${acc.displayName} (${acc.email})`,
                                  confirmLabel: 'Apagar registro',
                                  onConfirm: async () => {
                                    await onDeleteUserAccount(acc.uid);
                                  },
                                })
                              }
                              aria-label={`Apagar registro de ${acc.email} do histórico`}
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--es-border)] bg-[var(--es-surface)] px-2 py-1 text-[11px] font-bold text-[var(--es-danger-text)] hover:bg-[var(--es-danger-bg)] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Apagar</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pré-autorizações por e-mail */}
            <div className="space-y-2.5 pt-2 border-t border-[var(--es-border)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)]">
                  E-mails pré-designados ({filteredRoleAssignments.length}
                  {hasAssignFilters ? ` de ${roleAssignments.length}` : ''})
                </h3>
                {hasAssignFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setAssignSearch('');
                      setAssignRoleFilter('todos');
                      setAssignStatusFilter('todos');
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--es-border)] bg-[var(--es-surface)] px-2 py-1 text-[11px] font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                  >
                    <FilterX className="h-3 w-3" aria-hidden="true" />
                    <span>Limpar</span>
                  </button>
                )}
              </div>

              {roleAssignments.length > 0 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
                  <div className="relative">
                    <label htmlFor="escola-busca-assign" className="sr-only">
                      Buscar pré-autorizações por nome, e-mail ou turma
                    </label>
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--es-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      id="escola-busca-assign"
                      type="search"
                      value={assignSearch}
                      onChange={(e) => setAssignSearch(e.target.value)}
                      placeholder="Buscar nome, e-mail ou turma..."
                      className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] pl-8 pr-3 py-1.5 text-xs text-[var(--es-text)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="escola-filtro-papel-assign" className="sr-only">
                      Filtrar pré-autorizações por papel
                    </label>
                    <select
                      id="escola-filtro-papel-assign"
                      value={assignRoleFilter}
                      onChange={(e) => setAssignRoleFilter(e.target.value as RoleFilter)}
                      className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--es-text)]"
                    >
                      <option value="todos">Todos os papéis</option>
                      <option value="gestor">Gestor</option>
                      <option value="professor">Professor</option>
                      <option value="estudante">Estudante</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="escola-filtro-status-assign" className="sr-only">
                      Filtrar pré-autorizações por status
                    </label>
                    <select
                      id="escola-filtro-status-assign"
                      value={assignStatusFilter}
                      onChange={(e) =>
                        setAssignStatusFilter(e.target.value as AssignmentStatusFilter)
                      }
                      className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--es-text)]"
                    >
                      <option value="todos">Todos os status</option>
                      <option value="ativos">Ativos</option>
                      <option value="inativos">Inativos</option>
                    </select>
                  </div>
                </div>
              )}

              {roleAssignments.length === 0 ? (
                <p className="text-xs text-[var(--es-muted)]">
                  Nenhum e-mail pré-autorizado ainda. Adicione professores e estudantes ao lado.
                </p>
              ) : filteredRoleAssignments.length === 0 ? (
                <p className="text-xs text-[var(--es-muted)]">
                  Nenhuma pré-autorização encontrada com os filtros atuais.
                </p>
              ) : (
                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                  {filteredRoleAssignments.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--es-text)] truncate">
                          {item.nome} ·{' '}
                          <span className="text-[var(--es-blue-dark)]">
                            {ROLE_BADGE_LABEL[item.role]}
                          </span>
                        </p>
                        <p className="text-[11px] text-[var(--es-muted)] truncate">
                          {item.email} · {item.etapa}
                          {item.turmaNome ? ` (${item.turmaNome})` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleRoleAssignment(item.id, !item.ativo)}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                            item.ativo
                              ? 'border border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                              : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-muted)]'
                          }`}
                        >
                          {item.ativo ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              <span>Ativo</span>
                            </>
                          ) : (
                            <>
                              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                              <span>Inativo</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remover pré-autorização de ${item.email}`}
                          onClick={() =>
                            setConfirmAction({
                              title: 'Remover pré-autorização?',
                              description:
                                'Este e-mail deixará de receber o papel automaticamente ao entrar com Google.',
                              itemLabel: `${item.nome} (${item.email}) — ${ROLE_BADGE_LABEL[item.role]}`,
                              confirmLabel: 'Remover pré-autorização',
                              onConfirm: async () => {
                                await onDeleteRoleAssignment(item.id);
                              },
                            })
                          }
                          className="rounded-md border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] p-1.5 text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2.5 text-xs text-[var(--es-muted)]">
        <strong className="text-[var(--es-text)]">Privacidade (LGPD e ECA):</strong> Este painel
        armazena apenas designações de acesso e indicadores agregados por turma, sem notas
        individuais ou dados sensíveis de menores.
      </p>

      {/* KPIs Agregados */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--es-blue)]">
            {escola.turmas.length}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Turmas organizadas</p>
          <p className="text-xs text-[var(--es-muted)]">Fundamental e Médio</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--es-green)]">
            {docentesUnicos}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Docentes participantes</p>
          <p className="text-xs text-[var(--es-muted)]">Com turmas ativas</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--es-blue-dark)]">
            {planosCount}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Planos de aula na escola</p>
          <p className="text-xs text-[var(--es-muted)]">Transversais em Libras</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Sem exposição individual</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--es-blue)]">
            {mediaParticipacao}%
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">
            Engajamento médio por turma
          </p>
          <p className="text-xs text-[var(--es-muted)]">Métrica anônima agregada</p>
        </div>
      </div>

      {/* Cobertura Curricular por Disciplina e Etapa */}
      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--es-border)] pb-3.5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-2">
              <BookOpen className="h-4.5 w-4.5 text-[var(--es-blue)]" aria-hidden="true" />
              <span>Cobertura de planos por disciplina e etapa</span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--es-muted)]">
              Acompanhe onde já existem atividades em Libras liberadas para estudantes e onde ainda
              há lacunas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[var(--es-green)]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--es-green)]" aria-hidden="true" />
              <span>Liberados ({curriculumCoverage.totalReleased})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--es-muted)]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--es-border)]" aria-hidden="true" />
              <span>Bloqueados ({curriculumCoverage.totalBlocked})</span>
            </span>
          </div>
        </div>

        {planos.length === 0 ? (
          <p className="text-sm text-[var(--es-muted)] py-2">
            Nenhum plano de aula cadastrado ainda. Assim que os docentes criarem planos, a
            distribuição por disciplina e etapa aparecerá aqui.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--es-muted)]">
                Por disciplina
              </h3>
              <div className="space-y-2.5">
                {curriculumCoverage.byDiscipline.map((row) => {
                  const releasedWidth = (row.released / curriculumCoverage.maxDisciplineTotal) * 100;
                  const blockedWidth = (row.blocked / curriculumCoverage.maxDisciplineTotal) * 100;
                  return (
                    <div key={row.disciplina} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--es-text)] truncate">
                          {row.disciplina}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--es-muted)] shrink-0">
                          {row.released} lib. · {row.blocked} bloq.
                        </span>
                      </div>
                      <div
                        className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--es-bg)]"
                        role="img"
                        aria-label={`${row.disciplina}: ${row.released} planos liberados e ${row.blocked} bloqueados`}
                      >
                        {releasedWidth > 0 && (
                          <div
                            className="h-full bg-[var(--es-green)]"
                            style={{ width: `${releasedWidth}%` }}
                          />
                        )}
                        {blockedWidth > 0 && (
                          <div
                            className="h-full bg-[var(--es-border)]"
                            style={{ width: `${blockedWidth}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--es-muted)]">
                Por etapa escolar
              </h3>
              <div className="space-y-2.5">
                {curriculumCoverage.byStage.map((row) => {
                  const releasedWidth = (row.released / curriculumCoverage.maxStageTotal) * 100;
                  const blockedWidth = (row.blocked / curriculumCoverage.maxStageTotal) * 100;
                  return (
                    <div key={row.etapa} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--es-text)]">{row.etapa}</span>
                        <span className="font-mono tabular-nums text-[var(--es-muted)] shrink-0">
                          {row.total === 0
                            ? 'Sem planos'
                            : `${row.released} lib. · ${row.blocked} bloq.`}
                        </span>
                      </div>
                      <div
                        className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--es-bg)]"
                        role="img"
                        aria-label={`${row.etapa}: ${row.released} planos liberados e ${row.blocked} bloqueados`}
                      >
                        {releasedWidth > 0 && (
                          <div
                            className="h-full bg-[var(--es-green)]"
                            style={{ width: `${releasedWidth}%` }}
                          />
                        )}
                        {blockedWidth > 0 && (
                          <div
                            className="h-full bg-[var(--es-border)]"
                            style={{ width: `${blockedWidth}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Formulários */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSubmitInfo}
          className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">Dados da Instituição</h2>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="esc-nome" className="text-xs font-bold text-[var(--es-text)]">
              Nome da escola
            </label>
            <input
              id="esc-nome"
              type="text"
              required
              maxLength={140}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="esc-rede" className="text-xs font-bold text-[var(--es-text)]">
                Rede de ensino
              </label>
              <select
                id="esc-rede"
                value={rede}
                onChange={(e) => setRede(e.target.value)}
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              >
                <option value="Pública Estadual">Pública Estadual</option>
                <option value="Pública Municipal">Pública Municipal</option>
                <option value="Pública Federal">Pública Federal</option>
                <option value="Privada">Privada</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="esc-uf" className="text-xs font-bold text-[var(--es-text)]">
                Cidade / UF
              </label>
              <input
                id="esc-uf"
                type="text"
                required
                maxLength={60}
                value={uf}
                onChange={(e) => setUf(e.target.value)}
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingInfo}
            className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {savingInfo ? 'Salvando...' : 'Atualizar Escola'}
          </button>
        </form>

        <form
          onSubmit={handleSubmitTurma}
          className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
            Cadastrar Turma e Docente Responsável
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="turma-nome" className="text-xs font-bold text-[var(--es-text)]">
                Turma
              </label>
              <input
                id="turma-nome"
                type="text"
                required
                maxLength={80}
                value={turmaNome}
                onChange={(e) => setTurmaNome(e.target.value)}
                placeholder="Ex.: 8º Ano B"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="turma-etapa" className="text-xs font-bold text-[var(--es-text)]">
                Etapa
              </label>
              <select
                id="turma-etapa"
                value={turmaEtapa}
                onChange={(e) => setTurmaEtapa(e.target.value as SchoolStage)}
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              >
                <option value="Fundamental I">Fundamental I</option>
                <option value="Fundamental II">Fundamental II</option>
                <option value="Ensino Médio">Ensino Médio</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="turma-docente" className="text-xs font-bold text-[var(--es-text)]">
                Docente / Colaborador(a)
              </label>
              <input
                id="turma-docente"
                type="text"
                required
                maxLength={120}
                value={turmaDocente}
                onChange={(e) => setTurmaDocente(e.target.value)}
                placeholder="Ex.: Prof. Carlos Eduardo"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="turma-disciplina" className="text-xs font-bold text-[var(--es-text)]">
                Disciplina integrada
              </label>
              <input
                id="turma-disciplina"
                type="text"
                required
                maxLength={80}
                value={turmaDisciplina}
                onChange={(e) => setTurmaDisciplina(e.target.value)}
                placeholder="Ex.: História"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingTurma}
            className="rounded-lg bg-[var(--es-btn-green)] px-4 py-2 text-xs font-bold text-white hover:brightness-95 disabled:opacity-60 transition-all cursor-pointer"
          >
            {savingTurma ? 'Adicionando...' : 'Adicionar Turma'}
          </button>
        </form>
      </div>

      {/* Tabela de Turmas */}
      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
          Turmas, docentes e participação agregada
        </h2>
        <div className="overflow-x-auto rounded-lg border border-[var(--es-border)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]">
                <th className="px-4 py-3 font-bold">Turma</th>
                <th className="px-4 py-3 font-bold">Etapa</th>
                <th className="px-4 py-3 font-bold">Docente</th>
                <th className="px-4 py-3 font-bold">Disciplina</th>
                <th className="px-4 py-3 font-bold">Participação agregada</th>
                <th className="px-4 py-3 font-bold">Ação</th>
              </tr>
            </thead>
            <tbody>
              {escola.turmas.map((turma) => (
                <tr key={turma.id} className="border-t border-[var(--es-border)]">
                  <td className="px-4 py-3 font-bold text-[var(--es-text)]">{turma.nome}</td>
                  <td className="px-4 py-3 text-[var(--es-muted)]">{turma.etapa}</td>
                  <td className="px-4 py-3 text-[var(--es-text)]">{turma.docente}</td>
                  <td className="px-4 py-3 text-[var(--es-muted)]">{turma.disciplina}</td>
                  <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[var(--es-green)]">
                    {turma.participacao}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          title: 'Remover turma?',
                          description:
                            'A turma será removida da tabela escolar e dos indicadores agregados.',
                          itemLabel: `${turma.nome} · ${turma.etapa} (${turma.docente})`,
                          confirmLabel: 'Remover turma',
                          onConfirm: async () => {
                            await onDeleteClass(turma.id);
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] px-2.5 py-1 text-xs font-bold text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remover</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.title || ''}
        description={confirmAction?.description || ''}
        itemLabel={confirmAction?.itemLabel}
        confirmLabel={confirmAction?.confirmLabel}
        loading={confirmLoading}
        onConfirm={runConfirmedDelete}
        onCancel={() => {
          if (!confirmLoading) setConfirmAction(null);
        }}
      />
    </section>
  );
}
