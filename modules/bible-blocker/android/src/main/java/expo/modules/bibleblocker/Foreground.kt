package expo.modules.bibleblocker

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context

/** One-shot read of the app in front (last ACTIVITY_RESUMED in the past minute), for the shield's re-assert check. */
object Foreground {
  fun current(c: Context, lookbackMs: Long = 60_000L): String? {
    if (!Health.hasUsageAccess(c)) return null
    return try {
      val usm = c.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val end = System.currentTimeMillis()
      val events = usm.queryEvents(end - lookbackMs, end) ?: return null
      val e = UsageEvents.Event()
      var last: String? = null
      while (events.hasNextEvent()) {
        events.getNextEvent(e)
        if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED) last = e.packageName
      }
      last
    } catch (e: Exception) {
      null
    }
  }
}
