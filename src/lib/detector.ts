/**
 * Android foreground detection, pure (mirrored in modules/bible-blocker/android/.../Detector.kt; keep them together,
 * `__tests__/detector.test.ts` checks the constants on both sides).
 *
 * The native watchdog polls UsageStats for the app in front while the screen is on and the lock is active, and asks
 * `shouldShowBlock` whether to raise the read-first screen. The rules:
 *  - only a package the user chose, only while the lock is active (lib/schedule: [start, midnight), unread);
 *  - never Alvorada itself, the launcher, system UI, Settings, the permission controller or the phone/dialer
 *    (blocking those could trap someone out of their own settings or an emergency call);
 *  - debounce: the same package does not relaunch the block screen within DEBOUNCE_MS, so a blocked app that emits
 *    several "resumed" events while it is being covered never causes a launch loop.
 */
export const POLL_MS = 700;
export const DEBOUNCE_MS = 1500;
/** If the block activity has not appeared this long after a launch, the overlay fallback is drawn instead. */
export const OVERLAY_FALLBACK_MS = 1200;

export const NEVER_BLOCK: readonly string[] = [
  'com.android.systemui',
  'com.android.settings',
  'com.miui.securitycenter',
  'com.android.permissioncontroller',
  'com.google.android.permissioncontroller',
  'com.android.phone',
  'com.android.server.telecom',
  'com.android.dialer',
  'com.google.android.dialer',
  'com.android.emergency',
];

export type DetectInput = {
  /** package currently in front (last ACTIVITY_RESUMED), or null when unknown */
  foreground: string | null;
  ownPackage: string;
  /** packages that answer the HOME intent (launchers) */
  homePackages: readonly string[];
  blocked: readonly string[];
  lockActive: boolean;
  /** the last time the block screen was raised, and for which package */
  last: { pkg: string; at: number } | null;
  now: number;
};

/** True when a package may never be blocked, whatever the user picked. */
export function isExempt(pkg: string, ownPackage: string, homePackages: readonly string[]): boolean {
  return pkg === ownPackage || NEVER_BLOCK.includes(pkg) || homePackages.includes(pkg);
}

export function shouldShowBlock(i: DetectInput): boolean {
  const pkg = i.foreground;
  if (!pkg || !i.lockActive) return false;
  if (isExempt(pkg, i.ownPackage, i.homePackages)) return false;
  if (!i.blocked.includes(pkg)) return false;
  if (i.last && i.last.pkg === pkg && i.now - i.last.at >= 0 && i.now - i.last.at < DEBOUNCE_MS) return false;
  return true;
}

/** The poll only runs while it can matter: screen on and the lock active right now. */
export function shouldPoll(screenOn: boolean, lockActive: boolean): boolean {
  return screenOn && lockActive;
}

/**
 * When the exact alarm should next wake the lock, as local minutes from `nowMinutes` (always > 0): the next lock start,
 * or the next midnight if that comes first (the day rolls over, the widget's word changes, a read day ends).
 */
export function minutesToNextWake(nowMinutes: number, startMinutes: number): number {
  const toStart = nowMinutes < startMinutes ? startMinutes - nowMinutes : 24 * 60 - nowMinutes + startMinutes;
  const toMidnight = 24 * 60 - nowMinutes;
  return Math.max(1, Math.min(toStart, toMidnight));
}
