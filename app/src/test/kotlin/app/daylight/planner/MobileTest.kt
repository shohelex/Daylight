package app.daylight.planner

import org.junit.Test
import org.junit.Assert.*

class MobileTest {
    @Test fun ageAndAccuracy() {
        assertTrue(usableFix(23.8,90.4,2500f,30000))
        assertFalse(usableFix(23.8,90.4,5000f,900001))
        assertTrue(usableFix(23.8,90.4,5000f,900001,KEPT_MS))
        assertFalse(usableFix(23.8,90.4,5000f,KEPT_MS+1,KEPT_MS))
        assertFalse(usableFix(23.8,90.4,5000f,-1,KEPT_MS))
        assertFalse(usableFix(23.8,90.4,28000f,1))
        assertFalse(usableFix(Double.NaN,90.4,100f,1))
        assertFalse(usableFix(23.8,90.4,100f,-1))
    }
    @Test fun googleFailures() {
        assertEquals("setup",googleFailure(10))
        assertEquals("incomplete",googleFailure(16))
        assertEquals("signIn",googleFailure(12500))
        for (code in listOf(7,8,20,22)) assertEquals("network",googleFailure(code))
        assertEquals("authorize",googleFailure(4))
    }
    @Test fun sixCompleteRecordings() {
        for (qari in 0..5) for (chapter in 1..114) {
            val url=recitationUrl(chapter,1,qari,true)
            assertTrue(url.startsWith("https://cdn.mp3quran.net/audio/"))
            assertTrue(url.endsWith("/"+chapter.toString().padStart(3,'0')+".mp3"))
        }
        assertTrue(recitationUrl(2,255,0,false).endsWith("/002255.mp3"))
        assertThrows(IllegalArgumentException::class.java){recitationUrl(115,1,0,true)}
    }
}
