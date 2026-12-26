import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Lock,
  Pencil,
  Printer,
  Unlock,
} from 'lucide-react';
import type { LessonPlan } from '../types/entresinais';
import {
  buildMonthCalendarGrid,
  formatMonthYearLabel,
  formatPlannedDateBr,
  getRelativeDateStatus,
  getTodayIsoDate,
  groupPlansBySchedule,
  isValidIsoDate,
} from '../utils/lessonSchedule';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

interface LessonSchedulePanelProps {
  plans: LessonPlan[];
  mode: 'teacher' | 'student';
  onEditPlan?: (plan: LessonPlan) => void;
  onPrintPlan?: (plan: LessonPlan) => void;
  onOpenStudentPlan?: (plan: LessonPlan) => void;
}

export function LessonSchedulePanel({
  plans,
  mode,
  onEditPlan,
  onPrintPlan,
  onOpenStudentPlan,
}: LessonSchedulePanelProps) {
  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const now = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const grouped = useMemo(() => groupPlansBySchedule(plans, todayIso), [plans, todayIso]);

  const plansByDate = useMemo(() => {
    const map = new Map<string, LessonPlan[]>();
    for (const plan of plans) {
      if (!isValidIsoDate(plan.dataPrevista)) continue;
      const list = map.get(plan.dataPrevista) || [];
      list.push(plan);
      map.set(plan.dataPrevista, list);
    }
    return map;
  }, [plans]);

  const calendarCells = useMemo(
    () => buildMonthCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthLabel = useMemo(
    () => formatMonthYearLabel(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const handleShiftMonth = (delta: -1 | 1) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const handleJumpToday = () => {
    const d = new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDate(todayIso);
  };

  const selectedPlans = selectedDate ? plansByDate.get(selectedDate) || [] : [];
  const totalScheduled = grouped.hoje.length + grouped.proximas.length + grouped.anteriores.length;

  const renderPlanRow = (plan: LessonPlan) => {
    const hasDate = isValidIsoDate(plan.dataPrevista);
    const status = hasDate ? getRelativeDateStatus(plan.dataPrevista!, todayIso) : null;

    return (
      <li
        key={plan.id}
        className={`rounded-xl border p-3.5 space-y-2 ${
          status?.bucket === 'hoje'
            ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)]/50'
            : 'border-[var(--es-border)] bg-[var(--es-bg)]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {hasDate ? (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold tabular-nums ${
                  status?.bucket === 'hoje'
                    ? 'bg-[var(--es-amber)] text-[#0D2136]'
                    : status?.bucket === 'proxima'
                      ? 'bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                      : 'bg-[var(--es-surface)] text-[var(--es-muted)] border border-[var(--es-border)]'
                }`}
              >
                <CalendarDays className="h-3 w-3" aria-hidden="true" />
                <span>{formatPlannedDateBr(plan.dataPrevista)}</span>
                {status && <span>· {status.label}</span>}
              </span>
            ) : (
              <span className="rounded-md border border-dashed border-[var(--es-border)] px-2 py-0.5 text-[var(--es-muted)] font-semibold">
                Sem data prevista
              </span>
            )}
            <span className="font-semibold text-[var(--es-muted)]">
              {plan.disciplina} · {plan.etapa} ({plan.serie})
            </span>
          </div>

          {mode === 'teacher' && (
            <span
              className={`inline-flex items-center gap-1 font-bold ${
                plan.liberadaParaAlunos ? 'text-[var(--es-green)]' : 'text-[var(--es-amber-text)]'
              }`}
            >
              {plan.liberadaParaAlunos ? (
                <>
                  <Unlock className="h-3 w-3" aria-hidden="true" />
                  <span>Liberada</span>
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Bloqueada</span>
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-bold text-[var(--es-blue-dark)]">{plan.titulo}</h4>
            <p className="text-xs text-[var(--es-muted)] truncate">{plan.tema}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {mode === 'teacher' && onEditPlan && (
              <button
                type="button"
                onClick={() => onEditPlan(plan)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span>{hasDate ? 'Editar' : 'Agendar'}</span>
              </button>
            )}
            {mode === 'teacher' && onPrintPlan && (
              <button
                type="button"
                onClick={() => onPrintPlan(plan)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
              >
                <Printer className="h-3 w-3" aria-hidden="true" />
                <span>PDF</span>
              </button>
            )}
            {mode === 'student' && onOpenStudentPlan && (
              <button
                type="button"
                onClick={() => onOpenStudentPlan(plan)}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--es-btn-blue)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer"
              >
                <span>Abrir aula</span>
              </button>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.05fr_1.15fr] items-start">
      {/* Grade mensal */}
      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-[var(--es-blue-dark)]">{monthLabel}</h3>
            <p className="text-[11px] text-[var(--es-muted)] tabular-nums">
              {totalScheduled}{' '}
              {totalScheduled === 1 ? 'aula agendada' : 'aulas agendadas'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleJumpToday}
              className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => handleShiftMonth(-1)}
              aria-label="Mês anterior"
              className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-1.5 text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleShiftMonth(1)}
              aria-label="Próximo mês"
              className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] p-1.5 text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[var(--es-muted)]">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-1">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`Calendário de ${monthLabel}`}>
          {calendarCells.map((cell) => {
            const items = plansByDate.get(cell.isoDate) || [];
            const isToday = cell.isoDate === todayIso;
            const isSelected = cell.isoDate === selectedDate;
            const hasReleased = items.some((p) => p.liberadaParaAlunos);
            const hasBlocked = items.some((p) => !p.liberadaParaAlunos);

            return (
              <button
                key={cell.isoDate}
                type="button"
                onClick={() =>
                  setSelectedDate((prev) => (prev === cell.isoDate ? null : cell.isoDate))
                }
                aria-label={`${formatPlannedDateBr(cell.isoDate)}${
                  items.length > 0 ? `, ${items.length} aula(s)` : ''
                }`}
                aria-pressed={isSelected}
                className={`relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg border text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[var(--es-blue)] bg-[var(--es-btn-blue)] text-white'
                    : isToday
                      ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-blue-dark)]'
                      : cell.inCurrentMonth
                        ? 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                        : 'border-transparent bg-transparent text-[var(--es-muted)]/60 hover:bg-[var(--es-bg)]'
                }`}
              >
                <span>{cell.day}</span>
                {items.length > 0 && (
                  <span className="flex items-center gap-0.5" aria-hidden="true">
                    {hasReleased && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? 'bg-[#F0B85C]' : 'bg-[var(--es-green)]'
                        }`}
                      />
                    )}
                    {hasBlocked && mode === 'teacher' && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? 'bg-white/80' : 'bg-[var(--es-amber)]'
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-[var(--es-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--es-green)]" aria-hidden="true" />
            <span>Aula liberada</span>
          </span>
          {mode === 'teacher' && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--es-amber)]" aria-hidden="true" />
              <span>Rascunho / bloqueada</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm border border-[var(--es-amber)] bg-[var(--es-amber-soft)]"
              aria-hidden="true"
            />
            <span>Hoje</span>
          </span>
        </div>

        {selectedDate && (
          <div className="border-t border-[var(--es-border)] pt-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--es-blue-dark)]">
                Aulas em {formatPlannedDateBr(selectedDate)} ({selectedPlans.length})
              </p>
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="text-[11px] font-bold text-[var(--es-blue)] hover:underline cursor-pointer"
              >
                Limpar seleção
              </button>
            </div>
            {selectedPlans.length === 0 ? (
              <p className="text-xs text-[var(--es-muted)]">
                Nenhuma aula agendada para esta data.
              </p>
            ) : (
              <ul className="space-y-2">{selectedPlans.map(renderPlanRow)}</ul>
            )}
          </div>
        )}
      </div>

      {/* Lista cronológica */}
      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--es-border)] pb-3">
          <CalendarDays className="h-4.5 w-4.5 text-[var(--es-blue)]" aria-hidden="true" />
          <div>
            <h3 className="text-base font-extrabold text-[var(--es-blue-dark)]">
              Cronograma em ordem de data
            </h3>
            <p className="text-xs text-[var(--es-muted)]">
              {mode === 'teacher'
                ? 'Acompanhe as aulas agendadas e quais planos ainda estão sem data.'
                : 'Veja as próximas aulas e revisões liberadas pelo professor.'}
            </p>
          </div>
        </div>

        {grouped.hoje.length === 0 &&
        grouped.proximas.length === 0 &&
        grouped.anteriores.length === 0 &&
        (mode === 'student' || grouped.semData.length === 0) ? (
          <p className="text-xs sm:text-sm text-[var(--es-muted)] py-3">
            {mode === 'teacher'
              ? 'Nenhum plano tem data prevista ainda. Edite um plano e preencha "Data prevista de aplicação".'
              : 'Nenhuma aula possui data prevista cadastrada ainda.'}
          </p>
        ) : (
          <div className="space-y-4">
            {grouped.hoje.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--es-amber-text)]">
                  Hoje ({grouped.hoje.length})
                </p>
                <ul className="space-y-2">{grouped.hoje.map(renderPlanRow)}</ul>
              </div>
            )}

            {grouped.proximas.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--es-blue-dark)]">
                  Próximas aulas ({grouped.proximas.length})
                </p>
                <ul className="space-y-2">{grouped.proximas.map(renderPlanRow)}</ul>
              </div>
            )}

            {grouped.anteriores.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--es-muted)]">
                  Datas anteriores ({grouped.anteriores.length})
                </p>
                <ul className="space-y-2">{grouped.anteriores.slice(0, 6).map(renderPlanRow)}</ul>
              </div>
            )}

            {mode === 'teacher' && grouped.semData.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--es-muted)]">
                  Sem data definida ({grouped.semData.length})
                </p>
                <ul className="space-y-2">{grouped.semData.slice(0, 5).map(renderPlanRow)}</ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
