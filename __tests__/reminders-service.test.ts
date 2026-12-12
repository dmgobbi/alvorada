import { createReminders, type ReminderApi } from '@/services/reminders';

function fakeApi(perm: { granted: boolean; canAskAgain: boolean; grantOnAsk?: boolean }) {
  const log: string[] = [];
  const scheduled: { title: string; body: string; url: string; date: Date }[] = [];
  const api: ReminderApi = {
    cancelAll: async () => { log.push('cancel'); },
    getPermission: async () => ({ granted: perm.granted, canAskAgain: perm.canAskAgain }),
    requestPermission: async () => { log.push('ask'); return !!perm.grantOnAsk; },
    ensureChannel: async () => { log.push('channel'); },
    schedule: async (r) => { scheduled.push(r); },
  };
  return { api, log, scheduled };
}
const t = (k: string) => `[${k}]`;
const now = new Date(2026, 2, 10, 5, 0);

describe('reminders service', () => {
  it('cancels and schedules nothing when reminders are off', async () => {
    const f = fakeApi({ granted: true, canAskAgain: true });
    await createReminders(f.api, { android: true, translate: t }).sync({ enabled: false, startMinutes: 390, completedDay: null, now });
    expect(f.log).toEqual(['cancel']);
    expect(f.scheduled).toEqual([]);
  });

  it('replaces all reminders with 14 dated, translated ones that open the reader', async () => {
    const f = fakeApi({ granted: true, canAskAgain: true });
    await createReminders(f.api, { android: true, translate: t }).sync({ enabled: true, startMinutes: 390, completedDay: null, now });
    expect(f.log).toEqual(['cancel', 'channel']);
    expect(f.scheduled).toHaveLength(14);
    expect(f.scheduled[0]).toEqual({ title: '[notif.title]', body: '[notif.body]', url: 'bibleapp://read', date: new Date(2026, 2, 10, 6, 30) });
  });

  it('skips the day already read', async () => {
    const f = fakeApi({ granted: true, canAskAgain: true });
    await createReminders(f.api, { android: false, translate: t }).sync({ enabled: true, startMinutes: 390, completedDay: '2026-03-10', now });
    expect(f.scheduled[0].date).toEqual(new Date(2026, 2, 11, 6, 30));
    expect(f.log).not.toContain('channel'); // iOS has no channels
  });

  it('asks for permission once when allowed to, and respects a refusal', async () => {
    const granted = fakeApi({ granted: false, canAskAgain: true, grantOnAsk: true });
    await createReminders(granted.api, { android: true, translate: t }).sync({ enabled: true, startMinutes: 390, completedDay: null, now });
    expect(granted.log.slice(0, 2)).toEqual(['cancel', 'ask']);
    expect(granted.scheduled).toHaveLength(14);

    const refused = fakeApi({ granted: false, canAskAgain: false });
    await createReminders(refused.api, { android: true, translate: t }).sync({ enabled: true, startMinutes: 390, completedDay: null, now });
    expect(refused.log).toEqual(['cancel']);
    expect(refused.scheduled).toEqual([]);
  });

  it('keeps going when cancelling fails', async () => {
    const f = fakeApi({ granted: true, canAskAgain: true });
    f.api.cancelAll = () => Promise.reject(new Error('boom'));
    await createReminders(f.api, { android: false, translate: t }).sync({ enabled: true, startMinutes: 390, completedDay: null, now });
    expect(f.scheduled).toHaveLength(14);
  });
});

describe('evening streak-saver', () => {
  it('adds dated evening reminders that skip a day already read', async () => {
    const f = fakeApi({ granted: true, canAskAgain: true });
    const evening = { enabled: true, minutes: 21 * 60 };
    await createReminders(f.api, { android: false, translate: t }).sync({ enabled: true, startMinutes: 390, completedDay: '2026-03-10', evening, now });
    const eve = f.scheduled.filter((r) => r.title === '[notif.eveningTitle]');
    expect(eve).toHaveLength(14);
    expect(eve[0]).toEqual({ title: '[notif.eveningTitle]', body: '[notif.eveningBody]', url: 'bibleapp://read', date: new Date(2026, 2, 11, 21, 0) });
  });
  it('is off by default and never sent without the morning reminders', async () => {
    const off = fakeApi({ granted: true, canAskAgain: true });
    await createReminders(off.api, { android: false, translate: t }).sync({ enabled: true, startMinutes: 390, completedDay: null, now });
    expect(off.scheduled.some((r) => r.title === '[notif.eveningTitle]')).toBe(false);
    const noMorning = fakeApi({ granted: true, canAskAgain: true });
    await createReminders(noMorning.api, { android: false, translate: t }).sync({ enabled: false, startMinutes: 390, completedDay: null, evening: { enabled: true, minutes: 1260 }, now });
    expect(noMorning.scheduled).toEqual([]);
  });
});
