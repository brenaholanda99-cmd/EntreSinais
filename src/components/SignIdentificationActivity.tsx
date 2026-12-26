import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { handleTabListKeyDown } from '../utils/tablistKeyboard';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Box,
  CheckCircle2,
  Eye,
  Flag,
  HelpCircle,
  MonitorPlay,
  RotateCcw,
  Search,
  Sparkles,
  Type,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { LIBRAS_ALPHABET_ENTRIES } from '../data/alphabetData';
import type {
  ProjectionPayload,
  SignPracticeItem,
  StudentProgressRecord,
} from '../types/entresinais';
import { YouTubeVideoCard } from './YouTubeVideoCard';

const SignMotionPlayer = lazy(() =>
  import('./SignMotionPlayer').then((m) => ({ default: m.SignMotionPlayer }))
);

const FingerspellingTranslator = lazy(() =>
  import('./FingerspellingTranslator').then((m) => ({
    default: m.FingerspellingTranslator,
  }))
);

function SignPlayerFallback() {
  return (
    <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] overflow-hidden">
      <div className="aspect-[4/3] w-full bg-[#122740] flex items-center justify-center p-4 text-xs font-semibold text-white/80">
        Carregando intérprete 3D / 2D...
      </div>
    </div>
  );
}

interface SignIdentificationActivityProps {
  items: SignPracticeItem[];
  onProject: (payload: ProjectionPayload) => void;
  studentProgress?: StudentProgressRecord | null;
  isPersistedStudent?: boolean;
  onRecordSignAnswer?: (itemId: string, isCorrect: boolean, stageIdx: number) => void;
  onRecordSignHint?: (itemId: string) => void;
  onMarkSignDoubt?: (itemId: string, stageIdx: number) => void;
  onChangeSignIndex?: (index: number) => void;
  onResetSignPractice?: () => void;
  onPracticeAlphabet?: (letter: string) => void;
  onRecordAlphabetAttempt?: (entryId: string, letter: string, isCorrect: boolean) => void;
  focusRequest?: { kind: 'desafio' | 'alfabeto' | 'revisao'; seq: number } | null;
}

type PracticeMode = 'desafio' | 'alfabeto' | 'soletrar' | 'guia';
type AlphabetSubMode = 'explorar' | 'treino';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function SignIdentificationActivity({
  items,
  onProject,
  studentProgress,
  isPersistedStudent = false,
  onRecordSignAnswer,
  onRecordSignHint,
  onMarkSignDoubt,
  onChangeSignIndex,
  onResetSignPractice,
  onPracticeAlphabet,
  onRecordAlphabetAttempt,
  focusRequest,
}: SignIdentificationActivityProps) {
  const [mode, setMode] = useState<PracticeMode>('desafio');
  const [currentIdx, setCurrentIdx] = useState(() => studentProgress?.lastSignIndex || 0);
  const [activeStageIdx, setActiveStageIdx] = useState<0 | 1>(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showVideo, setShowVideo] = useState(false);

  // Fallback local state when in preview mode (teachers / visitors)
  const [localAnsweredResults, setLocalAnsweredResults] = useState<Record<string, boolean>>({});
  const [localDoubtMarks, setLocalDoubtMarks] = useState<string[]>([]);
  const [localAlphabetPracticed, setLocalAlphabetPracticed] = useState<string[]>([]);

  // Alphabet A-Z state
  const [alphabetSubMode, setAlphabetSubMode] = useState<AlphabetSubMode>('explorar');
  const [selectedAlphaIdx, setSelectedAlphaIdx] = useState(0);
  const [alphaSelectedOption, setAlphaSelectedOption] = useState<string | null>(null);
  const [showAlphaVideo, setShowAlphaVideo] = useState(false);

  // Guide state (max 1 active 3D player at a time)
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(null);
  const [activeGuide3dId, setActiveGuide3dId] = useState<string>(() => items[0]?.id || 'sign-bom-dia');

  // Quick search across signs and alphabet letters A-Z
  const [quickSearch, setQuickSearch] = useState('');

  // Focused review mode (wrong answers + doubt marks)
  const [reviewOnly, setReviewOnly] = useState(false);
  const [reviewSessionIds, setReviewSessionIds] = useState<string[]>([]);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [reviewPickedOption, setReviewPickedOption] = useState<string | null>(null);

  // Sync currentIdx once when studentProgress loads from Firestore
  const progressUid = studentProgress?.uid;
  const savedSignIndex = studentProgress?.lastSignIndex;
  useEffect(() => {
    if (isPersistedStudent && typeof savedSignIndex === 'number') {
      setCurrentIdx(savedSignIndex);
    }
  }, [isPersistedStudent, progressUid, savedSignIndex]);

  const answeredResults = useMemo(() => {
    if (isPersistedStudent && studentProgress) {
      const map: Record<string, boolean> = {};
      for (const id of studentProgress.signWrongIds) map[id] = false;
      for (const id of studentProgress.signCorrectIds) map[id] = true;
      return map;
    }
    return localAnsweredResults;
  }, [isPersistedStudent, studentProgress, localAnsweredResults]);

  const doubtMarksSet = useMemo(() => {
    const list =
      isPersistedStudent && studentProgress ? studentProgress.signDoubtMarks : localDoubtMarks;
    return new Set(list);
  }, [isPersistedStudent, studentProgress, localDoubtMarks]);

  const alphabetPracticedSet = useMemo(() => {
    const list =
      isPersistedStudent && studentProgress
        ? studentProgress.alphabetPracticed
        : localAlphabetPracticed;
    return new Set(list);
  }, [isPersistedStudent, studentProgress, localAlphabetPracticed]);

  const reviewCandidateItems = useMemo(() => {
    return items.filter(
      (it) =>
        answeredResults[it.id] === false ||
        doubtMarksSet.has(`${it.id}|etapa-1`) ||
        doubtMarksSet.has(`${it.id}|etapa-2`)
    );
  }, [items, answeredResults, doubtMarksSet]);

  const reviewItems = useMemo(() => {
    if (!reviewOnly) return reviewCandidateItems;
    if (reviewSessionIds.length === 0) return [];
    const byId = new Map(items.map((it) => [it.id, it]));
    return reviewSessionIds
      .map((id) => byId.get(id))
      .filter((it): it is SignPracticeItem => Boolean(it));
  }, [reviewOnly, reviewCandidateItems, reviewSessionIds, items]);

  const startReviewMode = () => {
    const ids = reviewCandidateItems.map((it) => it.id);
    setMode('desafio');
    setReviewOnly(true);
    setReviewSessionIds(ids);
    setReviewIdx(0);
    setReviewPickedOption(null);
    setSelectedOption(null);
    setActiveStageIdx(0);
    setShowHint(false);
    setShowVideo(false);
  };

  const exitReviewMode = () => {
    setReviewOnly(false);
    setReviewSessionIds([]);
    setReviewIdx(0);
    setReviewPickedOption(null);
    setSelectedOption(null);
    setActiveStageIdx(0);
    setShowHint(false);
    setShowVideo(false);
  };

  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest.kind === 'alfabeto') {
      setMode('alfabeto');
      return;
    }
    if (focusRequest.kind === 'revisao') {
      const ids = items
        .filter(
          (it) =>
            answeredResults[it.id] === false ||
            doubtMarksSet.has(`${it.id}|etapa-1`) ||
            doubtMarksSet.has(`${it.id}|etapa-2`)
        )
        .map((it) => it.id);
      setMode('desafio');
      setReviewOnly(true);
      setReviewSessionIds(ids);
      setReviewIdx(0);
      setReviewPickedOption(null);
      setSelectedOption(null);
      setActiveStageIdx(0);
      setShowHint(false);
      setShowVideo(false);
      return;
    }
    setMode('desafio');
    setReviewOnly(false);
  }, [focusRequest?.seq]);

  const safeIdx = items.length > 0 ? currentIdx % items.length : 0;
  const safeReviewIdx = reviewItems.length > 0 ? reviewIdx % reviewItems.length : 0;
  const activeChallengeList = reviewOnly ? reviewItems : items;
  const activeChallengeIdx = reviewOnly ? safeReviewIdx : safeIdx;
  const currentItem = reviewOnly ? reviewItems[safeReviewIdx] : items[safeIdx] || items[0];
  const resolvedGuide3dId = items.some((it) => it.id === activeGuide3dId)
    ? activeGuide3dId
    : items[0]?.id || '';

  const currentAlphaEntry =
    LIBRAS_ALPHABET_ENTRIES[selectedAlphaIdx % LIBRAS_ALPHABET_ENTRIES.length] ||
    LIBRAS_ALPHABET_ENTRIES[0];

  const shuffledOptions = useMemo(() => {
    if (!currentItem) return [];
    const raw = [currentItem.sinalNome, ...currentItem.distratores];
    const shift = (activeChallengeIdx * 3 + 1) % raw.length;
    return [...raw.slice(shift), ...raw.slice(0, shift)];
  }, [currentItem, activeChallengeIdx]);

  const shuffledAlphaOptions = useMemo(() => {
    if (!currentAlphaEntry) return [];
    const raw = [currentAlphaEntry.item.sinalNome, ...currentAlphaEntry.item.distratores];
    const shift = (selectedAlphaIdx * 2 + 1) % raw.length;
    return [...raw.slice(shift), ...raw.slice(0, shift)];
  }, [currentAlphaEntry, selectedAlphaIdx]);

  const normalizedQuery = normalizeSearchText(quickSearch);
  const quickSearchResults = useMemo(() => {
    if (!normalizedQuery) {
      return { signs: [] as SignPracticeItem[], letters: [] as { entry: (typeof LIBRAS_ALPHABET_ENTRIES)[number]; index: number }[] };
    }

    const signs = items.filter((it) => {
      const hay = normalizeSearchText(
        `${it.sinalNome} ${it.categoria} ${it.contextoUso} ${it.configuracaoMao}`
      );
      return hay.includes(normalizedQuery);
    });

    const letters = LIBRAS_ALPHABET_ENTRIES.map((entry, index) => ({ entry, index })).filter(
      ({ entry }) => {
        if (normalizedQuery.length === 1) {
          return normalizeSearchText(entry.letter) === normalizedQuery;
        }
        const hay = normalizeSearchText(
          `letra ${entry.letter} ${entry.item.sinalNome} ${entry.item.contextoUso} ${entry.item.configuracaoMao} ${
            entry.hasMotion ? 'movimento dinamica' : 'estatica'
          }`
        );
        return hay.includes(normalizedQuery);
      }
    );

    return { signs, letters };
  }, [items, normalizedQuery]);

  const handleJumpToSign = (targetItem: SignPracticeItem) => {
    setMode('guia');
    setActiveGuide3dId(targetItem.id);
    setSelectedGuideId(targetItem.id);
    setQuickSearch('');
    window.setTimeout(() => {
      document.getElementById(`guia-sinal-${targetItem.id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 60);
  };

  const handleJumpToLetter = (alphaIndex: number) => {
    setMode('alfabeto');
    setAlphabetSubMode('explorar');
    setSelectedAlphaIdx(alphaIndex);
    setAlphaSelectedOption(null);
    setShowAlphaVideo(false);
    setQuickSearch('');
  };

  if (items.length === 0) return null;

  const totalAnswered = Object.keys(answeredResults).length;
  const totalCorrect = Object.values(answeredResults).filter(Boolean).length;
  const savedItemResult = currentItem ? answeredResults[currentItem.id] : undefined;
  const effectiveSelectedOption = reviewOnly ? reviewPickedOption : selectedOption;
  const isAnswered = reviewOnly
    ? reviewPickedOption !== null
    : selectedOption !== null || savedItemResult !== undefined;
  const isCorrect =
    effectiveSelectedOption !== null
      ? currentItem ? effectiveSelectedOption === currentItem.sinalNome : false
      : savedItemResult === true;

  const currentDoubtKey = currentItem ? `${currentItem.id}|etapa-${activeStageIdx + 1}` : '';
  const isCurrentDoubtMarked = currentItem ? doubtMarksSet.has(currentDoubtKey) : false;

  const alphaDoubtKey = `${currentAlphaEntry.id}|etapa-1`;
  const isAlphaDoubtMarked = doubtMarksSet.has(alphaDoubtKey);
  const isAlphaPracticed = alphabetPracticedSet.has(currentAlphaEntry.letter);

  const handleSelectOption = (option: string) => {
    if (!currentItem || isAnswered) return;
    const right = option === currentItem.sinalNome;
    if (reviewOnly) {
      setReviewPickedOption(option);
    } else {
      setSelectedOption(option);
    }
    if (!isPersistedStudent) {
      setLocalAnsweredResults((prev) => ({
        ...prev,
        [currentItem.id]: right,
      }));
    }
    onRecordSignAnswer?.(currentItem.id, right, activeStageIdx);
  };

  const handleToggleHint = () => {
    const nextShow = !showHint;
    setShowHint(nextShow);
    if (nextShow) {
      onRecordSignHint?.(currentItem.id);
    }
  };

  const handleMarkDoubt = (itemId: string, stageIdx: number) => {
    const key = `${itemId}|etapa-${stageIdx + 1}`;
    if (!isPersistedStudent) {
      setLocalDoubtMarks((prev) => (prev.includes(key) ? prev : [...prev, key]));
    }
    onMarkSignDoubt?.(itemId, stageIdx);
  };

  const goToSignIndex = (nextIdx: number) => {
    if (reviewOnly) {
      const safeNext = reviewItems.length > 0 ? nextIdx % reviewItems.length : 0;
      setReviewIdx(safeNext);
      setReviewPickedOption(null);
      setActiveStageIdx(0);
      setShowHint(false);
      setShowVideo(false);
      return;
    }
    const safeNext = items.length > 0 ? nextIdx % items.length : 0;
    setCurrentIdx(safeNext);
    setActiveStageIdx(0);
    setSelectedOption(null);
    setShowHint(false);
    setShowVideo(false);
    onChangeSignIndex?.(safeNext);
  };

  const handleResetPractice = () => {
    setCurrentIdx(0);
    setActiveStageIdx(0);
    setSelectedOption(null);
    setShowHint(false);
    setShowVideo(false);
    if (!isPersistedStudent) {
      setLocalAnsweredResults({});
    }
    onResetSignPractice?.();
  };

  const handlePracticeAlphaLetter = (letter: string) => {
    if (!isPersistedStudent) {
      setLocalAlphabetPracticed((prev) => (prev.includes(letter) ? prev : [...prev, letter]));
    }
    onPracticeAlphabet?.(letter);
  };

  const handleSelectAlphaOption = (opt: string) => {
    if (alphaSelectedOption !== null) return;
    const right = opt === currentAlphaEntry.item.sinalNome;
    setAlphaSelectedOption(opt);
    if (right) {
      handlePracticeAlphaLetter(currentAlphaEntry.letter);
    }
    onRecordAlphabetAttempt?.(currentAlphaEntry.id, currentAlphaEntry.letter, right);
  };

  const handleNextAlpha = () => {
    setAlphaSelectedOption(null);
    setSelectedAlphaIdx((prev) => (prev + 1) % LIBRAS_ALPHABET_ENTRIES.length);
  };

  const handleProjectContent = () => {
    if (mode === 'alfabeto') {
      const slides = LIBRAS_ALPHABET_ENTRIES.map(
        (entry) =>
          `Letra ${entry.letter}${entry.hasMotion ? ' (Com movimento)' : ' (Estática)'}\n\n` +
          `Configuração de mão: ${entry.handshapeTip}\n` +
          `Orientação: ${entry.orientationTip}\n` +
          `Movimento: ${entry.movementTip}` +
          (entry.confusionAlert ? `\n\nAtenção: ${entry.confusionAlert}` : '')
      );
      const video = LIBRAS_ALPHABET_ENTRIES[0].item.videoApoio;
      onProject({
        titulo: 'Alfabeto Manual em Libras (A–Z)',
        meta: 'Datilologia · Configurações de Mão e Letras com Movimento',
        slides,
        videos: video ? [video] : [],
      });
      return;
    }

    const slides = items.map((sign, i) => {
      const stepsText = sign.etapasMovimento
        .map((st) => `${st.labelCompleta}: ${st.descricao}`)
        .join('\n');
      return `${i + 1}. Sinal: ${sign.sinalNome.toUpperCase()}${
        sign.isSinalComposto ? ' (Sinal em 2 etapas)' : ''
      }\n\n${stepsText}\n\nConfiguração de Mão: ${sign.configuracaoMao}\nPonto de Articulação: ${
        sign.pontoArticulacao
      }\nExpressão Não-Manual: ${sign.expressaoNaoManual}\n\nUso em sala: ${sign.contextoUso}`;
    });
    const videos = items
      .map((i) => i.videoApoio)
      .filter((v): v is NonNullable<typeof v> => Boolean(v));
    const uniqueVideos = Array.from(new Map(videos.map((v) => [v.id, v])).values());

    onProject({
      titulo: 'Guia Visual de Sinais Básicos em Libras',
      meta: 'Saudações, Convivência Escolar e Boas Práticas',
      slides,
      videos: uniqueVideos,
    });
  };

  return (
    <section
      id="pratica-sinais-section"
      aria-labelledby="titulo-pratica-sinais"
      className="scroll-mt-24 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--es-border)] pb-4">
        <div>
          <p className="text-xs font-semibold text-[var(--es-green)]">
            Prática Visual de Fixação · Motor 3D / 2D Interativo e YouTube
          </p>
          <h2
            id="titulo-pratica-sinais"
            className="mt-1 text-xl font-extrabold text-[var(--es-blue-dark)]"
          >
            Sinais Escolares e Alfabeto Manual em Libras (A–Z)
          </h2>
          <p className="mt-1 text-sm text-[var(--es-muted)] max-w-2xl">
            Gire o intérprete 3D ou alterne para o modo 2D ilustrado, pause nas etapas do movimento
            e pratique tanto os {items.length} sinais cotidianos quanto todas as 26 letras da
            datilologia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Modo da atividade com sinais em 3D"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--es-bg)] p-1 border border-[var(--es-border)]"
          >
            <button
              id="sinais-tab-desafio"
              type="button"
              role="tab"
              aria-selected={mode === 'desafio'}
              aria-controls="sinais-panel-desafio"
              tabIndex={mode === 'desafio' ? 0 : -1}
              onKeyDown={(e) =>
                handleTabListKeyDown(
                  e,
                  ['desafio', 'alfabeto', 'soletrar', 'guia'] as const,
                  'desafio',
                  setMode
                )
              }
              onClick={() => setMode('desafio')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'desafio'
                  ? 'bg-[var(--es-btn-blue)] text-white'
                  : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Desafio 3D ({items.length})</span>
            </button>
            <button
              id="sinais-tab-alfabeto"
              type="button"
              role="tab"
              aria-selected={mode === 'alfabeto'}
              aria-controls="sinais-panel-alfabeto"
              tabIndex={mode === 'alfabeto' ? 0 : -1}
              onKeyDown={(e) =>
                handleTabListKeyDown(
                  e,
                  ['desafio', 'alfabeto', 'soletrar', 'guia'] as const,
                  'alfabeto',
                  setMode
                )
              }
              onClick={() => setMode('alfabeto')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'alfabeto'
                  ? 'bg-[var(--es-btn-blue)] text-white'
                  : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Alfabeto A–Z (26)</span>
            </button>
            <button
              id="sinais-tab-soletrar"
              type="button"
              role="tab"
              aria-selected={mode === 'soletrar'}
              aria-controls="sinais-panel-soletrar"
              tabIndex={mode === 'soletrar' ? 0 : -1}
              onKeyDown={(e) =>
                handleTabListKeyDown(
                  e,
                  ['desafio', 'alfabeto', 'soletrar', 'guia'] as const,
                  'soletrar',
                  setMode
                )
              }
              onClick={() => setMode('soletrar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'soletrar'
                  ? 'bg-[var(--es-btn-blue)] text-white'
                  : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
              }`}
            >
              <Type className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Soletrar nomes</span>
            </button>
            <button
              id="sinais-tab-guia"
              type="button"
              role="tab"
              aria-selected={mode === 'guia'}
              aria-controls="sinais-panel-guia"
              tabIndex={mode === 'guia' ? 0 : -1}
              onKeyDown={(e) =>
                handleTabListKeyDown(
                  e,
                  ['desafio', 'alfabeto', 'soletrar', 'guia'] as const,
                  'guia',
                  setMode
                )
              }
              onClick={() => setMode('guia')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'guia'
                  ? 'bg-[var(--es-btn-blue)] text-white'
                  : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guia 3D + Vídeos</span>
            </button>
          </div>

          {mode !== 'soletrar' && (
            <button
              type="button"
              onClick={handleProjectContent}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{mode === 'alfabeto' ? 'Projetar alfabeto' : 'Projetar sinais'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Busca rápida de sinais e letras A-Z */}
      <div className="relative">
        <div className="flex items-center gap-2 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-2 focus-within:border-[var(--es-blue)] focus-within:ring-2 focus-within:ring-[var(--es-blue-soft)]">
          <Search className="h-4 w-4 text-[var(--es-muted)] shrink-0" aria-hidden="true" />
          <label htmlFor="busca-rapida-sinais" className="sr-only">
            Buscar sinal, categoria ou letra do alfabeto manual
          </label>
          <input
            id="busca-rapida-sinais"
            type="search"
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setQuickSearch('');
                return;
              }
              if (e.key === 'Enter' && normalizedQuery) {
                e.preventDefault();
                if (normalizedQuery.length === 1 && quickSearchResults.letters.length > 0) {
                  handleJumpToLetter(quickSearchResults.letters[0].index);
                } else if (quickSearchResults.signs.length > 0) {
                  handleJumpToSign(quickSearchResults.signs[0]);
                } else if (quickSearchResults.letters.length > 0) {
                  handleJumpToLetter(quickSearchResults.letters[0].index);
                }
              }
            }}
            placeholder="Busca rápida: digite um sinal, categoria ou letra (ex.: OBRIGADO, K, Escola)..."
            className="w-full bg-transparent text-xs sm:text-sm text-[var(--es-text)] placeholder:text-[var(--es-muted)] focus:outline-none"
          />
          {quickSearch && (
            <button
              type="button"
              onClick={() => setQuickSearch('')}
              aria-label="Limpar busca rápida"
              className="rounded p-0.5 text-[var(--es-muted)] hover:bg-[var(--es-surface)] hover:text-[var(--es-blue-dark)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {normalizedQuery && (
          <div
            role="region"
            aria-label="Resultados da busca rápida de sinais e letras"
            className="mt-2 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3 space-y-2.5"
          >
            {quickSearchResults.signs.length === 0 && quickSearchResults.letters.length === 0 ? (
              <p className="text-xs text-[var(--es-muted)]">
                Nenhum sinal ou letra encontrado para <strong>“{quickSearch.trim()}”</strong>.
              </p>
            ) : (
              <>
                {quickSearchResults.letters.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--es-muted)]">
                      Letras do alfabeto ({quickSearchResults.letters.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {quickSearchResults.letters.slice(0, 12).map(({ entry, index }) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => handleJumpToLetter(index)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:border-[var(--es-blue)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer"
                        >
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--es-btn-blue)] text-[11px] font-extrabold text-white">
                            {entry.letter}
                          </span>
                          <span>
                            Letra {entry.letter}
                            {entry.hasMotion ? ' · com movimento' : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {quickSearchResults.signs.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--es-muted)]">
                      Sinais escolares ({quickSearchResults.signs.length})
                    </p>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                      {quickSearchResults.signs.slice(0, 9).map((sign) => (
                        <button
                          key={sign.id}
                          type="button"
                          onClick={() => handleJumpToSign(sign)}
                          className="flex flex-col items-start rounded-md border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-left hover:border-[var(--es-blue)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer"
                        >
                          <span className="text-xs font-extrabold text-[var(--es-blue-dark)]">
                            {sign.sinalNome}
                          </span>
                          <span className="text-[11px] text-[var(--es-muted)] truncate w-full">
                            {sign.categoria} · Abrir guia 3D
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* ABA 1: DESAFIO 3D DOS SINAIS */}
      {mode === 'desafio' && (
        <div
          id="sinais-panel-desafio"
          role="tabpanel"
          aria-labelledby="sinais-tab-desafio"
          className="space-y-4"
        >
          {(reviewCandidateItems.length > 0 || reviewOnly) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--es-amber)] bg-[var(--es-amber-soft)] px-3.5 py-2 text-xs">
              <div className="flex items-center gap-2 text-[var(--es-text)]">
                <Flag className="h-3.5 w-3.5 text-[var(--es-amber-text)] shrink-0" aria-hidden="true" />
                <span>
                  {reviewOnly ? (
                    <>
                      <strong className="text-[var(--es-amber-text)]">Modo revisão ativo:</strong>{' '}
                      {reviewItems.length === 0
                        ? 'nenhum sinal pendente para revisar.'
                        : `revisando ${reviewItems.length} ${
                            reviewItems.length === 1
                              ? 'sinal com erro ou dúvida'
                              : 'sinais com erro ou dúvida'
                          }.`}
                    </>
                  ) : (
                    <>
                      Você tem{' '}
                      <strong className="text-[var(--es-amber-text)]">
                        {reviewCandidateItems.length}{' '}
                        {reviewCandidateItems.length === 1
                          ? 'sinal marcado para revisão'
                          : 'sinais marcados para revisão'}
                      </strong>{' '}
                      (erros ou dúvidas).
                    </>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={reviewOnly ? exitReviewMode : startReviewMode}
                className={`rounded-md px-3 py-1 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  reviewOnly
                    ? 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)]'
                    : 'bg-[var(--es-btn-blue)] text-white hover:bg-[var(--es-btn-blue-hover)]'
                }`}
              >
                {reviewOnly
                  ? 'Voltar para todos os sinais'
                  : `Revisar erros e dúvidas (${reviewCandidateItems.length})`}
              </button>
            </div>
          )}

          {!currentItem ? (
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-green-soft)] p-6 text-center space-y-2">
              <CheckCircle2 className="h-7 w-7 mx-auto text-[var(--es-green)]" aria-hidden="true" />
              <p className="text-sm font-extrabold text-[var(--es-green)]">
                Nenhum sinal com erro ou dúvida para revisar!
              </p>
              <button
                type="button"
                onClick={exitReviewMode}
                className="mt-1 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer"
              >
                Continuar desafio completo
              </button>
            </div>
          ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.12fr_1fr] items-start">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--es-muted)] tabular-nums">
              <span>
                {reviewOnly ? 'Revisão' : 'Sinal'} {activeChallengeIdx + 1} de{' '}
                {activeChallengeList.length} · {currentItem.categoria}
                {currentItem.isSinalComposto ? ' · Sequência em 2 etapas' : ''}
              </span>
              <span className="text-[var(--es-green)]">
                Acertos: {totalCorrect} / {totalAnswered}
              </span>
            </div>

            <Suspense fallback={<SignPlayerFallback />}>
              <SignMotionPlayer
                item={currentItem}
                hideLabelSpoiler={!isAnswered}
                onStepChange={setActiveStageIdx}
              />
            </Suspense>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleHint}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {showHint ? 'Ocultar dica dos parâmetros' : 'Dica: observar parâmetros'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleMarkDoubt(currentItem.id, activeStageIdx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    isCurrentDoubtMarked
                      ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-amber-text)]'
                      : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-amber-soft)]'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isCurrentDoubtMarked
                      ? `Dúvida marcada (Etapa ${activeStageIdx + 1})`
                      : `Tenho dúvida na Etapa ${activeStageIdx + 1}`}
                  </span>
                </button>
              </div>

              {totalAnswered > 0 && (
                <button
                  type="button"
                  onClick={handleResetPractice}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--es-muted)] hover:text-[var(--es-blue-dark)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reiniciar série</span>
                </button>
              )}
            </div>

            {showHint && (
              <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-blue-soft)] p-3.5 text-xs text-[var(--es-text)] space-y-1.5">
                <p>
                  <strong>Configuração da(s) mão(s):</strong> {currentItem.configuracaoMao}
                </p>
                <p>
                  <strong>Ponto de articulação:</strong> {currentItem.pontoArticulacao}
                </p>
                <p>
                  <strong>Expressão facial:</strong> {currentItem.expressaoNaoManual}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--es-text)]">
                Qual expressão em Libras esta demonstração em 3D representa?
              </h3>
              <p className="text-xs text-[var(--es-muted)] mt-1">
                Observe a posição exata dos dedos, o ponto de contato no rosto/peito e a trajetória
                em 3D antes de responder.
              </p>
            </div>

            {!reviewOnly && savedItemResult !== undefined && selectedOption === null && (
              <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3 py-2 text-xs font-semibold text-[var(--es-blue-dark)]">
                Progresso recuperado:{' '}
                {savedItemResult
                  ? 'você já acertou este sinal nesta série.'
                  : 'este sinal ficou marcado para revisão nesta série.'}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5">
              {shuffledOptions.map((opt) => {
                const isRightOption = opt === currentItem.sinalNome;
                const isChosen = opt === effectiveSelectedOption;

                let btnClass =
                  'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:border-[var(--es-blue)] hover:bg-[var(--es-blue-soft)]';
                if (isAnswered) {
                  if (isRightOption) {
                    btnClass =
                      'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]';
                  } else if (isChosen) {
                    btnClass =
                      'border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] text-[var(--es-danger-text)]';
                  } else {
                    btnClass = 'border-[var(--es-border)] bg-[var(--es-bg)] opacity-65';
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(opt)}
                    className={`flex items-center justify-between gap-3 rounded-lg border-2 px-4 py-3 text-left text-sm font-bold transition-colors cursor-pointer disabled:cursor-default ${btnClass}`}
                  >
                    <span>{opt}</span>
                    {isAnswered && isRightOption && (
                      <CheckCircle2 className="h-5 w-5 shrink-0" aria-label="Resposta correta" />
                    )}
                    {isAnswered && isChosen && !isRightOption && (
                      <XCircle className="h-5 w-5 shrink-0" aria-label="Resposta incorreta" />
                    )}
                  </button>
                );
              })}
            </div>

            {isAnswered && (
              <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-green-soft)] p-4 text-xs sm:text-sm text-[var(--es-text)] space-y-2.5">
                <p className="font-extrabold text-[var(--es-green)]">
                  {isCorrect
                    ? `Muito bem! Este é o sinal de "${currentItem.sinalNome}".`
                    : `Este sinal representa "${currentItem.sinalNome}".`}
                </p>
                <div className="space-y-1 text-xs">
                  {currentItem.etapasMovimento.map((step, i) => (
                    <p key={i}>
                      <strong>{step.labelCompleta}:</strong> {step.descricao}
                    </p>
                  ))}
                </div>
                <p className="leading-relaxed text-xs">
                  <strong>Quando usar em sala:</strong> {currentItem.contextoUso}
                </p>

                {currentItem.videoApoio && (
                  <div className="pt-1 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setShowVideo((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                    >
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {showVideo
                          ? 'Ocultar vídeo do YouTube'
                          : 'Assistir demonstração real no YouTube'}
                      </span>
                    </button>
                    {showVideo && (
                      <YouTubeVideoCard video={currentItem.videoApoio} compact defaultExpanded />
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--es-border)]">
              <div className="flex flex-wrap gap-1.5">
                {activeChallengeList.map((it, idx) => (
                  <button
                    key={it.id}
                    type="button"
                    aria-label={`Ir para ${reviewOnly ? 'revisão' : 'sinal'} ${idx + 1}: ${it.sinalNome}`}
                    onClick={() => goToSignIndex(idx)}
                    className={`h-2.5 w-6 rounded-sm transition-colors cursor-pointer ${
                      idx === activeChallengeIdx
                        ? 'bg-[var(--es-btn-blue)]'
                        : answeredResults[it.id] === true
                        ? 'bg-[var(--es-btn-green)]'
                        : answeredResults[it.id] === false
                        ? 'bg-[var(--es-danger-text)]'
                        : 'bg-[var(--es-border)]'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => goToSignIndex(activeChallengeIdx + 1)}
                className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap"
              >
                {reviewOnly ? 'Próximo da revisão →' : 'Próximo sinal →'}
              </button>
            </div>
          </div>
        </div>
          )}
        </div>
      )}

      {/* ABA 2: ALFABETO MANUAL A-Z */}
      {mode === 'alfabeto' && (
        <div
          id="sinais-panel-alfabeto"
          role="tabpanel"
          aria-labelledby="sinais-tab-alfabeto"
          className="space-y-5"
        >
          {/* Subcontroles + legenda do alfabeto */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-3.5">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[var(--es-blue-dark)]">
                Datilologia Completa (A–Z) · {alphabetPracticedSet.size} de 26 letras praticadas
              </p>
              <p className="text-[11px] text-[var(--es-muted)]">
                Letras com indicador <Activity className="inline h-3 w-3 text-[var(--es-amber-text)]" aria-hidden="true" /> possuem movimento obrigatório em Libras (H, J, K, X, Z).
              </p>
            </div>

            <div
              role="group"
              aria-label="Modo de estudo do alfabeto"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] p-1"
            >
              <button
                type="button"
                onClick={() => {
                  setAlphabetSubMode('explorar');
                  setAlphaSelectedOption(null);
                }}
                className={`rounded-md px-3 py-1 text-xs font-bold cursor-pointer transition-colors ${
                  alphabetSubMode === 'explorar'
                    ? 'bg-[var(--es-btn-blue)] text-white'
                    : 'text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                }`}
              >
                Explorar A–Z
              </button>
              <button
                type="button"
                onClick={() => {
                  setAlphabetSubMode('treino');
                  setAlphaSelectedOption(null);
                }}
                className={`rounded-md px-3 py-1 text-xs font-bold cursor-pointer transition-colors ${
                  alphabetSubMode === 'treino'
                    ? 'bg-[var(--es-btn-green)] text-white'
                    : 'text-[var(--es-text)] hover:bg-[var(--es-green-soft)]'
                }`}
              >
                Treino de Reconhecimento
              </button>
            </div>
          </div>

          {/* Grade interativa A-Z */}
          <div
            role="group"
            aria-label="Selecionar letra do alfabeto manual em Libras"
            className="grid grid-cols-7 sm:grid-cols-13 gap-1.5"
          >
            {LIBRAS_ALPHABET_ENTRIES.map((entry, idx) => {
              const isSelected = idx === selectedAlphaIdx % LIBRAS_ALPHABET_ENTRIES.length;
              const practiced = alphabetPracticedSet.has(entry.letter);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setSelectedAlphaIdx(idx);
                    setAlphaSelectedOption(null);
                  }}
                  aria-pressed={isSelected}
                  title={`Letra ${entry.letter}${entry.hasMotion ? ' (com movimento)' : ''}`}
                  className={`relative flex flex-col items-center justify-center rounded-lg border py-2 text-sm font-extrabold transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[var(--es-blue)] bg-[var(--es-btn-blue)] text-white shadow-sm'
                      : practiced
                      ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)] hover:brightness-95'
                      : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)]'
                  }`}
                >
                  <span>{entry.letter}</span>
                  {entry.hasMotion && (
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 h-1 w-3 rounded-full ${
                        isSelected ? 'bg-[#F0B85C]' : 'bg-[var(--es-amber)]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Palco único 3D/2D + Painel didático da letra */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.12fr_1fr] items-start">
            <div className="space-y-3">
              <Suspense fallback={<SignPlayerFallback />}>
                <SignMotionPlayer
                  item={currentAlphaEntry.item}
                  hideLabelSpoiler={alphabetSubMode === 'treino' && alphaSelectedOption === null}
                />
              </Suspense>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handlePracticeAlphaLetter(currentAlphaEntry.letter)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    isAlphaPracticed
                      ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                      : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-blue-dark)] hover:bg-[var(--es-green-soft)]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isAlphaPracticed ? 'Letra praticada ✓' : 'Marcar letra como praticada'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleMarkDoubt(currentAlphaEntry.id, 0)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    isAlphaDoubtMarked
                      ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-amber-text)]'
                      : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-amber-soft)]'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isAlphaDoubtMarked ? 'Dúvida registrada para o professor' : 'Tenho dúvida nesta letra'}
                  </span>
                </button>
              </div>
            </div>

            {alphabetSubMode === 'explorar' ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--es-btn-blue)] text-xl font-extrabold text-white">
                        {currentAlphaEntry.letter}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-[var(--es-muted)]">
                          Alfabeto Manual em Libras
                        </p>
                        <h3 className="text-lg font-extrabold text-[var(--es-blue-dark)]">
                          Letra {currentAlphaEntry.letter}
                        </h3>
                      </div>
                    </div>
                    <span
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                        currentAlphaEntry.hasMotion
                          ? 'bg-[var(--es-amber-soft)] text-[var(--es-amber-text)]'
                          : 'bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                      }`}
                    >
                      {currentAlphaEntry.hasMotion ? 'Com movimento' : 'Configuração estática'}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs text-[var(--es-text)] leading-relaxed pt-1">
                    <p>
                      <strong>Configuração da mão:</strong> {currentAlphaEntry.handshapeTip}
                    </p>
                    <p>
                      <strong>Orientação da palma:</strong> {currentAlphaEntry.orientationTip}
                    </p>
                    <p>
                      <strong>Movimento:</strong> {currentAlphaEntry.movementTip}
                    </p>
                  </div>

                  {currentAlphaEntry.confusionAlert && (
                    <div className="rounded-lg border border-[var(--es-amber)] bg-[var(--es-amber-soft)] p-3 text-xs text-[var(--es-text)] flex items-start gap-2">
                      <AlertTriangle
                        className="h-4 w-4 shrink-0 text-[var(--es-amber-text)] mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Ponto de atenção:</strong> {currentAlphaEntry.confusionAlert}
                      </span>
                    </div>
                  )}
                </div>

                {currentAlphaEntry.item.videoApoio && (
                  <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[var(--es-blue-dark)]">
                        Vídeo real de apoio — Letra {currentAlphaEntry.letter} (Incluir Tecnologia)
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAlphaVideo((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{showAlphaVideo ? 'Ocultar vídeo' : 'Abrir vídeo'}</span>
                      </button>
                    </div>
                    {showAlphaVideo && (
                      <YouTubeVideoCard
                        video={currentAlphaEntry.item.videoApoio}
                        compact
                        defaultExpanded
                      />
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedAlphaIdx(
                        (prev) =>
                          (prev - 1 + LIBRAS_ALPHABET_ENTRIES.length) %
                          LIBRAS_ALPHABET_ENTRIES.length
                      )
                    }
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                  >
                    ← Letra anterior
                  </button>
                  <button
                    type="button"
                    onClick={handleNextAlpha}
                    className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer"
                  >
                    Próxima letra →
                  </button>
                </div>
              </div>
            ) : (
              /* Submodo Treino Rápido A-Z */
              <div className="space-y-4">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[var(--es-text)]">
                    Qual letra do alfabeto manual está sendo sinalizada?
                  </h3>
                  <p className="text-xs text-[var(--es-muted)] mt-1">
                    Observe a posição exata do polegar (por fora no F, por dentro no T, ao lado no
                    A, na frente no S) e os movimentos de H, J, K, X e Z.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {shuffledAlphaOptions.map((opt) => {
                    const isRight = opt === currentAlphaEntry.item.sinalNome;
                    const isChosen = opt === alphaSelectedOption;
                    const answered = alphaSelectedOption !== null;

                    let cls =
                      'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:border-[var(--es-blue)] hover:bg-[var(--es-blue-soft)]';
                    if (answered) {
                      if (isRight) {
                        cls =
                          'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]';
                      } else if (isChosen) {
                        cls =
                          'border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] text-[var(--es-danger-text)]';
                      } else {
                        cls = 'border-[var(--es-border)] bg-[var(--es-bg)] opacity-65';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={answered}
                        onClick={() => handleSelectAlphaOption(opt)}
                        className={`flex items-center justify-between gap-2 rounded-lg border-2 px-4 py-3 text-left text-sm font-bold transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        <span>{opt}</span>
                        {answered && isRight && (
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        {answered && isChosen && !isRight && (
                          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {alphaSelectedOption !== null && (
                  <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-green-soft)] p-4 text-xs text-[var(--es-text)] space-y-1.5">
                    <p className="font-extrabold text-[var(--es-green)]">
                      {alphaSelectedOption === currentAlphaEntry.item.sinalNome
                        ? `Correto! Esta é a ${currentAlphaEntry.item.sinalNome}.`
                        : `A resposta correta é ${currentAlphaEntry.item.sinalNome}.`}
                    </p>
                    <p>{currentAlphaEntry.handshapeTip}</p>
                    {currentAlphaEntry.confusionAlert && (
                      <p className="font-semibold">{currentAlphaEntry.confusionAlert}</p>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-end pt-2 border-t border-[var(--es-border)]">
                  <button
                    type="button"
                    onClick={handleNextAlpha}
                    className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer"
                  >
                    Próxima letra →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA 3: GUIA DE ESTUDO 3D + VIDEOS */}
      {mode === 'guia' && (
        <div
          id="sinais-panel-guia"
          role="tabpanel"
          aria-labelledby="sinais-tab-guia"
          className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((item) => {
            const isExpanded = selectedGuideId === item.id;
            const is3dActive = resolvedGuide3dId === item.id;
            const guideDoubtMarked =
              doubtMarksSet.has(`${item.id}|etapa-1`) || doubtMarksSet.has(`${item.id}|etapa-2`);

            return (
              <article
                id={`guia-sinal-${item.id}`}
                key={item.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors ${
                  is3dActive
                    ? 'border-[var(--es-blue)] bg-[var(--es-bg)] ring-1 ring-[var(--es-blue-soft)]'
                    : 'border-[var(--es-border)] bg-[var(--es-bg)]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div
                      role="group"
                      aria-label={`Visualização de ${item.sinalNome}`}
                      className="flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveGuide3dId(item.id)}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          is3dActive
                            ? 'bg-[var(--es-btn-blue)] text-white'
                            : 'text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                        }`}
                      >
                        <Box className="h-3 w-3" aria-hidden="true" />
                        <span>Modelo 3D</span>
                      </button>
                      {item.videoApoio && (
                        <button
                          type="button"
                          onClick={() => {
                            if (is3dActive) {
                              const fallback = items.find((other) => other.id !== item.id);
                              if (fallback) setActiveGuide3dId(fallback.id);
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                            !is3dActive
                              ? 'bg-[var(--es-btn-green)] text-white'
                              : 'text-[var(--es-text)] hover:bg-[var(--es-green-soft)]'
                          }`}
                        >
                          <Video className="h-3 w-3" aria-hidden="true" />
                          <span>YouTube</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {is3dActive ? (
                    <Suspense fallback={<SignPlayerFallback />}>
                      <SignMotionPlayer item={item} />
                    </Suspense>
                  ) : item.videoApoio ? (
                    <YouTubeVideoCard video={item.videoApoio} compact />
                  ) : null}

                  <div>
                    <p className="text-xs font-semibold text-[var(--es-muted)]">
                      {item.categoria}
                      {item.isSinalComposto ? ' · Sequência em 2 etapas' : ''}
                    </p>
                    <h3 className="text-lg font-extrabold text-[var(--es-blue-dark)]">
                      {item.sinalNome}
                    </h3>
                  </div>

                  <p className="text-xs text-[var(--es-muted)] leading-relaxed">
                    {item.contextoUso}
                  </p>

                  {isExpanded && (
                    <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] p-3 text-xs text-[var(--es-text)] space-y-1.5">
                      {item.etapasMovimento.map((st, idx) => (
                        <p key={idx}>
                          <strong>{st.labelCompleta}:</strong> {st.descricao}
                        </p>
                      ))}
                      <p>
                        <strong>Local:</strong> {item.pontoArticulacao}
                      </p>
                      <p>
                        <strong>Expressão:</strong> {item.expressaoNaoManual}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedGuideId(isExpanded ? null : item.id)}
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer"
                  >
                    {isExpanded ? 'Ocultar detalhes das etapas' : 'Ver etapas e parâmetros'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMarkDoubt(item.id, 0)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                      guideDoubtMarked
                        ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-amber-text)]'
                        : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
                    }`}
                  >
                    <Flag className="h-3 w-3" aria-hidden="true" />
                    <span>{guideDoubtMarked ? 'Dúvida registrada' : 'Dúvida'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ABA: SOLETRADOR ANIMADO DE NOMES / PALAVRAS (DATILOLOGIA) */}
      {mode === 'soletrar' && (
        <div
          id="sinais-panel-soletrar"
          role="tabpanel"
          aria-labelledby="sinais-tab-soletrar"
        >
          <Suspense fallback={<SignPlayerFallback />}>
            <FingerspellingTranslator onProject={onProject} />
          </Suspense>
        </div>
      )}
    </section>
  );
}
