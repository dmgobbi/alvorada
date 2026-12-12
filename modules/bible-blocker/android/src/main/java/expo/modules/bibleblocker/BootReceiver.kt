package expo.modules.bibleblocker

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Re-arms the lock (next alarm + watchdog if the window is open) after reboot, app update, MIUI's "quick boot", a
 * clock or time-zone change, and when "Alarms & reminders" is granted. Lock config lives in SharedPreferences.
 */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    when (intent?.action) {
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED,
      "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED",
      "android.intent.action.QUICKBOOT_POWERON",
      "com.htc.intent.action.QUICKBOOT_POWERON" -> Watchdog.ensure(context)
    }
  }
}
