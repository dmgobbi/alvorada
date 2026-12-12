import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

/** What the Kotlin module exposes. Keep in sync with BibleBlockerModule.kt. */
export type AndroidNative = {
  /** Usage Access: see which app is in front. */
  hasUsageAccess(): boolean;
  /** Display over other apps: raise the read-first screen from the background. */
  canDrawOverlays(): boolean;
  /** Alarms & reminders: re-lock to the minute every day (always true below Android 12). Reliability only. */
  canScheduleExactAlarms(): boolean;
  /** Openers jump to our own row where the ROM allows it, else the list, else App info. */
  openUsageAccessSettings(): boolean;
  openOverlaySettings(): boolean;
  openExactAlarmSettings(): boolean;
  openBatterySettings(): boolean;
  openAutostartSettings(): boolean;
  /** MIUI / HyperOS permission editor ("Display pop-up windows while running in the background"). */
  openMiuiPermissions(): boolean;
  openNotificationSettings(): boolean;
  openAppDetails(): boolean;
  getHealth(): {
    usage: boolean; overlay: boolean; exactAlarm: boolean; battery: boolean; notifications: boolean; watchdog: boolean;
    xiaomi: boolean; /** null when the ROM does not expose it */ backgroundPopups: boolean | null; sdk: number;
    /** minutes the lock armed late on a recent day (see BlockState.armLateMinutes); null when not measured */
    armLateMinutes?: number | null;
  };
  /** Install source for the Restricted Settings guide: installingPackageName (API 30+), packageSource (API 33+). */
  getInstallInfo(): { sdk: number; installer: string | null; packageSource: number | null };
  listInstalledApps(): Promise<{ id: string; label: string; icon: string }[]>;
  /** Unlock for the rest of the day, natively and immediately. Only today is accepted; false when rejected. */
  markCompleted(day: string): boolean;
  /** "Apagar dados do app": clears lock config, blocked apps, widget and clock checkpoint; stops the watchdog. */
  reset(): void;
  /** Mirrors the whole lock state into native storage (idempotent). */
  configure(cfg: Record<string, unknown>): void;
  /** Home-screen widget data as JSON (src/lib/widget); re-renders placed widgets. */
  updateWidget(json: string): void;
  clearWidget(): void;
  widgetCount(): number;
  canPinWidget(): boolean;
  /** Asks the launcher to place the widget; false when the launcher cannot. */
  requestPinWidget(): boolean;
};

/** What the Swift module exposes. Keep in sync with BibleBlockerModule.swift. */
export type IosNative = {
  getAuthorizationStatus(): 'approved' | 'denied' | 'notDetermined';
  requestAuthorization(): Promise<'approved' | 'denied'>;
  presentPicker(): Promise<{ apps: number; categories: number; domains: number; count: number }>;
  markCompleted(day: string): void;
  configure(cfg: Record<string, unknown>): void;
  /** "Apagar dados do app": clears the shield, monitoring, the App Group (selection, lock state, widget). */
  reset(): void;
  /** Writes widget JSON to the App Group and reloads WidgetKit timelines. */
  updateWidget(json: string): void;
  clearWidget(): void;
};

/**
 * The linked native module for the running platform, or null in Expo Go, on web and in jest.
 * This is the only place that touches the raw module; everything else receives a typed AndroidNative / IosNative.
 */
export function loadNative(): { android: AndroidNative | null; ios: IosNative | null } {
  const raw = requireOptionalNativeModule<object>('BibleBlocker');
  return {
    android: raw && Platform.OS === 'android' ? (raw as AndroidNative) : null,
    ios: raw && Platform.OS === 'ios' ? (raw as IosNative) : null,
  };
}
