import { useEffect } from 'react';
import { dayKey } from '@/lib/dates';
import { useAppStore } from '@/store/useAppStore';

/** Spends a banked streak pause on missed days whenever Today is shown on a new day (useNow refreshes on foreground). */
export function useFreezeCheck(now: Date) {
  const hydrated = useAppStore((s) => s.hydrated);
  const day = dayKey(now);
  useEffect(() => {
    if (hydrated) useAppStore.getState().checkFreezes(new Date());
  }, [hydrated, day]);
}
