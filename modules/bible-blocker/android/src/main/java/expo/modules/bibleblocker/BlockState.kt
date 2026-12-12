package expo.modules.bibleblocker

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/** Config mirrored from JS into SharedPreferences so the service works with the app closed. */
object BlockState {
  private const val PREFS = "bibleblocker"

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun save(
    c: Context, enabled: Boolean, startMinutes: Int, completedDay: String?, packages: List<String>,
    title: String, body: String, readLabel: String, homeLabel: String, durationMinutes: Int,
    notifTitle: String = "Alvorada", notifBody: String = "",
    canWait: String = "", verse: String = "", verseRef: String = "",
  ) {
    // JS may only mirror a completion of the lock's current day; a stale or future day is dropped.
    val effective = today(BlockClock.now(c))
    val keepCompleted = completedDay != null && (completedDay == effective || completedDay == today(Date()))
    // ArmTiming only judges days whose lock already existed, unchanged, before that day's start
    val armed = enabled && packages.isNotEmpty()
    if (armed && (!isEnabled(c) || start(c) != startMinutes || prefs(c).getLong("startSetAt", 0L) == 0L)) ArmTiming.markConfigured(c)
    prefs(c).edit()
      .putBoolean("enabled", enabled)
      .putInt("start", startMinutes)
      .putString("completedDay", if (keepCompleted) effective else null)
      .putStringSet("packages", packages.toSet())
      .putString("title", title).putString("body", body)
      .putString("read", readLabel).putString("home", homeLabel)
      .putInt("duration", durationMinutes)
      .putString("notifTitle", notifTitle).putString("notifBody", notifBody)
      .putString("canWait", canWait).putString("verse", verse).putString("verseRef", verseRef)
      .apply()
    AlvoradaWidget.refresh(c)
  }

  /**
   * Written the instant reading completes so the lock lifts even if the JS app is killed right after.
   * Only today can be completed (same rule as completionDay() in src/lib/clockGuard.ts): JS reports its wall-clock
   * day, and the lock's effective day is cleared, so a guarded clock never leaves the lock stuck and no future day
   * can be banked. Returns false when the day was rejected.
   */
  fun markCompleted(c: Context, day: String): Boolean {
    val effective = today(BlockClock.now(c))
    if (day != today(Date()) && day != effective) return false
    prefs(c).edit().putString("completedDay", effective).apply()
    AlvoradaWidget.refresh(c)
    return true
  }

  /** "Apagar dados do app": forget the lock config, blocked apps, heartbeats and clock checkpoint. */
  fun clear(c: Context) {
    prefs(c).edit().clear().apply()
  }

  fun isEnabled(c: Context): Boolean =
    prefs(c).getBoolean("enabled", false) && !(prefs(c).getStringSet("packages", emptySet()) ?: emptySet()).isEmpty()

  fun blockedPackages(c: Context): Set<String> = prefs(c).getStringSet("packages", emptySet()) ?: emptySet()

  /** True while the lock window is open and today's reading is not done (independent of which app is in front). */
  fun lockWindowOpen(c: Context, now: Date = BlockClock.now(c)): Boolean {
    val p = prefs(c)
    if (!isEnabled(c)) return false
    if (p.getString("completedDay", null) == today(now)) return false
    val cal = Calendar.getInstance().apply { time = now }
    return cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE) >= p.getInt("start", 6 * 60 + 30)
  }

  // ---- service heartbeat (diagnostics for the in-app health check)
  fun stamp(c: Context, key: String) = prefs(c).edit().putLong(key, System.currentTimeMillis()).apply()
  fun stampValue(c: Context, key: String): Long = prefs(c).getLong(key, 0L)

  fun string(c: Context, key: String, fallback: String) = prefs(c).getString(key, fallback) ?: fallback

  fun today(now: Date = Date()): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now)

  /** Same rule as src/lib/schedule.ts#isLockActive: window = [start, midnight), off once read today. */
  fun shouldBlock(c: Context, pkg: String, now: Date = BlockClock.now(c)): Boolean {
    val p = prefs(c)
    if (!p.getBoolean("enabled", false)) return false
    if (pkg == c.packageName) return false
    val pkgs = p.getStringSet("packages", emptySet()) ?: emptySet()
    if (pkg !in pkgs) return false
    if (p.getString("completedDay", null) == today(now)) return false
    val cal = Calendar.getInstance().apply { time = now }
    val minutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
    return minutes >= p.getInt("start", 6 * 60 + 30)
  }

  fun duration(c: Context) = prefs(c).getInt("duration", 5)

  fun start(c: Context) = prefs(c).getInt("start", 6 * 60 + 30)
}
