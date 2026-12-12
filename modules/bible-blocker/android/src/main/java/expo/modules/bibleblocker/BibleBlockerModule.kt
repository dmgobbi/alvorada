package expo.modules.bibleblocker

import android.app.AppOpsManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Build
import android.os.Process
import android.provider.Settings
import android.util.Base64
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream

class BibleBlockerModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("BibleBlocker")

    Function("platformKind") { "android" }

    // ---- permissions & health ----------------------------------------------------------
    // The two the lock needs: Usage Access (which app is open) and Display over other apps (show the read-first screen).
    // Alarms & reminders (re-lock to the minute) is a reliability helper. Each opener goes to our own row where the ROM
    // supports it.
    Function("hasUsageAccess") { Health.hasUsageAccess(context) }
    Function("canDrawOverlays") { Health.canDrawOverlays(context) }
    Function("canScheduleExactAlarms") { Health.canScheduleExactAlarms(context) }
    Function("getHealth") { Health.snapshot(context) }
    Function("getInstallInfo") { Health.installInfo(context) }
    Function("openUsageAccessSettings") { Health.openUsageAccess(context) }
    Function("openOverlaySettings") { Health.openOverlay(context) }
    Function("openExactAlarmSettings") { Health.openExactAlarm(context) }
    Function("openBatterySettings") { Health.openBatterySettings(context) }
    Function("openAutostartSettings") { Health.openAutostartSettings(context) }
    Function("openMiuiPermissions") { Health.openMiuiPermissions(context) }
    Function("openNotificationSettings") { Health.openNotificationSettings(context) }
    Function("openAppDetails") { Health.openAppDetails(context) }

    // ---- app picker data ---------------------------------------------------------------
    AsyncFunction("listInstalledApps") {
      val pm = context.packageManager
      val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      pm.queryIntentActivities(launcher, 0)
        .map { it.activityInfo.applicationInfo }
        .filter { it.packageName != context.packageName && it.packageName !in Detector.NEVER_BLOCK }
        .distinctBy { it.packageName }
        .map { ai ->
          mapOf(
            "id" to ai.packageName,
            "label" to pm.getApplicationLabel(ai).toString(),
            "icon" to iconBase64(pm.getApplicationIcon(ai)),
          )
        }
        .sortedBy { (it["label"] as String).lowercase() }
    }

    /** Package currently in front according to UsageStats (needs Usage Access). Diagnostic + fallback. */
    Function("getForegroundPackage") { foregroundPackage() }

    // ---- state sync --------------------------------------------------------------------
    Function("configure") { cfg: Map<String, Any?> ->
      @Suppress("UNCHECKED_CAST")
      val pkgs = (cfg["packages"] as? List<String>) ?: emptyList()
      BlockState.save(
        context,
        enabled = cfg["enabled"] as? Boolean ?: false,
        startMinutes = (cfg["startMinutes"] as? Number)?.toInt() ?: 390,
        completedDay = cfg["completedDay"] as? String,
        packages = pkgs,
        title = cfg["title"] as? String ?: "Read first",
        body = cfg["body"] as? String ?: "",
        readLabel = cfg["readLabel"] as? String ?: "Read now",
        homeLabel = cfg["homeLabel"] as? String ?: "Go home",
        durationMinutes = (cfg["durationMinutes"] as? Number)?.toInt() ?: 5,
        notifTitle = cfg["notifTitle"] as? String ?: "Alvorada",
        notifBody = cfg["notifBody"] as? String ?: "",
        canWait = cfg["canWait"] as? String ?: "",
        verse = cfg["verse"] as? String ?: "",
        verseRef = cfg["verseRef"] as? String ?: "",
      )
      Watchdog.ensure(context)
    }

    // ---- home-screen widget --------------------------------------------------------------
    /** JSON from src/lib/widget (verses for seven days, streak, words); the widget computes the lock word itself. */
    Function("updateWidget") { json: String -> WidgetState.save(context, json) }
    Function("clearWidget") { WidgetState.clear(context) }
    Function("widgetCount") { AlvoradaWidget.count(context) }
    Function("canPinWidget") { AlvoradaWidget.canPin(context) }
    Function("requestPinWidget") { AlvoradaWidget.requestPin(context) }

    /** Unlock for the rest of the day immediately, without waiting for a full configure round trip. */
    Function("markCompleted") { day: String ->
      val ok = BlockState.markCompleted(context, day)
      Watchdog.ensure(context) // stops the watchdog and the status notification right away
      ok
    }

    /** "Apagar dados do app": clears every native trace (lock config, blocked apps, widget) and stops the watchdog. */
    Function("reset") {
      BlockState.clear(context) // also forgets ArmTiming (same preferences file)
      WidgetState.clear(context)
      LockAlarm.cancel(context)
      Watchdog.ensure(context) // disabled now, so this stops it
    }
  }

  private fun foregroundPackage(): String? {
    if (!Health.hasUsageAccess(context)) return null
    val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as android.app.usage.UsageStatsManager
    val end = System.currentTimeMillis()
    val events = usm.queryEvents(end - 10_000, end)
    val e = android.app.usage.UsageEvents.Event()
    var last: String? = null
    while (events.hasNextEvent()) {
      events.getNextEvent(e)
      if (e.eventType == android.app.usage.UsageEvents.Event.ACTIVITY_RESUMED) last = e.packageName
    }
    return last
  }

  private fun iconBase64(d: android.graphics.drawable.Drawable): String {
    val size = 96
    val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    d.setBounds(0, 0, size, size)
    d.draw(canvas)
    val out = ByteArrayOutputStream()
    bmp.compress(Bitmap.CompressFormat.PNG, 90, out)
    bmp.recycle()
    return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
  }
}
