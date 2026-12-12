import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { blocking, type BlockingHealth } from '@/services/blocking';
import { evaluateHealth, type HealthReport } from '@/lib/health';
import { useAppStore } from '@/store/useAppStore';

/**
 * Live health of the lock. Re-checks when the app returns to the foreground (the user has just come back
 * from a system settings page) and while a screen showing it is mounted.
 */
export function useBlockingHealth(pollMs = 0): { health: BlockingHealth | null; report: HealthReport; refresh: () => Promise<void> } {
  const [health, setHealth] = useState<BlockingHealth | null>(null);
  const autostartAcknowledged = useAppStore((s) => s.autostartAcknowledged);
  const remindersEnabled = useAppStore((s) => s.remindersEnabled);

  const refresh = useCallback(async () => {
    try {
      setHealth(await blocking.getHealth());
    } catch {
      /* keep the last known value */
    }
  }, []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    const id = pollMs ? setInterval(refresh, pollMs) : null;
    return () => { sub.remove(); if (id) clearInterval(id); };
  }, [refresh, pollMs]);

  const report = useMemo(() => evaluateHealth(blocking.kind, health, { autostartAcknowledged, remindersEnabled }), [health, autostartAcknowledged, remindersEnabled]);
  return { health, report, refresh };
}
