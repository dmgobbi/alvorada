/**
 * The "Alvorada blocks distracting apps" screen shows the user's own feeds when they are installed (Android lists
 * launchable apps without any permission). The first `max` known distractions found, in this order; none on iOS/web.
 */
export const DISTRACTING_PACKAGES = [
  'com.instagram.android',
  'com.zhiliaoapp.musically',
  'com.ss.android.ugc.trill',
  'com.google.android.youtube',
  'com.facebook.katana',
  'com.twitter.android',
  'com.reddit.frontpage',
  'com.snapchat.android',
  'com.kwai.video',
  'com.netflix.mediaclient',
  'com.whatsapp',
];

export function showcaseApps<T extends { id: string }>(apps: readonly T[], max = 4): T[] {
  const byId = new Map(apps.map((a) => [a.id, a]));
  return DISTRACTING_PACKAGES.map((id) => byId.get(id)).filter((a): a is T => !!a).slice(0, max);
}
