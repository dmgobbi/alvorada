import { Platform } from 'react-native';
import * as StoreReview from 'expo-store-review';

/** The official in-app review API (SKStoreReviewController / Play In-App Review). The OS decides whether to show it. */
export async function requestStoreReview(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview();
  } catch {
    // never let a review prompt break the reading flow
  }
}
