import { useEffect, useMemo, useState } from 'react';
import { handleTabListKeyDown } from '../utils/tablistKeyboard';
import {
  AlertTriangle,
  BarChart3,
  Download,
  ExternalLink,
  Flag,
  Lock,
  MonitorPlay,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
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
  SchoolStage,
  SignPracticeItem,
  StudentProgressRecord,
  TeacherProfile,
  YouTubeVideoRef,
} from '../types/entresinais';
import { buildYouTubeWatchUrl, extractYouTubeId } from '../utils/youtube';
import { YouTubeVideoCard } from './YouTubeVideoCard';

interface ProfessorViewProps {
  planos: LessonPlan[];
  libraryItems: LibraryItem[];
  customVideosMap: Record<string, YouTubeVideoRef[]>;
  profConta: TeacherProfile;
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

type ProfTab = 'planos' | 'desempenho' | 'editor' | 'conta';

export function ProfessorView({
  planos,
  libraryItems,
  customVideosMap,
  profConta,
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
  const [editingId, setEditingId] = useState('');
  const [titulo, setTitulo] = useState('');
  const [disciplina, setDisciplina] = useState('Português');
  const [etapa, setEtapa] = useState<SchoolStage>('Fundamental I');
  const [serie, setSerie] = useState('');
  const [tema, setTema] = useState('');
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
    setObjetivos(plan.objetivos);
    setRoteiro(plan.roteiro);
    setRecursoId(plan.recursoId || '');
    setVideoUrlCustom(plan.videoUrlCustom || '');
    setVideoTituloCustom(plan.videoTituloCustom || '');
    setLiberadaParaAlunos(Boolean(plan.liberadaParaAlunos));
    setActiveTab('editor');
  };

  const handleSubmitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPlan) return;
    if (videoUrlCustom.trim() && !extractYouTubeId(videoUrlCustom)) {
      onNotify('O link do YouTube informado parece inválido. Verifique a URL.');
      return;
    }

    const generatedId = `plano-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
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
      `Docente: ${profConta.nome} | Instituição: ${profConta.escola}`,
      `Disciplina: ${plan.disciplina} | Etapa: ${plan.etapa} (${plan.serie})`,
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

    const safeSlug =
      plan.disciplina
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'plano';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plano-entresinais-${safeSlug}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Plano exportado em arquivo .txt com links do YouTube!');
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

  const analytics = useMemo(() => {
    const allSignCatalog = new Map<string, SignPracticeItem>();
    for (const s of signItems) allSignCatalog.set(s.id, s);
    for (const entry of LIBRAS_ALPHABET_ENTRIES) allSignCatalog.set(entry.id, entry.item);

    const quizCatalog = new Map<string, QuizQuestion>();
    for (const q of quizzes) quizCatalog.set(q.id, q);

    const resolveSignStageLabel = (rawEvent: string): { key: string; title: string; stageLabel: string } => {
      const [itemId, etapaRaw] = rawEvent.split('|');
      const found = allSignCatalog.get(itemId);
      const baseTitle = found ? found.sinalNome : itemId;
      const stageNum = etapaRaw && etapaRaw.startsWith('etapa-') ? Number(etapaRaw.replace('etapa-', '')) : 1;
      const stepObj = found?.etapasMovimento?.[Math.max(0, stageNum - 1)];
      const stageLabel = stepObj ? stepObj.labelCompleta : etapaRaw ? `Etapa ${stageNum}` : 'Geral';
      return {
        key: rawEvent,
        title: baseTitle,
        stageLabel,
      };
    };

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

    for (const sp of studentProgressList) {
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
      totalStudents: studentProgressList.length,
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
  }, [studentProgressList, signItems, quizzes]);

  return (
    <section aria-labelledby="titulo-professor" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            id="titulo-professor"
            className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight"
          >
            Área do Professor
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[var(--es-muted)] max-w-2xl">
            Organize planos de aula transversais, vincule videoaulas do YouTube e projete roteiros e
            vídeos em tela cheia durante a aula.
          </p>
        </div>
        <p className="text-xs font-bold text-[var(--es-green)]">
          Docente: {profConta.nome} · {profConta.escola}
        </p>
      </div>

      {/* Controle Docente de Liberação para Alunos */}
      <div className="no-print rounded-xl border border-[var(--es-blue)] bg-[var(--es-surface)] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[var(--es-green)]" aria-hidden="true" />
              <span>Autorização Prévia de Acesso aos Estudantes</span>
            </h2>
            <p className="text-xs text-[var(--es-muted)] mt-0.5">
              Defina quais módulos os estudantes podem abrir agora. Planos bloqueados ficam ocultos
              no perfil discente até você liberar.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[var(--es-muted)]">
            Atualizado por: {activityConfig.atualizadoPor}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            aria-pressed={activityConfig.quizLiberado}
            onClick={() =>
              onUpdateActivityConfig({
                ...activityConfig,
                quizLiberado: !activityConfig.quizLiberado,
                atualizadoPor: profConta.nome,
              })
            }
            className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
              activityConfig.quizLiberado
                ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)]'
            }`}
          >
            <span>Quiz das Aulas Liberadas</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              {activityConfig.quizLiberado ? (
                <>
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Liberado</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bloqueado</span>
                </>
              )}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={activityConfig.praticaSinaisLiberada}
            onClick={() =>
              onUpdateActivityConfig({
                ...activityConfig,
                praticaSinaisLiberada: !activityConfig.praticaSinaisLiberada,
                atualizadoPor: profConta.nome,
              })
            }
            className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
              activityConfig.praticaSinaisLiberada
                ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)]'
            }`}
          >
            <span>Prática Visual de Sinais</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              {activityConfig.praticaSinaisLiberada ? (
                <>
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Liberada</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bloqueada</span>
                </>
              )}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={activityConfig.bibliotecaLiberadaParaAlunos}
            onClick={() =>
              onUpdateActivityConfig({
                ...activityConfig,
                bibliotecaLiberadaParaAlunos: !activityConfig.bibliotecaLiberadaParaAlunos,
                atualizadoPor: profConta.nome,
              })
            }
            className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
              activityConfig.bibliotecaLiberadaParaAlunos
                ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)]'
            }`}
          >
            <span>Biblioteca para Estudantes</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              {activityConfig.bibliotecaLiberadaParaAlunos ? (
                <>
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Liberada</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restrita</span>
                </>
              )}
            </span>
          </button>
        </div>
      </div>

      {/* Sub-abas */}
      <div
        role="tablist"
        aria-label="Seções do professor"
        className="no-print flex flex-wrap gap-1.5 border-b border-[var(--es-border)] pb-3"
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
              ['planos', 'desempenho', 'editor', 'conta'] as const,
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
          id="prof-tab-desempenho"
          type="button"
          role="tab"
          aria-selected={activeTab === 'desempenho'}
          aria-controls="prof-panel-desempenho"
          tabIndex={activeTab === 'desempenho' ? 0 : -1}
          onKeyDown={(e) =>
            handleTabListKeyDown(
              e,
              ['planos', 'desempenho', 'editor', 'conta'] as const,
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
              ['planos', 'desempenho', 'editor', 'conta'] as const,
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
              ['planos', 'desempenho', 'editor', 'conta'] as const,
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
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {planos.map((plan) => {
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
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Imprimir</span>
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
                        onClick={() => onDeletePlan(plan.id)}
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3.5 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshingProgress ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{refreshingProgress ? 'Atualizando...' : 'Atualizar histórico'}</span>
              </button>
            )}
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 space-y-1">
              <p className="text-xs font-semibold text-[var(--es-muted)] flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[var(--es-blue)]" aria-hidden="true" />
                <span>Estudantes com histórico</span>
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
                <h3 className="text-base font-extrabold text-[var(--es-blue-dark)]">
                  Progresso Individual por Estudante
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--es-border)] text-xs font-bold text-[var(--es-blue-dark)]">
                        <th className="py-2.5 pr-4">Estudante</th>
                        <th className="py-2.5 pr-4">Turma / Etapa</th>
                        <th className="py-2.5 pr-4">Sinais 3D</th>
                        <th className="py-2.5 pr-4">Alfabeto A–Z</th>
                        <th className="py-2.5 pr-4">Quiz</th>
                        <th className="py-2.5">Pontos de dúvida</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--es-border)]">
                      {studentProgressList.map((sp) => {
                        const signTotal = sp.signCorrectIds.length + sp.signWrongIds.length;
                        const quizTotal = sp.quizCorrectIds.length + sp.quizWrongIds.length;
                        const doubtLabels = Array.from(
                          new Set([...sp.signDoubtMarks, ...sp.signErrorEvents])
                        )
                          .slice(0, 4)
                          .map((ev) => {
                            const resolved = analytics.resolveSignStageLabel(ev);
                            return resolved.title;
                          });

                        return (
                          <tr key={sp.uid}>
                            <td className="py-3 pr-4 font-bold text-[var(--es-blue-dark)]">
                              <div>{sp.displayName}</div>
                              {sp.updatedAtIso && (
                                <div className="text-[11px] font-normal text-[var(--es-muted)]">
                                  Atualizado em{' '}
                                  {new Date(sp.updatedAtIso).toLocaleDateString('pt-BR')}
                                </div>
                              )}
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
                            <td className="py-3 text-xs text-[var(--es-text)]">
                              {doubtLabels.length > 0 ? doubtLabels.join(', ') : 'Sem dúvidas marcadas'}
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
              {libraryItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.categoria} — {i.titulo}
                </option>
              ))}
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
    </section>
  );
}
