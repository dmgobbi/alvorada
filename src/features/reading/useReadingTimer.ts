import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { initialTimer, tick, type TimerState } from '@/lib/timer';

/**
 * Counts reading time. Only advances while the app is in the foreground and `enabled`.
 * `onFlush` receives whole-second deltas every few seconds and on unmount so progress survives leaving.
 */
export function useReadingTimer({ startSeconds, enabled, onFlush }: { startSeconds: number; enabled: boolean; onFlush: (deltaSeconds: number) => void }) {
  const state = useRef<TimerState>(initialTimer(startSeconds * 1000));
  const flushed = useRef(startSeconds);
  const [seconds, setSeconds] = useState(startSeconds);
  const active = useRef(AppState.currentState === 'active');
  const flush = useRef(onFlush);
  useEffect(() => { flush.current = onFlush; });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { active.current = s === 'active'; });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      state.current = tick(state.current, Date.now(), enabled && active.current);
      const secs = Math.floor(state.current.elapsedMs / 1000);
      setSeconds((p) => (p === secs ? p : secs));
      if (secs - flushed.current >= 5) { flush.current(secs - flushed.current); flushed.current = secs; }
    }, 250);
    return () => {
      clearInterval(id);
      const secs = Math.floor(state.current.elapsedMs / 1000);
      if (secs > flushed.current) { flush.current(secs - flushed.current); flushed.current = secs; }
    };
  }, [enabled]);

  return seconds;
}
