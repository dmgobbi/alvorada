import { minutesOfDay, type DayKey, dayKey } from './dates';

export type LockConfig = {
  enabled: boolean;
  /** minutes after local midnight when apps become blocked each day */
  startMinutes: number;
  /** day key on which today's reading was completed (apps stay open for that whole day) */
  completedDay: DayKey | null;
};

/** Is the lock supposed to be applied at `now`? Window = [start, midnight). */
export function isLockActive(cfg: LockConfig, now: Date): boolean {
  if (!cfg.enabled) return false;
  if (cfg.completedDay === dayKey(now)) return false;
  return minutesOfDay(now) >= cfg.startMinutes;
}

export type LockPhase = 'disabled' | 'waiting' | 'locked' | 'unlocked';

/** waiting = before today's start time; locked = in window & unread; unlocked = read today. */
export function lockPhase(cfg: LockConfig, now: Date): LockPhase {
  if (!cfg.enabled) return 'disabled';
  if (cfg.completedDay === dayKey(now)) return 'unlocked';
  return minutesOfDay(now) >= cfg.startMinutes ? 'locked' : 'waiting';
}

/** Minutes until the next lock start (0 when already locked). Rolls over to tomorrow when read. */
export function minutesUntilLock(cfg: LockConfig, now: Date): number {
  const m = minutesOfDay(now);
  const readToday = cfg.completedDay === dayKey(now);
  if (!readToday && m >= cfg.startMinutes) return 0;
  if (m < cfg.startMinutes) return cfg.startMinutes - m;
  return 24 * 60 - m + cfg.startMinutes;
}

export function clampMinutes(m: number): number {
  return ((Math.round(m) % 1440) + 1440) % 1440;
}

export function clampDuration(n: number): number {
  return Math.min(60, Math.max(1, Math.round(n)));
}

/** Seconds of reading still needed for the day. */
export function secondsRemaining(targetMinutes: number, readSeconds: number): number {
  return Math.max(0, targetMinutes * 60 - Math.floor(readSeconds));
}
