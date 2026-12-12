import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { createMockPurchases } from './mock';
import type { PurchasesService } from './types';
import { createRevenueCatPurchases, type RevenueCatSdk } from './revenuecat';
import { useAppStore } from '@/store/useAppStore';

export * from './types';

const extra = (Constants.expoConfig?.extra ?? {}) as { revenueCatIosKey?: string; revenueCatAndroidKey?: string };
export const revenueCatKey = (Platform.OS === 'ios' ? extra.revenueCatIosKey : Platform.OS === 'android' ? extra.revenueCatAndroidKey : '') ?? '';

const currentLang = () => useAppStore.getState().lang;

/** RevenueCat when a platform key is configured on a native platform; otherwise a simulated store. */
export function createPurchases(): PurchasesService {
  if (revenueCatKey && Platform.OS !== 'web') {
    // required lazily so web/jest never load the native SDK
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sdk = require('react-native-purchases').default as RevenueCatSdk;
    return createRevenueCatPurchases(revenueCatKey, sdk, { release: !__DEV__ });
  }
  return createMockPurchases(currentLang);
}

export const purchases: PurchasesService = createPurchases();
