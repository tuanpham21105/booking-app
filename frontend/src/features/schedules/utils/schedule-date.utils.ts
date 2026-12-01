import type { ScheduleItem } from '@/features/schedules/types/schedules.types';

const MS_PER_HOUR = 3600 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDaysToKey(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export function diffDays(fromKey: string, toKey: string): number {
  const fromMs = parseDateKey(fromKey).getTime();
  const toMs = parseDateKey(toKey).getTime();
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

export function generateDateRange(fromDate: string, toDate: string): string[] {
  const count = diffDays(fromDate, toDate) + 1;
  if (count <= 0) return [];
  const result: string[] = [];
  for (let i = 0; i < count; i += 1) {
    result.push(addDaysToKey(fromDate, i));
  }
  return result;
}

export function formatDayHeader(dateKey: string): {
  weekday: string;
  dayMonth: string;
  isToday: boolean;
} {
  const date = parseDateKey(dateKey);
  const todayKey = toDateKey(new Date());
  return {
    weekday: WEEKDAY_LABELS[date.getDay()] ?? '',
    dayMonth: `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`,
    isToday: dateKey === todayKey,
  };
}

export function formatDateVN(dateKey: string): string {
  const [y, m, d] = dateKey.split('-');
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

export function formatTimeShort(timeStr: string): string {
  const parts = timeStr.split(':');
  if (parts.length >= 2) {
    return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
  }
  return timeStr;
}

export function parseTimeOffsetMs(timeStr: string): number {
  const [hh = 0, mm = 0, ss = 0] = timeStr.split(':').map(Number);
  return (hh * 3600 + mm * 60 + ss) * 1000;
}

export function computeScheduleEnd(
  dateStr: string,
  startTime: string,
  durationHours: number,
): { endDateStr: string; endTimeStr: string; daySpan: number } {
  const startDay = parseDateKey(dateStr);
  const startMs = startDay.getTime() + parseTimeOffsetMs(startTime);
  const endDate = new Date(startMs + durationHours * MS_PER_HOUR);
  const endDateStr = toDateKey(endDate);
  const endTimeStr = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
  const daySpan = diffDays(dateStr, endDateStr);
  return { endDateStr, endTimeStr, daySpan };
}

export function formatDurationLabel(hours: number): string {
  if (hours < 24) {
    return `${hours} giờ`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0
    ? `${hours} giờ (${days} ngày ${remHours} giờ)`
    : `${hours} giờ (${days} ngày)`;
}

export interface BarPosition {
  left: number;
  width: number;
  clippedLeft: boolean;
  clippedRight: boolean;
}

export function calcBarPosition(
  schedule: Pick<ScheduleItem, 'date' | 'startTime' | 'duration'>,
  windowStartKey: string,
  windowDaysCount: number,
  dayWidthPx: number,
): BarPosition | null {
  if (windowDaysCount <= 0) return null;

  const windowStartMs = parseDateKey(windowStartKey).getTime();
  const windowEndMs = windowStartMs + windowDaysCount * MS_PER_DAY;

  const schedStartMs =
    parseDateKey(schedule.date).getTime() +
    parseTimeOffsetMs(schedule.startTime);
  const schedEndMs = schedStartMs + schedule.duration * MS_PER_HOUR;

  if (schedEndMs <= windowStartMs || schedStartMs >= windowEndMs) {
    return null;
  }

  const clippedLeft = schedStartMs < windowStartMs;
  const clippedRight = schedEndMs > windowEndMs;
  const clampedStartMs = Math.max(schedStartMs, windowStartMs);
  const clampedEndMs = Math.min(schedEndMs, windowEndMs);

  const left = ((clampedStartMs - windowStartMs) / MS_PER_DAY) * dayWidthPx;
  const rawWidth = ((clampedEndMs - clampedStartMs) / MS_PER_DAY) * dayWidthPx;

  return {
    left,
    width: Math.max(28, rawWidth),
    clippedLeft,
    clippedRight,
  };
}
