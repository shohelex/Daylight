package app.daylight.planner

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.time.ZoneId

class AlertPlanTest {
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
    @Test fun messagesUseRealRemainingTime() {
        val zone=ZoneId.of("Asia/Dhaka")
        assertEquals("Iftar in 5 min", TimeAlert(0,1,900000,900000).message(600000,zone).first)
        assertTrue(TimeAlert(0,0,300000,300000).message(0,zone).second.contains("6:05 AM"))
        for (k in 2..7) assertTrue(TimeAlert(0,k,100,100).message(0,zone).first.endsWith(if(k%2==0)"started" else "ended"))
    }
}
