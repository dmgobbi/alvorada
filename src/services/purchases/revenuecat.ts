import { ENTITLEMENT_ID, PRODUCT_IDS, type PurchasesService, type SupportOffer, type SupporterStatus, type SupportProduct } from './types';

type Verification = 'NOT_REQUESTED' | 'VERIFIED' | 'FAILED' | 'VERIFIED_ON_DEVICE';

export type CustomerInfo = {
  entitlements: { active: Record<string, { productIdentifier: string; verification?: Verification }>; verification?: Verification };
  activeSubscriptions: string[];
  nonSubscriptionTransactions: { productIdentifier: string }[];
};
type Package = { product: { identifier: string; priceString: string; price: number } };

/** The slice of `react-native-purchases` this adapter uses. The real SDK satisfies it; tests pass a fake. */
export type RevenueCatSdk = {
  configure(opts: { apiKey: string; entitlementVerificationMode?: 'INFORMATIONAL' }): void;
  setLogLevel(level: 'ERROR' | 'DEBUG'): Promise<void>;
  getOfferings(): Promise<{ current: { availablePackages: Package[] } | null }>;
  purchasePackage(p: Package): Promise<unknown>;
  restorePurchases(): Promise<CustomerInfo>;
  getCustomerInfo(): Promise<CustomerInfo>;
};

/**
 * Supporter status from a CustomerInfo. Trusted Entitlements run in INFORMATIONAL mode, so a response whose signature
 * failed still parses: a FAILED verification is treated as "not a supporter" instead of trusting a possibly spoofed
 * payload. Only the `supporter` entitlement counts; a raw subscription list is not proof on its own.
 */
export function statusOf(info: CustomerInfo): SupporterStatus {
  const ent = info.entitlements.active[ENTITLEMENT_ID];
  const failed = info.entitlements.verification === 'FAILED' || ent?.verification === 'FAILED';
  if (!ent || failed) return { active: false, productId: null };
  return { active: true, productId: ent.productIdentifier };
}

/** Store product ids on Android may be "subscription:basePlan", so match by prefix. */
const productFor = (identifier: string) => PRODUCT_IDS.find((d) => identifier === d.id || identifier.startsWith(d.id + ':'));

export function createRevenueCatPurchases(apiKey: string, sdk: RevenueCatSdk, opts: { release: boolean } = { release: true }): PurchasesService {
  let configured = false;
  const pkgs = new Map<string, Package>();
  return {
    mode: 'revenuecat',
    async init() {
      if (configured) return;
      // Public SDK key only (appl_ / goog_). Never a secret sk_ key in the bundle.
      // Release builds log errors only: the SDK's default INFO level writes app user ids and product details to the
      // device log. Never logs keys or receipts from our side.
      await sdk.setLogLevel(opts.release ? 'ERROR' : 'DEBUG').catch(() => {});
      sdk.configure({ apiKey, entitlementVerificationMode: 'INFORMATIONAL' });
      configured = true;
    },
    async getOffer(): Promise<SupportOffer> {
      const { current } = await sdk.getOfferings();
      if (!current) return { products: [] };
      const products: SupportProduct[] = [];
      for (const p of current.availablePackages) {
        const def = productFor(p.product.identifier);
        if (!def) continue;
        pkgs.set(def.id, p);
        products.push({ ...def, priceString: p.product.priceString, price: p.product.price });
      }
      products.sort((a, b) => a.tier.localeCompare(b.tier));
      return { products };
    },
    async purchase(productId) {
      const pkg = pkgs.get(productId);
      if (!pkg) throw new Error('Unknown product ' + productId);
      try {
        await sdk.purchasePackage(pkg);
        return true;
      } catch (e) {
        if ((e as { userCancelled?: boolean }).userCancelled) return false;
        throw e;
      }
    },
    restore: async () => statusOf(await sdk.restorePurchases()),
    getStatus: async () => statusOf(await sdk.getCustomerInfo()),
  };
}
