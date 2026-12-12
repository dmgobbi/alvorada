import { en } from '@/i18n/en';
import { pt } from '@/i18n/pt';
import { es } from '@/i18n/es';
import { i18n, setLang, t } from '@/i18n';

type Tree = { [k: string]: string | string[] | Tree };

/** Flattens to dot paths so two translation trees can be compared key by key. */
function flatten(o: Tree, prefix = ''): Record<string, string | string[]> {
  return Object.entries(o).reduce<Record<string, string | string[]>>((acc, [k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    return typeof v === 'string' || Array.isArray(v) ? { ...acc, [path]: v } : { ...acc, ...flatten(v, path) };
  }, {});
}
const placeholders = (s: string) => (s.match(/%\{\w+\}/g) ?? []).sort().join(',');

const base = flatten(en as unknown as Tree);
const langs = { pt: flatten(pt as unknown as Tree), es: flatten(es as unknown as Tree) };

describe.each(Object.entries(langs))('%s translations', (name, flat) => {
  it('has exactly the same keys as English', () => {
    expect(Object.keys(flat).sort()).toEqual(Object.keys(base).sort());
  });
  it('has no empty strings', () => {
    for (const [k, v] of Object.entries(flat)) {
      const parts = Array.isArray(v) ? v : [v];
      for (const p of parts) expect(`${k}: ${p.trim() ? 'ok' : 'EMPTY'}`).toBe(`${k}: ok`);
    }
  });
  it('keeps the same interpolation placeholders as English', () => {
    for (const [k, v] of Object.entries(base)) {
      if (typeof v === 'string') expect(`${k} ${placeholders(flat[k] as string)}`).toBe(`${k} ${placeholders(v)}`);
    }
  });
  it('keeps list lengths (weekday initials)', () => {
    expect((flat['journey.days'] as string[]).length).toBe(7);
  });
  it(`is not just a copy of English (${name})`, () => {
    const same = Object.keys(base).filter((k) => k !== 'mockApps' /* brand names */ && typeof base[k] === 'string' && flat[k] === base[k] && (base[k] as string).length > 12);
    expect(same).toEqual([]);
  });
});

describe('runtime translation', () => {
  afterAll(() => setLang('pt'));
  it('starts in Portuguese', () => expect(i18n.locale).toBe('pt'));
  it('switches between all three languages', () => {
    setLang('en'); expect(t('tabs.today')).toBe('Today');
    setLang('es'); expect(t('tabs.today')).toBe('Hoy');
    setLang('pt'); expect(t('tabs.today')).toBe('Hoje');
  });
  it('pluralises streak days in each language', () => {
    setLang('es'); expect(t('home.streakDays', { count: 1 })).toBe('1 día'); expect(t('home.streakDays', { count: 5 })).toBe('5 días');
    setLang('pt'); expect(t('home.streakDays', { count: 1 })).toBe('1 dia');
    setLang('en'); expect(t('home.streakDays', { count: 2 })).toBe('2 days');
  });
});

describe('unit labels (no number baked in)', () => {
  afterAll(() => setLang('pt'));
  it.each([
    ['pt', 'dia', 'dias'],
    ['en', 'day', 'days'],
    ['es', 'día', 'días'],
  ] as const)('%s day unit pluralises', (l, one, other) => {
    setLang(l);
    expect(t('home.dayUnit', { count: 1 })).toBe(one);
    expect(t('home.dayUnit', { count: 0 })).toBe(other);
    expect(t('home.dayUnit', { count: 7 })).toBe(other);
    expect(t('common.minUnit')).toBe('min');
  });
});
