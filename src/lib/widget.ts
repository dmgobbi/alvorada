import { addDays, diffDays, type DayKey } from './dates';
import { verseRange, bookName } from './bible';
import type { Lang } from '@/i18n/languages';
import type { VerseRef } from './quiz';

/**
 * Home-screen widget content, pure. JS renders the next seven days of verses and the streak; the native widget picks
 * today's entry and the lock state (Ler / Feito / Às 06:30) itself, so it stays right when the app has not run today.
 */

/** Short, well-known verses for the widget, one per day in rotation. All single verses so they fit three lines. */
export const DAILY_VERSES: VerseRef[] = [
  { book: 'psa', chapter: 119, from: 105, to: 105 }, { book: 'lam', chapter: 3, from: 22, to: 22 }, { book: 'pro', chapter: 3, from: 5, to: 5 },
  { book: 'isa', chapter: 40, from: 31, to: 31 }, { book: 'mat', chapter: 11, from: 28, to: 28 }, { book: 'jhn', chapter: 14, from: 27, to: 27 },
  { book: 'rom', chapter: 12, from: 12, to: 12 }, { book: 'php', chapter: 4, from: 13, to: 13 }, { book: 'psa', chapter: 46, from: 10, to: 10 },
  { book: 'jas', chapter: 4, from: 8, to: 8 }, { book: 'psa', chapter: 23, from: 1, to: 1 }, { book: 'jhn', chapter: 8, from: 12, to: 12 },
  { book: 'mat', chapter: 6, from: 33, to: 33 }, { book: 'heb', chapter: 11, from: 1, to: 1 }, { book: 'psa', chapter: 5, from: 3, to: 3 },
  { book: '2co', chapter: 5, from: 17, to: 17 }, { book: 'isa', chapter: 41, from: 10, to: 10 }, { book: 'psa', chapter: 143, from: 8, to: 8 },
  { book: 'col', chapter: 3, from: 23, to: 23 }, { book: 'mic', chapter: 6, from: 8, to: 8 }, { book: 'jhn', chapter: 15, from: 5, to: 5 },
  { book: '1jn', chapter: 4, from: 19, to: 19 }, { book: 'psa', chapter: 37, from: 5, to: 5 }, { book: 'gal', chapter: 6, from: 9, to: 9 },
  { book: 'mrk', chapter: 1, from: 35, to: 35 }, { book: 'psa', chapter: 90, from: 14, to: 14 }, { book: 'eph', chapter: 2, from: 8, to: 8 },
  { book: 'jos', chapter: 1, from: 9, to: 9 }, { book: 'psa', chapter: 34, from: 8, to: 8 }, { book: 'rom', chapter: 15, from: 13, to: 13 },
];

/** Same verse for everyone on a given calendar day, cycling through the list. */
export function dailyVerseRef(day: DayKey): VerseRef {
  const n = diffDays('2026-01-01', day);
  return DAILY_VERSES[((n % DAILY_VERSES.length) + DAILY_VERSES.length) % DAILY_VERSES.length];
}

export const refLabel = (lang: Lang, r: VerseRef) => `${bookName(lang, r.book)} ${r.chapter}:${r.from === r.to ? r.from : `${r.from}–${r.to}`}`;

export type WidgetVerse = { day: DayKey; text: string; ref: string };

/** Today and the next six days, so the widget keeps rotating for a week without the app. */
export function widgetVerses(lang: Lang, today: DayKey, days = 7): WidgetVerse[] {
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i);
    const r = dailyVerseRef(day);
    return { day, text: verseRange(lang, r).join(' '), ref: refLabel(lang, r) };
  });
}

/**
 * Streak the widget may show on `day` from data written earlier: the stored streak while the last reading day is
 * today or yesterday (or within what the banked pauses can still cover), otherwise 0. Mirrors WidgetState.kt.
 */
export function widgetStreak(streak: number, lastReadDay: DayKey | null, bank: number, day: DayKey): number {
  if (!lastReadDay || streak <= 0) return 0;
  const gap = diffDays(lastReadDay, day);
  return gap <= 1 + bank ? streak : 0;
}

export type WidgetLock = 'done' | 'read' | 'waiting';

/** One-word state: done today, waiting for the lock time, or "read now". Mirrors WidgetState.kt. */
export function widgetLock(completedDay: DayKey | null, startMinutes: number, now: Date, today: DayKey): WidgetLock {
  if (completedDay === today) return 'done';
  return now.getHours() * 60 + now.getMinutes() < startMinutes ? 'waiting' : 'read';
}
