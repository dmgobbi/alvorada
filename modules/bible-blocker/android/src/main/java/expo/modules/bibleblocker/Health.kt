package expo.modules.bibleblocker

import android.app.AppOpsManager
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings

/** Permission and OEM-restriction checks plus the settings deep links used by the permissions and reliability screens. */
object Health {
  @Suppress("DEPRECATION")
  fun hasUsageAccess(c: Context): Boolean {
    val ops = c.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.packageName)
    } else {
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  fun canDrawOverlays(c: Context): Boolean = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(c)

  fun canScheduleExactAlarms(c: Context): Boolean = LockAlarm.canScheduleExact(c)

  /**
   * Where the APK came from. Android 13+ greys out Usage access ("restricted setting") for apps not installed by an
   * app store until the user allows it in App info; JS shows a guide (lib/permissions.needsRestrictedGuide).
   */
  fun installInfo(c: Context): Map<String, Any?> {
    var installer: String? = null
    var source: Int? = null
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        val info = c.packageManager.getInstallSourceInfo(c.packageName)
        installer = info.installingPackageName
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) source = info.packageSource
      } else {
        @Suppress("DEPRECATION")
        installer = c.packageManager.getInstallerPackageName(c.packageName)
      }
    } catch (e: Exception) { /* unknown source: treated as sideloaded */ }
    return mapOf("sdk" to Build.VERSION.SDK_INT, "installer" to installer, "packageSource" to source)
  }

  fun isBatteryExempt(c: Context): Boolean =
    (c.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(c.packageName)

  fun notificationsEnabled(c: Context): Boolean =
    (c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).areNotificationsEnabled()

  fun isXiaomiFamily(): Boolean {
    val m = (Build.MANUFACTURER + " " + Build.BRAND).lowercase()
    return m.contains("xiaomi") || m.contains("redmi") || m.contains("poco") || m.contains("blackshark")
  }

  /**
   * MIUI / HyperOS "Display pop-up windows while running in the background" (private app-op 10021). Read by reflection
   * because it is not public API; null when it cannot be read (not Xiaomi, or the ROM hides it).
   */
  fun miuiBackgroundPopups(c: Context): Boolean? {
    if (!isXiaomiFamily()) return null
    return try {
      val ops = c.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      val m = AppOpsManager::class.java.getMethod("checkOpNoThrow", Int::class.javaPrimitiveType, Int::class.javaPrimitiveType, String::class.java)
      (m.invoke(ops, 10021, Process.myUid(), c.packageName) as Int) == AppOpsManager.MODE_ALLOWED
    } catch (e: Exception) {
      null
    }
  }

  fun snapshot(c: Context): Map<String, Any?> = mapOf(
    "usage" to hasUsageAccess(c),
    "overlay" to canDrawOverlays(c),
    "exactAlarm" to canScheduleExactAlarms(c),
    "battery" to isBatteryExempt(c),
    "notifications" to notificationsEnabled(c),
    "watchdog" to Watchdog.isRunning(c),
    "xiaomi" to isXiaomiFamily(),
    "backgroundPopups" to miuiBackgroundPopups(c),
    "armLateMinutes" to ArmTiming.recentLateMinutes(c),
    "manufacturer" to Build.MANUFACTURER,
    "sdk" to Build.VERSION.SDK_INT,
  )

  private fun start(c: Context, vararg intents: Intent): Boolean {
    for (i in intents) {
      try {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        c.startActivity(i)
        return true
      } catch (e: Exception) { /* try the next candidate */ }
    }
    return false
  }

  private fun pkgUri(c: Context) = Uri.parse("package:" + c.packageName)
  private fun details(c: Context) = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri(c))

  fun openAppDetails(c: Context) = start(c, details(c))

  /** Usage access list. Some ROMs accept a package: uri and jump straight to our row; the plain list is the fallback. */
  fun openUsageAccess(c: Context): Boolean =
    start(c, Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, pkgUri(c)), Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS), details(c))

  fun openOverlay(c: Context): Boolean =
    start(c, Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, pkgUri(c)), Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION), details(c))

  fun openExactAlarm(c: Context): Boolean =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) start(c, Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkgUri(c)), details(c))
    else openAppDetails(c)

  /** Per-app battery policy. On HyperOS/MIUI "No restrictions" lives in the Powerkeeper screen; elsewhere the standard list. */
  fun openBatterySettings(c: Context): Boolean {
    val miui = Intent().apply {
      component = ComponentName("com.miui.powerkeeper", "com.miui.powerkeeper.ui.HiddenAppsConfigActivity")
      putExtra("package_name", c.packageName)
      putExtra("package_label", "Alvorada")
    }
    return start(c, *(if (isXiaomiFamily()) arrayOf(miui) else emptyArray()), Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS), details(c))
  }

  /** MIUI/HyperOS app permission editor: "Display pop-up windows while running in the background", "Autostart" on some builds. */
  fun openMiuiPermissions(c: Context): Boolean {
    val editor = Intent("miui.intent.action.APP_PERM_EDITOR").apply {
      setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
      putExtra("extra_pkgname", c.packageName)
    }
    val editorOld = Intent("miui.intent.action.APP_PERM_EDITOR").apply {
      setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.AppPermissionsEditorActivity")
      putExtra("extra_pkgname", c.packageName)
    }
    return start(c, editor, editorOld, details(c))
  }

  /** Xiaomi "Autostart" list; cannot be queried, only opened. Falls back to the permission editor, then app info. */
  fun openAutostartSettings(c: Context): Boolean {
    val autostart = Intent().apply { component = ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity") }
    return start(c, autostart) || openMiuiPermissions(c)
  }

  fun openNotificationSettings(c: Context): Boolean =
    start(c, Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.packageName), details(c))
}
