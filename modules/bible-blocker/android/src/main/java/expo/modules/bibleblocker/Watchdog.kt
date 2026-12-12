package expo.modules.bibleblocker

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager

/**
 * The detector. A foreground service that runs only while the lock window is open (from the lock time until reading is
 * done or midnight). While the screen is on it polls UsageStats for the app in front every Detector.POLL_MS and hands
 * it to BlockLauncher; with the screen off it does nothing until SCREEN_ON. Outside the window it stops itself, and
 * LockAlarm wakes it at the next lock time. Needs Usage Access (to see the app in front) and Display over other apps
 * (to raise the read-first screen from the background).
 */
class Watchdog : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var lastQuery = 0L
  private var foreground: String? = null
  private var screenOn = true
  private var home: Set<String> = emptySet()

  private val screen = object : BroadcastReceiver() {
    override fun onReceive(c: Context, intent: Intent?) {
      when (intent?.action) {
        Intent.ACTION_SCREEN_OFF -> { screenOn = false; handler.removeCallbacks(tick) }
        Intent.ACTION_SCREEN_ON, Intent.ACTION_USER_PRESENT -> if (!screenOn) { screenOn = true; handler.removeCallbacks(tick); handler.post(tick) }
      }
    }
  }

  private val tick = object : Runnable {
    override fun run() {
      val ctx = this@Watchdog
      if (!BlockState.isEnabled(ctx) || !BlockState.lockWindowOpen(ctx)) {
        // read today, midnight passed, or the lock was turned off: nothing to watch until the next alarm
        BlockLauncher.reset(ctx)
        LockAlarm.schedule(ctx)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        return
      }
      BlockState.stamp(ctx, "watchdogTickAt")
      ArmTiming.recordIfFirst(ctx)
      WidgetState.refreshIfStale(ctx)
      if (!Detector.shouldPoll(screenOn, true)) return // SCREEN_ON resumes the loop
      BlockLauncher.onForeground(ctx, detectForeground(), home)
      handler.postDelayed(this, Detector.POLL_MS)
    }
  }

  override fun onCreate() {
    super.onCreate()
    startInForeground()
    home = homePackages()
    screenOn = (getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_ON); addAction(Intent.ACTION_SCREEN_OFF); addAction(Intent.ACTION_USER_PRESENT)
    }
    if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, filter, Context.RECEIVER_NOT_EXPORTED) else registerReceiver(screen, filter)
    handler.post(tick)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    startInForeground() // refresh localized text after a config change
    handler.removeCallbacks(tick)
    handler.post(tick)
    return START_STICKY
  }

  override fun onTaskRemoved(rootIntent: Intent?) {
    // Swiping the app away from recents must not end the lock; ask the system to bring us back.
    ensure(applicationContext)
    super.onTaskRemoved(rootIntent)
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    try { unregisterReceiver(screen) } catch (e: Exception) { /* not registered */ }
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun homePackages(): Set<String> {
    val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    return packageManager.queryIntentActivities(i, PackageManager.MATCH_DEFAULT_ONLY).map { it.activityInfo.packageName }.toSet()
  }

  /**
   * The last app to resume, from UsageStats events in a rolling window since the previous poll (30 min back on the
   * first one). An empty window is normal while someone stays in one app, so the last known package is kept; the
   * cursor only advances after a successful read. ACTIVITY_RESUMED has the same value as the old MOVE_TO_FOREGROUND.
   */
  private fun detectForeground(): String? {
    if (!Health.hasUsageAccess(this)) return null
    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val end = System.currentTimeMillis()
    val begin = if (lastQuery == 0L || lastQuery > end) end - 30 * 60_000L else lastQuery - 500
    try {
      val events = usm.queryEvents(begin, end) ?: return foreground // null while the user profile is still locked
      val e = UsageEvents.Event()
      while (events.hasNextEvent()) {
        events.getNextEvent(e)
        if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED) foreground = e.packageName
      }
      lastQuery = end
    } catch (e: Exception) {
      // keep the cursor and the last known package; try again next poll
    }
    return foreground
  }

  private fun startInForeground() {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "Lock status", NotificationManager.IMPORTANCE_MIN).apply {
        setShowBadge(false)
        description = "Shown while the morning lock is on. You can hide this notification in system settings."
      })
    }
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL) else Notification.Builder(this)
    val n = builder
      .setContentTitle(BlockState.string(this, "notifTitle", "Alvorada"))
      .setContentText(BlockState.string(this, "notifBody", "Morning lock is on"))
      .setSmallIcon(R.drawable.bibleblocker_ic_notif)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .build()
    try {
      if (Build.VERSION.SDK_INT >= 34) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      else startForeground(NOTIF_ID, n)
    } catch (e: Exception) {
      // Not allowed to run in the foreground right now (started from the background on a strict ROM). The next alarm,
      // boot or app open tries again; the health check reports it.
      stopSelf()
    }
  }

  companion object {
    private const val CHANNEL = "alvorada_lock"
    private const val NOTIF_ID = 4101

    /**
     * Brings native state in line with the config: schedules the next alarm, runs the watchdog while the lock window is
     * open and stops it otherwise. Safe to call from anywhere, any time (configure, markCompleted, boot, alarm).
     */
    fun ensure(c: Context) {
      LockAlarm.schedule(c)
      val intent = Intent(c, Watchdog::class.java)
      try {
        if (BlockState.isEnabled(c) && BlockState.lockWindowOpen(c)) start(c, intent)
        else {
          BlockLauncher.reset(c)
          c.stopService(intent)
        }
      } catch (e: Exception) {
        // OEM restriction: degrade silently, the health check reports it and the next alarm/app open tries again.
      }
    }

    private fun start(c: Context, intent: Intent) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) { c.startService(intent); return }
      try {
        c.startForegroundService(intent)
      } catch (e: Exception) {
        // Android 15: "Display over other apps" only exempts a background start while one of our overlay windows is
        // visible. Show an invisible 1 px overlay for the start, then remove it. (Exact alarms are exempt anyway.)
        if (!BlockOverlay.withPixel(c) { c.startForegroundService(intent) }) throw e
      }
    }

    /** Ticked within the last minute, or not needed right now (outside the lock window there is nothing to watch). */
    fun isRunning(c: Context): Boolean {
      if (!BlockState.isEnabled(c) || !BlockState.lockWindowOpen(c)) return true
      val last = BlockState.stampValue(c, "watchdogTickAt")
      return last > 0 && System.currentTimeMillis() - last < 60_000
    }
  }
}
