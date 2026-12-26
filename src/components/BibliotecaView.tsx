import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, MonitorPlay, Plus, Search, Star, Video, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type { LibraryItem, ProjectionPayload, YouTubeVideoRef } from '../types/entresinais';
import { buildYouTubeWatchUrl, extractYouTubeId } from '../utils/youtube';
import { YouTubeVideoCard } from './YouTubeVideoCard';

interface BibliotecaViewProps {
  items: LibraryItem[];
  customVideosMap: Record<string, YouTubeVideoRef[]>;
  favoriteIds?: string[];
  onToggleFavorite?: (itemId: string) => void;
  onAddCustomVideo: (itemId: string, video: YouTubeVideoRef) => Promise<boolean> | void;
  onRemoveCustomVideo: (itemId: string, videoId: string) => Promise<boolean> | void;
  onProject: (payload: ProjectionPayload) => void;
  onUseInPlan: (item: LibraryItem) => void;
  onNotify: (message: string) => void;
}

const CATEGORIES = [
  'Saudações',
  'Apresentações',
  'Ambiente Escolar',
  'Português',
  'Matemática',
  'Ciências',
  'História',
  'Geografia',
  'Cultura e Identidade Surda',
];

export function BibliotecaView({
  items,
  customVideosMap,
  favoriteIds = [],
  onToggleFavorite,
  onAddCustomVideo,
  onRemoveCustomVideo,
  onProject,
  onUseInPlan,
  onNotify,
}: BibliotecaViewProps) {
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState('');
  const [etapa, setEtapa] = useState('');
  const [nivel, setNivel] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [videoFormError, setVideoFormError] = useState('');
  const [submittingVideo, setSubmittingVideo] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeModal = useCallback(() => setSelectedItemId(null), []);

  useFocusTrap({
    isOpen: Boolean(selectedItemId),
    containerRef: dialogRef,
    onClose: closeModal,
  });

  useEffect(() => {
    if (!selectedItemId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedItemId]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const filtered = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const matched = items.filter((item) => {
      if (onlyFavorites && !favoriteSet.has(item.id)) return false;
      const matchText =
        !termo ||
        item.titulo.toLowerCase().includes(termo) ||
        item.contexto.toLowerCase().includes(termo) ||
        item.disciplina.toLowerCase().includes(termo) ||
        item.gramaticaLibras.toLowerCase().includes(termo) ||
        item.videos.some((v) => v.titulo.toLowerCase().includes(termo));
      const matchCat = !categoria || item.categoria === categoria;
      const matchEtapa = !etapa || item.etapa === etapa;
      const matchNivel = !nivel || item.nivel === nivel;
      return matchText && matchCat && matchEtapa && matchNivel;
    });
    return [...matched].sort((a, b) => {
      const aFav = favoriteSet.has(a.id) ? 1 : 0;
      const bFav = favoriteSet.has(b.id) ? 1 : 0;
      return bFav - aFav;
    });
  }, [items, busca, categoria, etapa, nivel, onlyFavorites, favoriteSet]);

  const getAllVideosForItem = (item: LibraryItem): YouTubeVideoRef[] => {
    const extras = customVideosMap[item.id] || [];
    return [...item.videos, ...extras];
  };

  const selectedItem = items.find((i) => i.id === selectedItemId) || null;

  const handleResetFilters = () => {
    setBusca('');
    setCategoria('');
    setEtapa('');
    setNivel('');
    setOnlyFavorites(false);
  };

  const handleProjectItem = (item: LibraryItem) => {
    setSelectedItemId(null);
    onProject({
      titulo: item.titulo,
      meta: `${item.disciplina} · ${item.etapa}`,
      slides: [
        `Contexto em sala:\n${item.contexto}`,
        `Gramática da Libras (sem português sinalizado):\n${item.gramaticaLibras}`,
        ...item.roteiroProjecao,
      ],
      videos: getAllVideosForItem(item),
    });
  };

  const handleAttachYouTube = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || submittingVideo) return;
    const ytId = extractYouTubeId(newVideoUrl);
    if (!ytId) {
      setVideoFormError(
        'Cole um link válido do YouTube (ex.: https://www.youtube.com/watch?v=... ou https://youtu.be/...).'
      );
      return;
    }

    setVideoFormError('');
    setSubmittingVideo(true);
    try {
      const ok = await onAddCustomVideo(selectedItem.id, {
        id: ytId,
        titulo: newVideoTitle.trim() || `Vídeo de apoio — ${selectedItem.categoria}`,
        canal: 'Link adicionado pelo docente',
        url: buildYouTubeWatchUrl(ytId),
        dicaAplicacao:
          'Vídeo complementar vinculado localmente para apoiar a demonstração em sala.',
        isCustom: true,
      });
      if (ok !== false) {
        setNewVideoUrl('');
        setNewVideoTitle('');
        onNotify('Vídeo do YouTube vinculado à atividade!');
      }
    } finally {
      setSubmittingVideo(false);
    }
  };

  return (
    <section aria-labelledby="titulo-biblioteca" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            id="titulo-biblioteca"
            className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight [text-wrap:balance]"
          >
            Biblioteca de Conteúdos e Videoaulas
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[var(--es-muted)] max-w-2xl">
            Atividades contextualizadas com videoaulas reais do YouTube para apoiar professores que
            estão começando a trabalhar a Libras em sala.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onToggleFavorite && (
            <button
              type="button"
              aria-pressed={onlyFavorites}
              onClick={() => setOnlyFavorites((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                onlyFavorites
                  ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-amber-text)]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              <Star
                className="h-3.5 w-3.5"
                fill={onlyFavorites ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              <span>Favoritos ({favoriteIds.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleResetFilters}
            className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3.5 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
          >
            Limpar filtros
          </button>
        </div>
      </div>

      {/* Painel de Filtros */}
      <div
        role="search"
        aria-label="Filtrar conteúdos da biblioteca"
        className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 sm:p-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="bib-busca" className="text-xs font-bold text-[var(--es-text)]">
              Palavra-chave
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--es-muted)]"
                aria-hidden="true"
              />
              <input
                id="bib-busca"
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Ex.: célula, fração, saudação..."
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] py-2 pl-9 pr-3 text-sm text-[var(--es-text)]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="bib-categoria" className="text-xs font-bold text-[var(--es-text)]">
              Categoria ou Disciplina
            </label>
            <select
              id="bib-categoria"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
            >
              <option value="">Todas as categorias</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="bib-etapa" className="text-xs font-bold text-[var(--es-text)]">
              Etapa escolar
            </label>
            <select
              id="bib-etapa"
              value={etapa}
              onChange={(e) => setEtapa(e.target.value)}
              className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
            >
              <option value="">Todas as etapas</option>
              <option value="Fundamental I">Fundamental I (1º ao 5º ano)</option>
              <option value="Fundamental II">Fundamental II (6º ao 9º ano)</option>
              <option value="Ensino Médio">Ensino Médio (1ª a 3ª série)</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="bib-nivel" className="text-xs font-bold text-[var(--es-text)]">
              Nível em Libras
            </label>
            <select
              id="bib-nivel"
              value={nivel}
              onChange={(e) => setNivel(e.target.value)}
              className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
            >
              <option value="">Todos os níveis</option>
              <option value="Introdutório">Introdutório</option>
              <option value="Intermediário">Intermediário</option>
              <option value="Aprofundamento">Aprofundamento</option>
            </select>
          </div>
        </div>

        <p
          aria-live="polite"
          className="mt-3 text-xs font-bold text-[var(--es-blue-dark)] tabular-nums"
        >
          {filtered.length}{' '}
          {filtered.length === 1 ? 'atividade encontrada' : 'atividades encontradas'} · Todas com
          videoaula de apoio no YouTube
        </p>
      </div>

      {/* Lista de Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-8 text-center">
          <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
            {onlyFavorites && favoriteIds.length === 0
              ? 'Nenhum favorito salvo ainda'
              : 'Nenhum conteúdo encontrado'}
          </h2>
          <p className="mt-1 text-sm text-[var(--es-muted)]">
            {onlyFavorites && favoriteIds.length === 0
              ? 'Toque na estrela de qualquer atividade para salvá-la aqui e encontrá-la rapidamente ao montar planos.'
              : 'Tente ajustar os filtros ou limpar a busca por palavra-chave.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const videos = getAllVideosForItem(item);
            const primaryVideo = videos[0];
            const isFav = favoriteSet.has(item.id);

            return (
              <article
                key={item.id}
                className={`flex flex-col justify-between gap-4 rounded-xl border bg-[var(--es-surface)] p-5 transition-colors hover:border-[var(--es-blue)] ${
                  isFav ? 'border-[var(--es-amber)]' : 'border-[var(--es-border)]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--es-muted)]">
                      {item.categoria} <span aria-hidden="true">·</span> {item.etapa}{' '}
                      <span aria-hidden="true">·</span> {item.nivel}
                    </p>
                    {onToggleFavorite && (
                      <button
                        type="button"
                        aria-pressed={isFav}
                        aria-label={
                          isFav
                            ? `Remover "${item.titulo}" dos favoritos`
                            : `Salvar "${item.titulo}" nos favoritos`
                        }
                        title={isFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                        onClick={() => onToggleFavorite(item.id)}
                        className={`shrink-0 rounded-md p-1 transition-colors cursor-pointer ${
                          isFav
                            ? 'text-[var(--es-amber-text)] bg-[var(--es-amber-soft)]'
                            : 'text-[var(--es-muted)] hover:bg-[var(--es-blue-soft)] hover:text-[var(--es-blue-dark)]'
                        }`}
                      >
                        <Star
                          className="h-4 w-4"
                          fill={isFav ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>

                  <h3 className="text-lg font-bold text-[var(--es-blue-dark)] leading-snug">
                    {item.titulo}
                  </h3>

                  <p className="text-sm text-[var(--es-muted)] leading-relaxed">{item.contexto}</p>

                  <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-green-soft)] p-3 text-xs leading-relaxed text-[var(--es-text)]">
                    <strong className="text-[var(--es-green)]">Gramática da Libras:</strong>{' '}
                    {item.gramaticaLibras.length > 125
                      ? `${item.gramaticaLibras.slice(0, 125)}...`
                      : item.gramaticaLibras}
                  </div>

                  {primaryVideo && (
                    <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--es-blue-dark)]">
                        <span className="inline-flex items-center gap-1.5">
                          <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {videos.length}{' '}
                            {videos.length === 1 ? 'vídeo de apoio' : 'vídeos de apoio'}
                          </span>
                        </span>
                        <span className="font-medium text-[var(--es-muted)] truncate max-w-[140px]">
                          {primaryVideo.canal}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[var(--es-text)] line-clamp-1">
                        {primaryVideo.titulo}
                      </p>
                      <a
                        href={primaryVideo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[var(--es-blue-dark)] underline underline-offset-2 hover:text-[var(--es-blue)]"
                      >
                        <span>Assistir no YouTube</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--es-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      setVideoFormError('');
                      setSelectedItemId(item.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ver atividade e vídeos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleProjectItem(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Projetar</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal de Detalhes + Player do YouTube + Vinculação de Vídeo Customizado */}
      {selectedItem && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-bib-titulo"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F2742]/70 p-4"
        >
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-7 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--es-border)] pb-4 mb-5">
              <div>
                <p className="text-xs font-semibold text-[var(--es-muted)]">
                  {selectedItem.categoria} <span aria-hidden="true">·</span> {selectedItem.etapa}{' '}
                  <span aria-hidden="true">·</span> {selectedItem.nivel}
                </p>
                <h2
                  id="modal-bib-titulo"
                  className="mt-1 text-xl sm:text-2xl font-extrabold text-[var(--es-blue-dark)]"
                >
                  {selectedItem.titulo}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onToggleFavorite && (
                  <button
                    type="button"
                    aria-pressed={favoriteSet.has(selectedItem.id)}
                    onClick={() => onToggleFavorite(selectedItem.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      favoriteSet.has(selectedItem.id)
                        ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-amber-text)]'
                        : 'border-[var(--es-border)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                    }`}
                  >
                    <Star
                      className="h-3.5 w-3.5"
                      fill={favoriteSet.has(selectedItem.id) ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                    <span>{favoriteSet.has(selectedItem.id) ? 'Favorito' : 'Favoritar'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedItemId(null)}
                  aria-label="Fechar janela"
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] px-3 py-1.5 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Fechar</span>
                </button>
              </div>
            </div>

            <div className="space-y-5">
              <div className="space-y-2 text-sm leading-relaxed text-[var(--es-text)]">
                <p>
                  <strong>Disciplina relacionada:</strong> {selectedItem.disciplina}
                </p>
                <p>
                  <strong>Contexto de uso em aula:</strong> {selectedItem.contexto}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-green-soft)] p-4 text-sm leading-relaxed text-[var(--es-text)]">
                <strong className="block text-[var(--es-green)] mb-1">
                  Aspectos linguísticos e gramaticais da Libras
                </strong>
                {selectedItem.gramaticaLibras}
              </div>

              <div className="text-sm leading-relaxed text-[var(--es-text)]">
                <strong className="block text-[var(--es-blue-dark)] mb-1">
                  Sugestão prática para o professor
                </strong>
                <p className="text-[var(--es-muted)]">{selectedItem.praticaAula}</p>
              </div>

              {/* Seção de Vídeos do YouTube */}
              <div className="space-y-3 pt-2 border-t border-[var(--es-border)]">
                <div>
                  <h3 className="text-base font-extrabold text-[var(--es-blue-dark)]">
                    Videoaulas no YouTube para apoiar a aplicação
                  </h3>
                  <p className="text-xs text-[var(--es-muted)] mt-0.5">
                    Mesmo sem fluência em Libras, utilize os vídeos abaixo para visualizar os sinais,
                    observar as expressões faciais e demonstrar à turma.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {getAllVideosForItem(selectedItem).map((video, idx) => (
                    <YouTubeVideoCard
                      key={`${video.id}-${idx}`}
                      video={video}
                      defaultExpanded={idx === 0}
                      onRemove={
                        video.isCustom
                          ? async () => {
                              const ok = await onRemoveCustomVideo(selectedItem.id, video.id);
                              if (ok !== false) {
                                onNotify('Vídeo complementar removido.');
                              }
                            }
                          : undefined
                      }
                    />
                  ))}
                </div>

                {/* Formulário para docente anexar outro vídeo do YouTube */}
                <form
                  onSubmit={handleAttachYouTube}
                  className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-4 space-y-3"
                >
                  <p className="text-xs font-bold text-[var(--es-blue-dark)]">
                    Quer vincular outro vídeo do YouTube (ex.: variação regional ou intérprete local)?
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="url"
                      value={newVideoUrl}
                      onChange={(e) => setNewVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      aria-label="Link do vídeo do YouTube"
                      className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs text-[var(--es-text)]"
                    />
                    <input
                      type="text"
                      value={newVideoTitle}
                      onChange={(e) => setNewVideoTitle(e.target.value)}
                      placeholder="Título curto (opcional)"
                      aria-label="Título curto do vídeo"
                      className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-xs text-[var(--es-text)]"
                    />
                  </div>
                  {videoFormError && (
                    <p className="text-xs font-semibold text-[var(--es-danger-text)]">{videoFormError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={submittingVideo}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{submittingVideo ? 'Vinculando...' : 'Vincular vídeo a esta atividade'}</span>
                  </button>
                </form>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[var(--es-border)]">
                <button
                  type="button"
                  onClick={() => handleProjectItem(selectedItem)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                  <span>Projetar roteiro e vídeo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItemId(null);
                    onUseInPlan(selectedItem);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-green)] px-4 py-2 text-xs font-bold text-white hover:brightness-95 transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>Usar em um Plano de Aula</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
