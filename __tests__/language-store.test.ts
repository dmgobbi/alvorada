import AsyncStorage from '@react-native-async-storage/async-storage';
import { migrate, STORE_VERSION } from '@/store/migrations';
import { useAppStore } from '@/store/useAppStore';
import { getVerses, verseRange, bookName } from '@/lib/bible';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] })); // device is English: must not matter

const KEY = 'alvorada-v1';

describe('language default and persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useAppStore.getState().reset();
  });

  it('a fresh install is Portuguese even on an English device', () => {
    expect(useAppStore.getState().lang).toBe('pt');
  });

  it('persists the chosen language', async () => {
    useAppStore.getState().setLang('es');
    await new Promise((r) => setTimeout(r, 0));
    const raw = JSON.parse((await AsyncStorage.getItem(KEY)) as string);
    expect(raw.state.lang).toBe('es');
    expect(raw.version).toBe(STORE_VERSION);
  });

  it('restores the language after a restart', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ state: { lang: 'en', onboarded: true }, version: STORE_VERSION }));
    await useAppStore.persist.rehydrate();
    expect(useAppStore.getState().lang).toBe('en');
    expect(useAppStore.getState().onboarded).toBe(true);
  });

  it('migrates a v1 install (device-derived langPref) back to Portuguese once', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ state: { langPref: 'system', onboarded: true, name: 'Ana' }, version: 1 }));
    await useAppStore.persist.rehydrate();
    expect(useAppStore.getState().lang).toBe('pt');
    expect(useAppStore.getState().name).toBe('Ana');
  });

  it('setLang ignores unsupported values', () => {
    useAppStore.getState().setLang('fr' as never);
    expect(useAppStore.getState().lang).toBe('pt');
  });

  it('migrate() is pure and idempotent for the current version', () => {
    expect(migrate({ langPref: 'en', x: 1 }, 1)).toMatchObject({ x: 1, lang: 'pt' });
    expect(migrate({ langPref: 'en', x: 1 }, 1)).not.toHaveProperty('langPref');
    expect(migrate({ lang: 'es' }, STORE_VERSION)).toEqual({ lang: 'es' });
    expect(migrate({ lang: 'klingon' }, STORE_VERSION)).toEqual({ lang: 'pt' });
    expect(migrate(undefined, 1)).toMatchObject({ lang: 'pt' });
  });
});

describe('Bible text follows the language', () => {
  it('Reina-Valera 1909 is bundled', () => {
    expect(verseRange('es', { book: 'jhn', chapter: 3, from: 16, to: 16 })[0]).toMatch(/^Porque de tal manera amó Dios/);
    expect(getVerses('es', 'psa', 23)[0].text).toMatch(/JEHOVÁ es mi pastor/);
    expect(bookName('es', 'rev')).toBe('Apocalipsis');
    expect(bookName('es', '1co')).toBe('1 Corintios');
  });
  it('every language has the same chapter structure for every book', () => {
    for (const book of ['gen', 'psa', 'mat', 'rev']) {
      const counts = (['pt', 'en', 'es'] as const).map((l) => {
        let n = 0;
        while (getVerses(l, book, n + 1).length > 0) n++;
        return n;
      });
      expect(new Set(counts).size).toBe(1);
    }
  });
});

describe('verse numbering', () => {
  it('keeps real verse numbers across an omitted verse (WEB Acts 8:37)', () => {
    const vs = getVerses('en', 'act', 8);
    expect(vs.some((v) => v.n === 37)).toBe(false);
    expect(vs.find((v) => v.n === 38)?.text).toMatch(/^He commanded the chariot to stand still/);
    expect(vs.find((v) => v.n === 36)?.text).toMatch(/^As they went on the way/);
  });
  it('numbers are 1-based, unique and ascending for every language', () => {
    for (const l of ['pt', 'en', 'es'] as const) {
      const ns = getVerses(l, 'psa', 46).map((v) => v.n);
      expect(ns).toEqual([...ns].sort((a, b) => a - b));
      expect(new Set(ns).size).toBe(ns.length);
      expect(ns[0]).toBe(1);
    }
    expect(getVerses('pt', 'psa', 46).some((v) => v.n === 3)).toBe(false); // empty in Bíblia Livre
  });
  it('never returns empty text', () => {
    expect(getVerses('es', '2co', 13).every((v) => v.text.length > 0)).toBe(true);
  });
});
