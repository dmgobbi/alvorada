/**
 * The single source of truth for supported languages. Pure data and tiny helpers, no React or native imports,
 * so any layer (store, services, tests, scripts) can depend on it.
 */
export const LANGUAGES = ['pt', 'en', 'es'] as const;
export type Lang = (typeof LANGUAGES)[number];

/** The app always opens in Brazilian Portuguese; the device locale is deliberately ignored. */
export const DEFAULT_LANG: Lang = 'pt';

export type LanguageMeta = {
  /** name written in that language, shown in pickers */
  nativeName: string;
  /** short label for compact switchers */
  short: string;
  /** BCP-47 tag for Intl / toLocaleDateString */
  locale: string;
  /** bundled Bible translation read in this language */
  translation: { name: string; short: string; licence: string };
  /** storefront the mock store prices in (lib/pricing table) and the locale it formats with */
  price: { currency: 'BRL' | 'USD' | 'EUR'; locale: string };
};

export const LANGUAGE_META: Record<Lang, LanguageMeta> = {
  pt: {
    nativeName: 'Português', short: 'PT', locale: 'pt-BR',
    translation: { name: 'Bíblia Livre', short: 'Bíblia Livre', licence: 'CC BY 3.0' },
    price: { currency: 'BRL', locale: 'pt-BR' },
  },
  en: {
    nativeName: 'English', short: 'EN', locale: 'en-US',
    translation: { name: 'World English Bible', short: 'WEB', licence: 'Public domain' },
    price: { currency: 'USD', locale: 'en-US' },
  },
  es: {
    nativeName: 'Español', short: 'ES', locale: 'es-419',
    translation: { name: 'Reina-Valera 1909', short: 'RV 1909', licence: 'Dominio público' },
    price: { currency: 'EUR', locale: 'es-ES' },
  },
};

export function isLang(x: unknown): x is Lang {
  return typeof x === 'string' && (LANGUAGES as readonly string[]).includes(x);
}

/** Anything that is not a supported language (including the legacy "system" preference) becomes the default. */
export function normalizeLang(x: unknown): Lang {
  return isLang(x) ? x : DEFAULT_LANG;
}
