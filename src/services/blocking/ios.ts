import type { IosNative } from '../../../modules/bible-blocker';
import type { BlockingService } from './types';

/** iOS adapter: Screen Time (Family Controls) behind the typed native module passed in. */
export function createIosBlocking(native: IosNative): BlockingService {
  return {
    kind: 'ios',
    pickerKind: 'native',
    requiredPermissions: () => ['familyControls'],
    optionalPermissions: () => [],
    installInfo: async () => ({ sdk: 0, installer: null, packageSource: null }),
    isPermissionGranted: async () => native.getAuthorizationStatus() === 'approved',
    async requestPermission() {
      await native.requestAuthorization();
    },
    async getHealth() {
      return {
        usage: true, overlay: true, exactAlarm: true, battery: true, notifications: true, watchdog: true,
        familyControls: native.getAuthorizationStatus() === 'approved', xiaomi: false, backgroundPopups: null, armLateMinutes: null, sdk: 0,
      };
    },
    openSetting: async () => false,
    markCompleted: async (day) => native.markCompleted(day),
    reset: async () => native.reset(),
    listApps: async () => [],
    async pickNative() {
      const s = await native.presentPicker();
      return { ids: [], count: s.count };
    },
    async syncWidget(w) {
      if (w) native.updateWidget(JSON.stringify(w));
      else native.clearWidget();
    },
    // WidgetKit cannot be placed programmatically, and asking which widgets exist needs an async round trip we skip.
    widgetInfo: async () => ({ supported: true, placed: false, canPin: false }),
    pinWidget: async () => false,
    async sync(c) {
      native.configure({
        enabled: c.enabled && c.selection.count > 0,
        startMinutes: c.startMinutes,
        durationMinutes: c.durationMinutes,
        completedDay: c.completedDay,
        title: c.strings.title,
        body: c.strings.body,
      });
    },
  };
}
