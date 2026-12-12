/**
 * The two asks that come after the habit has formed, never during onboarding:
 *  - a soft support re-ask, once, after the 7th completed reading day, only for non-supporters (then Settings only);
 *  - the official store review prompt, once, after that (or straight away for supporters). No custom 5-star UI.
 */
export const ASK_AFTER_READING_DAYS = 7;

export type AskState = { readingDays: number; supporter: boolean; reaskShown: boolean; reviewAsked: boolean };
export type Ask = 'support' | 'review' | null;

export function nextAsk(s: AskState): Ask {
  if (s.readingDays < ASK_AFTER_READING_DAYS) return null;
  if (!s.supporter && !s.reaskShown) return 'support';
  if (!s.reviewAsked) return 'review';
  return null;
}
