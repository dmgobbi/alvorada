import type { BlockingConfig, BlockedSelection } from '@/services/blocking/types';
import type { DayKey } from '@/lib/dates';
import type { Lang } from '@/i18n/languages';
import type { PlanId } from '@/lib/readingPlan';
import { chapterAt } from '@/lib/readingPlan';
import { bookName, getVerses } from '@/lib/bible';
import { FALLBACK_VERSE, pickBlockVerse } from '@/lib/blockScreen';

type Translate = (key: string, opts?: Record<string, unknown>) => string;

/** The verse the read-first screen shows: a short one from today's chapter, else Lamentations 3:23. Bundled text only. */
export function blockVerse(lang: Lang, planId: PlanId, cursor: number): { text: string; ref: string } {
  const ch = chapterAt(planId, cursor);
  const picked = pickBlockVerse(getVerses(lang, ch.book, ch.chapter));
  if (picked) return { text: picked.text, ref: `${bookName(lang, ch.book)} ${ch.chapter}:${picked.n}` };
  const f = getVerses(lang, FALLBACK_VERSE.book, FALLBACK_VERSE.chapter).find((v) => v.n === FALLBACK_VERSE.n);
  return { text: f?.text ?? '', ref: f ? `${bookName(lang, FALLBACK_VERSE.book)} ${FALLBACK_VERSE.chapter}:${FALLBACK_VERSE.n}` : '' };
}

/** The full desired lock state, with the strings the native block screen and notification will show. */
export function buildBlockingConfig(
  s: {
    blockingEnabled: boolean; startMinutes: number; durationMinutes: number; completedDay: DayKey | null; selection: BlockedSelection;
    lang: Lang; planId: PlanId; cursor: number;
  },
  t: Translate,
): BlockingConfig {
  const verse = blockVerse(s.lang, s.planId, s.cursor);
  return {
    enabled: s.blockingEnabled,
    startMinutes: s.startMinutes,
    durationMinutes: s.durationMinutes,
    completedDay: s.completedDay,
    selection: s.selection,
    strings: {
      title: t('blocking.overlay.title'),
      body: t('blocking.overlay.body', { count: s.durationMinutes }),
      readLabel: t('blocking.overlay.read'),
      homeLabel: t('blocking.overlay.home'),
      notifTitle: t('blocking.watchdog.title'),
      notifBody: t('blocking.watchdog.body'),
      canWait: t('blocking.overlay.canWait'),
      verse: verse.text,
      verseRef: verse.ref,
    },
  };
}
