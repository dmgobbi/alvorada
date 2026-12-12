import { I18n } from 'i18n-js';
import { en } from './en';
import { pt } from './pt';
import { es } from './es';
import { DEFAULT_LANG, type Lang } from './languages';

export { DEFAULT_LANG, LANGUAGES, LANGUAGE_META, isLang, normalizeLang, type Lang } from './languages';

export const i18n = new I18n({ en, pt, es });
i18n.enableFallback = true;
i18n.defaultLocale = DEFAULT_LANG;
i18n.locale = DEFAULT_LANG;

export function setLang(lang: Lang) {
  i18n.locale = lang;
}

export const t = (key: string, opts?: Record<string, unknown>) => i18n.t(key, opts);
