package app.daylight.planner

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.net.URL
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.chrono.HijrahDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.concurrent.Executors
import javax.net.ssl.HttpsURLConnection

private val checks = Executors.newSingleThreadExecutor()
private val dayFormat = DateTimeFormatter.ofPattern("dd-MM-yyyy", Locale.US)
internal data class LunarDay(val day: Int, val month: Int, val year: Int, val source: String) {
    init { require(day in 1..30 && month in 1..12 && year in 1350..1580) }
    fun tomorrow() = if (day < 29) copy(day=day+1) else null
}
internal object MoonFeed {
    private const val BULLETIN = "https://shohelex.github.io/daylight/moon-bangladesh.txt"
    private val entry = Regex("(?m)^[ \\t]*(\\d{4})-(\\d{1,2})[ \\t]*=[ \\t]*(\\d{4}-\\d{2}-\\d{2})(?!\\d)")
    // One line for each month: 1448-08 = 2027-01-10. Bangladesh has begun its months up to two days after Umm al-Qura, never before it.
    // Any other date is a typing mistake, and the line is left out.
    fun bulletin(text: String): JSONObject {
        val list = JSONObject()
        for (m in entry.findAll(text).toList().takeLast(36)) runCatching {
            val (year, month, first) = m.destructured
            val start = LocalDate.from(HijrahDate.of(year.toInt(), month.toInt(), 1))
            val late = LocalDate.parse(first).toEpochDay() - start.toEpochDay()
            if (late in 0..2) list.put(year + "-" + month.padStart(2, '0'), first)
        }
        return list
    }
    fun bulletin() = runCatching { bulletin(fetch(BULLETIN)) }.getOrNull()
    // Whether the announced months forbid a fast on this day. Null when the month that decides it is not announced.
    fun forbidden(list: JSONObject, day: LocalDate): Boolean? {
        for (key in list.keys()) {
            val n = day.toEpochDay() - LocalDate.parse(list.getString(key)).toEpochDay() + 1
            if (key.endsWith("-10") && n in -1..3) return n == 1L
            if (key.endsWith("-12") && n in 8..15) return n in 10..13
        }
        return null
    }
    fun announced(date: LocalDate, text: String): LunarDay {
        val json = JSONObject(text)
        require(json.getString("gregorianDate") == date.format(dayFormat))
        val fields=json.getString("hijriDate").split('-').map(String::toInt)
        require(fields.size==3)
        return LunarDay(fields[0],fields[1],fields[2],"bd")
    }
    fun published(date: LocalDate, html: String): LunarDay? {
        val text = html.replace(Regex("(?is)<(script|style)\\b[^>]*>.*?</\\1>")," ")
            .replace(Regex("<[^>]+>")," ").replace("&nbsp;"," ").replace(Regex("\\s+")," ")
        if (!text.contains("National Moon Sighting")) return null
        val m=Regex("Today['’]s Islamic date in Bangladesh is (\\d{1,2}) ([A-Za-z’' -]+?) (\\d{4}) AH\\s*\\(\\s*[A-Za-z]+, ([A-Za-z]+ \\d{1,2}, \\d{4})").find(text) ?: return null
        val name=m.groupValues[2].lowercase(Locale.ROOT).replace(Regex("[^a-z]"),"")
        val month=when(name) {
            "muharram"->1; "safar"->2; "rabialawwal","rabiulawwal"->3
            "rabialthani","rabialakhir","rabiulakhir"->4; "jumadaalawwal","jumadaalula"->5
            "jumadaalthani","jumadaalakhirah","jumadaalakhir"->6
            "rajab"->7; "shaban"->8; "ramadan"->9; "shawwal"->10
            "dhualqadah","dhulqadah","dhualqidah","dhulqidah"->11
            "dhualhijjah","dhulhijjah"->12; else -> return null
        }
        val civil=LocalDate.parse(m.groupValues[4],DateTimeFormatter.ofPattern("MMMM d, yyyy",Locale.ENGLISH))
        val value=LunarDay(m.groupValues[1].toInt(),month,m.groupValues[3].toInt(),"regional")
        return when(date) { civil->value; civil.plusDays(1)->value.tomorrow(); else->null }
    }
    fun calculated(date: LocalDate, text: String): LunarDay {
        val data=JSONObject(text).getJSONObject("data")
        require(data.getJSONObject("gregorian").getString("date")==date.format(dayFormat))
        val h=data.getJSONObject("hijri")
        return LunarDay(h.getInt("day"),h.getJSONObject("month").getInt("number"),h.getInt("year"),"calculated")
    }
    private fun fetch(url: String): String {
        val c=URL(url).openConnection() as HttpsURLConnection
        try {
            c.instanceFollowRedirects=false
            c.connectTimeout=8000
            c.readTimeout=10000
            c.useCaches=false
            c.setRequestProperty("User-Agent","Daylight/0.4 (Android calendar)")
            check(c.responseCode==200)
            val bytes = c.inputStream.use { stream ->
                val out=java.io.ByteArrayOutputStream()
                val block=ByteArray(8192)
                while(true){
                    val n=stream.read(block)
                    if(n<0)break
                    require(out.size()+n<=1_000_000)
                    out.write(block,0,n)
                }
                out.toByteArray()
            }
            require(bytes.size <= 1_000_000)
            return String(bytes, Charsets.UTF_8)
        } finally {c.disconnect()}
    }
    fun query(date: LocalDate, bd: Boolean): LunarDay? {
        val key=date.format(dayFormat)
        if(bd){
            runCatching { announced(date,fetch("https://bd-hijri-dates.qomarhsn.com/?date=$key")) }.getOrNull()?.let{return it}
            return runCatching { published(date,fetch("https://theislamicinformation.com/islamic-date-today/bangladesh/")) }.getOrNull()
        }
        return saudi(date)
    }
    // HJCoSA follows the announced Saudi months. Plain Umm al-Qura is already on the phone.
    fun saudi(date: LocalDate) = runCatching {
        calculated(date,fetch("https://api.aladhan.com/v1/gToH/${date.format(dayFormat)}?calendarMethod=HJCoSA"))
    }.getOrNull()
}

// A last check in the future means that the clock was wrong and has been set back. It must not hold up the next one.
internal fun checkDue(due: Long, last: Long, now: Long) = due>0L && now-due<=86400000L && (due>last || last>now)

// Only timestamps and civil date keys are stored. No coordinates, name, or account data.
private object MoonSchedule {
    private fun store(c: Context) = PlannerStore(c,"daylight-calendar.enc")
    fun read(c:Context) = JSONObject(checkNotNull(store(c).read()).ifEmpty{"{}"})
    private fun write(c: Context, state: JSONObject) {
        val f=store(c)
        check(f.read()!=null && f.save(state.toString()))
    }
    fun update(c: Context, input: String) {
        require(input.length<15000)
        val plan=JSONObject(input)
        val jobs=c.getSystemService(JobScheduler::class.java)
        if(!plan.optBoolean("enabled")){
            for(id in 439..440)jobs.cancel(id)
            write(c,JSONObject())
            return
        }
        val list=plan.getJSONArray("times")
        require(list.length()<=230)
        val old=read(c)
        if (old.optBoolean("bd")==plan.optBoolean("bd") && old.has("last")) {
            plan.put("last",old.getLong("last"))
            plan.put("result",old.optJSONObject("result"))
            plan.put("saudi",old.optJSONObject("saudi"))
            plan.put("announced",old.optJSONObject("announced"))
            plan.put("ok",old.optBoolean("ok"))
        }
        for(id in 439..440)jobs.cancel(id)
        write(c,plan)
        run(c,440)
    }
    fun run(c: Context,id: Int) {
        val state=read(c)
        if(!state.optBoolean("enabled"))return
        val now=System.currentTimeMillis()
        val times=state.getJSONArray("times")
        var due=0L
        var date=""
        var next=0L
        for(i in 0 until times.length()){
            val slot=times.getJSONArray(i)
            val at=slot.getLong(0)
            if(at<=now && at>=due){due=at;date=slot.getString(1)}
            else if(at>now && (next==0L || next>at))next=at
        }
        if(next>0){
            val job=JobInfo.Builder(if(id==439)440 else 439,ComponentName(c,MoonJob::class.java))
                .setMinimumLatency((next-now).coerceAtLeast(1000L))
                .setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build()
            c.getSystemService(JobScheduler::class.java).schedule(job)
        }
        if(!checkDue(due,state.optLong("last"),now))return
        val bd=state.optBoolean("bd")
        val day=MoonFeed.query(LocalDate.parse(date),bd)
        // Bangladesh compares its month with the Saudi date of the day before.
        val saudi=if(bd)MoonFeed.saudi(LocalDate.parse(date).minusDays(1)) else null
        if(saudi!=null)state.put("saudi",JSONObject().put("date",LocalDate.parse(date).minusDays(1).toString())
            .put("day",saudi.day).put("month",saudi.month).put("year",saudi.year))
        val news=if(bd)MoonFeed.bulletin() else null
        if(news!=null)state.put("announced",news)
        val prior=state.optJSONObject("result")
        val rank=listOf("calculated","regional","bd")
        if(day!=null && (prior==null || prior.optString("date")!=date ||
                rank.indexOf(day.source)>=rank.indexOf(prior.optString("source")))){
            state.put("result",JSONObject().put("date",date).put("day",day.day).put("month",day.month)
                .put("year",day.year).put("source",day.source).put("checked",now))
        }
        state.put("last",now).put("ok",day!=null || saudi!=null || news!=null)
        write(c,state)
    }
}
// An announcement can come after the queue was made. A Suhoor or Iftar alert then follows the announced month, also while the app is closed.
internal fun fastingAlert(event: TimeAlert, news: JSONObject?): Boolean {
    if (event.kind > 1) return true
    val day = Instant.ofEpochMilli(event.boundary).atZone(ZoneId.of("Asia/Dhaka")).toLocalDate()
    return news?.let { MoonFeed.forbidden(it, day) }?.not() ?: event.day.isEmpty()
}
internal fun moonNews(c: Context): JSONObject? = runCatching {
    MoonSchedule.read(c).takeIf { it.optBoolean("bd") }?.optJSONObject("announced")
}.getOrNull()
class MoonBridge(private val host: MainActivity) {
    private val c=host.applicationContext
    @JavascriptInterface fun status(): String = try {
        val s=MoonSchedule.read(c)
        s.remove("times")
        s.toString()
    } catch (_: Exception) { "{}" }
    @JavascriptInterface fun plan(value: String) {
        checks.execute {
            runCatching { MoonSchedule.update(c,value) }
            host.runOnUiThread { host.refreshMoon() }
        }
    }
}
class MoonJob: JobService(){
    override fun onStartJob(params: JobParameters): Boolean {
        checks.execute {
            val failed=runCatching { MoonSchedule.run(applicationContext,params.jobId) }.isFailure
            jobFinished(params,failed)
        }
        return true
    }
    override fun onStopJob(params: JobParameters)=true
}
