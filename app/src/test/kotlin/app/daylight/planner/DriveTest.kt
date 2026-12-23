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
    @Test fun endpoints() {
        assertFalse(trustedEndpoint("http://www.googleapis.com/"))
        assertFalse(trustedEndpoint("https://www.googleapis.com.example.org/"))
        assertFalse(trustedEndpoint("https://www.googleapis.com@other.example/"))
    }
}
