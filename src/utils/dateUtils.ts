export interface WeekInfo {
  weekNumber: number;
  monday: string; // YYYY-MM-DD
  sunday: string; // YYYY-MM-DD
  dates: string[]; // 7 dates Monday -> Sunday
  label: string;
}

export const DAY_NAMES_PT = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
];

export const DAY_NAMES_SHORT_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  const dt = parseIsoDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return toIsoDate(dt);
}

export function getMondayOfWeek(dateStr: string): string {
  const dt = parseIsoDate(dateStr);
  const day = dt.getDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMonday);
  return toIsoDate(dt);
}

export function getWeekDates(mondayStr: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysIso(mondayStr, i));
}

export function formatDateShort(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function formatDateFull(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function getDayIndexMonFirst(dateStr: string): number {
  const day = parseIsoDate(dateStr).getDay();
  return day === 0 ? 6 : day - 1;
}

export function getTodayIso(): string {
  return toIsoDate(new Date());
}

export function getMonthNamePt(dateStr: string): string {
  const months = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];
  const [y, m] = dateStr.split('-').map(Number);
  return `${months[(m || 1) - 1]}/${y}`;
}

export const SCHEDULE_START_MONDAY = '2026-11-23'; // Week of 26/11/2026 (Thu)
export const SCHEDULE_END_SUNDAY = '2027-04-04'; // Prova SEDUC-MA (Sun)

export function getWeeksRange(
  cardDates: string[] = [],
  options?: { isDefaultTemplate?: boolean; anchorDate?: string }
): WeekInfo[] {
  const validDates = cardDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const useDefaultBounds = Boolean(options?.isDefaultTemplate);

  let minMonday: string;
  let maxMonday: string;

  if (useDefaultBounds) {
    minMonday = SCHEDULE_START_MONDAY;
    maxMonday = getMondayOfWeek(SCHEDULE_END_SUNDAY);
    for (const d of validDates) {
      const m = getMondayOfWeek(d);
      if (m < minMonday) minMonday = m;
      if (m > maxMonday) maxMonday = m;
    }
  } else if (validDates.length > 0) {
    let minDate = validDates[0];
    let maxDate = validDates[0];
    for (const d of validDates) {
      if (d < minDate) minDate = d;
      if (d > maxDate) maxDate = d;
    }
    minMonday = getMondayOfWeek(minDate);
    maxMonday = getMondayOfWeek(maxDate);
    const minSpanEnd = addDaysIso(minMonday, 11 * 7);
    if (maxMonday < minSpanEnd) {
      maxMonday = minSpanEnd;
    }
  } else {
    const baseDate =
      options?.anchorDate && /^\d{4}-\d{2}-\d{2}$/.test(options.anchorDate)
        ? options.anchorDate
        : getTodayIso();
    minMonday = getMondayOfWeek(baseDate);
    maxMonday = addDaysIso(minMonday, 15 * 7);
  }

  const weeks: WeekInfo[] = [];
  let cursor = minMonday;
  let idx = 1;
  while (cursor <= maxMonday && idx <= 156) {
    const dates = getWeekDates(cursor);
    const sunday = dates[6];
    weeks.push({
      weekNumber: idx,
      monday: cursor,
      sunday,
      dates,
      label: `Semana ${String(idx).padStart(2, '0')} · ${formatDateShort(cursor)} a ${formatDateFull(sunday)}`,
    });
    cursor = addDaysIso(cursor, 7);
    idx += 1;
  }
  return weeks;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatHoursMinutes(seconds: number): string {
  if (seconds > 0 && seconds < 60) {
    return `${Math.max(1, Math.round(seconds))}s`;
  }
  const totalMins = Math.round(seconds / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}
