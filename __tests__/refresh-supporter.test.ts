import { refreshSupporter } from '@/features/support/refreshSupporter';
import type { PurchasesService, SupporterStatus } from '@/services/purchases/types';

const service = (mode: PurchasesService['mode'], status: SupporterStatus | Error): PurchasesService => ({
  mode,
  init: async () => undefined,
  getOffer: async () => ({ products: [] }),
  purchase: async () => true,
  restore: async () => ({ active: false, productId: null }),
  getStatus: async () => { if (status instanceof Error) throw status; return status; },
});

describe('supporter refresh on launch', () => {
  it('overwrites a cached supporter flag with RevenueCat, including revoking it', async () => {
    const set = jest.fn();
    await refreshSupporter(service('revenuecat', { active: false, productId: null }), set);
    expect(set).toHaveBeenCalledWith(false, null);
  });
  it('keeps the cache when the store cannot be reached', async () => {
    const set = jest.fn();
    await refreshSupporter(service('revenuecat', new Error('offline')), set);
    expect(set).not.toHaveBeenCalled();
  });
  it('lets the in-memory mock store add but never revoke', async () => {
    const set = jest.fn();
    await refreshSupporter(service('mock', { active: false, productId: null }), set);
    expect(set).not.toHaveBeenCalled();
    await refreshSupporter(service('mock', { active: true, productId: 'support_t2_annual' }), set);
    expect(set).toHaveBeenCalledWith(true, 'support_t2_annual');
  });
});
