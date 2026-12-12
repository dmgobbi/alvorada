import { reminderDates } from '@/lib/reminders';
import { dayKey } from '@/lib/dates';

const now = (h: number, m = 0) => new Date(2026, 2, 10, h, m, 0);

describe('reminderDates', () => {
  it('schedules today when the start time is still ahead', () => {
    const r = reminderDates(now(5), 6 * 60 + 30, null, 3);
    expect(r.map(dayKey)).toEqual(['2026-03-10', '2026-03-11', '2026-03-12']);
    expect(r[0].getHours()).toBe(6);
    expect(r[0].getMinutes()).toBe(30);
  });
  it('starts tomorrow once the start time has passed', () => {
    expect(dayKey(reminderDates(now(9), 390, null, 2)[0])).toBe('2026-03-11');
  });
  it('skips a day already read', () => {
    const r = reminderDates(now(5), 390, '2026-03-10', 2);
    expect(r.map(dayKey)).toEqual(['2026-03-11', '2026-03-12']);
  });
  it('never returns past moments, even exactly now', () => {
    expect(reminderDates(now(6, 30), 390, null, 1).map(dayKey)).toEqual(['2026-03-11']);
  });
  it('crosses month and year boundaries', () => {
    const r = reminderDates(new Date(2026, 11, 31, 23, 0), 390, null, 2);
    expect(r.map(dayKey)).toEqual(['2027-01-01', '2027-01-02']);
  });
  it('returns the requested count', () => expect(reminderDates(now(5), 390, null, 14)).toHaveLength(14));
});
