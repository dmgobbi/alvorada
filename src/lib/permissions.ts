/**
 * Android 13+ "Restricted settings": for an app installed outside an app store (a sideloaded APK), the system greys
 * out Usage access ("Controlled by Restricted Setting") until the user opens App info → ⋮ → Allow restricted
 * settings. Play installs, including closed tests, never see it. https://support.google.com/android/answer/12623953
 */

/** Google Play's installer package. Anything else (adb, a browser, a file manager, unknown) counts as sideloaded. */
export const PLAY_INSTALLER = 'com.android.vending';
/** Restricted settings arrived in Android 13 (API 33). */
export const RESTRICTED_SETTINGS_SDK = 33;

export function isSideloaded(installer: string | null | undefined): boolean {
  return installer !== PLAY_INSTALLER;
}

/**
 * Show the short guide in the usage step (and in Reliability) only when all of these hold: the user has just come back
 * from the usage-access page, usage access is still off, the phone runs Android 13+, and the app did not come from
 * Google Play. A first visit, a granted toggle, an older Android or a Play install never shows it.
 */
export function needsRestrictedGuide(i: { sdk: number; installer: string | null | undefined; usageGranted: boolean; returnedFromSettings: boolean }): boolean {
  return i.returnedFromSettings && !i.usageGranted && i.sdk >= RESTRICTED_SETTINGS_SDK && isSideloaded(i.installer);
}
