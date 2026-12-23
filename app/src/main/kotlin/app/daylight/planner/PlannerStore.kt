package app.daylight.planner

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import android.webkit.JavascriptInterface
import org.json.JSONObject
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

// Only two operations are exposed to the bundled UI. No caller-supplied paths or URLs.
class PlannerStore(context: Context, private val name: String = "daylight-v1.enc") {
    // The activity, reminder receiver and scheduled backup use separate instances.
    private companion object { val ioLock = Any() }
    private val main = File(context.noBackupFilesDir, "daylight-v1.enc")
    private val file = AtomicFile(File(context.noBackupFilesDir, name))
    private var opened = false

    private fun key(create: Boolean): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey("daylight.local.v1", null) as? SecretKey)?.let { return it }
        check(create && !main.exists() && !File(main.path + ".bak").exists())
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder("daylight.local.v1",
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        return generator.generateKey()
    }

    private fun valid(raw: String): String {
        val obj = JSONObject(raw)
        if (name != "daylight-v1.enc") return raw
        require(obj.getInt("v") == 1)
        obj.getJSONArray("items")
        obj.getJSONArray("projects")
        obj.getJSONArray("qaza")
        obj.getJSONObject("logs")
        return raw
    }

    @JavascriptInterface
    fun read(): String? = synchronized(ioLock) {
        opened = false
        try {
            val raw = if (file.baseFile.exists() || File(file.baseFile.path + ".bak").exists()) {
                val bytes = file.readFully()
                require(bytes.size >= 28)
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, key(false), GCMParameterSpec(128, bytes, 0, 12))
                valid(String(cipher.doFinal(bytes, 12, bytes.size - 12), Charsets.UTF_8))
            } else ""
            opened = true
            raw
        } catch (_: Exception) { null }
    }

    @JavascriptInterface
    fun save(raw: String): Boolean = synchronized(ioLock) {
        if (!opened || raw.length > 4_000_000) return@synchronized false
        try {
            val bytes = valid(raw).toByteArray(Charsets.UTF_8)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, key(!file.baseFile.exists()))
            require(cipher.iv.size == 12)
            val encrypted = cipher.iv + cipher.doFinal(bytes)
            val stream = file.startWrite()
            try {
                stream.write(encrypted)
                stream.fd.sync()
                file.finishWrite(stream)
                file.readFully().contentEquals(encrypted)
            } catch (_: Exception) {
                file.failWrite(stream)
                false
            }
        } catch (_: Exception) { false }
    }
}
