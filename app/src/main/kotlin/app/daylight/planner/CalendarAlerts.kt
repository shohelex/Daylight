package app.daylight.planner

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

internal data class CalendarNotice(val id: String, val title: String, val time: LocalTime)
internal data class CalendarBatch(val due: List<CalendarNotice>, val next: Long?)

// Same keys as model.js. A date satisfying several rules is still one occurrence.
internal fun calendarMatch(rules: Set<String>, day: LocalDate): Boolean {
    val wd = day.dayOfWeek.value % 7
    val d = day.dayOfMonth
    val n = (d - 1) / 7 + 1
    val left = day.lengthOfMonth() - d
    return "daily" in rules || "wd$wd" in rules || "day$d" in rules ||
        (left == 0 && "monthEnd" in rules) ||
        (n <= 4 && "m${n}w$wd" in rules) ||
        (left < 7 && "mLw$wd" in rules) ||
        (wd == 0 && ((n == 2 && "second" in rules) || (left < 7 && "last" in rules)))
}

// Only pending timestamps and delivered local times are kept in the encrypted alarm file.
// Read the current planner at each wakeup so edits and exceptions apply even after a reboot.
internal fun advanceCalendar(items: JSONArray, plan: JSONObject, previous: JSONObject, now: Long,
                             zone: ZoneId, resetZone: Boolean): CalendarBatch {
    val today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
    val pending = JSONObject()
    val sent = JSONObject()
    val priorAt = previous.optJSONObject("calendarAt")
    val priorSent = previous.optJSONObject("calendarSent")
    val due = mutableListOf<CalendarNotice>()
    var next: Long? = null
    for (i in 0 until items.length()) {
        val t = items.getJSONObject(i)
        if (!t.optBoolean("remind")) continue
        val id = t.getString("id")
        val start = LocalDate.parse(t.getString("date"))
        val at = LocalTime.parse(t.getString("time"))
        val until = t.optString("until").takeIf { it.isNotEmpty() }?.let { LocalDate.parse(it) }
        val states = t.getJSONObject("states")
        val moves = t.getJSONArray("moves")
        val repeat = t.getJSONArray("repeat")
        val rules = (0 until repeat.length()).map { repeat.getString(it) }.toSet()
        val moved = mutableSetOf<String>()
        val destinations = mutableSetOf<LocalDate>()
        var first: Long? = null
        val last = priorSent?.optString(id).orEmpty()
        if (last.isNotEmpty()) sent.put(id, last)
        fun consider(day: LocalDate, original: String) {
            // A new time later the same day is due again. Version 0.6.3 stored only the date.
            if (day < today || states.has(original) || sent.optString(id) in setOf("$day", "$day $at")) return
            // atZone shifts a nonexistent spring time forward and uses one offset in autumn.
            val local = day.atTime(at).atZone(zone)
            if (local.toLocalDate() != day) return
            val epoch = local.toInstant().toEpochMilli()
            if (epoch > now) first = minOf(first ?: epoch, epoch)
            else if (!resetZone && priorAt?.optLong(id) == epoch) {
                due.add(CalendarNotice(id, t.getString("name").take(100), local.toLocalTime()))
                sent.put(id, "$day $at")
            }
        }
        for (j in 0 until moves.length()) {
            val m = moves.getJSONObject(j)
            val from = m.getString("from")
            moved.add(from)
            val to = LocalDate.parse(m.getString("to"))
            if (destinations.add(to)) consider(to, from)
        }
        if (rules.isEmpty()) {
            if (start.toString() !in moved) consider(start, start.toString())
        } else {
            var day = maxOf(start, today)
            // A 31st can be 61 days away. Reset this guard on matches skipped by exceptions.
            var gap = 0
            while ((until == null || day <= until) && day.year <= 2199 && gap < 62) {
                if (calendarMatch(rules, day)) {
                    gap = 0
                    if (day.toString() !in moved && day !in destinations) {
                        consider(day, day.toString())
                        if ((first ?: Long.MAX_VALUE) <= day.atTime(at).atZone(zone).toInstant().toEpochMilli()) break
                    }
                } else gap++
                day = day.plusDays(1)
            }
        }
        first?.let { pending.put(id, it); next = minOf(next ?: it, it) }
    }
    plan.put("calendarAt", pending).put("calendarSent", sent)
    return CalendarBatch(due, next)
}
