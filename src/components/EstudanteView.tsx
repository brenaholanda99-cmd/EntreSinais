import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ExternalLink,
  Flag,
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
  SchoolInfo,
  SignPracticeItem,
  StudentProgressRecord,
  YouTubeVideoRef,
} from '../types/entresinais';
import {
  formatPlannedDateBr,
  getRelativeDateStatus,
  getTodayIsoDate,
  isValidIsoDate,
} from '../utils/lessonSchedule';
import { buildYouTubeWatchUrl, extractYouTubeId } from '../utils/youtube';
import { LessonSchedulePanel } from './LessonSchedulePanel';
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
  escolaInfo?: SchoolInfo;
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
  escolaInfo,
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
  const [quizReviewOnly, setQuizReviewOnly] = useState(false);
  const [quizReviewIds, setQuizReviewIds] = useState<string[]>([]);
  const [quizReviewIdx, setQuizReviewIdx] = useState(0);
  const [quizReviewPicked, setQuizReviewPicked] = useState<number | null>(null);
  const [signFocusRequest, setSignFocusRequest] = useState<{
    kind: 'desafio' | 'alfabeto' | 'revisao';
    seq: number;
  } | null>(null);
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

  const [showSchedule, setShowSchedule] = useState(false);
  const todayIso = useMemo(() => getTodayIsoDate(), []);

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

  const quizReviewCandidates = useMemo(
    () => filteredQuizzes.filter((q) => quizSessionResults[q.id] === false),
    [filteredQuizzes, quizSessionResults]
  );

  const displayedQuizzes = useMemo(() => {
    if (!quizReviewOnly) return filteredQuizzes;
    if (quizReviewIds.length === 0) return [];
    const byId = new Map(filteredQuizzes.map((q) => [q.id, q]));
    return quizReviewIds
      .map((id) => byId.get(id))
      .filter((q): q is QuizQuestion => Boolean(q));
  }, [quizReviewOnly, quizReviewIds, filteredQuizzes]);

  const safeIndex = quizReviewOnly
    ? displayedQuizzes.length > 0
      ? quizReviewIdx % displayedQuizzes.length
      : 0
    : filteredQuizzes.length > 0
      ? quizIndex % filteredQuizzes.length
      : 0;
  const currentQuiz = displayedQuizzes[safeIndex];
  const currentQuizId = currentQuiz?.id ?? null;

  useEffect(() => {
    setSelectedAnswer(null);
    setQuizReviewPicked(null);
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

  const startQuizReview = () => {
    const ids = quizReviewCandidates.map((q) => q.id);
    setQuizReviewOnly(true);
    setQuizReviewIds(ids);
    setQuizReviewIdx(0);
    setQuizReviewPicked(null);
    setSelectedAnswer(null);
    setShowQuizHint(false);
    setShowQuizVideo(false);
    document
      .getElementById('quiz-estudante-card')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const exitQuizReview = () => {
    setQuizReviewOnly(false);
    setQuizReviewIds([]);
    setQuizReviewIdx(0);
    setQuizReviewPicked(null);
    setSelectedAnswer(null);
    setShowQuizHint(false);
    setShowQuizVideo(false);
  };

  const jumpToSignArea = (kind: 'desafio' | 'alfabeto' | 'revisao') => {
    setSignFocusRequest({ kind, seq: Date.now() });
    window.setTimeout(() => {
      document
        .getElementById('pratica-sinais-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  // Summary metrics for the "Continuar de onde parei" progress panel
  const totalSignCount = signItems.length;
  const signDoneCount = useMemo(() => {
    if (!studentProgress) return 0;
    const validIds = new Set(signItems.map((it) => it.id));
    return studentProgress.signCorrectIds.filter((id) => validIds.has(id)).length;
  }, [studentProgress, signItems]);

  const signReviewCount = useMemo(() => {
    if (!studentProgress) return 0;
    const wrongSet = new Set(studentProgress.signWrongIds);
    const doubtIds = new Set(
      studentProgress.signDoubtMarks.map((mk) => mk.split('|')[0]).filter(Boolean)
    );
    return signItems.filter((it) => wrongSet.has(it.id) || doubtIds.has(it.id)).length;
  }, [studentProgress, signItems]);

  const alphabetDoneCount = studentProgress ? Math.min(26, studentProgress.alphabetPracticed.length) : 0;
  const totalQuizCount = filteredQuizzes.length;
  const quizDoneCount = useMemo(() => {
    return filteredQuizzes.filter((q) => quizSessionResults[q.id] === true).length;
  }, [filteredQuizzes, quizSessionResults]);

  const totalPendingReview = signReviewCount + quizReviewCandidates.length;

  const signPct = totalSignCount > 0 ? Math.round((signDoneCount / totalSignCount) * 100) : 0;
  const alphaPct = Math.round((alphabetDoneCount / 26) * 100);
  const quizPct = totalQuizCount > 0 ? Math.round((quizDoneCount / totalQuizCount) * 100) : 0;

  const handleSelectQuizOption = (idx: number) => {
    if (!currentQuiz) return;
    if (quizReviewOnly) {
      if (quizReviewPicked !== null) return;
      const isRight = idx === currentQuiz.correta;
      setQuizReviewPicked(idx);
      if (!isPersistedStudent) {
        setLocalQuizResults((prev) => ({
          ...prev,
          [currentQuiz.id]: isRight,
        }));
      }
      onRecordQuizAnswer?.(currentQuiz.id, isRight);
      return;
    }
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
    setQuizReviewPicked(null);
    setShowQuizHint(false);
    setShowQuizVideo(false);
    if (quizReviewOnly) {
      if (displayedQuizzes.length > 0) {
        setQuizReviewIdx((prev) => (prev + 1) % displayedQuizzes.length);
      }
      return;
    }
    if (filteredQuizzes.length > 0) {
      onChangeQuizIndex((safeIndex + 1) % filteredQuizzes.length);
    }
  };

  const handleResetQuiz = () => {
    setQuizReviewOnly(false);
    setQuizReviewIds([]);
    setQuizReviewIdx(0);
    setQuizReviewPicked(null);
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
          {escolaInfo?.nome?.trim() && (
            <p className="mt-1 text-xs font-semibold text-[var(--es-green)]">
              {escolaInfo.nome}
              {escolaInfo.rede || escolaInfo.uf
                ? ` · ${[escolaInfo.rede, escolaInfo.uf].filter(Boolean).join(' · ')}`
                : ''}
            </p>
          )}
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
              exitQuizReview();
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

      {/* Painel "Continuar de onde parei" com barras de progresso por trilha */}
      {isPersistedStudent && studentProgress ? (
        <div
          role="region"
          aria-label="Seu progresso e atalhos para continuar estudando"
          className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--es-green)]">
                Seu progresso salvo
              </p>
              <h2 className="text-base sm:text-lg font-extrabold text-[var(--es-blue-dark)]">
                Continuar de onde parei
              </h2>
            </div>

            {totalPendingReview > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (signReviewCount > 0 && (activityConfig.praticaSinaisLiberada || isTeacherPreview)) {
                    jumpToSignArea('revisao');
                  } else if (quizReviewCandidates.length > 0 && (activityConfig.quizLiberado || isTeacherPreview)) {
                    startQuizReview();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-amber)] bg-[var(--es-amber-soft)] px-3 py-1.5 text-xs font-bold text-[var(--es-amber-text)] hover:brightness-95 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Revisar {totalPendingReview}{' '}
                  {totalPendingReview === 1 ? 'erro ou dúvida' : 'erros e dúvidas'}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Trilha: Sinais 3D */}
            <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-[var(--es-blue-dark)]">Sinais em 3D</span>
                  <span className="text-[var(--es-muted)] tabular-nums">
                    {signDoneCount}/{totalSignCount} ({signPct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--es-border)]">
                  <div
                    className="h-full rounded-full bg-[var(--es-btn-blue)] transition-all duration-300"
                    style={{ width: `${signPct}%` }}
                  />
                </div>
                {signReviewCount > 0 && (
                  <p className="text-[11px] font-semibold text-[var(--es-amber-text)]">
                    {signReviewCount} {signReviewCount === 1 ? 'sinal para revisar' : 'sinais para revisar'}
                  </p>
                )}
              </div>
              {activityConfig.praticaSinaisLiberada || isTeacherPreview ? (
                <button
                  type="button"
                  onClick={() => jumpToSignArea('desafio')}
                  className="inline-flex items-center justify-between gap-1 text-xs font-bold text-[var(--es-blue)] hover:underline cursor-pointer"
                >
                  <span>
                    {signDoneCount === 0
                      ? 'Começar sinais 3D'
                      : `Continuar do sinal ${(studentProgress.lastSignIndex % Math.max(1, totalSignCount)) + 1}`}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <span className="text-[11px] text-[var(--es-muted)]">Aguardando liberação</span>
              )}
            </div>

            {/* Trilha: Alfabeto A–Z */}
            <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-[var(--es-blue-dark)]">Alfabeto A–Z</span>
                  <span className="text-[var(--es-muted)] tabular-nums">
                    {alphabetDoneCount}/26 ({alphaPct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--es-border)]">
                  <div
                    className="h-full rounded-full bg-[var(--es-btn-green)] transition-all duration-300"
                    style={{ width: `${alphaPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--es-muted)]">
                  {alphabetDoneCount === 26
                    ? 'Todas as letras praticadas!'
                    : `Faltam ${26 - alphabetDoneCount} letras`}
                </p>
              </div>
              {activityConfig.praticaSinaisLiberada || isTeacherPreview ? (
                <button
                  type="button"
                  onClick={() => jumpToSignArea('alfabeto')}
                  className="inline-flex items-center justify-between gap-1 text-xs font-bold text-[var(--es-green)] hover:underline cursor-pointer"
                >
                  <span>{alphabetDoneCount === 0 ? 'Explorar alfabeto' : 'Continuar alfabeto'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <span className="text-[11px] text-[var(--es-muted)]">Aguardando liberação</span>
              )}
            </div>

            {/* Trilha: Quiz */}
            <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-[var(--es-blue-dark)]">Quiz da turma</span>
                  <span className="text-[var(--es-muted)] tabular-nums">
                    {totalQuizCount > 0 ? `${quizDoneCount}/${totalQuizCount} (${quizPct}%)` : '—'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--es-border)]">
                  <div
                    className="h-full rounded-full bg-[var(--es-btn-blue)] transition-all duration-300"
                    style={{ width: `${quizPct}%` }}
                  />
                </div>
                {quizReviewCandidates.length > 0 && (
                  <p className="text-[11px] font-semibold text-[var(--es-amber-text)]">
                    {quizReviewCandidates.length}{' '}
                    {quizReviewCandidates.length === 1 ? 'questão para revisar' : 'questões para revisar'}
                  </p>
                )}
              </div>
              {activityConfig.quizLiberado || isTeacherPreview ? (
                <button
                  type="button"
                  onClick={() =>
                    quizReviewCandidates.length > 0
                      ? startQuizReview()
                      : document
                          .getElementById('quiz-estudante-card')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="inline-flex items-center justify-between gap-1 text-xs font-bold text-[var(--es-blue)] hover:underline cursor-pointer"
                >
                  <span>
                    {quizReviewCandidates.length > 0
                      ? 'Revisar erros do quiz'
                      : totalQuizCount === 0
                        ? 'Sem questões liberadas'
                        : 'Ir para o quiz'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <span className="text-[11px] text-[var(--es-muted)]">Aguardando liberação</span>
              )}
            </div>
          </div>

          <p className="text-[11px] text-[var(--es-muted)]">
            Sem rankings públicos entre alunos: suas dúvidas e acertos ficam salvos apenas para
            orientar sua revisão e apoiar o professor em sala.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-green-soft)] px-4 py-3 text-xs sm:text-sm text-[var(--es-text)]">
          <strong className="text-[var(--es-green)]">Apoio sem ranking público:</strong> Os acertos
          e dúvidas dos estudantes ficam salvos na conta de cada aluno para retomar de onde parou e
          ajudar o docente a planejar revisões.
        </div>
      )}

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

          {(() => {
            const scheduled = atribuicoes.filter((a) => isValidIsoDate(a.dataPrevista));
            if (scheduled.length === 0) return null;
            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[var(--es-blue-dark)] tabular-nums">
                    <CalendarDays className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {scheduled.length}{' '}
                      {scheduled.length === 1
                        ? 'aula com data prevista no calendário'
                        : 'aulas com data prevista no calendário'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSchedule((prev) => !prev)}
                    aria-expanded={showSchedule}
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1 font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-bg)] cursor-pointer whitespace-nowrap"
                  >
                    {showSchedule ? 'Ocultar calendário' : 'Ver calendário'}
                  </button>
                </div>
                {showSchedule && (
                  <LessonSchedulePanel
                    plans={atribuicoes}
                    mode="student"
                    onOpenStudentPlan={(plan) => {
                      markPlanAsSeen(plan.id);
                      handleOpenActivityGuide(plan);
                    }}
                  />
                )}
              </div>
            );
          })()}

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
                    {isValidIsoDate(ativ.dataPrevista) && (() => {
                      const rel = getRelativeDateStatus(ativ.dataPrevista!, todayIso);
                      return (
                        <p>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                              rel.bucket === 'hoje'
                                ? 'bg-[var(--es-amber)] text-[#0D2136]'
                                : rel.bucket === 'proxima'
                                  ? 'bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                                  : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-muted)]'
                            }`}
                          >
                            <CalendarDays className="h-3 w-3" aria-hidden="true" />
                            <span>Prevista: {formatPlannedDateBr(ativ.dataPrevista)}</span>
                            <span>· {rel.label}</span>
                          </span>
                        </p>
                      );
                    })()}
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
        <div
          id="quiz-estudante-card"
          className="scroll-mt-24 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4"
        >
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
                    exitQuizReview();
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
                    exitQuizReview();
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
              {(quizReviewCandidates.length > 0 || quizReviewOnly) && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--es-amber)] bg-[var(--es-amber-soft)] px-3 py-2 text-xs">
                  <span className="text-[var(--es-text)]">
                    {quizReviewOnly
                      ? `Modo revisão: ${displayedQuizzes.length} ${
                          displayedQuizzes.length === 1 ? 'questão' : 'questões'
                        }`
                      : `${quizReviewCandidates.length} ${
                          quizReviewCandidates.length === 1
                            ? 'questão marcada para revisão'
                            : 'questões marcadas para revisão'
                        }`}
                  </span>
                  <button
                    type="button"
                    onClick={quizReviewOnly ? exitQuizReview : startQuizReview}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold cursor-pointer whitespace-nowrap ${
                      quizReviewOnly
                        ? 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)]'
                        : 'bg-[var(--es-btn-blue)] text-white hover:bg-[var(--es-btn-blue-hover)]'
                    }`}
                  >
                    {quizReviewOnly
                      ? 'Voltar ao quiz completo'
                      : `Revisar erros (${quizReviewCandidates.length})`}
                  </button>
                </div>
              )}

              {currentQuiz && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
                  <span className="text-[var(--es-blue)]">
                    {quizReviewOnly ? 'Revisão' : 'Questão'} {safeIndex + 1} de{' '}
                    {displayedQuizzes.length} · {currentQuiz.disciplina} ({currentQuiz.etapa})
                  </span>
                  <span className="text-[var(--es-green)]">
                    Acertos na sessão: {quizCorrectCount} / {quizAnsweredCount}
                  </span>
                </div>
              )}

              {!currentQuiz ? (
                <p className="text-sm text-[var(--es-muted)]">
                  {quizReviewOnly
                    ? 'Nenhuma questão errada para revisar no momento!'
                    : 'Nenhuma questão disponível para as atividades liberadas até o momento.'}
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
                const activeChosen = quizReviewOnly ? quizReviewPicked : selectedAnswer;
                const isAnswered = quizReviewOnly
                  ? quizReviewPicked !== null
                  : selectedAnswer !== null || savedQuizResult !== undefined;
                const isSavedCorrect =
                  activeChosen !== null
                    ? activeChosen === currentQuiz.correta
                    : savedQuizResult === true;

                return (
                  <>
                    {!quizReviewOnly && savedQuizResult !== undefined && selectedAnswer === null && (
                      <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3 py-2 text-xs font-semibold text-[var(--es-blue-dark)]">
                        Questão já respondida nesta série:{' '}
                        {savedQuizResult ? 'acerto salvo' : 'marcada para revisão'}.
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {currentQuiz.opcoes.map((opcao, idx) => {
                        const isCorrect = idx === currentQuiz.correta;
                        const isChosen = idx === activeChosen;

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
                  {displayedQuizzes.map((qItem, idx) => (
                    <button
                      key={qItem.id}
                      type="button"
                      aria-label={`Ir para ${quizReviewOnly ? 'revisão' : 'questão'} ${idx + 1}`}
                      onClick={() => {
                        if (quizReviewOnly) {
                          setQuizReviewIdx(idx);
                        } else {
                          onChangeQuizIndex(idx);
                        }
                        setSelectedAnswer(null);
                        setQuizReviewPicked(null);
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
                  {quizReviewOnly ? 'Próxima da revisão →' : 'Próxima questão →'}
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
            focusRequest={signFocusRequest}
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
