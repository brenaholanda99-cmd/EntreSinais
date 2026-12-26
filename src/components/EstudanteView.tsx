import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Lock,
  MonitorPlay,
  RotateCcw,
  Video,
  XCircle,
} from 'lucide-react';
import type {
  ActivityAccessConfig,
  LessonPlan,
  LibraryItem,
  ProjectionPayload,
  QuizQuestion,
  SignPracticeItem,
  StudentProgressRecord,
  YouTubeVideoRef,
} from '../types/entresinais';
import { buildYouTubeWatchUrl, extractYouTubeId } from '../utils/youtube';
import { YouTubeVideoCard } from './YouTubeVideoCard';

const SignIdentificationActivity = lazy(() =>
  import('./SignIdentificationActivity').then((m) => ({
    default: m.SignIdentificationActivity,
  }))
);

interface EstudanteViewProps {
  planos: LessonPlan[];
  libraryItems: LibraryItem[];
  customVideosMap: Record<string, YouTubeVideoRef[]>;
  quizzes: QuizQuestion[];
  signItems: SignPracticeItem[];
  activityConfig: ActivityAccessConfig;
  isTeacherPreview: boolean;
  quizIndex: number;
  onChangeQuizIndex: (index: number) => void;
  onProject: (payload: ProjectionPayload) => void;
  studentProgress?: StudentProgressRecord | null;
  isPersistedStudent?: boolean;
  onRecordQuizAnswer?: (quizId: string, isCorrect: boolean) => void;
  onRecordQuizHint?: (quizId: string) => void;
  onResetQuizSession?: () => void;
  onRecordSignAnswer?: (itemId: string, isCorrect: boolean, stageIdx: number) => void;
  onRecordSignHint?: (itemId: string) => void;
  onMarkSignDoubt?: (itemId: string, stageIdx: number) => void;
  onChangeSignIndex?: (index: number) => void;
  onResetSignPractice?: () => void;
  onPracticeAlphabet?: (letter: string) => void;
  onRecordAlphabetAttempt?: (entryId: string, letter: string, isCorrect: boolean) => void;
}

type QuizScope = 'atribuidas' | 'todas';

const RECENT_RELEASE_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function getSeenPlansStorageKey(uid?: string): string {
  return `entresinais_seen_plans_v1_${uid || 'local'}`;
}

function readSeenPlanIds(uid?: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(getSeenPlansStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : null;
  } catch {
    return null;
  }
}

function writeSeenPlanIds(uid: string | undefined, ids: Set<string>): void {
  try {
    localStorage.setItem(getSeenPlansStorageKey(uid), JSON.stringify(Array.from(ids)));
  } catch {
    // Ignora erro de modo privado restrito
  }
}

function isWithinRecentWindow(iso?: string): boolean {
  if (!iso) return false;
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= RECENT_RELEASE_DAYS * MS_PER_DAY;
}

function formatReleaseDateLabel(iso?: string, fallback?: string): string {
  if (iso) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) {
      const diffMs = Date.now() - d.getTime();
      const diffDays = Math.floor(diffMs / MS_PER_DAY);
      if (diffDays <= 0) return 'Liberada hoje';
      if (diffDays === 1) return 'Liberada ontem';
      if (diffDays <= 6) return `Há ${diffDays} dias`;
      return `Liberada em ${d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      })}`;
    }
  }
  return fallback && fallback !== 'Exemplo do sistema' ? fallback : '';
}

export function EstudanteView({
  planos,
  libraryItems,
  customVideosMap,
  quizzes,
  signItems,
  activityConfig,
  isTeacherPreview,
  quizIndex,
  onChangeQuizIndex,
  onProject,
  studentProgress,
  isPersistedStudent = false,
  onRecordQuizAnswer,
  onRecordQuizHint,
  onResetQuizSession,
  onRecordSignAnswer,
  onRecordSignHint,
  onMarkSignDoubt,
  onChangeSignIndex,
  onResetSignPractice,
  onPracticeAlphabet,
  onRecordAlphabetAttempt,
}: EstudanteViewProps) {
  const [etapaFiltro, setEtapaFiltro] = useState('');
  const [quizScope, setQuizScope] = useState<QuizScope>('atribuidas');
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showQuizHint, setShowQuizHint] = useState(false);
  const [showQuizVideo, setShowQuizVideo] = useState(false);
  const [localQuizResults, setLocalQuizResults] = useState<Record<string, boolean>>({});
  const [openActivityVideoId, setOpenActivityVideoId] = useState<string | null>(null);
  const studentStorageUid = isPersistedStudent ? studentProgress?.uid : undefined;
  const [seenPlanIds, setSeenPlanIds] = useState<Set<string> | null>(() =>
    readSeenPlanIds(studentStorageUid)
  );

  useEffect(() => {
    setSeenPlanIds(readSeenPlanIds(studentStorageUid));
  }, [studentStorageUid]);

  const markPlanAsSeen = (planId: string) => {
    if (isTeacherPreview) return;
    setSeenPlanIds((prev) => {
      const next = new Set(prev ?? []);
      next.add(planId);
      writeSeenPlanIds(studentStorageUid, next);
      return next;
    });
  };

  const markAllReleasedAsSeen = () => {
    if (isTeacherPreview) return;
    const next = new Set(seenPlanIds ?? []);
    for (const plan of releasedPlans) next.add(plan.id);
    setSeenPlanIds(next);
    writeSeenPlanIds(studentStorageUid, next);
  };

  const isPlanHighlighted = (plan: LessonPlan): boolean => {
    if (isTeacherPreview) return isWithinRecentWindow(plan.updatedAtIso);
    if (seenPlanIds === null) return isWithinRecentWindow(plan.updatedAtIso);
    return !seenPlanIds.has(plan.id);
  };

  const quizSessionResults = useMemo(() => {
    if (isPersistedStudent && studentProgress) {
      const map: Record<string, boolean> = {};
      for (const id of studentProgress.quizWrongIds) map[id] = false;
      for (const id of studentProgress.quizCorrectIds) map[id] = true;
      return map;
    }
    return localQuizResults;
  }, [isPersistedStudent, studentProgress, localQuizResults]);

  const releasedPlans = useMemo(
    () => planos.filter((p) => p.liberadaParaAlunos),
    [planos]
  );

  const unseenPlans = useMemo(
    () =>
      isTeacherPreview
        ? []
        : releasedPlans.filter((p) =>
            seenPlanIds === null ? isWithinRecentWindow(p.updatedAtIso) : !seenPlanIds.has(p.id)
          ),
    [releasedPlans, seenPlanIds, isTeacherPreview]
  );

  const atribuicoes = useMemo(() => {
    const filtered = releasedPlans.filter((p) => !etapaFiltro || p.etapa === etapaFiltro);
    return [...filtered].sort((a, b) => {
      const aNew = isTeacherPreview
        ? isWithinRecentWindow(a.updatedAtIso)
        : seenPlanIds === null
          ? isWithinRecentWindow(a.updatedAtIso)
          : !seenPlanIds.has(a.id);
      const bNew = isTeacherPreview
        ? isWithinRecentWindow(b.updatedAtIso)
        : seenPlanIds === null
          ? isWithinRecentWindow(b.updatedAtIso)
          : !seenPlanIds.has(b.id);
      if (aNew !== bNew) return aNew ? -1 : 1;
      const aTs = a.updatedAtIso ? new Date(a.updatedAtIso).getTime() : 0;
      const bTs = b.updatedAtIso ? new Date(b.updatedAtIso).getTime() : 0;
      return bTs - aTs;
    });
  }, [releasedPlans, etapaFiltro, seenPlanIds, isTeacherPreview]);

  const filteredQuizzes = useMemo(() => {
    const byStage = quizzes.filter((q) => !etapaFiltro || q.etapa === etapaFiltro);
    if (isTeacherPreview && quizScope === 'todas') {
      return byStage;
    }

    const assignedResourceIds = new Set(atribuicoes.map((p) => p.recursoId).filter(Boolean));
    const assignedDisciplines = new Set(
      atribuicoes.map((p) => p.disciplina.trim().toLowerCase())
    );

    const matched = byStage.filter(
      (q) =>
        assignedResourceIds.has(q.recursoId) ||
        assignedDisciplines.has(q.disciplina.trim().toLowerCase())
    );

    // For students, NEVER fall back to unreleased questions if no released activities match
    if (!isTeacherPreview) {
      return matched;
    }

    return matched.length > 0 ? matched : byStage;
  }, [quizzes, etapaFiltro, quizScope, atribuicoes, isTeacherPreview]);

  const safeIndex = filteredQuizzes.length > 0 ? quizIndex % filteredQuizzes.length : 0;
  const currentQuiz = filteredQuizzes[safeIndex];
  const currentQuizId = currentQuiz?.id ?? null;

  useEffect(() => {
    setSelectedAnswer(null);
    setShowQuizHint(false);
    setShowQuizVideo(false);
  }, [currentQuizId]);

  useEffect(() => {
    if (openActivityVideoId && !atribuicoes.some((a) => a.id === openActivityVideoId)) {
      setOpenActivityVideoId(null);
    }
  }, [atribuicoes, openActivityVideoId]);

  const quizAnsweredCount = Object.keys(quizSessionResults).length;
  const quizCorrectCount = Object.values(quizSessionResults).filter(Boolean).length;

  const getActivityVideos = (plan: LessonPlan): YouTubeVideoRef[] => {
    const list: YouTubeVideoRef[] = [];
    const lib = libraryItems.find((i) => i.id === plan.recursoId);
    if (lib) {
      list.push(...lib.videos, ...(customVideosMap[lib.id] || []));
    }
    if (plan.videoUrlCustom) {
      const id = extractYouTubeId(plan.videoUrlCustom);
      if (id) {
        list.unshift({
          id,
          titulo: plan.videoTituloCustom || `Vídeo da atividade — ${plan.titulo}`,
          canal: 'Indicado pelo professor',
          url: buildYouTubeWatchUrl(id),
          dicaAplicacao: 'Assista com atenção aos movimentos das mãos e expressões faciais.',
          isCustom: true,
        });
      }
    }
    return list;
  };

  const handleOpenActivityGuide = (plan: LessonPlan) => {
    const etapas = plan.roteiro
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    onProject({
      titulo: plan.titulo,
      meta: `${plan.disciplina} · ${plan.etapa} (${plan.serie})`,
      slides: [`Tema da atividade:\n${plan.tema}\n\nObjetivos:\n${plan.objetivos}`, ...etapas],
      videos: getActivityVideos(plan),
    });
  };

  const handleSelectQuizOption = (idx: number) => {
    if (!currentQuiz) return;
    const alreadySaved = quizSessionResults[currentQuiz.id] !== undefined;
    if (selectedAnswer !== null || alreadySaved) return;
    const isRight = idx === currentQuiz.correta;
    setSelectedAnswer(idx);
    if (!isPersistedStudent) {
      setLocalQuizResults((prev) => ({
        ...prev,
        [currentQuiz.id]: isRight,
      }));
    }
    onRecordQuizAnswer?.(currentQuiz.id, isRight);
  };

  const handleToggleQuizHint = () => {
    const nextShow = !showQuizHint;
    setShowQuizHint(nextShow);
    if (nextShow && currentQuiz) {
      onRecordQuizHint?.(currentQuiz.id);
    }
  };

  const handleNextQuestion = () => {
    setSelectedAnswer(null);
    setShowQuizHint(false);
    setShowQuizVideo(false);
    if (filteredQuizzes.length > 0) {
      onChangeQuizIndex((safeIndex + 1) % filteredQuizzes.length);
    }
  };

  const handleResetQuiz = () => {
    setSelectedAnswer(null);
    setShowQuizHint(false);
    setShowQuizVideo(false);
    if (!isPersistedStudent) {
      setLocalQuizResults({});
    }
    onResetQuizSession?.();
    onChangeQuizIndex(0);
  };

  return (
    <section aria-labelledby="titulo-estudante" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="titulo-estudante"
            className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight"
          >
            Espaço do Estudante
          </h1>
          <p className="mt-1 text-sm text-[var(--es-muted)]">
            Pratique com quizzes das aulas liberadas e treine sinais em 3D.
          </p>
        </div>

        <div className="flex flex-col gap-1.5 min-w-[220px]">
          <label htmlFor="est-etapa" className="text-xs font-bold text-[var(--es-text)]">
            Filtrar por sua etapa
          </label>
          <select
            id="est-etapa"
            value={etapaFiltro}
            onChange={(e) => {
              setEtapaFiltro(e.target.value);
              onChangeQuizIndex(0);
              setSelectedAnswer(null);
              setShowQuizHint(false);
              setShowQuizVideo(false);
            }}
            className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
          >
            <option value="">Todas as etapas</option>
            <option value="Fundamental I">Fundamental I</option>
            <option value="Fundamental II">Fundamental II</option>
            <option value="Ensino Médio">Ensino Médio</option>
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-green-soft)] p-4 text-sm text-[var(--es-text)] space-y-1.5">
        <p>
          <strong className="text-[var(--es-green)]">Histórico contínuo e apoio docente:</strong> Seus
          acertos nos desafios, no quiz e no alfabeto em Libras ficam salvos na sua conta para que
          você retome de onde parou ao recarregar a página. Não há rankings públicos entre alunos;
          suas dúvidas registradas ajudam o professor a saber quais sinais revisar em sala.
        </p>
        {isPersistedStudent && studentProgress && (
          <p className="text-xs font-bold text-[var(--es-blue-dark)] tabular-nums">
            Resumo salvo: {studentProgress.signCorrectIds.length} acertos nos sinais ·{' '}
            {studentProgress.alphabetPracticed.length}/26 letras do alfabeto ·{' '}
            {studentProgress.quizCorrectIds.length} acertos no quiz
          </p>
        )}
      </div>

      {isTeacherPreview && (
        <div className="rounded-xl border border-[var(--es-amber)] bg-[var(--es-amber-soft)] p-4 text-xs sm:text-sm text-[var(--es-text)]">
          <strong className="text-[var(--es-amber-text)]">Pré-visualização docente:</strong> Os
          estudantes enxergam apenas os planos marcados como <em>Liberada para alunos</em> e os
          módulos autorizados na Área do Professor.
        </div>
      )}

      {unseenPlans.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--es-amber)] bg-[var(--es-amber-soft)] px-4 py-3 text-sm text-[var(--es-text)]"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <Bell className="h-4 w-4 mt-0.5 shrink-0 text-[var(--es-amber-text)]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-extrabold text-[var(--es-amber-text)]">
                {unseenPlans.length === 1
                  ? '1 nova atividade liberada pelo professor'
                  : `${unseenPlans.length} novas atividades liberadas pelo professor`}
              </p>
              <p className="text-xs text-[var(--es-text)] truncate">
                {unseenPlans
                  .slice(0, 2)
                  .map((p) => p.titulo)
                  .join(' · ')}
                {unseenPlans.length > 2 ? ` e mais ${unseenPlans.length - 2}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('atividades-liberadas')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="rounded-lg bg-[var(--es-btn-blue)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer whitespace-nowrap"
            >
              Ver agora
            </button>
            <button
              type="button"
              onClick={markAllReleasedAsSeen}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1.5 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] cursor-pointer whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Marcar como vistas</span>
            </button>
          </div>
        </div>
      )}

      {/* Bloco 1: Atividades Atribuídas + Quiz Baseado nos Vídeos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.9fr_1.15fr] items-start">
        {/* Atividades atribuídas */}
        <div
          id="atividades-liberadas"
          className="scroll-mt-24 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--es-blue)]">Trilha Autorizada da Turma</p>
              <h2 className="mt-0.5 text-lg font-extrabold text-[var(--es-blue-dark)]">
                Atividades liberadas pelo professor
              </h2>
            </div>
            {unseenPlans.length > 0 && (
              <span className="text-xs font-extrabold text-[var(--es-amber-text)] tabular-nums">
                {unseenPlans.length} {unseenPlans.length === 1 ? 'nova' : 'novas'}
              </span>
            )}
          </div>

          {atribuicoes.length === 0 ? (
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-5 text-center space-y-2">
              <Lock className="h-6 w-6 mx-auto text-[var(--es-amber-text)]" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--es-blue-dark)]">
                Nenhuma atividade liberada ainda
              </p>
              <p className="text-xs text-[var(--es-muted)] leading-relaxed">
                Seu professor precisa autorizar a atividade antes da liberação para a turma.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {atribuicoes.map((ativ) => {
                const videos = getActivityVideos(ativ);
                const isExpanded = openActivityVideoId === ativ.id;
                const isNew = isPlanHighlighted(ativ);
                const releaseLabel = formatReleaseDateLabel(ativ.updatedAtIso, ativ.criadoEm);

                return (
                  <div
                    key={ativ.id}
                    className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
                      isNew
                        ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)]/35'
                        : 'border-[var(--es-border)] bg-[var(--es-bg)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <p className="font-semibold text-[var(--es-muted)]">
                        {ativ.disciplina} <span aria-hidden="true">·</span> {ativ.etapa}{' '}
                        <span aria-hidden="true">·</span> {ativ.serie}
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        {isNew && (
                          <span className="inline-flex items-center gap-1 font-extrabold text-[var(--es-amber-text)]">
                            <Bell className="h-3 w-3" aria-hidden="true" />
                            <span>{isTeacherPreview ? 'Recente' : 'Nova'}</span>
                          </span>
                        )}
                        {releaseLabel && (
                          <span className="font-medium text-[var(--es-muted)] tabular-nums">
                            {releaseLabel}
                          </span>
                        )}
                      </div>
                    </div>
                    <h3 className="text-base font-bold text-[var(--es-blue-dark)]">{ativ.titulo}</h3>
                    <p className="text-sm text-[var(--es-muted)]">{ativ.tema}</p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          markPlanAsSeen(ativ.id);
                          handleOpenActivityGuide(ativ);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Abrir guia visual</span>
                      </button>

                      {videos.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              markPlanAsSeen(ativ.id);
                              setOpenActivityVideoId(isExpanded ? null : ativ.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Video className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isExpanded ? 'Fechar vídeo' : 'Assistir vídeo de apoio'}</span>
                          </button>

                          <a
                            href={videos[0].url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => markPlanAsSeen(ativ.id)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--es-blue-dark)] underline underline-offset-2 ml-1"
                          >
                            <span>YouTube</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </>
                      )}

                      {isNew && !isTeacherPreview && (
                        <button
                          type="button"
                          onClick={() => markPlanAsSeen(ativ.id)}
                          className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[var(--es-muted)] hover:text-[var(--es-blue-dark)] cursor-pointer whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Marcar vista</span>
                        </button>
                      )}
                    </div>

                    {isExpanded && videos.length > 0 && (
                      <div className="pt-2">
                        <YouTubeVideoCard video={videos[0]} compact defaultExpanded />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quiz Interativo Melhorado Baseado nos Vídeos */}
        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--es-green)]">
                Avaliação Formativa · Baseada nos Vídeos
              </p>
              <h2 className="mt-0.5 text-lg font-extrabold text-[var(--es-blue-dark)]">
                Quiz Interativo — Libras em Contexto
              </h2>
            </div>

            {isTeacherPreview && (
              <div
                role="group"
                aria-label="Escopo das questões do quiz"
                className="flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setQuizScope('atribuidas');
                    onChangeQuizIndex(0);
                    setSelectedAnswer(null);
                    setShowQuizHint(false);
                    setShowQuizVideo(false);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    quizScope === 'atribuidas'
                      ? 'bg-[var(--es-btn-blue)] text-white'
                      : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
                  }`}
                >
                  Apenas liberadas
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuizScope('todas');
                    onChangeQuizIndex(0);
                    setSelectedAnswer(null);
                    setShowQuizHint(false);
                    setShowQuizVideo(false);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    quizScope === 'todas'
                      ? 'bg-[var(--es-btn-blue)] text-white'
                      : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
                  }`}
                >
                  Todas ({quizzes.length})
                </button>
              </div>
            )}
          </div>

          {!activityConfig.quizLiberado && !isTeacherPreview ? (
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-6 text-center space-y-2">
              <Lock className="h-7 w-7 mx-auto text-[var(--es-amber-text)]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                Quiz aguardando liberação do professor
              </h3>
              <p className="text-xs text-[var(--es-muted)] max-w-md mx-auto leading-relaxed">
                O docente ainda não autorizou a abertura do quiz para esta turma. Assim que for
                liberado na aula, as questões aparecerão aqui.
              </p>
            </div>
          ) : (
            <>
              {currentQuiz && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
                  <span className="text-[var(--es-blue)]">
                    Questão {safeIndex + 1} de {filteredQuizzes.length} · {currentQuiz.disciplina} (
                    {currentQuiz.etapa})
                  </span>
                  <span className="text-[var(--es-green)]">
                    Acertos na sessão: {quizCorrectCount} / {quizAnsweredCount}
                  </span>
                </div>
              )}

              {!currentQuiz ? (
                <p className="text-sm text-[var(--es-muted)]">
                  Nenhuma questão disponível para as atividades liberadas até o momento.
                </p>
              ) : (
            <div className="space-y-4">
              {/* Contexto da Atividade e Vídeo Referência */}
              <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-blue-soft)] p-3.5 space-y-2">
                <p className="text-xs font-bold text-[var(--es-blue-dark)]">
                  Atividade de referência: {currentQuiz.atividadeTitulo}
                </p>
                <p className="text-xs text-[var(--es-text)] leading-relaxed">
                  {currentQuiz.contextoVideo}
                </p>
                {currentQuiz.videoApoio && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowQuizVideo((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                    >
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {showQuizVideo
                          ? 'Ocultar vídeo de referência'
                          : 'Assistir vídeo de referência antes de responder'}
                      </span>
                    </button>
                    <a
                      href={currentQuiz.videoApoio.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--es-blue-dark)] underline underline-offset-2"
                    >
                      <span>Abrir no YouTube</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>

              {showQuizVideo && currentQuiz.videoApoio && (
                <YouTubeVideoCard video={currentQuiz.videoApoio} compact defaultExpanded />
              )}

              <p className="text-sm sm:text-base font-bold text-[var(--es-text)] leading-relaxed">
                {currentQuiz.pergunta}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleQuizHint}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:underline cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{showQuizHint ? 'Ocultar dica' : 'Precisa de uma dica?'}</span>
                </button>
                {quizAnsweredCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetQuiz}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--es-muted)] hover:text-[var(--es-blue-dark)] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reiniciar quiz</span>
                  </button>
                )}
              </div>

              {showQuizHint && (
                <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-amber-soft)] p-3 text-xs text-[var(--es-text)]">
                  <strong>Dica:</strong> {currentQuiz.dica}
                </div>
              )}

              {(() => {
                const savedQuizResult = quizSessionResults[currentQuiz.id];
                const isAnswered = selectedAnswer !== null || savedQuizResult !== undefined;
                const isSavedCorrect =
                  selectedAnswer !== null
                    ? selectedAnswer === currentQuiz.correta
                    : savedQuizResult === true;

                return (
                  <>
                    {savedQuizResult !== undefined && selectedAnswer === null && (
                      <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3 py-2 text-xs font-semibold text-[var(--es-blue-dark)]">
                        Questão já respondida nesta série:{' '}
                        {savedQuizResult ? 'acerto salvo' : 'marcada para revisão'}.
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {currentQuiz.opcoes.map((opcao, idx) => {
                        const isCorrect = idx === currentQuiz.correta;
                        const isChosen = idx === selectedAnswer;

                        let stateClasses =
                          'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:border-[var(--es-blue)] hover:bg-[var(--es-blue-soft)]';
                        if (isAnswered) {
                          if (isCorrect) {
                            stateClasses =
                              'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]';
                          } else if (isChosen) {
                            stateClasses =
                              'border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] text-[var(--es-danger-text)]';
                          } else {
                            stateClasses = 'border-[var(--es-border)] bg-[var(--es-bg)] opacity-70';
                          }
                        }

                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={isAnswered}
                            onClick={() => handleSelectQuizOption(idx)}
                            className={`flex w-full items-start justify-between gap-3 rounded-lg border-2 px-4 py-3 text-left text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default ${stateClasses}`}
                          >
                            <span>{opcao}</span>
                            {isAnswered && isCorrect && (
                              <CheckCircle2 className="h-5 w-5 shrink-0" aria-label="Resposta correta" />
                            )}
                            {isAnswered && isChosen && !isCorrect && (
                              <XCircle className="h-5 w-5 shrink-0" aria-label="Resposta incorreta" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && (
                      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-green-soft)] p-4 text-sm text-[var(--es-text)] space-y-2">
                        <p className="font-extrabold text-[var(--es-green)]">
                          {isSavedCorrect
                            ? 'Correto — excelente leitura da videoaula!'
                            : 'Vamos revisar juntos com base no vídeo:'}
                        </p>
                        <p className="leading-relaxed">{currentQuiz.explicacao}</p>
                      </div>
                    )}
                  </>
                );
              })()}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--es-border)]">
                <div className="flex flex-wrap gap-1">
                  {filteredQuizzes.map((qItem, idx) => (
                    <button
                      key={qItem.id}
                      type="button"
                      aria-label={`Ir para questão ${idx + 1}`}
                      onClick={() => {
                        onChangeQuizIndex(idx);
                        setSelectedAnswer(null);
                        setShowQuizHint(false);
                        setShowQuizVideo(false);
                      }}
                      className={`h-2.5 w-5 rounded-sm transition-colors cursor-pointer ${
                        idx === safeIndex
                          ? 'bg-[var(--es-btn-blue)]'
                          : quizSessionResults[qItem.id] === true
                          ? 'bg-[var(--es-btn-green)]'
                          : quizSessionResults[qItem.id] === false
                          ? 'bg-[var(--es-danger-text)]'
                          : 'bg-[var(--es-border)]'
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Próxima questão →
                </button>
              </div>
            </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Bloco 2: Atividade Interativa com Imagens de Sinais */}
      {activityConfig.praticaSinaisLiberada || isTeacherPreview ? (
        <Suspense
          fallback={
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 text-sm font-semibold text-[var(--es-muted)]">
              Carregando atividade visual em 3D/2D...
            </div>
          }
        >
          <SignIdentificationActivity
            items={signItems}
            onProject={onProject}
            studentProgress={studentProgress}
            isPersistedStudent={isPersistedStudent}
            onRecordSignAnswer={onRecordSignAnswer}
            onRecordSignHint={onRecordSignHint}
            onMarkSignDoubt={onMarkSignDoubt}
            onChangeSignIndex={onChangeSignIndex}
            onResetSignPractice={onResetSignPractice}
            onPracticeAlphabet={onPracticeAlphabet}
            onRecordAlphabetAttempt={onRecordAlphabetAttempt}
          />
        </Suspense>
      ) : (
        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 text-center space-y-2">
          <Lock className="h-7 w-7 mx-auto text-[var(--es-amber-text)]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-[var(--es-blue-dark)]">
            Prática Visual de Sinais aguardando autorização
          </h2>
          <p className="text-sm text-[var(--es-muted)] max-w-lg mx-auto">
            O professor ainda não liberou a atividade interativa de identificação de sinais para os
            estudantes.
          </p>
        </div>
      )}
    </section>
  );
}
