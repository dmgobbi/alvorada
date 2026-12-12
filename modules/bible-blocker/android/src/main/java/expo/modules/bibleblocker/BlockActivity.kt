package expo.modules.bibleblocker

import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback

/**
 * Full-screen "read first" screen, raised over a blocked app (allowed from the background by Display over other apps).
 *
 * Hardening (round 8):
 *  - Back always goes home and closes the shield; it never reveals the blocked app.
 *  - Split screen / multi-window: the shield cannot share the screen with the blocked app, so it goes home.
 *  - Losing focus or being stopped while the lock is on schedules a check: if the blocked app is in front again, the
 *    shield comes back (Detector.shouldReassert, debounced) instead of waiting for the watchdog's next poll.
 *  Leaving through our own buttons is never re-asserted.
 */
class BlockActivity : ComponentActivity() {
  private var blockedPkg: String? = null
  private var leaving = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    blockedPkg = intent?.getStringExtra(EXTRA_PKG)
    render()
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() = leaveHome()
    })
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    blockedPkg = intent.getStringExtra(EXTRA_PKG) ?: blockedPkg
    leaving = false
    render()
  }

  private fun render() {
    setContentView(BlockView.build(this, blockedPkg, onRead = { leaving = true; BlockView.openReading(this); finish() }, onHome = ::leaveHome))
  }

  private fun leaveHome() {
    leaving = true
    BlockView.goHome(this)
    finish()
  }

  override fun onResume() {
    super.onResume()
    lastResumedAt = System.currentTimeMillis()
    leaving = false
    BlockOverlay.hide(this) // the activity made it: the fallback is not needed
    if (isInMultiWindowMode) leaveHome()
  }

  override fun onMultiWindowModeChanged(isInMultiWindowMode: Boolean, newConfig: Configuration) {
    super.onMultiWindowModeChanged(isInMultiWindowMode, newConfig)
    if (isInMultiWindowMode) {
      // the blocked app would sit next to the shield: leave split screen by going home, then re-check
      leaveHome()
      scheduleReassert(applicationContext, blockedPkg)
    }
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (!hasFocus && !leaving) scheduleReassert(applicationContext, blockedPkg)
  }

  override fun onStop() {
    super.onStop()
    if (!leaving) scheduleReassert(applicationContext, blockedPkg)
  }

  companion object {
    const val EXTRA_PKG = "blockedPackage"
    private const val CHECK_DELAY_MS = 800L
    private val main = Handler(Looper.getMainLooper())

    @Volatile var lastResumedAt = 0L
    @Volatile private var lastReassertAt = 0L

    /**
     * A moment after the shield lost focus, stopped or left split screen: if the lock is still on and Usage Access says
     * the blocked app is in front, raise the shield again. Pulling down the notification shade or opening Alvorada itself
     * leaves another package in front, so nothing happens. Debounced by Detector.REASSERT_MS so it cannot loop.
     */
    fun scheduleReassert(c: Context, pkg: String?) {
      if (pkg == null) return
      main.postDelayed({
        val now = System.currentTimeMillis()
        val fg = Foreground.current(c)
        if (Detector.shouldReassert(fg, pkg, BlockState.lockWindowOpen(c), lastReassertAt, now)) {
          lastReassertAt = now
          BlockLauncher.reassert(c, pkg)
        }
      }, CHECK_DELAY_MS)
    }
  }
}
