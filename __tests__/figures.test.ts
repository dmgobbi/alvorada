import { BOOKS } from '@/data/bible/books';
import { SPINE_RATIO, bibleSpines, lifeLine, spineHeights } from '@/lib/figures';
import { LIFE_EXPECTANCY, SCREEN_OPTIONS, AGE_OPTIONS, screenHours, yearsAhead, yearsOnPhone } from '@/lib/quiz';

describe('SixtySixSpines geometry', () => {
  const spines = bibleSpines(342, 64);

  it('has one spine per book, in canonical order, with the real chapter counts', () => {
    expect(spines).toHaveLength(66);
    expect(spines.map((s) => s.id)).toEqual(BOOKS.map((b) => b.id));
    expect(spines[0]).toMatchObject({ id: 'gen', chapters: 50 });
    expect(spines.find((s) => s.id === 'psa')!.chapters).toBe(150);
    expect(spines.filter((s) => s.testament === 'OT')).toHaveLength(39);
  });

  it('Psalms is the tallest; the one-chapter books are the shortest, clamped to 1:6', () => {
    const tallest = spines.reduce((a, b) => (b.height > a.height ? b : a));
    expect(tallest.id).toBe('psa');
    expect(tallest.height).toBe(64);
    const min = Math.min(...spines.map((s) => s.height));
    expect(min).toBeCloseTo(64 / SPINE_RATIO);
    const shortest = spines.filter((s) => s.height === min).map((s) => s.id);
    expect(shortest).toEqual(expect.arrayContaining(['oba', 'phm', '2jn', '3jn', 'jud']));
    expect(Math.max(...spines.map((s) => s.height)) / min).toBeCloseTo(SPINE_RATIO);
  });

  it('heights are proportional above the clamp', () => {
    const [psa, gen, isa] = spineHeights([150, 50, 66], 60);
    expect(psa).toBe(60);
    expect(gen).toBeCloseTo(20);
    expect(isa).toBeCloseTo(26.4);
  });

  it('fills the width exactly, left to right, with a wider gap between the testaments', () => {
    const last = spines[65];
    expect(spines[0].x).toBe(0);
    expect(last.x + 2).toBeCloseTo(342);
    const xs = spines.map((s) => s.x);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
    const step = spines[1].x - spines[0].x;
    const gap = spines[39].x - spines[38].x;
    expect(spines[38].id).toBe('mal');
    expect(spines[39].id).toBe('mat');
    expect(gap - step).toBeCloseTo(8);
  });
});

describe('LifeLine geometry', () => {
  it('ticks one per year from today to 76, taller at each decade', () => {
    const g = lifeLine({ yearsAhead: 55, life: 76, hoursPerDay: 3, width: 330 });
    expect(g.startAge).toBe(21);
    expect(g.endAge).toBe(76);
    expect(g.ticks).toHaveLength(56);
    expect(g.ticks[0]).toEqual({ age: 21, x: 0, major: false });
    expect(g.ticks[g.ticks.length - 1].x).toBeCloseTo(330);
    expect(g.ticks.filter((t) => t.major).map((t) => t.age)).toEqual([30, 40, 50, 60, 70]);
  });

  it('fills from the right end by the share of the day on the phone', () => {
    const g = lifeLine({ yearsAhead: 55, life: 76, hoursPerDay: 3, width: 330 });
    expect(g.share).toBeCloseTo(0.125);
    expect(g.fillWidth).toBeCloseTo(41.25);
    expect(g.fillX + g.fillWidth).toBeCloseTo(330);
  });

  it('the filled years equal the numeral on screen for every quiz answer', () => {
    for (const age of AGE_OPTIONS) for (const screenTime of SCREEN_OPTIONS) {
      const a = { age, screenTime };
      const g = lifeLine({ yearsAhead: yearsAhead(a), life: LIFE_EXPECTANCY, hoursPerDay: screenHours(a), width: 300 });
      expect(Math.round(g.filledYears * 10) / 10).toBe(yearsOnPhone(a));
      expect(g.endAge).toBe(LIFE_EXPECTANCY);
    }
  });
});
