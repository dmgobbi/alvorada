package expo.modules.bibleblocker

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.content.res.ColorStateList
import android.net.Uri
import android.provider.Settings
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.animation.DecelerateInterpolator
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/**
 * The read-first screen, built in code and shared by BlockActivity and the overlay fallback.
 *
 *   [mark] Alvorada               the mark once, the wordmark in ink
 *
 *   Leia primeiro                 serif title, 40 sp, balanced line breaks
 *   Instagram pode esperar.       the blocked app, when its label is known (serif italic, 16 sp)
 *   Sua leitura da manhã vem…     the body, 16 sp
 *   ——                            a short hairline rule
 *   "No princípio era a Palavra…" one short verse from today's chapter (bundled text, sent by JS)
 *   João 1:1                      13 sp
 *
 *   [ Ler agora ]                 primary: the one rubric element on the screen
 *   [ Ir para o início ]          outline
 *
 * Three sizes (40 / 16 / 13 sp), no shadows or glows, rubric on the one action only.
 * Colours come from resources, so the screen follows the system's day/night setting. It can only open the reader
 * (bibleapp://read) or the home screen; it never touches the lock state.
 */
object BlockView {
  fun build(c: Context, blockedPkg: String?, onRead: () -> Unit, onHome: () -> Unit): View {
    val bg = c.getColor(R.color.bibleblocker_w_bg)
    val ink = c.getColor(R.color.bibleblocker_w_ink)
    val inkSoft = c.getColor(R.color.bibleblocker_w_ink_soft)
    val line = c.getColor(R.color.bibleblocker_w_line)
    val rubric = c.getColor(R.color.bibleblocker_w_rubric)
    val onRubric = c.getColor(R.color.bibleblocker_w_on_rubric)
    val dp = c.resources.displayMetrics.density
    fun px(v: Int) = (v * dp).toInt()
    fun lp(top: Int = 0) = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = px(top) }
    val serif = Typeface.create(Typeface.SERIF, Typeface.NORMAL)

    val root = LinearLayout(c).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(bg)
      setPadding(px(28), px(40), px(28), px(28))
      isClickable = true // the overlay must swallow touches meant for the app underneath
      fitsSystemWindows = true
    }

    // header: the mark and the wordmark, quiet
    val header = LinearLayout(c).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
      addView(ImageView(c).apply { setImageResource(R.drawable.bibleblocker_mark) }, LinearLayout.LayoutParams(px(40), px(30)))
      addView(TextView(c).apply {
        text = "Alvorada"
        typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        setTextColor(ink)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setPadding(px(10), 0, 0, 0)
      })
    }
    root.addView(header, lp())

    val content = LinearLayout(c).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_VERTICAL }
    content.addView(TextView(c).apply {
      text = BlockState.string(c, "title", "Read first")
      typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
      setTextColor(ink)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 40f)
      letterSpacing = -0.02f
      breakStrategy = android.text.Layout.BREAK_STRATEGY_BALANCED
      if (android.os.Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true
    }, lp())

    BlockCopy.canWait(BlockState.string(c, "canWait", ""), BlockCopy.appLabel(c, blockedPkg))?.let { wait ->
      content.addView(TextView(c).apply {
        text = wait
        typeface = Typeface.create(Typeface.SERIF, Typeface.ITALIC)
        setTextColor(inkSoft)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
      }, lp(6))
    }

    content.addView(TextView(c).apply {
      text = BlockState.string(c, "body", "Your morning reading comes before this app.")
      setTextColor(inkSoft)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      setLineSpacing(0f, 1.3f)
      breakStrategy = android.text.Layout.BREAK_STRATEGY_BALANCED
    }, lp(16))

    val verse = BlockState.string(c, "verse", "")
    if (verse.isNotBlank()) {
      content.addView(View(c).apply { setBackgroundColor(line) }, LinearLayout.LayoutParams(px(32), Math.max(1, px(1))).apply { topMargin = px(24) })
      content.addView(TextView(c).apply {
        text = "“$verse”"
        typeface = Typeface.create(serif, Typeface.ITALIC)
        setTextColor(ink)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setLineSpacing(0f, 1.4f)
        maxLines = 3
        ellipsize = TextUtils.TruncateAt.END
      }, lp(16))
      val ref = BlockState.string(c, "verseRef", "")
      if (ref.isNotBlank()) content.addView(TextView(c).apply {
        text = ref
        setTextColor(inkSoft)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      }, lp(6))
    }
    root.addView(content, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))

    fun button(label: String, filled: Boolean, onClick: () -> Unit) = Button(c).apply {
      text = label
      isAllCaps = false
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      minimumHeight = px(56)
      minHeight = px(56)
      stateListAnimator = null
      setTextColor(if (filled) onRubric else ink)
      val shape = GradientDrawable().apply {
        cornerRadius = px(28).toFloat()
        if (filled) setColor(rubric) else { setColor(Color.TRANSPARENT); setStroke(px(1), line) }
      }
      background = RippleDrawable(ColorStateList.valueOf(if (filled) 0x33FFFFFF else (ink and 0x00FFFFFF) or 0x22000000), shape, null)
      setOnClickListener { onClick() }
    }
    root.addView(button(BlockState.string(c, "read", "Read now"), true, onRead), lp())
    root.addView(button(BlockState.string(c, "home", "Go home"), false, onHome), lp(10))

    // a short rise for the content (skipped when the user turned animations off)
    val scale = try { Settings.Global.getFloat(c.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) } catch (e: Exception) { 1f }
    if (scale > 0f) {
      content.alpha = 0f
      content.translationY = px(16).toFloat()
      content.animate().alpha(1f).translationY(0f).setStartDelay(60).setDuration(280).setInterpolator(DecelerateInterpolator(2f)).start()
    }
    return root
  }

  fun openReading(c: Context) {
    val i = Intent(Intent.ACTION_VIEW, Uri.parse("bibleapp://read")).apply {
      setPackage(c.packageName); addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    try { c.startActivity(i) } catch (e: Exception) { goHome(c) }
  }

  /** Never back to the blocked app: always the launcher. */
  fun goHome(c: Context) {
    try {
      c.startActivity(Intent(Intent.ACTION_MAIN).apply { addCategory(Intent.CATEGORY_HOME); addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) })
    } catch (e: Exception) { /* no launcher: nothing else to do */ }
  }
}
