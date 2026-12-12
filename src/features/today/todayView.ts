import { dayKey, type DayKey } from '@/lib/dates';
import { lockPhase, minutesUntilLock, secondsRemaining, type LockPhase } from '@/lib/schedule';
import { currentStreak, totalDays, type History } from '@/lib/streak';

export type TodayInput = {
  history: History;
  completedDay: DayKey | null;
  startMinutes: number;
  durationMinutes: number;
  secondsToday: number;
  blockingEnabled: boolean;
  selectionCount: number;
  now: Date;
  /** missed days covered by a streak pause */
  frozen?: DayKey[];
  freezeNotice?: { day: DayKey; left: number } | null;
  /** lib/health level of the lock's dependencies; unknown counts as ok */
  health?: 'ok' | 'warn' | 'broken';
};

export type TodayView = {
  /** nothing read yet, ever */
  firstRun: boolean;
  streak: number;
  phase: LockPhase;
  doneToday: boolean;
  remainingSeconds: number;
  minutesLeft: number;
  untilLockMinutes: number;
  cta: 'start' | 'continue' | 'readAgain';
  greeting: 'morning' | 'day' | 'evening';
  /** blocking is on but there is nothing to block yet */
  needsSetup: boolean;
  /** pauses left, when one was spent today (shown once, quietly); null otherwise */
  pauseNotice: number | null;
  /**
   * The one quiet lock row: 'off' = the user wants the lock but it cannot run (no apps
   * chosen, or a required permission was skipped or revoked): "O bloqueio está desligado. Ativar". 'fragile' = it runs
   * but a real failure was measured: one row to Reliability. 'none' = the normal lock-state row.
   */
  lockRow: 'none' | 'off' | 'fragile';
};

/** Everything the Today screen decides, as data. The screen only maps this to words and colours. */
export function todayView(i: TodayInput): TodayView {
  const today = dayKey(i.now);
  const lock = { enabled: i.blockingEnabled && i.selectionCount > 0, startMinutes: i.startMinutes, completedDay: i.completedDay };
  const doneToday = !!i.history[today];
  const remainingSeconds = secondsRemaining(i.durationMinutes, i.secondsToday);
  const hour = i.now.getHours();
  return {
    firstRun: totalDays(i.history) === 0,
    streak: currentStreak(i.history, today, i.frozen),
    phase: lockPhase(lock, i.now),
    doneToday,
    remainingSeconds,
    minutesLeft: Math.ceil(remainingSeconds / 60),
    untilLockMinutes: minutesUntilLock({ ...lock, enabled: true }, i.now),
    cta: doneToday ? 'readAgain' : remainingSeconds < i.durationMinutes * 60 ? 'continue' : 'start',
    greeting: hour < 12 ? 'morning' : hour < 18 ? 'day' : 'evening',
    needsSetup: i.selectionCount === 0,
    pauseNotice: i.freezeNotice?.day === today ? i.freezeNotice.left : null,
    lockRow: !i.blockingEnabled ? 'none' : i.selectionCount === 0 || i.health === 'broken' ? 'off' : i.health === 'warn' ? 'fragile' : 'none',
  };
}
