import { canUseApp, entryRoute } from '@/lib/entry';

describe('paywall gating on cold start', () => {
  it('sends a new install to onboarding', () => {
    expect(entryRoute({ onboarded: false, paywallSeen: false })).toBe('/onboarding');
  });
  it('returns to the paywall when the app was killed before a choice', () => {
    expect(entryRoute({ onboarded: true, paywallSeen: false })).toBe('/paywall');
    expect(canUseApp({ onboarded: true, paywallSeen: false })).toBe(false);
  });
  it('never blocks Today again once a choice was made', () => {
    expect(entryRoute({ onboarded: true, paywallSeen: true })).toBe('/(tabs)');
    expect(canUseApp({ onboarded: true, paywallSeen: true })).toBe(true);
  });
});
