import { BOOKS } from '@/data/bible/books';

export type PlanId = 'starter' | 'gospels' | 'wisdom' | 'newTestament' | 'wholeBible';

/** Ordered book sequences. The reader walks them chapter by chapter, at the user's own pace. */
export const PLAN_BOOKS: Record<PlanId, string[]> = {
  starter: ['jhn', 'mrk', 'act', 'psa', 'pro', 'luk', 'rom', 'gen', 'exo', 'mat'],
  gospels: ['mat', 'mrk', 'luk', 'jhn', 'act'],
  wisdom: ['psa', 'pro', 'ecc', 'job', 'sng', 'jas'],
  newTestament: BOOKS.filter((b) => b.testament === 'NT').map((b) => b.id),
  wholeBible: BOOKS.map((b) => b.id),
};

export type ChapterRef = { book: string; chapter: number }; // chapter is 1-based

const chaptersOf = (id: string) => BOOKS.find((b) => b.id === id)?.chapters ?? 0;

export function planLength(plan: PlanId): number {
  return PLAN_BOOKS[plan].reduce((s, id) => s + chaptersOf(id), 0);
}

/** Resolve a flat chapter index to a book/chapter, wrapping when the plan is finished. */
export function chapterAt(plan: PlanId, index: number): ChapterRef {
  const total = planLength(plan);
  let i = ((index % total) + total) % total;
  for (const id of PLAN_BOOKS[plan]) {
    const n = chaptersOf(id);
    if (i < n) return { book: id, chapter: i + 1 };
    i -= n;
  }
  return { book: PLAN_BOOKS[plan][0], chapter: 1 };
}

/** Flat index of a chapter in the plan, or -1 when it is not part of it. */
export function indexOfChapter(plan: PlanId, ref: ChapterRef): number {
  let offset = 0;
  for (const id of PLAN_BOOKS[plan]) {
    if (id === ref.book) return ref.chapter >= 1 && ref.chapter <= chaptersOf(id) ? offset + ref.chapter - 1 : -1;
    offset += chaptersOf(id);
  }
  return -1;
}

/** Rough pace used for "your plan" projections: ~ 1 chapter ≈ 4 minutes of calm reading. */
export const MINUTES_PER_CHAPTER = 4;

export function chaptersPerYear(minutesPerDay: number): number {
  return Math.round((minutesPerDay * 365) / MINUTES_PER_CHAPTER);
}

export function daysToFinish(plan: PlanId, minutesPerDay: number): number {
  return Math.ceil((planLength(plan) * MINUTES_PER_CHAPTER) / Math.max(1, minutesPerDay));
}
