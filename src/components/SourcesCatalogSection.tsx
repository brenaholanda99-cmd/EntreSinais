import { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  CONTENT_SOURCES_CATALOG,
  type SourceReferenceItem,
} from '../data/visitorPreviewData';

type CategoryFilter = 'Todas' | SourceReferenceItem['categoria'];

const CATEGORIES: CategoryFilter[] = [
  'Todas',
  'Legislação',
  'Acervo Audiovisual',
  'Base Linguística',
  'Governança de Dados',
];

export function SourcesCatalogSection() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('Todas');

  const filteredSources = useMemo(
    () =>
      selectedCategory === 'Todas'
        ? CONTENT_SOURCES_CATALOG
        : CONTENT_SOURCES_CATALOG.filter((item) => item.categoria === selectedCategory),
    [selectedCategory]
  );

  return (
    <section aria-labelledby="titulo-fontes-base" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-bold text-[var(--es-green)]">
            Transparência Curricular e Referencial Teórico
          </p>
          <h2
            id="titulo-fontes-base"
            className="text-xl sm:text-2xl font-extrabold text-[var(--es-blue-dark)] tracking-tight"
          >
            Base de Dados, Fontes e Referências do EntreSinais
          </h2>
          <p className="text-sm text-[var(--es-muted)] leading-relaxed">
            Origem das videoaulas, fundamentos linguísticos da Libras, legislação educacional e
            critérios de proteção de dados utilizados na plataforma.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filtrar fontes por categoria"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-1"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--es-btn-blue)] text-white'
                    : 'text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredSources.map((src) => (
          <article
            key={src.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5"
          >
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--es-muted)]">
                <span className="text-[var(--es-blue-dark)] font-bold">{src.categoria}</span>
                <span aria-hidden="true"> · </span>
                <span>{src.autorOuOrgao}</span>
              </p>
              <h3 className="text-base font-extrabold text-[var(--es-blue-dark)] leading-snug">
                {src.titulo}
              </h3>
              <p className="text-sm text-[var(--es-muted)] leading-relaxed">{src.descricao}</p>
            </div>

            <div className="border-t border-[var(--es-border)] pt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[var(--es-text)]">
                <strong className="text-[var(--es-green)]">Aplicação no app:</strong>{' '}
                {src.usoNoApp}
              </p>
              {src.url && (
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Consultar fonte</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
