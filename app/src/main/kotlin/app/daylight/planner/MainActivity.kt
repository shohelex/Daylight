package app.daylight.planner

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.webkit.*
import android.widget.FrameLayout
import java.io.ByteArrayInputStream

private const val ORIGIN = "https://daylight.invalid/"
private val mime = mapOf("index.html" to "text/html", "app.css" to "text/css", "words.js" to "application/javascript",
    "words-bn.js" to "application/javascript", "words-ar.js" to "application/javascript", "words-ur.js" to "application/javascript", "words-hi.js" to "application/javascript",
    "words-id.js" to "application/javascript", "words-ms.js" to "application/javascript", "words-tr.js" to "application/javascript", "words-fr.js" to "application/javascript", "words-fa.js" to "application/javascript",
    "catalog.js" to "application/javascript", "volumes.js" to "application/javascript",
    "account.js" to "application/javascript", "local.js" to "application/javascript", "moon.js" to "application/javascript", "reading.js" to "application/javascript",
    "narrations.js" to "application/javascript", "timetable.js" to "application/javascript",
    "adhan.js" to "application/javascript", "prayers.js" to "application/javascript",
    "tasbeeh.js" to "application/javascript", "history.js" to "application/javascript", "alerts.js" to "application/javascript",
    "care.js" to "application/javascript", "notes.js" to "application/javascript", "themes.js" to "application/javascript", "model.js" to "application/javascript", "app.js" to "application/javascript")

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var look: LookBridge
    private val backups by lazy { BackupBridge(this) }
    private val drive by lazy { GoogleDriveBridge(this) }
    fun refreshMoon() {
        if(!isFinishing && !isDestroyed) web.evaluateJavascript("window.moonUpdated && window.moonUpdated()",null)
    }
    private val reader by lazy { Recitation(this) { state, verse ->
        if (!isDestroyed) web.evaluateJavascript("window.recitationState && window.recitationState('$state',$verse)",null)
    } }
    fun driveResult(state: String) {
        if (!isFinishing && !isDestroyed) web.evaluateJavascript(
            "window.driveResult && window.driveResult(" + org.json.JSONObject.quote(state) + ")", null)
    }
    @Volatile private var review = false
    @Volatile private var timetable = false
    @Volatile private var calendar = false
    @Volatile private var salah = ""
    fun popSalah(): String = salah.also { salah = "" }
    fun popCalendar(): Boolean = calendar.also { calendar = false }
    fun popTimetable(): Boolean = timetable.also { timetable = false }
    fun popReview(): Boolean = review.also { review = false }
    fun refreshReminders() { web.evaluateJavascript("window.refreshChecks && window.refreshChecks()", null) }
    fun backupResult(result: String) {
        web.evaluateJavascript("window.backupResult && window.backupResult('" + result + "')", null)
    }
    override fun onNewIntent(incoming: Intent) {
        super.onNewIntent(incoming)
        if (incoming.action == CALENDAR) { calendar = true; refreshReminders() }
        if (incoming.action == "app.daylight.planner.TIMETABLE") { timetable = true; refreshReminders() }
        if (incoming.action == REVIEW) { review = true; refreshReminders() }
        if (incoming.action == SALAH) { salah = incoming.getStringExtra("salah").orEmpty(); refreshReminders() }
    }
    @Deprecated("Document picker for API 30 and later")
    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        super.onActivityResult(request, result, data)
        if (request == 74) backups.selected(result, data)
        if (request == 75) drive.selected(result, data)
    }
    private val travel by lazy {
        TravelLocation(this) { payload ->
            web.evaluateJavascript("window.daylightPosition && window.daylightPosition($payload)", null)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        // A restored activity, or one reopened from Recents, still holds the intent of a
        // notification that was already opened.
        if (state == null && (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) {
            timetable = intent.action == "app.daylight.planner.TIMETABLE"
            calendar = intent.action == CALENDAR
            review = intent.action == REVIEW
            if (intent.action == SALAH) salah = intent.getStringExtra("salah").orEmpty()
        }
        if (Build.VERSION.SDK_INT >= 33) {
            setRecentsScreenshotEnabled(false)
            onBackInvokedDispatcher.registerOnBackInvokedCallback(0) { navigateBack() }
        }
        val frame = FrameLayout(this)
        look = LookBridge(this, frame)
        if (Build.VERSION.SDK_INT >= 30) {
            @Suppress("DEPRECATION")
            if (Build.VERSION.SDK_INT < 35) window.setDecorFitsSystemWindows(false)
            frame.setOnApplyWindowInsetsListener { v, insets ->
                val area = insets.getInsets(WindowInsets.Type.systemBars() or
                    WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                v.setPadding(area.left, area.top, area.right, area.bottom)
                look.inset(area.bottom)
                WindowInsets.CONSUMED
            }
        }
        web = WebView(this).apply {
            setBackgroundColor(look.page)
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            settings.apply {
                javaScriptEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                blockNetworkLoads = true
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                javaScriptCanOpenWindowsAutomatically = false
                setSupportMultipleWindows(false)
                cacheMode = WebSettings.LOAD_NO_CACHE
                if (Build.VERSION.SDK_INT >= 33) isAlgorithmicDarkeningAllowed = false
            }
            CookieManager.getInstance().setAcceptCookie(false)
            isLongClickable = false
            importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    // The page loads itself again after a change of language.
                    if (request.isForMainFrame && request.method == "GET" && request.url.toString() == ORIGIN + "index.html") return false
                    // Keep the planner WebView local. Only tapped contact and policy links can leave it.
                    if (!request.isForMainFrame || !request.hasGesture() || request.method != "GET") return true
                    val action = when (request.url.toString()) {
                        "mailto:shohel.expo@gmail.com" -> Intent.ACTION_SENDTO
                        "https://github.com/shohelex",
                        "https://shohelex.github.io/daylight/",
                        "https://shohelex.github.io/privacy.html",
                        "https://shohelex.github.io/terms.html" -> Intent.ACTION_VIEW
                        else -> return true
                    }
                    try {
                        startActivity(Intent(action, request.url))
                    } catch (_: ActivityNotFoundException) {
                        view.evaluateJavascript("notify(tr('No compatible app was found. Use the address shown above.'))", null)
                    } catch (_: SecurityException) {
                        view.evaluateJavascript("notify(tr('This device does not allow opening that link.'))", null)
                    }
                    return true
                }
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
                    val url = request.url.toString()
                    val name = url.removePrefix(ORIGIN)
                    val type = mime[name]
                    if (type != null && url == ORIGIN + name && request.method == "GET" &&
                        request.isForMainFrame == (name == "index.html")) {
                        return WebResourceResponse(type, "UTF-8", assets.open(name))
                    }
                    return WebResourceResponse("text/plain", "UTF-8", 403, "Blocked",
                        emptyMap(), ByteArrayInputStream(ByteArray(0)))
                }
            }
            addJavascriptInterface(travel, "TravelLocation")
            addJavascriptInterface(PlannerStore(applicationContext), "DaylightStore")
            addJavascriptInterface(ReminderBridge(this@MainActivity), "DaylightAlerts")
            addJavascriptInterface(backups, "DaylightBackup")
            addJavascriptInterface(drive, "DaylightDrive")
            addJavascriptInterface(MoonBridge(this@MainActivity), "DaylightMoon")
            addJavascriptInterface(reader, "DaylightAudio")
            addJavascriptInterface(TouchBridge(this@MainActivity), "DaylightTouch")
            addJavascriptInterface(look, "DaylightLook")
            loadUrl(ORIGIN + "index.html")
        }
        frame.addView(web, FrameLayout.LayoutParams(-1, -1))
        setContentView(frame)
        // The page paints these strips itself. Android resets these options when the content is set.
        @Suppress("DEPRECATION")
        if (Build.VERSION.SDK_INT < 35) {
            window.statusBarColor = Color.TRANSPARENT
            window.navigationBarColor = Color.TRANSPARENT
        }
        window.isNavigationBarContrastEnforced = false
        look.icons()
    }

    override fun onConfigurationChanged(next: Configuration) {
        super.onConfigurationChanged(next)
        web.evaluateJavascript("window.lookChanged && window.lookChanged()", null)
    }

    private fun navigateBack() {
        web.evaluateJavascript("window.daylightBack && window.daylightBack()") {
            if (it != "true" && !isFinishing) finish()
        }
    }

    @Deprecated("For devices before Android 13")
    override fun onBackPressed() = navigateBack()

    override fun onResume() {
        super.onResume()
        travel.resume()
        reader.active = true
        web.evaluateJavascript("window.daylightResume && window.daylightResume()", null)
    }

    override fun onPause() {
        web.evaluateJavascript("window.daylightPause && window.daylightPause()", null)
        travel.active = false
        reader.active = false
        travel.cancel()
        super.onPause()
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        if (code == 54) travel.permissionResult()
        if (code == 55) refreshReminders()
    }

    override fun onDestroy() {
        reader.detach()
        backups.clear()
        drive.clear()
        web.removeJavascriptInterface("DaylightTouch")
        web.removeJavascriptInterface("DaylightAudio")
        web.removeJavascriptInterface("DaylightDrive")
        web.removeJavascriptInterface("DaylightMoon")
        web.removeJavascriptInterface("DaylightBackup")
        web.removeJavascriptInterface("DaylightAlerts")
        web.removeJavascriptInterface("TravelLocation")
        web.removeJavascriptInterface("DaylightStore")
        web.destroy()
        super.onDestroy()
    }
}
