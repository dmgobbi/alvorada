package expo.modules.bibleblocker

import android.content.Context
import android.content.Intent

/**
 * Raises the read-first screen for the app in front. Called by the watchdog on every poll with the foreground package.
 * Launches BlockActivity (allowed from the background because "Display over other apps" is granted); when the activity
 * has not appeared OVERLAY_FALLBACK_MS later and the blocked app is still in front, draws the overlay instead.
 */
object BlockLauncher {
  private var lastPkg: String? = null
  private var lastAt = 0L
  private var pendingPkg: String? = null
  private var pendingAt = 0L

  fun onForeground(c: Context, fg: String?, home: Set<String>) {
    val now = System.currentTimeMillis()
    val show = Detector.shouldShowBlock(fg, c.packageName, home, BlockState.blockedPackages(c), BlockState.lockWindowOpen(c), lastPkg, lastAt, now)
    if (show && fg != null) {
      lastPkg = fg; lastAt = now
      if (!launch(c, fg)) BlockOverlay.show(c, fg) else { pendingPkg = fg; pendingAt = now }
    }
    val pending = pendingPkg
    if (pending != null && now - pendingAt >= Detector.OVERLAY_FALLBACK_MS) {
      pendingPkg = null
      if (BlockActivity.lastResumedAt < pendingAt && fg == pending) BlockOverlay.show(c, pending)
    }
  }

  /** The shield asked to come back (BlockActivity.scheduleReassert): launch it again, or draw the overlay. */
  fun reassert(c: Context, pkg: String) {
    lastPkg = pkg; lastAt = System.currentTimeMillis()
    if (!launch(c, pkg)) BlockOverlay.show(c, pkg) else { pendingPkg = pkg; pendingAt = lastAt }
  }

  fun reset(c: Context) {
    pendingPkg = null
    BlockOverlay.hide(c)
  }

  private fun launch(c: Context, pkg: String): Boolean {
    val intent = Intent(c, BlockActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NO_ANIMATION)
      putExtra(BlockActivity.EXTRA_PKG, pkg)
    }
    return try {
      c.startActivity(intent)
      true
    } catch (e: Exception) {
      false
    }
  }
}
