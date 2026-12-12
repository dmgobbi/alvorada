import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Current Date, refreshed every 30s and when the app returns to the foreground. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setNow(new Date()));
    return () => { clearInterval(id); sub.remove(); };
  }, []);
  return now;
}
