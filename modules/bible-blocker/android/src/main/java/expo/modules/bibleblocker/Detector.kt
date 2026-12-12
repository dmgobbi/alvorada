package expo.modules.bibleblocker

/**
 * Which app in front raises the read-first screen. Mirrors src/lib/detector.ts (tested there; __tests__/detector.test.ts
 * checks that these constants and the never-block list match).
 */
object Detector {
  const val POLL_MS = 700L
  const val DEBOUNCE_MS = 1500L
  const val OVERLAY_FALLBACK_MS = 1200L

  /** Never blocked, whatever the user picked: blocking these could lock someone out of settings or an emergency call. */
  val NEVER_BLOCK = setOf(
    "com.android.systemui",
    "com.android.settings",
    "com.miui.securitycenter",
    "com.android.permissioncontroller",
    "com.google.android.permissioncontroller",
    "com.android.phone",
    "com.android.server.telecom",
    "com.android.dialer",
    "com.google.android.dialer",
    "com.android.emergency",
  )

  fun isExempt(pkg: String, own: String, home: Set<String>): Boolean = pkg == own || pkg in NEVER_BLOCK || pkg in home

  fun shouldShowBlock(
    foreground: String?, own: String, home: Set<String>, blocked: Set<String>, lockActive: Boolean,
    lastPkg: String?, lastAt: Long, now: Long,
  ): Boolean {
    val pkg = foreground ?: return false
    if (!lockActive) return false
    if (isExempt(pkg, own, home)) return false
    if (pkg !in blocked) return false
    if (lastPkg == pkg && now - lastAt >= 0 && now - lastAt < DEBOUNCE_MS) return false
    return true
  }

  /** After the shield loses focus or stops, how long before it may be raised again for the same app. */
  const val REASSERT_MS = 2000L

  fun shouldReassert(foreground: String?, blocked: String?, lockActive: Boolean, lastAt: Long, now: Long): Boolean {
    if (!lockActive || blocked == null || foreground != blocked) return false
    val since = now - lastAt
    return since < 0 || since >= REASSERT_MS
  }

  fun shouldPoll(screenOn: Boolean, lockActive: Boolean): Boolean = screenOn && lockActive

  /** Minutes until the next lock start or midnight, whichever is first (always >= 1). */
  fun minutesToNextWake(nowMinutes: Int, startMinutes: Int): Int {
    val toStart = if (nowMinutes < startMinutes) startMinutes - nowMinutes else 24 * 60 - nowMinutes + startMinutes
    val toMidnight = 24 * 60 - nowMinutes
    return maxOf(1, minOf(toStart, toMidnight))
  }
}
