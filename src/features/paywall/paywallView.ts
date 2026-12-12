import { BADGES, DEFAULT_TIER, perDayString, TIERS } from '@/lib/pricing';
import type { SupportProduct } from '@/services/purchases/types';

/** One tile of the 2 x 2 support grid: only the per-day figure is large; the yearly price is spoken and shown below. */
export type TileView = {
  id: string;
  /** "R$ 0,82" (yearly / 365, in the store's own format); falls back to the yearly price if it cannot be reframed */
  figure: string;
  /** "/dia" next to the figure, or "/ano" when the fallback is used */
  unit: string;
  badge: string | null;
  badgeKind: 'popular' | 'difference' | null;
  /** the line under the grid for this tile: the full yearly price that is billed */
  billed: string;
  a11y: string;
};

type T = (key: string, params?: Record<string, unknown>) => string;

/** The four yearly products as tiles, ordered t1..t4. */
export function tiles(products: SupportProduct[], t: T): TileView[] {
  return [...products]
    .sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier))
    .map((p) => {
      const perDay = perDayString(p.priceString, p.price);
      const badgeKind = BADGES[p.tier] ?? null;
      const badge = badgeKind ? t(`paywall.${badgeKind}`) : null;
      const billed = t('paywall.billed', { price: p.priceString });
      return {
        id: p.id,
        figure: perDay ?? p.priceString,
        unit: perDay ? t('paywall.perDay') : t('paywall.perYear'),
        badge,
        badgeKind,
        billed,
        a11y: [perDay ? t('paywall.tileA11y', { perDay, price: p.priceString }) : billed, badge].filter(Boolean).join(', '),
      };
    });
}

/** The tile preselected: "most popular" (tier 2), never a forced choice. */
export function defaultProduct(products: SupportProduct[]): SupportProduct | undefined {
  return products.find((p) => p.tier === DEFAULT_TIER) ?? products[0];
}
