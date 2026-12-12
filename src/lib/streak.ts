import { addDays, diffDays, type DayKey } from './dates';

export type HistoryEntry = { seconds: number; completedAt: number };
export type History = Record<DayKey, HistoryEntry>;

export const MILESTONES = [3, 7, 14, 21, 30, 50, 100, 200, 365] as const;

/**
 * Current streak = run of consecutive completed days ending today, or ending yesterday when
 * today is still open (the streak is alive until the day is over). Frozen days (a streak pause spent on a missed
 * day) bridge the run without counting as reading days.
 */
export function currentStreak(history: History, today: DayKey, frozen: readonly DayKey[] = []): number {
  const pause = new Set(frozen);
  let cursor = history[today] ? today : addDays(today, -1);
  let n = 0;
  while (history[cursor] || pause.has(cursor)) {
    if (history[cursor]) n += 1;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function longestStreak(history: History, frozen: readonly DayKey[] = []): number {
  const days = [...new Set([...Object.keys(history), ...frozen])].sort();
  let best = 0;
  let run = 0;
  let prev: DayKey | null = null;
  for (const d of days) {
    if (!(prev && diffDays(prev, d) === 1)) run = 0;
    if (history[d]) run += 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

// ---------------------------------------------------------------- streak freezes ("pausas da sequência")

/**
 * Two banked pauses (Duolingo found two beat three: three trained longer breaks). A missed calendar day spends one
 * automatically and keeps the streak; one pause comes back every 30 completed reading days, never above the cap.
 * Pauses are never sold.
 */
export const MAX_FREEZES = 2;
export const FREEZE_REFILL_EVERY = 30;

export type FreezeState = {
  /** pauses left, 0..MAX_FREEZES */
  bank: number;
  /** missed days a pause was spent on */
  frozen: DayKey[];
  /** refills already granted (floor of reading days / 30 when last checked) */
  refills: number;
};

export const INITIAL_FREEZES: FreezeState = { bank: MAX_FREEZES, frozen: [], refills: 0 };

/**
 * Spends pauses on the missed days between the last reading day before `today` and yesterday. All or nothing: if the
 * gap is longer than the bank, the streak has ended and no pause is wasted on it. Nothing happens before the first
 * completed day, so the bank effectively starts after it. Idempotent.
 */
export function spendFreezes(history: History, state: FreezeState, today: DayKey): { state: FreezeState; spent: number } {
  const before = Object.keys(history).filter((d) => d < today).sort();
  const last = before[before.length - 1];
  if (!last) return { state, spent: 0 };
  const covered = new Set(state.frozen);
  const missed: DayKey[] = [];
  for (let d = addDays(last, 1); d < today; d = addDays(d, 1)) if (!covered.has(d)) missed.push(d);
  if (missed.length === 0 || missed.length > state.bank) return { state, spent: 0 };
  return { state: { ...state, bank: state.bank - missed.length, frozen: [...state.frozen, ...missed].sort() }, spent: missed.length };
}

/** One pause back for every 30 completed reading days, capped at MAX_FREEZES. */
export function refillFreezes(state: FreezeState, readingDays: number): FreezeState {
  const earned = Math.floor(readingDays / FREEZE_REFILL_EVERY);
  if (earned <= state.refills) return state;
  return { ...state, bank: Math.min(MAX_FREEZES, state.bank + earned - state.refills), refills: earned };
}

export function totalDays(history: History): number {
  return Object.keys(history).length;
}

export function totalMinutes(history: History): number {
  return Math.round(Object.values(history).reduce((s, e) => s + e.seconds, 0) / 60);
}

/** Milestone reached exactly by `streak` (used right after completing a day), else null. */
export function milestoneFor(streak: number): number | null {
  return (MILESTONES as readonly number[]).includes(streak) ? streak : null;
}

export function nextMilestone(streak: number): number {
  return MILESTONES.find((m) => m > streak) ?? streak + 100;
}

/** Month grid helper: which days of the given month (1-based) are completed. */
export function completedDaysInMonth(history: History, year: number, month1: number): number[] {
  const prefix = `${year}-${String(month1).padStart(2, '0')}-`;
  return Object.keys(history)
    .filter((k) => k.startsWith(prefix))
    .map((k) => Number(k.slice(8)))
    .sort((a, b) => a - b);
}

export function recordCompletion(history: History, day: DayKey, seconds: number, now: number): History {
  const prev = history[day];
  return { ...history, [day]: { seconds: Math.max(seconds, prev?.seconds ?? 0), completedAt: prev?.completedAt ?? now } };
}
