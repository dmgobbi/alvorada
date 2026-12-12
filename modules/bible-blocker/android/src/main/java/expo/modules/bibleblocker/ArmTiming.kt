package expo.modules.bibleblocker

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import java.util.Calendar
import java.util.Date

/**
 * Measures whether the morning lock armed on time, so the health check can ask for "Alarms & reminders" only when the
 * inexact alarm was actually late (src/lib/health.ts, LATE_ARM_MINUTES).
 *
 * Once a day, on the watchdog's first tick inside the lock window, it records how long the phone was in use before
 * the lock armed: from the first app resume at or after the planned start (UsageStats) to now. A phone left asleep
 * past the start is not "late" (nobody could open a blocked app), which is why the clock starts at the first use and
 * not at the planned time. Days whose lock was set up or moved after that day's start are not measured.
 */
object ArmTiming {
  private const val PREFS = "bibleblocker"
  private const val RECENT_DAYS = 3

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** Called by BlockState.save whenever the lock is turned on, moved or its apps go from none to some. */
  fun markConfigured(c: Context, now: Long = System.currentTimeMillis()) {
    prefs(c).edit().putLong("startSetAt", now).apply()
  }

  fun recordIfFirst(c: Context, now: Long = System.currentTimeMillis()) {
    val p = prefs(c)
    val day = BlockState.today(Date(now))
    if (p.getString("armDay", null) == day) return
    val planned = plannedStart(BlockState.start(c), now)
    val setAt = p.getLong("startSetAt", 0L)
    val late = if (setAt in 1 until planned && now >= planned) {
      val firstUse = firstUseSince(c, planned, now) ?: now
      ((now - firstUse).coerceAtLeast(0L) / 60_000L).toInt()
    } else -1
    p.edit().putString("armDay", day).putInt("armLate", late).putLong("armAt", now).apply()
  }

  /** Lateness of the most recent measured day within RECENT_DAYS, or null. */
  fun recentLateMinutes(c: Context, now: Long = System.currentTimeMillis()): Int? {
    val p = prefs(c)
    val at = p.getLong("armAt", 0L)
    val late = p.getInt("armLate", -1)
    if (at <= 0L || late < 0 || now - at > RECENT_DAYS * 24 * 60 * 60_000L) return null
    return late
  }

  private fun plannedStart(startMinutes: Int, now: Long): Long {
    val cal = Calendar.getInstance().apply {
      timeInMillis = now
      set(Calendar.HOUR_OF_DAY, startMinutes / 60); set(Calendar.MINUTE, startMinutes % 60)
      set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }
    return cal.timeInMillis
  }

  /** First ACTIVITY_RESUMED of any app in [from, to], or null (no use, or no Usage Access). */
  private fun firstUseSince(c: Context, from: Long, to: Long): Long? {
    if (!Health.hasUsageAccess(c)) return null
    return try {
      val usm = c.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val events = usm.queryEvents(from, to) ?: return null
      val e = UsageEvents.Event()
      while (events.hasNextEvent()) {
        events.getNextEvent(e)
        if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED) return e.timeStamp
      }
      null
    } catch (e: Exception) {
      null
    }
  }
}
