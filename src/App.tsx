import { useCallback, useEffect, useState } from 'react';
import { Contrast, Menu, Moon, PauseCircle, PlayCircle, Sun, UserRound, X } from 'lucide-react';
import { BibliotecaView } from './components/BibliotecaView';
import { EscolaView } from './components/EscolaView';
import { EstudanteView } from './components/EstudanteView';
import { ProfessorView } from './components/ProfessorView';
import { ProjectionModal } from './components/ProjectionModal';
import { WelcomeProfileScreen } from './components/WelcomeProfileScreen';
import {
  BIBLIOTECA_INICIAL,
  QUIZZES,
  SIGN_PRACTICE_ITEMS,
  createInitialState,
} from './data/initialData';
import type {
  AppState,
  LessonPlan,
  LibraryItem,
  ProjectionPayload,
  SchoolClass,
  SchoolInfo,
  TeacherProfile,
  UserRole,
  ViewId,
  YouTubeVideoRef,
} from './types/entresinais';

const STORAGE_KEY = 'entresinais_proto_v2';
const PREFS_KEY = 'entresinais_prefs_v1';

interface DisplayPrefs {
  fontScale: number;
  highContrast: boolean;
  reduceMotion: boolean;
  darkMode: boolean;
}

function loadDisplayPrefs(): DisplayPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DisplayPrefs>;
      return {
        fontScale: typeof parsed.fontScale === 'number' ? parsed.fontScale : 1,
        highContrast: Boolean(parsed.highContrast),
        reduceMotion: Boolean(parsed.reduceMotion),
        darkMode: Boolean(parsed.darkMode),
      };
    }
  } catch {
    // Ignora falha de leitura local
  }
  return { fontScale: 1, highContrast: false, reduceMotion: false, darkMode: false };
}

const ROLE_LABELS: Record<UserRole, string> = {
  visitante: 'Visitante',
  professor: 'Professor',
  estudante: 'Estudante',
  gestor: 'Gestor Escolar',
};

const ROLE_DEFAULT_VIEW: Record<UserRole, ViewId> = {
  visitante: 'inicio',
  professor: 'professor',
  estudante: 'estudante',
  gestor: 'escola',
};

function loadInitialState(): AppState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<AppState>;
      const fallback = createInitialState();
      return {
        ...fallback,
        ...parsed,
        customLibraryVideos: parsed.customLibraryVideos || {},
      };
    }
  } catch {
    // Fallback para armazenamento bloqueado
  }
  return createInitialState();
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [showWelcomeScreen, setShowWelcomeScreen] = useState(true);
  const [activeView, setActiveView] = useState<ViewId>('inicio');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [initialPrefs] = useState<DisplayPrefs>(() => loadDisplayPrefs());
  const [fontScale, setFontScale] = useState(initialPrefs.fontScale);
  const [highContrast, setHighContrast] = useState(initialPrefs.highContrast);
  const [reduceMotion, setReduceMotion] = useState(initialPrefs.reduceMotion);
  const [darkMode, setDarkMode] = useState(initialPrefs.darkMode);

  const [draftFromLibrary, setDraftFromLibrary] = useState<LibraryItem | null>(null);
  const [projectionPayload, setProjectionPayload] = useState<ProjectionPayload | null>(null);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignora erro de modo privado restrito
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ fontScale, highContrast, reduceMotion, darkMode })
      );
    } catch {
      // Ignora erro de modo privado restrito
    }
  }, [fontScale, highContrast, reduceMotion, darkMode]);

  useEffect(() => {
    document.documentElement.style.setProperty('--font-scale', fontScale.toFixed(2));
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.body.classList.toggle('high-contrast', highContrast);
  }, [highContrast]);

  useEffect(() => {
    document.body.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const navigateTo = useCallback(
    (view: ViewId) => {
      setActiveView(view);
      setMobileNavOpen(false);
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    },
    [reduceMotion]
  );

  const handleChangeRole = (role: UserRole) => {
    setState((prev) => ({ ...prev, role }));
    setShowWelcomeScreen(false);
    navigateTo(ROLE_DEFAULT_VIEW[role]);
    showToast(`Visualizando como: ${ROLE_LABELS[role]}`);
  };

  const handleAddCustomVideo = (itemId: string, video: YouTubeVideoRef) => {
    setState((prev) => {
      const existing = prev.customLibraryVideos[itemId] || [];
      return {
        ...prev,
        customLibraryVideos: {
          ...prev.customLibraryVideos,
          [itemId]: [...existing, video],
        },
      };
    });
  };

  const handleRemoveCustomVideo = (itemId: string, videoId: string) => {
    setState((prev) => {
      const existing = prev.customLibraryVideos[itemId] || [];
      return {
        ...prev,
        customLibraryVideos: {
          ...prev.customLibraryVideos,
          [itemId]: existing.filter((v) => v.id !== videoId),
        },
      };
    });
  };

  const handleSavePlan = (plan: LessonPlan, isEdit: boolean) => {
    setState((prev) => ({
      ...prev,
      planos: isEdit
        ? prev.planos.map((p) => (p.id === plan.id ? plan : p))
        : [plan, ...prev.planos],
    }));
    showToast(isEdit ? 'Plano de aula atualizado localmente!' : 'Plano de aula salvo localmente!');
  };

  const handleDeletePlan = (id: string) => {
    setState((prev) => ({
      ...prev,
      planos: prev.planos.filter((p) => p.id !== id),
    }));
    showToast('Plano removido.');
  };

  const handleSaveProfile = (profile: TeacherProfile) => {
    setState((prev) => ({ ...prev, profConta: profile }));
    showToast('Perfil docente salvo apenas no navegador.');
  };

  const handleUpdateSchoolInfo = (info: SchoolInfo) => {
    setState((prev) => ({
      ...prev,
      escola: { ...prev.escola, info },
    }));
    showToast('Informações da instituição atualizadas localmente.');
  };

  const handleAddClass = (turma: SchoolClass) => {
    setState((prev) => ({
      ...prev,
      escola: {
        ...prev.escola,
        turmas: [...prev.escola.turmas, turma],
      },
    }));
    showToast('Turma adicionada à demonstração local.');
  };

  const handleDeleteClass = (id: string) => {
    setState((prev) => ({
      ...prev,
      escola: {
        ...prev.escola,
        turmas: prev.escola.turmas.filter((t) => t.id !== id),
      },
    }));
    showToast('Turma removida da visualização local.');
  };

  const handleResetDemo = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignora
    }
    setState(createInitialState());
    showToast('Dados iniciais do protótipo restaurados!');
  };

  const navLinks: Array<{ id: ViewId; label: string }> = [
    { id: 'inicio', label: 'Início' },
    { id: 'biblioteca', label: 'Biblioteca' },
    { id: 'estudante', label: 'Atividades' },
    { id: 'escola', label: 'Escola' },
    { id: 'sobre', label: 'Sobre' },
  ];

  if (showWelcomeScreen) {
    return (
      <WelcomeProfileScreen
        currentRole={state.role}
        onSelectRole={handleChangeRole}
        onOpenAbout={() => {
          setShowWelcomeScreen(false);
          navigateTo('sobre');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--es-bg)] text-[var(--es-text)]">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-0 focus:top-0 focus:z-50 focus:rounded-br-lg focus:bg-[var(--es-amber)] focus:px-5 focus:py-3 focus:font-bold focus:text-[#1C314B]"
      >
        Pular para o conteúdo principal
      </a>

      {/* Cabeçalho — Contrato estrito de 3 zonas */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--es-border)] bg-[var(--es-surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5">
          {/* Zona 1: Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('inicio')}
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[var(--es-blue-dark)] whitespace-nowrap shrink-0 cursor-pointer"
          >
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
          </button>

          {/* Zona 2: 5 links de navegação */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-6 text-sm font-semibold text-[var(--es-muted)]"
          >
            {navLinks.map((link) => {
              const isActive = activeView === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigateTo(link.id)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[var(--es-blue)] text-[var(--es-blue-dark)] font-bold'
                      : 'border-transparent hover:text-[var(--es-blue-dark)] hover:border-[var(--es-border)]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zona 3: 1 ação primária + botão mobile */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('professor')}
              className="hidden sm:inline-flex items-center rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Área do Professor
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((o) => !o)}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav"
              aria-label={mobileNavOpen ? 'Fechar menu' : 'Abrir menu'}
              className="md:hidden inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] cursor-pointer whitespace-nowrap"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Menu Mobile */}
        {mobileNavOpen && (
          <nav
            id="mobile-nav"
            aria-label="Navegação móvel"
            className="md:hidden border-t border-[var(--es-border)] bg-[var(--es-surface)] px-4 py-3 space-y-1"
          >
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => navigateTo(link.id)}
                className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold cursor-pointer ${
                  activeView === link.id
                    ? 'bg-[var(--es-btn-blue)] text-white'
                    : 'text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                }`}
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateTo('professor')}
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-bold cursor-pointer ${
                activeView === 'professor'
                  ? 'bg-[var(--es-btn-blue)] text-white'
                  : 'bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
              }`}
            >
              Área do Professor
            </button>
          </nav>
        )}
      </header>

      {/* Barra limpa de exibição, tema e acessibilidade */}
      <div className="no-print border-b border-[var(--es-border)] bg-[var(--es-bg)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--es-muted)]">
            <UserRound className="h-3.5 w-3.5 text-[var(--es-blue-dark)]" aria-hidden="true" />
            <span>
              Perfil: <strong className="text-[var(--es-text)]">{ROLE_LABELS[state.role]}</strong>
            </span>
            <span aria-hidden="true" className="text-[var(--es-border)]">
              ·
            </span>
            <button
              type="button"
              onClick={() => setShowWelcomeScreen(true)}
              className="font-semibold text-[var(--es-blue-dark)] hover:underline cursor-pointer whitespace-nowrap"
            >
              Trocar perfil
            </button>
          </div>

          <div
            role="region"
            aria-label="Controles de exibição e acessibilidade"
            className="flex flex-wrap items-center gap-2"
          >
            {/* Tamanho do texto */}
            <div
              role="group"
              aria-label="Tamanho da letra"
              className="inline-flex items-center rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(0.88, Number((s - 0.08).toFixed(2))))}
                aria-label="Diminuir tamanho da letra"
                className="rounded-md px-2 py-1 font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontScale(1)}
                aria-label="Tamanho padrão da letra"
                className={`rounded-md px-2 py-1 font-bold transition-colors cursor-pointer ${
                  Math.abs(fontScale - 1) < 0.02
                    ? 'bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                    : 'text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                }`}
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(1.24, Number((s + 0.08).toFixed(2))))}
                aria-label="Aumentar tamanho da letra"
                className="rounded-md px-2 py-1 font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer"
              >
                A+
              </button>
            </div>

            {/* Alto contraste */}
            <button
              type="button"
              aria-pressed={highContrast}
              onClick={() => setHighContrast((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                highContrast
                  ? 'border-[var(--es-amber)] bg-[var(--es-amber)] text-[#1C314B]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Alto contraste</span>
            </button>

            {/* Reduzir animações */}
            <button
              type="button"
              aria-pressed={reduceMotion}
              onClick={() => setReduceMotion((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                reduceMotion
                  ? 'border-[var(--es-amber)] bg-[var(--es-amber)] text-[#1C314B]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reduzir animações</span>
            </button>

            {/* Modo claro / escuro */}
            <button
              type="button"
              aria-pressed={darkMode}
              onClick={() => setDarkMode((v) => !v)}
              aria-label={darkMode ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'border-[var(--es-blue)] bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Modo claro</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Modo escuro</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Conteúdo Principal */}
      <main id="conteudo-principal" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {activeView === 'inicio' && (
          <div className="space-y-10">
            {/* Hero */}
            <section
              aria-labelledby="titulo-inicio"
              className="rounded-2xl bg-gradient-to-br from-[#1D4F83] via-[#2868A9] to-[#256F5B] p-6 sm:p-10 text-white shadow-lg"
            >
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.45fr_1fr] items-stretch">
                <div className="flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <p className="text-xs font-bold tracking-wide text-[#F0B85C]">
                      Iniciativa de Extensão Universitária · Ensino Fundamental e Médio
                    </p>
                    <h1
                      id="titulo-inicio"
                      className="text-3xl sm:text-4xl font-extrabold leading-tight [text-wrap:balance]"
                    >
                      Libras integrada ao dia a dia das disciplinas escolares.
                    </h1>
                    <p className="text-base sm:text-lg font-semibold text-[#F0B85C]">
                      &ldquo;Diferentes formas de aprender. Um mundo de possibilidades para
                      comunicar.&rdquo;
                    </p>
                    <p className="text-sm sm:text-base text-white/90 max-w-2xl leading-relaxed">
                      O <strong>EntreSinais</strong> apoia escolas públicas e privadas a trabalhar a
                      Libras de maneira transversal, com planos de aula, atividades interativas e{' '}
                      <strong>videoaulas do YouTube vinculadas</strong> para orientar professores que
                      ainda estão dando os primeiros passos na língua de sinais.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => navigateTo('biblioteca')}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#F0B85C] px-5 py-2.5 text-sm font-bold text-[#1C314B] hover:brightness-95 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <PlayCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Explorar Biblioteca e Vídeos</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('professor')}
                      className="rounded-lg border border-white/50 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Área do Professor
                    </button>
                  </div>
                </div>

                <aside
                  aria-label="Compromisso linguístico e pedagógico"
                  className="rounded-xl border border-white/25 bg-white/10 p-6 flex flex-col justify-center space-y-3"
                >
                  <h2 className="text-base font-extrabold text-[#F0B85C]">
                    Libras é língua com gramática própria
                  </h2>
                  <ul className="space-y-2.5 text-sm text-white/95 leading-relaxed list-disc pl-5">
                    <li>
                      <strong>Não é português sinalizado:</strong> rejeitamos a tradução palavra por
                      palavra na ordem do português.
                    </li>
                    <li>
                      <strong>Viso-espacial:</strong> valorizamos parâmetros como configuração de
                      mão, movimento, orientação e expressões não-manuais.
                    </li>
                    <li>
                      <strong>Apoio audiovisual no YouTube:</strong> cada atividade traz vídeos
                      educacionais reais para o docente observar sinais e aplicar com segurança.
                    </li>
                  </ul>
                </aside>
              </div>
            </section>

            {/* Acesso rápido aos espaços */}
            <section aria-labelledby="titulo-espacos" className="space-y-5">
              <div>
                <h2
                  id="titulo-espacos"
                  className="text-xl sm:text-2xl font-extrabold text-[var(--es-blue-dark)]"
                >
                  Acesso rápido aos espaços
                </h2>
                <p className="mt-1 text-sm text-[var(--es-muted)]">
                  Escolha o ambiente de acordo com seu objetivo ou alterne seu perfil na tela
                  inicial.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <article className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--es-blue)]">Aberto · YouTube</p>
                    <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                      Biblioteca de Conteúdos
                    </h3>
                    <p className="text-sm text-[var(--es-muted)]">
                      Atividades por disciplina com contexto de uso, gramática da Libras e videoaulas
                      do YouTube integradas.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('biblioteca')}
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                  >
                    Acessar Biblioteca
                  </button>
                </article>

                <article className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--es-green)]">Docentes</p>
                    <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                      Área do Professor
                    </h3>
                    <p className="text-sm text-[var(--es-muted)]">
                      Crie planos de aula, vincule vídeos do YouTube e projete roteiros e vídeos em
                      tela cheia na sala.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('professor')}
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                  >
                    Ir para Área do Professor
                  </button>
                </article>

                <article className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--es-amber-text)]">Discentes</p>
                    <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                      Atividades e Quizzes
                    </h3>
                    <p className="text-sm text-[var(--es-muted)]">
                      Atividades interativas por etapa escolar com vídeo de apoio e feedback
                      formativo acolhedor.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('estudante')}
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                  >
                    Abrir Atividades
                  </button>
                </article>

                <article className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--es-blue)]">Gestão</p>
                    <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                      Espaço da Escola
                    </h3>
                    <p className="text-sm text-[var(--es-muted)]">
                      Organize turmas, professores e indicadores agregados respeitando a privacidade
                      dos estudantes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('escola')}
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                  >
                    Acessar Espaço da Escola
                  </button>
                </article>
              </div>
            </section>

            {/* Fluxo em sala */}
            <section
              aria-labelledby="titulo-fluxo"
              className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 space-y-5"
            >
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2
                    id="titulo-fluxo"
                    className="text-xl font-extrabold text-[var(--es-blue-dark)]"
                  >
                    Como o EntreSinais apoia quem está começando?
                  </h2>
                  <p className="mt-1 text-sm text-[var(--es-muted)]">
                    Um fluxo prático pensado para professores sem formação prévia em Libras.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('sobre')}
                  className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer"
                >
                  Conhecer o projeto
                </button>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3 pt-2 border-t border-[var(--es-border)]">
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-[var(--es-blue-dark)]">
                    01. Assista antes e leve para a sala
                  </p>
                  <p className="text-sm text-[var(--es-muted)] leading-relaxed">
                    Cada atividade da Biblioteca traz videoaulas selecionadas no YouTube (TV INES,
                    MathLibras, IFSC) com dicas objetivas para o professor observar os sinais.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-[var(--es-blue-dark)]">
                    02. Adapte e vincule novos vídeos
                  </p>
                  <p className="text-sm text-[var(--es-muted)] leading-relaxed">
                    Na Área do Professor, você vincula o material ao seu plano de aula e pode colar
                    qualquer link do YouTube com variações regionais da sua região.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-[var(--es-blue-dark)]">
                    03. Projete roteiro e vídeo juntos
                  </p>
                  <p className="text-sm text-[var(--es-muted)] leading-relaxed">
                    Com um clique, o Modo Projeção exibe as etapas da aula e permite alternar para o
                    player do YouTube em tela grande na lousa digital.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeView === 'biblioteca' && (
          <BibliotecaView
            items={BIBLIOTECA_INICIAL}
            customVideosMap={state.customLibraryVideos}
            onAddCustomVideo={handleAddCustomVideo}
            onRemoveCustomVideo={handleRemoveCustomVideo}
            onProject={setProjectionPayload}
            onUseInPlan={(item) => {
              setDraftFromLibrary(item);
              navigateTo('professor');
              showToast('Conteúdo carregado no editor de plano!');
            }}
            onNotify={showToast}
          />
        )}

        {activeView === 'professor' && (
          <ProfessorView
            planos={state.planos}
            libraryItems={BIBLIOTECA_INICIAL}
            customVideosMap={state.customLibraryVideos}
            profConta={state.profConta}
            draftFromLibrary={draftFromLibrary}
            onClearDraft={() => setDraftFromLibrary(null)}
            onSavePlan={handleSavePlan}
            onDeletePlan={handleDeletePlan}
            onSaveProfile={handleSaveProfile}
            onProject={setProjectionPayload}
            onNotify={showToast}
          />
        )}

        {activeView === 'estudante' && (
          <EstudanteView
            planos={state.planos}
            libraryItems={BIBLIOTECA_INICIAL}
            customVideosMap={state.customLibraryVideos}
            quizzes={QUIZZES}
            signItems={SIGN_PRACTICE_ITEMS}
            quizIndex={state.quizIndex}
            onChangeQuizIndex={(idx) => setState((prev) => ({ ...prev, quizIndex: idx }))}
            onProject={setProjectionPayload}
          />
        )}

        {activeView === 'escola' && (
          <EscolaView
            escola={state.escola}
            planosCount={state.planos.length}
            onUpdateInfo={handleUpdateSchoolInfo}
            onAddClass={handleAddClass}
            onDeleteClass={handleDeleteClass}
          />
        )}

        {activeView === 'sobre' && (
          <section aria-labelledby="titulo-sobre" className="space-y-6">
            <div>
              <h1
                id="titulo-sobre"
                className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight"
              >
                Sobre o Projeto e Proposta Pedagógica
              </h1>
              <p className="mt-1.5 text-sm sm:text-base text-[var(--es-muted)] max-w-2xl">
                Iniciativa acadêmica e de extensão universitária voltada à democratização da Libras
                na Educação Básica brasileira.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <article className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 space-y-3">
                <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
                  Princípios Linguísticos: Libras não é português sinalizado
                </h2>
                <p className="text-sm text-[var(--es-muted)] leading-relaxed">
                  A Lei nº 10.436/2002 e o Decreto nº 5.626/2005 reconhecem a Libras como meio legal
                  de comunicação e expressão, com sistema linguístico próprio.
                </p>
                <p className="text-sm text-[var(--es-muted)] leading-relaxed">
                  O <strong className="text-[var(--es-text)]">português sinalizado</strong> consiste
                  em usar sinais seguindo a ordem linear da língua portuguesa — prática que
                  descaracteriza a Libras e dificulta a compreensão real pela comunidade surda. No
                  EntreSinais, cada atividade explicita:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--es-muted)]">
                  <li>
                    <strong className="text-[var(--es-text)]">
                      Estrutura espacial e direcionalidade:
                    </strong>{' '}
                    uso de referentes no espaço de sinalização.
                  </li>
                  <li>
                    <strong className="text-[var(--es-text)]">
                      Expressões não-manuais (ENM):
                    </strong>{' '}
                    movimentos de sobrancelha, cabeça e tronco com valor sintático.
                  </li>
                  <li>
                    <strong className="text-[var(--es-text)]">
                      Classificadores e simultaneidade:
                    </strong>{' '}
                    representação visual de formas, deslocamentos e relações matemáticas ou
                    científicas.
                  </li>
                </ul>
              </article>

              <article className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 space-y-4">
                <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
                  Acessibilidade Digital e Apoio Audiovisual
                </h2>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--es-muted)]">
                  <li>Navegação integral por teclado e atalho de salto para o conteúdo principal.</li>
                  <li>Alto Contraste, controle de escala de fonte e redução de animações.</li>
                  <li>
                    Videoaulas educacionais do YouTube integradas com legendas ativadas para apoiar
                    docentes iniciantes.
                  </li>
                  <li>
                    Modo de projeção em sala de aula para ampliar a leitura visual e exibir os vídeos
                    coletivamente.
                  </li>
                  <li>
                    Proteção de dados de menores: métricas exclusivamente agregadas na gestão
                    escolar.
                  </li>
                </ul>
                <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-green-soft)] p-3.5 text-xs leading-relaxed text-[var(--es-text)]">
                  <strong className="text-[var(--es-green)]">Extensão Universitária:</strong> Este
                  espaço pode ser expandido continuamente por professores e escolas vinculando novos
                  vídeos do YouTube produzidos por sinalizantes surdos nativos e intérpretes locais.
                </div>
              </article>
            </div>

            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 space-y-3">
              <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
                Reiniciar dados de demonstração
              </h2>
              <p className="text-sm text-[var(--es-muted)]">
                Deseja restaurar os planos de aula, turmas, vínculos de vídeo adicionados e quizzes
                para o estado inicial do protótipo?
              </p>
              <button
                type="button"
                onClick={handleResetDemo}
                className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-4 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer"
              >
                Restaurar dados iniciais do protótipo
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Rodapé */}
      <footer className="no-print bg-[#1D4F83] text-[#E6EFF8] py-8 text-sm">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#F0B85C]">EntreSinais</h2>
            <p>&ldquo;Diferentes formas de aprender. Um mundo de possibilidades para comunicar.&rdquo;</p>
            <p className="text-xs text-white/80">
              Projeto acadêmico de extensão universitária — Educação inclusiva e gratuita.
            </p>
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#F0B85C]">Módulos</h2>
            <div className="flex flex-col items-start gap-1">
              <button
                type="button"
                onClick={() => navigateTo('biblioteca')}
                className="text-xs font-semibold hover:underline cursor-pointer"
              >
                Biblioteca de Conteúdos e Vídeos
              </button>
              <button
                type="button"
                onClick={() => navigateTo('professor')}
                className="text-xs font-semibold hover:underline cursor-pointer"
              >
                Área do Professor
              </button>
              <button
                type="button"
                onClick={() => navigateTo('estudante')}
                className="text-xs font-semibold hover:underline cursor-pointer"
              >
                Atividades e Quizzes
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#F0B85C]">Compromisso</h2>
            <p className="text-xs leading-relaxed text-white/90">
              Valorização da comunidade surda, acessibilidade pedagógica e apoio prático às escolas
              públicas e privadas de todo o Brasil.
            </p>
          </div>
        </div>
      </footer>

      {/* Modal de Projeção em Sala */}
      <ProjectionModal
        payload={projectionPayload}
        onClose={() => setProjectionPayload(null)}
      />

      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 max-w-xs rounded-lg bg-[#1D4F83] px-4 py-3 text-xs font-bold text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
