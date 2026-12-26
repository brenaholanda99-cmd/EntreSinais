import type { LessonPlan } from '../types/entresinais';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function getTodayIsoDate(refDate: Date = new Date()): string {
  const y = refDate.getFullYear();
  const m = String(refDate.getMonth() + 1).padStart(2, '0');
  const d = String(refDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(raw?: string): raw is string {
  if (!raw || !ISO_DATE_RE.test(raw)) return false;
  const [y, m, d] = raw.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function formatPlannedDateBr(isoDate?: string): string {
  if (!isValidIsoDate(isoDate)) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function diffCalendarDays(targetIso: string, baseIso: string): number {
  const [ty, tm, td] = targetIso.split('-').map(Number);
  const [by, bm, bd] = baseIso.split('-').map(Number);
  const targetMs = Date.UTC(ty, tm - 1, td);
  const baseMs = Date.UTC(by, bm - 1, bd);
  return Math.round((targetMs - baseMs) / (1000 * 60 * 60 * 24));
}

export interface RelativeDateStatus {
  bucket: 'hoje' | 'proxima' | 'passada';
  label: string;
  diffDays: number;
}

export function getRelativeDateStatus(
  isoDate: string,
  todayIso: string = getTodayIsoDate()
): RelativeDateStatus {
  const diffDays = diffCalendarDays(isoDate, todayIso);
  if (diffDays === 0) {
    return { bucket: 'hoje', label: 'Hoje', diffDays };
  }
  if (diffDays === 1) {
    return { bucket: 'proxima', label: 'Amanhã', diffDays };
  }
  if (diffDays > 1) {
    return { bucket: 'proxima', label: `Em ${diffDays} dias`, diffDays };
  }
  if (diffDays === -1) {
    return { bucket: 'passada', label: 'Ontem', diffDays };
  }
  return { bucket: 'passada', label: `Há ${Math.abs(diffDays)} dias`, diffDays };
}

export function sortPlansBySchedule(plans: LessonPlan[]): LessonPlan[] {
  const dated: LessonPlan[] = [];
  const undated: LessonPlan[] = [];

  for (const plan of plans) {
    if (isValidIsoDate(plan.dataPrevista)) dated.push(plan);
    else undated.push(plan);
  }

  dated.sort((a, b) => {
    const cmp = (a.dataPrevista || '').localeCompare(b.dataPrevista || '');
    return cmp !== 0 ? cmp : a.titulo.localeCompare(b.titulo, 'pt-BR');
  });

  return [...dated, ...undated];
}

export interface GroupedLessonSchedule {
  hoje: LessonPlan[];
  proximas: LessonPlan[];
  anteriores: LessonPlan[];
  semData: LessonPlan[];
}

export function groupPlansBySchedule(
  plans: LessonPlan[],
  todayIso: string = getTodayIsoDate()
): GroupedLessonSchedule {
  const hoje: LessonPlan[] = [];
  const proximas: LessonPlan[] = [];
  const anteriores: LessonPlan[] = [];
  const semData: LessonPlan[] = [];

  for (const plan of sortPlansBySchedule(plans)) {
    if (!isValidIsoDate(plan.dataPrevista)) {
      semData.push(plan);
      continue;
    }
    const { bucket } = getRelativeDateStatus(plan.dataPrevista, todayIso);
    if (bucket === 'hoje') hoje.push(plan);
    else if (bucket === 'proxima') proximas.push(plan);
    else anteriores.push(plan);
  }

  // Mais recentes primeiro no grupo de datas anteriores
  anteriores.sort((a, b) => (b.dataPrevista || '').localeCompare(a.dataPrevista || ''));

  return { hoje, proximas, anteriores, semData };
}

export interface CalendarGridCell {
  isoDate: string;
  day: number;
  inCurrentMonth: boolean;
}

export function buildMonthCalendarGrid(year: number, monthIndex0: number): CalendarGridCell[] {
  const firstDay = new Date(year, monthIndex0, 1);
  const startWeekday = firstDay.getDay(); // 0 = Domingo
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

  const cells: CalendarGridCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(year, monthIndex0, 1 - startWeekday + i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    cells.push({
      isoDate: `${y}-${m}-${d}`,
      day: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex0 && dt.getFullYear() === year,
    });
  }
  return cells;
}

export function formatMonthYearLabel(year: number, monthIndex0: number): string {
  const label = new Date(year, monthIndex0, 1).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}
