import { useEffect, useState } from 'react';
import { ExternalLink, Play, Trash2, Video } from 'lucide-react';
import type { YouTubeVideoRef } from '../types/entresinais';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeThumbnailUrl,
  buildYouTubeWatchUrl,
} from '../utils/youtube';

interface YouTubeVideoCardProps {
  video: YouTubeVideoRef;
  compact?: boolean;
  defaultExpanded?: boolean;
  onRemove?: () => void;
}

export function YouTubeVideoCard({
  video,
  compact = false,
  defaultExpanded = false,
  onRemove,
}: YouTubeVideoCardProps) {
  const [showPlayer, setShowPlayer] = useState(defaultExpanded);
  const [thumbError, setThumbError] = useState(false);

  useEffect(() => {
    setShowPlayer(defaultExpanded);
    setThumbError(false);
  }, [video.id, defaultExpanded]);

  const watchUrl = video.url || buildYouTubeWatchUrl(video.id);
  const embedUrl = buildYouTubeEmbedUrl(video.id);
  const thumbUrl = buildYouTubeThumbnailUrl(video.id);

  return (
    <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] overflow-hidden">
      {showPlayer ? (
        <div className="aspect-video w-full bg-[#0F2742]">
          <iframe
            key={video.id}
            src={embedUrl}
            title={`Vídeo em Libras: ${video.titulo}`}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowPlayer(true)}
          aria-label={`Reproduzir vídeo ${video.titulo} aqui`}
          className="group relative block aspect-video w-full overflow-hidden bg-[#153457] text-left cursor-pointer"
        >
          {!thumbError ? (
            <img
              src={thumbUrl}
              alt={`Miniatura da videoaula: ${video.titulo}`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setThumbError(true)}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1D4F83] to-[#256F5B] p-4 text-white">
              <Video className="h-8 w-8 opacity-85" aria-hidden="true" />
              <span className="text-sm font-semibold text-center">{video.titulo}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="inline-flex items-center gap-2 rounded-lg bg-[#1D4F83] px-4 py-2.5 text-sm font-bold text-white shadow-lg transition-transform duration-150 group-hover:scale-105 group-hover:bg-[#2868A9]">
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Assistir videoaula</span>
            </span>
          </div>
          <div className="absolute bottom-3 left-3 right-3 text-white">
            <p className="text-xs font-medium text-white/90">{video.canal}</p>
            <p className="text-sm font-bold leading-snug line-clamp-2">{video.titulo}</p>
          </div>
        </button>
      )}

      <div className={compact ? 'p-3 space-y-2' : 'p-4 space-y-2.5'}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[var(--es-muted)]">
              {video.canal}
              {video.isCustom ? ' · Adicionado por você' : ' · YouTube Educacional'}
            </p>
            <h4 className="text-sm font-bold text-[var(--es-text)] leading-snug mt-0.5">
              {video.titulo}
            </h4>
          </div>
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remover vídeo ${video.titulo}`}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remover</span>
            </button>
          )}
        </div>

        <p className="text-xs text-[var(--es-muted)] leading-relaxed">
          <strong className="text-[var(--es-green)]">Apoio ao docente:</strong>{' '}
          {video.dicaAplicacao}
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowPlayer((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showPlayer ? 'Recolher player' : 'Assistir aqui'}</span>
          </button>

          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1.5 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors whitespace-nowrap"
          >
            <span>Abrir no YouTube</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
