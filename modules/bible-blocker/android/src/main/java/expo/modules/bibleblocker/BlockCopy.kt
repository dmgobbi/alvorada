package expo.modules.bibleblocker

import android.content.Context
import android.content.pm.PackageManager

/** Copy for the read-first screen. Mirrors src/lib/blockScreen.ts (tested there; __tests__/block-screen.test.ts checks MAX_LABEL). */
object BlockCopy {
  const val MAX_LABEL = 24
  private val PACKAGE_NAME = Regex("^[a-zA-Z][\\w]*(\\.[\\w]+)+$")

  /** "Instagram pode esperar." or null without a usable label (missing, blank, a raw package name). */
  fun canWait(template: String, label: String?): String? {
    val l = (label ?: "").replace(Regex("\\s+"), " ").trim()
    if (l.isEmpty() || !template.contains("%s")) return null
    if (PACKAGE_NAME.matches(l) && !l.contains(' ')) return null
    val cps = l.codePointCount(0, l.length)
    val cut = if (cps > MAX_LABEL) l.substring(0, l.offsetByCodePoints(0, MAX_LABEL - 1)).trimEnd() + "…" else l
    return template.replaceFirst("%s", cut)
  }

  /** The launcher label of a package, or null when it cannot be read. */
  fun appLabel(c: Context, pkg: String?): String? {
    if (pkg.isNullOrEmpty()) return null
    return try {
      val pm = c.packageManager
      pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
    } catch (e: PackageManager.NameNotFoundException) {
      null
    } catch (e: Exception) {
      null
    }
  }
}
