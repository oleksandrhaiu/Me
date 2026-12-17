import { MAX_FOCUS_MINUTES } from "./focus";

export const SNAP_MINUTES = 5;
export const DAY_MINUTES = 1440;
/** Одно нажатие на шкалу — запись такой длины. */
export const DEFAULT_RECORD_MINUTES = 25;

/** Дописать забытое можно за последние дни: очков это не даёт. */
export const RECORD_DAYS = 7;

const snap = (minutes: number) => Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;
const clamp = (value: number, from: number, to: number) => Math.max(from, Math.min(value, to));

export interface Span {
  /** Минуты от начала дня. */
  start: number;
  minutes: number;
}

/**
 * Отрезок между двумя точками шкалы, в любую сторону. Будущее записать нельзя, поэтому
 * отрезок заканчивается не позже now. null — места нет.
 */
export function selectSpan(from: number, to: number, now: number): Span | null {
  const last = Math.floor(now);
  if (Math.min(from, to) >= last) return null;
  const anchor = clamp(snap(from), 0, last);
  const point = clamp(snap(to), 0, last);
  const reach = clamp(point - anchor, -MAX_FOCUS_MINUTES, MAX_FOCUS_MINUTES);
  const minutes = Math.abs(reach);
  if (minutes < SNAP_MINUTES) return null;
  return { start: Math.min(anchor, anchor + reach), minutes };
}

/** Отрезок от одной точки: сдвигается назад, если до текущего времени не помещается. */
export function spanAt(at: number, minutes: number, now: number): Span | null {
  const last = Math.floor(now);
  if (at >= last || last < minutes) return null;
  return { start: clamp(snap(at), 0, last - minutes), minutes };
}

/** Записи внахлёст стоят рядом: у каждой своя дорожка. */
export function layOut<T extends Span>(items: T[]): (T & { lane: number; lanes: number })[] {
  const sorted = items.toSorted((a, b) => a.start - b.start || b.minutes - a.minutes);
  const result: (T & { lane: number; lanes: number })[] = [];
  let group: (T & { lane: number; lanes: number })[] = [];
  let ends: number[] = [];
  const close = () => {
    for (const item of group) item.lanes = ends.length;
    result.push(...group);
    group = [];
    ends = [];
  };
  for (const item of sorted) {
    if (ends.length > 0 && item.start >= Math.max(...ends)) close();
    const free = ends.findIndex((end) => end <= item.start);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = item.start + item.minutes;
    group.push({ ...item, lane, lanes: 1 });
  }
  close();
  return result;
}
