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
    @Test fun estimates() {
        val text="""{"data":{"gregorian":{"date":"22-12-2026"},"hijri":{"day":"13","month":{"number":7},"year":"1448"}}}"""
        assertEquals(LunarDay(13,7,1448,"calculated"),MoonFeed.calculated(d,text))
        assertThrows(Exception::class.java){MoonFeed.calculated(d.plusDays(1),text)}
    }
}
