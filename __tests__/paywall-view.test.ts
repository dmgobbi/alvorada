import { defaultProduct, tiles } from '@/features/paywall/paywallView';
import { createMockPurchases } from '@/services/purchases/mock';
import { i18n } from '@/i18n';

const tr = (locale: string) => (key: string, p?: Record<string, unknown>) => i18n.t(key, { locale, ...p });
const products = async (lang: 'pt' | 'en' | 'es' = 'pt') => (await createMockPurchases(() => lang).getOffer()).products;

describe('support tiles', () => {
  it('shows only the per-day price on the tile, ordered t1..t4', async () => {
    const g = tiles(await products(), tr('pt'));
    expect(g.map((x) => x.figure)).toEqual(['R$ 0,56', 'R$ 0,85', 'R$ 1,42', 'R$ 2,88']);
    expect(g.every((x) => x.unit === '/dia')).toBe(true);
  });

  it('badges tier 2 "most popular" and tier 3 "makes a difference"', async () => {
    const g = tiles(await products(), tr('pt'));
    expect(g.map((x) => x.badge)).toEqual([null, 'Mais popular', 'Faz a diferença', null]);
    expect(tiles(await products('en'), tr('en'))[1].badge).toBe('Most popular');
  });

  it('carries the full yearly price that is billed, for the line under the grid and for screen readers', async () => {
    const g = tiles(await products(), tr('pt'));
    expect(g[1].billed).toBe('R$ 309,99 cobrados anualmente');
    expect(g[1].a11y).toBe('R$ 0,85 por dia, R$ 309,99 cobrados anualmente, Mais popular');
    const en = tiles(await products('en'), tr('en'));
    expect(en[1].billed).toBe('$59.99 billed yearly');
  });

  it('falls back to the yearly price when a store string cannot be reframed', () => {
    const g = tiles([{ id: 'support_t1_annual', tier: 't1', priceString: 'Free', price: 0 }], tr('pt'));
    expect(g[0]).toMatchObject({ figure: 'Free', unit: '/ano' });
  });

  it('never calls support a donation, except to say it is not one', () => {
    for (const lang of ['pt', 'en', 'es']) {
      const all = JSON.stringify(i18n.translations[lang]);
      const legal = i18n.t('paywall.legal', { locale: lang });
      expect(all.replace(JSON.stringify(legal).slice(1, -1), '')).not.toMatch(/doaç|donat|donaci|donativ/i);
    }
  });

  it('says it renews yearly until cancelled, in every language', () => {
    for (const lang of ['pt', 'en', 'es']) expect(i18n.t('paywall.legal', { locale: lang })).toMatch(/renova|renews|renueva/i);
  });

  it('preselects tier 2', async () => {
    expect(defaultProduct(await products())?.id).toBe('support_t2_annual');
    expect(defaultProduct([])).toBeUndefined();
  });
});
