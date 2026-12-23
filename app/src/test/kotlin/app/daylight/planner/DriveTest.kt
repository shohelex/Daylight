package app.daylight.planner
import org.junit.Assert.*
import org.junit.Test

class DriveTest {
    private val meta = """{"id":"snapshot","createdTime":"2026-03-05T10:30:00.000Z","size":"65"}"""
    private fun String.response() = Reply(toByteArray())
    @Test fun discoveryAndIdentity() {
        val api=DriveApi(Transport { _,url,_,_ ->
            if (url.endsWith("userinfo")) """{"sub":"same","email_verified":true,"email":"sample@example.org","given_name":"Sample"}""".response()
            else { assertTrue(url.contains("spaces=appDataFolder")); """{"files":[$meta]}""".response() }
        })
        assertEquals("Sample",api.user("same").firstName)
        assertThrows(DriveFailure::class.java) { api.user("different") }
        assertEquals("snapshot",api.list().single().id)
    }
    @Test fun rejectPartialSearch() {
        val api=DriveApi(Transport { _,_,_,_->"""{"incompleteSearch":true,"files":[]}""".response() })
        assertThrows(DriveFailure::class.java){ api.list() }
    }
    @Test fun noUploadOnConflict() {
        val api=DriveApi(Transport { method,_,_,_ -> assertEquals("GET",method);"""{"files":[$meta]}""".response() })
        assertThrows(DriveFailure::class.java){api.upload(ByteArray(65),"")}
    }
    @Test fun verifiedRoundTrip() {
        val data=ByteArray(65){it.toByte()}
        var corrupt=false
        val api=DriveApi(Transport { method,url,body,_ ->
            when(method) {
                "POST" -> { assertTrue(String(body!!).contains("appDataFolder")); Reply(byteArrayOf(),"https://www.googleapis.com/upload/drive/v3/files?upload_id=abc") }
                "PUT" -> { assertArrayEquals(data,body);meta.response() }
                else -> if(url.contains("alt=media")) Reply(if(corrupt) ByteArray(65) else data) else """{"files":[]}""".response()
            }
        })
        assertEquals("snapshot",api.upload(data,"").id)
        corrupt=true
        assertThrows(DriveFailure::class.java){api.upload(data,"")}
    }
    @Test fun addACopyAndKeepOlderOnes() {
        val data=ByteArray(65){it.toByte()}
        val methods=mutableListOf<String>()
        val api=DriveApi(Transport { method,url,_,_ ->
            methods.add(method)
            when(method) {
                "POST" -> Reply(byteArrayOf(),"https://www.googleapis.com/upload/drive/v3/files?upload_id=abc")
                "PUT" -> meta.replace("snapshot","newer").response()
                else -> if(url.contains("alt=media")) Reply(data) else """{"files":[$meta]}""".response()
            }
        })
        assertThrows(DriveFailure::class.java){api.upload(data,"another")}
        assertEquals(listOf("GET"),methods)
        methods.clear()
        assertEquals("newer",api.upload(data,"snapshot").id)
        assertEquals(listOf("GET","POST","PUT","GET"),methods)
    }
    @Test fun recognizeOwnCopyAfterALostReply() {
        val data=ByteArray(65){it.toByte()}
        var stored=""
        val api=DriveApi(Transport { method,url,_,_ ->
            when(method) {
                "POST" -> Reply(byteArrayOf(),"https://www.googleapis.com/upload/drive/v3/files?upload_id=abc")
                "PUT" -> { stored=meta;throw java.net.SocketTimeoutException() }
                else -> if(url.contains("alt=media")) Reply(data) else """{"files":[$stored]}""".response()
            }
        })
        assertNull(api.confirm("",fingerprint(data)))
        assertThrows(java.net.SocketTimeoutException::class.java){api.upload(data,"")}
        assertEquals("snapshot",api.confirm("",fingerprint(data))?.id)
        assertNull(api.confirm("",fingerprint(ByteArray(65))))
        assertNull(api.confirm("",""))
        assertNull(api.confirm("snapshot",fingerprint(data)))
    }
    @Test fun rateLimitsCanBeRetried() {
        fun body(reason:String)="""{"error":{"errors":[{"domain":"usageLimits","reason": "$reason"}],"code":403}}"""
        for(reason in listOf("userRateLimitExceeded","rateLimitExceeded","dailyLimitExceeded"))assertEquals("network",deniedReason(body(reason)))
        for(reason in listOf("insufficientFilePermissions","storageQuotaExceeded"))assertEquals("access",deniedReason(body(reason)))
        assertEquals("access",deniedReason(""))
    }
    @Test fun endpoints() {
        assertFalse(trustedEndpoint("http://www.googleapis.com/"))
        assertFalse(trustedEndpoint("https://www.googleapis.com.example.org/"))
        assertFalse(trustedEndpoint("https://www.googleapis.com@other.example/"))
    }
    @Test fun resumeOnlyWithTheCurrentCopyAndPassword() {
        val pass="example backup phrase".toCharArray()
        val salt=bytes(16)
        val key=Archive.derive(pass,salt)
        val data=Archive.seal("""{"v":1,"items":[]}""",salt,key)
        var downloads=0
        var unlocked=0
        val api=DriveApi(Transport { method,url,_,_ ->
            assertEquals("GET",method)
            if(url.contains("alt=media")) { downloads++; Reply(data) }
            else """{"files":[${meta.replace("65",data.size.toString())}]}""".response()
        })
        fun unlock(id:String, pw:CharArray) = api.unlockLatest(id,pw) { s,k ->
            assertArrayEquals(salt,s); assertArrayEquals(key,k); unlocked++
        }
        assertEquals("changed",assertThrows(DriveFailure::class.java){unlock("old",pass)}.reason)
        assertEquals(0,downloads)
        assertEquals("invalid",assertThrows(DriveFailure::class.java){unlock("snapshot","wrong".toCharArray())}.reason)
        assertEquals(0,unlocked)
        unlock("snapshot",pass)
        assertEquals(1,unlocked)
        key.fill(0)
    }
}
