import type { ExpoConfig, ConfigContext } from 'expo/config';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { assertPublicSdkKey } = require('./plugins/publicKeys');

const BUNDLE_ID = 'com.example.alvorada';
export const APP_GROUP = 'group.com.example.alvorada';

/**
 * Keep rules on top of the consumer rules each library ships (Expo modules core, RevenueCat, Reanimated, RN).
 * Verified on the release APK with dexdump.
 */
const PROGUARD_RULES = `
# Alvorada native module. Expo finds modules by class name (ExpoModulesPackageList) and the Module DSL reflects over
# them; the services, receivers and activity are also named in the manifest.
-keep class expo.modules.bibleblocker.** { *; }
# Expo modules registry and module definitions.
-keep class expo.modules.ExpoModulesPackageList { *; }
-keep class * extends expo.modules.kotlin.modules.Module { *; }
# RevenueCat: its consumer rules cover the SDK; keep the hybrid bridge models that are mapped by name across JS.
-keep class com.revenuecat.purchases.hybridcommon.** { *; }
-keep class com.revenuecat.purchases.react.** { *; }
# Hermes / JNI entry points (also in the RN template).
-keep class com.facebook.hermes.unicode.** { *; }
-keep class com.facebook.jni.** { *; }
`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Alvorada',
  slug: 'bible-app',
  scheme: 'bibleapp',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: false,
    buildNumber: '1',
    appleTeamId: process.env.APPLE_TEAM_ID,
    infoPlist: {
      NSFamilyControlsUsageDescription:
        'Alvorada uses Screen Time to hide the apps you choose until you finish your daily reading.',
      ITSAppUsesNonExemptEncryption: false,
    },
    // Family Controls must be approved by Apple for this bundle id (and each extension id).
    entitlements: {
      'com.apple.developer.family-controls': true,
      'com.apple.security.application-groups': [APP_GROUP],
    },
  },
  android: {
    package: BUNDLE_ID,
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#F6EEDF',
    },
    permissions: ['POST_NOTIFICATIONS', 'PACKAGE_USAGE_STATS', 'VIBRATE'],
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/favicon.png' },
  plugins: [
    'expo-router',
    'expo-font',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 200, resizeMode: 'contain', backgroundColor: '#F6EEDF', dark: { backgroundColor: '#16110D' } }],
    'expo-localization',
    'expo-asset',
    [
      'expo-build-properties',
      {
        ios: { deploymentTarget: '16.4' },
        android: {
          minSdkVersion: 26,
          // R8 for release: shrinks, optimizes and obfuscates Java/Kotlin, and drops unused resources. Written to
          // gradle.properties as android.enableMinifyInReleaseBuilds / android.enableShrinkResourcesInReleaseBuilds,
          // so a build can opt out with -Pandroid.enableMinifyInReleaseBuilds=false -Pandroid.enableShrinkResourcesInReleaseBuilds=false.
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          extraProguardRules: PROGUARD_RULES,
        },
      },
    ],
    ['expo-notifications', { color: '#B3361F' }],
    '@bacons/apple-targets',
    './plugins/withScreenTime',
    './plugins/withBackupRules',
  ],
  experiments: { typedRoutes: true },
  extra: {
    // Public SDK keys only; a secret sk_ key fails the build (plugins/publicKeys.js).
    revenueCatIosKey: assertPublicSdkKey('EXPO_PUBLIC_RC_IOS_KEY', process.env.EXPO_PUBLIC_RC_IOS_KEY),
    revenueCatAndroidKey: assertPublicSdkKey('EXPO_PUBLIC_RC_ANDROID_KEY', process.env.EXPO_PUBLIC_RC_ANDROID_KEY),
    // Mock-store preview of the paywall_framing_v1 variant ('mixed' | 'perDay'). Live builds read RevenueCat offering metadata.
    privacyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL ?? '',
    termsUrl: process.env.EXPO_PUBLIC_TERMS_URL ?? '',
    appGroup: APP_GROUP,
    eas: { projectId: process.env.EAS_PROJECT_ID },
  },
});
