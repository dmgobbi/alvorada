import { BADGES, DEFAULT_TIER, SUPPORT_PRICES, TIERS, perDayString, withAmount } from '@/lib/pricing';

describe('per-day framing', () => {
  it('reframes the yearly price per day (yearly / 365) in the store own format', () => {
    expect(perDayString('R$ 204,99', 204.99)).toBe('R$ 0,56');
    expect(perDayString('R$ 309,99', 309.99)).toBe('R$ 0,85');
    expect(perDayString('R$ 519,99', 519.99)).toBe('R$ 1,42');
    expect(perDayString('R$ 1.049,99', 1049.99)).toBe('R$ 2,88');
    expect(perDayString('$59.99', 59.99)).toBe('$0.16');
    expect(perDayString('54,99 €', 54.99)).toBe('0,15 €');
    expect(perDayString('US$ 1,234.56', 1234.56)).toBe('US$ 3.38');
  });
  it('handles currencies without decimals and never shows zero', () => {
    expect(withAmount('¥4,800', 13)).toBe('¥13');
    expect(perDayString('R$ 0,99', 0.99)).toBe('R$ 0,01');
    expect(perDayString('R$ 59,90', 0)).toBeNull();
    expect(perDayString('free', 10)).toBeNull();
  });
});

describe('price table', () => {
  it('four yearly tiers, rising, in every currency', () => {
    expect(TIERS).toEqual(['t1', 't2', 't3', 't4']);
    for (const cur of Object.values(SUPPORT_PRICES)) {
      const prices = TIERS.map((t) => cur[t]);
      expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    }
  });
  it('matches the owner prices', () => {
    expect(SUPPORT_PRICES.BRL).toEqual({ t1: 204.99, t2: 309.99, t3: 519.99, t4: 1049.99 });
    expect(SUPPORT_PRICES.USD).toEqual({ t1: 39.99, t2: 59.99, t3: 99.99, t4: 199.99 });
    expect(SUPPORT_PRICES.EUR).toEqual({ t1: 36.99, t2: 54.99, t3: 92.99, t4: 187.99 });
  });
  it('tier 2 is the preselected "most popular", tier 3 "makes a difference"', () => {
    expect(DEFAULT_TIER).toBe('t2');
    expect(BADGES).toEqual({ t2: 'popular', t3: 'difference' });
  });
});
