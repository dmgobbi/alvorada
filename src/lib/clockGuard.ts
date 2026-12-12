/**
 * Clock-rollback guard for the lock (mirrored in modules/bible-blocker/android/.../BlockClock.kt).
 *
 * The lock rule reads the local wall clock. When the user can set time and time zone by hand, turning the clock (or
 * the zone) back is an easy bypass: back to before the lock time, or back to yesterday, which was already read.
 * So when time is not network-set, the lock's notion of "now" may never run backwards: within one boot it is
 * projected from a monotonic clock (elapsed since boot), and across a reboot it cannot fall behind the last moment the
 * lock saw. Forward jumps are taken as they are (they only reach a day that still needs reading).
 * With automatic time and time zone on, the wall clock is trusted as is.
 *
 * All times are "local milliseconds": UTC millis + the zone offset, so a zone change counts as a clock change.
 */
export type ClockCheckpoint = { local: number; elapsed: number; boot: number };
export type ClockReading = { local: number; elapsed: number; boot: number; trusted: boolean };

/** Small backwards corrections (NTP drift, a minute's fiddling) are ignored. */
export const ROLLBACK_TOLERANCE_MS = 10 * 60 * 1000;

export function effectiveLocal(cp: ClockCheckpoint | null, now: ClockReading): number {
  if (now.trusted || !cp) return now.local;
  const floor = cp.boot === now.boot && now.elapsed >= cp.elapsed
    ? cp.local + (now.elapsed - cp.elapsed) // same boot: where the clock should be by now
    : cp.local; // after a reboot we cannot know how long it was off, only that time did not go backwards
  return now.local < floor - ROLLBACK_TOLERANCE_MS ? floor : now.local;
}

/** The checkpoint to store after an evaluation. */
export function nextCheckpoint(now: ClockReading, effective: number): ClockCheckpoint {
  return { local: effective, elapsed: now.elapsed, boot: now.boot };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Day key and minute of day of a local-milliseconds value (read as UTC fields). */
export function localParts(local: number): { day: string; minutes: number } {
  const d = new Date(local);
  return { day: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

/**
 * The day a native "reading completed" call clears. JS reports its own wall-clock day; native clears the lock's
 * effective day, so a guarded (projected) clock never leaves the lock stuck. Any other day is rejected (null):
 * completion can only ever be for today, never banked for the future.
 */
export function completionDay(reported: string, wallDay: string, effectiveDay: string): string | null {
  return reported === wallDay || reported === effectiveDay ? effectiveDay : null;
}
