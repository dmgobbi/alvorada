import { useEffect, useState } from 'react';
import { blocking, type WidgetInfo } from '@/services/blocking';
import { useAppStore } from '@/store/useAppStore';
import { totalDays } from '@/lib/streak';

/**
 * The one-time widget tip: after the first successful reading, only where a widget exists and is not placed yet.
 * Android can ask the launcher to place it; iOS gets the two-line how-to instead.
 */
export function useWidgetTip() {
  const done = useAppStore((s) => s.widgetTipDone);
  const readDays = useAppStore((s) => totalDays(s.history));
  const [info, setInfo] = useState<WidgetInfo | null>(null);
  useEffect(() => {
    if (done || readDays === 0) return;
    blocking.widgetInfo().then(setInfo).catch(() => {});
  }, [done, readDays]);

  const show = !done && readDays > 0 && !!info?.supported && !info.placed;
  const dismiss = () => useAppStore.getState().dismissWidgetTip();
  const add = async () => {
    if (await blocking.pinWidget().catch(() => false)) dismiss();
  };
  return { show, canPin: !!info?.canPin, add, dismiss };
}
