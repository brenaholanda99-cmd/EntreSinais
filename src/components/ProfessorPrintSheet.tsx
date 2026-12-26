import { useCallback, useRef, useState } from 'react';
import { Download, FileDown, Printer, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type {
  LessonPlan,
  LibraryItem,
  SchoolInfo,
  StudentProgressRecord,
  TeacherProfile,
  YouTubeVideoRef,
} from '../types/entresinais';
import { downloadBlobFile, slugifyFilename } from '../utils/exportHelpers';
import { formatPlannedDateBr, isValidIsoDate } from '../utils/lessonSchedule';

export interface PrintSignRankingRow {
  key: string;
  title: string;
  stageLabel: string;
  doubts: number;
  errors: number;
  hints: number;
  impactedCount: number;
}

export interface PrintQuizRankingRow {
  id: string;
  title: string;
  meta: string;
  errors: number;
  hints: number;
  impactedCount: number;
}

export interface PrintReportSummary {
  totalStudents: number;
  totalSignCorrect: number;
  totalSignAnswers: number;
  signAccuracyPct: number | null;
  totalQuizCorrect: number;
  totalQuizAnswers: number;
  quizAccuracyPct: number | null;
  totalDoubtMarks: number;
  signRankings: PrintSignRankingRow[];
  quizRankings: PrintQuizRankingRow[];
}

export type PrintTarget =
  | { type: 'plan'; plan: LessonPlan; linkedResource?: LibraryItem; videos: YouTubeVideoRef[] }
  | {
      type: 'report';
      students: StudentProgressRecord[];
      summary: PrintReportSummary;
      filterLabel: string;
    };

interface ProfessorPrintSheetProps {
  target: PrintTarget | null;
  profConta: TeacherProfile;
  escolaInfo?: SchoolInfo;
  onClose?: () => void;
  onNotify?: (msg: string) => void;
}

const STANDALONE_PRINT_CSS = `
  @page { margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 14mm; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #111827; background: #fff; font-size: 12px; line-height: 1.45; }
  h1 { font-size: 20px; margin: 4px 0 0; }
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #1c314b; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; margin: 16px 0 6px; }
  p { margin: 3px 0; }
  header { background: #1d4f83; color: #fff; border-bottom: 4px solid #f0b85c; padding: 16px 20px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-radius: 6px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header p { color: #dceaf8; }
  header .text-white { color: #fff; }
  header .text-\\[\\#F0B85C\\] { color: #f0b85c; }
  header h1 { color: #fff; }
  footer { margin-top: 20px; padding-top: 8px; border-top: 1px solid #e5e7eb; display: flex; justify-content: space-between; font-size: 10px; color: #6b7280; }
  section { margin-bottom: 12px; break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; text-align: left; }
  th { background: #f3f4f6; color: #1c314b; font-weight: 700; padding: 5px 8px; border-bottom: 1px solid #d1d5db; }
  td { padding: 4px 8px; border-bottom: 1px solid #e5e7eb; }
  ul, ol { margin: 4px 0; padding-left: 18px; }
  li { margin-bottom: 3px; }
  .grid { display: grid; gap: 8px; }
  .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .col-span-2 { grid-column: span 2 / span 2; }
  .flex { display: flex; }
  .items-start { align-items: flex-start; }
  .items-center { align-items: center; }
  .justify-between { justify-content: space-between; }
  .text-right { text-align: right; }
  .font-bold, .font-extrabold { font-weight: 700; }
  .font-semibold { font-weight: 600; }
  .tabular-nums { font-variant-numeric: tabular-nums; }
  .whitespace-pre-line { white-space: pre-line; }
  .border { border: 1px solid #d1d5db; }
  .rounded, .rounded-md { border-radius: 6px; }
  .bg-\\[\\#f9fafb\\] { background: #f9fafb; }
  .p-3 { padding: 10px; }
  .p-2\\.5 { padding: 8px; }
  .border-dashed { border-style: dashed; }
  .h-4 { height: 18px; }
  .no-print-bar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 12px; }
  .no-print-btn { padding: 6px 12px; border-radius: 6px; border: 1px solid #1c314b; background: #1c314b; color: #fff; font-weight: 700; font-size: 12px; cursor: pointer; }
  @media print { body { padding: 0; } header { border-radius: 0; } .no-print-bar { display: none; } }
`;

function escapeHtmlTitle(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatTodayBr(): string {
  return new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatPct(correct: number, total: number): string {
  if (total === 0) return '—';
  return `${Math.round((correct / total) * 100)}%`;
}

export function ProfessorPrintSheet({
  target,
  profConta,
  escolaInfo,
  onClose,
  onNotify,
}: ProfessorPrintSheetProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLElement | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const handleClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  useFocusTrap({
    isOpen: Boolean(target),
    containerRef: dialogRef,
    onClose: handleClose,
  });

  if (!target) return null;

  const today = formatTodayBr();
  const schoolName = escolaInfo?.nome?.trim() || profConta.escola;
  const schoolMeta = [escolaInfo?.rede?.trim(), escolaInfo?.uf?.trim()].filter(Boolean).join(' · ');

  const docTitle =
    target.type === 'plan'
      ? `Plano de Aula — ${target.plan.titulo}`
      : `Relatório da Turma — EntreSinais`;

  const handleDownloadPdf = async () => {
    if (generatingPdf) return;
    setGeneratingPdf(true);
    try {
      const { generateProfessionalPdf } = await import('../utils/pdfGenerator');
      const filename = generateProfessionalPdf({ target, profConta, escolaInfo });
      onNotify?.(`PDF gerado: ${filename}`);
    } catch {
      onNotify?.('Não foi possível gerar o PDF agora. Tente "Baixar folha (.html)".');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handlePrintNow = () => {
    try {
      window.print();
    } catch {
      onNotify?.('Use o botão "Baixar PDF" para salvar o documento diretamente.');
    }
  };

  const handleDownloadPrintableHtml = () => {
    const contentHtml = sheetRef.current?.innerHTML || '';
    const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtmlTitle(docTitle)}</title>
  <style>${STANDALONE_PRINT_CSS}</style>
</head>
<body>
  <div class="no-print-bar">
    <button class="no-print-btn" type="button" onclick="window.print()">Imprimir / Salvar em PDF</button>
  </div>
  <article>${contentHtml}</article>
</body>
</html>`;
    const fileSlug =
      target.type === 'plan'
        ? slugifyFilename(target.plan.titulo, 'plano')
        : 'relatorio-turma';
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadBlobFile(
      `entresinais-${fileSlug}-${dateStamp}.html`,
      html,
      'text/html;charset=utf-8'
    );
    onNotify?.('Folha baixada! Abra o arquivo no navegador e clique em Imprimir / Salvar em PDF.');
  };

  const sheetBody = (() => {

  if (target.type === 'plan') {
    const { plan, linkedResource, videos } = target;
    const roteiroLines = plan.roteiro
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    return (
      <article
        ref={sheetRef}
        className="bg-white text-[#111827] font-sans text-[12px] leading-relaxed"
      >
        <header className="-mx-6 -mt-6 sm:-mx-8 sm:-mt-8 print:mx-0 print:mt-0 mb-5 bg-[#1D4F83] px-6 py-5 sm:px-8 text-white border-b-4 border-[#F0B85C] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#F0B85C]">
              EntreSinais · Plano de Aula Inclusivo em Libras
            </p>
            <h1 className="mt-1 text-xl font-extrabold text-white leading-tight">
              {plan.titulo}
            </h1>
            <p className="mt-1 text-[11px] text-white/85">
              {plan.disciplina} · {plan.etapa} ({plan.serie})
            </p>
          </div>
          <div className="text-right text-[10px] text-white/85 shrink-0">
            <p className="font-bold text-white">{schoolName}</p>
            {schoolMeta && <p>{schoolMeta}</p>}
            <p className="mt-0.5">Emitido em {today}</p>
            <p className="font-bold text-[#F0B85C]">
              {plan.liberadaParaAlunos ? 'Liberado aos alunos' : 'Uso interno (bloqueado)'}
            </p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-x-6 gap-y-2 border border-[#d1d5db] rounded-md p-3 mb-4 bg-[#f9fafb]">
          <p>
            <span className="font-bold text-[#1c314b]">Disciplina:</span> {plan.disciplina}
          </p>
          <p>
            <span className="font-bold text-[#1c314b]">Etapa / Série:</span> {plan.etapa} (
            {plan.serie})
          </p>
          <p>
            <span className="font-bold text-[#1c314b]">Docente:</span> {profConta.nome}
          </p>
          <p>
            <span className="font-bold text-[#1c314b]">Instituição:</span> {schoolName}
            {schoolMeta ? ` (${schoolMeta})` : ''}
          </p>
          {isValidIsoDate(plan.dataPrevista) && (
            <p className="col-span-2">
              <span className="font-bold text-[#1c314b]">Data prevista de aplicação:</span>{' '}
              <span className="tabular-nums">{formatPlannedDateBr(plan.dataPrevista)}</span>
            </p>
          )}
          <p className="col-span-2">
            <span className="font-bold text-[#1c314b]">Tema central:</span> {plan.tema}
          </p>
        </section>

        <section className="mb-4 break-inside-avoid">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1c314b] border-b border-[#d1d5db] pb-1 mb-1.5">
            Objetivos Pedagógicos e Linguísticos
          </h2>
          <p className="whitespace-pre-line text-[#1f2937]">{plan.objetivos}</p>
        </section>

        <section className="mb-4">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1c314b] border-b border-[#d1d5db] pb-1 mb-1.5">
            Roteiro em Sala de Aula
          </h2>
          {roteiroLines.length > 0 ? (
            <ol className="list-decimal list-inside space-y-1.5 text-[#1f2937]">
              {roteiroLines.map((step, idx) => (
                <li key={idx} className="break-inside-avoid">
                  {step.replace(/^\d+[\).\-\s]+/, '')}
                </li>
              ))}
            </ol>
          ) : (
            <p className="whitespace-pre-line text-[#1f2937]">{plan.roteiro}</p>
          )}
        </section>

        {linkedResource && (
          <section className="mb-4 border border-[#d1d5db] rounded-md p-3 break-inside-avoid">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1c314b] mb-1">
              Material da Biblioteca Vinculado
            </h2>
            <p className="font-bold text-[#111827]">{linkedResource.titulo}</p>
            <p className="mt-1 text-[11px] text-[#374151]">
              <span className="font-semibold">Gramática da Libras:</span>{' '}
              {linkedResource.gramaticaLibras}
            </p>
          </section>
        )}

        {videos.length > 0 && (
          <section className="mb-4 break-inside-avoid">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1c314b] border-b border-[#d1d5db] pb-1 mb-1.5">
              Vídeos de Apoio (YouTube)
            </h2>
            <ul className="space-y-1 text-[11px]">
              {videos.map((video, idx) => (
                <li key={`${video.id}-${idx}`}>
                  <strong>{video.titulo}</strong> ({video.canal}) —{' '}
                  <span className="underline text-[#1d4ed8]">{video.url}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-5 break-inside-avoid">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1c314b] border-b border-[#d1d5db] pb-1 mb-2">
            Anotações e Avaliação Pós-Aula
          </h2>
          <div className="space-y-5 pt-2">
            <div className="border-b border-dashed border-[#9ca3af] h-4" />
            <div className="border-b border-dashed border-[#9ca3af] h-4" />
            <div className="border-b border-dashed border-[#9ca3af] h-4" />
          </div>
        </section>

        <footer className="mt-6 pt-2 border-t border-[#e5e7eb] flex items-center justify-between text-[10px] text-[#6b7280]">
          <span>
            {schoolName} · {profConta.nome}
          </span>
          <span>EntreSinais · Folha de impressão do plano</span>
        </footer>
      </article>
    );
  }

  const { students, summary, filterLabel } = target;
  const topSigns = summary.signRankings.slice(0, 10);
  const topQuizzes = summary.quizRankings.slice(0, 8);

  return (
    <article
      ref={sheetRef}
      className="bg-white text-[#111827] font-sans text-[11px] leading-snug"
    >
      <header className="-mx-6 -mt-6 sm:-mx-8 sm:-mt-8 print:mx-0 print:mt-0 mb-5 bg-[#1D4F83] px-6 py-5 sm:px-8 text-white border-b-4 border-[#F0B85C] flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#F0B85C]">
            EntreSinais · Relatório Formativo da Turma
          </p>
          <h1 className="mt-1 text-lg font-extrabold text-white leading-tight">
            Desempenho e Dúvidas em Libras
          </h1>
          <p className="mt-1 text-[10px] text-white/85">{filterLabel}</p>
        </div>
        <div className="text-right text-[10px] text-white/85 shrink-0">
          <p className="font-bold text-white">{schoolName}</p>
          {schoolMeta && <p>{schoolMeta}</p>}
          <p className="mt-0.5">Emitido em {today}</p>
          <p className="font-bold text-[#F0B85C]">{profConta.nome}</p>
        </div>
      </header>

      <section className="grid grid-cols-4 gap-2 mb-4">
        <div className="border border-[#d1d5db] rounded p-2.5">
          <p className="text-[9px] font-bold uppercase text-[#4b5563]">Estudantes</p>
          <p className="mt-0.5 text-lg font-extrabold text-[#111827] tabular-nums">
            {summary.totalStudents}
          </p>
        </div>
        <div className="border border-[#d1d5db] rounded p-2.5">
          <p className="text-[9px] font-bold uppercase text-[#4b5563]">Acerto Sinais 3D</p>
          <p className="mt-0.5 text-lg font-extrabold text-[#111827] tabular-nums">
            {summary.signAccuracyPct !== null ? `${summary.signAccuracyPct}%` : '—'}
          </p>
          <p className="text-[9px] text-[#6b7280] tabular-nums">
            {summary.totalSignCorrect}/{summary.totalSignAnswers} resp.
          </p>
        </div>
        <div className="border border-[#d1d5db] rounded p-2.5">
          <p className="text-[9px] font-bold uppercase text-[#4b5563]">Acerto Quiz</p>
          <p className="mt-0.5 text-lg font-extrabold text-[#111827] tabular-nums">
            {summary.quizAccuracyPct !== null ? `${summary.quizAccuracyPct}%` : '—'}
          </p>
          <p className="text-[9px] text-[#6b7280] tabular-nums">
            {summary.totalQuizCorrect}/{summary.totalQuizAnswers} resp.
          </p>
        </div>
        <div className="border border-[#d1d5db] rounded p-2.5">
          <p className="text-[9px] font-bold uppercase text-[#4b5563]">Dúvidas marcadas</p>
          <p className="mt-0.5 text-lg font-extrabold text-[#111827] tabular-nums">
            {summary.totalDoubtMarks}
          </p>
        </div>
      </section>

      <section className="mb-4">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1c314b] border-b border-[#d1d5db] pb-1 mb-1.5">
          Resumo por Estudante ({students.length})
        </h2>
        {students.length === 0 ? (
          <p className="text-[#6b7280] italic py-2">
            Nenhum estudante corresponde aos filtros atuais.
          </p>
        ) : (
          <table className="w-full border-collapse text-left text-[10px]">
            <thead>
              <tr className="border-b border-[#9ca3af] bg-[#f3f4f6]">
                <th className="py-1.5 px-2 font-bold">Estudante</th>
                <th className="py-1.5 px-2 font-bold">Turma / Etapa</th>
                <th className="py-1.5 px-2 font-bold text-right">Sinais 3D</th>
                <th className="py-1.5 px-2 font-bold text-right">Dúvidas</th>
                <th className="py-1.5 px-2 font-bold text-right">Quiz</th>
                <th className="py-1.5 px-2 font-bold text-right">A–Z</th>
                <th className="py-1.5 px-2 font-bold text-right">Geral</th>
              </tr>
            </thead>
            <tbody>
              {students.map((sp) => {
                const sTotal = sp.signCorrectIds.length + sp.signWrongIds.length;
                const qTotal = sp.quizCorrectIds.length + sp.quizWrongIds.length;
                const allCorrect = sp.signCorrectIds.length + sp.quizCorrectIds.length;
                const allTotal = sTotal + qTotal;
                return (
                  <tr key={sp.uid} className="border-b border-[#e5e7eb] break-inside-avoid">
                    <td className="py-1.5 px-2 font-semibold">{sp.displayName || 'Estudante'}</td>
                    <td className="py-1.5 px-2 text-[#4b5563]">
                      {sp.turmaNome || 'Sem turma'} · {sp.etapa}
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums">
                      {sp.signCorrectIds.length}/{sTotal} ({formatPct(sp.signCorrectIds.length, sTotal)})
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums">
                      {sp.signDoubtMarks.length}
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums">
                      {sp.quizCorrectIds.length}/{qTotal} ({formatPct(sp.quizCorrectIds.length, qTotal)})
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums">
                      {sp.alphabetPracticed.length}/26
                    </td>
                    <td className="py-1.5 px-2 text-right font-bold tabular-nums">
                      {formatPct(allCorrect, allTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {(topSigns.length > 0 || topQuizzes.length > 0) && (
        <div className="grid grid-cols-1 gap-4 mb-4">
          {topSigns.length > 0 && (
            <section className="break-inside-avoid">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1c314b] border-b border-[#d1d5db] pb-1 mb-1.5">
                Sinais e Etapas com Mais Dúvidas ou Erros
              </h2>
              <table className="w-full border-collapse text-left text-[10px]">
                <thead>
                  <tr className="border-b border-[#9ca3af] bg-[#f3f4f6]">
                    <th className="py-1 px-2 font-bold">Sinal</th>
                    <th className="py-1 px-2 font-bold">Etapa do movimento</th>
                    <th className="py-1 px-2 font-bold text-right">Dúvidas</th>
                    <th className="py-1 px-2 font-bold text-right">Erros</th>
                    <th className="py-1 px-2 font-bold text-right">Dicas</th>
                    <th className="py-1 px-2 font-bold text-right">Alunos</th>
                  </tr>
                </thead>
                <tbody>
                  {topSigns.map((row) => (
                    <tr key={row.key} className="border-b border-[#e5e7eb]">
                      <td className="py-1 px-2 font-semibold">{row.title}</td>
                      <td className="py-1 px-2 text-[#4b5563]">{row.stageLabel}</td>
                      <td className="py-1 px-2 text-right tabular-nums">{row.doubts}</td>
                      <td className="py-1 px-2 text-right tabular-nums">{row.errors}</td>
                      <td className="py-1 px-2 text-right tabular-nums">{row.hints}</td>
                      <td className="py-1 px-2 text-right tabular-nums">{row.impactedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {topQuizzes.length > 0 && (
            <section className="break-inside-avoid">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1c314b] border-b border-[#d1d5db] pb-1 mb-1.5">
                Questões do Quiz para Revisão
              </h2>
              <table className="w-full border-collapse text-left text-[10px]">
                <thead>
                  <tr className="border-b border-[#9ca3af] bg-[#f3f4f6]">
                    <th className="py-1 px-2 font-bold">Questão</th>
                    <th className="py-1 px-2 font-bold">Contexto</th>
                    <th className="py-1 px-2 font-bold text-right">Erros</th>
                    <th className="py-1 px-2 font-bold text-right">Dicas</th>
                    <th className="py-1 px-2 font-bold text-right">Alunos</th>
                  </tr>
                </thead>
                <tbody>
                  {topQuizzes.map((row) => (
                    <tr key={row.id} className="border-b border-[#e5e7eb]">
                      <td className="py-1 px-2 font-semibold">{row.title}</td>
                      <td className="py-1 px-2 text-[#4b5563]">{row.meta}</td>
                      <td className="py-1 px-2 text-right tabular-nums">{row.errors}</td>
                      <td className="py-1 px-2 text-right tabular-nums">{row.hints}</td>
                      <td className="py-1 px-2 text-right tabular-nums">{row.impactedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}

      <section className="mt-4 break-inside-avoid">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1c314b] border-b border-[#d1d5db] pb-1 mb-2">
          Encaminhamentos para Revisão em Sala
        </h2>
        <div className="space-y-4 pt-1">
          <div className="border-b border-dashed border-[#9ca3af] h-4" />
          <div className="border-b border-dashed border-[#9ca3af] h-4" />
        </div>
      </section>

      <footer className="mt-5 pt-2 border-t border-[#e5e7eb] flex items-center justify-between text-[9px] text-[#6b7280]">
        <span>Uso pedagógico interno — respeite a privacidade dos estudantes (LGPD e ECA).</span>
        <span>EntreSinais · {today}</span>
      </footer>
    </article>
  );
  })();

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={docTitle}
      className="print-overlay-root fixed inset-0 z-50 overflow-y-auto bg-[#0D2136]/80 p-3 sm:p-6"
    >
      <div className="no-print mx-auto mb-3 max-w-[210mm] rounded-xl border border-white/20 bg-[#122740] p-3 text-white shadow-lg space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs sm:text-sm font-extrabold truncate">{docTitle}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={generatingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0B85C] px-3.5 py-1.5 text-xs font-extrabold text-[#0D2136] hover:brightness-105 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{generatingPdf ? 'Gerando PDF...' : 'Baixar PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintNow}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPrintableHtml}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-transparent px-3 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/15 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Baixar (.html)</span>
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Fechar pré-visualização de impressão"
              className="inline-flex items-center gap-1 rounded-lg border border-white/25 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/15 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fechar</span>
            </button>
          </div>
        </div>
        <p className="text-[11px] text-white/80">
          Clique em <strong>Baixar PDF</strong> para gerar o arquivo A4 diagramado diretamente (com
          cabeçalho institucional, tabelas e numeração de páginas).
        </p>
      </div>

      <div className="print-paper-card mx-auto max-w-[210mm] overflow-hidden rounded-lg bg-white p-6 sm:p-8 shadow-2xl">
        {sheetBody}
      </div>
    </div>
  );
}
