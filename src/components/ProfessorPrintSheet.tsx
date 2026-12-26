import type {
  LessonPlan,
  LibraryItem,
  StudentProgressRecord,
  TeacherProfile,
  YouTubeVideoRef,
} from '../types/entresinais';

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

export function ProfessorPrintSheet({ target, profConta }: ProfessorPrintSheetProps) {
  if (!target) return null;

  const today = formatTodayBr();

  if (target.type === 'plan') {
    const { plan, linkedResource, videos } = target;
    const roteiroLines = plan.roteiro
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    return (
      <article className="print-sheet-only bg-white text-[#111827] font-sans text-[12px] leading-relaxed">
        <header className="border-b-2 border-[#1c314b] pb-3 mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#2e6c9e]">
              EntreSinais — Plano de Aula Inclusivo (Libras nas Disciplinas)
            </p>
            <h1 className="mt-1 text-xl font-extrabold text-[#111827] leading-tight">
              {plan.titulo}
            </h1>
          </div>
          <div className="text-right text-[10px] text-[#4b5563] shrink-0">
            <p className="font-bold text-[#111827]">Emitido em {today}</p>
            <p>{plan.liberadaParaAlunos ? 'Liberado aos alunos' : 'Uso interno (bloqueado)'}</p>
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
            <span className="font-bold text-[#1c314b]">Instituição:</span> {profConta.escola}
          </p>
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
            {profConta.escola} · {profConta.nome}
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
    <article className="print-sheet-only bg-white text-[#111827] font-sans text-[11px] leading-snug">
      <header className="border-b-2 border-[#1c314b] pb-3 mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#2e6c9e]">
            EntreSinais — Relatório Formativo da Turma
          </p>
          <h1 className="mt-1 text-lg font-extrabold text-[#111827] leading-tight">
            Desempenho e Dúvidas em Libras
          </h1>
          <p className="mt-1 text-[10px] text-[#4b5563]">{filterLabel}</p>
        </div>
        <div className="text-right text-[10px] text-[#4b5563] shrink-0">
          <p className="font-bold text-[#111827]">Emitido em {today}</p>
          <p>{profConta.nome}</p>
          <p>{profConta.escola}</p>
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
}
