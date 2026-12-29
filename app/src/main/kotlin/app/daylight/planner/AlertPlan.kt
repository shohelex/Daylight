package app.daylight.planner

import org.json.JSONArray
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

private val salahNames = listOf("Fajr", "Dhuhr", "Asr", "Maghrib", "Isha")

// Codes 0 and 1 are fasting alerts. The three pairs 2..7 are solar starts and ends.
// 8..12 are the five Salah times and 13..17 their jamaat. The boundary is the jamaat, if one is set.
// Retain only times, dates and event codes. No prayer logs, comments or location coordinates.
internal data class TimeAlert(val at: Long, val kind: Int, val boundary: Long, val expires: Long, val day: String = "") {
    // A jamaat reminder takes the place of the notice that its prayer time has started.
    val slot get() = if (kind < 13) kind else kind - 5
    val salah get() = if (kind < 8) null else "$day|${slot - 8}"
    // On Friday, Jumu’ah takes the place of Dhuhr.
    private val jumuah get() = kind >= 8 && slot == 9 && runCatching { LocalDate.parse(day).dayOfWeek == DayOfWeek.FRIDAY }.getOrDefault(false)
    val places get() = if (jumuah) listOf("Prayed Jumu’ah" to "masjid", "Prayed Dhuhr" to "home")
        else listOf("Prayed at Masjid" to "masjid", "Prayed at Home" to "home")
    fun message(now: Long, zone: ZoneId, words: Words = Words.English): Pair<String, String> {
        val clock = DateTimeFormatter.ofPattern(words.timePattern, words.locale).withZone(zone)
        val time = words.clock(clock.format(Instant.ofEpochMilli(boundary)))
        fun name(i: Int) = words.say(if (jumuah) "Jumu’ah" else salahNames[i])
        if (kind < 2) {
            val minutes = ((boundary - now + 59999L) / 60000L).coerceAtLeast(1L)
            return words.say(if (kind == 0) "Suhoor ends in {0} min" else "Iftar in {0} min", minutes) to
                words.say("{0} at {1}", words.say(if (kind == 0) "Fajr" else "Maghrib"), time) + " · ${zone.id}"
        }
        if (kind >= 13) {
            val prayer = if (jumuah) name(1) else words.say("{0} jamaat", name(kind - 13))
            val minutes = (boundary - now + 59999L) / 60000L
            return (if (minutes > 0) words.say("{0} in {1} min", prayer, minutes) else words.say("{0} · {1}", prayer, time)) to
                words.say("At {0}", time) + " · ${zone.id}"
        }
        if (kind >= 8) return words.say("{0} time has started", name(kind - 8)) to
            (if (boundary > at) words.say("{0} at {1}", words.say(if (jumuah) "Jumu’ah" else "Jamaat"), time)
            else words.say("Since {0}", time)) + " · ${zone.id}"
        val name = words.say(listOf("Sunrise", "Zawal", "Sunset")[(kind - 2) / 2])
        val end = words.say("Estimated end {0}", time)
        return if (kind % 2 == 0) words.say("{0} caution has started", name) to "$end · ${zone.id}"
        else words.say("{0} caution has ended", name) to "$end · " + words.say("Follow local guidance")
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
    require(old.length() <= 2048 && events.length() <= 2048)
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
        val event = TimeAlert(row.getLong(0), row.getInt(1), row.getLong(2), row.getLong(3), row.optString(4))
        require(event.kind in 0..17 && event.at <= event.boundary && event.at < event.expires)
        if (event.at > now) {
            future.put(row)
            consider(event.at)
        } else if (now < event.expires && !resetZone) {
            if (event.at >= (due[event.kind]?.at ?: 0)) due[event.kind] = event
        }
    }
    plan.put("times", times).put("events", future)
    return AlertBatch(due.values.sortedBy { it.at }, review, next)
}
