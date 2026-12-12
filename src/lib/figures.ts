import { BOOKS } from '@/data/bible/books';

/**
 * Geometry for the two onboarding data figures (every mark encodes a true number shown on
 * the same screen). Pure: the components in src/components/Figures.tsx only draw what these return.
 */

// ---------------------------------------------------------------- SixtySixSpines

export type Spine = { id: string; chapters: number; testament: 'OT' | 'NT'; x: number; height: number };

/** Tallest to shortest spine is at most this ratio, so a one-chapter book is still a visible mark. */
export const SPINE_RATIO = 6;

/**
 * Height for each chapter count, proportional to the largest, with the shortest clamped to max / ratio.
 * Psalms (150) gets `maxHeight`; Obadiah, Philemon, 2 and 3 John and Jude (1 chapter) get maxHeight / ratio.
 */
export function spineHeights(chapters: number[], maxHeight: number, ratio = SPINE_RATIO): number[] {
  const most = Math.max(...chapters);
  if (!(most > 0)) return chapters.map(() => maxHeight / ratio);
  return chapters.map((n) => Math.max(maxHeight / ratio, (n / most) * maxHeight));
}

/**
 * 66 spines in canonical order across `width`, each `spineWidth` wide, with a wider gap between Malachi and Matthew.
 * The step is solved so the last spine ends exactly at `width`.
 */
export function bibleSpines(width: number, maxHeight: number, opts: { spineWidth?: number; testamentGap?: number } = {}): Spine[] {
  const spineWidth = opts.spineWidth ?? 2;
  const testamentGap = opts.testamentGap ?? 8;
  const heights = spineHeights(BOOKS.map((b) => b.chapters), maxHeight);
  const n = BOOKS.length;
  // (n - 1) regular steps plus one extra testament gap cover width - spineWidth
  const step = (width - spineWidth - testamentGap) / (n - 1);
  let x = 0;
  return BOOKS.map((b, i) => {
    if (i > 0) x += step + (b.testament === 'NT' && BOOKS[i - 1].testament === 'OT' ? testamentGap : 0);
    return { id: b.id, chapters: b.chapters, testament: b.testament, x, height: heights[i] };
  });
}

// ---------------------------------------------------------------- LifeLine

export type LifeTick = { age: number; x: number; major: boolean };
export type LifeLineGeometry = {
  startAge: number;
  endAge: number;
  ticks: LifeTick[];
  /** share of the remaining years spent on the phone (hours a day / 24) */
  share: number;
  /** the filled stretch, drawn from the right end: [fillX, width] */
  fillX: number;
  fillWidth: number;
  /** years the fill stands for: share × span, the screen's numeral */
  filledYears: number;
};

/**
 * One tick per year from today's age to the life expectancy, a taller one at each decade, and the share of those
 * years spent on the phone filled from the right end. `yearsAhead` and `hoursPerDay` are the quiz's own inputs
 * (lib/quiz yearsAhead / screenHours), so `filledYears` is the same value as the numeral before rounding.
 */
export function lifeLine({ yearsAhead, life, hoursPerDay, width }: { yearsAhead: number; life: number; hoursPerDay: number; width: number }): LifeLineGeometry {
  const span = Math.max(1, Math.round(yearsAhead));
  const endAge = life;
  const startAge = endAge - span;
  const ticks: LifeTick[] = [];
  for (let age = startAge; age <= endAge; age++) {
    ticks.push({ age, x: ((age - startAge) / span) * width, major: age % 10 === 0 });
  }
  const share = Math.min(1, Math.max(0, hoursPerDay / 24));
  const fillWidth = share * width;
  return { startAge, endAge, ticks, share, fillX: width - fillWidth, fillWidth, filledYears: share * span };
}
