import type { BlockingService } from '@/services/blocking/types';

/**
 * "Apagar dados do app". Native state goes first (lock config, blocked apps, widget, App Group / SharedPreferences,
 * clock checkpoint), then the persisted store. A native failure never blocks the reset; the store reset then pushes a
 * disabled lock config and an empty widget anyway, and reminders are cancelled because they are off by default.
 */
export async function resetApp(deps: { blocking: Pick<BlockingService, 'reset'>; resetStore: () => void }): Promise<void> {
  await deps.blocking.reset().catch(() => {});
  deps.resetStore();
}
