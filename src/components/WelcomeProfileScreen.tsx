import { ArrowRight, BookOpen, Building2, Compass, GraduationCap } from 'lucide-react';
import type { UserRole } from '../types/entresinais';

interface WelcomeProfileScreenProps {
  currentRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  onOpenAbout: () => void;
}

interface ProfileOption {
  role: UserRole;
  kicker: string;
  title: string;
  description: string;
  highlights: string[];
  cta: string;
  icon: typeof Compass;
  accentText: string;
  buttonClass: string;
}

const PROFILE_OPTIONS: ProfileOption[] = [
  {
    role: 'visitante',
    kicker: 'Acesso aberto',
    title: 'Visitante',
    description:
      'Explore livremente a plataforma, conheça a proposta bilíngue e navegue pela Biblioteca de Conteúdos.',
    highlights: [
      'Biblioteca por disciplina e etapa escolar',
      'Videoaulas reais do YouTube comentadas',
      'Proposta pedagógica sem português sinalizado',
    ],
    cta: 'Entrar como Visitante',
    icon: Compass,
    accentText: 'text-[var(--es-blue)]',
    buttonClass: 'bg-[var(--es-btn-blue)] text-white hover:bg-[var(--es-btn-blue-hover)]',
  },
  {
    role: 'professor',
    kicker: 'Planejamento e sala de aula',
    title: 'Professor',
    description:
      'Crie planos de aula transversais, vincule videoaulas do YouTube e projete roteiros em tela cheia.',
    highlights: [
      'Editor de planos de aula com links do YouTube',
      'Modo Projeção para lousa digital ou datashow',
      'Impressão e exportação de roteiros em .txt',
    ],
    cta: 'Entrar como Professor',
    icon: BookOpen,
    accentText: 'text-[var(--es-green)]',
    buttonClass: 'bg-[var(--es-btn-green)] text-white hover:brightness-95',
  },
  {
    role: 'estudante',
    kicker: 'Prática visual e quizzes',
    title: 'Estudante',
    description:
      'Pratique com quizzes baseados nos vídeos das aulas e identifique sinais com animações passo a passo.',
    highlights: [
      'Quiz interativo ligado às atividades da turma',
      'Prática visual com imagens e personagem em movimento',
      'Retorno educativo sem exposição pública de notas',
    ],
    cta: 'Entrar como Estudante',
    icon: GraduationCap,
    accentText: 'text-[var(--es-amber-text)]',
    buttonClass: 'bg-[#1D4F83] text-white hover:bg-[#163D67]',
  },
  {
    role: 'gestor',
    kicker: 'Organização institucional',
    title: 'Gestor Escolar',
    description:
      'Organize turmas, professores colaboradores e acompanhe indicadores agregados respeitando a LGPD.',
    highlights: [
      'Cadastro local de instituição, turmas e docentes',
      'Métricas agregadas de participação por turma',
      'Sem coleta de dados pessoais de menores',
    ],
    cta: 'Entrar como Gestor Escolar',
    icon: Building2,
    accentText: 'text-[var(--es-blue-dark)]',
    buttonClass: 'bg-[var(--es-btn-blue-hover)] text-white hover:bg-[#153B63]',
  },
];

export function WelcomeProfileScreen({
  currentRole,
  onSelectRole,
  onOpenAbout,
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

      {/* Conteúdo central da seleção de perfil */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10 sm:py-14 space-y-8">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-bold tracking-wide text-[var(--es-green)]">
            Plataforma Educacional de Extensão Universitária · Ensino Fundamental e Médio
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--es-blue-dark)] leading-tight [text-wrap:balance]">
            Escolha seu perfil para começar no EntreSinais
          </h1>
          <p className="text-base font-semibold text-[var(--es-blue)]">
            &ldquo;Diferentes formas de aprender. Um mundo de possibilidades para comunicar.&rdquo;
          </p>
          <p className="text-sm sm:text-base text-[var(--es-muted)] leading-relaxed">
            Selecione o ambiente adequado ao seu papel na escola. Você poderá voltar a esta tela
            para trocar de perfil a qualquer momento.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PROFILE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isLastSelected = currentRole === option.role;

            return (
              <article
                key={option.role}
                className={`flex flex-col justify-between gap-5 rounded-xl border bg-[var(--es-surface)] p-5 transition-colors ${
                  isLastSelected
                    ? 'border-[var(--es-blue)] shadow-sm'
                    : 'border-[var(--es-border)] hover:border-[var(--es-blue)]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold ${option.accentText}`}>{option.kicker}</span>
                    <Icon className={`h-5 w-5 shrink-0 ${option.accentText}`} aria-hidden="true" />
                  </div>

                  <div>
                    <h2 className="text-xl font-extrabold text-[var(--es-blue-dark)]">
                      {option.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-[var(--es-muted)] leading-relaxed">
                      {option.description}
                    </p>
                  </div>

                  <ul className="space-y-1.5 border-t border-[var(--es-border)] pt-3 text-xs text-[var(--es-text)]">
                    {option.highlights.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        · {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectRole(option.role)}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${option.buttonClass}`}
                >
                  <span>{option.cta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </article>
            );
          })}
        </div>
      </main>

      {/* Rodapé discreto */}
      <footer className="border-t border-[var(--es-border)] bg-[var(--es-surface)] py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-[var(--es-muted)]">
          <span>EntreSinais — Integração da Libras na Educação Básica</span>
          <span>Protótipo demonstrável com armazenamento local no navegador</span>
        </div>
      </footer>
    </div>
  );
}
