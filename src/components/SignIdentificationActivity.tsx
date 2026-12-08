import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  Film,
  Hand,
  HelpCircle,
  Image as ImageIcon,
  MonitorPlay,
  RotateCcw,
  Video,
  XCircle,
} from 'lucide-react';
import type { ProjectionPayload, SignPracticeItem } from '../types/entresinais';
import { SignMotionPlayer } from './SignMotionPlayer';
import { YouTubeVideoCard } from './YouTubeVideoCard';

interface SignIdentificationActivityProps {
  items: SignPracticeItem[];
  onProject: (payload: ProjectionPayload) => void;
}

type PracticeMode = 'desafio' | 'guia';
type ChallengeMediaTab = 'animacao' | 'imagem';
type GuideCardMediaTab = 'imagem' | 'animacao' | 'video';

function SignImageFrame({
  item,
  aspectClass = 'aspect-[4/3]',
}: {
  item: SignPracticeItem;
  aspectClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`${aspectClass} w-full overflow-hidden rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)]`}
    >
      {!imgFailed ? (
        <img
          src={item.imagemUrl}
          alt={item.imagemAlt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[var(--es-blue-soft)] to-[var(--es-green-soft)] p-4 text-center text-[var(--es-blue-dark)]">
          <Hand className="h-8 w-8" aria-hidden="true" />
          <p className="text-xs font-bold">{item.configuracaoMao}</p>
        </div>
      )}
    </div>
  );
}

export function SignIdentificationActivity({
  items,
  onProject,
}: SignIdentificationActivityProps) {
  const [mode, setMode] = useState<PracticeMode>('desafio');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [challengeMediaTab, setChallengeMediaTab] = useState<ChallengeMediaTab>('animacao');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [answeredResults, setAnsweredResults] = useState<Record<string, boolean>>({});
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(null);
  const [guideMediaTabs, setGuideMediaTabs] = useState<Record<string, GuideCardMediaTab>>({});

  const currentItem = items[currentIdx] || items[0];

  // Sinais compostos ou com trajetória multi-etapa iniciam automaticamente na animação em movimento
  useEffect(() => {
    if (!currentItem) return;
    setChallengeMediaTab(currentItem.isSinalComposto ? 'animacao' : 'imagem');
  }, [currentItem]);

  const shuffledOptions = useMemo(() => {
    if (!currentItem) return [];
    const raw = [currentItem.sinalNome, ...currentItem.distratores];
    const shift = (currentIdx * 3 + 1) % raw.length;
    return [...raw.slice(shift), ...raw.slice(0, shift)];
  }, [currentItem, currentIdx]);

  if (!currentItem) return null;

  const totalAnswered = Object.keys(answeredResults).length;
  const totalCorrect = Object.values(answeredResults).filter(Boolean).length;
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === currentItem.sinalNome;

  const handleSelectOption = (option: string) => {
    if (isAnswered) return;
    setSelectedOption(option);
    setAnsweredResults((prev) => ({
      ...prev,
      [currentItem.id]: option === currentItem.sinalNome,
    }));
  };

  const handleNextSign = () => {
    setSelectedOption(null);
    setShowHint(false);
    setShowVideo(false);
    setCurrentIdx((prev) => (prev + 1) % items.length);
  };

  const handleResetPractice = () => {
    setCurrentIdx(0);
    setSelectedOption(null);
    setShowHint(false);
    setShowVideo(false);
    setAnsweredResults({});
  };

  const handleProjectSigns = () => {
    const slides = items.map((sign, i) => {
      const stepsText = sign.etapasMovimento
        .map((st) => `${st.labelCompleta}: ${st.descricao}`)
        .join('\n');
      return `${i + 1}. Sinal: ${sign.sinalNome.toUpperCase()}${
        sign.isSinalComposto ? ' (Sinal Composto em 2 etapas)' : ''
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
      meta: 'Fixação de Saudações e Convivência Escolar',
      slides,
      videos: uniqueVideos,
    });
  };

  const getGuideTab = (item: SignPracticeItem): GuideCardMediaTab => {
    return guideMediaTabs[item.id] || (item.isSinalComposto ? 'animacao' : 'imagem');
  };

  return (
    <section
      aria-labelledby="titulo-pratica-sinais"
      className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--es-border)] pb-4">
        <div>
          <p className="text-xs font-semibold text-[var(--es-green)]">
            Prática Visual de Fixação · Imagens, Animação do Movimento e Vídeo
          </p>
          <h2
            id="titulo-pratica-sinais"
            className="mt-1 text-xl font-extrabold text-[var(--es-blue-dark)]"
          >
            Identifique o Sinal pela Imagem e Movimento
          </h2>
          <p className="mt-1 text-sm text-[var(--es-muted)] max-w-2xl">
            Para expressões que exigem mais de um sinal ou movimento sequencial (como{' '}
            <em>Bom dia</em> e <em>Escola</em>), alterne para o{' '}
            <strong>Movimento em loop (GIF)</strong> ou assista ao vídeo do YouTube para acompanhar
            a transição passo a passo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Modo da atividade com imagens de sinais"
            className="flex items-center gap-1 rounded-lg bg-[var(--es-bg)] p-1 border border-[var(--es-border)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'desafio'}
              onClick={() => setMode('desafio')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'desafio'
                  ? 'bg-[var(--es-btn-blue)] text-white'
                  : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Desafio Visual</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'guia'}
              onClick={() => setMode('guia')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'guia'
                  ? 'bg-[var(--es-btn-blue)] text-white'
                  : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guia Ilustrado ({items.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleProjectSigns}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Projetar sinais</span>
          </button>
        </div>
      </div>

      {mode === 'desafio' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.08fr_1fr] items-start">
          {/* Esquerda: Alternância entre Ilustração Estática e Animação de Movimento (GIF) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--es-muted)] tabular-nums">
              <span>
                Sinal {currentIdx + 1} de {items.length} · {currentItem.categoria}
                {currentItem.isSinalComposto ? ' · Sinal em 2 etapas' : ''}
              </span>
              <span className="text-[var(--es-green)]">
                Acertos: {totalCorrect} / {totalAnswered}
              </span>
            </div>

            {/* Seletor Ilustração vs Movimento (GIF) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Formato visual do sinal"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-1"
              >
                <button
                  type="button"
                  onClick={() => setChallengeMediaTab('animacao')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    challengeMediaTab === 'animacao'
                      ? 'bg-[var(--es-btn-blue)] text-white'
                      : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
                  }`}
                >
                  <Film className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Movimento (GIF)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChallengeMediaTab('imagem')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    challengeMediaTab === 'imagem'
                      ? 'bg-[var(--es-btn-blue)] text-white'
                      : 'text-[var(--es-text)] hover:bg-[var(--es-surface)]'
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ilustração</span>
                </button>
              </div>

              {currentItem.isSinalComposto && (
                <span className="text-xs font-semibold text-[var(--es-blue-dark)]">
                  Exige 2 movimentos sequenciais
                </span>
              )}
            </div>

            {challengeMediaTab === 'animacao' ? (
              <SignMotionPlayer item={currentItem} hideLabelSpoiler={!isAnswered} />
            ) : (
              <SignImageFrame item={currentItem} />
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showHint ? 'Ocultar dica dos parâmetros' : 'Dica: observar parâmetros'}</span>
              </button>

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

          {/* Direita: Opções e Feedback */}
          <div className="space-y-4">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[var(--es-text)]">
                Qual expressão em Libras esta demonstração representa?
              </h3>
              <p className="text-xs text-[var(--es-muted)] mt-1">
                {currentItem.isSinalComposto
                  ? 'Acompanhe as 2 etapas na animação ao lado (ou alterne para a ilustração) antes de responder.'
                  : 'Observe a trajetória do movimento e a expressão do rosto antes de responder.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {shuffledOptions.map((opt) => {
                const isRightOption = opt === currentItem.sinalNome;
                const isChosen = opt === selectedOption;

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

            <div className="flex items-center justify-between pt-2 border-t border-[var(--es-border)]">
              <div className="flex gap-1.5">
                {items.map((it, idx) => (
                  <button
                    key={it.id}
                    type="button"
                    aria-label={`Ir para sinal ${idx + 1}`}
                    onClick={() => {
                      setCurrentIdx(idx);
                      setSelectedOption(null);
                      setShowHint(false);
                      setShowVideo(false);
                    }}
                    className={`h-2.5 w-6 rounded-sm transition-colors cursor-pointer ${
                      idx === currentIdx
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
                onClick={handleNextSign}
                className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap"
              >
                Próximo sinal →
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Guia Ilustrado de Fixação com Ilustração, Movimento (GIF) e Vídeo YouTube */
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const isExpanded = selectedGuideId === item.id;
            const activeTab = getGuideTab(item);

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-4"
              >
                <div className="space-y-3">
                  {/* Seletor de mídia por card */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div
                      role="group"
                      aria-label={`Visualização de ${item.sinalNome}`}
                      className="flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setGuideMediaTabs((prev) => ({ ...prev, [item.id]: 'animacao' }))
                        }
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer ${
                          activeTab === 'animacao'
                            ? 'bg-[var(--es-btn-blue)] text-white'
                            : 'text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                        }`}
                      >
                        <Film className="h-3 w-3" aria-hidden="true" />
                        <span>Movimento</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setGuideMediaTabs((prev) => ({ ...prev, [item.id]: 'imagem' }))
                        }
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer ${
                          activeTab === 'imagem'
                            ? 'bg-[var(--es-btn-blue)] text-white'
                            : 'text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                        }`}
                      >
                        <ImageIcon className="h-3 w-3" aria-hidden="true" />
                        <span>Imagem</span>
                      </button>
                      {item.videoApoio && (
                        <button
                          type="button"
                          onClick={() =>
                            setGuideMediaTabs((prev) => ({ ...prev, [item.id]: 'video' }))
                          }
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer ${
                            activeTab === 'video'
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

                  {activeTab === 'animacao' && <SignMotionPlayer item={item} />}
                  {activeTab === 'imagem' && <SignImageFrame item={item} />}
                  {activeTab === 'video' && item.videoApoio && (
                    <YouTubeVideoCard video={item.videoApoio} compact defaultExpanded />
                  )}

                  <div>
                    <p className="text-xs font-semibold text-[var(--es-muted)]">
                      {item.categoria}
                      {item.isSinalComposto ? ' · Sinal composto (2 etapas)' : ''}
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

                <button
                  type="button"
                  onClick={() => setSelectedGuideId(isExpanded ? null : item.id)}
                  className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                >
                  {isExpanded ? 'Ocultar detalhes das etapas' : 'Ver etapas e parâmetros'}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
