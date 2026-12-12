import { BOOKS } from '@/data/bible/books';
import { LOADERS } from '@/data/bible/loaders';
import type { Lang } from '@/i18n/languages';

/** One verse with its real number. Translations omit some verses (e.g. WEB Acts 8:37), so n is not index + 1. */
export type Verse = { n: number; text: string };

export function bookName(lang: Lang, id: string): string {
  const b = BOOKS.find((x) => x.id === id);
  return b ? b[lang] : id;
}

const cache = new Map<string, string[][]>();

function rawChapter(lang: Lang, book: string, chapter: number): string[] {
  const key = `${lang}:${book}`;
  let b = cache.get(key);
  if (!b) {
    b = LOADERS[lang][book]?.() ?? [];
    cache.set(key, b);
  }
  return b[chapter - 1] ?? [];
}

/**
 * Printed Bibles set a chapter's opening words in capitals (Reina-Valera 1909: "ENTONCES Jesús", "Y VIENDO las
 * gentes"). On a phone that reads as shouting, so the leading all-caps run becomes sentence case. Only a run that
 * contains a word of two or more letters is touched; ordinary sentences are left alone.
 */
export function softenOpeningCaps(text: string): string {
  const m = /^((?:[A-ZÁÉÍÓÚÑÜÇÃÕÂÊÔÀ]+\b[\s,;:]*)+)/.exec(text);
  if (!m || !/[A-ZÁÉÍÓÚÑÜÇÃÕÂÊÔÀ]{2,}/.test(m[1])) return text;
  const run = m[1].toLowerCase();
  return run.charAt(0).toUpperCase() + run.slice(1) + text.slice(m[1].length);
}

/** Verses of a chapter (1-based) in reading order, omitted verses skipped but numbering preserved. Lazy, cached per book. */
export function getVerses(lang: Lang, book: string, chapter: number): Verse[] {
  return rawChapter(lang, book, chapter).flatMap((text, i) => (text ? [{ n: i + 1, text: i === 0 ? softenOpeningCaps(text) : text }] : []));
}

/** The verse number as printed before its text. A narrow no-break space (U+202F) keeps the number on the same line as its first word. */
export const verseLabel = (n: number) => `${n}\u202F`;

/** Texts of verses from..to (inclusive, by verse number). */
export function verseRange(lang: Lang, ref: { book: string; chapter: number; from: number; to: number }): string[] {
  return getVerses(lang, ref.book, ref.chapter).filter((v) => v.n >= ref.from && v.n <= ref.to).map((v) => v.text);
}
