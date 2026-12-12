import { dayKey } from '@/lib/dates';
import { currentStreak, type FreezeState, type History } from '@/lib/streak';
import { widgetVerses } from '@/lib/widget';
import type { Lang } from '@/i18n/languages';
import type { WidgetPayload } from '@/services/blocking/types';

type T = (key: string, params?: Record<string, unknown>) => string;

/** Everything the widget shows, from the store's history and pauses, in the app language. */
export function widgetPayload(i: { history: History; freezes: FreezeState; lang: Lang; now: Date; t: T }): WidgetPayload {
  const today = dayKey(i.now);
  const days = Object.keys(i.history).sort();
  return {
    verses: widgetVerses(i.lang, today),
    streak: currentStreak(i.history, today, i.freezes.frozen),
    lastReadDay: days[days.length - 1] ?? null,
    bank: i.freezes.bank,
    labels: {
      read: i.t('widget.read'), done: i.t('widget.done'), at: i.t('widget.at'),
      dayOne: i.t('home.dayUnit', { count: 1 }), dayOther: i.t('home.dayUnit', { count: 2 }),
    },
  };
}
