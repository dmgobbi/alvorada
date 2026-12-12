import Constants from 'expo-constants';

/**
 * Hosted privacy policy and terms. Empty until the owner publishes them (EXPO_PUBLIC_PRIVACY_URL / EXPO_PUBLIC_TERMS_URL);
 * the UI hides a link rather than pointing at a URL that does not exist.
 */
const extra = (Constants.expoConfig?.extra ?? {}) as { privacyUrl?: string; termsUrl?: string };
export const legalLinks = { privacy: extra.privacyUrl ?? '', terms: extra.termsUrl ?? '' };
