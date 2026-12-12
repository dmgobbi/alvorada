import { useLockSync } from '@/features/lock/useLockSync';
import { useReminderSync } from '@/features/reminders/useReminderSync';
import { useWidgetSync } from '@/features/widget/useWidgetSync';

/** Keeps the OS in step with the store (native lock, reminders, widget). Mounted once in the root layout. */
export function useSideEffects() {
  useLockSync();
  useReminderSync();
  useWidgetSync();
}
