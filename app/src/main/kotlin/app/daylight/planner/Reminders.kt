package app.daylight.planner

import android.Manifest
import android.app.*
import android.content.*
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioManager
import android.os.Build
import android.webkit.JavascriptInterface
import android.net.Uri
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

// Android fixes a channel's sound and pop-up when it is created, so each kind of alert has its own.
private const val REVIEWS = "daylight-review"
private const val ITEMS = "daylight-alarm"
private const val FASTING = "daylight-fasting"
private const val SALAH_TIMES = "daylight-salah"
private const val NOTICE = 204
private const val ITEM = 205
private const val SAMPLE = 206
private const val SAMPLE_ACTION = "app.daylight.planner.SAMPLE"
const val REVIEW = "app.daylight.planner.REVIEW"
const val CALENDAR = "app.daylight.planner.CALENDAR"
const val SALAH = "app.daylight.planner.SALAH"

private const val TIMED = 640
private fun precise(c: Context) = Build.VERSION.SDK_INT < 31 ||
    c.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

private object Alerts {
    private fun channels(n: NotificationManager, words: Words) {
        fun add(id: String, name: String, level: Int, about: String, setup: NotificationChannel.() -> Unit) =
            n.createNotificationChannel(NotificationChannel(id, words.say(name), level).apply {
                description = words.say(about)
                lockscreenVisibility = Notification.VISIBILITY_PRIVATE
                setup()
            })
        add(REVIEWS, "Daily check-ins", NotificationManager.IMPORTANCE_DEFAULT, "Prayer reviews and Qaza follow-ups") {}
        add(ITEMS, "Calendar reminders", NotificationManager.IMPORTANCE_HIGH, "Pop up and ring at the time you set, using the alarm volume") {
            setSound(Settings.System.DEFAULT_ALARM_ALERT_URI, AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            vibrationPattern = longArrayOf(0, 700, 400, 700, 400, 700)
        }
        add(FASTING, "Fasting & forbidden times", NotificationManager.IMPORTANCE_HIGH, "Pop up with the notification sound") {
            vibrationPattern = longArrayOf(0, 400, 250, 400)
        }
        add(SALAH_TIMES, "Salah & jamaat times", NotificationManager.IMPORTANCE_HIGH, "Pop up and vibrate without a sound") {
            setSound(null, null)
            vibrationPattern = longArrayOf(0, 500, 300, 500)
        }
    }

    fun allowed(c: Context): Boolean {
        val n = c.getSystemService(NotificationManager::class.java)
        channels(n, Words.of(c))
        return n.areNotificationsEnabled()
    }

    // What on this phone can stop or silence a reminder. The app names each one and links to its setting.
    fun trouble(c: Context): List<String> {
        val n = c.getSystemService(NotificationManager::class.java)
        if (!allowed(c)) return listOf("off")
        val found = mutableListOf<String>()
        if (!precise(c)) found.add("late")
        if (c.getSystemService(ActivityManager::class.java).isBackgroundRestricted) found.add("restricted")
        for ((name, id) in listOf("items" to ITEMS, "salah" to SALAH_TIMES, "fasting" to FASTING))
            if ((n.getNotificationChannel(id)?.importance ?: 0) < NotificationManager.IMPORTANCE_HIGH) found.add(name)
        if (c.getSystemService(AudioManager::class.java).getStreamVolume(AudioManager.STREAM_ALARM) == 0) found.add("quiet")
        return found
    }

    fun channel(name: String) = when (name) { "items" -> ITEMS; "salah" -> SALAH_TIMES; "fasting" -> FASTING; else -> REVIEWS }

    private fun intent(c: Context, code: Int, action: String) = PendingIntent.getBroadcast(c, code,
        Intent(c, ReminderReceiver::class.java).setAction(action),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun opening(c: Context, code: Int, action: String, extra: String? = null) = PendingIntent.getActivity(c, code,
        Intent(c, MainActivity::class.java).setAction(action).putExtra("salah", extra)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    // A calendar reminder is set as an alarm clock, which Android never holds back to save battery.
    private fun wake(c: Context, at: Long?, code: Int, action: String) {
        val alarms = c.getSystemService(AlarmManager::class.java)
        val alarm = intent(c, code, action)
        if (at == null) return alarms.cancel(alarm)
        if (precise(c)) try {
            if (code == NOTICE) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm)
            else alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, opening(c, code, CALENDAR)), alarm)
            return
        } catch (_: SecurityException) { /* Access was withdrawn a moment ago. */ }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm)
    }

    // Goes through the same alarm, channel and receiver as a real reminder, so it can be tried with the phone locked.
    fun sample(c: Context) = wake(c, System.currentTimeMillis() + 10000, SAMPLE, SAMPLE_ACTION)
    fun showSample(c: Context) {
        if (!allowed(c)) return
        c.getSystemService(NotificationManager::class.java).notify(SAMPLE, Notification.Builder(c, ITEMS)
            .setSmallIcon(android.R.drawable.ic_popup_reminder).setCategory(Notification.CATEGORY_ALARM)
            .setContentTitle(Words.of(c).say("Test reminder")).setContentText(Words.of(c).say("Calendar reminders pop up, ring and vibrate like this."))
            .setAutoCancel(true).setContentIntent(opening(c, SAMPLE, Intent.ACTION_MAIN)).build())
    }

    fun send(c: Context) {
        if (!allowed(c)) return
        val open = opening(c, NOTICE, REVIEW)
        val notification = Notification.Builder(c, REVIEWS)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle("Daylight").setContentText(Words.of(c).say("Ready for a check-in? Tap to review."))
            .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true)
            .setContentIntent(open).build()
        c.getSystemService(NotificationManager::class.java).notify(NOTICE, notification)
    }

    private fun timedNotice(c: Context, event: TimeAlert, now: Long, zone: ZoneId) {
        val words = Words.of(c)
        val (title, body) = event.message(now, zone, words)
        val id = TIMED + event.slot
        val prayer = event.salah
        val open = if (prayer == null) opening(c, id, "app.daylight.planner.TIMETABLE") else opening(c, id, SALAH, prayer)
        fun builder() = Notification.Builder(c, if (prayer == null) FASTING else SALAH_TIMES)
            .setSmallIcon(android.R.drawable.ic_popup_reminder).setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(open).setAutoCancel(true)
        val private = builder()
        if (prayer != null) event.places.forEachIndexed { i, (label, place) ->
            private.addAction(Notification.Action.Builder(null, words.say(label),
                opening(c, id + 20 * (i + 1), SALAH, "$prayer|$place")).build())
        }
        val notice = private.setVisibility(Notification.VISIBILITY_PRIVATE)
            .setPublicVersion(builder().setContentTitle("Daylight").setContentText(words.say("Time reminder")).build())
            .setContentTitle(title).setContentText(body).setTimeoutAfter(event.expires - now).build()
        c.getSystemService(NotificationManager::class.java).notify(id, notice)
    }

    private fun calendarNotice(c: Context, entry: CalendarNotice, now: Long) {
        val open = opening(c, ITEM, CALENDAR)
        val local = Instant.ofEpochMilli(now).atZone(ZoneId.systemDefault())
        val end = local.toLocalDate().plusDays(1).atStartOfDay(local.zone).toInstant().toEpochMilli()
        val words = Words.of(c)
        val clock = words.clock(entry.time.format(DateTimeFormatter.ofPattern(words.timePattern, words.locale)))
        fun builder() = Notification.Builder(c, ITEMS)
            .setSmallIcon(android.R.drawable.ic_popup_reminder).setCategory(Notification.CATEGORY_ALARM)
            .setContentIntent(open).setAutoCancel(true)
        val notice = builder().setVisibility(Notification.VISIBILITY_PRIVATE)
            .setPublicVersion(builder().setContentTitle("Daylight").setContentText(words.say("Calendar reminder")).build())
            .setContentTitle(entry.title).setContentText(words.say("Calendar · {0} · Tap to view today", clock))
            .setTimeoutAfter(end - now).build()
        c.getSystemService(NotificationManager::class.java).notify("calendar-" + entry.id, ITEM, notice)
    }

    fun dismiss(c: Context, prayer: Int) =
        c.getSystemService(NotificationManager::class.java).cancel(TIMED + 8 + prayer)

    // One encrypted queue. Reviews and prayer times share a wakeup. Calendar reminders have their own.
    @Synchronized fun update(c: Context, replacement: String? = null, event: String? = null): Boolean {
        val file = PlannerStore(c, "daylight-alerts.enc")
        val old = file.read() ?: return false
        val plan = JSONObject(replacement ?: old.ifEmpty { "{}" })
        val n = c.getSystemService(NotificationManager::class.java)
        val previous = JSONObject(old.ifEmpty { "{}" })
        if (!plan.optBoolean("calendar") && previous.optBoolean("calendar")) {
            for (posted in n.activeNotifications) if (posted.id == ITEM) n.cancel(posted.tag, posted.id)
        }
        if (!plan.optBoolean("enabled")) {
            wake(c, null, NOTICE, REVIEW)
            wake(c, null, ITEM, CALENDAR)
            n.cancel(NOTICE)
            for (i in 0..12) n.cancel(TIMED + i)
            return old.isEmpty() || file.save("{}")
        }
        if (replacement != null) keepEvents(plan, previous)
        val now = System.currentTimeMillis()
        val zoneChanged = event == Intent.ACTION_TIMEZONE_CHANGED
        val batch = advanceQueue(plan, now, zoneChanged)
        val calendar = if (plan.optBoolean("calendar")) {
            val data = JSONObject(checkNotNull(PlannerStore(c).read()))
            advanceCalendar(data.getJSONArray("items"), plan, previous, now, ZoneId.systemDefault(), zoneChanged)
        } else CalendarBatch(emptyList(), null)
        if (!file.save(plan.toString())) return false
        if (replacement != null && replacement != old) n.cancel(NOTICE)
        if (!allowed(c)) {
            wake(c, null, NOTICE, REVIEW)
            wake(c, null, ITEM, CALENDAR)
            return false
        }
        wake(c, batch.next, NOTICE, REVIEW)
        wake(c, calendar.next, ITEM, CALENDAR)
        for (entry in calendar.due) calendarNotice(c, entry, now)
        if (replacement == null) {
            if (batch.reviewDue) send(c)
            val zone = runCatching { ZoneId.of(plan.optString("zone")) }.getOrDefault(ZoneId.systemDefault())
            val news = if (plan.optBoolean("moon")) moonNews(c) else null
            for (item in batch.due) if (fastingAlert(item, news)) timedNotice(c, item, now, zone)
        }
        return true
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        Thread {
            try {
                if (intent.action == SAMPLE_ACTION) Alerts.showSample(context.applicationContext)
                else Alerts.update(context.applicationContext, event = intent.action)
            } catch (_: Exception) { /* The next foreground resume rebuilds the queue. */ }
            finally { pending.finish() }
        }.start()
    }
}

class ReminderBridge(private val host: MainActivity) {
    @JavascriptInterface fun enabled() = try { Alerts.allowed(host) } catch (_: Exception) { false }
    @JavascriptInterface fun preciseEnabled() = precise(host)
    @JavascriptInterface fun requestPrecise() {
        if (Build.VERSION.SDK_INT < 31 || precise(host)) return
        host.runOnUiThread {
            try {
                host.startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:" + host.packageName)))
            } catch (_: Exception) {
                android.widget.Toast.makeText(host, Words.of(host).say("Open Alarms & reminders in Android settings."), android.widget.Toast.LENGTH_LONG).show()
            }
        }
    }
    @JavascriptInterface fun trouble(): String = try { JSONArray(Alerts.trouble(host)).toString() } catch (_: Exception) { "[]" }
    // Opens the Android screen for one entry of the list above.
    @JavascriptInterface fun settings(name: String) {
        if (name == "late") return requestPrecise()
        val target = when (name) {
            "quiet" -> Intent(Settings.ACTION_SOUND_SETTINGS)
            "restricted" -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + host.packageName))
            "off" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, host.packageName)
            else -> Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, host.packageName)
                .putExtra(Settings.EXTRA_CHANNEL_ID, Alerts.channel(name))
        }
        host.runOnUiThread {
            try { host.startActivity(target) } catch (_: Exception) {
                android.widget.Toast.makeText(host, Words.of(host).say("Open Daylight in Android settings."), android.widget.Toast.LENGTH_LONG).show()
            }
        }
    }
    @JavascriptInterface fun request() {
        host.runOnUiThread {
            if (Build.VERSION.SDK_INT >= 33 &&
                host.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                host.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 55)
            } else host.refreshReminders()
        }
    }
    @JavascriptInterface fun replace(json: String): Boolean = try {
        json.length < 200000 && Alerts.update(host.applicationContext, json)
    } catch (_: Exception) { false }
    @JavascriptInterface fun test(): Boolean = try {
        if (enabled()) { Alerts.sample(host.applicationContext); true } else false
    } catch (_: Exception) { false }
    @JavascriptInterface fun takeReview() = host.popReview()
    @JavascriptInterface fun takeTimetable() = host.popTimetable()
    @JavascriptInterface fun takeCalendar() = host.popCalendar()
    // "2026-12-28|1" or "2026-12-28|1|masjid". The page checks it before use.
    @JavascriptInterface fun takeSalah(): String = host.popSalah().also {
        it.split('|').getOrNull(1)?.toIntOrNull()?.let { i -> if (i in 0..4) Alerts.dismiss(host, i) }
    }
}
