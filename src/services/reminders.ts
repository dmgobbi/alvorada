import { READ_URL } from '@/lib/links';
import { reminderDates } from '@/lib/reminders';
import type { DayKey } from '@/lib/dates';

/** The slice of the notification system the reminder service needs. expo-notifications satisfies it in notifications.ts. */
export type ReminderApi = {
  cancelAll(): Promise<void>;
  getPermission(): Promise<{ granted: boolean; canAskAgain: boolean }>;
  /** resolves true when the user granted */
  requestPermission(): Promise<boolean>;
  ensureChannel(): Promise<void>;
  schedule(r: { title: string; body: string; url: string; date: Date }): Promise<void>;
};

export type ReminderState = {
  enabled: boolean;
  startMinutes: number;
  completedDay: DayKey | null;
  /** optional evening streak-saver; only sent when the morning reminders are on too */
  evening?: { enabled: boolean; minutes: number };
  now?: Date;
};

/**
 * Morning reminders, and an optional evening streak-saver. sync() replaces every scheduled reminder with the next 14
 * dated ones at the lock start time (and at the evening time, when on), skipping a day already read. Dated (not
 * repeating) so a completed day stays quiet; call it again on app open and after completion so the window keeps
 * rolling forward. Never used for promotions.
 */
export function createReminders(api: ReminderApi, opts: { android: boolean; translate: (key: string) => string }) {
  async function permitted(): Promise<boolean> {
    const cur = await api.getPermission();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    return api.requestPermission();
  }

  return {
    permitted,
    async sync({ enabled, startMinutes, completedDay, evening, now = new Date() }: ReminderState): Promise<void> {
      await api.cancelAll().catch(() => {});
      if (!enabled || !(await permitted())) return;
      if (opts.android) await api.ensureChannel();
      for (const date of reminderDates(now, startMinutes, completedDay)) {
        await api.schedule({ title: opts.translate('notif.title'), body: opts.translate('notif.body'), url: READ_URL, date });
      }
      if (!evening?.enabled) return;
      for (const date of reminderDates(now, evening.minutes, completedDay)) {
        await api.schedule({ title: opts.translate('notif.eveningTitle'), body: opts.translate('notif.eveningBody'), url: READ_URL, date });
      }
    },
  };
}
