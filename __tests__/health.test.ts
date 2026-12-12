import { LATE_ARM_MINUTES, evaluateHealth } from '@/lib/health';
import type { BlockingHealth } from '@/services/blocking/types';

const ok: BlockingHealth = {
  usage: true, overlay: true, exactAlarm: true, battery: true, notifications: true, watchdog: true, familyControls: true,
  xiaomi: false, backgroundPopups: null, armLateMinutes: null, sdk: 34,
};
const opts = { autostartAcknowledged: false, remindersEnabled: true };
const ids = (r: { issues: { id: string }[] }) => r.issues.map((i) => i.id);

describe('evaluateHealth', () => {
  it('is ok on mock and when nothing is known', () => {
    expect(evaluateHealth('mock', null, opts).level).toBe('ok');
    expect(evaluateHealth('android', null, opts).level).toBe('ok');
  });
  it('is ok when everything is granted (non-Xiaomi)', () => {
    expect(evaluateHealth('android', ok, opts)).toEqual({ level: 'ok', issues: [] });
  });
  it('is broken without usage access or the overlay, listed first', () => {
    const r = evaluateHealth('android', { ...ok, usage: false, overlay: false, battery: false }, opts);
    expect(r.level).toBe('broken');
    expect(ids(r)).toEqual(['usage', 'overlay', 'battery']);
    expect(r.issues.filter((i) => i.critical).map((i) => i.id)).toEqual(['usage', 'overlay']);
    expect(evaluateHealth('android', { ...ok, overlay: false }, opts).level).toBe('broken');
  });

  describe('exact alarm: only after a measured late arm', () => {
    it('is not even listed while the lock arms on time', () => {
      expect(evaluateHealth('android', { ...ok, exactAlarm: false }, opts)).toEqual({ level: 'ok', issues: [] });
      expect(evaluateHealth('android', { ...ok, exactAlarm: false, armLateMinutes: 3 }, opts).level).toBe('ok');
      expect(evaluateHealth('android', { ...ok, exactAlarm: false, armLateMinutes: LATE_ARM_MINUTES }, opts).level).toBe('ok');
    });
    it('warns when the lock armed more than 10 min late and the permission is off', () => {
      const r = evaluateHealth('android', { ...ok, exactAlarm: false, armLateMinutes: 25 }, opts);
      expect(r).toEqual({ level: 'warn', issues: [{ id: 'exactAlarm', critical: false, failure: true }] });
    });
    it('a late arm with exact alarms granted points at the battery instead', () => {
      const r = evaluateHealth('android', { ...ok, armLateMinutes: 25, battery: false }, opts);
      expect(r.level).toBe('warn');
      expect(r.issues).toEqual([{ id: 'battery', critical: false, failure: true }]);
    });
  });

  describe('OEM helpers never reach Today on their own', () => {
    it('a missing battery exemption is listed for Reliability but stays ok', () => {
      const r = evaluateHealth('android', { ...ok, battery: false }, opts);
      expect(r.level).toBe('ok');
      expect(r.issues).toEqual([{ id: 'battery', critical: false, failure: false }]);
    });
    it('Xiaomi autostart is listed until acknowledged, without raising the level', () => {
      const x = { ...ok, xiaomi: true };
      const r = evaluateHealth('android', x, opts);
      expect(ids(r)).toEqual(['autostart']);
      expect(r.level).toBe('ok');
      expect(evaluateHealth('android', { ...x, backgroundPopups: true }, { ...opts, autostartAcknowledged: true })).toEqual({ level: 'ok', issues: [] });
    });
    it('Xiaomi pop-ups reported off are a real failure', () => {
      const r = evaluateHealth('android', { ...ok, xiaomi: true, backgroundPopups: false }, { ...opts, autostartAcknowledged: true });
      expect(r).toEqual({ level: 'warn', issues: [{ id: 'popups', critical: false, failure: true }] });
      // unreadable on this ROM, or not a Xiaomi: nothing to say
      expect(evaluateHealth('android', { ...ok, xiaomi: true, backgroundPopups: null }, { ...opts, autostartAcknowledged: true }).level).toBe('ok');
      expect(evaluateHealth('android', { ...ok, backgroundPopups: false }, opts).issues).toHaveLength(0);
    });
    it('a killed watchdog turns battery and autostart into failures', () => {
      const r = evaluateHealth('android', { ...ok, xiaomi: true, watchdog: false, battery: false }, opts);
      expect(r.level).toBe('warn');
      expect(r.issues).toEqual([
        { id: 'battery', critical: false, failure: true },
        { id: 'autostart', critical: false, failure: true },
      ]);
      // everything granted and still killed: still worth a look
      expect(evaluateHealth('android', { ...ok, watchdog: false }, opts).level).toBe('warn');
    });
  });

  it('lists notifications only when reminders are on, never as a lock failure', () => {
    const h = { ...ok, notifications: false };
    const r = evaluateHealth('android', h, opts);
    expect(ids(r)).toEqual(['notifications']);
    expect(r.level).toBe('ok');
    expect(evaluateHealth('android', h, { ...opts, remindersEnabled: false }).issues).toHaveLength(0);
  });
  it('iOS depends only on Family Controls', () => {
    expect(evaluateHealth('ios', { ...ok, familyControls: false }, opts).level).toBe('broken');
    expect(evaluateHealth('ios', { ...ok, usage: false, battery: false, watchdog: false, armLateMinutes: 90 }, opts).level).toBe('ok');
  });
});
