// Build-time guard: EXPO_PUBLIC_* values are inlined into the app bundle, so only public RevenueCat SDK keys may go
// there (appl_ for iOS, goog_ for Android). A secret key (sk_) or a key for the wrong platform fails the build.
function assertPublicSdkKey(name, value) {
  const v = (value ?? '').trim();
  if (!v) return '';
  if (/^sk_/.test(v)) throw new Error(`${name} looks like a RevenueCat secret key (sk_). Only public SDK keys may be bundled.`);
  const prefix = name.includes('IOS') ? 'appl_' : 'goog_';
  if (!v.startsWith(prefix)) throw new Error(`${name} must be a public RevenueCat SDK key starting with ${prefix}`);
  return v;
}
module.exports = { assertPublicSdkKey };
