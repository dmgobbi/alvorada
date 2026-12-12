import { DEFAULT_LANG, LANGUAGES, LANGUAGE_META, isLang, normalizeLang } from '@/i18n/languages';

describe('languages', () => {
  it('defaults to Brazilian Portuguese', () => expect(DEFAULT_LANG).toBe('pt'));
  it('supports pt, en and es with complete metadata', () => {
    expect([...LANGUAGES]).toEqual(['pt', 'en', 'es']);
    for (const l of LANGUAGES) {
      const m = LANGUAGE_META[l];
      expect(m.nativeName).toBeTruthy();
      expect(m.locale).toMatch(/^[a-z]{2}-/);
      expect(m.translation.name).toBeTruthy();
      expect(['BRL', 'USD', 'EUR']).toContain(m.price.currency);
    }
  });
  it('isLang is a strict guard', () => {
    expect(isLang('es')).toBe(true);
    expect(isLang('fr')).toBe(false);
    expect(isLang(undefined)).toBe(false);
    expect(isLang('system')).toBe(false);
  });
  it('normalizeLang maps legacy and unknown values to the default', () => {
    expect(normalizeLang('system')).toBe('pt');
    expect(normalizeLang(null)).toBe('pt');
    expect(normalizeLang('en')).toBe('en');
    expect(normalizeLang('es')).toBe('es');
  });
});
