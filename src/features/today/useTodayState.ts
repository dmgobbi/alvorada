import { useAppStore, secondsToday } from '@/store/useAppStore';

/** The slice of the store the Today screen needs, subscribed field by field (no full-store re-renders). */
export function useTodayState() {
  const history = useAppStore((s) => s.history);
  const completedDay = useAppStore((s) => s.completedDay);
  const startMinutes = useAppStore((s) => s.startMinutes);
  const durationMinutes = useAppStore((s) => s.durationMinutes);
  const blockingEnabled = useAppStore((s) => s.blockingEnabled);
  const selectionCount = useAppStore((s) => s.selection.count);
  const planId = useAppStore((s) => s.planId);
  const cursor = useAppStore((s) => s.cursor);
  const name = useAppStore((s) => s.name);
  const today = useAppStore((s) => s.today);
  const frozen = useAppStore((s) => s.freezes.frozen);
  const freezeNotice = useAppStore((s) => s.freezeNotice);
  return { frozen, freezeNotice, history, completedDay, startMinutes, durationMinutes, blockingEnabled, selectionCount, planId, cursor, name, secondsToday: secondsToday({ today }) };
}
