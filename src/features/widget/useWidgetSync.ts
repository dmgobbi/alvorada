import { useEffect } from 'react';
import { AppState } from 'react-native';
import { blocking } from '@/services/blocking';
import { useAppStore } from '@/store/useAppStore';
import { useLang } from '@/i18n/useT';
import { t } from '@/i18n';
import { widgetPayload } from './widgetPayload';

/** Keeps the home-screen widget in step with the store; clears it when the app is reset. */
export function useWidgetSync() {
  const lang = useLang();
  const hydrated = useAppStore((s) => s.hydrated);
  const onboarded = useAppStore((s) => s.onboarded);
  const history = useAppStore((s) => s.history);
  const freezes = useAppStore((s) => s.freezes);

  useEffect(() => {
    if (!hydrated) return;
    if (!onboarded) {
      blocking.syncWidget(null).catch(() => {});
      return;
    }
    const push = () => blocking.syncWidget(widgetPayload({ history, freezes, lang, now: new Date(), t })).catch(() => {});
    push();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && push());
    return () => sub.remove();
  }, [hydrated, onboarded, history, freezes, lang]);
}
