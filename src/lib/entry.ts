/**
 * Where a cold start lands. The paywall is shown once, right after onboarding. It has no close button, but it is
 * marked seen the moment it appears (round 7, owner decision): closing the app and opening it again lands on Today
 * without paying. Until it has appeared once, nothing (a notification tap, the tab bar) may route around it.
 */
export type EntryState = { onboarded: boolean; paywallSeen: boolean };
export type EntryRoute = '/onboarding' | '/paywall' | '/(tabs)';

export function entryRoute(s: EntryState): EntryRoute {
  if (!s.onboarded) return '/onboarding';
  if (!s.paywallSeen) return '/paywall';
  return '/(tabs)';
}

/** True when the app may show its normal screens (Today, reading from a reminder tap). */
export const canUseApp = (s: EntryState): boolean => entryRoute(s) === '/(tabs)';
