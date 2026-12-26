import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Maximize2, Video, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type { ProjectionPayload } from '../types/entresinais';
import { buildYouTubeEmbedUrl } from '../utils/youtube';

interface ProjectionModalProps {
  payload: ProjectionPayload | null;
  onClose: () => void;
}

export function ProjectionModal({ payload, onClose }: ProjectionModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [showVideoMode, setShowVideoMode] = useState(false);
  const [selectedVideoIdx, setSelectedVideoIdx] = useState(0);

  const dialogRef = useRef<HTMLDivElement | null>(null);

  const handleClose = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onClose();
  }, [onClose]);

  useFocusTrap({
    isOpen: Boolean(payload),
    containerRef: dialogRef,
    onClose: handleClose,
  });

  useEffect(() => {
    setStepIndex(0);
    setShowVideoMode(false);
    setSelectedVideoIdx(0);
  }, [payload]);

  useEffect(() => {
    if (!payload) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showVideoMode) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      const total = payload.slides.length;
      if (total <= 1) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        setStepIndex((i) => Math.min(total - 1, i + 1));
      } else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        setStepIndex((i) => Math.min(total - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        setStepIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setStepIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setStepIndex(total - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [payload, showVideoMode]);

  if (!payload) return null;

  const hasVideos = payload.videos.length > 0;
  const activeVideo = hasVideos ? payload.videos[selectedVideoIdx] || payload.videos[0] : null;
  const totalSlides = Math.max(1, payload.slides.length);
  const progressPct = Math.round(((stepIndex + 1) / totalSlides) * 100);

  const handleToggleFullscreen = () => {
    const el = document.getElementById('es-projection-overlay');
    if (!document.fullscreenElement && el?.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      id="es-projection-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proj-titulo"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#0F2742] p-4 sm:p-6 text-white"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 border-b border-white/20 pb-4 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold tracking-wide text-[#F0B85C]">
            Modo Projeção em Sala · {payload.meta}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasVideos && (
            <button
              type="button"
              onClick={() => setShowVideoMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                showVideoMode
                  ? 'bg-[#256F5B] text-white'
                  : 'border border-white/40 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Video className="h-4 w-4" aria-hidden="true" />
              <span>{showVideoMode ? 'Voltar ao roteiro' : 'Projetar vídeo (YouTube)'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
            <span>Tela cheia</span>
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0B85C] px-3.5 py-2 text-xs font-bold text-[#1C314B] hover:brightness-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Sair (ESC)</span>
          </button>
        </div>
      </div>

      <div className="mx-auto my-auto w-full max-w-4xl rounded-2xl border border-white/25 bg-white/10 p-6 sm:p-10">
        {!showVideoMode && (
          <div className="mb-5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-white/85">
              <span className="font-mono tabular-nums">
                Etapa {stepIndex + 1} de {totalSlides}
              </span>
              <span className="font-mono tabular-nums text-[#F0B85C]">{progressPct}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progresso do roteiro projetado"
              className="h-1.5 w-full overflow-hidden rounded-full bg-white/15"
            >
              <div
                className="h-full rounded-full bg-[#F0B85C] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        <h2
          id="proj-titulo"
          className="text-2xl sm:text-4xl font-extrabold text-[#F0B85C] mb-6 leading-tight [text-wrap:balance]"
        >
          {payload.titulo}
        </h2>

        {showVideoMode && activeVideo ? (
          <div className="space-y-4">
            {payload.videos.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {payload.videos.map((v, idx) => (
                  <button
                    key={`${v.id}-${idx}`}
                    type="button"
                    onClick={() => setSelectedVideoIdx(idx)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      idx === selectedVideoIdx
                        ? 'bg-[#F0B85C] text-[#1C314B]'
                        : 'border border-white/30 bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    Vídeo {idx + 1}: {v.canal}
                  </button>
                ))}
              </div>
            )}
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-white/25 bg-black">
              <iframe
                key={activeVideo.id}
                src={buildYouTubeEmbedUrl(activeVideo.id)}
                title={activeVideo.titulo}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-white/90">
              <div>
                <p className="font-bold text-white">{activeVideo.titulo}</p>
                <p className="text-xs text-white/80 mt-0.5">{activeVideo.dicaAplicacao}</p>
              </div>
              <a
                href={activeVideo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/15 whitespace-nowrap"
              >
                <span>Abrir no YouTube</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="min-h-[160px] text-lg sm:text-2xl leading-relaxed text-white/95 whitespace-pre-line">
              {payload.slides[stepIndex] || ''}
            </div>

            {totalSlides > 1 && (
              <div
                aria-label="Ir para uma etapa do roteiro"
                className="mt-6 flex flex-wrap items-center justify-center gap-1.5"
              >
                {payload.slides.map((_, idx) => {
                  const isCurrent = idx === stepIndex;
                  const isPast = idx < stepIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setStepIndex(idx)}
                      aria-label={`Ir para etapa ${idx + 1} de ${totalSlides}`}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={`h-7 min-w-[28px] rounded-md px-2 font-mono text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#F0B85C] text-[#1C314B]'
                          : isPast
                            ? 'bg-white/25 text-white hover:bg-white/35'
                            : 'border border-white/25 bg-transparent text-white/75 hover:bg-white/15'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-5">
              <button
                type="button"
                disabled={stepIndex === 0}
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/45 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40 hover:bg-white/15 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Etapa anterior</span>
              </button>

              <p className="text-[11px] font-medium text-white/75 text-center">
                Atalhos: <span className="font-mono text-white/95">←</span> /{' '}
                <span className="font-mono text-white/95">→</span> navegar ·{' '}
                <span className="font-mono text-white/95">Esc</span> sair
              </p>

              <button
                type="button"
                disabled={stepIndex >= totalSlides - 1}
                onClick={() => setStepIndex((i) => Math.min(totalSlides - 1, i + 1))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0B85C] px-4 py-2.5 text-sm font-bold text-[#1C314B] disabled:opacity-40 hover:brightness-95 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <span>Próxima etapa</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
