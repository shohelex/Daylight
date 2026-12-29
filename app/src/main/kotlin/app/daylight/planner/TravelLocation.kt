package app.daylight.planner

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.webkit.JavascriptInterface
import org.json.JSONObject

internal const val FRESH_MS = 900000L
internal const val KEPT_MS = 86400000L

internal fun usableFix(lat: Double, lon: Double, accuracy: Float, ageMs: Long, limitMs: Long = FRESH_MS) =
    lat in -90.0..90.0 && lon in -180.0..180.0 &&
        accuracy in 0f..25000f && ageMs in 0L..limitMs

// Use only foreground approximate location. Coordinates are never stored on disk.
class TravelLocation(private val host: Activity, private val deliver: (String) -> Unit) {
    private val handler = Handler(Looper.getMainLooper())
    private val manager = host.getSystemService(LocationManager::class.java)
    private val signals = mutableListOf<CancellationSignal>()
    private var running: Int? = null
    private var permission: Int? = null
    private var resumedRequest: Int? = null
    private var fallback: Location? = null
    private var outstanding = 0
    var active = false
    private val timeout = Runnable { running?.let { complete(it, "timeout", fallback) } }

    private fun ageMs(l: Location) = (SystemClock.elapsedRealtimeNanos() - l.elapsedRealtimeNanos) / 1000000
    private fun usable(l: Location, limitMs: Long = FRESH_MS) =
        l.hasAccuracy() && usableFix(l.latitude,l.longitude,l.accuracy,ageMs(l),limitMs)
    private fun JSONObject.fix(l: Location) = put("status","ok").put("lat",l.latitude).put("lon",l.longitude)
        .put("timestamp",System.currentTimeMillis() - ageMs(l))

    private fun complete(id: Int, state: String, location: Location? = null) {
        if (running != id) return
        val out = JSONObject().put("request", id).put("status", state)
        if (location != null && usable(location)) {
            out.fix(location).put("cached",location === fallback)
        }
        cancel()
        if (!host.isFinishing && !host.isDestroyed) deliver(out.toString())
    }

    @JavascriptInterface fun locate(ask: Boolean, id: Int) {
        host.runOnUiThread {
            if (host.isFinishing || host.isDestroyed) return@runOnUiThread
            cancel()
            if (permission != null) { permission = id; return@runOnUiThread }
            if (!active) { resumedRequest = id; return@runOnUiThread }
            running = id
            try {
                if (host.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    if (ask) {
                        permission = id
                        host.requestPermissions(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION),54)
                    } else complete(id,"denied")
                    return@runOnUiThread
                }
                if (!manager.isLocationEnabled) { complete(id,"disabled"); return@runOnUiThread }
                val providers = mutableListOf(LocationManager.NETWORK_PROVIDER)
                if (Build.VERSION.SDK_INT >= 31) providers.add(0,LocationManager.FUSED_PROVIDER)
                val enabled = providers.filter { runCatching { manager.isProviderEnabled(it) }.getOrDefault(false) }
                val last = (enabled + LocationManager.PASSIVE_PROVIDER)
                    .mapNotNull { runCatching { manager.getLastKnownLocation(it) }.getOrNull() }
                    .filter { usable(it,KEPT_MS) }.maxByOrNull { it.elapsedRealtimeNanos }
                fallback = last?.takeIf { usable(it) }
                // A routine check takes the phone's fresh location without starting a search.
                if (!ask && fallback != null) { complete(id,"ok",fallback); return@runOnUiThread }
                // Otherwise show the last known place while the search runs.
                if (last != null) deliver(JSONObject().put("request",id).fix(last).put("cached",true).put("provisional",true).toString())
                outstanding = enabled.size
                if (outstanding == 0) { complete(id,"unavailable",fallback); return@runOnUiThread }
                handler.postDelayed(timeout,if (fallback != null) 4000 else 12000)
                // A null or unavailable fused fix must not prevent a network fix.
                for (provider in enabled) {
                    val signal = CancellationSignal()
                    signals.add(signal)
                    try {
                        manager.getCurrentLocation(provider,signal,host.mainExecutor) { location ->
                            if (running != id || signal.isCanceled) return@getCurrentLocation
                            if (location != null && usable(location)) complete(id,"ok",location)
                            else if (--outstanding == 0) complete(id,"unavailable",fallback)
                        }
                    } catch (_: RuntimeException) {
                        if (--outstanding == 0) complete(id,"unavailable",fallback)
                    }
                }
            } catch (_: SecurityException) { permission = null; complete(id,"denied") }
            catch (_: RuntimeException) { permission = null; complete(id,"unavailable") }
        }
    }

    fun permissionResult() {
        val id = permission ?: return
        permission = null
        locate(false,id)
    }

    fun resume() {
        active = true
        val id = resumedRequest
        resumedRequest = null
        if (id != null) locate(false,id)
    }

    @JavascriptInterface fun stop() {
        host.runOnUiThread { permission = null; resumedRequest = null; cancel() }
    }

    @JavascriptInterface fun openSettings(device: Boolean) {
        host.runOnUiThread {
            if (!active) return@runOnUiThread
            val intent = if (device) Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
                else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:" + host.packageName))
            try { host.startActivity(intent) }
            catch (_: RuntimeException) {
                android.widget.Toast.makeText(host,Words.of(host).say("Open Settings and check location access for Daylight."),android.widget.Toast.LENGTH_LONG).show()
            }
        }
    }

    fun cancel() {
        running = null
        handler.removeCallbacks(timeout)
        signals.forEach { it.cancel() }
        signals.clear()
        fallback = null
    }
}
