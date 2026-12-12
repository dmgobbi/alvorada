import { useMemo } from 'react';
import { i18n, setLang, type Lang } from './index';
import { useAppStore } from '@/store/useAppStore';

/** Active UI and Bible language, straight from the persisted choice (default Portuguese, never the device locale). */
export function useLang(): Lang {
  const lang = useAppStore((s) => s.lang);
  setLang(lang); // sync, so children rendered this pass already see the right locale
  return lang;
}

export function useT() {
  const lang = useLang();
  return useMemo(
    () => ({
      lang,
      t: (key: string, opts?: Record<string, unknown>) => i18n.t(key, opts),
      arr: (key: string) => i18n.t(key) as unknown as string[],
    }),
    [lang],
  );
}
