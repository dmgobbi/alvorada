import type { AndroidNative } from '../../../modules/bible-blocker';
import type { BlockingService, PermissionId, SettingsTarget } from './types';

/**
 * Android adapter: a usage-stats watchdog that raises the read-first screen over a blocked app, re-armed by a daily
 * alarm (exact when "Alarms & reminders" is on, otherwise an inexact alarm plus a 10-minute window that fires as soon
 * as the phone wakes). No Accessibility service (Android 13+ hides it for sideloaded apps, and the job does not need it).
 * Onboarding asks only for usage and overlay; everything else is a Reliability item.
 */
export function createAndroidBlocking(native: AndroidNative): BlockingService {
  const settings: Record<SettingsTarget, () => boolean> = {
    usage: () => native.openUsageAccessSettings(),
    overlay: () => native.openOverlaySettings(),
    exactAlarm: () => native.openExactAlarmSettings(),
    battery: () => native.openBatterySettings(),
    autostart: () => native.openAutostartSettings(),
    popups: () => native.openMiuiPermissions(),
    notifications: () => native.openNotificationSettings(),
    appDetails: () => native.openAppDetails(),
  };
  const granted: Partial<Record<PermissionId, () => boolean>> = {
    usage: () => native.hasUsageAccess(),
    overlay: () => native.canDrawOverlays(),
    exactAlarm: () => native.canScheduleExactAlarms(),
    battery: () => native.getHealth().battery,
    popups: () => native.getHealth().backgroundPopups === true,
  };

  return {
    kind: 'android',
    pickerKind: 'list',
    requiredPermissions: () => ['usage', 'overlay'],
    optionalPermissions: () => (native.getHealth().xiaomi ? ['exactAlarm', 'popups', 'battery'] : ['exactAlarm', 'battery']),
    async installInfo() {
      try {
        const i = native.getInstallInfo();
        return { sdk: i.sdk, installer: i.installer ?? null, packageSource: i.packageSource ?? null };
      } catch {
        return { sdk: native.getHealth().sdk, installer: null, packageSource: null };
      }
    },
    async isPermissionGranted(id) {
      return granted[id]?.() ?? true;
    },
    async requestPermission(id) {
      if (id !== 'familyControls') settings[id]();
    },
    async getHealth() {
      const h = native.getHealth();
      return { ...h, armLateMinutes: h.armLateMinutes ?? null, familyControls: true };
    },
    async openSetting(target) {
      return settings[target]();
    },
    markCompleted: async (day) => { native.markCompleted(day); },
    reset: async () => native.reset(),
    listApps: () => native.listInstalledApps(),
    pickNative: async () => null,
    async syncWidget(w) {
      if (w) native.updateWidget(JSON.stringify(w));
      else native.clearWidget();
    },
    widgetInfo: async () => ({ supported: true, placed: native.widgetCount() > 0, canPin: native.canPinWidget() }),
    pinWidget: async () => native.requestPinWidget(),
    async sync(c) {
      native.configure({
        enabled: c.enabled && c.selection.ids.length > 0,
        startMinutes: c.startMinutes,
        durationMinutes: c.durationMinutes,
        completedDay: c.completedDay,
        packages: c.selection.ids,
        ...c.strings,
      });
    },
  };
}
