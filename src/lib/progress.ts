import { dayKey, type DayKey } from './dates';
import { indexOfChapter, planLength, type ChapterRef, type PlanId } from './readingPlan';
import { currentStreak, milestoneFor, recordCompletion, refillFreezes, spendFreezes, totalDays, INITIAL_FREEZES, type FreezeState, type History } from './streak';

/** Seconds read so far on one calendar day. Survives leaving the reading screen. */
export type DayProgress = { day: DayKey; seconds: number };

export function secondsOnDay(p: DayProgress, now: Date): number {
  return p.day === dayKey(now) ? p.seconds : 0;
}

/** Adds reading time to today, starting a fresh day when the stored one is stale. */
export function addSeconds(p: DayProgress, seconds: number, now: Date): DayProgress {
  return { day: dayKey(now), seconds: secondsOnDay(p, now) + seconds };
}

export type DayCompletion = {
  history: History;
  completedDay: DayKey;
  /** streak including today */
  streak: number;
  /** set when this completion lands exactly on a celebrated milestone */
  milestone: number | null;
  /** pauses after any missed days were covered and this day counted toward a refill */
  freezes: FreezeState;
};

/** Everything that changes when today's reading is finished. Pure: persisting and unlocking are the caller's job. */
export function finishDay(history: History, seconds: number, now: Date, freezes: FreezeState = INITIAL_FREEZES): DayCompletion {
  const completedDay = dayKey(now);
  // Cover missed days first (the app may not have been opened since), then count today toward a refill.
  const covered = spendFreezes(history, freezes, completedDay).state;
  const next = recordCompletion(history, completedDay, seconds, now.getTime());
  const streak = currentStreak(next, completedDay, covered.frozen);
  return { history: next, completedDay, streak, milestone: milestoneFor(streak), freezes: refillFreezes(covered, totalDays(next)) };
}

/** Cursor after reading `ref`: the following chapter (wrapping), or unchanged when `ref` is not on this plan. */
export function advanceCursor(plan: PlanId, cursor: number, ref: ChapterRef): number {
  const i = indexOfChapter(plan, ref);
  return i < 0 ? cursor : (i + 1) % planLength(plan);
}

/**
 * The one condition under which a reading screen may finish the day: the foreground timer (which only counts while the
 * app is active, unpaused and never credits gaps over 2 s) reached the goal, today was not already done when the screen
 * opened, and it has not fired yet. How the screen was opened (tab, reminder, widget, deep link) plays no part.
 */
export function shouldCompleteDay(i: { seconds: number; targetSeconds: number; alreadyDone: boolean; done: boolean }): boolean {
  return i.targetSeconds > 0 && i.seconds >= i.targetSeconds && !i.alreadyDone && !i.done;
}
