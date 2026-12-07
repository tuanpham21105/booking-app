import {
  BUSINESS_TIMEZONE_OFFSET,
  getScheduleStartMs,
  hasScheduleStarted,
} from './schedule-time.util';

describe('schedule-time.util', () => {
  it('should use +07:00 as fixed business timezone offset', () => {
    expect(BUSINESS_TIMEZONE_OFFSET).toBe('+07:00');
  });

  describe('getScheduleStartMs', () => {
    it('should normalize HH:mm and HH:mm:ss identically in +07:00', () => {
      const shortMs = getScheduleStartMs('2026-12-07', '08:30');
      const fullMs = getScheduleStartMs('2026-12-07', '08:30:00');
      const expectedUtcMs = Date.parse('2026-12-07T01:30:00.000Z');

      expect(shortMs).toBe(expectedUtcMs);
      expect(fullMs).toBe(expectedUtcMs);
    });

    it('should return NaN for invalid date or time strings', () => {
      expect(getScheduleStartMs('invalid-date', '08:00:00')).toBeNaN();
    });
  });

  describe('hasScheduleStarted', () => {
    it('should return true when now is equal to or after schedule start (+07:00)', () => {
      const exactStartUtc = Date.parse('2026-12-07T03:00:00.000Z'); // 10:00:00+07:00
      expect(hasScheduleStarted('2026-12-07', '10:00:00', exactStartUtc)).toBe(
        true,
      );
      expect(
        hasScheduleStarted('2026-12-07', '10:00:00', exactStartUtc + 60_000),
      ).toBe(true);
    });

    it('should return false when now is before schedule start (+07:00)', () => {
      const beforeStartUtc = Date.parse('2026-12-07T02:59:59.000Z'); // 09:59:59+07:00
      expect(
        hasScheduleStarted('2026-12-07', '10:00:00', beforeStartUtc),
      ).toBe(false);
    });

    it('should return false when date/time cannot be parsed', () => {
      expect(hasScheduleStarted('bad-date', '10:00:00')).toBe(false);
    });
  });
});
