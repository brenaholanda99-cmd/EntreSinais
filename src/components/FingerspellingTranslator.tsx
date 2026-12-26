import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  MonitorPlay,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Type,
  Video,
} from 'lucide-react';
import { LIBRAS_ALPHABET_ENTRIES, type AlphabetEntry } from '../data/alphabetData';
import type { ProjectionPayload } from '../types/entresinais';
import { YouTubeVideoCard } from './YouTubeVideoCard';

const SignMotionPlayer = lazy(() =>
  import('./SignMotionPlayer').then((m) => ({ default: m.SignMotionPlayer }))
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

interface FingerspellingTranslatorProps {
  onProject: (payload: ProjectionPayload) => void;
}

type SpellingToken =
  | {
      kind: 'letter';
      id: string;
      originalChar: string;
      baseLetter: string;
      entry: AlphabetEntry;
      isRepeated: boolean;
      isCedilla: boolean;
      isAccented: boolean;
    }
  | {
      kind: 'space';
      id: string;
    };

const QUICK_EXAMPLES = ['LIBRAS', 'ESCOLA', 'BRASIL', 'ANA', 'JOÃO'];

const ALPHABET_BY_LETTER = new Map<string, AlphabetEntry>(
  LIBRAS_ALPHABET_ENTRIES.map((entry) => [entry.letter.toUpperCase(), entry])
);

function parseSpellingText(raw: string): {
  tokens: SpellingToken[];
  letterCount: number;
  skippedChars: string[];
  hasAccentsOrCedilla: boolean;
} {
  const tokens: SpellingToken[] = [];
  const skippedSet = new Set<string>();
  let letterCount = 0;
  let lastBaseLetter: string | null = null;
  let hasAccentsOrCedilla = false;

  const trimmed = raw.trim().replace(/\s+/g, ' ');
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === ' ') {
      if (tokens.length > 0 && tokens[tokens.length - 1].kind !== 'space') {
        tokens.push({ kind: 'space', id: `sp-${i}` });
      }
      lastBaseLetter = null;
      continue;
    }

    const upper = ch.toUpperCase();
    const isCedilla = upper === 'Ç';
    const baseLetter = upper.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const entry = ALPHABET_BY_LETTER.get(baseLetter);

    if (!entry) {
      skippedSet.add(ch);
      continue;
    }

    const isAccented = baseLetter !== upper;
    if (isAccented || isCedilla) hasAccentsOrCedilla = true;

    tokens.push({
      kind: 'letter',
      id: `tk-${i}-${baseLetter}`,
      originalChar: upper,
      baseLetter,
      entry,
      isRepeated: lastBaseLetter === baseLetter,
      isCedilla,
      isAccented,
    });
    lastBaseLetter = baseLetter;
    letterCount += 1;
  }

  return {
    tokens,
    letterCount,
    skippedChars: Array.from(skippedSet),
    hasAccentsOrCedilla,
  };
}

export function FingerspellingTranslator({ onProject }: FingerspellingTranslatorProps) {
  const [inputText, setInputText] = useState('LIBRAS');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [letterDurationMs, setLetterDurationMs] = useState(1800);
  const [showLetterVideo, setShowLetterVideo] = useState(false);
  const [completedOnce, setCompletedOnce] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const parsed = useMemo(() => parseSpellingText(inputText), [inputText]);
  const { tokens, letterCount, skippedChars, hasAccentsOrCedilla } = parsed;

  const safeIdx = tokens.length > 0 ? Math.min(currentIdx, tokens.length - 1) : 0;
  const activeToken = tokens[safeIdx] || null;

  // Keeps the WebGL stage mounted with the last shown letter during inter-word space pauses
  const lastLetterToken = useMemo(() => {
    if (activeToken?.kind === 'letter') return activeToken;
    for (let i = safeIdx - 1; i >= 0; i--) {
      const tk = tokens[i];
      if (tk.kind === 'letter') return tk;
    }
    return tokens.find((tk): tk is Extract<SpellingToken, { kind: 'letter' }> => tk.kind === 'letter') || null;
  }, [activeToken, safeIdx, tokens]);

  // Clear timer helper
  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!isPlaying || tokens.length === 0) return;

    const currentToken = tokens[safeIdx];
    const delay =
      currentToken?.kind === 'space'
        ? Math.max(500, Math.round(letterDurationMs * 0.65))
        : letterDurationMs;

    timerRef.current = setTimeout(() => {
      if (safeIdx < tokens.length - 1) {
        setCurrentIdx((prev) => Math.min(tokens.length - 1, prev + 1));
      } else if (loop) {
        setCurrentIdx(0);
      } else {
        setIsPlaying(false);
        setCompletedOnce(true);
      }
    }, delay);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, safeIdx, tokens, letterDurationMs, loop]);

  const handleInputChange = (value: string) => {
    setInputText(value);
    setCurrentIdx(0);
    setIsPlaying(false);
    setCompletedOnce(false);
    setShowLetterVideo(false);
  };

  const handlePickExample = (word: string) => {
    setInputText(word);
    setCurrentIdx(0);
    setCompletedOnce(false);
    setShowLetterVideo(false);
    setIsPlaying(true);
  };

  const handlePlayToggle = () => {
    if (tokens.length === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (safeIdx >= tokens.length - 1 && !loop) {
      setCurrentIdx(0);
    }
    setCompletedOnce(false);
    setIsPlaying(true);
  };

  const handleRestart = () => {
    setCurrentIdx(0);
    setCompletedOnce(false);
    setShowLetterVideo(false);
    setIsPlaying(tokens.length > 0);
  };

  const handleStep = (delta: -1 | 1) => {
    if (tokens.length === 0) return;
    setIsPlaying(false);
    setCompletedOnce(false);
    setShowLetterVideo(false);
    setCurrentIdx((prev) => {
      const next = prev + delta;
      if (next < 0) return 0;
      if (next >= tokens.length) return tokens.length - 1;
      return next;
    });
  };

  const handleJumpTo = (idx: number) => {
    setIsPlaying(false);
    setCompletedOnce(false);
    setShowLetterVideo(false);
    setCurrentIdx(idx);
  };

  const handleProjectWord = () => {
    const cleanWord = inputText.trim().toUpperCase();
    if (!cleanWord || letterCount === 0) return;
    const slides = tokens.map((tk, idx) => {
      if (tk.kind === 'space') {
        return `Pausa entre palavras\n\nPalavra completa: ${cleanWord}\n\nAfaste levemente a mão ou retorne à posição neutra antes da próxima palavra.`;
      }
      return `Letra ${tk.originalChar}${tk.isAccented && !tk.isCedilla ? ` (base ${tk.baseLetter})` : ''}\n\nConfiguração: ${tk.entry.item.configuracaoMao}\nPonto: ${tk.entry.item.pontoArticulacao}\nMovimento: ${tk.entry.item.movimento}${
        tk.isRepeated ? '\n\nDica: letra repetida — desloque levemente a mão lateralmente.' : ''
      }${tk.isCedilla ? '\n\nDica: o Ç usa a letra C com leve giro/tremor.' : ''}\n\n(${idx + 1} de ${tokens.length})`;
    });
    const uniqueVideos = Array.from(
      new Map(
        tokens
          .filter((tk): tk is Extract<SpellingToken, { kind: 'letter' }> => tk.kind === 'letter')
          .map((tk) => tk.entry.item.videoApoio)
          .filter((v): v is NonNullable<typeof v> => Boolean(v))
          .map((v) => [v.id, v])
      ).values()
    ).slice(0, 6);

    onProject({
      titulo: `Soletração em Libras: ${cleanWord}`,
      meta: `Datilologia · ${letterCount} ${letterCount === 1 ? 'letra' : 'letras'}`,
      slides,
      videos: uniqueVideos,
    });
  };

  // Current letter ordinal (1-based, skipping spaces)
  const activeLetterOrdinal = useMemo(() => {
    let count = 0;
    for (let i = 0; i <= safeIdx && i < tokens.length; i++) {
      if (tokens[i].kind === 'letter') count += 1;
    }
    return count;
  }, [tokens, safeIdx]);

  const progressPct =
    tokens.length > 0 ? Math.round(((safeIdx + 1) / tokens.length) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Campo de entrada e exemplos rápidos */}
      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex-1 min-w-[220px] flex flex-col gap-1.5">
            <label
              htmlFor="soletrar-input"
              className="text-xs font-bold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5"
            >
              <Type className="h-3.5 w-3.5 text-[var(--es-blue)]" aria-hidden="true" />
              <span>Digite um nome ou palavra para soletrar em Libras</span>
            </label>
            <input
              id="soletrar-input"
              type="text"
              maxLength={32}
              value={inputText}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="Ex.: MARIA, JOÃO, ESCOLA..."
              className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3.5 py-2.5 text-base font-bold tracking-wide text-[var(--es-blue-dark)] uppercase placeholder:normal-case placeholder:font-normal"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={tokens.length === 0}
              onClick={handlePlayToggle}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[var(--es-btn-blue-hover)] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>{completedOnce ? 'Soletrar novamente' : 'Soletrar'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={letterCount === 0}
              onClick={handleProjectWord}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3.5 py-2.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MonitorPlay className="h-4 w-4" aria-hidden="true" />
              <span>Projetar palavra</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-[var(--es-muted)]">Exemplos rápidos:</span>
          {QUICK_EXAMPLES.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => handlePickExample(word)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                inputText.trim().toUpperCase() === word
                  ? 'border-[var(--es-blue)] bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              {word}
            </button>
          ))}
        </div>

        {(hasAccentsOrCedilla || skippedChars.length > 0) && (
          <div className="flex flex-wrap gap-3 text-[11px] text-[var(--es-muted)]">
            {hasAccentsOrCedilla && (
              <span>
                Acentos são exibidos na letra base em Libras (e o <strong>Ç</strong> usa a letra C
                com leve giro/tremor).
              </span>
            )}
            {skippedChars.length > 0 && (
              <span className="text-[var(--es-amber-text)] font-semibold">
                Caracteres ignorados: {skippedChars.join(' ')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Sequência interativa de letras */}
      {tokens.length === 0 ? (
        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-8 text-center space-y-2">
          <Sparkles className="h-7 w-7 mx-auto text-[var(--es-blue)]" aria-hidden="true" />
          <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
            Digite uma palavra para começar
          </h3>
          <p className="text-xs sm:text-sm text-[var(--es-muted)]">
            Use letras de A a Z (com ou sem acento) ou clique em um dos exemplos acima.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[var(--es-blue-dark)] tabular-nums">
                {activeToken?.kind === 'space'
                  ? 'Pausa entre palavras'
                  : `Letra ${activeLetterOrdinal} de ${letterCount}`}
                {completedOnce && !isPlaying && (
                  <span className="ml-2 text-[var(--es-green)]">· Concluída!</span>
                )}
              </span>
              <span className="text-[var(--es-muted)]">
                Clique em qualquer letra para pular direto até ela
              </span>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Sequência de letras da palavra"
            >
              {tokens.map((tk, idx) => {
                const isActive = idx === safeIdx;
                const isDone = idx < safeIdx;

                if (tk.kind === 'space') {
                  return (
                    <button
                      key={tk.id}
                      type="button"
                      onClick={() => handleJumpTo(idx)}
                      aria-label="Pausa entre palavras"
                      aria-current={isActive ? 'step' : undefined}
                      className={`h-10 w-6 rounded-md border border-dashed text-[10px] font-bold transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-amber-text)]'
                          : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-muted)]'
                      }`}
                    >
                      <span aria-hidden="true">·</span>
                    </button>
                  );
                }

                return (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => handleJumpTo(idx)}
                    aria-label={`Letra ${tk.originalChar}${tk.isRepeated ? ' (repetida)' : ''}`}
                    aria-current={isActive ? 'step' : undefined}
                    className={`relative flex h-10 min-w-10 items-center justify-center rounded-lg border px-2 text-sm font-extrabold transition-all cursor-pointer ${
                      isActive
                        ? 'border-[var(--es-blue-dark)] bg-[var(--es-btn-blue)] text-white scale-105'
                        : isDone
                          ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                          : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)]'
                    }`}
                  >
                    <span>{tk.originalChar}</span>
                    {tk.isRepeated && (
                      <span
                        className="sr-only"
                      >
                        {' '}
                        (afaste levemente a mão lateralmente)
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Barra de progresso da soletração */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--es-bg)] border border-[var(--es-border)]">
              <div
                className="h-full bg-[var(--es-green)] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Controles de sequência e pausa ajustável */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => handleStep(-1)}
                  aria-label="Letra anterior"
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] disabled:opacity-45 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Anterior</span>
                </button>
                <button
                  type="button"
                  disabled={safeIdx >= tokens.length - 1}
                  onClick={() => handleStep(1)}
                  aria-label="Próxima letra"
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] disabled:opacity-45 cursor-pointer"
                >
                  <span>Próxima</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reiniciar</span>
                </button>
                <button
                  type="button"
                  aria-pressed={loop}
                  onClick={() => setLoop((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    loop
                      ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                      : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Loop</span>
                </button>
              </div>

              {/* Controle de pausa entre letras */}
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="soletrar-pausa"
                  className="text-xs font-bold text-[var(--es-text)] whitespace-nowrap tabular-nums"
                >
                  Tempo por letra: {(letterDurationMs / 1000).toFixed(1).replace('.', ',')}s
                </label>
                <input
                  id="soletrar-pausa"
                  type="range"
                  min={1000}
                  max={4000}
                  step={200}
                  value={letterDurationMs}
                  onChange={(e) => setLetterDurationMs(Number(e.target.value))}
                  className="w-28 accent-[var(--es-btn-blue)] cursor-pointer"
                />
                <div className="inline-flex items-center gap-1">
                  {[
                    { label: 'Rápido', ms: 1200 },
                    { label: 'Normal', ms: 1800 },
                    { label: 'Lento', ms: 2800 },
                  ].map((preset) => (
                    <button
                      key={preset.ms}
                      type="button"
                      onClick={() => setLetterDurationMs(preset.ms)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer ${
                        letterDurationMs === preset.ms
                          ? 'border-[var(--es-blue)] bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                          : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Intérprete 3D + Cartão da letra atual */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr] items-start">
            <div className="space-y-2">
              {lastLetterToken && (
                <Suspense fallback={<SignPlayerFallback />}>
                  <SignMotionPlayer item={lastLetterToken.entry.item} />
                </Suspense>
              )}
            </div>

            <div className="space-y-4">
              {activeToken?.kind === 'space' ? (
                <div className="rounded-xl border border-[var(--es-amber)] bg-[var(--es-amber-soft)] p-5 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--es-amber-text)]">
                    Pausa entre palavras
                  </p>
                  <h3 className="text-2xl font-extrabold text-[var(--es-blue-dark)]">
                    Respire e separe as palavras
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--es-text)] leading-relaxed">
                    Ao soletrar mais de uma palavra em Libras, faça uma breve pausa ou afaste
                    levemente a mão antes de iniciar a próxima palavra.
                  </p>
                </div>
              ) : (
                activeToken && (
                  <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[var(--es-muted)]">
                          Datilologia em exibição
                        </p>
                        <h3 className="mt-0.5 text-3xl sm:text-4xl font-extrabold text-[var(--es-blue-dark)]">
                          Letra {activeToken.originalChar}
                          {activeToken.isAccented && !activeToken.isCedilla && (
                            <span className="ml-2 text-base font-bold text-[var(--es-muted)]">
                              (base {activeToken.baseLetter})
                            </span>
                          )}
                        </h3>
                      </div>
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--es-border)] bg-[var(--es-blue-soft)] text-2xl font-extrabold text-[var(--es-blue-dark)] shrink-0">
                        {activeToken.baseLetter}
                      </span>
                    </div>

                    {activeToken.isRepeated && (
                      <div className="rounded-lg border border-[var(--es-amber)] bg-[var(--es-amber-soft)] px-3 py-2 text-xs text-[var(--es-amber-text)] font-semibold">
                        Letra repetida: em Libras, afaste levemente a mão para o lado ou faça um
                        pequeno impulso para marcar que a letra se repete.
                      </div>
                    )}

                    {activeToken.isCedilla && (
                      <div className="rounded-lg border border-[var(--es-amber)] bg-[var(--es-amber-soft)] px-3 py-2 text-xs text-[var(--es-amber-text)] font-semibold">
                        Em Libras, o Ç é formado com a configuração da letra C acompanhada de um
                        leve giro/tremor do pulso.
                      </div>
                    )}

                    <dl className="space-y-2 text-xs sm:text-sm">
                      <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3">
                        <dt className="font-bold text-[var(--es-blue-dark)]">Configuração de mão</dt>
                        <dd className="mt-0.5 text-[var(--es-text)]">
                          {activeToken.entry.item.configuracaoMao}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3">
                        <dt className="font-bold text-[var(--es-blue-dark)]">Movimento</dt>
                        <dd className="mt-0.5 text-[var(--es-text)]">
                          {activeToken.entry.item.movimento}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-3">
                        <dt className="font-bold text-[var(--es-blue-dark)]">Dica visual</dt>
                        <dd className="mt-0.5 text-[var(--es-text)]">
                          {activeToken.entry.item.contextoUso}
                        </dd>
                      </div>
                    </dl>

                    {activeToken.entry.item.videoApoio && (
                      <div className="space-y-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowLetterVideo((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                        >
                          <Video className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {showLetterVideo
                              ? `Ocultar vídeo da letra ${activeToken.baseLetter}`
                              : `Ver vídeo real da letra ${activeToken.baseLetter}`}
                          </span>
                        </button>
                        {showLetterVideo && (
                          <YouTubeVideoCard video={activeToken.entry.item.videoApoio} compact />
                        )}
                      </div>
                    )}
                  </div>
                )
              )}

              <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-blue-soft)] p-4 text-xs text-[var(--es-blue-dark)] leading-relaxed">
                <strong>Dica pedagógica:</strong> na Libras, a datilologia é usada principalmente
                para nomes próprios, siglas e palavras sem sinal próprio. O intérprete 3D serve como
                apoio visual ao estudo — sempre que possível, compare com vídeos de pessoas surdas.
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
