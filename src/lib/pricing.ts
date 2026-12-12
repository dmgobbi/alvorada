/**
 * Support pricing, pure. The store always owns the real price string; these helpers only reframe it.
 * Four auto-renewing annual subscriptions (no monthly, no one-time, no trial). Product ids live in
 * services/purchases/types; the table below is what to configure in App Store Connect / Play Console, and what the
 * mock store shows when RevenueCat is not configured.
 */
export type Tier = 't1' | 't2' | 't3' | 't4';
export type Currency = 'BRL' | 'USD' | 'EUR';

export const TIERS: Tier[] = ['t1', 't2', 't3', 't4'];

/** Yearly prices per tier (owner decision, round 7): BRL 0,56 / 0,85 / 1,42 / 2,88 per day. */
export const SUPPORT_PRICES: Record<Currency, Record<Tier, number>> = {
  BRL: { t1: 204.99, t2: 309.99, t3: 519.99, t4: 1049.99 },
  USD: { t1: 39.99, t2: 59.99, t3: 99.99, t4: 199.99 },
  EUR: { t1: 36.99, t2: 54.99, t3: 92.99, t4: 187.99 },
};

/** Preselected: "most popular". Tier 3 carries "makes a difference". */
export const DEFAULT_TIER: Tier = 't2';
export const BADGES: Partial<Record<Tier, 'popular' | 'difference'>> = { t2: 'popular', t3: 'difference' };

const NUMBER = /\d(?:[\d.,\s  ]*\d)?/;

/**
 * Rewrites a store price string with another amount, keeping the store's own currency symbol, spacing and decimal
 * separator: ("R$ 59,90", 0.16) -> "R$ 0,16"; ("$39.99", 0.11) -> "$0.11"; ("34,99 €", 0.1) -> "0,10 €".
 * Returns null when the string carries no recognisable number.
 */
export function withAmount(priceString: string, amount: number): string | null {
  const m = priceString.match(NUMBER);
  if (!m) return null;
  const num = m[0];
  const dec = /[.,](\d{1,2})$/.exec(num);
  const sep = dec ? num[num.length - dec[1].length - 1] : null;
  const digits = dec ? dec[1].length : 0;
  const fixed = amount.toFixed(digits);
  const text = sep ? fixed.replace('.', sep) : fixed;
  return priceString.replace(num, text);
}

/** "R$ 0,82" for a yearly R$ 299,90 (yearly / 365, rounded to the cent). Never rounds a real price to zero. */
export function perDayString(priceString: string, yearlyPrice: number): string | null {
  if (!(yearlyPrice > 0)) return null;
  const daily = Math.max(0.01, Math.round((yearlyPrice / 365) * 100) / 100);
  return withAmount(priceString, daily);
}
