package expo.modules.bibleblocker

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.util.Calendar
import java.util.Date
import java.util.concurrent.TimeUnit

/**
 * Home-screen widget: today's verse, the streak numeral and a one-word lock state (Ler / Feito / Às 06:30).
 * Verses, streak and words are written by JS (updateWidget); the lock state is computed here from BlockState, with the
 * same rule as src/lib/widget.ts, so it stays right when the app has not run today.
 */
class AlvoradaWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) manager.updateAppWidget(id, WidgetState.render(context))
    WidgetState.markRendered(context)
  }

  companion object {
    fun refresh(c: Context) {
      val manager = AppWidgetManager.getInstance(c)
      val ids = manager.getAppWidgetIds(ComponentName(c, AlvoradaWidget::class.java))
      if (ids.isEmpty()) return
      val views = WidgetState.render(c)
      for (id in ids) manager.updateAppWidget(id, views)
      WidgetState.markRendered(c)
    }

    fun count(c: Context): Int =
      AppWidgetManager.getInstance(c).getAppWidgetIds(ComponentName(c, AlvoradaWidget::class.java)).size

    fun canPin(c: Context): Boolean =
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && AppWidgetManager.getInstance(c).isRequestPinAppWidgetSupported

    /** Asks the launcher to place the widget (the launcher shows its own confirmation). */
    fun requestPin(c: Context): Boolean {
      if (!canPin(c)) return false
      return AppWidgetManager.getInstance(c).requestPinAppWidget(ComponentName(c, AlvoradaWidget::class.java), null, null)
    }
  }
}

object WidgetState {
  private const val PREFS = "bibleblocker_widget"

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun save(c: Context, json: String) {
    prefs(c).edit().putString("data", json).apply()
    AlvoradaWidget.refresh(c)
  }

  fun clear(c: Context) {
    prefs(c).edit().clear().apply()
    AlvoradaWidget.refresh(c)
  }

  /** What the widget shows depends on the day and the lock phase; re-render when either changed (called by Watchdog). */
  fun refreshIfStale(c: Context) {
    if (prefs(c).getString("rendered", null) != signature(c)) AlvoradaWidget.refresh(c)
  }

  fun markRendered(c: Context) {
    prefs(c).edit().putString("rendered", signature(c)).apply()
  }

  private fun signature(c: Context, now: Date = BlockClock.now(c)) = BlockState.today(now) + ":" + lockState(c, now)

  /** "done" | "waiting" | "read", same rule as widgetLock() in src/lib/widget.ts. */
  fun lockState(c: Context, now: Date = BlockClock.now(c)): String {
    if (BlockState.string(c, "completedDay", "") == BlockState.today(now)) return "done"
    val cal = Calendar.getInstance().apply { time = now }
    val minutes = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
    return if (minutes < BlockState.start(c)) "waiting" else "read"
  }

  /** Same rule as widgetStreak() in src/lib/widget.ts. */
  fun streak(stored: Int, lastReadDay: String?, bank: Int, today: String): Int {
    if (lastReadDay.isNullOrEmpty() || stored <= 0) return 0
    val gap = daysBetween(lastReadDay, today)
    return if (gap <= 1 + bank) stored else 0
  }

  private fun daysBetween(a: String, b: String): Long {
    val fmt = java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US)
    val da = fmt.parse(a) ?: return Long.MAX_VALUE
    val db = fmt.parse(b) ?: return Long.MAX_VALUE
    return TimeUnit.MILLISECONDS.toDays(db.time - da.time + TimeUnit.HOURS.toMillis(12))
  }

  fun render(c: Context, now: Date = BlockClock.now(c)): RemoteViews {
    val views = RemoteViews(c.packageName, R.layout.bibleblocker_widget)
    val data = prefs(c).getString("data", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    val today = BlockState.today(now)
    val state = lockState(c, now)

    if (data == null) {
      views.setTextViewText(R.id.bb_widget_streak, "")
      views.setViewVisibility(R.id.bb_widget_state, View.GONE)
      views.setTextViewText(R.id.bb_widget_verse, c.getString(R.string.bibleblocker_widget_description))
      views.setTextViewText(R.id.bb_widget_ref, "Alvorada")
    } else {
      val labels = data.optJSONObject("labels") ?: JSONObject()
      val n = streak(data.optInt("streak", 0), data.optString("lastReadDay", ""), data.optInt("bank", 0), today)
      views.setTextViewText(R.id.bb_widget_streak, n.toString())
      views.setTextViewText(R.id.bb_widget_unit, labels.optString(if (n == 1) "dayOne" else "dayOther", ""))

      val (word, bg, fg) = when (state) {
        "done" -> Triple(labels.optString("done", "").ifBlank { c.getString(R.string.bibleblocker_widget_done) }, R.drawable.bibleblocker_widget_pill_done, R.color.bibleblocker_w_moss)
        "waiting" -> Triple(labels.optString("at", "%s").replace("%s", clock(BlockState.start(c))), R.drawable.bibleblocker_widget_pill_wait, R.color.bibleblocker_w_ink_soft)
        else -> Triple(labels.optString("read", ""), R.drawable.bibleblocker_widget_pill_read, R.color.bibleblocker_w_on_rubric)
      }
      views.setViewVisibility(R.id.bb_widget_state, View.VISIBLE)
      views.setTextViewText(R.id.bb_widget_state, word)
      views.setInt(R.id.bb_widget_state, "setBackgroundResource", bg)
      views.setTextColor(R.id.bb_widget_state, c.getColor(fg))

      val verse = pickVerse(data, today)
      views.setTextViewText(R.id.bb_widget_verse, verse?.optString("text", "") ?: "")
      views.setTextViewText(R.id.bb_widget_ref, verse?.optString("ref", "") ?: "")
      // One spoken summary for TalkBack instead of four fragments: "8 dias. Ler. <verse>, <reference>".
      val unit = labels.optString(if (n == 1) "dayOne" else "dayOther", "")
      views.setContentDescription(
        R.id.bb_widget_root,
        "$n $unit. $word. ${verse?.optString("text", "") ?: ""} ${verse?.optString("ref", "") ?: ""}".trim(),
      )
    }

    views.setOnClickPendingIntent(R.id.bb_widget_root, openIntent(c, state != "done"))
    return views
  }

  /** Today's verse, or the latest one written before today if the app has not run for a week. */
  private fun pickVerse(data: JSONObject, today: String): JSONObject? {
    val arr = data.optJSONArray("verses") ?: return null
    var best: JSONObject? = null
    for (i in 0 until arr.length()) {
      val v = arr.optJSONObject(i) ?: continue
      val day = v.optString("day", "")
      if (day == today) return v
      if (day < today) best = v
    }
    return best ?: arr.optJSONObject(0)
  }

  private fun clock(minutes: Int) = String.format(java.util.Locale.US, "%02d:%02d", (minutes / 60) % 24, minutes % 60)

  /** Opens the reader when today is still open (deep link bibleapp://read only opens the screen), else the app. */
  private fun openIntent(c: Context, read: Boolean): PendingIntent {
    val intent = if (read) {
      Intent(Intent.ACTION_VIEW, Uri.parse("bibleapp://read")).setPackage(c.packageName)
    } else {
      c.packageManager.getLaunchIntentForPackage(c.packageName) ?: Intent()
    }
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    return PendingIntent.getActivity(c, if (read) 1 else 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }
}
