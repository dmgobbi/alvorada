import { INITIAL_FREEZES } from '@/lib/streak';
import { addSeconds, advanceCursor, finishDay, secondsOnDay } from '@/lib/progress';
import { completeReading } from '@/features/reading/completeReading';
import type { History } from '@/lib/streak';

const at = (d: number, h = 7) => new Date(2026, 2, d, h, 0, 0);
const hist = (...days: string[]): History => Object.fromEntries(days.map((k) => [k, { seconds: 300, completedAt: 1 }]));

describe('addSeconds / secondsOnDay', () => {
  it('accumulates within a day', () => {
    const t1 = addSeconds({ day: '2026-03-10', seconds: 0 }, 5, at(10));
    expect(addSeconds(t1, 7, at(10)).seconds).toBe(12);
  });
  it('rolls over to a fresh day instead of carrying yesterday forward', () => {
    expect(addSeconds({ day: '2026-03-09', seconds: 200 }, 5, at(10))).toEqual({ day: '2026-03-10', seconds: 5 });
  });
  it('reads zero for a stale stored day', () => {
    expect(secondsOnDay({ day: '2026-03-09', seconds: 200 }, at(10))).toBe(0);
    expect(secondsOnDay({ day: '2026-03-10', seconds: 200 }, at(10))).toBe(200);
  });
});

describe('finishDay', () => {
  it('records the day and reports the new streak', () => {
    const r = finishDay(hist('2026-03-08', '2026-03-09'), 300, at(10));
    expect(r.completedDay).toBe('2026-03-10');
    expect(r.streak).toBe(3);
    expect(r.milestone).toBe(3);
    expect(r.history['2026-03-10']).toEqual({ seconds: 300, completedAt: at(10).getTime() });
  });
  it('has no milestone off-milestone and starts a streak of one', () => {
    expect(finishDay({}, 60, at(10))).toMatchObject({ streak: 1, milestone: null });
    expect(finishDay(hist('2026-03-07'), 60, at(10), { bank: 0, frozen: [], refills: 0 })).toMatchObject({ streak: 1, milestone: null });
  });
  it('is idempotent for the same day and keeps the larger reading time', () => {
    const first = finishDay({}, 300, at(10, 7));
    const again = finishDay(first.history, 420, at(10, 9));
    expect(again.history['2026-03-10']).toEqual({ seconds: 420, completedAt: at(10, 7).getTime() });
    expect(again.streak).toBe(1);
  });
});

describe('advanceCursor', () => {
  it('moves to the chapter after the one just read', () => {
    expect(advanceCursor('gospels', 0, { book: 'mat', chapter: 1 })).toBe(1);
  });
  it('wraps at the end of the plan', () => {
    expect(advanceCursor('wholeBible', 1188, { book: 'rev', chapter: 22 })).toBe(0);
  });
  it('ignores chapters that are not part of the plan', () => {
    expect(advanceCursor('gospels', 5, { book: 'gen', chapter: 1 })).toBe(5);
  });
});

describe('completeReading (store + lock together)', () => {
  it('records the day, lifts the lock natively and returns the celebration data', async () => {
    const calls: string[] = [];
    const result = completeReading({
      seconds: 300,
      now: at(10),
      history: hist('2026-03-08', '2026-03-09'),
      freezes: INITIAL_FREEZES,
      commit: (r) => calls.push(`commit:${r.completedDay}`),
      lock: { markCompleted: async (d) => { calls.push(`lock:${d}`); } },
    });
    expect(result).toMatchObject({ streak: 3, milestone: 3, completedDay: '2026-03-10' });
    expect(calls).toEqual(['commit:2026-03-10', 'lock:2026-03-10']);
  });
  it('never throws when the native unlock fails; the store commit already happened', () => {
    const calls: string[] = [];
    expect(() => completeReading({
      seconds: 60, now: at(10), history: {}, freezes: INITIAL_FREEZES,
      commit: () => calls.push('commit'),
      lock: { markCompleted: () => Promise.reject(new Error('native gone')) },
    })).not.toThrow();
    expect(calls).toEqual(['commit']);
  });
});

describe('finishDay with streak pauses', () => {
  it('covers missed days with banked pauses before counting today', () => {
    // read on the 7th, missed 8th and 9th, read on the 10th
    const r = finishDay(hist('2026-03-06', '2026-03-07'), 300, at(10), INITIAL_FREEZES);
    expect(r.freezes).toMatchObject({ bank: 0, frozen: ['2026-03-08', '2026-03-09'] });
    expect(r.streak).toBe(3);
  });
  it('lets the streak restart when the gap is longer than the bank', () => {
    const r = finishDay(hist('2026-03-05', '2026-03-06'), 300, at(10), INITIAL_FREEZES);
    expect(r.freezes.bank).toBe(2);
    expect(r.streak).toBe(1);
  });
});
