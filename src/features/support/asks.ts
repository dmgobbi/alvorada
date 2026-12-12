import { nextAsk, type Ask } from '@/lib/asks';
import { totalDays } from '@/lib/streak';
import { requestStoreReview } from '@/services/review';
import { useAppStore } from '@/store/useAppStore';

/**
 * Called when the reader closes a session that completed the day. Marks the ask as used before showing it, so each
 * happens at most once per install. Returns 'support' when the caller should present the re-ask sheet.
 */
export function askAfterReading(): Ask {
  const s = useAppStore.getState();
  const ask = nextAsk({ readingDays: totalDays(s.history), supporter: s.supporter.active, reaskShown: s.asks.reaskShown, reviewAsked: s.asks.reviewAsked });
  if (ask === 'support') s.markAsk('reaskShown');
  if (ask === 'review') {
    s.markAsk('reviewAsked');
    requestStoreReview();
  }
  return ask;
}

/** After the re-ask sheet closes (supported or "not now"): the one review prompt, if not used yet. */
export function askAfterReask(): void {
  const s = useAppStore.getState();
  if (s.asks.reviewAsked) return;
  s.markAsk('reviewAsked');
  requestStoreReview();
}
