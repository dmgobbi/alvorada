import { finishDay, type DayCompletion } from '@/lib/progress';
import type { DayKey } from '@/lib/dates';
import type { FreezeState, History } from '@/lib/streak';

/**
 * The one place that finishes a reading day: compute the result, persist it, then lift the lock natively.
 * Order matters: the store commit comes first so a failing native call can never lose the streak, and the native
 * unlock is fire-and-forget so killing the app right after reading still leaves apps open.
 */
export function completeReading(input: {
  seconds: number;
  now: Date;
  history: History;
  freezes: FreezeState;
  commit: (result: DayCompletion) => void;
  lock: { markCompleted: (day: DayKey) => Promise<void> };
}): DayCompletion {
  const result = finishDay(input.history, input.seconds, input.now, input.freezes);
  input.commit(result);
  Promise.resolve(input.lock.markCompleted(result.completedDay)).catch(() => {});
  return result;
}
