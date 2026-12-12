import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAppStore } from '@/store/useAppStore';
import { blocking } from '@/services/blocking';
import { useT } from '@/i18n/useT';
import { buildBlockingConfig } from './buildConfig';

/**
 * Keeps the native lock in step with the store. Re-syncs on every relevant change and when the app returns to the
 * foreground (permissions may have changed, the day may have rolled over). Narrow selectors on purpose: the reading
 * timer writes `today` every few seconds and must not re-render or re-sync anything here.
 */
export function useLockSync() {
  const { t, lang } = useT();
  const hydrated = useAppStore((s) => s.hydrated);
  const onboarded = useAppStore((s) => s.onboarded);
  const blockingEnabled = useAppStore((s) => s.blockingEnabled);
  const startMinutes = useAppStore((s) => s.startMinutes);
  const durationMinutes = useAppStore((s) => s.durationMinutes);
  const selection = useAppStore((s) => s.selection);
  const completedDay = useAppStore((s) => s.completedDay);
  const planId = useAppStore((s) => s.planId);
  const cursor = useAppStore((s) => s.cursor);

  useEffect(() => {
    if (!hydrated || !onboarded) return;
    const push = () => blocking.sync(buildBlockingConfig({ blockingEnabled, startMinutes, durationMinutes, completedDay, selection, lang, planId, cursor }, t)).catch(() => {});
    push();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && push());
    return () => sub.remove();
  }, [hydrated, onboarded, blockingEnabled, startMinutes, durationMinutes, completedDay, selection, lang, planId, cursor, t]);
}
