import type { BlockingHealth } from '@/services/blocking/types';

export type HealthIssueId = 'familyControls' | 'usage' | 'overlay' | 'exactAlarm' | 'popups' | 'battery' | 'autostart' | 'notifications';
export type HealthIssue = {
  id: HealthIssueId;
  /** the lock cannot work at all without it */
  critical: boolean;
  /** a measured failure (denied pop-ups, the watchdog killed, the lock armed late), not just a missing nice-to-have */
  failure: boolean;
};
export type HealthReport = {
  /**
   * broken = the lock cannot work (Today: "the lock is off"); warn = a real failure was measured (Today: one quiet
   * row to Reliability); ok = nothing to surface. Unchecked nice-to-haves never raise the level.
   */
  level: 'ok' | 'warn' | 'broken';
  /** every open item, for the Reliability checklist */
  issues: HealthIssue[];
};

/** The lock counts as late when it armed this many minutes after it should have, while the phone was in use. */
export const LATE_ARM_MINUTES = 10;

/**
 * Turns the raw platform snapshot into an ordered to-do list.
 * Android: without Usage Access the lock cannot see the app in front, without "Display over other apps" it cannot
 * show the read-first screen (both critical, asked in onboarding). Everything else lives in Ajustes → Confiabilidade
 * and only reaches Today when something actually failed:
 * - exact alarm: listed only when the lock armed more than LATE_ARM_MINUTES late on a recent day and the permission is off
 *   (the inexact alarm is enough when it is on time, which is the normal case);
 * - Xiaomi pop-ups: listed when the ROM reports them off (that blocks the read-first screen: a failure);
 * - battery and autostart: always listed until done, a failure only when the watchdog died or the lock was late;
 * - notifications: only when reminders are on.
 */
export function evaluateHealth(
  kind: 'ios' | 'android' | 'mock',
  h: BlockingHealth | null,
  opts: { autostartAcknowledged: boolean; remindersEnabled: boolean },
): HealthReport {
  if (!h || kind === 'mock') return { level: 'ok', issues: [] };
  const issues: HealthIssue[] = [];
  if (kind === 'ios') {
    if (!h.familyControls) issues.push({ id: 'familyControls', critical: true, failure: true });
  } else {
    const late = h.armLateMinutes !== null && h.armLateMinutes > LATE_ARM_MINUTES;
    const killed = !h.watchdog;
    if (!h.usage) issues.push({ id: 'usage', critical: true, failure: true });
    if (!h.overlay) issues.push({ id: 'overlay', critical: true, failure: true });
    if (!h.exactAlarm && late) issues.push({ id: 'exactAlarm', critical: false, failure: true });
    if (h.xiaomi && h.backgroundPopups === false) issues.push({ id: 'popups', critical: false, failure: true });
    if (!h.battery) issues.push({ id: 'battery', critical: false, failure: killed || late });
    if (h.xiaomi && !opts.autostartAcknowledged) issues.push({ id: 'autostart', critical: false, failure: killed || late });
    if (opts.remindersEnabled && !h.notifications) issues.push({ id: 'notifications', critical: false, failure: false });
  }
  const measured = kind === 'android' && (!h.watchdog || (h.armLateMinutes !== null && h.armLateMinutes > LATE_ARM_MINUTES));
  const level = issues.some((i) => i.critical) ? 'broken' : issues.some((i) => i.failure) || measured ? 'warn' : 'ok';
  return { level, issues };
}
