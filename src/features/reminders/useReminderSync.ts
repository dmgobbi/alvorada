import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAppStore } from '@/store/useAppStore';
import { syncReminder } from '@/services/notifications';
import { useLang } from '@/i18n/useT';

/** Re-plans the dated morning (and evening) reminders on change and whenever the app comes back to the foreground. */
export function useReminderSync() {
  const lang = useLang();
  const hydrated = useAppStore((s) => s.hydrated);
  const onboarded = useAppStore((s) => s.onboarded);
  const remindersEnabled = useAppStore((s) => s.remindersEnabled);
  const startMinutes = useAppStore((s) => s.startMinutes);
  const completedDay = useAppStore((s) => s.completedDay);
  const eveningEnabled = useAppStore((s) => s.evening.enabled);
  const eveningMinutes = useAppStore((s) => s.evening.minutes);

  useEffect(() => {
    if (!hydrated || !onboarded) return;
    const push = () => syncReminder({
      enabled: remindersEnabled, startMinutes, completedDay, evening: { enabled: eveningEnabled, minutes: eveningMinutes },
    }).catch(() => {});
    push();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && push());
    return () => sub.remove();
  }, [hydrated, onboarded, remindersEnabled, startMinutes, completedDay, eveningEnabled, eveningMinutes, lang]);
}
