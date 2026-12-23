package app.daylight.planner

import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.URI
import java.net.URLEncoder
import java.security.MessageDigest
import java.time.Instant
import javax.net.ssl.HttpsURLConnection

internal const val DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata"
internal const val EMAIL_SCOPE = "https://www.googleapis.com/auth/userinfo.email"
private const val HOST = "https://www.googleapis.com"
private const val FILES = "$HOST/drive/v3/files"
private const val NAME = "Daylight-v1.daylight"
internal class DriveFailure(val reason: String) : IOException()
internal data class Remote(val id: String, val time: Long, val size: Int)
internal data class DriveUser(val subject: String, val email: String, val firstName: String)
internal class Reply(val bytes: ByteArray, val location: String? = null) {
    fun json() = JSONObject(String(bytes, Charsets.UTF_8))
}
internal fun interface Transport {
    fun request(method: String, url: String, body: ByteArray?, limit: Int): Reply
}
internal fun trustedEndpoint(url: String): Boolean {
    val uri = URI(url)
    return uri.scheme == "https" && uri.rawAuthority == "www.googleapis.com" && uri.fragment == null
}

// Drive also answers 403 when requests arrive too fast. Only the other reasons need the user.
internal fun deniedReason(body: String): String =
    if (Regex("\"reason\"\\s*:\\s*\"(userRateLimitExceeded|rateLimitExceeded|dailyLimitExceeded)\"").containsMatchIn(body)) "network"
    else "access"
internal fun fingerprint(data: ByteArray): String =
    MessageDigest.getInstance("SHA-256").digest(data).joinToString("") { "%02x".format(it) }

internal class GoogleTransport(private val bearer: String) : Transport {
    override fun request(method: String, url: String, body: ByteArray?, limit: Int): Reply {
        require(trustedEndpoint(url))
        val c = URI(url).toURL().openConnection() as HttpsURLConnection
        try {
            c.instanceFollowRedirects = false
            c.connectTimeout = 15000
            c.readTimeout = 45000
            c.useCaches = false
            c.requestMethod = method
            c.setRequestProperty("Authorization", "Bearer $bearer")
            if (body != null) {
                c.doOutput = true
                c.setFixedLengthStreamingMode(body.size)
                if (method == "POST") {
                    c.setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                    c.setRequestProperty("X-Upload-Content-Type", "application/octet-stream")
                } else c.setRequestProperty("Content-Type", "application/octet-stream")
                c.outputStream.use { it.write(body) }
            }
            when (c.responseCode) {
                200, 201 -> Unit
                401 -> throw DriveFailure("authorize")
                403 -> throw DriveFailure(deniedReason(runCatching {
                    c.errorStream?.use { String(it.readBytes(), Charsets.UTF_8) }
                }.getOrNull().orEmpty()))
                404 -> throw DriveFailure("changed")
                else -> throw DriveFailure("network")
            }
            if (c.contentLengthLong > limit) throw DriveFailure("invalid")
            val out = ByteArrayOutputStream()
            c.inputStream.use { stream ->
                val buf = ByteArray(32768)
                while (true) {
                    val n = stream.read(buf)
                    if (n < 0) break
                    if (out.size() + n > limit) throw DriveFailure("invalid")
                    out.write(buf, 0, n)
                }
            }
            return Reply(out.toByteArray(), c.getHeaderField("Location"))
        } finally { c.disconnect() }
    }
}

// A failed list or an incomplete response must never be treated as an empty account.
internal class DriveApi(private val transport: Transport) {
    private fun get(url: String, max: Int = 262144) = transport.request("GET", url, null, max)
    private fun safeId(s: String) = s.also { require(it.matches(Regex("[A-Za-z0-9_-]{1,250}"))) }
    private fun query(s: String) = URLEncoder.encode(s, "UTF-8")
    fun user(expected: String?): DriveUser {
        val data = get("$HOST/oauth2/v3/userinfo", 16384).json()
        val subject = data.getString("sub")
        val email = data.getString("email")
        if (!data.optBoolean("email_verified") || subject.isBlank() || email.isBlank() ||
            (expected != null && expected != subject)) throw DriveFailure("account")
        return DriveUser(subject, email, data.optString("given_name").trim().take(32))
    }
    fun list(): List<Remote> {
        val where = query("name = '$NAME' and trashed = false")
        val base = "$FILES?spaces=appDataFolder&q=$where&orderBy=createdTime%20desc" +
            "&pageSize=10&fields=nextPageToken,incompleteSearch,files(id,size,createdTime)"
        val result = mutableListOf<Remote>()
        var url = base
        repeat(8) {
            val page = get(url).json()
            if (page.optBoolean("incompleteSearch")) throw DriveFailure("network")
            val files = page.getJSONArray("files")
            for (i in 0 until files.length()) {
                val f = files.getJSONObject(i)
                val length = f.getLong("size")
                if (length !in 49L..MAX_FILE.toLong()) throw DriveFailure("invalid")
                result.add(Remote(safeId(f.getString("id")), Instant.parse(f.getString("createdTime")).toEpochMilli(), length.toInt()))
            }
            val token = page.optString("nextPageToken")
            if (token.isEmpty() || result.size >= 5) return result.take(5)
            url = base + "&pageToken=" + query(token)
        }
        throw DriveFailure("network")
    }
    fun download(id: String) = get("$FILES/" + safeId(id) + "?alt=media", MAX_FILE).bytes
    // Recover the backup key only after authenticating the exact snapshot this
    // installation paused on. No restored records cross into the planner.
    fun unlockLatest(head: String, pass: CharArray, reuse: (ByteArray, ByteArray) -> Unit) {
        val latest = list().firstOrNull()
        if (latest == null || head != latest.id) throw DriveFailure("changed")
        val data = download(head)
        if (data.size != latest.size) throw DriveFailure("invalid")
        try { Archive.open(data, pass, reuse) }
        catch (_: Exception) { throw DriveFailure("invalid") }
    }
    // The reply to an upload can be lost after Drive saved the file. Recognize that copy
    // by its fingerprint, so it is not mistaken for one from another phone.
    fun confirm(head: String, pending: String): Remote? {
        if (pending.isEmpty()) return null
        val latest = list().firstOrNull() ?: return null
        return latest.takeIf { it.id != head && fingerprint(download(it.id)) == pending }
    }
    fun upload(payload: ByteArray, expectedHead: String): Remote {
        require(payload.size in 49..MAX_FILE)
        if (list().firstOrNull()?.id.orEmpty() != expectedHead) throw DriveFailure("changed")
        val metadata = JSONObject().put("name", NAME)
            .put("parents", org.json.JSONArray().put("appDataFolder"))
            .put("mimeType", "application/octet-stream")
        val session = transport.request("POST", "$HOST/upload/drive/v3/files?uploadType=resumable&fields=id,size,createdTime",
            metadata.toString().toByteArray(), 16384).location ?: throw DriveFailure("network")
        require(trustedEndpoint(session) && URI(session).rawPath == "/upload/drive/v3/files")
        val saved = transport.request("PUT", session, payload, 16384).json()
        val id = safeId(saved.getString("id"))
        if (!download(id).contentEquals(payload)) throw DriveFailure("verify")
        return Remote(id, Instant.parse(saved.getString("createdTime")).toEpochMilli(), payload.size)
    }
}
