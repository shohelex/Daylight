package app.daylight.planner

import android.Manifest
import android.app.*
import android.content.*
import android.content.pm.PackageManager
import android.os.Build
import android.webkit.JavascriptInterface
import android.net.Uri
import android.provider.Settings
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private const val CHANNEL = "daylight-review"
private const val NOTICE = 204
const val REVIEW = "app.daylight.planner.REVIEW"
const val CALENDAR = "app.daylight.planner.CALENDAR"

private const val TIMED = 640
private fun precise(c: Context) = Build.VERSION.SDK_INT < 31 ||
    c.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

private object Alerts {
    fun allowed(c: Context): Boolean {
        val n = c.getSystemService(NotificationManager::class.java)
        n.createNotificationChannel(NotificationChannel(CHANNEL, "Daily check-ins", NotificationManager.IMPORTANCE_DEFAULT)
            .apply { lockscreenVisibility = Notification.VISIBILITY_PRIVATE })
        return n.areNotificationsEnabled() && n.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
    }

    private fun intent(c: Context) = PendingIntent.getBroadcast(c, NOTICE,
        Intent(c, ReminderReceiver::class.java).setAction(REVIEW),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    fun send(c: Context) {
        if (!allowed(c)) return
        val open = PendingIntent.getActivity(c, NOTICE, Intent(c, MainActivity::class.java)
            .setAction(REVIEW).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification = Notification.Builder(c, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle("Daylight").setContentText("Ready for a check-in? Tap to review.")
            .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true)
            .setContentIntent(open).build()
        c.getSystemService(NotificationManager::class.java).notify(NOTICE, notification)
    }

    private fun timedNotice(c: Context, event: TimeAlert, now: Long, zone: ZoneId) {
        val (title, body) = event.message(now, zone)
        val id = TIMED + event.kind
        val open = PendingIntent.getActivity(c, id, Intent(c, MainActivity::class.java)
            .setAction("app.daylight.planner.TIMETABLE")
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        fun builder() = Notification.Builder(c, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentIntent(open).setAutoCancel(true)
        val notice = builder().setVisibility(Notification.VISIBILITY_PRIVATE)
            .setPublicVersion(builder().setContentTitle("Daylight").setContentText("Time reminder").build())
            .setContentTitle(title).setContentText(body).setTimeoutAfter(event.expires - now).build()
        c.getSystemService(NotificationManager::class.java).notify(id, notice)
    }

    private fun calendarNotice(c: Context, entry: CalendarNotice, now: Long) {
        val open = PendingIntent.getActivity(c, 205, Intent(c, MainActivity::class.java)
            .setAction(CALENDAR).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val local = Instant.ofEpochMilli(now).atZone(ZoneId.systemDefault())
        val end = local.toLocalDate().plusDays(1).atStartOfDay(local.zone).toInstant().toEpochMilli()
        val clock = entry.time.format(DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH))
        fun builder() = Notification.Builder(c, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentIntent(open).setAutoCancel(true)
        val notice = builder().setVisibility(Notification.VISIBILITY_PRIVATE)
            .setPublicVersion(builder().setContentTitle("Daylight").setContentText("Calendar reminder").build())
            .setContentTitle(entry.title).setContentText("Calendar · $clock · Tap to view today")
            .setTimeoutAfter(end - now).build()
        c.getSystemService(NotificationManager::class.java).notify("calendar-" + entry.id, 205, notice)
    }

    // One encrypted queue and one wakeup, including coincident reviews and time reminders.
    @Synchronized fun update(c: Context, replacement: String? = null, event: String? = null): Boolean {
        val file = PlannerStore(c, "daylight-alerts.enc")
        val old = file.read() ?: return false
        val plan = JSONObject(replacement ?: old.ifEmpty { "{}" })
        val alarms = c.getSystemService(AlarmManager::class.java)
        val alarm = intent(c)
        val n = c.getSystemService(NotificationManager::class.java)
        val previous = JSONObject(old.ifEmpty { "{}" })
        if (!plan.optBoolean("calendar") && previous.optBoolean("calendar")) {
            for (posted in n.activeNotifications) if (posted.id == 205) n.cancel(posted.tag, posted.id)
        }
        if (!plan.optBoolean("enabled")) {
            alarms.cancel(alarm)
            n.cancel(NOTICE)
            for (i in 0..7) n.cancel(TIMED + i)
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
            alarms.cancel(alarm)
            return false
        }
        val at = listOfNotNull(batch.next, calendar.next).minOrNull()
        if (at == null) alarms.cancel(alarm)
        else if (precise(c)) {
            try { alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm) }
            catch (_: SecurityException) { alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm) }
        } else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm)
        for (entry in calendar.due) calendarNotice(c, entry, now)
        if (replacement == null) {
            if (batch.reviewDue) send(c)
            val zone = runCatching { ZoneId.of(plan.optString("zone")) }.getOrDefault(ZoneId.systemDefault())
            for (item in batch.due) timedNotice(c, item, now, zone)
        }
        return true
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        Thread {
            try { Alerts.update(context.applicationContext, event = intent.action) }
            catch (_: Exception) { /* The next foreground resume rebuilds the queue. */ }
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
                android.widget.Toast.makeText(host, "Open Alarms & reminders in Android settings.", android.widget.Toast.LENGTH_LONG).show()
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
        json.length < 110000 && Alerts.update(host.applicationContext, json)
    } catch (_: Exception) { false }
    @JavascriptInterface fun test(): Boolean = try {
        if (enabled()) { Alerts.send(host); true } else false
    } catch (_: Exception) { false }
    @JavascriptInterface fun takeReview() = host.popReview()
    @JavascriptInterface fun takeTimetable() = host.popTimetable()
    @JavascriptInterface fun takeCalendar() = host.popCalendar()
}
