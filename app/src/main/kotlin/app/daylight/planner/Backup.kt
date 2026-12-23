package app.daylight.planner

import android.app.Activity
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Base64
import android.webkit.JavascriptInterface
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.security.MessageDigest
import java.security.SecureRandom
import java.time.LocalDate
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

private const val JOB = 437
internal const val MAX_FILE = 16_001_024
internal val executor = Executors.newSingleThreadExecutor()
internal fun bytes(n: Int) = ByteArray(n).also { SecureRandom().nextBytes(it) }
internal fun encode(b: ByteArray) = Base64.encodeToString(b, Base64.NO_WRAP)
internal fun decode(s: String) = Base64.decode(s, Base64.NO_WRAP)
internal fun digest(b: ByteArray) = encode(MessageDigest.getInstance("SHA-256").digest(b))

// DLB1, 16-byte salt, 12-byte random GCM nonce, ciphertext with 128-bit tag.
internal object Archive {
    val magic = "DLB1".toByteArray()
    fun derive(pass: CharArray, salt: ByteArray): ByteArray {
        val spec = PBEKeySpec(pass, salt, 600000, 256)
        return try { SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded }
        finally { spec.clearPassword() }
    }
    fun seal(raw: String, salt: ByteArray, secret: ByteArray): ByteArray {
        val nonce = bytes(12)
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE, SecretKeySpec(secret, "AES"), GCMParameterSpec(128, nonce))
        c.updateAAD(magic + salt)
        return magic + salt + nonce + c.doFinal(raw.toByteArray(Charsets.UTF_8))
    }
    fun open(payload: ByteArray, pass: CharArray, reuse: ((ByteArray,ByteArray)->Unit)? = null): String {
        require(payload.size in 49..MAX_FILE && payload.copyOfRange(0, 4).contentEquals(magic))
        val salt = payload.copyOfRange(4,20)
        val secret = derive(pass, salt)
        try {
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.DECRYPT_MODE, SecretKeySpec(secret, "AES"), GCMParameterSpec(128, payload, 20, 12))
            c.updateAAD(magic + salt)
            val raw = String(c.doFinal(payload, 32, payload.size - 32), Charsets.UTF_8)
            require(raw.length <= 4000000 && JSONObject(raw).getInt("v") == 1)
            reuse?.invoke(salt,secret)
            return raw
        } finally { secret.fill(0) }
    }
}

private fun Context.readDocument(uri: Uri): ByteArray {
    val out = ByteArrayOutputStream()
    checkNotNull(contentResolver.openInputStream(uri)).use { input ->
        val buf = ByteArray(32768)
        while (true) {
            val n = input.read(buf)
            if (n < 0) break
            require(out.size() + n <= MAX_FILE)
            out.write(buf,0,n)
        }
    }
    return out.toByteArray()
}
private fun Context.writeDocument(uri: Uri, payload: ByteArray) {
    require(payload.size <= MAX_FILE)
    checkNotNull(contentResolver.openOutputStream(uri, "wt")).use { it.write(payload) }
    check(readDocument(uri).contentEquals(payload))
}

private object Copies {
    private fun store(c: Context) = PlannerStore(c,"daylight-backup-options.enc")
    private fun read(c: Context) = JSONObject(checkNotNull(store(c).read()).ifEmpty { "{}" })
    private fun write(c: Context, value: JSONObject) {
        val file = store(c)
        check(file.read() != null && file.save(value.toString()))
    }
    private fun schedule(c: Context) {
        val job = JobInfo.Builder(JOB, ComponentName(c, BackupJob::class.java))
            .setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPeriodic(86400000L).build()
        check(c.getSystemService(JobScheduler::class.java).schedule(job) == JobScheduler.RESULT_SUCCESS)
    }
    fun status(c: Context): String = try {
        val cfg = read(c)
        JSONObject().put("daily", cfg.has("uri")).put("last",cfg.optLong("last"))
            .put("failed",cfg.optBoolean("failed")).toString()
    } catch (_: Exception) { "{\"failed\":true}" }

    fun pause(c: Context) {
        val cfg = read(c)
        c.getSystemService(JobScheduler::class.java).cancel(JOB)
        val uri = cfg.optString("uri")
        val mode = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
        write(c,JSONObject().put("last",cfg.optLong("last")))
        if (uri.isNotEmpty()) try { c.contentResolver.releasePersistableUriPermission(Uri.parse(uri),mode) }
        catch (_: Exception) { /* The provider may already have revoked access. */ }
    }

    fun create(c: Context, uri: Uri, raw: String, pass: CharArray, daily: Boolean): String {
        val salt = bytes(16)
        val secret = Archive.derive(pass,salt)
        try {
            val data = Archive.seal(raw,salt,secret)
            c.writeDocument(uri,data)
            val cfg = read(c).put("last",System.currentTimeMillis())
            write(c,cfg)
            if (!daily) return "saved"
            val mode = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            return try {
                c.contentResolver.takePersistableUriPermission(uri,mode)
                if (cfg.has("uri") && cfg.optString("uri") != uri.toString()) pause(c)
                schedule(c)
                write(c,JSONObject().put("uri",uri.toString()).put("secret",encode(secret))
                    .put("salt",encode(salt)).put("digest",digest(data)).put("last",System.currentTimeMillis()))
                "scheduled"
            } catch (e: Exception) {
                android.util.Log.w("DaylightBackup", "Daily setup unavailable (" + e.javaClass.simpleName + ")")
                "oneOff"
            }
        } finally { secret.fill(0) }
    }
    fun refresh(c: Context): Boolean {
        val cfg = read(c)
        if (!cfg.has("uri")) return false
        return try {
            val uri = Uri.parse(cfg.getString("uri"))
            val original = c.readDocument(uri)
            check(digest(original) == cfg.getString("digest"))
            val raw = checkNotNull(PlannerStore(c).read())
            check(raw.isNotEmpty())
            val secret = decode(cfg.getString("secret"))
            val next = try { Archive.seal(raw,decode(cfg.getString("salt")),secret) } finally { secret.fill(0) }
            try { c.writeDocument(uri,next) }
            catch (e: Exception) {
                try { c.writeDocument(uri,original) } catch (_: Exception) { /* Retain local records. */ }
                throw e
            }
            write(c,cfg.put("digest",digest(next)).put("last",System.currentTimeMillis()).put("failed",false))
            true
        } catch (_: Exception) { write(c,cfg.put("failed",true)); false }
    }
}

class BackupJob : JobService() {
    @Volatile private var active: JobParameters? = null
    override fun onStartJob(params: JobParameters): Boolean {
        active = params
        executor.execute {
            val ok = try { active === params && Copies.refresh(applicationContext) } catch (_: Exception) { false }
            if (active === params) { active = null; jobFinished(params, !ok) }
        }
        return true
    }
    override fun onStopJob(params: JobParameters): Boolean { active = null; return true }
}

class BackupBridge(private val host: MainActivity) {
    private val c = host.applicationContext
    private var password: CharArray? = null
    private var periodic = false
    private var snapshot: String? = null
    @Volatile private var pending: String? = null
    @Volatile private var busy = false

    @JavascriptInterface fun status() = Copies.status(c)
    @JavascriptInterface fun candidate(): String? = pending
    @JavascriptInterface fun discard() { pending = null }
    @JavascriptInterface fun pick(restore: Boolean, pass: String, daily: Boolean, raw: String): Boolean {
        if (busy || pass.length !in 1..256 || raw.length > 4000000) return false
        busy = true
        host.runOnUiThread {
            password = pass.toCharArray()
            periodic = daily
            snapshot = if (restore) null else raw
            val intent = Intent(if (restore) Intent.ACTION_OPEN_DOCUMENT else Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(if (restore) "*/*" else "application/octet-stream")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            if (!restore) intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
                .putExtra(Intent.EXTRA_TITLE,"Daylight-" + LocalDate.now() + ".daylight")
            try { host.startActivityForResult(intent, 74) }
            catch (_: Exception) { clear(); finish("error") }
        }
        return true
    }
    @JavascriptInterface fun refresh() {
        if (busy) return
        busy=true
        executor.execute { finish(try { if (Copies.refresh(c)) "saved" else "failed" } catch (_: Exception) { "failed" }) }
    }
    @JavascriptInterface fun pause() {
        if (busy) return
        busy=true
        executor.execute { finish(try { Copies.pause(c); "paused" } catch (_: Exception) { "error" }) }
    }
    fun selected(result: Int, data: Intent?) {
        val uri = data?.data
        val pass = password
        val raw = snapshot
        val daily = periodic
        password=null; snapshot=null
        if (pass==null || result != Activity.RESULT_OK || uri==null || uri.scheme!="content") {
            pass?.fill('\u0000')
            finish("canceled")
            return
        }
        executor.execute {
            val state = try {
                if (raw==null) {
                    pending=Archive.open(c.readDocument(uri),pass)
                    "review"
                } else Copies.create(c,uri,raw,pass,daily)
            } catch (_: Exception) { if (raw==null) "invalid" else "error" }
            finally { pass.fill('\u0000') }
            finish(state)
        }
    }
    private fun finish(state:String) {
        busy=false
        host.runOnUiThread { if(!host.isDestroyed && !host.isFinishing) host.backupResult(state) }
    }
    fun clear() {
        password?.fill('\u0000')
        password=null
        snapshot=null
        pending=null
    }
}
