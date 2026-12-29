package app.daylight.planner

import org.junit.Assert.*
import org.junit.Test
import java.io.File
import java.time.ZoneId

class WordsTest {
    private val assets = listOf("src/main/assets", "app/src/main/assets").map(::File).first { it.isDirectory }
    private fun words(code: String) = Words.read(code, File(assets, "words-$code.js").readText())

    @Test fun englishIsTheTextItself() {
        assertEquals("Suhoor ends in 15 min", Words.English.say("Suhoor ends in {0} min", 15))
        assertEquals("Dhuhr at 1:15 PM", Words.English.say("{0} at {1}", "Dhuhr", "1:15 PM"))
    }

    @Test fun aSmallListIsReadAndDigitsFollowTheLanguage() {
        val list = Words.read("bn", "addWords('bn',{\"Iftar in {0} min\":\"ইফতার {0} মিনিটে\"});\n")
        assertEquals("ইফতার ১৫ মিনিটে", list.say("Iftar in {0} min", 15))
        assertEquals("Not in the list", list.say("Not in the list"))
    }

    // 17:20 where people write it so, and the plural form of the number.
    @Test fun clocksAndNumbersFollowTheLanguage() {
        val asr = TimeAlert(0, 8, 41400000, 90000000)
        fun body(code: String) = asr.message(0, ZoneId.of("Asia/Dhaka"), Words(code, org.json.JSONObject())).second
        for ((code, time) in mapOf("id" to "17.30", "tr" to "17:30", "fr" to "17:30", "fa" to "۱۷:۳۰", "bn" to "৫:৩০", "ms" to "5:30", "hi" to "5:30")) assertTrue("$code: ${body(code)}", body(code).contains(time))
        val forms = org.json.JSONObject("{\"{0} items\":{\"one\":\"{0} a\",\"other\":\"{0} b\"}}")
        fun form(code: String, n: Int) = Words(code, forms).say("{0} items", n).last()
        assertEquals("aab", listOf(0, 1, 2).map { form("fr", it) }.joinToString(""))
        assertEquals("bab", listOf(0, 1, 2).map { form("tr", it) }.joinToString(""))
        assertEquals("bbb", listOf(0, 1, 2).map { form("ms", it) }.joinToString(""))
    }

    // Every alarm and button has a translation, and keeps its time.
    @Test fun alarmsSpeakEveryLanguage() {
        val zone = ZoneId.of("Asia/Dhaka")
        val texts = listOf("Prayed at Masjid", "Prayed at Home", "Prayed Jumu’ah", "Prayed Dhuhr", "Ready for a check-in? Tap to review.",
            "Calendar · {0} · Tap to view today", "Calendar reminder", "Time reminder", "Test reminder", "Daily check-ins", "Stop")
        for (code in Words.codes - "en") {
            val list = words(code)
            for (text in texts) assertNotEquals("$code: $text", text, list.say(text))
            for (kind in 0..17) {
                val alert = TimeAlert(600000, kind, 1500000, 3000000)
                val (title, body) = alert.message(600000, zone, list)
                if (code in listOf("id", "ms", "tr", "fr")) assertNotEquals("$code $kind", alert.message(600000, zone).first, title)
                else assertFalse("$code $kind: $title", Regex("[A-Za-z]").containsMatchIn(title))
                assertFalse("$code $kind: $title", Regex("[{}]").containsMatchIn(title + body))
                assertTrue("$code $kind: $body", body.contains(zone.id) || kind in 3..7)
            }
        }
    }
}
