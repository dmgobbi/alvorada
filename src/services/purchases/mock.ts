import { PRODUCT_IDS, type PurchasesService, type SupporterStatus } from './types';
import { LANGUAGE_META, type Lang } from '@/i18n/languages';
import { SUPPORT_PRICES } from '@/lib/pricing';

/**
 * Mock store: the price table in the language's storefront currency, purchases succeed after a short delay and live
 * in memory only.
 */
export function createMockPurchases(getLang: () => Lang): PurchasesService {
  let active: SupporterStatus = { active: false, productId: null };
  return {
    mode: 'mock',
    init: async () => undefined,
    async getOffer() {
      const { currency, locale } = LANGUAGE_META[getLang()].price;
      const fmt = new Intl.NumberFormat(locale, { style: 'currency', currency });
      const products = PRODUCT_IDS.map((p) => {
        const price = SUPPORT_PRICES[currency][p.tier];
        return { ...p, price, priceString: fmt.format(price).replace(/ /g, ' ') };
      });
      return { products };
    },
    async purchase(id) {
      await new Promise((r) => setTimeout(r, 700));
      active = { active: true, productId: id };
      return true;
    },
    restore: async () => active,
    getStatus: async () => active,
  };
}
