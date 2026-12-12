package expo.modules.bibleblocker

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import java.util.Calendar

/**
 * Re-arms the lock on time with the app closed: an alarm at the next lock start or midnight (whichever is first;
 * Detector.minutesToNextWake). The receiver re-renders the widget and calls Watchdog.ensure, which starts the
 * foreground watchdog when the lock window is open and schedules the next alarm.
 *
 * With "Alarms & reminders" it is one exact alarm. Without it (the default on Android 14+, and no longer asked in
 * onboarding) it is two inexact ones at the same time:
 * - setAndAllowWhileIdle, which may run during Doze but can drift (capped at an hour on Android 12+);
 * - setWindow with a 10-minute window, which does not run during Doze but is delivered as soon as the phone leaves it,
 *   that is when the screen turns on, and within 10 minutes while the phone is awake.
 * So the lock is armed before the first use of the morning in the normal case. The watchdog's background start is
 * allowed by "Display over other apps" (the 1 px overlay path on Android 15). ArmTiming measures it; the health check
 * asks for exact alarms only after a measured late day.
 */
object LockAlarm {
  private const val REQUEST = 4102
  private const val REQUEST_WINDOW = 4103
  private const val WINDOW_MS = 10 * 60_000L

  private fun pending(c: Context, request: Int = REQUEST): PendingIntent =
    PendingIntent.getBroadcast(c, request, Intent(c, LockAlarmReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

  fun canScheduleExact(c: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S || (c.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()

  fun schedule(c: Context) {
    val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pi = pending(c)
    val window = pending(c, REQUEST_WINDOW)
    if (!BlockState.isEnabled(c)) { am.cancel(pi); am.cancel(window); return }
    val cal = Calendar.getInstance()
    val nowMinutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
    cal.set(Calendar.SECOND, 0); cal.set(Calendar.MILLISECOND, 0)
    cal.add(Calendar.MINUTE, Detector.minutesToNextWake(nowMinutes, BlockState.start(c)))
    val at = cal.timeInMillis
    try {
      if (canScheduleExact(c)) {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        am.cancel(window)
        return
      }
    } catch (e: SecurityException) { /* revoked between the check and the call: inexact below */ }
    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    am.setWindow(AlarmManager.RTC_WAKEUP, at, WINDOW_MS, window)
  }

  fun cancel(c: Context) {
    val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    am.cancel(pending(c))
    am.cancel(pending(c, REQUEST_WINDOW))
  }
}

class LockAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    WidgetState.refreshIfStale(context)
    Watchdog.ensure(context)
  }
}
