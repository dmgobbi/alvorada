import type { DayKey } from '@/lib/dates';
import type { WidgetVerse } from '@/lib/widget';

/**
 * Android needs two plain Settings toggles: usage (which app is open) and overlay (show the read-first screen over it).
 * exactAlarm (re-lock to the minute), popups (Xiaomi "pop-ups in background") and battery ("No restrictions") are
 * reliability helpers, listed in Ajustes → Confiabilidade do bloqueio and surfaced only after a measured failure.
 */
export type PermissionId = 'familyControls' | 'usage' | 'overlay' | 'exactAlarm' | 'popups' | 'battery';

/** Snapshot of everything the lock depends on. Fields a platform does not have are reported as true. */
export type BlockingHealth = {
  usage: boolean;
  overlay: boolean;
  exactAlarm: boolean;
  /** exempt from battery optimisation ("No restrictions" on HyperOS) */
  battery: boolean;
  notifications: boolean;
  /** foreground watchdog ticked recently */
  watchdog: boolean;
  familyControls: boolean;
  xiaomi: boolean;
  /** Xiaomi "Display pop-up windows while running in the background"; null when it cannot be read */
  backgroundPopups: boolean | null;
  /**
   * Minutes the lock armed after the planned start, on the most recent day it was measured (within the last 3 days),
   * counted from the first use of the phone after the start. null when not measured (no lock yet, set up after the
   * start, or Android without the numbers).
   */
  armLateMinutes: number | null;
  sdk: number;
};

/** Where the app came from: Android 13+ blocks restricted settings (Usage access) for apps not from an app store. */
export type InstallInfo = {
  sdk: number;
  /** installingPackageName (API 30+): com.android.vending for Google Play; null for adb or unknown */
  installer: string | null;
  /** PackageInstaller.PACKAGE_SOURCE_* on API 33+, else null */
  packageSource: number | null;
};

export type SettingsTarget = 'usage' | 'overlay' | 'exactAlarm' | 'battery' | 'autostart' | 'popups' | 'notifications' | 'appDetails';

export type InstalledApp = { id: string; label: string; icon?: string };

/** What the user chose to block. Android: package names. iOS: opaque tokens live natively, only a count is known. */
export type BlockedSelection = { ids: string[]; count: number };

export type BlockingConfig = {
  enabled: boolean;
  startMinutes: number;
  durationMinutes: number;
  completedDay: DayKey | null;
  selection: BlockedSelection;
  strings: {
    title: string; body: string; readLabel: string; homeLabel: string; notifTitle: string; notifBody: string;
    /** "%s pode esperar." with %s for the blocked app's label (lib/blockScreen.canWaitLine) */
    canWait: string;
    /** one short verse from today's planned chapter (or the morning fallback) and its reference */
    verse: string; verseRef: string;
  };
};

/** What the home-screen widget shows. The native side derives the lock word (read / done / at time) itself. */
export type WidgetPayload = {
  verses: WidgetVerse[];
  streak: number;
  lastReadDay: DayKey | null;
  /** streak pauses left, so the widget knows how long a stored streak survives without the app */
  bank: number;
  labels: { read: string; done: string; /** "Às %s" */ at: string; dayOne: string; dayOther: string };
};

export type WidgetInfo = { supported: boolean; placed: boolean; canPin: boolean };

export interface BlockingService {
  readonly kind: 'ios' | 'android' | 'mock';
  /** 'native' = the OS shows its own picker (iOS); 'list' = we render a list from listApps(). */
  readonly pickerKind: 'native' | 'list';
  /** Permissions that must be granted for blocking to work, in the order they should be explained. */
  requiredPermissions(): PermissionId[];
  /** Helpful but never required (OEM survival): Reliability only, never in onboarding. */
  optionalPermissions(): PermissionId[];
  /** Install source, for the Restricted Settings guide (lib/permissions.needsRestrictedGuide). */
  installInfo(): Promise<InstallInfo>;
  isPermissionGranted(id: PermissionId): Promise<boolean>;
  /** Triggers the OS prompt or opens the right settings page. Re-check with isPermissionGranted after. */
  requestPermission(id: PermissionId): Promise<void>;
  listApps(): Promise<InstalledApp[]>;
  pickNative(): Promise<BlockedSelection | null>;
  /** Current state of every dependency; cheap, safe to call on every app open. */
  getHealth(): Promise<BlockingHealth>;
  /** Deep-links to the relevant system settings page (falls back to app info). Resolves false when nothing could be opened. */
  openSetting(target: SettingsTarget): Promise<boolean>;
  /** Lift today's lock immediately and natively (survives the app being killed right after reading). */
  markCompleted(day: DayKey): Promise<void>;
  /** Forget everything native: lock config, blocked apps, widget data, App Group state. Used by "Apagar dados do app". */
  reset(): Promise<void>;
  /** Idempotent: push the full desired state to the platform. */
  sync(config: BlockingConfig): Promise<void>;
  /** Home-screen widget (lives in the same native module and App Group as the lock). null clears it. */
  syncWidget(payload: WidgetPayload | null): Promise<void>;
  widgetInfo(): Promise<WidgetInfo>;
  /** Asks the launcher to add the widget; resolves false when it cannot. */
  pinWidget(): Promise<boolean>;
}
