import { Suspense, lazy, useState } from 'react';
import { handleTabListKeyDown } from '../utils/tablistKeyboard';
import {
  BookOpen,
  CheckCircle2,
  Database,
  HelpCircle,
  Lock,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { SIGN_PRACTICE_ITEMS } from '../data/initialData';
import {
  VISITOR_CURRICULUM_TOPICS,
  VISITOR_DEMO_LESSON,
  VISITOR_DEMO_QUIZZES,
  VISITOR_DEMO_VIDEO,
} from '../data/visitorPreviewData';
import { YouTubeVideoCard } from './YouTubeVideoCard';

const SignMotionPlayer = lazy(() =>
  import('./SignMotionPlayer').then((m) => ({ default: m.SignMotionPlayer }))
);
const SourcesCatalogSection = lazy(() =>
  import('./SourcesCatalogSection').then((m) => ({ default: m.SourcesCatalogSection }))
);

interface VisitorPreviewViewProps {
  onRequestLogin: () => void;
}

type PreviewTab = 'aula' | 'questionario' | 'fontes';
const PREVIEW_TABS: readonly PreviewTab[] = ['aula', 'questionario', 'fontes'];

export function VisitorPreviewView({ onRequestLogin }: VisitorPreviewViewProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>('aula');
  const [demoQuizIndex, setDemoQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);

  const currentQuestion = VISITOR_DEMO_QUIZZES[demoQuizIndex];
  const sampleSign = SIGN_PRACTICE_ITEMS[0]; // "Bom dia" — demonstração pública

  const handleSelectQuestion = (idx: number) => {
    setDemoQuizIndex(idx);
    setSelectedOption(null);
    setShowHint(false);
  };

  const handleResetQuiz = () => {
    setSelectedOption(null);
    setShowHint(false);
  };

  return (
    <section aria-labelledby="titulo-previa-visitante" className="space-y-8">
      {/* Cabeçalho da prévia */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--es-border)] pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-bold text-[var(--es-amber-text)]">
            Modo Visitante · Amostra Pública Sem Acesso a Dados das Turmas
          </p>
          <h1
            id="titulo-previa-visitante"
            className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight [text-wrap:balance]"
          >
            Prévia do Conteúdo, Aula Modelo e Base de Dados
          </h1>
          <p className="text-sm sm:text-base text-[var(--es-muted)] leading-relaxed">
            Explore como uma aula bilíngue é estruturada, teste duas questões demonstrativas abertas
            e confira todas as fontes oficiais e acadêmicas de onde o conteúdo foi retirado.
          </p>
        </div>

        <button
          type="button"
          onClick={onRequestLogin}
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Entrar com Conta Escolar</span>
        </button>
      </div>

      {/* Navegação por abas da prévia */}
      <div
        role="tablist"
        aria-label="Seções da prévia para visitantes"
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-1.5"
      >
        <button
          id="previa-tab-aula"
          type="button"
          role="tab"
          aria-selected={activeTab === 'aula'}
          aria-controls="previa-panel-aula"
          tabIndex={activeTab === 'aula' ? 0 : -1}
          onKeyDown={(e) => handleTabListKeyDown(e, PREVIEW_TABS, 'aula', setActiveTab)}
          onClick={() => setActiveTab('aula')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'aula'
              ? 'bg-[var(--es-btn-blue)] text-white'
              : 'text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Prévia de Aula e Ementa</span>
        </button>

        <button
          id="previa-tab-questionario"
          type="button"
          role="tab"
          aria-selected={activeTab === 'questionario'}
          aria-controls="previa-panel-questionario"
          tabIndex={activeTab === 'questionario' ? 0 : -1}
          onKeyDown={(e) => handleTabListKeyDown(e, PREVIEW_TABS, 'questionario', setActiveTab)}
          onClick={() => setActiveTab('questionario')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'questionario'
              ? 'bg-[var(--es-btn-blue)] text-white'
              : 'text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Prévia de Questionário</span>
        </button>

        <button
          id="previa-tab-fontes"
          type="button"
          role="tab"
          aria-selected={activeTab === 'fontes'}
          aria-controls="previa-panel-fontes"
          tabIndex={activeTab === 'fontes' ? 0 : -1}
          onKeyDown={(e) => handleTabListKeyDown(e, PREVIEW_TABS, 'fontes', setActiveTab)}
          onClick={() => setActiveTab('fontes')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'fontes'
              ? 'bg-[var(--es-btn-blue)] text-white'
              : 'text-[var(--es-muted)] hover:text-[var(--es-blue-dark)]'
          }`}
        >
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Base de Dados e Fontes</span>
        </button>
      </div>

      {/* Aba 1: Prévia de Aula Demonstrativa + Ementa dos Conteúdos */}
      {activeTab === 'aula' && (
        <div
          id="previa-panel-aula"
          role="tabpanel"
          aria-labelledby="previa-tab-aula"
          className="space-y-8"
        >
          <article className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-7 space-y-6">
            <div className="space-y-1.5 border-b border-[var(--es-border)] pb-4">
              <p className="text-xs font-semibold text-[var(--es-muted)]">
                <span className="font-bold text-[var(--es-green)]">Amostra Aberta</span>
                <span aria-hidden="true"> · </span>
                <span>{VISITOR_DEMO_LESSON.disciplina}</span>
                <span aria-hidden="true"> · </span>
                <span>{VISITOR_DEMO_LESSON.etapa}</span>
                <span aria-hidden="true"> · </span>
                <span>{VISITOR_DEMO_LESSON.serie}</span>
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--es-blue-dark)]">
                {VISITOR_DEMO_LESSON.titulo}
              </h2>
            </div>

            {/* Layout 2 colunas (Palco visual + Roteiro pedagógico) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.05fr_1fr] items-start">
              {/* Esquerda: Movimento do sinal + Videoaula de apoio */}
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--es-blue-dark)]">
                    01. Demonstração em 3D interativo do sinal composto (Exemplo: &ldquo;
                    {sampleSign.sinalNome}&rdquo;)
                  </p>
                  <Suspense
                    fallback={
                      <div className="rounded-xl border border-[var(--es-border)] bg-[#122740] aspect-[4/3] w-full flex items-center justify-center p-4 text-xs font-semibold text-white/80">
                        Carregando intérprete 3D / 2D...
                      </div>
                    }
                  >
                    <SignMotionPlayer item={sampleSign} hideLabelSpoiler={false} />
                  </Suspense>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--es-blue-dark)]">
                    02. Videoaula de referência pública para o professor
                  </p>
                  <YouTubeVideoCard video={VISITOR_DEMO_VIDEO} compact />
                </div>
              </div>

              {/* Direita: Objetivos, roteiro em etapas e nota linguística */}
              <div className="space-y-5">
                <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-5 space-y-2">
                  <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)]">
                    Objetivo desta aula modelo
                  </h3>
                  <p className="text-sm text-[var(--es-muted)] leading-relaxed">
                    {VISITOR_DEMO_LESSON.objetivo}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-5 space-y-3">
                  <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)]">
                    Roteiro sugerido para condução em sala
                  </h3>
                  <ol className="space-y-2.5 text-sm text-[var(--es-text)] leading-relaxed">
                    {VISITOR_DEMO_LESSON.roteiroEtapas.map((etapa, index) => (
                      <li key={index} className="flex gap-2.5">
                        <span className="font-mono text-xs font-bold text-[var(--es-blue-dark)] tabular-nums mt-0.5">
                          0{index + 1}.
                        </span>
                        <span>{etapa}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-blue-soft)] p-5 space-y-2">
                  <h3 className="text-sm font-extrabold text-[var(--es-blue-dark)]">
                    Fundamento linguístico trabalhado
                  </h3>
                  <p className="text-sm text-[var(--es-text)] leading-relaxed">
                    {VISITOR_DEMO_LESSON.notaLinguistica}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-amber-soft)] p-4 text-xs text-[var(--es-text)] flex items-start gap-2.5">
                  <Lock
                    className="h-4 w-4 shrink-0 text-[var(--es-amber-text)] mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Os planos reais criados pelos professores da escola e as atividades avaliativas
                    só ficam visíveis após designação do Gestor Escolar e liberação do professor em
                    aula.
                  </span>
                </div>
              </div>
            </div>
          </article>

          {/* Tabela / Ementa pública dos conteúdos abordados */}
          <section aria-labelledby="titulo-ementa-publica" className="space-y-4">
            <div>
              <h2
                id="titulo-ementa-publica"
                className="text-xl font-extrabold text-[var(--es-blue-dark)]"
              >
                Mapa dos Conteúdos Abordados na Plataforma
              </h2>
              <p className="mt-1 text-sm text-[var(--es-muted)]">
                Visão geral das áreas curriculares e fontes públicas usadas na construção dos
                roteiros bilíngues.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)]">
              <table className="w-full min-w-[680px] text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--es-border)] bg-[var(--es-bg)] text-xs font-bold text-[var(--es-blue-dark)]">
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Disciplina / Área</th>
                    <th className="px-4 py-3">Etapa</th>
                    <th className="px-4 py-3">Conteúdo abordado</th>
                    <th className="px-4 py-3">Foco linguístico em Libras</th>
                    <th className="px-4 py-3">Fonte principal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--es-border)]">
                  {VISITOR_CURRICULUM_TOPICS.map((topic, i) => (
                    <tr key={topic.id} className="hover:bg-[var(--es-bg)] transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-[var(--es-muted)] tabular-nums">
                        {String(i + 1).padStart(2, '0')}
                      </td>
                      <td className="px-4 py-3 font-bold text-[var(--es-blue-dark)]">
                        {topic.disciplina}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[var(--es-muted)] whitespace-nowrap">
                        {topic.etapa}
                      </td>
                      <td className="px-4 py-3 text-[var(--es-text)]">{topic.temaResumo}</td>
                      <td className="px-4 py-3 text-[var(--es-muted)]">{topic.focoLibras}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-[var(--es-green)]">
                        {topic.fontePrincipal}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Aba 2: Prévia Interativa do Questionário */}
      {activeTab === 'questionario' && (
        <div
          id="previa-panel-questionario"
          role="tabpanel"
          aria-labelledby="previa-tab-questionario"
          className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.9fr] items-start"
        >
          <article className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--es-border)] pb-4">
              <div>
                <p className="text-xs font-semibold text-[var(--es-muted)]">
                  <span className="font-bold text-[var(--es-green)]">Questionário Demonstrativo</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">
                    Questão {demoQuizIndex + 1} de {VISITOR_DEMO_QUIZZES.length}
                  </span>
                </p>
                <h2 className="text-lg sm:text-xl font-extrabold text-[var(--es-blue-dark)] mt-0.5">
                  {currentQuestion.atividadeTitulo}
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                {VISITOR_DEMO_QUIZZES.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleSelectQuestion(idx)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                      idx === demoQuizIndex
                        ? 'bg-[var(--es-btn-blue)] text-white'
                        : 'border border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                    }`}
                  >
                    Exemplo {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs text-[var(--es-muted)]">{currentQuestion.contextoVideo}</p>

            <h3 className="text-base sm:text-lg font-bold text-[var(--es-text)] leading-snug">
              {currentQuestion.pergunta}
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showHint ? 'Ocultar dica' : 'Ver dica pedagógica'}</span>
              </button>

              {selectedOption !== null && (
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-1.5 text-xs font-bold text-[var(--es-muted)] hover:text-[var(--es-text)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tentar novamente</span>
                </button>
              )}
            </div>

            {showHint && (
              <div className="rounded-lg border border-[var(--es-border)] bg-[var(--es-amber-soft)] p-3.5 text-xs text-[var(--es-text)]">
                <strong>Dica:</strong> {currentQuestion.dica}
              </div>
            )}

            <div className="space-y-2.5" role="radiogroup" aria-label="Opções de resposta">
              {currentQuestion.opcoes.map((opcao, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrect = idx === currentQuestion.correta;
                const hasAnswered = selectedOption !== null;

                let stateClasses =
                  'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:border-[var(--es-blue)] hover:bg-[var(--es-blue-soft)]';

                if (hasAnswered) {
                  if (isCorrect) {
                    stateClasses =
                      'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-text)]';
                  } else if (isSelected && !isCorrect) {
                    stateClasses =
                      'border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] text-[var(--es-danger-text)]';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedOption(idx)}
                    className={`w-full rounded-xl border p-3.5 text-left text-sm transition-colors cursor-pointer flex items-start gap-3 ${stateClasses}`}
                  >
                    <span className="font-mono text-xs font-bold tabular-nums mt-0.5 shrink-0">
                      {String.fromCharCode(65 + idx)})
                    </span>
                    <span className="flex-1 leading-relaxed">{opcao}</span>
                    {hasAnswered && isCorrect && (
                      <CheckCircle2
                        className="h-4 w-4 text-[var(--es-green)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    {hasAnswered && isSelected && !isCorrect && (
                      <XCircle
                        className="h-4 w-4 text-[var(--es-danger-text)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOption !== null && (
              <div
                role="status"
                className={`rounded-xl border p-4 space-y-1.5 text-sm ${
                  selectedOption === currentQuestion.correta
                    ? 'border-[var(--es-green)] bg-[var(--es-green-soft)]'
                    : 'border-[var(--es-danger-border)] bg-[var(--es-danger-bg)]'
                }`}
              >
                <p className="font-extrabold flex items-center gap-2">
                  {selectedOption === currentQuestion.correta ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-[var(--es-green)]" aria-hidden="true" />
                      <span className="text-[var(--es-green)]">Correto!</span>
                    </>
                  ) : (
                    <>
                      <XCircle
                        className="h-4 w-4 text-[var(--es-danger-text)]"
                        aria-hidden="true"
                      />
                      <span className="text-[var(--es-danger-text)]">
                        Revise este ponto linguístico
                      </span>
                    </>
                  )}
                </p>
                <p className="text-xs sm:text-sm text-[var(--es-text)] leading-relaxed">
                  {currentQuestion.explicacao}
                </p>
              </div>
            )}
          </article>

          <aside className="space-y-4">
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 space-y-3">
              <div className="flex items-center gap-2 text-[var(--es-blue-dark)]">
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-extrabold">
                  Banco completo protegido para turmas
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[var(--es-muted)] leading-relaxed">
                No ambiente completo, os estudantes têm acesso a <strong>9 questões</strong>{' '}
                contextualizadas com videoaulas por disciplina, <strong>9 desafios visuais</strong>{' '}
                de sinais escolares e ao <strong>alfabeto manual (A–Z)</strong> interativo em 3D/2D
                — liberados somente quando o professor autoriza a atividade.
              </p>
              <button
                type="button"
                onClick={onRequestLogin}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer"
              >
                <span>Fazer Login com Conta Google</span>
              </button>
            </div>

            {currentQuestion.videoApoio && (
              <YouTubeVideoCard video={currentQuestion.videoApoio} compact />
            )}
          </aside>
        </div>
      )}

      {/* Aba 3: Base de Dados, Referências e Fontes */}
      {activeTab === 'fontes' && (
        <div
          id="previa-panel-fontes"
          role="tabpanel"
          aria-labelledby="previa-tab-fontes"
        >
          <Suspense
            fallback={
              <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 text-sm font-semibold text-[var(--es-muted)]">
                Carregando catálogo de fontes...
              </div>
            }
          >
            <SourcesCatalogSection />
          </Suspense>
        </div>
      )}
    </section>
  );
}
