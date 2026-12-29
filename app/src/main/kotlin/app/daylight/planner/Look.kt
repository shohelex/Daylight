package app.daylight.planner

import android.app.Activity
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.LayerDrawable
import android.view.Gravity
import android.view.View
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface

private const val PLUM = 0xFF3A2A48.toInt()

/** "#rrggbb" as a solid color, or null for anything else. */
fun solidColor(text: String): Int? =
    if (Regex("#[0-9a-fA-F]{6}").matches(text)) text.drop(1).toInt(16) or 0xFF000000.toInt() else null

/** Paints the strips behind the status and navigation bars in the colors of the chosen look. */
class LookBridge(private val activity: Activity, private val frame: View) {
    private val saved = activity.getSharedPreferences("look", Context.MODE_PRIVATE)
    private val top = ColorDrawable(saved.getInt("top", PLUM))
    private val bottom = ColorDrawable(saved.getInt("bottom", PLUM))
    private val strips = LayerDrawable(arrayOf(top, bottom)).apply {
        setLayerGravity(1, Gravity.BOTTOM or Gravity.FILL_HORIZONTAL)
        setLayerHeight(1, 0)
    }
    /** Shown until the page has drawn, so a dark look does not open with a white flash. */
    val page: Int get() = bottom.color

    init { frame.background = strips }

    fun inset(height: Int) {
        strips.setLayerHeight(1, height)
        strips.setBounds(0, 0, 0, 0)
        frame.background = null
        frame.background = strips
    }

    fun icons() {
        val dark = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
        val low = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
        activity.window.insetsController?.setSystemBarsAppearance(
            (if (Color.luminance(top.color) > .4) dark else 0) or
                (if (Color.luminance(bottom.color) > .4) low else 0), dark or low)
    }

    /** The WebView always reports a light phone to a light Android theme, so the page asks here. */
    @JavascriptInterface
    fun dark(): Boolean = activity.resources.configuration.uiMode and
        Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES

    /** The look of the last start, or an empty text before the first one. */
    @JavascriptInterface
    fun last(): String = saved.getString("id", "").orEmpty()

    /** The chosen language, or an empty text until one is chosen. */
    @JavascriptInterface
    fun language(): String = saved.getString("language", "").orEmpty()

    @JavascriptInterface
    fun setLanguage(code: String) {
        if (code in Words.codes) saved.edit().putString("language", code).commit()
    }

    @JavascriptInterface
    fun bars(upper: String, lower: String, id: String) {
        val a = solidColor(upper) ?: return
        val b = solidColor(lower) ?: return
        activity.runOnUiThread {
            if (activity.isDestroyed) return@runOnUiThread
            top.color = a
            bottom.color = b
            icons()
            saved.edit().putInt("top", a).putInt("bottom", b).putString("id", id).apply()
        }
    }
}
