package app.daylight.planner

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.time.*

class CalendarAlertsTest {
    private val dhaka = ZoneId.of("Asia/Dhaka")
    private fun time(day: String, hour: String = "09:00", zone: ZoneId = dhaka) =
        LocalDate.parse(day).atTime(LocalTime.parse(hour)).atZone(zone).toInstant().toEpochMilli()
    private fun item(vararg rules: String) = JSONObject().put("id", "lecture").put("name", "Private title")
        .put("date", "2024-01-01").put("time", "09:00").put("remind", true)
        .put("repeat", JSONArray(rules.toList())).put("states", JSONObject()).put("moves", JSONArray())
    private var plan = JSONObject()
    private fun advance(t: JSONObject, now: Long, zone: ZoneId = dhaka, change: Boolean = false): CalendarBatch {
        val copy = JSONObject()
        val result = advanceCalendar(JSONArray().put(t), copy, plan, now, zone, change)
        assertFalse(copy.toString().contains("Private title"))
        plan = JSONObject(copy.toString())
        return result
    }
    @Test fun allOrdinalsAndNumberedDays() {
        for (year in 2024..2027) for (month in 1..12) {
            val start = LocalDate.of(year, month, 1)
            val dates = (1..start.lengthOfMonth()).map { start.withDayOfMonth(it) }
            for (wd in 0..6) {
                val matching = dates.filter { it.dayOfWeek.value % 7 == wd }
                for (n in 1..4) assertEquals(listOf(matching[n-1]), dates.filter { calendarMatch(setOf("m${n}w$wd"), it) })
                assertEquals(listOf(matching.last()), dates.filter { calendarMatch(setOf("mLw$wd"), it) })
            }
            for (d in 1..31) assertEquals(dates.filter { it.dayOfMonth == d }, dates.filter { calendarMatch(setOf("day$d"), it) })
        }
    }
    @Test fun oneAlertForOverlappingRulesEvenAfterRebuild() {
        val t = item("m4w0","last","day28","monthEnd")
        val at = time("2027-02-28")
        assertEquals(at, advance(t, at-1000).next)
        val fired = advance(t, at)
        assertEquals(1, fired.due.size)
        assertEquals(time("2027-03-28"), fired.next)
        assertTrue(advance(t, at+5000).due.isEmpty())
        assertTrue(advance(t, at-1000).due.isEmpty())
        assertTrue(advance(t, at).due.isEmpty())
    }
    @Test fun newTimeLaterTheSameDay() {
        val t = item()
        val at = time("2024-01-01")
        advance(t, at-1000)
        assertEquals(1, advance(t, at).due.size)
        t.put("time","15:00")
        assertEquals(time("2024-01-01","15:00"), advance(t, at+60000).next)
        assertEquals(1, advance(t, time("2024-01-01","15:00")).due.size)
        plan = JSONObject().put("calendarSent", JSONObject().put("lecture","2024-01-01"))
        assertNull(advance(t, at+60000).next)
    }
    @Test fun leapDaysAndNoExpiryAfter42Days() {
        val t = item("day31")
        assertEquals(time("2024-03-31"), advance(t, time("2024-01-31")).next)
        assertEquals(time("2024-05-31"), advance(t, time("2024-03-31")).next)
        assertEquals(time("2024-02-29"), advance(item("monthEnd"), time("2024-02-01")).next)
        assertEquals(time("2025-03-29"), advance(item("day29"), time("2025-02-01")).next)
        assertEquals(time("2027-01-01"), advance(item("day1"), time("2026-12-31")).next)
    }
    @Test fun movedSkippedAndCompleted() {
        val t = item("second", "last").put("until","2024-04-28")
        t.getJSONObject("states").put("2024-03-10","skipped").put("2024-04-14","done")
        t.getJSONArray("moves").put(JSONObject().put("from","2024-03-31").put("to","2024-04-01"))
        assertEquals(time("2024-04-01"), advance(t, time("2024-03-01")).next)
        val result = advance(t, time("2024-04-01"))
        assertEquals(1, result.due.size)
        assertEquals(time("2024-04-28"), result.next)
        t.getJSONObject("states").put("2024-04-28","done")
        val done = advance(t, time("2024-04-28"))
        assertTrue(done.due.isEmpty())
        assertNull(done.next)
    }
    @Test fun disabledDeletedAndPastItemsStayQuiet() {
        val t = item()
        val before = time("2024-01-01")-1000
        assertEquals(before+1000, advance(t, before).next)
        val off = advance(t.put("remind",false), before+1000)
        assertTrue(off.due.isEmpty())
        assertNull(off.next)
        assertNull(advance(t.put("remind",true), before+2000).next)
        assertNull(advanceCalendar(JSONArray(),JSONObject(),plan,before,dhaka,false).next)
    }
    @Test fun differentItemsAtSameTimeAndZoneChange() {
        val list = JSONArray().put(item("wd1")).put(item("daily").put("id","secondItem"))
        val p = JSONObject()
        val start = time("2024-01-01")
        advanceCalendar(list,p,JSONObject(),start-5000,dhaka,false)
        assertEquals(2, advanceCalendar(list,JSONObject(),p,start,dhaka,false).due.size)
        val moved = advanceCalendar(list,JSONObject(),p,start,ZoneOffset.UTC,true)
        assertTrue(moved.due.isEmpty())
        assertEquals(time("2024-01-01","09:00",ZoneOffset.UTC),moved.next)
    }
    @Test fun phoneDstClockChanges() {
        val zone = ZoneId.of("America/New_York")
        val spring = item("second").put("time","02:30")
        assertEquals(time("2024-03-10","03:30",zone),advance(spring,time("2024-03-01"),zone).next)
        val fall = item("m1w0").put("time","01:30")
        val at = time("2024-11-03","01:30",zone)
        assertEquals(at,advance(fall,at-1,zone).next)
        assertEquals(1,advance(fall,at,zone).due.size)
        assertTrue(advance(fall,at+3600000,zone).due.isEmpty())
    }
}
