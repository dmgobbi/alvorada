package expo.modules.bibleblocker

import android.content.Context
import android.os.SystemClock
import android.provider.Settings
import java.util.Date
import java.util.TimeZone

/**
 * Clock-rollback guard for the lock. Same rule as src/lib/clockGuard.ts (tested there):
 * when time or time zone are set by hand, the lock's "now" never runs backwards. Within a boot it is projected from
 * elapsedRealtime (monotonic); across a reboot it cannot fall behind the last moment seen. Forward jumps pass.
 * With automatic time and time zone on, the wall clock is trusted.
 */
object BlockClock {
  private const val PREFS = "bibleblocker"
  private const val TOLERANCE_MS = 10 * 60 * 1000L

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun trusted(c: Context): Boolean = try {
    Settings.Global.getInt(c.contentResolver, Settings.Global.AUTO_TIME, 1) == 1 &&
      Settings.Global.getInt(c.contentResolver, Settings.Global.AUTO_TIME_ZONE, 1) == 1
  } catch (e: Exception) { true }

  private fun boot(c: Context): Int = try {
    Settings.Global.getInt(c.contentResolver, Settings.Global.BOOT_COUNT, 0)
  } catch (e: Exception) { 0 }

  /** The moment the lock rule should use, as a Date whose local fields are the effective local time. */
  fun now(c: Context): Date {
    val wall = System.currentTimeMillis()
    val zone = TimeZone.getDefault()
    val local = wall + zone.getOffset(wall)
    val elapsed = SystemClock.elapsedRealtime()
    val boot = boot(c)
    val p = prefs(c)
    val hasCp = p.contains("cpLocal")
    val cpLocal = p.getLong("cpLocal", 0L)
    val cpElapsed = p.getLong("cpElapsed", 0L)
    val cpBoot = p.getInt("cpBoot", -1)

    var effective = local
    if (!trusted(c) && hasCp) {
      val floor = if (cpBoot == boot && elapsed >= cpElapsed) cpLocal + (elapsed - cpElapsed) else cpLocal
      if (local < floor - TOLERANCE_MS) effective = floor
    }
    // Checkpoint at most once a minute (shouldBlock runs on every window change), or whenever the guard engaged.
    if (!hasCp || effective != local || cpBoot != boot || elapsed - cpElapsed > 60_000L || elapsed < cpElapsed) {
      p.edit().putLong("cpLocal", effective).putLong("cpElapsed", elapsed).putInt("cpBoot", boot).apply()
    }
    return Date(effective - zone.getOffset(wall))
  }
}
