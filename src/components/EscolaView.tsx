import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck, Trash2, UserCheck, UserPlus, UserX } from 'lucide-react';
import type {
  AccountRole,
  AccountStatus,
  RoleAssignment,
  SchoolClass,
  SchoolInfo,
  SchoolStage,
  SchoolState,
  UserAccount,
  UserStage,
} from '../types/entresinais';

interface EscolaViewProps {
  escola: SchoolState;
  planosCount: number;
  currentUid: string;
  userAccounts: UserAccount[];
  roleAssignments: RoleAssignment[];
  onCreateRoleAssignment: (input: {
    email: string;
    nome: string;
    role: 'gestor' | 'professor' | 'estudante';
    etapa: UserStage;
    turmaNome: string;
  }) => Promise<void>;
  onToggleRoleAssignment: (id: string, ativo: boolean) => Promise<void>;
  onDeleteRoleAssignment: (id: string) => Promise<void>;
  onUpdateUserRole: (
    uid: string,
    updates: {
      role: AccountRole;
      status: AccountStatus;
      turmaNome: string;
      etapa: UserStage;
    }
  ) => Promise<void>;
  onUpdateInfo: (info: SchoolInfo) => Promise<void> | void;
  onAddClass: (turma: SchoolClass) => Promise<void> | void;
  onDeleteClass: (id: string) => Promise<void> | void;
}

const ROLE_BADGE_LABEL: Record<AccountRole, string> = {
  gestor: 'Gestor Escolar',
  professor: 'Professor',
  estudante: 'Estudante',
  pendente: 'Aguardando designação',
};

export function EscolaView({
  escola,
  planosCount,
  currentUid,
  userAccounts,
  roleAssignments,
  onCreateRoleAssignment,
  onToggleRoleAssignment,
  onDeleteRoleAssignment,
  onUpdateUserRole,
  onUpdateInfo,
  onAddClass,
  onDeleteClass,
}: EscolaViewProps) {
  const [nome, setNome] = useState(escola.info.nome);
  const [rede, setRede] = useState(escola.info.rede);
  const [uf, setUf] = useState(escola.info.uf);

  const [turmaNome, setTurmaNome] = useState('');
  const [turmaEtapa, setTurmaEtapa] = useState<SchoolStage>('Fundamental I');
  const [turmaDocente, setTurmaDocente] = useState('');
  const [turmaDisciplina, setTurmaDisciplina] = useState('');

  // Designação de perfis (Gestor)
  const [assignEmail, setAssignEmail] = useState('');
  const [assignNome, setAssignNome] = useState('');
  const [assignRole, setAssignRole] = useState<'professor' | 'estudante' | 'gestor'>('professor');
  const [assignEtapa, setAssignEtapa] = useState<UserStage>('Fundamental II');
  const [assignTurma, setAssignTurma] = useState('');
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  useEffect(() => {
    setNome(escola.info.nome);
    setRede(escola.info.rede);
    setUf(escola.info.uf);
  }, [escola.info]);

  const docentesUnicos = new Set(escola.turmas.map((t) => t.docente.trim().toLowerCase())).size;
  const mediaParticipacao = escola.turmas.length
    ? Math.round(
        escola.turmas.reduce((acc, t) => acc + parseInt(t.participacao, 10), 0) /
          escola.turmas.length
      )
    : 0;

  const pendingAccounts = userAccounts.filter((u) => u.status === 'pendente' || u.role === 'pendente');

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignEmail.trim() || !assignNome.trim()) return;
    setAssignSubmitting(true);
    try {
      await onCreateRoleAssignment({
        email: assignEmail.trim().toLowerCase(),
        nome: assignNome.trim(),
        role: assignRole,
        etapa: assignEtapa,
        turmaNome: assignTurma.trim(),
      });
      setAssignEmail('');
      setAssignNome('');
      setAssignTurma('');
    } finally {
      setAssignSubmitting(false);
    }
  };

  const handleSubmitInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateInfo({
      nome: nome.trim(),
      rede,
      uf: uf.trim(),
    });
  };

  const handleSubmitTurma = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAddClass({
      id: `t-${Date.now()}`,
      nome: turmaNome.trim(),
      etapa: turmaEtapa,
      docente: turmaDocente.trim(),
      disciplina: turmaDisciplina.trim(),
      participacao: '75%',
    });
    setTurmaNome('');
    setTurmaDocente('');
    setTurmaDisciplina('');
  };

  return (
    <section aria-labelledby="titulo-escola" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[var(--es-green)]">
            Acesso Exclusivo do Gestor Escolar
          </p>
          <h1
            id="titulo-escola"
            className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight"
          >
            Designação de Perfis e Gestão Escolar
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[var(--es-muted)] max-w-2xl">
            Defina quem tem acesso como Professor ou Estudante antes do ingresso nas atividades e
            organize as turmas da instituição.
          </p>
        </div>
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
          {pendingAccounts.length > 0 && (
            <span className="rounded-lg bg-[var(--es-amber-soft)] border border-[var(--es-amber)] px-3 py-1.5 text-xs font-bold text-[var(--es-amber-text)]">
              {pendingAccounts.length}{' '}
              {pendingAccounts.length === 1 ? 'conta aguardando aprovação' : 'contas aguardando aprovação'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.95fr_1.15fr] items-start">
          {/* Formulário de pré-designação por e-mail */}
          <form
            onSubmit={handleSubmitAssignment}
            className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-4 sm:p-5 space-y-4"
          >
            <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Pré-autorizar conta Google por e-mail</span>
            </h3>

            <div className="space-y-3">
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
              disabled={assignSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>{assignSubmitting ? 'Salvando...' : 'Designar acesso'}</span>
            </button>
          </form>

          {/* Listas de Contas Registradas e Pré-autorizações */}
          <div className="space-y-5">
            {/* Contas que já entraram com Google */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)]">
                Contas autenticadas ({userAccounts.length})
              </h3>
              {userAccounts.length === 0 ? (
                <p className="text-xs text-[var(--es-muted)]">
                  Nenhuma conta autenticada encontrada além da sessão atual.
                </p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {userAccounts.map((acc) => {
                    const isSelf = acc.uid === currentUid;
                    const isPending = acc.status === 'pendente' || acc.role === 'pendente';

                    return (
                      <div
                        key={acc.uid}
                        className={`rounded-lg border p-3 flex flex-wrap items-center justify-between gap-3 ${
                          isPending
                            ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)]'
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
                              : acc.status === 'suspenso'
                              ? 'Suspenso'
                              : 'Pendente'}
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
                              <UserX className="h-3 w-3" aria-hidden="true" />
                              <span>Bloquear</span>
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
              <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)]">
                E-mails pré-designados ({roleAssignments.length})
              </h3>
              {roleAssignments.length === 0 ? (
                <p className="text-xs text-[var(--es-muted)]">
                  Nenhum e-mail pré-autorizado ainda. Adicione professores e estudantes ao lado.
                </p>
              ) : (
                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                  {roleAssignments.map((item) => (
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
                          onClick={() => onDeleteRoleAssignment(item.id)}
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

      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-amber-soft)] p-4 text-sm text-[var(--es-text)]">
        <strong>Privacidade (LGPD e ECA):</strong> Este painel armazena apenas designações de acesso
        e indicadores agregados por turma, sem coletar notas individuais nem dados sensíveis de
        menores.
      </div>

      {/* KPIs Agregados */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--es-blue)]">
            {escola.turmas.length}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Turmas organizadas</p>
          <p className="text-xs text-[var(--es-muted)]">Fundamental e Médio</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--es-green)]">
            {docentesUnicos}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Docentes participantes</p>
          <p className="text-xs text-[var(--es-muted)]">Com turmas ativas</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--es-blue-dark)]">
            {planosCount}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Planos de aula na escola</p>
          <p className="text-xs text-[var(--es-muted)]">Transversais em Libras</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Sem exposição individual</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--es-blue)]">
            {mediaParticipacao}%
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">
            Engajamento médio por turma
          </p>
          <p className="text-xs text-[var(--es-muted)]">Métrica anônima agregada</p>
        </div>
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
            className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer"
          >
            Atualizar Escola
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
            className="rounded-lg bg-[var(--es-btn-green)] px-4 py-2 text-xs font-bold text-white hover:brightness-95 transition-all cursor-pointer"
          >
            Adicionar Turma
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
                      onClick={() => onDeleteClass(turma.id)}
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
    </section>
  );
}
