import { DEFAULT_LANG, normalizeLang } from '@/i18n/languages';
import { FREEZE_REFILL_EVERY, INITIAL_FREEZES } from '@/lib/streak';

/** Bump when the persisted shape changes, and add a step to migrate() below. */
export const STORE_VERSION = 3;

type Persisted = Record<string, unknown>;

/**
 * v1 -> v2: language preference became a plain `lang` (pt | en | es) and the app now always starts in Portuguese.
 * The old `langPref` was derived from the device locale (or the quiz default), so it cannot be told apart from a real
 * choice; it is reset to the default once, and the user's next choice sticks.
 */
export function migrate(persisted: unknown, fromVersion: number): Persisted {
  const state: Persisted = { ...(persisted as Persisted | undefined) };
  if (fromVersion < 2) {
    delete state.langPref;
    state.lang = DEFAULT_LANG;
  }
  if (fromVersion < 3) {
    // v2 -> v3: streak pauses. Existing readers start with the full bank; refills already "earned" by past reading
    // days are marked granted so nobody gets a burst on update.
    const days = Object.keys((state.history as Record<string, unknown> | undefined) ?? {}).length;
    state.freezes = { ...INITIAL_FREEZES, refills: Math.floor(days / FREEZE_REFILL_EVERY) };
    state.freezeNotice = null;
    // evening streak-saver arrives off
    state.evening = { enabled: false, minutes: 21 * 60 };
    state.asks = { reaskShown: false, reviewAsked: false };
    state.widgetTipDone = false;
  }
  state.lang = normalizeLang(state.lang);
  return state;
}
