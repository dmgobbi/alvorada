import { createAndroidBlocking } from '@/services/blocking/android';
import { createIosBlocking } from '@/services/blocking/ios';
import type { AndroidNative, IosNative } from '../modules/bible-blocker';
import type { BlockingConfig } from '@/services/blocking/types';

const config = (over: Partial<BlockingConfig> = {}): BlockingConfig => ({
  enabled: true, startMinutes: 390, durationMinutes: 5, completedDay: null,
  selection: { ids: ['com.instagram.android', 'com.zhiliaoapp.musically'], count: 2 },
  strings: { title: 'T', body: 'B', readLabel: 'R', homeLabel: 'H', notifTitle: 'NT', notifBody: 'NB', canWait: '%s CW', verse: 'V', verseRef: 'VR' },
  ...over,
});

function fakeAndroid(over: Partial<AndroidNative> = {}): AndroidNative & { calls: string[]; configured: Record<string, unknown>[] } {
  const calls: string[] = [];
  const configured: Record<string, unknown>[] = [];
  const base: AndroidNative = {
    hasUsageAccess: () => false, canDrawOverlays: () => true, canScheduleExactAlarms: () => false,
    openUsageAccessSettings: () => { calls.push('usage'); return true; },
    openOverlaySettings: () => { calls.push('overlay'); return true; },
    openExactAlarmSettings: () => { calls.push('exactAlarm'); return true; },
    openMiuiPermissions: () => { calls.push('popups'); return true; },
    openBatterySettings: () => { calls.push('battery'); return true; },
    openAutostartSettings: () => { calls.push('autostart'); return true; },
    openNotificationSettings: () => { calls.push('notifications'); return true; },
    openAppDetails: () => { calls.push('appDetails'); return true; },
    getHealth: () => ({ usage: false, overlay: true, exactAlarm: false, battery: false, notifications: true, watchdog: true, xiaomi: true, backgroundPopups: null, sdk: 34 }),
    listInstalledApps: async () => [{ id: 'a', label: 'A', icon: 'data:image/png;base64,xx' }],
    markCompleted: (d) => { calls.push('completed:' + d); return true; },
    reset: () => { calls.push('reset'); },
    configure: (c) => { configured.push(c); },
    updateWidget: (json) => { calls.push('widget:' + json.length); },
    clearWidget: () => { calls.push('widget:clear'); },
    widgetCount: () => 0,
    canPinWidget: () => true,
    requestPinWidget: () => { calls.push('pin'); return true; },
    getInstallInfo: () => ({ sdk: 34, installer: 'com.google.android.packageinstaller', packageSource: 3 }),
  };
  return Object.assign({ ...base, ...over }, { calls, configured });
}

describe('Android blocking adapter', () => {
  it('requires only usage access and display over other apps, and no accessibility service', async () => {
    const svc = createAndroidBlocking(fakeAndroid());
    expect(svc.kind).toBe('android');
    expect(svc.requiredPermissions()).toEqual(['usage', 'overlay']);
    expect(await svc.isPermissionGranted('usage')).toBe(false);
    expect(await svc.isPermissionGranted('overlay')).toBe(true);
    expect(await svc.isPermissionGranted('exactAlarm')).toBe(false);
    expect(await svc.isPermissionGranted('familyControls')).toBe(true);
  });

  it('keeps exact alarm, Xiaomi pop-ups and battery as reliability helpers', async () => {
    expect(createAndroidBlocking(fakeAndroid()).optionalPermissions()).toEqual(['exactAlarm', 'popups', 'battery']);
    const plain = fakeAndroid({ getHealth: () => ({ ...fakeAndroid().getHealth(), xiaomi: false }) });
    expect(createAndroidBlocking(plain).optionalPermissions()).toEqual(['exactAlarm', 'battery']);
    // unreadable pop-up state is never reported as granted
    expect(await createAndroidBlocking(fakeAndroid()).isPermissionGranted('popups')).toBe(false);
  });

  it('reports the install source, and degrades to unknown when the native call fails', async () => {
    expect(await createAndroidBlocking(fakeAndroid()).installInfo()).toEqual({ sdk: 34, installer: 'com.google.android.packageinstaller', packageSource: 3 });
    const old = fakeAndroid({ getInstallInfo: () => { throw new Error('older build'); } });
    expect(await createAndroidBlocking(old).installInfo()).toEqual({ sdk: 34, installer: null, packageSource: null });
  });

  it('passes the measured late arm through, null when the native side has none', async () => {
    expect((await createAndroidBlocking(fakeAndroid()).getHealth()).armLateMinutes).toBeNull();
    const late = fakeAndroid({ getHealth: () => ({ ...fakeAndroid().getHealth(), armLateMinutes: 22 }) });
    expect((await createAndroidBlocking(late).getHealth()).armLateMinutes).toBe(22);
  });

  it('requesting a permission opens the matching settings page', async () => {
    const n = fakeAndroid();
    const svc = createAndroidBlocking(n);
    for (const id of ['usage', 'overlay', 'exactAlarm', 'popups', 'battery'] as const) await svc.requestPermission(id);
    expect(n.calls).toEqual(['usage', 'overlay', 'exactAlarm', 'popups', 'battery']);
  });

  it('maps the native health snapshot and reports iOS-only fields as granted', async () => {
    const h = await createAndroidBlocking(fakeAndroid()).getHealth();
    expect(h).toEqual({ usage: false, overlay: true, exactAlarm: false, battery: false, notifications: true, watchdog: true, familyControls: true, xiaomi: true, backgroundPopups: null, armLateMinutes: null, sdk: 34 });
  });

  it.each(['usage', 'overlay', 'exactAlarm', 'popups', 'battery', 'autostart', 'notifications', 'appDetails'] as const)('openSetting(%s) reaches the native page', async (target) => {
    const n = fakeAndroid();
    expect(await createAndroidBlocking(n).openSetting(target)).toBe(true);
    expect(n.calls).toEqual([target]);
  });

  it('openSetting reports false when the OEM page cannot be opened', async () => {
    const svc = createAndroidBlocking(fakeAndroid({ openAutostartSettings: () => false }));
    expect(await svc.openSetting('autostart')).toBe(false);
  });

  it('syncs the full lock state, with notification strings', async () => {
    const n = fakeAndroid();
    await createAndroidBlocking(n).sync(config({ completedDay: '2026-03-10' }));
    expect(n.configured).toEqual([{
      enabled: true, startMinutes: 390, durationMinutes: 5, completedDay: '2026-03-10',
      packages: ['com.instagram.android', 'com.zhiliaoapp.musically'],
      title: 'T', body: 'B', readLabel: 'R', homeLabel: 'H', notifTitle: 'NT', notifBody: 'NB', canWait: '%s CW', verse: 'V', verseRef: 'VR',
    }]);
  });

  it('is never enabled without packages, even if the user switched blocking on', async () => {
    const n = fakeAndroid();
    await createAndroidBlocking(n).sync(config({ selection: { ids: [], count: 0 } }));
    expect(n.configured[0].enabled).toBe(false);
  });

  it('forwards markCompleted and lists installed apps', async () => {
    const n = fakeAndroid();
    const svc = createAndroidBlocking(n);
    await svc.markCompleted('2026-03-10');
    expect(n.calls).toEqual(['completed:2026-03-10']);
    expect(await svc.listApps()).toEqual([{ id: 'a', label: 'A', icon: 'data:image/png;base64,xx' }]);
    expect(svc.pickerKind).toBe('list');
    expect(await svc.pickNative()).toBeNull();
  });
});

function fakeIos(over: Partial<IosNative> = {}): IosNative & { calls: string[]; configured: Record<string, unknown>[] } {
  const calls: string[] = [];
  const configured: Record<string, unknown>[] = [];
  const base: IosNative = {
    getAuthorizationStatus: () => 'approved',
    requestAuthorization: async () => { calls.push('auth'); return 'approved'; },
    presentPicker: async () => ({ apps: 2, categories: 1, domains: 0, count: 3 }),
    markCompleted: (d) => { calls.push('completed:' + d); },
    configure: (c) => { configured.push(c); },
    reset: () => { calls.push('reset'); },
    updateWidget: (json) => { calls.push('widget:' + JSON.parse(json).streak); },
    clearWidget: () => { calls.push('widget:clear'); },
  };
  return Object.assign({ ...base, ...over }, { calls, configured });
}

describe('iOS blocking adapter', () => {
  it('depends only on Family Controls', async () => {
    const approved = createIosBlocking(fakeIos());
    expect(approved.requiredPermissions()).toEqual(['familyControls']);
    expect(await approved.isPermissionGranted('familyControls')).toBe(true);
    const denied = createIosBlocking(fakeIos({ getAuthorizationStatus: () => 'denied' }));
    expect(await denied.isPermissionGranted('familyControls')).toBe(false);
    expect((await denied.getHealth()).familyControls).toBe(false);
  });

  it('requests authorization through the native module', async () => {
    const n = fakeIos();
    await createIosBlocking(n).requestPermission('familyControls');
    expect(n.calls).toEqual(['auth']);
  });

  it('uses the system picker and reports only a count', async () => {
    const svc = createIosBlocking(fakeIos());
    expect(svc.pickerKind).toBe('native');
    expect(await svc.pickNative()).toEqual({ ids: [], count: 3 });
    expect(await svc.listApps()).toEqual([]);
  });

  it('syncs enabled only when something is selected', async () => {
    const n = fakeIos();
    const svc = createIosBlocking(n);
    await svc.sync(config({ selection: { ids: [], count: 3 } }));
    await svc.sync(config({ selection: { ids: [], count: 0 } }));
    expect(n.configured.map((c) => c.enabled)).toEqual([true, false]);
    expect(n.configured[0]).toMatchObject({ startMinutes: 390, title: 'T', body: 'B' });
  });

  it('has no OEM settings pages and forwards markCompleted', async () => {
    const n = fakeIos();
    const svc = createIosBlocking(n);
    expect(await svc.openSetting('battery')).toBe(false);
    await svc.markCompleted('2026-03-10');
    expect(n.calls).toEqual(['completed:2026-03-10']);
  });
});

describe('widget through the blocking seam', () => {
  const payload = { verses: [], streak: 4, lastReadDay: '2026-03-10', bank: 2, labels: { read: 'Ler', done: 'Feito', at: 'Às %s', dayOne: 'dia', dayOther: 'dias' } };
  it('Android writes JSON, clears, reports placement and pins through the launcher', async () => {
    const n = fakeAndroid({ widgetCount: () => 1 });
    const svc = createAndroidBlocking(n);
    await svc.syncWidget(payload);
    await svc.syncWidget(null);
    expect(await svc.widgetInfo()).toEqual({ supported: true, placed: true, canPin: true });
    expect(await svc.pinWidget()).toBe(true);
    expect(n.calls[0]).toMatch(/^widget:\d+$/);
    expect(n.calls.slice(1)).toEqual(['widget:clear', 'pin']);
  });
  it('iOS writes the same JSON and cannot pin programmatically', async () => {
    const n = fakeIos();
    const svc = createIosBlocking(n);
    await svc.syncWidget(payload);
    expect(n.calls).toEqual(['widget:4']);
    expect(await svc.pinWidget()).toBe(false);
  });
});
