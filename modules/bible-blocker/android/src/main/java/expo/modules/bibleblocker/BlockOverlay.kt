package expo.modules.bibleblocker

import android.content.Context
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout

/**
 * Fallback when the system refuses to start BlockActivity from the background (some OEM builds): the same read-first
 * screen drawn as a full-screen TYPE_APPLICATION_OVERLAY window. Needs "Display over other apps".
 * It leaves only through its two buttons (or Back, which goes home), or when the lock lifts.
 */
object BlockOverlay {
  private var view: View? = null
  private val main = Handler(Looper.getMainLooper())

  val isShowing: Boolean get() = view != null

  fun show(c: Context, blockedPkg: String?): Boolean {
    if (view != null) return true
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(c)) return false
    val app = c.applicationContext
    val wm = app.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
      else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, type,
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.OPAQUE,
    )
    val frame = object : FrameLayout(app) {
      override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode == KeyEvent.KEYCODE_BACK) {
          if (event.action == KeyEvent.ACTION_UP) { BlockView.goHome(app); hide(app) }
          return true
        }
        return super.dispatchKeyEvent(event)
      }
    }
    frame.isFocusableInTouchMode = true
    frame.addView(BlockView.build(app, blockedPkg,
      onRead = { hide(app); BlockView.openReading(app) },
      onHome = { BlockView.goHome(app); hide(app) },
    ))
    return try {
      wm.addView(frame, params)
      frame.requestFocus()
      view = frame
      true
    } catch (e: Exception) {
      false
    }
  }

  /** Runs `action` while a transparent 1 x 1 overlay window is attached. False when no overlay could be shown. */
  fun withPixel(c: Context, action: () -> Unit): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !Settings.canDrawOverlays(c)) return false
    val app = c.applicationContext
    val wm = app.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    val pixel = View(app)
    val params = WindowManager.LayoutParams(
      1, 1, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSPARENT,
    )
    return try {
      wm.addView(pixel, params)
      try { action() } finally { main.postDelayed({ try { wm.removeView(pixel) } catch (e: Exception) { /* gone */ } }, 500) }
      true
    } catch (e: Exception) {
      false
    }
  }

  fun hide(c: Context) {
    val v = view ?: return
    view = null
    main.post {
      try { (c.applicationContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager).removeView(v) } catch (e: Exception) { /* already gone */ }
    }
  }
}
