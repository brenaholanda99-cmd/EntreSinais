import { useState } from 'react';
import { AlertTriangle, BookOpen, FileDown, FileSpreadsheet } from 'lucide-react';
import type {
  LessonPlan,
  RoleAssignment,
  SchoolClass,
  SchoolInfo,
  UserAccount,
} from '../../types/entresinais';
import { buildSchoolReportCsv, downloadBlobFile, slugifyFilename } from '../../utils/exportHelpers';
import type { CurriculumCoverageSummary } from '../../utils/schoolMetrics';

interface EscolaIndicadoresTabProps {
  visible: boolean;
  schoolInfo: SchoolInfo;
  turmas: SchoolClass[];
  planos: LessonPlan[];
  planosCount: number;
  docentesUnicos: number;
  mediaParticipacao: number;
  turmasSemPlanoCount: number;
  curriculumCoverage: CurriculumCoverageSummary;
  userAccounts: UserAccount[];
  roleAssignments: RoleAssignment[];
  onViewUncoveredTurmas: () => void;
}

export function EscolaIndicadoresTab({
  visible,
  schoolInfo,
  turmas,
  planos,
  planosCount,
  docentesUnicos,
  mediaParticipacao,
  turmasSemPlanoCount,
  curriculumCoverage,
  userAccounts,
  roleAssignments,
  onViewUncoveredTurmas,
}: EscolaIndicadoresTabProps) {
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [feedback, setFeedback] = useState<string>('');

  const handleExportCsv = () => {
    const csv = buildSchoolReportCsv(turmas, planos);
    const slug = slugifyFilename(schoolInfo.nome || 'instituicao', 'instituicao');
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `entresinais-turmas-${slug}-${dateStamp}.csv`;
    downloadBlobFile(filename, csv, 'text/csv;charset=utf-8');
    setFeedback(`Planilha CSV gerada: ${filename}`);
  };

  const handleDownloadPdf = async () => {
    if (generatingPdf) return;
    setGeneratingPdf(true);
    setFeedback('');
    try {
      const { generateSchoolReportPdf } = await import('../../utils/pdfSchoolReport');
      const filename = generateSchoolReportPdf({
        schoolInfo,
        turmas,
        planos,
        userAccounts,
        roleAssignments,
      });
      setFeedback(`Relatório institucional gerado: ${filename}`);
    } catch {
      setFeedback('Não foi possível gerar o PDF institucional agora. Tente novamente.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div
      id="escola-panel-indicadores"
      role="tabpanel"
      aria-labelledby="escola-tab-indicadores"
      className={visible ? 'space-y-6' : 'hidden'}
    >
      {/* Ações de exportação do relatório institucional */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] px-4 py-3.5">
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-[var(--es-blue-dark)]">
            Relatório institucional
          </p>
          <p className="text-xs text-[var(--es-muted)]">
            Exporte turmas, participação, cobertura de planos liberados e resumo dos acessos (sem
            exposição individual).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={turmas.length === 0}
            onClick={handleExportCsv}
            title="Baixar planilha CSV das turmas e cobertura de planos compatível com Excel"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            disabled={generatingPdf}
            onClick={handleDownloadPdf}
            title="Baixar relatório institucional completo em PDF A4"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{generatingPdf ? 'Gerando PDF...' : 'Baixar PDF'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--es-blue-dark)]"
        >
          {feedback}
        </p>
      )}

      {turmasSemPlanoCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--es-amber)] bg-[var(--es-amber-soft)] px-4 py-3 text-xs sm:text-sm text-[var(--es-text)]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="h-4 w-4 mt-0.5 shrink-0 text-[var(--es-amber-text)]"
              aria-hidden="true"
            />
            <span>
              <strong className="text-[var(--es-amber-text)]">
                {turmasSemPlanoCount}{' '}
                {turmasSemPlanoCount === 1
                  ? 'turma ainda sem plano liberado'
                  : 'turmas ainda sem planos liberados'}
              </strong>{' '}
              na mesma etapa e disciplina.
            </span>
          </div>
          <button
            type="button"
            onClick={onViewUncoveredTurmas}
            className="rounded-lg bg-[var(--es-btn-blue)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer whitespace-nowrap"
          >
            Ver turmas sem plano
          </button>
        </div>
      )}

      {/* KPIs Agregados */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--es-blue)]">
            {turmas.length}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Turmas organizadas</p>
          <p className="text-xs text-[var(--es-muted)]">Fundamental e Médio</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--es-green)]">
            {docentesUnicos}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Docentes participantes</p>
          <p className="text-xs text-[var(--es-muted)]">Com turmas ativas</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--es-blue-dark)]">
            {planosCount}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Planos de aula na escola</p>
          <p className="text-xs text-[var(--es-muted)]">Transversais em Libras</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Sem exposição individual</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--es-blue)]">
            {mediaParticipacao}%
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">
            Engajamento médio por turma
          </p>
          <p className="text-xs text-[var(--es-muted)]">Métrica anônima agregada</p>
        </div>
      </div>

      {/* Cobertura Curricular por Disciplina e Etapa */}
      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--es-border)] pb-3.5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-2">
              <BookOpen className="h-4.5 w-4.5 text-[var(--es-blue)]" aria-hidden="true" />
              <span>Cobertura de planos por disciplina e etapa</span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--es-muted)]">
              Acompanhe onde já existem atividades em Libras liberadas para estudantes e onde ainda
              há lacunas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[var(--es-green)]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--es-green)]" aria-hidden="true" />
              <span>Liberados ({curriculumCoverage.totalReleased})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--es-muted)]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--es-border)]" aria-hidden="true" />
              <span>Bloqueados ({curriculumCoverage.totalBlocked})</span>
            </span>
          </div>
        </div>

        {planos.length === 0 ? (
          <p className="text-sm text-[var(--es-muted)] py-2">
            Nenhum plano de aula cadastrado ainda. Assim que os docentes criarem planos, a
            distribuição por disciplina e etapa aparecerá aqui.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--es-muted)]">
                Por disciplina
              </h3>
              <div className="space-y-2.5">
                {curriculumCoverage.byDiscipline.map((row) => {
                  const releasedWidth = (row.released / curriculumCoverage.maxDisciplineTotal) * 100;
                  const blockedWidth = (row.blocked / curriculumCoverage.maxDisciplineTotal) * 100;
                  return (
                    <div key={row.disciplina} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--es-text)] truncate">
                          {row.disciplina}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--es-muted)] shrink-0">
                          {row.released} lib. · {row.blocked} bloq.
                        </span>
                      </div>
                      <div
                        className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--es-bg)]"
                        role="img"
                        aria-label={`${row.disciplina}: ${row.released} planos liberados e ${row.blocked} bloqueados`}
                      >
                        {releasedWidth > 0 && (
                          <div
                            className="h-full bg-[var(--es-green)]"
                            style={{ width: `${releasedWidth}%` }}
                          />
                        )}
                        {blockedWidth > 0 && (
                          <div
                            className="h-full bg-[var(--es-border)]"
                            style={{ width: `${blockedWidth}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--es-muted)]">
                Por etapa escolar
              </h3>
              <div className="space-y-2.5">
                {curriculumCoverage.byStage.map((row) => {
                  const releasedWidth = (row.released / curriculumCoverage.maxStageTotal) * 100;
                  const blockedWidth = (row.blocked / curriculumCoverage.maxStageTotal) * 100;
                  return (
                    <div key={row.etapa} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--es-text)]">{row.etapa}</span>
                        <span className="font-mono tabular-nums text-[var(--es-muted)] shrink-0">
                          {row.total === 0
                            ? 'Sem planos'
                            : `${row.released} lib. · ${row.blocked} bloq.`}
                        </span>
                      </div>
                      <div
                        className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--es-bg)]"
                        role="img"
                        aria-label={`${row.etapa}: ${row.released} planos liberados e ${row.blocked} bloqueados`}
                      >
                        {releasedWidth > 0 && (
                          <div
                            className="h-full bg-[var(--es-green)]"
                            style={{ width: `${releasedWidth}%` }}
                          />
                        )}
                        {blockedWidth > 0 && (
                          <div
                            className="h-full bg-[var(--es-border)]"
                            style={{ width: `${blockedWidth}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
