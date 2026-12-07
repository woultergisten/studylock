export const DAY_MS = 24 * 60 * 60 * 1000;

const RU_MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const RU_WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

const pad2 = (n: number) => String(n).padStart(2, '0');

export function dayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey(): string {
  return dayKey(new Date());
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
}

export function addDays(date: Date, delta: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + delta);
  next.setHours(12, 0, 0, 0);
  return next;
}

export function addMonths(date: Date, months: number): Date {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

export function diffDays(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / DAY_MS);
}

export function formatRuDate(value: Date | string): string {
  const date = typeof value === 'string' ? parseDayKey(value) : value;
  return `${date.getDate()} ${RU_MONTHS[date.getMonth()]}`;
}

export function formatRuDateFull(value: Date | string): string {
  const date = typeof value === 'string' ? parseDayKey(value) : value;
  return `${date.getDate()} ${RU_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function weekdayShort(date: Date): string {
  return RU_WEEKDAYS[date.getDay()];
}

export function formatClock(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatDateTime(ms: number): string {
  return `${formatRuDateFull(new Date(ms))}, ${formatClock(ms)}`;
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  return `${pad2(Math.floor(safe / 60))}:${pad2(safe % 60)}`;
}

export function formatMinutes(total: number): string {
  const rounded = Math.max(0, Math.round(total));
  const hours = Math.floor(rounded / 60);
  const minutes = rounded % 60;
  if (hours <= 0) return `${minutes} мин`;
  if (minutes === 0) return `${hours} ч`;
  return `${hours} ч ${minutes} мин`;
}

export function daysUntil(deadlineKey: string, now: Date = new Date()): number {
  return Math.max(0, diffDays(startOfDay(now), parseDayKey(deadlineKey)));
}

export function isValidTime(value: string): boolean {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  return Boolean(match);
}

export function timeParts(value: string): { hour: number; minute: number } {
  const [hour, minute] = value.split(':').map(Number);
  return { hour: hour || 0, minute: minute || 0 };
}

export function lastNDays(n: number, now: Date = new Date()): Date[] {
  const base = startOfDay(now);
  const result: Date[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    result.push(addDays(base, -i));
  }
  return result;
}
