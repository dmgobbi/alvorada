import type { PurchasesService } from '@/services/purchases/types';

/**
 * Cold-start refresh of the supporter flag. The persisted flag is only a UI cache: with a real store, RevenueCat's
 * CustomerInfo always overwrites it (a flipped AsyncStorage value cannot make someone a supporter), and an offline
 * failure keeps the cache. The mock store forgets on restart, so it may only ever add, never revoke.
 */
export async function refreshSupporter(p: PurchasesService, set: (active: boolean, productId: string | null) => void): Promise<void> {
  try {
    await p.init();
    const st = await p.getStatus();
    if (p.mode === 'revenuecat' || st.active) set(st.active, st.productId);
  } catch {
    // offline or store unavailable: keep the cached value
  }
}
