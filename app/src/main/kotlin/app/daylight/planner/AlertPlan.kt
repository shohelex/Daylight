package app.daylight.planner

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

// Codes 0 and 1 are fasting alerts. The three pairs 2..7 are solar starts and ends.
// Retain only times and event codes. No prayer logs, comments or location coordinates.
internal data class TimeAlert(val at: Long, val kind: Int, val boundary: Long, val expires: Long) {
    fun message(now: Long, zone: ZoneId): Pair<String, String> {
        val local = DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH).withZone(zone)
        val time = local.format(Instant.ofEpochMilli(boundary))
        if (kind < 2) {
            val minutes = ((boundary - now + 59999L) / 60000L).coerceAtLeast(1L)
            val label = if (kind == 0) "Suhoor ends" else "Iftar"
            val prayer = if (kind == 0) "Fajr" else "Maghrib"
            return "$label in $minutes min" to "$prayer at $time · ${zone.id}"
        }
        val name = listOf("Sunrise", "Zawal", "Sunset")[(kind - 2) / 2]
        return if (kind % 2 == 0) "$name caution has started" to "Estimated end $time · ${zone.id}"
        else "$name caution has ended" to "Estimated end $time · Follow local guidance"
    }
}

internal data class AlertBatch(val due: List<TimeAlert>, val reviewDue: Boolean, val next: Long?)

// Automatic location is unknown on every launch until a fix arrives, and a lookup can fail.
// Keep the queue from the last fix when the time zone and reminder choices still match.
internal fun keepEvents(plan: JSONObject, previous: JSONObject) {
    if (!plan.optBoolean("awaiting") || !previous.optBoolean("enabled")) return
    if (listOf("zone", "basis").any { plan.optString(it) != previous.optString(it) }) return
    previous.optJSONArray("events")?.let { plan.put("events", it) }
}

internal fun advanceQueue(plan: JSONObject, now: Long, resetZone: Boolean): AlertBatch {
    val checks = plan.optBoolean("checks", true)
    val old = plan.optJSONArray("times") ?: JSONArray()
    val events = plan.optJSONArray("events") ?: JSONArray()
    require(old.length() <= 2048 && events.length() <= 1024)
    var next: Long? = null
    fun consider(at: Long) { next = minOf(next ?: at, at) }
    var review = false
    val times = JSONArray()
    if (checks) {
        if (!resetZone) for (i in 0 until old.length()) {
            val at = old.getLong(i)
            if (at > now) { times.put(at); consider(at) }
            else if (now - at < 86400000L) review = true
        }
        if (times.length() == 0) {
            val local = Instant.ofEpochMilli(now).atZone(ZoneId.systemDefault())
            var fallback = local.with(LocalTime.parse(plan.getString("clock")))
            if (!fallback.isAfter(local)) fallback = fallback.plusDays(1)
            val at = fallback.toInstant().toEpochMilli()
            times.put(at)
            consider(at)
        }
    }
    val future = JSONArray()
    val due = mutableMapOf<Int, TimeAlert>()
    if (!resetZone || !plan.optBoolean("auto", true)) for (i in 0 until events.length()) {
        val row = events.getJSONArray(i)
        val event = TimeAlert(row.getLong(0), row.getInt(1), row.getLong(2), row.getLong(3))
        require(event.kind in 0..7 && event.at <= event.boundary && event.at < event.expires)
        if (event.at > now) {
            future.put(row)
            consider(event.at)
        } else if (now < event.expires && !resetZone) {
            if (event.at >= (due[event.kind]?.at ?: 0)) due[event.kind] = event
        }
    }
    plan.put("times", times).put("events", future)
    return AlertBatch(due.values.toList(), review, next)
}
