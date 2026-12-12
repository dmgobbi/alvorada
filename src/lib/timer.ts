/**
 * Reading timer maths. Time only accrues while the app is active AND the screen is focused AND
 * the user has not paused. Gaps longer than MAX_GAP_MS (JS timers stalled) are discarded so
 * backgrounding can never be credited as reading.
 */
export type TimerState = { elapsedMs: number; lastTick: number | null };

export const MAX_GAP_MS = 2000;

export const initialTimer = (elapsedMs = 0): TimerState => ({ elapsedMs, lastTick: null });

export function tick(state: TimerState, now: number, counting: boolean): TimerState {
  if (!counting) return { elapsedMs: state.elapsedMs, lastTick: null };
  if (state.lastTick == null) return { elapsedMs: state.elapsedMs, lastTick: now };
  const gap = now - state.lastTick;
  const add = gap > 0 && gap <= MAX_GAP_MS ? gap : 0;
  return { elapsedMs: state.elapsedMs + add, lastTick: now };
}

export const isDone = (state: TimerState, targetSeconds: number) => state.elapsedMs >= targetSeconds * 1000;
