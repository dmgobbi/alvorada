import { currentStreak, longestStreak, milestoneFor, nextMilestone, recordCompletion, completedDaysInMonth, totalMinutes, spendFreezes, refillFreezes, MAX_FREEZES } from '@/lib/streak';
import { addDays, diffDays } from '@/lib/dates';

const h = (...days: string[]) => Object.fromEntries(days.map((d) => [d, { seconds: 300, completedAt: 1 }]));

describe('streak', () => {
  it('is 0 with no history', () => expect(currentStreak({}, '2026-03-10')).toBe(0));
  it('counts consecutive days including today', () => {
    expect(currentStreak(h('2026-03-08', '2026-03-09', '2026-03-10'), '2026-03-10')).toBe(3);
  });
  it('stays alive when today is still open', () => {
    expect(currentStreak(h('2026-03-08', '2026-03-09'), '2026-03-10')).toBe(2);
  });
  it('breaks after a missed day', () => {
    expect(currentStreak(h('2026-03-07', '2026-03-08'), '2026-03-10')).toBe(0);
  });
  it('crosses month and year boundaries', () => {
    expect(currentStreak(h('2025-12-30', '2025-12-31', '2026-01-01'), '2026-01-01')).toBe(3);
  });
  it('computes longest streak', () => {
    expect(longestStreak(h('2026-01-01', '2026-01-02', '2026-01-03', '2026-01-10', '2026-01-11'))).toBe(3);
    expect(longestStreak({})).toBe(0);
  });
  it('milestones', () => {
    expect(milestoneFor(7)).toBe(7);
    expect(milestoneFor(8)).toBeNull();
    expect(nextMilestone(7)).toBe(14);
    expect(nextMilestone(365)).toBe(465);
  });
  it('recordCompletion keeps the first completion time and the largest seconds', () => {
    const a = recordCompletion({}, '2026-03-10', 300, 100);
    const b = recordCompletion(a, '2026-03-10', 420, 200);
    expect(b['2026-03-10']).toEqual({ seconds: 420, completedAt: 100 });
  });
  it('month helper and totals', () => {
    const hist = h('2026-03-02', '2026-03-09', '2026-04-01');
    expect(completedDaysInMonth(hist, 2026, 3)).toEqual([2, 9]);
    expect(totalMinutes(hist)).toBe(15);
  });
  it('date math is DST safe', () => {
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(diffDays('2026-03-01', '2026-03-31')).toBe(30);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('streak pauses (freezes)', () => {
  const base = { bank: 2, frozen: [] as string[], refills: 0 };

  it('bridge the current and longest streak without counting as reading days', () => {
    const hist = h('2026-03-07', '2026-03-08', '2026-03-10');
    expect(currentStreak(hist, '2026-03-10')).toBe(1);
    expect(currentStreak(hist, '2026-03-10', ['2026-03-09'])).toBe(3);
    expect(currentStreak(hist, '2026-03-11', ['2026-03-09'])).toBe(3); // today still open
    expect(longestStreak(hist, ['2026-03-09'])).toBe(3);
    expect(longestStreak(hist)).toBe(2);
  });

  it('do nothing before the first completed day', () => {
    expect(spendFreezes({}, base, '2026-03-10')).toEqual({ state: base, spent: 0 });
  });

  it('spend one per missed day and keep the streak, with no double spending', () => {
    const hist = h('2026-03-07', '2026-03-08');
    const once = spendFreezes(hist, base, '2026-03-10'); // missed the 9th
    expect(once.spent).toBe(1);
    expect(once.state).toEqual({ bank: 1, frozen: ['2026-03-09'], refills: 0 });
    expect(currentStreak(hist, '2026-03-10', once.state.frozen)).toBe(2);
    expect(spendFreezes(hist, once.state, '2026-03-10').spent).toBe(0); // idempotent
    const twice = spendFreezes(hist, once.state, '2026-03-11'); // missed the 10th too
    expect(twice.state).toMatchObject({ bank: 0, frozen: ['2026-03-09', '2026-03-10'] });
    expect(spendFreezes(hist, twice.state, '2026-03-12')).toEqual({ state: twice.state, spent: 0 }); // empty bank: streak ends
    expect(currentStreak(hist, '2026-03-12', twice.state.frozen)).toBe(0);
  });

  it('are not wasted on a gap longer than the bank', () => {
    const hist = h('2026-03-05');
    expect(spendFreezes(hist, base, '2026-03-10')).toEqual({ state: base, spent: 0 });
  });

  it('do nothing when yesterday was read', () => {
    expect(spendFreezes(h('2026-03-09'), base, '2026-03-10').spent).toBe(0);
  });

  it('refill one every 30 reading days, capped at two, and never sold', () => {
    expect(MAX_FREEZES).toBe(2);
    const empty = { bank: 0, frozen: [], refills: 0 };
    expect(refillFreezes(empty, 29)).toBe(empty);
    expect(refillFreezes(empty, 30)).toEqual({ bank: 1, frozen: [], refills: 1 });
    expect(refillFreezes({ bank: 1, frozen: [], refills: 1 }, 59).bank).toBe(1);
    expect(refillFreezes({ bank: 1, frozen: [], refills: 1 }, 60)).toEqual({ bank: 2, frozen: [], refills: 2 });
    expect(refillFreezes({ bank: 2, frozen: [], refills: 2 }, 90)).toEqual({ bank: 2, frozen: [], refills: 3 });
  });
});
