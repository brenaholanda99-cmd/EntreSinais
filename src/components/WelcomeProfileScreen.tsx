import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  Lock,
  LogIn,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { UserAccount } from '../types/entresinais';

export interface AccessDecisionNotice {
  type: 'accepted' | 'rejected' | 'suspended' | 'deleted';
  title: string;
  detail: string;
}

interface WelcomeProfileScreenProps {
  authLoading: boolean;
  authError: string;
  currentAccount: UserAccount | null;
  decisionNotice: AccessDecisionNotice | null;
  onDismissNotice: () => void;
  onGoogleLogin: (intendedPortal: 'gestor' | 'docente_discente') => void;
  onEnterAuthorizedApp: () => void;
  onContinueAsVisitor: () => void;
  onOpenAbout: () => void;
  onSignOut: () => void;
}

export function WelcomeProfileScreen({
  authLoading,
  authError,
  currentAccount,
  decisionNotice,
  onDismissNotice,
  onGoogleLogin,
  onEnterAuthorizedApp,
  onContinueAsVisitor,
  onOpenAbout,
  onSignOut,
}: WelcomeProfileScreenProps) {
  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--es-bg)] text-[var(--es-text)]">
      {/* Faixa superior limpa */}
      <header className="border-b border-[var(--es-border)] bg-[var(--es-surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4">
          <div className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[var(--es-blue-dark)] whitespace-nowrap shrink-0">
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-[#2868A9] to-[#256F5B] text-white"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v0" />
                <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
                <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
                <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
              </svg>
            </span>
            <span>EntreSinais</span>
          </div>

          <button
            type="button"
            onClick={onOpenAbout}
            className="text-xs sm:text-sm font-bold text-[var(--es-blue-dark)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Sobre o Projeto
          </button>
        </div>
      </header>

      {/* Conteúdo central */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10 sm:py-12 space-y-8">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-bold tracking-wide text-[var(--es-green)]">
            Acesso Controlado por Perfil · Ensino Fundamental e Médio
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--es-blue-dark)] leading-tight [text-wrap:balance]">
            Entre no EntreSinais conforme sua autorização escolar
          </h1>
          <p className="text-base font-semibold text-[var(--es-blue)]">
            &ldquo;Diferentes formas de aprender. Um mundo de possibilidades para comunicar.&rdquo;
          </p>
          <p className="text-sm sm:text-base text-[var(--es-muted)] leading-relaxed">
            Para evitar acesso antecipado de estudantes a planos e avaliações sem liberação prévia,
            quem é <strong>Professor</strong> ou <strong>Estudante</strong> entra por autenticação e
            recebe seu papel exclusivamente pelo <strong>Gestor Escolar</strong>.
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] p-4 text-sm font-semibold text-[var(--es-danger-text)]"
          >
            {authError}
          </div>
        )}

        {decisionNotice && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl border p-4 flex flex-wrap items-start justify-between gap-3 ${
              decisionNotice.type === 'accepted'
                ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-text)]'
                : 'border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] text-[var(--es-danger-text)]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {decisionNotice.type === 'accepted' ? (
                <CheckCircle2 className="h-5 w-5 text-[var(--es-green)] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-[var(--es-danger-text)] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="space-y-0.5">
                <p className="text-sm font-extrabold">{decisionNotice.title}</p>
                <p className="text-xs sm:text-sm opacity-90">{decisionNotice.detail}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissNotice}
              className="rounded-md border border-current/30 px-2.5 py-1 text-xs font-bold hover:opacity-80 cursor-pointer"
            >
              Dispensar
            </button>
          </div>
        )}

        {currentAccount && (
          <div
            className={`rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
              currentAccount.status === 'recusado' || currentAccount.status === 'suspenso'
                ? 'border-[var(--es-danger-border)] bg-[var(--es-danger-bg)]'
                : currentAccount.status === 'autorizado'
                ? 'border-[var(--es-green)] bg-[var(--es-green-soft)]'
                : 'border-[var(--es-blue)] bg-[var(--es-blue-soft)]'
            }`}
          >
            <div className="space-y-1">
              <p className="text-xs font-bold text-[var(--es-blue-dark)]">
                Sessão autenticada encontrada ({currentAccount.email})
              </p>
              <p className="text-sm font-bold text-[var(--es-text)]">
                {currentAccount.displayName} ·{' '}
                {currentAccount.status === 'autorizado'
                  ? `Pedido aceito — Perfil: ${
                      currentAccount.role === 'gestor'
                        ? 'Gestor Escolar'
                        : currentAccount.role === 'professor'
                        ? 'Professor'
                        : 'Estudante'
                    }`
                  : currentAccount.status === 'recusado'
                  ? 'Pedido de acesso recusado pelo Gestor Escolar'
                  : currentAccount.status === 'suspenso'
                  ? 'Acesso suspenso pela coordenação'
                  : 'Aguardando designação de perfil pelo Gestor Escolar'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {currentAccount.status === 'autorizado' && (
                <button
                  type="button"
                  onClick={onEnterAuthorizedApp}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer"
                >
                  <span>Entrar no meu ambiente</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              {(currentAccount.status === 'pendente' ||
                currentAccount.status === 'recusado' ||
                currentAccount.status === 'suspenso') && (
                <button
                  type="button"
                  onClick={onEnterAuthorizedApp}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-4 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                >
                  <span>Ver situação do pedido</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3.5 py-2 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-bg)] cursor-pointer"
              >
                Trocar conta Google
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Card 1: Acesso exclusivo do Gestor / Coordenação */}
          <article className="flex flex-col justify-between gap-5 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--es-blue-dark)]">
                  Acesso Restrito · Designação de Perfis
                </span>
                <ShieldCheck className="h-5 w-5 text-[var(--es-blue-dark)]" aria-hidden="true" />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-[var(--es-blue-dark)]">
                  Gestor Escolar / Coordenação
                </h2>
                <p className="mt-1.5 text-sm text-[var(--es-muted)] leading-relaxed">
                  Acesso administrativo separado para cadastrar e designar quais contas são
                  Professores e quais são Estudantes.
                </p>
              </div>

              <ul className="space-y-1.5 border-t border-[var(--es-border)] pt-3 text-xs text-[var(--es-text)]">
                <li>· Designa e aprova e-mails de Professores e Alunos</li>
                <li>· Controla turmas e indicadores agregados da escola</li>
                <li>· Conta verificada via login institucional Google</li>
              </ul>
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={() => onGoogleLogin('gestor')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--es-btn-blue-hover)] px-4 py-2.5 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{authLoading ? 'Verificando acesso...' : 'Entrar como Gestor Escolar'}</span>
            </button>
          </article>

          {/* Card 2: Professores e Estudantes (Autenticados e designados) */}
          <article className="flex flex-col justify-between gap-5 rounded-xl border border-[var(--es-blue)] bg-[var(--es-surface)] p-6 shadow-sm">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--es-green)]">
                  Login Escolar Verificado
                </span>
                <div className="flex items-center gap-1.5 text-[var(--es-green)]">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-[var(--es-blue-dark)]">
                  Professor ou Estudante
                </h2>
                <p className="mt-1.5 text-sm text-[var(--es-muted)] leading-relaxed">
                  Entre com sua conta Google autorizada. O sistema identifica automaticamente se o
                  Gestor designou você como docente ou discente.
                </p>
              </div>

              <ul className="space-y-1.5 border-t border-[var(--es-border)] pt-3 text-xs text-[var(--es-text)]">
                <li>· <strong>Professor:</strong> cria planos e libera atividades na hora da aula</li>
                <li>· <strong>Estudante:</strong> acessa somente atividades e quizzes autorizados</li>
                <li>· Contas sem designação ficam retidas até aprovação do Gestor</li>
              </ul>
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={() => onGoogleLogin('docente_discente')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] disabled:opacity-60 transition-all cursor-pointer"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{authLoading ? 'Autenticando...' : 'Entrar com Google (Professor / Aluno)'}</span>
            </button>
          </article>

          {/* Card 3: Visitante (somente apresentação pública, sem atividades) */}
          <article className="flex flex-col justify-between gap-5 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--es-amber-text)]">
                  Apresentação Pública
                </span>
                <Compass className="h-5 w-5 text-[var(--es-amber-text)]" aria-hidden="true" />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-[var(--es-blue-dark)]">
                  Visitante (Sem login)
                </h2>
                <p className="mt-1.5 text-sm text-[var(--es-muted)] leading-relaxed">
                  Explore uma prévia pública com aula demonstrativa, questão aberta de exemplo e a
                  base de dados e fontes do projeto, sem acessar conteúdos fechados das turmas.
                </p>
              </div>

              <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3 text-xs text-[var(--es-muted)] flex items-start gap-2">
                <Lock className="h-4 w-4 shrink-0 text-[var(--es-blue-dark)] mt-0.5" aria-hidden="true" />
                <span>
                  Planos docentes reais, banco completo de quizzes e prática avaliativa permanecem
                  bloqueados sem autorização prévia.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onContinueAsVisitor}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-4 py-2.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer"
            >
              <span>Conhecer como Visitante</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </article>
        </div>
      </main>

      {/* Rodapé discreto */}
      <footer className="border-t border-[var(--es-border)] bg-[var(--es-surface)] py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-[var(--es-muted)]">
          <span>EntreSinais — Integração da Libras na Educação Básica</span>
          <span>Controle de acesso e liberação pedagógica protegidos no Firebase</span>
        </div>
      </footer>
    </div>
  );
}
