import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  Flag,
  HelpCircle,
  Lightbulb,
  X,
} from 'lucide-react';
import { LIBRAS_ALPHABET_ENTRIES } from '../data/alphabetData';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type {
  QuizQuestion,
  SchoolInfo,
  StudentProgressRecord,
  TeacherProfile,
} from '../types/entresinais';

export interface ResolvedSignStage {
  key: string;
  title: string;
  stageLabel: string;
}

interface StudentDetailModalProps {
  student: StudentProgressRecord | null;
  quizzes: QuizQuestion[];
  resolveSignStageLabel: (rawEvent: string) => ResolvedSignStage;
  profConta?: TeacherProfile;
  escolaInfo?: SchoolInfo;
  onNotify?: (msg: string) => void;
  onClose: () => void;
}

export function StudentDetailModal({
  student,
  quizzes,
  resolveSignStageLabel,
  profConta,
  escolaInfo,
  onNotify,
  onClose,
}: StudentDetailModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  useFocusTrap({
    isOpen: Boolean(student),
    containerRef: dialogRef,
    onClose,
  });

  useEffect(() => {
    if (!student) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [student]);

  const details = useMemo(() => {
    if (!student) return null;

    const quizCatalog = new Map<string, QuizQuestion>();
    for (const q of quizzes) quizCatalog.set(q.id, q);

    const alphaIdToLetter = new Map<string, string>();
    for (const entry of LIBRAS_ALPHABET_ENTRIES) {
      alphaIdToLetter.set(entry.id, entry.letter);
    }

    // Dúvidas explícitas marcadas pelo estudante
    const doubtGroups = new Map<string, { title: string; stageLabel: string; count: number }>();
    for (const mk of student.signDoubtMarks) {
      const existing = doubtGroups.get(mk);
      if (existing) {
        existing.count += 1;
      } else {
        const resolved = resolveSignStageLabel(mk);
        doubtGroups.set(mk, { title: resolved.title, stageLabel: resolved.stageLabel, count: 1 });
      }
    }

    // Erros nos desafios de Sinais 3D (com contagem) + IDs errados sem evento detalhado
    const errorGroups = new Map<string, { title: string; stageLabel: string; count: number }>();
    const errorBaseIds = new Set<string>();
    for (const ev of student.signErrorEvents) {
      errorBaseIds.add(ev.split('|')[0]);
      const existing = errorGroups.get(ev);
      if (existing) {
        existing.count += 1;
      } else {
        const resolved = resolveSignStageLabel(ev);
        errorGroups.set(ev, { title: resolved.title, stageLabel: resolved.stageLabel, count: 1 });
      }
    }
    for (const wrongId of student.signWrongIds) {
      if (!errorBaseIds.has(wrongId)) {
        const resolved = resolveSignStageLabel(wrongId);
        errorGroups.set(wrongId, {
          title: resolved.title,
          stageLabel: 'Tentativa incorreta registrada',
          count: 1,
        });
      }
    }

    // Sinais em que pediu dica
    const hintSigns = student.signHintIds.map((id) => ({
      id,
      title: resolveSignStageLabel(id).title,
    }));

    // Letras do alfabeto com dúvida ou erro
    const alphaFlaggedLetters = new Set<string>();
    for (const raw of [...student.signDoubtMarks, ...student.signErrorEvents]) {
      const baseId = raw.split('|')[0];
      const letter = alphaIdToLetter.get(baseId);
      if (letter) alphaFlaggedLetters.add(letter);
    }

    const practicedSet = new Set(student.alphabetPracticed.map((l) => l.toUpperCase()));

    // Questões do quiz erradas (com contagem de tentativas erradas)
    const quizErrorGroups = new Map<
      string,
      { id: string; pergunta: string; meta: string; count: number; usedHint: boolean }
    >();
    const quizHintSet = new Set(student.quizHintIds);

    for (const qId of student.quizErrorIds) {
      const existing = quizErrorGroups.get(qId);
      if (existing) {
        existing.count += 1;
      } else {
        const q = quizCatalog.get(qId);
        quizErrorGroups.set(qId, {
          id: qId,
          pergunta: q ? q.pergunta : qId,
          meta: q ? `${q.disciplina} · ${q.etapa}` : 'Quiz',
          count: 1,
          usedHint: quizHintSet.has(qId),
        });
      }
    }
    for (const qId of student.quizWrongIds) {
      if (!quizErrorGroups.has(qId)) {
        const q = quizCatalog.get(qId);
        quizErrorGroups.set(qId, {
          id: qId,
          pergunta: q ? q.pergunta : qId,
          meta: q ? `${q.disciplina} · ${q.etapa}` : 'Quiz',
          count: 1,
          usedHint: quizHintSet.has(qId),
        });
      }
    }

    // Questões em que pediu dica (mesmo que não tenha errado)
    const quizHintOnly = student.quizHintIds
      .filter((qId) => !quizErrorGroups.has(qId))
      .map((qId) => {
        const q = quizCatalog.get(qId);
        return {
          id: qId,
          pergunta: q ? q.pergunta : qId,
          meta: q ? `${q.disciplina} · ${q.etapa}` : 'Quiz',
        };
      });

    const signTotal = student.signCorrectIds.length + student.signWrongIds.length;
    const quizTotal = student.quizCorrectIds.length + student.quizWrongIds.length;

    return {
      doubtItems: Array.from(doubtGroups.entries()).map(([key, val]) => ({ key, ...val })),
      errorItems: Array.from(errorGroups.entries())
        .map(([key, val]) => ({ key, ...val }))
        .sort((a, b) => b.count - a.count),
      hintSigns,
      practicedSet,
      alphaFlaggedLetters,
      quizErrorItems: Array.from(quizErrorGroups.values()).sort((a, b) => b.count - a.count),
      quizHintOnly,
      signTotal,
      signAccuracyPct:
        signTotal > 0 ? Math.round((student.signCorrectIds.length / signTotal) * 100) : null,
      quizTotal,
      quizAccuracyPct:
        quizTotal > 0 ? Math.round((student.quizCorrectIds.length / quizTotal) * 100) : null,
      alphabetPct: Math.round((practicedSet.size / 26) * 100),
    };
  }, [student, quizzes, resolveSignStageLabel]);

  if (!student || !details) return null;

  const handleDownloadPdf = async () => {
    if (generatingPdf) return;
    setGeneratingPdf(true);
    try {
      const { generateStudentIndividualPdf } = await import('../utils/pdfGenerator');
      const filename = generateStudentIndividualPdf({
        student,
        details: {
          doubtItems: details.doubtItems,
          errorItems: details.errorItems,
          hintSigns: details.hintSigns,
          practicedLetters: Array.from(details.practicedSet),
          flaggedLetters: Array.from(details.alphaFlaggedLetters),
          quizErrorItems: details.quizErrorItems,
          quizHintOnly: details.quizHintOnly,
          signTotal: details.signTotal,
          signAccuracyPct: details.signAccuracyPct,
          quizTotal: details.quizTotal,
          quizAccuracyPct: details.quizAccuracyPct,
          alphabetPct: details.alphabetPct,
        },
        profConta,
        escolaInfo,
      });
      onNotify?.(`PDF individual gerado: ${filename}`);
    } catch {
      onNotify?.('Não foi possível gerar o PDF individual agora. Tente novamente.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-estudante-titulo"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/70 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-7 shadow-xl space-y-6">
        {/* Cabeçalho */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--es-border)] pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--es-muted)]">
              {student.turmaNome || 'Sem turma'} <span aria-hidden="true">·</span> {student.etapa}
              {student.updatedAtIso && (
                <>
                  {' '}
                  <span aria-hidden="true">·</span> Atualizado em{' '}
                  {new Date(student.updatedAtIso).toLocaleDateString('pt-BR')}
                </>
              )}
            </p>
            <h2
              id="modal-estudante-titulo"
              className="mt-1 text-xl sm:text-2xl font-extrabold text-[var(--es-blue-dark)] break-words"
            >
              {student.displayName}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--es-muted)]">
              Resumo formativo individual para apoio ao planejamento de revisões em sala.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={generatingPdf}
              onClick={handleDownloadPdf}
              title="Baixar ficha formativa individual em PDF A4"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{generatingPdf ? 'Gerando...' : 'Baixar PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar detalhes do estudante"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Fechar</span>
            </button>
          </div>
        </div>

        {/* Métricas resumo */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-3.5 space-y-0.5">
            <p className="text-[11px] font-semibold text-[var(--es-muted)]">Sinais 3D</p>
            <p className="text-lg font-extrabold text-[var(--es-blue-dark)] tabular-nums">
              {student.signCorrectIds.length} / {details.signTotal}
            </p>
            <p className="text-[11px] text-[var(--es-muted)] tabular-nums">
              {details.signAccuracyPct !== null ? `${details.signAccuracyPct}% de acerto` : 'Sem respostas'}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-3.5 space-y-0.5">
            <p className="text-[11px] font-semibold text-[var(--es-muted)]">Alfabeto A–Z</p>
            <p className="text-lg font-extrabold text-[var(--es-green)] tabular-nums">
              {details.practicedSet.size} / 26
            </p>
            <p className="text-[11px] text-[var(--es-muted)] tabular-nums">
              {details.alphabetPct}% praticado
            </p>
          </div>

          <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-3.5 space-y-0.5">
            <p className="text-[11px] font-semibold text-[var(--es-muted)]">Quiz</p>
            <p className="text-lg font-extrabold text-[var(--es-blue-dark)] tabular-nums">
              {student.quizCorrectIds.length} / {details.quizTotal}
            </p>
            <p className="text-[11px] text-[var(--es-muted)] tabular-nums">
              {details.quizAccuracyPct !== null ? `${details.quizAccuracyPct}% de acerto` : 'Sem respostas'}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] p-3.5 space-y-0.5">
            <p className="text-[11px] font-semibold text-[var(--es-muted)]">Dúvidas marcadas</p>
            <p className="text-lg font-extrabold text-[var(--es-amber-text)] tabular-nums">
              {student.signDoubtMarks.length}
            </p>
            <p className="text-[11px] text-[var(--es-muted)] tabular-nums">
              {details.errorItems.length} {details.errorItems.length === 1 ? 'erro' : 'erros'} em sinais
            </p>
          </div>
        </div>

        {/* Dúvidas sinalizadas */}
        <section className="space-y-2.5" aria-labelledby="sec-duvidas-marcadas">
          <h3
            id="sec-duvidas-marcadas"
            className="text-sm font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5"
          >
            <Flag className="h-4 w-4 text-[var(--es-amber-text)]" aria-hidden="true" />
            <span>Dúvidas sinalizadas ({details.doubtItems.length})</span>
          </h3>
          {details.doubtItems.length === 0 ? (
            <p className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2.5 text-xs text-[var(--es-muted)]">
              Nenhuma dúvida marcada manualmente pelo estudante.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {details.doubtItems.map((item) => (
                <li
                  key={item.key}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[var(--es-amber)] bg-[var(--es-amber-soft)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--es-blue-dark)]">{item.title}</p>
                    <p className="text-[11px] text-[var(--es-amber-text)]">{item.stageLabel}</p>
                  </div>
                  {item.count > 1 && (
                    <span className="rounded bg-[var(--es-surface)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--es-amber-text)] tabular-nums shrink-0">
                      {item.count}x
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Erros e dicas nos sinais 3D */}
        <section className="space-y-2.5" aria-labelledby="sec-erros-sinais">
          <h3
            id="sec-erros-sinais"
            className="text-sm font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5"
          >
            <AlertTriangle className="h-4 w-4 text-[var(--es-danger-text)]" aria-hidden="true" />
            <span>Erros nos Sinais 3D e Etapas ({details.errorItems.length})</span>
          </h3>
          {details.errorItems.length === 0 ? (
            <p className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2.5 text-xs text-[var(--es-muted)]">
              Nenhum erro registrado nos desafios de Sinais 3D.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {details.errorItems.map((item) => (
                <li
                  key={item.key}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--es-blue-dark)]">{item.title}</p>
                    <p className="text-[11px] text-[var(--es-danger-text)]">{item.stageLabel}</p>
                  </div>
                  <span className="rounded bg-[var(--es-surface)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--es-danger-text)] tabular-nums shrink-0">
                    {item.count} {item.count === 1 ? 'erro' : 'erros'}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {details.hintSigns.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <p className="text-xs font-bold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5 text-[var(--es-blue)]" aria-hidden="true" />
                <span>Sinais em que consultou dica ({details.hintSigns.length}):</span>
              </p>
              <p className="text-xs text-[var(--es-text)] rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3.5 py-2">
                {details.hintSigns.map((h) => h.title).join(', ')}
              </p>
            </div>
          )}
        </section>

        {/* Alfabeto A–Z */}
        <section className="space-y-2.5" aria-labelledby="sec-alfabeto-aluno">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              id="sec-alfabeto-aluno"
              className="text-sm font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4 text-[var(--es-green)]" aria-hidden="true" />
              <span>Alfabeto Manual A–Z ({details.practicedSet.size}/26 praticadas)</span>
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--es-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[var(--es-green-soft)] border border-[var(--es-green)]" aria-hidden="true" />
                Praticada
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[var(--es-amber-soft)] border border-[var(--es-amber)]" aria-hidden="true" />
                Com dúvida/erro
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[var(--es-bg)] border border-[var(--es-border)]" aria-hidden="true" />
                Ainda não praticada
              </span>
            </div>
          </div>

          <ul className="grid grid-cols-7 gap-1.5 sm:grid-cols-13">
            {LIBRAS_ALPHABET_ENTRIES.map((entry) => {
              const letter = entry.letter.toUpperCase();
              const practiced = details.practicedSet.has(letter);
              const flagged = details.alphaFlaggedLetters.has(letter);

              const stateClass = flagged
                ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-amber-text)]'
                : practiced
                  ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                  : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-muted)]';

              const srLabel = flagged
                ? practiced
                  ? 'praticada, com dúvida ou erro'
                  : 'não praticada, com dúvida ou erro'
                : practiced
                  ? 'praticada'
                  : 'não praticada';

              return (
                <li
                  key={entry.id}
                  className={`flex h-9 items-center justify-center rounded-md border text-xs font-extrabold ${stateClass}`}
                >
                  <span aria-hidden="true">{letter}</span>
                  <span className="sr-only">
                    Letra {letter}: {srLabel}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Questões do Quiz */}
        <section className="space-y-2.5" aria-labelledby="sec-quiz-aluno">
          <h3
            id="sec-quiz-aluno"
            className="text-sm font-extrabold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5"
          >
            <HelpCircle className="h-4 w-4 text-[var(--es-blue)]" aria-hidden="true" />
            <span>
              Questões do Quiz com Erro ({details.quizErrorItems.length})
            </span>
          </h3>

          {details.quizErrorItems.length === 0 ? (
            <p className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2.5 text-xs text-[var(--es-muted)]">
              Nenhuma questão errada no quiz até o momento.
            </p>
          ) : (
            <ul className="space-y-2">
              {details.quizErrorItems.map((q) => (
                <li
                  key={q.id}
                  className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-[var(--es-muted)]">{q.meta}</p>
                    <p className="text-xs sm:text-sm font-bold text-[var(--es-text)]">{q.pergunta}</p>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold shrink-0 tabular-nums">
                    <span className="rounded bg-[var(--es-danger-bg)] px-2 py-0.5 text-[var(--es-danger-text)]">
                      {q.count} {q.count === 1 ? 'erro' : 'erros'}
                    </span>
                    {q.usedHint && (
                      <span className="rounded bg-[var(--es-blue-soft)] px-2 py-0.5 text-[var(--es-blue-dark)]">
                        Com dica
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {details.quizHintOnly.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <p className="text-xs font-bold text-[var(--es-blue-dark)] inline-flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5 text-[var(--es-blue)]" aria-hidden="true" />
                <span>Questões acertadas/tentadas com apoio de dica ({details.quizHintOnly.length}):</span>
              </p>
              <ul className="space-y-1.5">
                {details.quizHintOnly.map((q) => (
                  <li
                    key={q.id}
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3.5 py-2 text-xs text-[var(--es-blue-dark)]"
                  >
                    <span className="font-semibold text-[var(--es-muted)]">{q.meta}:</span>{' '}
                    <span className="font-bold">{q.pergunta}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
