import { dayKey, type DayKey } from './dates';

/**
 * Upcoming reminder moments: one per day at the lock start time for the next `count` days,
 * skipping moments already in the past and the day the user already read (no nagging after you did it).
 */
export function reminderDates(now: Date, startMinutes: number, completedDay: DayKey | null, count = 14): Date[] {
  const out: Date[] = [];
  for (let i = 0; out.length < count && i < count + 2; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, Math.floor(startMinutes / 60), startMinutes % 60, 0, 0);
    if (d.getTime() <= now.getTime()) continue;
    if (dayKey(d) === completedDay) continue;
    out.push(d);
  }
  return out;
}
