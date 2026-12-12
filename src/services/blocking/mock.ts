import type { BlockingService, InstalledApp, PermissionId } from './types';
import { i18n } from '@/i18n';

/**
 * Used on web, Expo Go and tests: behaves like a platform with every permission granted but blocks nothing.
 * With EXPO_PUBLIC_PREVIEW_PERMISSIONS=1 (web previews) it plays a sideloaded Android 14 instead: the two required
 * toggles start off, usage access stays greyed out (Restricted Settings) until App info has been opened once, and each
 * "Continue" grants one, so the permission screens and the Restricted Settings guide can be seen and tested.
 */
const preview = process.env.EXPO_PUBLIC_PREVIEW_PERMISSIONS === '1';
const granted = new Set<PermissionId>();
let restrictedLifted = false;

export const mockBlocking: BlockingService & { lastConfig: unknown } = {
  kind: 'mock',
  pickerKind: 'list',
  lastConfig: null,
  requiredPermissions: () => (preview ? ['usage', 'overlay'] : []),
  optionalPermissions: () => (preview ? ['exactAlarm', 'popups', 'battery'] : []),
  installInfo: async () => (preview ? { sdk: 34, installer: 'com.google.android.packageinstaller', packageSource: 3 } : { sdk: 0, installer: null, packageSource: null }),
  isPermissionGranted: async (id) => !preview || granted.has(id),
  requestPermission: async (id) => { if (id !== 'usage' || restrictedLifted) granted.add(id); },
  async listApps(): Promise<InstalledApp[]> {
    return String(i18n.t('mockApps')).split(',').map((label) => ({ id: `mock.${label.toLowerCase()}`, label }));
  },
  getHealth: async () => ({
    usage: true, overlay: true, exactAlarm: true, battery: true, notifications: true, watchdog: true, familyControls: true,
    xiaomi: false, backgroundPopups: null, armLateMinutes: null, sdk: 0,
  }),
  async openSetting(target) {
    if (preview && target === 'appDetails') { restrictedLifted = true; return true; }
    return false;
  },
  markCompleted: async () => undefined,
  reset: async () => undefined,
  pickNative: async () => null,
  syncWidget: async () => undefined,
  widgetInfo: async () => ({ supported: false, placed: false, canPin: false }),
  pinWidget: async () => false,
  async sync(config) {
    this.lastConfig = config;
  },
};
