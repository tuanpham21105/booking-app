export const BUSINESS_TIMEZONE_OFFSET = '+07:00';

/**
 * Chuẩn hóa thời điểm bắt đầu lịch hẹn từ `date` (YYYY-MM-DD) và `startTime` (HH:mm hoặc HH:mm:ss)
 * sang epoch milliseconds theo múi giờ nghiệp vụ cố định (+07:00), độc lập với timezone máy chủ.
 */
export function getScheduleStartMs(date: string, startTime: string): number {
  const trimmedTime = startTime.trim();
  const normalizedTime = /^\d{2}:\d{2}$/.test(trimmedTime)
    ? `${trimmedTime}:00`
    : trimmedTime;

  return Date.parse(`${date}T${normalizedTime}${BUSINESS_TIMEZONE_OFFSET}`);
}

/**
 * Kiểm tra lịch hẹn đã bắt đầu (hoặc đã qua) tại thời điểm `nowMs` hay chưa (`now >= scheduleStart`).
 */
export function hasScheduleStarted(
  date: string,
  startTime: string,
  nowMs: number = Date.now(),
): boolean {
  const startMs = getScheduleStartMs(date, startTime);
  if (Number.isNaN(startMs)) {
    return false;
  }
  return nowMs >= startMs;
}
