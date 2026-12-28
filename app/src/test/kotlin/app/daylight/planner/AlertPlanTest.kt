package app.daylight.planner

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.time.ZoneId

class AlertPlanTest {
    @Test fun fridayAnnouncesJumuahInPlaceOfDhuhr() {
        val zone = java.time.ZoneId.of("Asia/Dhaka")
        val start = java.time.ZonedDateTime.of(2026, 12, 25, 12, 0, 0, 0, zone).toInstant().toEpochMilli()
        val jamaat = start + 75 * 60000L
        fun alert(kind: Int, at: Long, day: String) = TimeAlert(at, kind, jamaat, jamaat + 3600000L, day)
        assertEquals("Jumu’ah time has started" to "Jumu’ah at 1:15 PM · Asia/Dhaka", alert(9, start, "2026-12-25").message(start, zone))
        assertEquals("Jumu’ah in 15 min", alert(14, jamaat - 900000L, "2026-12-25").message(jamaat - 900000L, zone).first)
        assertEquals(listOf("Prayed Jumu’ah" to "masjid", "Prayed Dhuhr" to "home"), alert(14, start, "2026-12-25").places)
        // Every other prayer and day keeps its own name, and so does a row without a readable date.
        assertEquals("Asr jamaat in 15 min", alert(15, jamaat - 900000L, "2026-12-25").message(jamaat - 900000L, zone).first)
        assertEquals("Dhuhr time has started", alert(9, start, "2026-12-26").message(start, zone).first)
        assertEquals("Dhuhr time has started", alert(9, start, "").message(start, zone).first)
        assertEquals("Prayed at Home" to "home", alert(9, start, "2026-12-26").places[1])
    }

    private fun plan(events: String) = JSONObject("""{"checks":false,"clock":"20:00","times":[],"events":$events}""")
    @Test fun simultaneousAndOnce() {
        val p = plan("[[100,1,200,200],[100,6,200,200],[200,7,200,500]]")
        assertEquals(100L, advanceQueue(p,90,false).next)
        val hit = advanceQueue(p,100,false)
        assertEquals(listOf(1,6),hit.due.map { it.kind })
        assertEquals(200L,hit.next)
        assertTrue(advanceQueue(p,100,false).due.isEmpty())
        assertEquals(7,advanceQueue(p,200,false).due.single().kind)
        assertNull(advanceQueue(p,501,false).next)
    }
    @Test fun suppressExpiredAndSuperseded() {
        val p = plan("[[100,0,400,200],[200,0,400,400],[201,2,300,300]]")
        assertEquals(200L,advanceQueue(p,300,false).due.single().at)
        assertTrue(advanceQueue(plan("[[10,1,100,100]]"),100,false).due.isEmpty())
    }
    @Test fun zoneChange() {
        val p=plan("[[200,4,400,400]]")
        assertNull(advanceQueue(p,100,true).next)
        val manual=plan("[[200,4,400,400]]").put("auto",false)
        assertEquals(200L,advanceQueue(manual,100,true).next)
    }
    @Test fun keepAlertsUntilLocationReturns() {
        fun saved() = plan("[[200,1,400,400]]").put("enabled",true).put("zone","Asia/Dhaka").put("basis","a")
        fun waiting() = plan("[]").put("awaiting",true).put("zone","Asia/Dhaka").put("basis","a")
        fun next(p: JSONObject, old: JSONObject): Long? { keepEvents(p,old); return advanceQueue(p,100,false).next }
        assertEquals(200L,next(waiting(),saved()))
        assertNull(next(waiting().put("awaiting",false),saved()))
        assertNull(next(waiting().put("zone","Europe/London"),saved()))
        assertNull(next(waiting().put("basis","b"),saved()))
        assertNull(next(waiting(),saved().put("enabled",false)))
        assertNull(next(waiting(),JSONObject()))
    }
    @Test fun legacyReview() {
        val p=JSONObject("""{"clock":"20:00","times":[100,300]}""")
        val batch=advanceQueue(p,100,false)
        assertTrue(batch.reviewDue)
        assertEquals(300L,batch.next)
        assertNotNull(advanceQueue(p,300,false).next)
    }
    @Test fun salahAndJamaat() {
        val zone=ZoneId.of("Asia/Dhaka")
        // Dhuhr starts at 6:20 AM here, with its jamaat 20 minutes later and a reminder 15 minutes before it.
        val p = plan("[[1200000,9,2400000,9000000,\"2026-12-28\"],[1500000,14,2400000,9000000,\"2026-12-28\"]]")
        assertEquals(1200000L, advanceQueue(p,0,false).next)
        val start = advanceQueue(p,1200000,false)
        assertEquals(1500000L, start.next)
        assertEquals("Dhuhr time has started", start.due.single().message(1200000,zone).first)
        assertTrue(start.due.single().message(1200000,zone).second.startsWith("Jamaat at 6:40 AM"))
        val jamaat = advanceQueue(p,1500000,false).due.single()
        assertEquals("Dhuhr jamaat in 15 min", jamaat.message(1500000,zone).first)
        assertEquals("Dhuhr jamaat · 6:40 AM", jamaat.message(2400000,zone).first)
        // Both use one notification, and it opens the right prayer and day.
        assertEquals(start.due.single().slot, jamaat.slot)
        assertEquals("2026-12-28|1", jamaat.salah)
        assertEquals((8..12).toList(), (13..17).map { TimeAlert(0,it,1,1).slot })
        assertNull(TimeAlert(0,7,1,1).salah)
        assertTrue(TimeAlert(5,12,5,9).message(5,zone).second.startsWith("Since"))
        assertThrows(IllegalArgumentException::class.java) { advanceQueue(plan("[[5,18,5,9]]"),0,false) }
    }
    // A phone that was off delivers the newest notice last, so it is the one that stays.
    @Test fun lateNoticesKeepTheirOrder() =
        assertEquals(listOf(9,14,1), advanceQueue(plan("[[300,1,900,900],[200,14,900,900,\"2026-12-28\"],[100,9,900,900,\"2026-12-28\"]]"),400,false).due.map { it.kind })
    @Test fun messagesUseRealRemainingTime() {
        val zone=ZoneId.of("Asia/Dhaka")
        assertEquals("Iftar in 5 min", TimeAlert(0,1,900000,900000).message(600000,zone).first)
        assertTrue(TimeAlert(0,0,300000,300000).message(0,zone).second.contains("6:05 AM"))
        for (k in 2..7) assertTrue(TimeAlert(0,k,100,100).message(0,zone).first.endsWith(if(k%2==0)"started" else "ended"))
    }
}
