import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { blocking, type PermissionId } from '@/services/blocking';

export type PermissionRow = { id: PermissionId; required: boolean; granted: boolean };

/**
 * Live state of the lock's permissions: the required ones in the order they are explained, then the optional OEM
 * helpers. Re-checked whenever the app comes back to the foreground (the user has just been in system Settings).
 */
export function usePermissions() {
  const required = useMemo(() => blocking.requiredPermissions(), []);
  const optional = useMemo(() => blocking.optionalPermissions(), []);
  const [granted, setGranted] = useState<Partial<Record<PermissionId, boolean>>>({});
  const [checked, setChecked] = useState(false);

  const refresh = useCallback(async () => {
    const ids = [...required, ...optional];
    const entries = await Promise.all(ids.map(async (id) => [id, await blocking.isPermissionGranted(id).catch(() => false)] as const));
    setGranted(Object.fromEntries(entries));
    setChecked(true);
  }, [required, optional]);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const rows: PermissionRow[] = [
    ...required.map((id) => ({ id, required: true, granted: !!granted[id] })),
    ...optional.map((id) => ({ id, required: false, granted: !!granted[id] })),
  ];
  const nextMissing = rows.find((r) => r.required && !r.granted)?.id ?? null;
  return { rows, allRequired: checked && nextMissing === null, nextMissing, checked, refresh };
}
