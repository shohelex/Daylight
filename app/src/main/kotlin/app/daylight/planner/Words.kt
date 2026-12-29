package app.daylight.planner

import android.content.Context
import org.json.JSONObject
import java.util.Locale

/** The language of alarms and notifications. It reads the same word lists as the page, with the English text as the key. */
internal class Words(val code: String, private val list: JSONObject?) {
    val locale: Locale = if (list == null) Locale.ENGLISH else Locale.forLanguageTag(code)
    private val numerals = when (code) { "bn" -> "০১২৩৪৫৬৭৮৯"; "ar" -> "٠١٢٣٤٥٦٧٨٩"; "fa" -> "۰۱۲۳۴۵۶۷۸۹"; else -> null }

    /** 5:20 PM, or 17:20 where people write it so. The page does the same. */
    val timePattern = when (code) { "id" -> "HH.mm"; "tr", "fr", "fa" -> "HH:mm"; else -> "h:mm a" }

    fun say(text: String, vararg values: Any): String {
        val said = when (val found = list?.opt(text)) {
            null -> text
            is JSONObject -> {
                val count = (values.firstOrNull { it is Number } as Number? ?: 1).toLong()
                found.optString(plural(count), found.optString("other", text))
            }
            else -> found.toString()
        }
        return Regex("\\{(\\d)\\}").replace(said) { m ->
            val value = values.getOrNull(m.groupValues[1].toInt()) ?: return@replace ""
            val shown = value.toString()
            if (numerals == null) shown else shown.map { if (it in '0'..'9') numerals[it - '0'] else it }.joinToString("")
        }
    }

    // The plural form of a whole number, as in the page (Intl.PluralRules).
    private fun plural(n: Long) = when {
        code == "ar" -> when { n == 0L -> "zero"; n == 1L -> "one"; n == 2L -> "two"; n % 100 in 3..10 -> "few"; n % 100 >= 11 -> "many"; else -> "other" }
        code == "id" || code == "ms" -> "other"
        n == 1L || n == 0L && code !in listOf("en", "ur", "tr") -> "one"
        else -> "other"
    }

    /** Urdu writes 9:20 AM from left to right inside its own right-to-left line. */
    fun clock(time: String) = if (code == "ur") "\u2066$time\u2069" else time

    companion object {
        val English = Words("en", null)
        val codes = listOf("en", "bn", "ar", "ur", "hi", "id", "ms", "tr", "fr", "fa")
        @Volatile private var last = English

        /** The part between the first and the last brace of a word list is JSON. */
        fun read(code: String, script: String) = Words(code, JSONObject(script.substring(script.indexOf('{'), script.lastIndexOf('}') + 1)))

        fun of(c: Context): Words {
            val code = c.getSharedPreferences("look", Context.MODE_PRIVATE).getString("language", "en")
            if (code == last.code) return last
            last = if (code == null || code == "en" || code !in codes) English
                else try { read(code, c.assets.open("words-$code.js").bufferedReader().use { it.readText() }) } catch (_: Exception) { English }
            return last
        }
    }
}
