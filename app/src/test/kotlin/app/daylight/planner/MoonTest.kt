package app.daylight.planner

import java.time.LocalDate
import org.junit.Test
import org.junit.Assert.*

class MoonTest {
    private val d = LocalDate.of(2026,12,22)
    private fun page(n:Int) = "<p>Today’s Islamic date in Bangladesh is <b>$n Rajab 1448 AH</b> ( Tuesday, December 22, 2026 ), following the National Moon Sighting Standard.</p>"
    @Test fun dates() {
        assertEquals(LunarDay(12,7,1448,"regional"),MoonFeed.published(d,page(12)))
        assertEquals(LunarDay(13,7,1448,"regional"),MoonFeed.published(d.plusDays(1),page(12)))
        assertNull(MoonFeed.published(d.plusDays(2),page(12)))
        assertNull(MoonFeed.published(d.plusDays(1),page(29)))
        assertNull(MoonFeed.published(d.plusDays(1),page(30)))
        assertNull(MoonFeed.published(d,"unavailable"))
    }
    @Test fun local() {
        val text="""{"gregorianDate":"10-03-2025","hijriDate":"09-09-1446"}"""
        assertEquals(LunarDay(9,9,1446,"bd"),MoonFeed.announced(LocalDate.of(2025,3,10),text))
        assertThrows(Exception::class.java){MoonFeed.announced(d,text)}
    }
    private val file="Daylight\n1448-07 = 2026-12-11   Rajab\r\n 1448-8=2027-01-09 note\n1448-09 = ?  Ramadan\n1448-10 = 2027-03-10\n1448-11 = 2027-04-30\n1448-13 = 2027-06-01\n1448-12 = 2027-05-08"
    @Test fun bulletin() {
        val list=MoonFeed.bulletin(file)
        assertEquals(setOf("1448-07","1448-08","1448-10","1448-12"),list.keys().asSequence().toSet())
        assertEquals("2027-01-09",list.getString("1448-08"))
        assertEquals(0,MoonFeed.bulletin("<html>Not found</html>").length())
        // The months announced from 2016 on, one and two days after Umm al-Qura.
        assertEquals(3,MoonFeed.bulletin("1437-12 = 2016-09-04\n1446-08 = 2025-02-01\n1447-03 = 2025-08-26").length())
    }
    @Test fun fastingFollowsTheAnnouncement() {
        val list=MoonFeed.bulletin(file)
        fun on(date: String, day: String="", kind: Int=0): TimeAlert {
            val at=LocalDate.parse(date).atTime(4,50).atZone(java.time.ZoneId.of("Asia/Dhaka")).toInstant().toEpochMilli()
            return TimeAlert(at-1800000,kind,at,at,day)
        }
        // Queued before the announcement: Eid stops the alert, and a 30th fast brings back one that was left out.
        assertFalse(fastingAlert(on("2027-03-10"),list))
        assertTrue(fastingAlert(on("2027-03-09","if"),list))
        assertTrue(fastingAlert(on("2027-03-11"),list))
        for(day in 17..20)assertFalse(fastingAlert(on("2027-05-$day",kind=1),list))
        assertTrue(fastingAlert(on("2027-05-16"),list))
        assertTrue(fastingAlert(on("2027-05-21","if"),list))
        // Without an announcement the queue is kept as it was made. Salah alerts are never touched.
        assertTrue(fastingAlert(on("2027-03-10"),null))
        assertFalse(fastingAlert(on("2027-03-10","if"),null))
        assertFalse(fastingAlert(on("2027-06-30","if"),list))
        assertTrue(fastingAlert(on("2027-03-10","2027-03-10",8),list))
    }
    @Test fun nextCheck() {
        assertTrue(checkDue(1000,0,2000))
        assertTrue(checkDue(1000,500,2000))
        assertFalse(checkDue(1000,1500,2000))
        assertFalse(checkDue(0,0,2000))
        assertFalse(checkDue(1000,0,90000000))
        assertTrue("a clock set back",checkDue(1000,5000,2000))
    }
    @Test fun estimates() {
        val text="""{"data":{"gregorian":{"date":"22-12-2026"},"hijri":{"day":"13","month":{"number":7},"year":"1448"}}}"""
        assertEquals(LunarDay(13,7,1448,"calculated"),MoonFeed.calculated(d,text))
        assertThrows(Exception::class.java){MoonFeed.calculated(d.plusDays(1),text)}
    }
}
