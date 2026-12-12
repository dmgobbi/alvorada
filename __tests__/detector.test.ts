import { DEBOUNCE_MS, NEVER_BLOCK, OVERLAY_FALLBACK_MS, POLL_MS, isExempt, minutesToNextWake, shouldPoll, shouldShowBlock, type DetectInput } from '@/lib/detector';
import { isLockActive } from '@/lib/schedule';

const base: DetectInput = {
  foreground: 'com.instagram.android',
  ownPackage: 'com.alvorada.app',
  homePackages: ['com.miui.home'],
  blocked: ['com.instagram.android', 'com.zhiliaoapp.musically'],
  lockActive: true,
  last: null,
  now: 100_000,
};

describe('which foreground app raises the read-first screen', () => {
  it('a chosen app during the lock', () => {
    expect(shouldShowBlock(base)).toBe(true);
  });
  it('nothing outside the lock window or after reading', () => {
    expect(shouldShowBlock({ ...base, lockActive: false })).toBe(false);
  });
  it('only apps the user chose', () => {
    expect(shouldShowBlock({ ...base, foreground: 'com.whatsapp' })).toBe(false);
    expect(shouldShowBlock({ ...base, foreground: null })).toBe(false);
  });
  it('never Alvorada, the launcher, system UI, settings or the phone, even if picked', () => {
    for (const pkg of [base.ownPackage, 'com.miui.home', 'com.android.systemui', 'com.android.settings', 'com.google.android.dialer']) {
      expect(shouldShowBlock({ ...base, foreground: pkg, blocked: [...base.blocked, pkg] })).toBe(false);
      expect(isExempt(pkg, base.ownPackage, base.homePackages)).toBe(true);
    }
    expect(NEVER_BLOCK).toContain('com.android.permissioncontroller');
  });
});

describe('debounce', () => {
  it('does not relaunch for the same app within the window', () => {
    const last = { pkg: 'com.instagram.android', at: base.now - 200 };
    expect(shouldShowBlock({ ...base, last })).toBe(false);
    expect(shouldShowBlock({ ...base, last: { ...last, at: base.now - DEBOUNCE_MS + 1 } })).toBe(false);
  });
  it('shows again once the window has passed (the user reopened the app)', () => {
    expect(shouldShowBlock({ ...base, last: { pkg: 'com.instagram.android', at: base.now - DEBOUNCE_MS } })).toBe(true);
  });
  it('another blocked app is not held back by the debounce', () => {
    expect(shouldShowBlock({ ...base, foreground: 'com.zhiliaoapp.musically', last: { pkg: 'com.instagram.android', at: base.now - 100 } })).toBe(true);
  });
  it('a clock that ran backwards does not freeze the debounce', () => {
    expect(shouldShowBlock({ ...base, last: { pkg: 'com.instagram.android', at: base.now + 60_000 } })).toBe(true);
  });
});

describe('polling and wake-ups', () => {
  it('polls only with the screen on and the lock active', () => {
    expect(shouldPoll(true, true)).toBe(true);
    expect(shouldPoll(false, true)).toBe(false);
    expect(shouldPoll(true, false)).toBe(false);
  });
  it('lock window decisions come from the shared rule', () => {
    const cfg = { enabled: true, startMinutes: 6 * 60 + 30, completedDay: null };
    expect(isLockActive(cfg, new Date(2026, 10, 13, 6, 29))).toBe(false);
    expect(isLockActive(cfg, new Date(2026, 10, 13, 6, 30))).toBe(true);
    expect(isLockActive({ ...cfg, completedDay: '2026-11-13' }, new Date(2026, 10, 13, 9, 0))).toBe(false);
  });
  it('wakes at the next lock start, or at midnight when that is sooner', () => {
    expect(minutesToNextWake(5 * 60, 6 * 60 + 30)).toBe(90); // before the start: the start
    expect(minutesToNextWake(22 * 60, 6 * 60 + 30)).toBe(120); // evening: midnight first
    expect(minutesToNextWake(0, 0)).toBe(24 * 60); // start at midnight, now midnight: the next one
    expect(minutesToNextWake(23 * 60 + 59, 6 * 60)).toBe(1);
  });
});

describe('Kotlin mirror (Detector.kt)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync } = require('fs') as typeof import('fs');
  const kt = readFileSync(`${__dirname}/../modules/bible-blocker/android/src/main/java/expo/modules/bibleblocker/Detector.kt`, 'utf8');
  it('uses the same timings', () => {
    expect(kt).toMatch(new RegExp(`POLL_MS = ${POLL_MS}L`));
    expect(kt).toMatch(new RegExp(`DEBOUNCE_MS = ${DEBOUNCE_MS}L`));
    expect(kt).toMatch(new RegExp(`OVERLAY_FALLBACK_MS = ${OVERLAY_FALLBACK_MS}L`));
  });
  it('never blocks the same packages', () => {
    const list = /NEVER_BLOCK = setOf\(([\s\S]*?)\)/.exec(kt)?.[1] ?? '';
    expect([...list.matchAll(/"([^"]+)"/g)].map((m) => m[1])).toEqual([...NEVER_BLOCK]);
  });
  it('the watchdog asks the detector and polls only when it should', () => {
    const dir = `${__dirname}/../modules/bible-blocker/android/src/main/java/expo/modules/bibleblocker`;
    expect(readFileSync(`${dir}/BlockLauncher.kt`, 'utf8')).toMatch(/Detector\.shouldShowBlock\(/);
    expect(readFileSync(`${dir}/Watchdog.kt`, 'utf8')).toMatch(/Detector\.shouldPoll\(/);
    expect(readFileSync(`${dir}/LockAlarm.kt`, 'utf8')).toMatch(/Detector\.minutesToNextWake\(/);
    expect(readFileSync(`${dir}/LockAlarm.kt`, 'utf8')).toMatch(/setExactAndAllowWhileIdle/);
  });
});
