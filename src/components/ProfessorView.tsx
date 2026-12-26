import { useCallback, useEffect, useMemo, useState } from 'react';
import { handleTabListKeyDown } from '../utils/tablistKeyboard';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FilterX,
  Flag,
  Lock,
  MonitorPlay,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  Video,
} from 'lucide-react';
import { LIBRAS_ALPHABET_ENTRIES } from '../data/alphabetData';
import type {
  ActivityAccessConfig,
  LessonPlan,
  LibraryItem,
  ProjectionPayload,
  QuizQuestion,
  SchoolInfo,
  SchoolStage,
  SignPracticeItem,
  StudentProgressRecord,
  TeacherProfile,
  YouTubeVideoRef,
} from '../types/entresinais';
import { buildCohortCsv, downloadBlobFile, slugifyFilename } from '../utils/exportHelpers';
import {
  formatPlannedDateBr,
  getRelativeDateStatus,
  getTodayIsoDate,
  isValidIsoDate,
  sortPlansBySchedule,
} from '../utils/lessonSchedule';
import { buildYouTubeWatchUrl, extractYouTubeId } from '../utils/youtube';
import { ConfirmDialog } from './ConfirmDialog';
import { LessonSchedulePanel } from './LessonSchedulePanel';
import { ProfessorPrintSheet, type PrintTarget } from './ProfessorPrintSheet';
import { StudentDetailModal } from './StudentDetailModal';
import { YouTubeVideoCard } from './YouTubeVideoCard';

interface ProfessorViewProps {
  planos: LessonPlan[];
  libraryItems: LibraryItem[];
  favoriteLibraryIds?: string[];
  customVideosMap: Record<string, YouTubeVideoRef[]>;
  profConta: TeacherProfile;
  escolaInfo?: SchoolInfo;
  activityConfig: ActivityAccessConfig;
  draftFromLibrary: LibraryItem | null;
  studentProgressList?: StudentProgressRecord[];
  quizzes?: QuizQuestion[];
  signItems?: SignPracticeItem[];
  onRefreshStudentProgress?: () => Promise<void> | void;
  onClearDraft: () => void;
  onSavePlan: (plan: LessonPlan, isEdit: boolean) => Promise<boolean | void> | void;
  onTogglePlanAuthorization: (planId: string, liberada: boolean) => Promise<boolean | void> | void;
  onDeletePlan: (id: string) => Promise<boolean | void> | void;
  onUpdateActivityConfig: (config: ActivityAccessConfig) => Promise<boolean | void> | void;
  onSeedExamples: () => Promise<boolean | void>;
  onSaveProfile: (profile: TeacherProfile) => void;
  onProject: (payload: ProjectionPayload) => void;
  onNotify: (msg: string) => void;
}

type ProfTab = 'planos' | 'calendario' | 'desempenho' | 'editor' | 'conta';
type AttentionFilter = 'all' | 'duvidas' | 'erros_ou_duvidas';
type StudentSortOption = 'dificuldades' | 'menor_acerto' | 'maior_acerto' | 'nome' | 'recente';

const NO_TURMA_FILTER_VALUE = '__sem_turma__';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getStudentOverallAccuracy(sp: StudentProgressRecord): number | null {
  const totalCorrect = sp.signCorrectIds.length + sp.quizCorrectIds.length;
  const totalAnswers =
    totalCorrect + sp.signWrongIds.length + sp.quizWrongIds.length;
  return totalAnswers > 0 ? totalCorrect / totalAnswers : null;
}

function getStudentDifficultyScore(sp: StudentProgressRecord): number {
  return sp.signDoubtMarks.length * 2 + sp.signErrorEvents.length + sp.quizErrorIds.length;
}

function hasStudentErrorsOrDoubts(sp: StudentProgressRecord): boolean {
  return (
    sp.signDoubtMarks.length > 0 ||
    sp.signErrorEvents.length > 0 ||
    sp.signWrongIds.length > 0 ||
    sp.quizErrorIds.length > 0 ||
    sp.quizWrongIds.length > 0
  );
}

export function ProfessorView({
  planos,
  libraryItems,
  favoriteLibraryIds = [],
  customVideosMap,
  profConta,
  escolaInfo,
  activityConfig,
  draftFromLibrary,
  studentProgressList = [],
  quizzes = [],
  signItems = [],
  onRefreshStudentProgress,
  onClearDraft,
  onSavePlan,
  onTogglePlanAuthorization,
  onDeletePlan,
  onUpdateActivityConfig,
  onSeedExamples,
  onSaveProfile,
  onProject,
  onNotify,
}: ProfessorViewProps) {
  const [activeTab, setActiveTab] = useState<ProfTab>('planos');
  const [refreshingProgress, setRefreshingProgress] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [turmaFilter, setTurmaFilter] = useState('all');
  const [etapaFilter, setEtapaFilter] = useState('all');
  const [attentionFilter, setAttentionFilter] = useState<AttentionFilter>('all');
  const [studentSort, setStudentSort] = useState<StudentSortOption>('dificuldades');
  const [selectedStudentUid, setSelectedStudentUid] = useState<string | null>(null);
  const [planSearch, setPlanSearch] = useState('');
  const [planDisciplinaFilter, setPlanDisciplinaFilter] = useState('all');
  const [planEtapaFilter, setPlanEtapaFilter] = useState('all');
  const [planStatusFilter, setPlanStatusFilter] = useState<'all' | 'liberada' | 'bloqueada'>('all');
  const [planSortOrder, setPlanSortOrder] = useState<'padrao' | 'data'>('padrao');
  const [planPendingDelete, setPlanPendingDelete] = useState<LessonPlan | null>(null);
  const [deletingPlan, setDeletingPlan] = useState(false);
  const [printTarget, setPrintTarget] = useState<PrintTarget | null>(null);
  const [editingId, setEditingId] = useState('');
  const [titulo, setTitulo] = useState('');
  const [disciplina, setDisciplina] = useState('Português');
  const [etapa, setEtapa] = useState<SchoolStage>('Fundamental I');
  const [serie, setSerie] = useState('');
  const [tema, setTema] = useState('');
  const [dataPrevista, setDataPrevista] = useState('');
  const [objetivos, setObjetivos] = useState('');
  const [roteiro, setRoteiro] = useState('');
  const [recursoId, setRecursoId] = useState('');
  const [videoUrlCustom, setVideoUrlCustom] = useState('');
  const [videoTituloCustom, setVideoTituloCustom] = useState('');
  const [liberadaParaAlunos, setLiberadaParaAlunos] = useState(false);
  const [expandedPlanVideos, setExpandedPlanVideos] = useState<Record<string, boolean>>({});
  const [savingPlan, setSavingPlan] = useState(false);
  const [seedingExamples, setSeedingExamples] = useState(false);

  const [profNome, setProfNome] = useState(profConta.nome);
  const [profEscola, setProfEscola] = useState(profConta.escola);
  const [profArea, setProfArea] = useState(profConta.area);

  useEffect(() => {
    setProfNome(profConta.nome);
    setProfEscola(profConta.escola);
    setProfArea(profConta.area);
  }, [profConta]);

  useEffect(() => {
    if (draftFromLibrary) {
      setEditingId('');
      setTitulo(`Aula: ${draftFromLibrary.titulo}`);
      setDisciplina(
        ['Português', 'Matemática', 'Ciências', 'História', 'Geografia'].includes(
          draftFromLibrary.categoria
        )
          ? draftFromLibrary.categoria
          : 'Interdisciplinar'
      );
      setEtapa(draftFromLibrary.etapa);
      setSerie('');
      setTema(draftFromLibrary.contexto);
      setDataPrevista('');
      setObjetivos(draftFromLibrary.praticaAula);
      setRoteiro(draftFromLibrary.roteiroProjecao.join('\n'));
      setRecursoId(draftFromLibrary.id);
      setVideoUrlCustom('');
      setVideoTituloCustom('');
      setLiberadaParaAlunos(false);
      setActiveTab('editor');
      onClearDraft();
    }
  }, [draftFromLibrary, onClearDraft]);

  const getPlanVideos = (plan: LessonPlan): YouTubeVideoRef[] => {
    const videos: YouTubeVideoRef[] = [];
    const lib = libraryItems.find((i) => i.id === plan.recursoId);
    if (lib) {
      videos.push(...lib.videos, ...(customVideosMap[lib.id] || []));
    }
    if (plan.videoUrlCustom) {
      const customId = extractYouTubeId(plan.videoUrlCustom);
      if (customId) {
        videos.unshift({
          id: customId,
          titulo: plan.videoTituloCustom || `Vídeo complementar — ${plan.titulo}`,
          canal: 'Vídeo vinculado ao plano',
          url: buildYouTubeWatchUrl(customId),
          dicaAplicacao:
            'Vídeo do YouTube selecionado pelo docente para apoiar a condução desta aula.',
          isCustom: true,
        });
      }
    }
    return videos;
  };

  const handleOpenNew = () => {
    setEditingId('');
    setTitulo('');
    setDisciplina('Português');
    setEtapa('Fundamental I');
    setSerie('');
    setTema('');
    setDataPrevista('');
    setObjetivos('');
    setRoteiro('');
    setRecursoId('');
    setVideoUrlCustom('');
    setVideoTituloCustom('');
    setLiberadaParaAlunos(false);
    setActiveTab('editor');
  };

  const handleEditPlan = (plan: LessonPlan) => {
    setEditingId(plan.id);
    setTitulo(plan.titulo);
    setDisciplina(plan.disciplina);
    setEtapa(plan.etapa);
    setSerie(plan.serie);
    setTema(plan.tema);
    setDataPrevista(isValidIsoDate(plan.dataPrevista) ? plan.dataPrevista : '');
    setObjetivos(plan.objetivos);
    setRoteiro(plan.roteiro);
    setRecursoId(plan.recursoId || '');
    setVideoUrlCustom(plan.videoUrlCustom || '');
    setVideoTituloCustom(plan.videoTituloCustom || '');
    setLiberadaParaAlunos(Boolean(plan.liberadaParaAlunos));
    setActiveTab('editor');
  };

  const handleDuplicatePlan = (plan: LessonPlan) => {
    setEditingId('');
    const copyTitle = plan.titulo.toLowerCase().startsWith('cópia de ')
      ? plan.titulo
      : `Cópia de ${plan.titulo}`;
    setTitulo(copyTitle);
    setDisciplina(plan.disciplina);
    setEtapa(plan.etapa);
    setSerie(plan.serie);
    setTema(plan.tema);
    setDataPrevista('');
    setObjetivos(plan.objetivos);
    setRoteiro(plan.roteiro);
    setRecursoId(plan.recursoId || '');
    setVideoUrlCustom(plan.videoUrlCustom || '');
    setVideoTituloCustom(plan.videoTituloCustom || '');
    setLiberadaParaAlunos(false);
    setActiveTab('editor');
    onNotify('Cópia carregada no editor (salva como bloqueada e sem data até você revisar).');
  };

  const handleConfirmDeletePlan = async () => {
    if (!planPendingDelete || deletingPlan) return;
    setDeletingPlan(true);
    try {
      await onDeletePlan(planPendingDelete.id);
      setPlanPendingDelete(null);
    } finally {
      setDeletingPlan(false);
    }
  };

  const planDisciplinaOptions = useMemo(() => {
    const items = new Set<string>();
    for (const p of planos) {
      if (p.disciplina) items.add(p.disciplina);
    }
    return Array.from(items).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [planos]);

  const planEtapaOptions = useMemo(() => {
    const items = new Set<string>();
    for (const p of planos) {
      if (p.etapa) items.add(p.etapa);
    }
    return Array.from(items).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [planos]);

  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const scheduledPlanCount = useMemo(
    () => planos.filter((p) => isValidIsoDate(p.dataPrevista)).length,
    [planos]
  );

  const filteredPlanos = useMemo(() => {
    const q = normalizeSearchText(planSearch);
    const list = planos.filter((p) => {
      if (planDisciplinaFilter !== 'all' && p.disciplina !== planDisciplinaFilter) return false;
      if (planEtapaFilter !== 'all' && p.etapa !== planEtapaFilter) return false;
      if (planStatusFilter === 'liberada' && !p.liberadaParaAlunos) return false;
      if (planStatusFilter === 'bloqueada' && p.liberadaParaAlunos) return false;
      if (q) {
        const match =
          normalizeSearchText(p.titulo).includes(q) ||
          normalizeSearchText(p.tema).includes(q) ||
          normalizeSearchText(p.disciplina).includes(q) ||
          normalizeSearchText(p.serie).includes(q) ||
          normalizeSearchText(p.objetivos).includes(q);
        if (!match) return false;
      }
      return true;
    });
    return planSortOrder === 'data' ? sortPlansBySchedule(list) : list;
  }, [planos, planSearch, planDisciplinaFilter, planEtapaFilter, planStatusFilter, planSortOrder]);

  const hasPlanFilters =
    planSearch.trim() !== '' ||
    planDisciplinaFilter !== 'all' ||
    planEtapaFilter !== 'all' ||
    planStatusFilter !== 'all' ||
    planSortOrder !== 'padrao';

  const handleClearPlanFilters = () => {
    setPlanSearch('');
    setPlanDisciplinaFilter('all');
    setPlanEtapaFilter('all');
    setPlanStatusFilter('all');
    setPlanSortOrder('padrao');
  };

  const handleSubmitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPlan) return;
    if (videoUrlCustom.trim() && !extractYouTubeId(videoUrlCustom)) {
      onNotify('O link do YouTube informado parece inválido. Verifique a URL.');
      return;
    }

    const generatedId = `plano-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const normalizedDate = isValidIsoDate(dataPrevista) ? dataPrevista : undefined;
    const plan: LessonPlan = {
      id: editingId || generatedId,
      titulo: titulo.trim(),
      disciplina,
      etapa,
      serie: serie.trim(),
      tema: tema.trim(),
      objetivos: objetivos.trim(),
      roteiro: roteiro.trim(),
      recursoId,
      videoUrlCustom: videoUrlCustom.trim() || undefined,
      videoTituloCustom: videoTituloCustom.trim() || undefined,
      dataPrevista: normalizedDate,
      criadoEm: new Date().toLocaleDateString('pt-BR'),
      liberadaParaAlunos,
      autorizadoPor: liberadaParaAlunos ? profConta.nome : '',
    };

    setSavingPlan(true);
    try {
      const ok = await onSavePlan(plan, Boolean(editingId));
      if (ok !== false) {
        setActiveTab('planos');
      }
    } finally {
      setSavingPlan(false);
    }
  };

  const handleExportTxt = (plan: LessonPlan) => {
    const rec = libraryItems.find((r) => r.id === plan.recursoId);
    const videos = getPlanVideos(plan);
    const videoLines = videos.length
      ? ['VÍDEOS DO YOUTUBE DE APOIO:', ...videos.map((v) => `- ${v.titulo} (${v.canal}): ${v.url}`)].join(
          '\n'
        )
      : '';

    const content = [
      'ENTRESINAIS — PLANO DE AULA INCLUSIVO (LIBRAS NAS DISCIPLINAS)',
      '================================================================',
      `Título: ${plan.titulo}`,
      `Docente: ${profConta.nome} | Instituição: ${escolaInfo?.nome?.trim() || profConta.escola}${
        escolaInfo?.rede || escolaInfo?.uf
          ? ` (${[escolaInfo?.rede, escolaInfo?.uf].filter(Boolean).join(' · ')})`
          : ''
      }`,
      `Disciplina: ${plan.disciplina} | Etapa: ${plan.etapa} (${plan.serie})`,
      isValidIsoDate(plan.dataPrevista)
        ? `Data prevista de aplicação: ${formatPlannedDateBr(plan.dataPrevista)}`
        : '',
      `Tema: ${plan.tema}`,
      '',
      'OBJETIVOS PEDAGÓGICOS E LINGUÍSTICOS:',
      plan.objetivos,
      '',
      'ROTEIRO EM SALA DE AULA:',
      plan.roteiro,
      '',
      rec
        ? `MATERIAL DA BIBLIOTECA VINCULADO:\n${rec.titulo}\nGramática da Libras: ${rec.gramaticaLibras}`
        : '',
      '',
      videoLines,
    ]
      .filter(Boolean)
      .join('\n');

    const safeSlug = slugifyFilename(plan.disciplina, 'plano');
    downloadBlobFile(
      `plano-entresinais-${safeSlug}.txt`,
      content,
      'text/plain;charset=utf-8'
    );
    onNotify('Plano exportado em arquivo .txt com links do YouTube!');
  };

  useEffect(() => {
    if (!printTarget) return;
    document.body.classList.add('print-sheet-active');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove('print-sheet-active');
    };
  }, [printTarget]);

  const handlePrintPlan = (plan: LessonPlan) => {
    const linkedResource = libraryItems.find((r) => r.id === plan.recursoId);
    const videos = getPlanVideos(plan);
    setPrintTarget({ type: 'plan', plan, linkedResource, videos });
  };

  const handleExportCohortCsv = () => {
    if (filteredStudents.length === 0) {
      onNotify('Nenhum estudante no recorte atual para exportar.');
      return;
    }
    const csv = buildCohortCsv(filteredStudents);
    const turmaSlug =
      turmaFilter === 'all'
        ? 'todas-turmas'
        : turmaFilter === NO_TURMA_FILTER_VALUE
          ? 'sem-turma'
          : slugifyFilename(turmaFilter, 'turma');
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadBlobFile(
      `relatorio-entresinais-${turmaSlug}-${dateStamp}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    onNotify(
      `Planilha CSV exportada com ${filteredStudents.length} estudante(s) do filtro atual.`
    );
  };

  const handlePrintReport = () => {
    if (filteredStudents.length === 0) {
      onNotify('Nenhum estudante no recorte atual para imprimir.');
      return;
    }
    const turmaLabel =
      turmaFilter === 'all'
        ? 'Todas as turmas'
        : turmaFilter === NO_TURMA_FILTER_VALUE
          ? 'Sem turma'
          : turmaFilter;
    const etapaLabel = etapaFilter === 'all' ? 'Todas as etapas' : etapaFilter;
    const attentionLabel =
      attentionFilter === 'duvidas'
        ? 'Com dúvidas marcadas'
        : attentionFilter === 'erros_ou_duvidas'
          ? 'Com erros ou dúvidas'
          : 'Todos os estudantes';
    const searchLabel = studentSearch.trim() ? ` · Busca: "${studentSearch.trim()}"` : '';

    setPrintTarget({
      type: 'report',
      students: filteredStudents,
      summary: {
        totalStudents: analytics.totalStudents,
        totalSignCorrect: analytics.totalSignCorrect,
        totalSignAnswers: analytics.totalSignAnswers,
        signAccuracyPct: analytics.signAccuracyPct,
        totalQuizCorrect: analytics.totalQuizCorrect,
        totalQuizAnswers: analytics.totalQuizAnswers,
        quizAccuracyPct: analytics.quizAccuracyPct,
        totalDoubtMarks: analytics.totalDoubtMarks,
        signRankings: analytics.signRankings,
        quizRankings: analytics.quizRankings,
      },
      filterLabel: `${turmaLabel} · ${etapaLabel} · ${attentionLabel}${searchLabel}`,
    });
  };

  const handleProjectPlan = (plan: LessonPlan) => {
    const etapas = plan.roteiro
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    onProject({
      titulo: plan.titulo,
      meta: `${plan.disciplina} · ${plan.etapa} (${plan.serie})`,
      slides: [`Tema da aula:\n${plan.tema}\n\nObjetivos:\n${plan.objetivos}`, ...etapas],
      videos: getPlanVideos(plan),
    });
  };

  const parsedCustomId = videoUrlCustom.trim() ? extractYouTubeId(videoUrlCustom) : null;

  const allSignCatalog = useMemo(() => {
    const map = new Map<string, SignPracticeItem>();
    for (const s of signItems) map.set(s.id, s);
    for (const entry of LIBRAS_ALPHABET_ENTRIES) map.set(entry.id, entry.item);
    return map;
  }, [signItems]);

  const resolveSignStageLabel = useCallback(
    (rawEvent: string): { key: string; title: string; stageLabel: string } => {
      const [itemId, etapaRaw] = rawEvent.split('|');
      const found = allSignCatalog.get(itemId);
      const baseTitle = found ? found.sinalNome : itemId;
      const stageNum =
        etapaRaw && etapaRaw.startsWith('etapa-') ? Number(etapaRaw.replace('etapa-', '')) : 1;
      const stepObj = found?.etapasMovimento?.[Math.max(0, stageNum - 1)];
      const stageLabel = stepObj ? stepObj.labelCompleta : etapaRaw ? `Etapa ${stageNum}` : 'Geral';
      return {
        key: rawEvent,
        title: baseTitle,
        stageLabel,
      };
    },
    [allSignCatalog]
  );

  const turmaOptions = useMemo(() => {
    const names = new Set<string>();
    let hasEmpty = false;
    for (const sp of studentProgressList) {
      const trimmed = sp.turmaNome.trim();
      if (trimmed) names.add(trimmed);
      else hasEmpty = true;
    }
    const sorted = Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return { sorted, hasEmpty };
  }, [studentProgressList]);

  const etapaOptions = useMemo(() => {
    const stages = new Set<string>();
    for (const sp of studentProgressList) {
      if (sp.etapa) stages.add(sp.etapa);
    }
    return Array.from(stages).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [studentProgressList]);

  const baseFilteredStudents = useMemo(() => {
    const query = normalizeSearchText(studentSearch);
    return studentProgressList.filter((sp) => {
      if (turmaFilter === NO_TURMA_FILTER_VALUE) {
        if (sp.turmaNome.trim() !== '') return false;
      } else if (turmaFilter !== 'all' && sp.turmaNome.trim() !== turmaFilter) {
        return false;
      }

      if (etapaFilter !== 'all' && sp.etapa !== etapaFilter) {
        return false;
      }

      if (query) {
        const nameMatch = normalizeSearchText(sp.displayName).includes(query);
        const turmaMatch = normalizeSearchText(sp.turmaNome || '').includes(query);
        if (!nameMatch && !turmaMatch) return false;
      }

      return true;
    });
  }, [studentProgressList, turmaFilter, etapaFilter, studentSearch]);

  const attentionCounts = useMemo(() => {
    let comDuvidas = 0;
    let comErrosOuDuvidas = 0;
    for (const sp of baseFilteredStudents) {
      if (sp.signDoubtMarks.length > 0) comDuvidas += 1;
      if (hasStudentErrorsOrDoubts(sp)) comErrosOuDuvidas += 1;
    }
    return {
      todos: baseFilteredStudents.length,
      comDuvidas,
      comErrosOuDuvidas,
    };
  }, [baseFilteredStudents]);

  const filteredStudents = useMemo(() => {
    const filtered = baseFilteredStudents.filter((sp) => {
      if (attentionFilter === 'duvidas') return sp.signDoubtMarks.length > 0;
      if (attentionFilter === 'erros_ou_duvidas') return hasStudentErrorsOrDoubts(sp);
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (studentSort === 'nome') {
        return a.displayName.localeCompare(b.displayName, 'pt-BR');
      }
      if (studentSort === 'recente') {
        const ta = a.updatedAtIso ? Date.parse(a.updatedAtIso) : 0;
        const tb = b.updatedAtIso ? Date.parse(b.updatedAtIso) : 0;
        return tb - ta || a.displayName.localeCompare(b.displayName, 'pt-BR');
      }
      if (studentSort === 'menor_acerto' || studentSort === 'maior_acerto') {
        const accA = getStudentOverallAccuracy(a);
        const accB = getStudentOverallAccuracy(b);
        if (accA === null && accB === null) {
          return a.displayName.localeCompare(b.displayName, 'pt-BR');
        }
        if (accA === null) return 1;
        if (accB === null) return -1;
        const diff = studentSort === 'menor_acerto' ? accA - accB : accB - accA;
        return diff !== 0 ? diff : a.displayName.localeCompare(b.displayName, 'pt-BR');
      }
      // 'dificuldades' (padrão)
      const diffScore = getStudentDifficultyScore(b) - getStudentDifficultyScore(a);
      return diffScore !== 0 ? diffScore : a.displayName.localeCompare(b.displayName, 'pt-BR');
    });

    return sorted;
  }, [baseFilteredStudents, attentionFilter, studentSort]);

  const hasActiveFilters =
    turmaFilter !== 'all' ||
    etapaFilter !== 'all' ||
    studentSearch.trim() !== '' ||
    attentionFilter !== 'all';

  const handleClearStudentFilters = () => {
    setTurmaFilter('all');
    setEtapaFilter('all');
    setStudentSearch('');
    setAttentionFilter('all');
  };

  const selectedStudent = useMemo(
    () =>
      selectedStudentUid
        ? studentProgressList.find((sp) => sp.uid === selectedStudentUid) || null
        : null,
    [studentProgressList, selectedStudentUid]
  );

  const analytics = useMemo(() => {
    const quizCatalog = new Map<string, QuizQuestion>();
    for (const q of quizzes) quizCatalog.set(q.id, q);

    interface SignDoubtRow {
      key: string;
      title: string;
      stageLabel: string;
      errors: number;
      doubts: number;
      hints: number;
      studentUids: Set<string>;
    }

    const signMap = new Map<string, SignDoubtRow>();
    const ensureSignRow = (key: string): SignDoubtRow => {
      const existing = signMap.get(key);
      if (existing) return existing;
      const resolved = resolveSignStageLabel(key);
      const row: SignDoubtRow = {
        key,
        title: resolved.title,
        stageLabel: resolved.stageLabel,
        errors: 0,
        doubts: 0,
        hints: 0,
        studentUids: new Set(),
      };
      signMap.set(key, row);
      return row;
    };

    interface QuizDoubtRow {
      id: string;
      title: string;
      meta: string;
      errors: number;
      hints: number;
      studentUids: Set<string>;
    }

    const quizMap = new Map<string, QuizDoubtRow>();
    const ensureQuizRow = (id: string): QuizDoubtRow => {
      const existing = quizMap.get(id);
      if (existing) return existing;
      const q = quizCatalog.get(id);
      const row: QuizDoubtRow = {
        id,
        title: q ? q.pergunta : id,
        meta: q ? `${q.disciplina} · ${q.etapa}` : 'Quiz',
        errors: 0,
        hints: 0,
        studentUids: new Set(),
      };
      quizMap.set(id, row);
      return row;
    };

    let totalSignCorrect = 0;
    let totalSignWrong = 0;
    let totalQuizCorrect = 0;
    let totalQuizWrong = 0;
    let totalDoubtMarks = 0;

    for (const sp of filteredStudents) {
      totalSignCorrect += sp.signCorrectIds.length;
      totalSignWrong += sp.signWrongIds.length;
      totalQuizCorrect += sp.quizCorrectIds.length;
      totalQuizWrong += sp.quizWrongIds.length;
      totalDoubtMarks += sp.signDoubtMarks.length;

      for (const ev of sp.signErrorEvents) {
        const row = ensureSignRow(ev);
        row.errors += 1;
        row.studentUids.add(sp.uid);
      }
      for (const mk of sp.signDoubtMarks) {
        const row = ensureSignRow(mk);
        row.doubts += 1;
        row.studentUids.add(sp.uid);
      }
      for (const hintId of sp.signHintIds) {
        const row = ensureSignRow(`${hintId}|etapa-1`);
        row.hints += 1;
        row.studentUids.add(sp.uid);
      }
      for (const qErrId of sp.quizErrorIds) {
        const row = ensureQuizRow(qErrId);
        row.errors += 1;
        row.studentUids.add(sp.uid);
      }
      for (const qHintId of sp.quizHintIds) {
        const row = ensureQuizRow(qHintId);
        row.hints += 1;
        row.studentUids.add(sp.uid);
      }
    }

    const signRankings = Array.from(signMap.values())
      .map((r) => ({ ...r, impactedCount: r.studentUids.size }))
      .sort((a, b) => b.doubts * 2 + b.errors + b.hints - (a.doubts * 2 + a.errors + a.hints));

    const quizRankings = Array.from(quizMap.values())
      .map((r) => ({ ...r, impactedCount: r.studentUids.size }))
      .sort((a, b) => b.errors * 2 + b.hints - (a.errors * 2 + a.hints));

    const totalSignAnswers = totalSignCorrect + totalSignWrong;
    const totalQuizAnswers = totalQuizCorrect + totalQuizWrong;

    return {
      totalStudents: filteredStudents.length,
      totalSignCorrect,
      totalSignAnswers,
      signAccuracyPct:
        totalSignAnswers > 0 ? Math.round((totalSignCorrect / totalSignAnswers) * 100) : null,
      totalQuizCorrect,
      totalQuizAnswers,
      quizAccuracyPct:
        totalQuizAnswers > 0 ? Math.round((totalQuizCorrect / totalQuizAnswers) * 100) : null,
      totalDoubtMarks,
      signRankings,
      quizRankings,
      resolveSignStageLabel,
    };
  }, [filteredStudents, quizzes, resolveSignStageLabel]);

  return (
    <>
    <section aria-labelledby="titulo-professor" className="print-hide-on-sheet space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="titulo-professor"
            className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight"
          >
            Área do Professor
          </h1>
          <p className="mt-1 text-sm text-[var(--es-muted)]">
            Gerencie planos de aula, vincule vídeos e projete roteiros em tela cheia.
          </p>
        </div>
        <p className="text-xs font-semibold text-[var(--es-green)]">
          Docente: {profConta.nome} · {escolaInfo?.nome?.trim() || profConta.escola}
          {escolaInfo?.uf ? ` (${escolaInfo.uf})` : ''}
        </p>
      </div>

      {/* Controle Docente de Liberação para Alunos */}
      <div
        aria-label="Autorização prévia de acesso aos estudantes"
        className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] px-3.5 py-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--es-blue-dark)] mr-1">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--es-green)]" aria-hidden="true" />
            <span>Liberado aos alunos:</span>
          </span>

          <button
            type="button"
            aria-pressed={activityConfig.quizLiberado}
            title="Liberar ou bloquear o Quiz das aulas liberadas para estudantes"
            onClick={() =>
              onUpdateActivityConfig({
                ...activityConfig,
                quizLiberado: !activityConfig.quizLiberado,
                atualizadoPor: profConta.nome,
              })
            }
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activityConfig.quizLiberado
                ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
            }`}
          >
            {activityConfig.quizLiberado ? (
              <Unlock className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Lock className="h-3 w-3" aria-hidden="true" />
            )}
            <span>Quiz</span>
            <span className="sr-only">
              {activityConfig.quizLiberado ? '— Liberado' : '— Bloqueado'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={activityConfig.praticaSinaisLiberada}
            title="Liberar ou bloquear a Prática Visual de Sinais 3D para estudantes"
            onClick={() =>
              onUpdateActivityConfig({
                ...activityConfig,
                praticaSinaisLiberada: !activityConfig.praticaSinaisLiberada,
                atualizadoPor: profConta.nome,
              })
            }
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activityConfig.praticaSinaisLiberada
                ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
            }`}
          >
            {activityConfig.praticaSinaisLiberada ? (
              <Unlock className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Lock className="h-3 w-3" aria-hidden="true" />
            )}
            <span>Sinais 3D</span>
            <span className="sr-only">
              {activityConfig.praticaSinaisLiberada ? '— Liberada' : '— Bloqueada'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={activityConfig.bibliotecaLiberadaParaAlunos}
            title="Liberar ou restringir a Biblioteca para estudantes"
            onClick={() =>
              onUpdateActivityConfig({
                ...activityConfig,
                bibliotecaLiberadaParaAlunos: !activityConfig.bibliotecaLiberadaParaAlunos,
                atualizadoPor: profConta.nome,
              })
            }
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activityConfig.bibliotecaLiberadaParaAlunos
                ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
            }`}
          >
            {activityConfig.bibliotecaLiberadaParaAlunos ? (
              <Unlock className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Lock className="h-3 w-3" aria-hidden="true" />
            )}
            <span>Biblioteca</span>
            <span className="sr-only">
              {activityConfig.bibliotecaLiberadaParaAlunos ? '— Liberada' : '— Restrita'}
            </span>
          </button>
        </div>

        <span className="text-[11px] font-medium text-[var(--es-muted)]">
          Atualizado por: {activityConfig.atualizadoPor}
        </span>
      </div>

      {/* Sub-abas */}
      <div
        role="tablist"
        aria-label="Seções do professor"
        className="no-print flex flex-wrap gap-1.5 border-b border-[var(--es-border)] pb-2.5"
      >
        <button
          id="prof-tab-planos"
          type="button"
          role="tab"
          aria-selected={activeTab === 'planos'}
          aria-controls="prof-panel-planos"
          tabIndex={activeTab === 'planos' ? 0 : -1}
          onKeyDown={(e) =>
            handleTabListKeyDown(
              e,
              ['planos', 'calendario', 'desempenho', 'editor', 'conta'] as const,
              'planos',
              setActiveTab
            )
          }
          onClick={() => setActiveTab('planos')}
          className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'planos'
              ? 'bg-[var(--es-btn-blue)] text-white'
              : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
          }`}
        >
          Meus Planos de Aula ({planos.length})
        </button>
        <button
          id="prof-tab-calendario"
          type="button"
          role="tab"
          aria-selected={activeTab === 'calendario'}
          aria-controls="prof-panel-calendario"
          tabIndex={activeTab === 'calendario' ? 0 : -1}
          onKeyDown={(e) =>
            handleTabListKeyDown(
              e,
              ['planos', 'calendario', 'desempenho', 'editor', 'conta'] as const,
              'calendario',
              setActiveTab
            )
          }
          onClick={() => setActiveTab('calendario')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'calendario'
              ? 'bg-[var(--es-btn-blue)] text-white'
              : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Calendário ({scheduledPlanCount})</span>
        </button>
        <button
          id="prof-tab-desempenho"
          type="button"
          role="tab"
          aria-selected={activeTab === 'desempenho'}
          aria-controls="prof-panel-desempenho"
          tabIndex={activeTab === 'desempenho' ? 0 : -1}
          onKeyDown={(e) =>
            handleTabListKeyDown(
              e,
              ['planos', 'calendario', 'desempenho', 'editor', 'conta'] as const,
              'desempenho',
              setActiveTab
            )
          }
          onClick={() => setActiveTab('desempenho')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'desempenho'
              ? 'bg-[var(--es-btn-blue)] text-white'
              : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Desempenho e Dúvidas ({studentProgressList.length})</span>
        </button>
        <button
          id="prof-tab-editor"
          type="button"
          role="tab"
          aria-selected={activeTab === 'editor'}
          aria-controls="prof-panel-editor"
          tabIndex={activeTab === 'editor' ? 0 : -1}
          onKeyDown={(e) =>
            handleTabListKeyDown(
              e,
              ['planos', 'calendario', 'desempenho', 'editor', 'conta'] as const,
              'editor',
              setActiveTab
            )
          }
          onClick={() => setActiveTab('editor')}
          className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'editor'
              ? 'bg-[var(--es-btn-blue)] text-white'
              : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
          }`}
        >
          {editingId ? 'Editar Plano' : 'Criar Plano'}
        </button>
        <button
          id="prof-tab-conta"
          type="button"
          role="tab"
          aria-selected={activeTab === 'conta'}
          aria-controls="prof-panel-conta"
          tabIndex={activeTab === 'conta' ? 0 : -1}
          onKeyDown={(e) =>
            handleTabListKeyDown(
              e,
              ['planos', 'calendario', 'desempenho', 'editor', 'conta'] as const,
              'conta',
              setActiveTab
            )
          }
          onClick={() => setActiveTab('conta')}
          className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'conta'
              ? 'bg-[var(--es-btn-blue)] text-white'
              : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
          }`}
        >
          Conta Docente (Demo)
        </button>
      </div>

      {/* Aba 1: Lista de Planos */}
      {activeTab === 'planos' && (
        <div
          id="prof-panel-planos"
          role="tabpanel"
          aria-labelledby="prof-tab-planos"
          className="space-y-4"
        >
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--es-muted)]">
              Abra as videoaulas de apoio antes da aula ou projete diretamente na lousa digital.
            </p>
            <button
              type="button"
              onClick={handleOpenNew}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Novo Plano de Aula</span>
            </button>
          </div>

          {planos.length > 0 && (
            <div className="no-print rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1">
                  <label htmlFor="prof-busca-plano" className="text-xs font-bold text-[var(--es-text)]">
                    Buscar plano
                  </label>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--es-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      id="prof-busca-plano"
                      type="search"
                      value={planSearch}
                      onChange={(e) => setPlanSearch(e.target.value)}
                      placeholder="Título, tema ou série..."
                      className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] pl-8 pr-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-filtro-plano-disciplina"
                    className="text-xs font-bold text-[var(--es-text)]"
                  >
                    Disciplina
                  </label>
                  <select
                    id="prof-filtro-plano-disciplina"
                    value={planDisciplinaFilter}
                    onChange={(e) => setPlanDisciplinaFilter(e.target.value)}
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                  >
                    <option value="all">Todas as disciplinas</option>
                    {planDisciplinaOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-filtro-plano-etapa"
                    className="text-xs font-bold text-[var(--es-text)]"
                  >
                    Etapa
                  </label>
                  <select
                    id="prof-filtro-plano-etapa"
                    value={planEtapaFilter}
                    onChange={(e) => setPlanEtapaFilter(e.target.value)}
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                  >
                    <option value="all">Todas as etapas</option>
                    {planEtapaOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-filtro-plano-status"
                    className="text-xs font-bold text-[var(--es-text)]"
                  >
                    Status de acesso
                  </label>
                  <select
                    id="prof-filtro-plano-status"
                    value={planStatusFilter}
                    onChange={(e) =>
                      setPlanStatusFilter(e.target.value as 'all' | 'liberada' | 'bloqueada')
                    }
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                  >
                    <option value="all">Todos os status</option>
                    <option value="liberada">Liberadas aos alunos</option>
                    <option value="bloqueada">Bloqueadas aos alunos</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--es-border)]">
                <p className="text-xs font-semibold text-[var(--es-muted)] tabular-nums">
                  Exibindo {filteredPlanos.length} de {planos.length}{' '}
                  {planos.length === 1 ? 'plano' : 'planos'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="prof-ordenar-plano" className="text-xs font-semibold text-[var(--es-muted)]">
                    Ordenar:
                  </label>
                  <select
                    id="prof-ordenar-plano"
                    value={planSortOrder}
                    onChange={(e) => setPlanSortOrder(e.target.value as 'padrao' | 'data')}
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--es-text)]"
                  >
                    <option value="padrao">Ordem padrão</option>
                    <option value="data">Por data prevista</option>
                  </select>
                  {hasPlanFilters && (
                    <button
                      type="button"
                      onClick={handleClearPlanFilters}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                    >
                      <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Limpar filtros</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {planos.length === 0 ? (
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-8 text-center space-y-3">
              <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">Nenhum plano salvo</h2>
              <p className="text-sm text-[var(--es-muted)]">
                Crie seu primeiro plano de aula ou carregue 2 modelos iniciais (um liberado e um
                bloqueado para demonstração).
              </p>
              <button
                type="button"
                disabled={seedingExamples}
                onClick={async () => {
                  if (seedingExamples) return;
                  setSeedingExamples(true);
                  try {
                    await onSeedExamples();
                  } finally {
                    setSeedingExamples(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-4 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:brightness-95 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{seedingExamples ? 'Carregando exemplos...' : 'Carregar planos de exemplo'}</span>
              </button>
            </div>
          ) : filteredPlanos.length === 0 ? (
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-8 text-center space-y-3">
              <Search className="h-8 w-8 mx-auto text-[var(--es-muted)]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[var(--es-blue-dark)]">
                Nenhum plano encontrado com os filtros atuais
              </h2>
              <p className="text-xs sm:text-sm text-[var(--es-muted)]">
                Ajuste a busca, a disciplina, a etapa ou o status para visualizar seus planos.
              </p>
              <button
                type="button"
                onClick={handleClearPlanFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-4 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:brightness-95 cursor-pointer"
              >
                <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Limpar filtros</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {filteredPlanos.map((plan) => {
                const rec = libraryItems.find((r) => r.id === plan.recursoId);
                const planVideos = getPlanVideos(plan);
                const isVideoOpen = Boolean(expandedPlanVideos[plan.id]);

                return (
                  <article
                    key={plan.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[var(--es-muted)]">
                          {plan.disciplina} <span aria-hidden="true">·</span> {plan.etapa}{' '}
                          <span aria-hidden="true">·</span> {plan.serie}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold ${
                            plan.liberadaParaAlunos
                              ? 'text-[var(--es-green)]'
                              : 'text-[var(--es-amber-text)]'
                          }`}
                        >
                          {plan.liberadaParaAlunos ? (
                            <>
                              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Liberada aos alunos</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Bloqueada aos alunos</span>
                            </>
                          )}
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-[var(--es-blue-dark)] leading-snug">
                        {plan.titulo}
                      </h3>

                      {isValidIsoDate(plan.dataPrevista) && (() => {
                        const rel = getRelativeDateStatus(plan.dataPrevista!, todayIso);
                        return (
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold tabular-nums ${
                                rel.bucket === 'hoje'
                                  ? 'bg-[var(--es-amber)] text-[#0D2136]'
                                  : rel.bucket === 'proxima'
                                    ? 'bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                                    : 'border border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-muted)]'
                              }`}
                            >
                              <CalendarDays className="h-3 w-3" aria-hidden="true" />
                              <span>Prevista: {formatPlannedDateBr(plan.dataPrevista)}</span>
                              <span>· {rel.label}</span>
                            </span>
                          </div>
                        );
                      })()}

                      <div className="space-y-1.5 text-sm text-[var(--es-muted)]">
                        <p>
                          <strong className="text-[var(--es-text)]">Tema:</strong> {plan.tema}
                        </p>
                        <p>
                          <strong className="text-[var(--es-text)]">Objetivos:</strong>{' '}
                          {plan.objetivos}
                        </p>
                      </div>

                      {rec && (
                        <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-green-soft)] p-3 text-xs text-[var(--es-text)]">
                          <strong className="text-[var(--es-green)]">
                            Material da Biblioteca vinculado:
                          </strong>{' '}
                          {rec.titulo}
                        </div>
                      )}

                      <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3.5 text-xs leading-relaxed text-[var(--es-text)] whitespace-pre-line">
                        <strong className="block text-[var(--es-blue-dark)] mb-1">
                          Roteiro em sala de aula:
                        </strong>
                        {plan.roteiro}
                      </div>

                      {/* Bloco de Vídeos do YouTube do Plano */}
                      {planVideos.length > 0 && (
                        <div className="no-print rounded-xl border border-[var(--es-border)] bg-[var(--es-blue-soft)] p-3.5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--es-blue-dark)]">
                              <Video className="h-4 w-4" aria-hidden="true" />
                              <span>
                                {planVideos.length}{' '}
                                {planVideos.length === 1
                                  ? 'videoaula do YouTube vinculada'
                                  : 'videoaulas do YouTube vinculadas'}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedPlanVideos((prev) => ({
                                  ...prev,
                                  [plan.id]: !prev[plan.id],
                                }))
                              }
                              className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                            >
                              {isVideoOpen ? 'Ocultar vídeos' : 'Ver vídeos de apoio'}
                            </button>
                          </div>

                          {!isVideoOpen ? (
                            <div className="flex flex-wrap items-center gap-3 text-xs">
                              <a
                                href={planVideos[0].url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[var(--es-blue-dark)] underline underline-offset-2"
                              >
                                <span>{planVideos[0].titulo}</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 gap-3">
                              {planVideos.map((vid, idx) => (
                                <YouTubeVideoCard
                                  key={`${vid.id}-${idx}`}
                                  video={vid}
                                  compact
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="no-print flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--es-border)]">
                      <button
                        type="button"
                        onClick={() =>
                          onTogglePlanAuthorization(plan.id, !plan.liberadaParaAlunos)
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          plan.liberadaParaAlunos
                            ? 'border border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-amber-text)] hover:brightness-95'
                            : 'bg-[var(--es-btn-green)] text-white hover:brightness-95'
                        }`}
                      >
                        {plan.liberadaParaAlunos ? (
                          <>
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Bloquear acesso</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Liberar para alunos</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleProjectPlan(plan)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Projetar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditPlan(plan)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintPlan(plan)}
                        title="Visualizar plano em A4, imprimir ou baixar em PDF profissional"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Visualizar / PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicatePlan(plan)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Duplicar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportTxt(plan)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Exportar .txt</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlanPendingDelete(plan)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] px-3 py-2 text-xs font-bold text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Aba 1b: Calendário de Aulas e Revisões */}
      {activeTab === 'calendario' && (
        <div
          id="prof-panel-calendario"
          role="tabpanel"
          aria-labelledby="prof-tab-calendario"
          className="space-y-4"
        >
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--es-muted)]">
              Visualize as datas previstas de aplicação dos seus planos e revisões em sala.
            </p>
            <button
              type="button"
              onClick={handleOpenNew}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Novo Plano de Aula</span>
            </button>
          </div>
          <LessonSchedulePanel
            plans={planos}
            mode="teacher"
            onEditPlan={handleEditPlan}
            onPrintPlan={handlePrintPlan}
          />
        </div>
      )}

      {/* Aba 2: Desempenho e Duvidas dos Estudantes */}
      {activeTab === 'desempenho' && (
        <div
          id="prof-panel-desempenho"
          role="tabpanel"
          aria-labelledby="prof-tab-desempenho"
          className="space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--es-blue-dark)]">
                Painel Formativo de Dúvidas e Histórico dos Estudantes
              </h2>
              <p className="text-xs sm:text-sm text-[var(--es-muted)]">
                Identifique quais sinais, etapas do movimento e questões do quiz estão gerando mais
                erros ou dúvidas para planejar revisões direcionadas em sala.
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={filteredStudents.length === 0}
                onClick={handleExportCohortCsv}
                title="Baixar planilha CSV compatível com Excel respeitando os filtros ativos"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exportar CSV</span>
              </button>
              <button
                type="button"
                disabled={filteredStudents.length === 0}
                onClick={handlePrintReport}
                title="Visualizar relatório da turma em A4, imprimir ou baixar em PDF profissional respeitando os filtros ativos"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Visualizar / PDF</span>
              </button>
              {onRefreshStudentProgress && (
                <button
                  type="button"
                  disabled={refreshingProgress}
                  onClick={async () => {
                    if (refreshingProgress) return;
                    setRefreshingProgress(true);
                    try {
                      await onRefreshStudentProgress();
                    } finally {
                      setRefreshingProgress(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshingProgress ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{refreshingProgress ? 'Atualizando...' : 'Atualizar histórico'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Filtros, Busca e Ordenação (sempre visível para facilitar a descoberta) */}
          <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 space-y-3">
            {studentProgressList.length === 0 && (
              <p className="rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3 py-2 text-xs text-[var(--es-blue-dark)]">
                <strong>Prévia dos filtros:</strong> assim que os estudantes responderem aos Sinais
                3D, Alfabeto A–Z ou Quiz, as opções de turma, etapa e busca filtrarão os indicadores,
                rankings e tabela automaticamente.
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1">
                  <label htmlFor="prof-busca-aluno" className="text-xs font-bold text-[var(--es-text)]">
                    Buscar estudante
                  </label>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--es-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      id="prof-busca-aluno"
                      type="search"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Nome ou turma..."
                      className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] pl-8 pr-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="prof-filtro-turma" className="text-xs font-bold text-[var(--es-text)]">
                    Turma
                  </label>
                  <select
                    id="prof-filtro-turma"
                    value={turmaFilter}
                    onChange={(e) => setTurmaFilter(e.target.value)}
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                  >
                    <option value="all">Todas as turmas</option>
                    {turmaOptions.sorted.map((nome) => (
                      <option key={nome} value={nome}>
                        {nome}
                      </option>
                    ))}
                    {turmaOptions.hasEmpty && (
                      <option value={NO_TURMA_FILTER_VALUE}>Sem turma</option>
                    )}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="prof-filtro-etapa" className="text-xs font-bold text-[var(--es-text)]">
                    Etapa
                  </label>
                  <select
                    id="prof-filtro-etapa"
                    value={etapaFilter}
                    onChange={(e) => setEtapaFilter(e.target.value)}
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                  >
                    <option value="all">Todas as etapas</option>
                    {etapaOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="prof-ordenar-aluno" className="text-xs font-bold text-[var(--es-text)]">
                    Ordenar por
                  </label>
                  <select
                    id="prof-ordenar-aluno"
                    value={studentSort}
                    onChange={(e) => setStudentSort(e.target.value as StudentSortOption)}
                    className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-2 text-xs sm:text-sm text-[var(--es-text)]"
                  >
                    <option value="dificuldades">Mais dúvidas e erros</option>
                    <option value="menor_acerto">Menor acerto geral</option>
                    <option value="maior_acerto">Maior acerto geral</option>
                    <option value="nome">Nome (A–Z)</option>
                    <option value="recente">Atualização mais recente</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--es-border)]">
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="Filtrar estudantes por atenção"
                >
                  <button
                    type="button"
                    aria-pressed={attentionFilter === 'all'}
                    onClick={() => setAttentionFilter('all')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      attentionFilter === 'all'
                        ? 'bg-[var(--es-btn-blue)] text-white'
                        : 'border border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                    }`}
                  >
                    Todos ({attentionCounts.todos})
                  </button>
                  <button
                    type="button"
                    aria-pressed={attentionFilter === 'duvidas'}
                    onClick={() => setAttentionFilter('duvidas')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      attentionFilter === 'duvidas'
                        ? 'bg-[var(--es-amber)] text-[#1C314B]'
                        : 'border border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-amber-soft)]'
                    }`}
                  >
                    Com dúvidas marcadas ({attentionCounts.comDuvidas})
                  </button>
                  <button
                    type="button"
                    aria-pressed={attentionFilter === 'erros_ou_duvidas'}
                    onClick={() => setAttentionFilter('erros_ou_duvidas')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      attentionFilter === 'erros_ou_duvidas'
                        ? 'bg-[var(--es-btn-blue)] text-white'
                        : 'border border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                    }`}
                  >
                    Com erros ou dúvidas ({attentionCounts.comErrosOuDuvidas})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-xs font-semibold text-[var(--es-muted)] tabular-nums">
                    Exibindo {filteredStudents.length} de {studentProgressList.length}{' '}
                    {studentProgressList.length === 1 ? 'estudante' : 'estudantes'}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleClearStudentFilters}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                    >
                      <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Limpar filtros</span>
                    </button>
                  )}
              </div>
            </div>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 space-y-1">
              <p className="text-xs font-semibold text-[var(--es-muted)] flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[var(--es-blue)]" aria-hidden="true" />
                <span>
                  {hasActiveFilters ? 'Estudantes no filtro' : 'Estudantes com histórico'}
                </span>
              </p>
              <p className="text-2xl font-extrabold text-[var(--es-blue-dark)] tabular-nums">
                {analytics.totalStudents}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 space-y-1">
              <p className="text-xs font-semibold text-[var(--es-muted)]">Acurácia nos Sinais 3D</p>
              <p className="text-2xl font-extrabold text-[var(--es-green)] tabular-nums">
                {analytics.signAccuracyPct !== null ? `${analytics.signAccuracyPct}%` : '—'}
              </p>
              <p className="text-[11px] text-[var(--es-muted)] tabular-nums">
                {analytics.totalSignCorrect} acertos em {analytics.totalSignAnswers} respostas
              </p>
            </div>

            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 space-y-1">
              <p className="text-xs font-semibold text-[var(--es-muted)]">Acurácia no Quiz</p>
              <p className="text-2xl font-extrabold text-[var(--es-green)] tabular-nums">
                {analytics.quizAccuracyPct !== null ? `${analytics.quizAccuracyPct}%` : '—'}
              </p>
              <p className="text-[11px] text-[var(--es-muted)] tabular-nums">
                {analytics.totalQuizCorrect} acertos em {analytics.totalQuizAnswers} respostas
              </p>
            </div>

            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 space-y-1">
              <p className="text-xs font-semibold text-[var(--es-muted)] flex items-center gap-1.5">
                <Flag className="h-3.5 w-3.5 text-[var(--es-amber-text)]" aria-hidden="true" />
                <span>Dúvidas sinalizadas</span>
              </p>
              <p className="text-2xl font-extrabold text-[var(--es-amber-text)] tabular-nums">
                {analytics.totalDoubtMarks}
              </p>
              <p className="text-[11px] text-[var(--es-muted)]">
                Marcações explícitas nos sinais ou alfabeto
              </p>
            </div>
          </div>

          {studentProgressList.length === 0 ? (
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-8 text-center space-y-2">
              <BarChart3 className="h-8 w-8 mx-auto text-[var(--es-muted)]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                Nenhum histórico discente registrado ainda
              </h3>
              <p className="text-xs sm:text-sm text-[var(--es-muted)] max-w-lg mx-auto">
                Assim que os estudantes autorizados responderem aos desafios em 3D, ao alfabeto A–Z
                ou ao quiz na conta deles, os dados aparecerão aqui automaticamente.
              </p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-8 text-center space-y-3">
              <Search className="h-8 w-8 mx-auto text-[var(--es-muted)]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                Nenhum estudante encontrado com os filtros atuais
              </h3>
              <p className="text-xs sm:text-sm text-[var(--es-muted)] max-w-lg mx-auto">
                Ajuste a busca, a turma, a etapa ou o filtro de atenção para visualizar os registros.
              </p>
              <button
                type="button"
                onClick={handleClearStudentFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-4 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:brightness-95 cursor-pointer"
              >
                <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Limpar filtros</span>
              </button>
            </div>
          ) : (
            <>
              {/* Rankings lado a lado */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Sinais / Etapas com mais duvidas */}
                <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle
                      className="h-4 w-4 text-[var(--es-amber-text)] shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="text-base font-extrabold text-[var(--es-blue-dark)]">
                      Sinais e Etapas com Mais Dúvidas
                    </h3>
                  </div>

                  {analytics.signRankings.length === 0 ? (
                    <p className="text-xs text-[var(--es-muted)]">
                      Nenhum erro, dica ou dúvida registrada nos sinais até o momento.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {analytics.signRankings.slice(0, 8).map((row) => (
                        <li
                          key={row.key}
                          className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-sm font-bold text-[var(--es-blue-dark)]">
                              {row.title}
                            </p>
                            <p className="text-xs text-[var(--es-muted)]">{row.stageLabel}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tabular-nums">
                            {row.doubts > 0 && (
                              <span className="rounded-md bg-[var(--es-amber-soft)] px-2 py-0.5 text-[var(--es-amber-text)]">
                                {row.doubts} {row.doubts === 1 ? 'dúvida' : 'dúvidas'}
                              </span>
                            )}
                            {row.errors > 0 && (
                              <span className="rounded-md bg-[var(--es-danger-bg)] px-2 py-0.5 text-[var(--es-danger-text)]">
                                {row.errors} {row.errors === 1 ? 'erro' : 'erros'}
                              </span>
                            )}
                            {row.hints > 0 && (
                              <span className="rounded-md bg-[var(--es-blue-soft)] px-2 py-0.5 text-[var(--es-blue-dark)]">
                                {row.hints} {row.hints === 1 ? 'dica' : 'dicas'}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Questoes do Quiz com mais duvidas */}
                <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle
                      className="h-4 w-4 text-[var(--es-blue)] shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="text-base font-extrabold text-[var(--es-blue-dark)]">
                      Questões do Quiz com Mais Dúvidas
                    </h3>
                  </div>

                  {analytics.quizRankings.length === 0 ? (
                    <p className="text-xs text-[var(--es-muted)]">
                      Nenhum erro ou pedido de dica registrado no quiz até o momento.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {analytics.quizRankings.slice(0, 8).map((row) => (
                        <li
                          key={row.id}
                          className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3 flex flex-wrap items-start justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[var(--es-muted)]">
                              {row.meta}
                            </p>
                            <p className="text-xs sm:text-sm font-bold text-[var(--es-text)] line-clamp-2">
                              {row.title}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums shrink-0">
                            {row.errors > 0 && (
                              <span className="rounded-md bg-[var(--es-danger-bg)] px-2 py-0.5 text-[var(--es-danger-text)]">
                                {row.errors} {row.errors === 1 ? 'erro' : 'erros'}
                              </span>
                            )}
                            {row.hints > 0 && (
                              <span className="rounded-md bg-[var(--es-blue-soft)] px-2 py-0.5 text-[var(--es-blue-dark)]">
                                {row.hints} {row.hints === 1 ? 'dica' : 'dicas'}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Historico individual */}
              <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-[var(--es-blue-dark)]">
                    Progresso Individual por Estudante
                  </h3>
                  <p className="text-xs text-[var(--es-muted)]">
                    Clique em um estudante para abrir todas as dúvidas, letras praticadas e erros do quiz.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--es-border)] text-xs font-bold text-[var(--es-blue-dark)]">
                        <th className="py-2.5 pr-4">Estudante</th>
                        <th className="py-2.5 pr-4">Turma / Etapa</th>
                        <th className="py-2.5 pr-4">Sinais 3D</th>
                        <th className="py-2.5 pr-4">Alfabeto A–Z</th>
                        <th className="py-2.5 pr-4">Quiz</th>
                        <th className="py-2.5 pr-4">Pontos de dúvida</th>
                        <th className="py-2.5 text-right">Detalhes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--es-border)]">
                      {filteredStudents.map((sp) => {
                        const signTotal = sp.signCorrectIds.length + sp.signWrongIds.length;
                        const quizTotal = sp.quizCorrectIds.length + sp.quizWrongIds.length;
                        const uniqueDoubtEvents = Array.from(
                          new Set([...sp.signDoubtMarks, ...sp.signErrorEvents])
                        );
                        const doubtLabels = uniqueDoubtEvents
                          .slice(0, 4)
                          .map((ev) => analytics.resolveSignStageLabel(ev).title);
                        const extraDoubtCount = Math.max(0, uniqueDoubtEvents.length - 4);
                        const overallAcc = getStudentOverallAccuracy(sp);

                        return (
                          <tr
                            key={sp.uid}
                            onClick={(e) => {
                              const target = e.target as HTMLElement | null;
                              if (target?.closest('button, a')) return;
                              setSelectedStudentUid(sp.uid);
                            }}
                            className="hover:bg-[var(--es-bg)] transition-colors cursor-pointer"
                          >
                            <td className="py-3 pr-4 font-bold text-[var(--es-blue-dark)]">
                              <div>{sp.displayName}</div>
                              <div className="text-[11px] font-normal text-[var(--es-muted)] tabular-nums">
                                {overallAcc !== null
                                  ? `Acerto geral: ${Math.round(overallAcc * 100)}%`
                                  : 'Sem respostas avaliadas'}
                                {sp.updatedAtIso
                                  ? ` · ${new Date(sp.updatedAtIso).toLocaleDateString('pt-BR')}`
                                  : ''}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-xs text-[var(--es-muted)]">
                              {sp.turmaNome || 'Sem turma'} · {sp.etapa}
                            </td>
                            <td className="py-3 pr-4 font-semibold tabular-nums">
                              {sp.signCorrectIds.length} / {signTotal}
                            </td>
                            <td className="py-3 pr-4 font-semibold tabular-nums">
                              {sp.alphabetPracticed.length} / 26
                            </td>
                            <td className="py-3 pr-4 font-semibold tabular-nums">
                              {sp.quizCorrectIds.length} / {quizTotal}
                            </td>
                            <td className="py-3 pr-4 text-xs text-[var(--es-text)]">
                              {doubtLabels.length > 0 ? (
                                <span>
                                  {doubtLabels.join(', ')}
                                  {extraDoubtCount > 0 && (
                                    <span className="ml-1.5 font-bold text-[var(--es-amber-text)] tabular-nums">
                                      +{extraDoubtCount}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                'Sem dúvidas marcadas'
                              )}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedStudentUid(sp.uid)}
                                aria-label={`Ver detalhes de ${sp.displayName}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Ver detalhes</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Aba 3: Editor de Plano */}
      {activeTab === 'editor' && (
        <form
          id="prof-panel-editor"
          role="tabpanel"
          aria-labelledby="prof-tab-editor"
          onSubmit={handleSubmitPlan}
          className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-xl font-extrabold text-[var(--es-blue-dark)]">
            {editingId ? 'Editar Plano de Aula' : 'Novo Plano de Aula com Libras'}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="plano-titulo" className="text-xs font-bold text-[var(--es-text)]">
                Título do plano de aula *
              </label>
              <input
                id="plano-titulo"
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex.: Frações e representações espaciais em Libras"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="plano-disciplina" className="text-xs font-bold text-[var(--es-text)]">
                Disciplina *
              </label>
              <select
                id="plano-disciplina"
                required
                value={disciplina}
                onChange={(e) => setDisciplina(e.target.value)}
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              >
                <option value="Português">Português</option>
                <option value="Matemática">Matemática</option>
                <option value="Ciências">Ciências</option>
                <option value="História">História</option>
                <option value="Geografia">Geografia</option>
                <option value="Interdisciplinar">Interdisciplinar / Cultura Surda</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="plano-etapa" className="text-xs font-bold text-[var(--es-text)]">
                Etapa *
              </label>
              <select
                id="plano-etapa"
                required
                value={etapa}
                onChange={(e) => setEtapa(e.target.value as SchoolStage)}
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              >
                <option value="Fundamental I">Ensino Fundamental I</option>
                <option value="Fundamental II">Ensino Fundamental II</option>
                <option value="Ensino Médio">Ensino Médio</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="plano-serie" className="text-xs font-bold text-[var(--es-text)]">
                Ano / Série *
              </label>
              <input
                id="plano-serie"
                type="text"
                required
                value={serie}
                onChange={(e) => setSerie(e.target.value)}
                placeholder="Ex.: 7º ano ou 2ª série EM"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_220px]">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="plano-tema" className="text-xs font-bold text-[var(--es-text)]">
                Tema da aula *
              </label>
              <input
                id="plano-tema"
                type="text"
                required
                value={tema}
                onChange={(e) => setTema(e.target.value)}
                placeholder="Ex.: Comunicação científica, classificadores espaciais e leitura visual"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="plano-data-prevista"
                className="text-xs font-bold text-[var(--es-text)]"
              >
                Data prevista (opcional)
              </label>
              <input
                id="plano-data-prevista"
                type="date"
                value={dataPrevista}
                onChange={(e) => setDataPrevista(e.target.value)}
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)] tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plano-objetivos" className="text-xs font-bold text-[var(--es-text)]">
              Objetivos pedagógicos e linguísticos (sem português sinalizado) *
            </label>
            <textarea
              id="plano-objetivos"
              required
              rows={3}
              value={objetivos}
              onChange={(e) => setObjetivos(e.target.value)}
              placeholder="Descreva os objetivos da disciplina e como a gramática visual-espacial da Libras será valorizada..."
              className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plano-roteiro" className="text-xs font-bold text-[var(--es-text)]">
              Roteiro de atividades em sala (passo a passo para projeção) *
            </label>
            <textarea
              id="plano-roteiro"
              required
              rows={4}
              value={roteiro}
              onChange={(e) => setRoteiro(e.target.value)}
              placeholder={'Etapa 1: Contextualização visual...\nEtapa 2: Exibição do vídeo de apoio...\nEtapa 3: Prática em duplas...'}
              className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plano-recurso" className="text-xs font-bold text-[var(--es-text)]">
              Vincular atividade da Biblioteca (já inclui videoaulas selecionadas)
            </label>
            <select
              id="plano-recurso"
              value={recursoId}
              onChange={(e) => setRecursoId(e.target.value)}
              className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
            >
              <option value="">Nenhum conteúdo vinculado</option>
              {(() => {
                const favSet = new Set(favoriteLibraryIds);
                const favItems = libraryItems.filter((i) => favSet.has(i.id));
                const otherItems = libraryItems.filter((i) => !favSet.has(i.id));
                if (favItems.length === 0) {
                  return libraryItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.categoria} — {i.titulo}
                    </option>
                  ));
                }
                return (
                  <>
                    <optgroup label="Favoritos da Biblioteca">
                      {favItems.map((i) => (
                        <option key={i.id} value={i.id}>
                          ★ {i.categoria} — {i.titulo}
                        </option>
                      ))}
                    </optgroup>
                    {otherItems.length > 0 && (
                      <optgroup label="Todos os conteúdos">
                        {otherItems.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.categoria} — {i.titulo}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </>
                );
              })()}
            </select>
          </div>

          <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-blue-soft)] p-4 space-y-3">
            <p className="text-xs font-bold text-[var(--es-blue-dark)]">
              Vídeo do YouTube adicional para esta aula (opcional)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="plano-yt-url" className="text-xs font-semibold text-[var(--es-text)]">
                  Link do YouTube
                </label>
                <input
                  id="plano-yt-url"
                  type="url"
                  value={videoUrlCustom}
                  onChange={(e) => setVideoUrlCustom(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="plano-yt-titulo" className="text-xs font-semibold text-[var(--es-text)]">
                  Título descritivo do vídeo
                </label>
                <input
                  id="plano-yt-titulo"
                  type="text"
                  value={videoTituloCustom}
                  onChange={(e) => setVideoTituloCustom(e.target.value)}
                  placeholder="Ex.: Sinais de geometria para o 7º ano"
                  className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
                />
              </div>
            </div>
            {videoUrlCustom.trim() && (
              <p
                className={`text-xs font-semibold ${
                  parsedCustomId ? 'text-[var(--es-green)]' : 'text-[var(--es-danger-text)]'
                }`}
              >
                {parsedCustomId
                  ? 'Link reconhecido: este vídeo ficará disponível nos botões de exibição e projeção do plano.'
                  : 'Não foi possível reconhecer um ID de vídeo do YouTube neste link.'}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-4 flex items-start gap-3">
            <input
              id="plano-liberado"
              type="checkbox"
              checked={liberadaParaAlunos}
              onChange={(e) => setLiberadaParaAlunos(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--es-border)] cursor-pointer"
            />
            <label htmlFor="plano-liberado" className="text-xs leading-relaxed text-[var(--es-text)] cursor-pointer">
              <strong className="block text-[var(--es-blue-dark)]">
                Autorizar exibição imediata para os estudantes
              </strong>
              Se permanecer desmarcado, esta atividade fica salva apenas para você (e na lousa em
              Modo Projeção), evitando que o aluno veja o conteúdo antes da aula.
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={savingPlan}
              className="rounded-lg bg-[var(--es-btn-blue)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--es-btn-blue-hover)] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {savingPlan ? 'Salvando...' : 'Salvar Plano'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('planos')}
              className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-5 py-2.5 text-sm font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Aba 3: Conta Docente Demo */}
      {activeTab === 'conta' && (
        <div
          id="prof-panel-conta"
          role="tabpanel"
          aria-labelledby="prof-tab-conta"
          className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveProfile({
                nome: profNome.trim() || 'Docente (Demo)',
                escola: profEscola.trim() || 'Rede Escolar',
                area: profArea.trim() || 'Geral',
              });
            }}
            className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
              Identificação Docente (Armazenamento Local)
            </h2>
            <p className="text-sm text-[var(--es-muted)]">
              Personalize o nome exibido nos seus planos impressos e exportados.
            </p>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prof-nome" className="text-xs font-bold text-[var(--es-text)]">
                Nome do(a) professor(a)
              </label>
              <input
                id="prof-nome"
                type="text"
                value={profNome}
                onChange={(e) => setProfNome(e.target.value)}
                placeholder="Ex.: Profa. Mariana Costa"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prof-escola" className="text-xs font-bold text-[var(--es-text)]">
                Escola / Rede
              </label>
              <input
                id="prof-escola"
                type="text"
                value={profEscola}
                onChange={(e) => setProfEscola(e.target.value)}
                placeholder="Ex.: E.E. Paulo Freire — Recife/PE"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prof-area" className="text-xs font-bold text-[var(--es-text)]">
                Área de atuação principal
              </label>
              <input
                id="prof-area"
                type="text"
                value={profArea}
                onChange={(e) => setProfArea(e.target.value)}
                placeholder="Ex.: Ciências da Natureza"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[var(--es-btn-green)] px-5 py-2.5 text-sm font-bold text-white hover:brightness-95 transition-all cursor-pointer"
            >
              Salvar Perfil Demonstrativo
            </button>
          </form>

          <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-3">
            <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
              Boas práticas ao aplicar atividades com videoaulas
            </h2>
            <ul className="list-disc pl-5 space-y-2.5 text-sm text-[var(--es-muted)] leading-relaxed">
              <li>
                Organize as carteiras em semicírculo sempre que possível para garantir campo visual
                amplo entre estudantes surdos, ouvintes e a projeção do vídeo.
              </li>
              <li>
                Se você ainda não domina Libras, assista ao vídeo do YouTube vinculado antes da aula
                para conhecer os movimentos principais e use as legendas em sala.
              </li>
              <li>
                Pause a videoaula em trechos curtos para que a turma observe as expressões faciais
                (marcações gramaticais) antes de repetir em duplas.
              </li>
              <li>
                Evite falar de costas enquanto escreve no quadro e utilize o{' '}
                <strong className="text-[var(--es-text)]">Modo Projeção</strong> para apoiar as
                instruções visuais.
              </li>
            </ul>
          </div>
        </div>
      )}

      <StudentDetailModal
        student={selectedStudent}
        quizzes={quizzes}
        resolveSignStageLabel={resolveSignStageLabel}
        profConta={profConta}
        escolaInfo={escolaInfo}
        onNotify={onNotify}
        onClose={() => setSelectedStudentUid(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(planPendingDelete)}
        title="Excluir plano de aula?"
        description="Este plano será removido permanentemente da sua lista e deixará de aparecer para os estudantes."
        itemLabel={
          planPendingDelete
            ? `${planPendingDelete.titulo} (${planPendingDelete.disciplina} · ${planPendingDelete.etapa})`
            : undefined
        }
        confirmLabel="Excluir plano"
        loading={deletingPlan}
        onConfirm={handleConfirmDeletePlan}
        onCancel={() => {
          if (!deletingPlan) setPlanPendingDelete(null);
        }}
      />
    </section>

    <ProfessorPrintSheet
      target={printTarget}
      profConta={profConta}
      escolaInfo={escolaInfo}
      onClose={() => setPrintTarget(null)}
      onNotify={onNotify}
    />
    </>
  );
}
