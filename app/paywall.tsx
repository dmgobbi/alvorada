import { Paywall } from '@/features/paywall/Paywall';

/** First presentation, right after onboarding. Reopens here after a force-quit until a choice is made (lib/entry). */
export default function PaywallScreen() {
  return <Paywall mode="first" />;
}
