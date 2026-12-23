package app.daylight.planner

import android.accounts.Account
import android.app.Activity
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.webkit.JavascriptInterface
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.Scope
import com.google.android.gms.tasks.Tasks
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

private const val DRIVE_JOB = 438
private fun request(email: String?) = AuthorizationRequest.builder()
    .setRequestedScopes(listOf("openid", EMAIL_SCOPE, "https://www.googleapis.com/auth/userinfo.profile", DRIVE_SCOPE).map(::Scope))
    .apply {
        if (email == null) setPrompt(AuthorizationRequest.Prompt.SELECT_ACCOUNT)
        else setAccount(Account(email, "com.google"))
    }.build()

internal fun googleFailure(status: Int): String = when(status) {
    10 -> "setup"
    16, 12501 -> "incomplete"
    7, 8, 14, 15, 20, 21, 22 -> "network" // Includes internal and reconnection errors, which can be retried.
    17, 18 -> "services"
    12500 -> "signIn"
    else -> "authorize"
}

private fun cause(e: Exception): String = when(val ex = if (e is java.util.concurrent.ExecutionException) e.cause ?: e else e) {
    is DriveFailure -> ex.reason
    is ApiException -> googleFailure(ex.statusCode)
    is java.util.concurrent.CancellationException -> "incomplete"
    else -> "network"
}

private fun client(result: AuthorizationResult): DriveApi {
    if (result.hasResolution()) throw DriveFailure("authorize")
    val token = result.accessToken ?: throw DriveFailure("authorize")
    return DriveApi(GoogleTransport(token))
}

private fun silent(c: Context, cfg: JSONObject): DriveApi {
    val auth = Identity.getAuthorizationClient(c).authorize(request(cfg.getString("email")))
    val api = client(Tasks.await(auth, 45, TimeUnit.SECONDS))
    api.user(cfg.getString("sub"))
    return api
}

private object DriveStore {
    private fun file(c: Context) = PlannerStore(c, "daylight-drive.enc")
    fun read(c: Context) = JSONObject(checkNotNull(file(c).read()).ifBlank { "{}" })
    fun write(c: Context, cfg: JSONObject) {
        val store = file(c)
        check(store.read() != null && store.save(cfg.toString()))
    }
    fun stop(c: Context, cfg: JSONObject) {
        c.getSystemService(JobScheduler::class.java).cancel(DRIVE_JOB)
        cfg.remove("secret")
        cfg.remove("salt")
        cfg.remove("hash")
        cfg.remove("error")
        write(c,cfg)
    }
    fun schedule(c: Context, cfg: JSONObject) {
        val job = JobInfo.Builder(DRIVE_JOB, ComponentName(c, DriveJob::class.java))
            .setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(86_400_000L).build()
        check(c.getSystemService(JobScheduler::class.java).schedule(job) == JobScheduler.RESULT_SUCCESS)
        write(c,cfg)
    }
    fun adopt(c: Context, cfg: JSONObject, api: DriveApi) {
        val copy = api.confirm(cfg.optString("head"),cfg.optString("pending")) ?: return
        cfg.put("head",copy.id).put("last",copy.time)
        cfg.remove("hash")
        cfg.remove("pending")
        write(c,cfg)
    }
    fun refresh(c: Context, cfg: JSONObject, api: DriveApi, supplied: String? = null) {
        val text = supplied ?: checkNotNull(PlannerStore(c).read())
        if (text.isEmpty() && supplied == null) return
        check(text.isNotBlank() && text.length <= 4_000_000 && JSONObject(text).getInt("v") == 1)
        val hash = digest(text.toByteArray())
        adopt(c,cfg,api)
        val head = cfg.optString("head")
        if (hash == cfg.optString("hash")) {
            if (api.list().firstOrNull()?.id != head) throw DriveFailure("changed")
        } else {
            val key = decode(cfg.getString("secret"))
            val data = try { Archive.seal(text,decode(cfg.getString("salt")),key) } finally { key.fill(0) }
            // Save only the fingerprint first. A new password or key is kept after the upload is verified.
            write(c,read(c).put("pending",fingerprint(data)))
            val uploaded = api.upload(data, head)
            cfg.put("head",uploaded.id).put("last",uploaded.time).put("hash",hash)
        }
        cfg.remove("error")
        cfg.remove("pending")
        write(c,cfg)
    }
    fun failure(c: Context, reason: String) {
        val config = read(c)
        if (!config.has("sub")) return
        if (reason in listOf("account","changed","authorize","access")) stop(c,config)
        write(c,config.put("error",reason))
    }
}

class DriveJob : JobService() {
    @Volatile private var active: JobParameters? = null
    override fun onStartJob(params: JobParameters): Boolean {
        active = params
        executor.execute {
            var retry = false
            try {
                val cfg = DriveStore.read(this)
                if (cfg.has("secret") && active === params) {
                    val api = silent(this,cfg)
                    if (active === params) DriveStore.refresh(this,cfg,api)
                }
            } catch(e: Exception) {
                retry = cause(e) == "network"
                runCatching { DriveStore.failure(this,cause(e)) }
            }
            if (active === params) { active = null; jobFinished(params,retry) }
        }
        return true
    }
    override fun onStopJob(params: JobParameters): Boolean { active = null; return true }
}

// All account and network operations stay native. The WebView gets display fields and a validated draft only.
class GoogleDriveBridge(private val host: MainActivity) {
    private val c = host.applicationContext
    @Volatile private var busy = false
    @Volatile private var candidate: String? = null
    @Volatile private var resumeOptions: JSONObject? = null
    @Volatile private var choices: List<Remote> = emptyList()

    @JavascriptInterface fun status(): String = try {
        val cfg = DriveStore.read(c)
        val versions = JSONArray()
        choices.forEach { versions.put(JSONObject().put("time",it.time).put("size",it.size)) }
        JSONObject().put("email",cfg.optString("email")).put("name",cfg.optString("name"))
            .put("daily",cfg.has("secret")).put("last",cfg.optLong("last"))
            .put("canResume",!cfg.has("secret") && cfg.optString("head").isNotBlank() &&
                cfg.optString("error") != "changed" && (choices.isEmpty() || choices.first().id == cfg.optString("head")))
            .put("error",cfg.optString("error")).put("versions",versions).put("busy",busy).toString()
    } catch (_: Exception) { "{\"error\":\"storage\"}" }

    private fun finish(state: String) {
        busy = false
        host.runOnUiThread { host.driveResult(state) }
    }
    private fun perform(saveError: Boolean = false, action: () -> String) {
        busy = true
        executor.execute {
            val state = try { action() } catch(e: Exception) {
                val reason = cause(e)
                if (saveError) runCatching { DriveStore.failure(c,reason) }
                reason
            }
            finish(state)
        }
    }
    @JavascriptInterface fun connect() {
        if (busy) return
        busy = true
        host.runOnUiThread {
            try {
                if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(c) != 0) {
                    finish("services"); return@runOnUiThread
                }
                Identity.getAuthorizationClient(host).authorize(request(null))
                    .addOnSuccessListener { result ->
                        if (host.isFinishing || host.isDestroyed) return@addOnSuccessListener
                        try {
                            if (result.hasResolution()) {
                                host.startIntentSenderForResult(checkNotNull(result.pendingIntent).intentSender,
                                    75,null,0,0,0)
                            } else connected(result)
                        } catch(e: Exception) { finish(cause(e)) }
                    }
                    .addOnFailureListener { finish(cause(it)) }
                    .addOnCanceledListener { finish("incomplete") }
            } catch(e: Exception) { finish(cause(e)) }
        }
    }
    fun selected(code: Int, data: Intent?) {
        // A non-OK response may still carry Google's status. Never use a token from it.
        if (data == null) { finish("incomplete"); return }
        try {
            val auth = Identity.getAuthorizationClient(host).getAuthorizationResultFromIntent(data)
            if (code == Activity.RESULT_OK) connected(auth) else finish("incomplete")
        } catch(e: ApiException) { finish(googleFailure(e.statusCode)) }
        catch (_: RuntimeException) { finish("incomplete") }
    }
    private fun connected(result: AuthorizationResult) {
        perform {
            val api = client(result)
            val cfg = DriveStore.read(c)
            val user = api.user(cfg.optString("sub").ifBlank { null })
            val found = api.list()
            DriveStore.adopt(c,cfg,api)
            checkLatest(cfg,found)
            cfg.put("email",user.email).put("name",user.firstName).put("sub",user.subject)
            cfg.remove("error")
            DriveStore.write(c,cfg)
            choices = found
            if (found.isNotEmpty()) "found" else "empty"
        }
    }
    private fun checkLatest(cfg: JSONObject, found: List<Remote>) {
        if (cfg.has("head") && found.firstOrNull()?.id != cfg.optString("head")) {
            cfg.remove("head")
            cfg.remove("last")
            DriveStore.stop(c,cfg)
        }
    }
    @JavascriptInterface fun run(action: String, password: String, raw: String, index: Int) {
        if (busy) return
        if (password.length > 256 || raw.length > 4_000_000) { finish("invalid"); return }
        val pass = password.toCharArray()
        perform(action == "backup") {
            try {
                val cfg = DriveStore.read(c)
                when(action) {
                    "logout" -> { DriveStore.stop(c,JSONObject()); clear(); choices = emptyList(); "out" }
                    "pause" -> { DriveStore.stop(c,cfg); "paused" }
                    "find" -> {
                        val api = silent(c,cfg)
                        DriveStore.adopt(c,cfg,api)
                        choices = api.list()
                        checkLatest(cfg,choices)
                        if (choices.isNotEmpty()) "found" else "empty"
                    }
                    "enable", "continue", "keep" -> {
                        if (cfg.has("secret")) throw DriveFailure("changed")
                        val api = silent(c,cfg)
                        if (action == "continue") {
                            DriveStore.adopt(c,cfg,api)
                            api.unlockLatest(cfg.optString("head"),pass) { salt,key ->
                                cfg.put("salt",encode(salt)).put("secret",encode(key))
                            }
                        } else {
                            if (pass.size < 12) throw DriveFailure("invalid")
                            if (action == "keep") {
                                // Add a copy after the newest one the user was shown. The upload stops
                                // if that has changed since, and older copies are never deleted.
                                clear()
                                cfg.put("head", choices.firstOrNull()?.id ?: throw DriveFailure("changed"))
                                DriveStore.adopt(c,cfg,api)
                            } else {
                                if (api.list().isNotEmpty()) throw DriveFailure("changed")
                                cfg.remove("head")
                            }
                            val salt = bytes(16)
                            val key = Archive.derive(pass,salt)
                            try { cfg.put("salt",encode(salt)).put("secret",encode(key)) } finally { key.fill(0) }
                        }
                        cfg.remove("hash")
                        DriveStore.refresh(c,cfg,api,raw)
                        choices = emptyList()
                        try { DriveStore.schedule(c,cfg); "saved" }
                        catch (_: Exception) { DriveStore.stop(c,cfg); "once" }
                    }
                    "backup" -> {
                        check(cfg.has("secret"))
                        DriveStore.refresh(c,cfg,silent(c,cfg),raw)
                        choices = emptyList()
                        "saved"
                    }
                    "open" -> {
                        clear()
                        val selected = choices[index]
                        val api = silent(c,cfg)
                        val payload = api.download(selected.id)
                        if (payload.size != selected.size) throw DriveFailure("invalid")
                        try {
                            candidate = Archive.open(payload,pass) { salt,key ->
                                if (index == 0) resumeOptions = JSONObject().put("sub",cfg.getString("sub"))
                                    .put("salt",encode(salt)).put("secret",encode(key))
                                    .put("head",selected.id).put("last",selected.time)
                            }
                        } catch (_: Exception) { clear(); throw DriveFailure("invalid") }
                        "review"
                    }
                    "resume" -> {
                        val options = checkNotNull(resumeOptions)
                        clear()
                        check(options.getString("sub") == cfg.getString("sub"))
                        for (k in listOf("salt","secret","head","last")) cfg.put(k,options.get(k))
                        cfg.remove("hash")
                        cfg.remove("error")
                        cfg.remove("pending")
                        DriveStore.schedule(c,cfg)
                        "resumed"
                    }
                    else -> "cancel"
                }
            } finally { pass.fill('\u0000') }
        }
    }
    @JavascriptInterface fun candidate(): String? = candidate
    @JavascriptInterface fun clear() { candidate = null; resumeOptions = null }
}
