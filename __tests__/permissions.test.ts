import { PLAY_INSTALLER, isSideloaded, needsRestrictedGuide } from '@/lib/permissions';

const base = { sdk: 34, installer: 'com.google.android.packageinstaller', usageGranted: false, returnedFromSettings: true };

describe('isSideloaded', () => {
  it('is false only for Google Play', () => {
    expect(isSideloaded(PLAY_INSTALLER)).toBe(false);
    expect(isSideloaded('com.google.android.packageinstaller')).toBe(true);
    expect(isSideloaded('com.miui.packageinstaller')).toBe(true);
    expect(isSideloaded(null)).toBe(true);
    expect(isSideloaded(undefined)).toBe(true);
  });
});

describe('needsRestrictedGuide', () => {
  it('shows for a sideloaded APK on Android 13+ after a Settings trip that left usage access off', () => {
    expect(needsRestrictedGuide(base)).toBe(true);
    expect(needsRestrictedGuide({ ...base, sdk: 33 })).toBe(true);
    expect(needsRestrictedGuide({ ...base, installer: null })).toBe(true);
  });
  it('never on the first visit, once granted, below Android 13 or for a Play install', () => {
    expect(needsRestrictedGuide({ ...base, returnedFromSettings: false })).toBe(false);
    expect(needsRestrictedGuide({ ...base, usageGranted: true })).toBe(false);
    expect(needsRestrictedGuide({ ...base, sdk: 32 })).toBe(false);
    expect(needsRestrictedGuide({ ...base, installer: PLAY_INSTALLER })).toBe(false);
  });
});
