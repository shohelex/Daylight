package app.daylight.planner

import android.content.Context
import android.os.VibrationEffect
import android.os.Vibrator
import android.webkit.JavascriptInterface

// Lets the tasbeeh be counted without looking: a click for each tap, a long buzz at the target.
class TouchBridge(context: Context) {
    private val motor = context.getSystemService(Vibrator::class.java)

    @JavascriptInterface
    fun tap(target: Boolean) {
        try {
            motor?.vibrate(if (target) VibrationEffect.createOneShot(350, VibrationEffect.DEFAULT_AMPLITUDE)
                else VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK))
        } catch (_: RuntimeException) {
            // Counting must go on when a phone refuses to vibrate.
        }
    }
}
