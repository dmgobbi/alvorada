import type { Tier } from '@/lib/pricing';

export type { Tier };

export type SupportProduct = {
  /** store product identifier, also the RevenueCat package/product id */
  id: string;
  tier: Tier;
  /** localized yearly price string from the store, e.g. "R$ 299,90". The UI never builds its own currency text. */
  priceString: string;
  /** numeric yearly price in the store currency, used only to derive the per-day figure */
  price: number;
};

/** What the paywall renders: the four yearly products of the current offering. */
export type SupportOffer = { products: SupportProduct[] };

export type SupporterStatus = { active: boolean; productId: string | null };

export interface PurchasesService {
  readonly mode: 'revenuecat' | 'mock';
  init(): Promise<void>;
  getOffer(): Promise<SupportOffer>;
  /** resolves true when purchased, false when the user cancelled; throws on real failures */
  purchase(productId: string): Promise<boolean>;
  restore(): Promise<SupporterStatus>;
  /** fresh from the store / RevenueCat; the persisted supporter flag is only a cache of this */
  getStatus(): Promise<SupporterStatus>;
}

/**
 * Auto-renewing annual subscriptions to create in App Store Connect (one subscription group) and Play Console, all
 * attached to the RevenueCat "default" offering and granting the `supporter` entitlement. Prices: lib/pricing
 * SUPPORT_PRICES. No trial, no monthly, no one-time, no weekly SKU.
 */
export const PRODUCT_IDS: { id: string; tier: Tier }[] = (['t1', 't2', 't3', 't4'] as const).map((tier) => ({ id: `support_${tier}_annual`, tier }));

export const ENTITLEMENT_ID = 'supporter';
