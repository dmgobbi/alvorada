import { createRevenueCatPurchases, statusOf, type CustomerInfo, type RevenueCatSdk } from '@/services/purchases/revenuecat';
import { createMockPurchases } from '@/services/purchases/mock';
import { PRODUCT_IDS } from '@/services/purchases/types';
import type { Lang } from '@/i18n/languages';

const pkg = (identifier: string, priceString = 'R$ 9,90', price = 9.9) => ({ product: { identifier, priceString, price } });

type InfoOpts = Partial<{ ent: string; subs: string[]; once: string[]; failed: boolean }>;
const info = (o: InfoOpts = {}): CustomerInfo => ({
  entitlements: {
    active: o.ent ? { supporter: { productIdentifier: o.ent, verification: o.failed ? 'FAILED' : 'VERIFIED' } } : {},
    verification: o.failed ? 'FAILED' : 'VERIFIED',
  },
  activeSubscriptions: o.subs ?? [],
  nonSubscriptionTransactions: (o.once ?? []).map((productIdentifier) => ({ productIdentifier })),
});

function fakeSdk(over: Partial<RevenueCatSdk> = {}) {
  const calls: string[] = [];
  const sdk: RevenueCatSdk = {
    configure: ({ apiKey, entitlementVerificationMode }) => { calls.push(`configure:${apiKey}:${entitlementVerificationMode}`); },
    setLogLevel: async (l) => { calls.push('log:' + l); },
    getOfferings: async () => ({
      current: {
        availablePackages: [pkg('support_t2_annual', 'R$ 299,90', 299.9), pkg('support_t1_annual:yearly', 'R$ 199,90', 199.9), pkg('support_t3_annual', 'R$ 499,90', 499.9), pkg('support_medium_monthly'), pkg('something_else')],
      },
    }),
    purchasePackage: async (p) => { calls.push('buy:' + p.product.identifier); return info({ ent: p.product.identifier }); },
    restorePurchases: async () => info({ ent: 'support_t2_annual', subs: ['support_t2_annual'] }),
    getCustomerInfo: async () => info(),
    ...over,
  };
  return { sdk, calls };
}

describe('support catalogue', () => {
  it('has four yearly products and no monthly, one-time, weekly or trial SKU', () => {
    expect(PRODUCT_IDS.map((p) => p.id)).toEqual(['support_t1_annual', 'support_t2_annual', 'support_t3_annual', 'support_t4_annual']);
    expect(PRODUCT_IDS.some((p) => /week|trial|month|once/.test(p.id))).toBe(false);
  });
});

describe('RevenueCat adapter', () => {
  it('configures the SDK once, with Trusted Entitlements in informational mode', async () => {
    const { sdk, calls } = fakeSdk();
    const p = createRevenueCatPurchases('appl_key', sdk);
    await p.init();
    await p.init();
    expect(calls).toEqual(['log:ERROR', 'configure:appl_key:INFORMATIONAL']);
    const dev = fakeSdk();
    await createRevenueCatPurchases('k', dev.sdk, { release: false }).init();
    expect(dev.calls[0]).toBe('log:DEBUG');
    expect(p.mode).toBe('revenuecat');
  });

  it('maps the current offering to the four yearly products in tier order (Android base-plan ids included)', async () => {
    const p = createRevenueCatPurchases('k', fakeSdk().sdk);
    expect((await p.getOffer()).products).toEqual([
      { id: 'support_t1_annual', tier: 't1', priceString: 'R$ 199,90', price: 199.9 },
      { id: 'support_t2_annual', tier: 't2', priceString: 'R$ 299,90', price: 299.9 },
      { id: 'support_t3_annual', tier: 't3', priceString: 'R$ 499,90', price: 499.9 },
    ]);
  });

  it('returns no products when there is no current offering', async () => {
    const p = createRevenueCatPurchases('k', fakeSdk({ getOfferings: async () => ({ current: null }) }).sdk);
    expect(await p.getOffer()).toEqual({ products: [] });
  });

  it('purchases a loaded product, and reports a cancel as false', async () => {
    const { sdk, calls } = fakeSdk();
    const p = createRevenueCatPurchases('k', sdk);
    await p.getOffer();
    expect(await p.purchase('support_t1_annual')).toBe(true);
    expect(calls).toContain('buy:support_t1_annual:yearly');

    const cancelled = createRevenueCatPurchases('k', fakeSdk({ purchasePackage: () => Promise.reject({ userCancelled: true }) }).sdk);
    await cancelled.getOffer();
    expect(await cancelled.purchase('support_t1_annual')).toBe(false);
  });

  it('throws on real failures and on unknown products', async () => {
    const failing = createRevenueCatPurchases('k', fakeSdk({ purchasePackage: () => Promise.reject(new Error('network')) }).sdk);
    await failing.getOffer();
    await expect(failing.purchase('support_t1_annual')).rejects.toThrow('network');
    await expect(failing.purchase('nope')).rejects.toThrow();
  });

  it('derives supporter status from the entitlement only', async () => {
    const { sdk } = fakeSdk();
    expect(await createRevenueCatPurchases('k', sdk).restore()).toEqual({ active: true, productId: 'support_t2_annual' });
    expect(await createRevenueCatPurchases('k', sdk).getStatus()).toEqual({ active: false, productId: null });
    expect(statusOf(info({ subs: ['support_t1_annual'] }))).toEqual({ active: false, productId: null });
  });

  it('Restore keeps working and also refuses a response that failed verification', async () => {
    const ok = createRevenueCatPurchases('k', fakeSdk().sdk);
    expect(await ok.restore()).toEqual({ active: true, productId: 'support_t2_annual' });
    const spoofed = createRevenueCatPurchases('k', fakeSdk({ restorePurchases: async () => info({ ent: 'support_t4_annual', failed: true }) }).sdk);
    expect(await spoofed.restore()).toEqual({ active: false, productId: null });
  });

  it('treats a failed entitlement verification as not a supporter', () => {
    expect(statusOf(info({ ent: 'support_t4_annual', failed: true }))).toEqual({ active: false, productId: null });
    expect(statusOf(info({ ent: 'support_t4_annual' }))).toEqual({ active: true, productId: 'support_t4_annual' });
  });
});

describe('mock purchases', () => {
  it.each([
    ['pt', ['R$ 204,99', 'R$ 309,99', 'R$ 519,99', 'R$ 1.049,99']],
    ['en', ['$39.99', '$59.99', '$99.99', '$199.99']],
    ['es', ['36,99 €', '54,99 €', '92,99 €', '187,99 €']],
  ] as [Lang, string[]][])('prices the four yearly tiers in %s', async (lang, prices) => {
    const { products } = await createMockPurchases(() => lang).getOffer();
    expect(products.map((p) => p.priceString)).toEqual(prices);
  });

  it('a simulated purchase makes the user a supporter', async () => {
    jest.useFakeTimers();
    const m = createMockPurchases(() => 'pt');
    expect(await m.getStatus()).toEqual({ active: false, productId: null });
    const bought = m.purchase('support_t2_annual');
    jest.runAllTimers();
    expect(await bought).toBe(true);
    expect(await m.restore()).toEqual({ active: true, productId: 'support_t2_annual' });
    jest.useRealTimers();
  });
});
