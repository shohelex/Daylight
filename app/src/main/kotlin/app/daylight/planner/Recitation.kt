package app.daylight.planner

import android.app.*
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.webkit.JavascriptInterface
import java.util.Locale

private const val AUDIO_CHANNEL = "daylight-recitation"
private const val STOP = "app.daylight.planner.STOP_RECITATION"
private const val PLAY = "app.daylight.planner.PLAY_RECITATION"
private const val NOTICE_AUDIO = 821

// Order follows the Qari picker. Only build URLs from known hosts and numeric references.
private val ayahVoices = listOf("Alafasy_128kbps","Husary_128kbps","Minshawy_Murattal_128kbps",
    "Abdul_Basit_Murattal_192kbps","Abdurrahmaan_As-Sudais_192kbps","Saood_ash-Shuraym_128kbps")
private val surahVoices = listOf("mishary-alafasy/r1","mahmoud-husary/r1","muhammad-minshawi/r1",
    "abdulbasit-abdulsamad/r3","abdulrahman-sudais/r1","saud-shuraim/r1")
internal fun recitationUrl(chapter: Int, verse: Int, voice: Int, full: Boolean): String {
    require(chapter in 1..114 && verse in 1..286 && voice in ayahVoices.indices)
    val surah = String.format(Locale.ROOT,"%03d",chapter)
    val ayah = String.format(Locale.ROOT,"%03d",verse)
    return if (full) "https://cdn.mp3quran.net/audio/${surahVoices[voice]}/$surah.mp3"
        else "https://everyayah.com/data/${ayahVoices[voice]}/$surah$ayah.mp3"
}

class Recitation(private val host: MainActivity, private val event: (String, Int) -> Unit) {
    var active = false
    private val callback: (String, Int) -> Unit = { state, verse -> event(state,verse) }
    @JavascriptInterface fun play(chapter: Int, verse: Int, voice: Int, full: Boolean) {
        host.runOnUiThread {
            if (!active || host.isFinishing || host.isDestroyed) return@runOnUiThread
            try {
                recitationUrl(chapter,verse,voice,full)
                RecitationService.listener = callback
                host.startForegroundService(Intent(host, RecitationService::class.java).setAction(PLAY)
                    .putExtra("chapter",chapter).putExtra("verse",verse)
                    .putExtra("voice",voice).putExtra("full",full))
            } catch (_: Exception) { event("error",verse) }
        }
    }
    @JavascriptInterface fun stop() {
        host.runOnUiThread { host.stopService(Intent(host,RecitationService::class.java)) }
    }
    fun detach() {
        if (RecitationService.listener === callback) RecitationService.listener = null
    }
}

class RecitationService : Service() {
    companion object { internal var listener: ((String,Int) -> Unit)? = null }
    private val manager by lazy { getSystemService(AudioManager::class.java) }
    private val attributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    private var player: MediaPlayer? = null
    private var verse = 1
    private var chapter = 1
    private var voice = 0
    private var full = false
    private var hasFocus = false
    private var prepared = false
    private var failed = false
    private val handler = Handler(Looper.getMainLooper())
    private val deadline = Runnable { fail() }
    private lateinit var session: MediaSession
    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(attributes)
        .setWillPauseWhenDucked(true)
        .setOnAudioFocusChangeListener { change ->
            when (change) {
                AudioManager.AUDIOFOCUS_LOSS -> stopSelf()
                AudioManager.AUDIOFOCUS_LOSS_TRANSIENT, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
                    hasFocus = false
                    if (prepared) runCatching { player?.pause();publish("paused") }.onFailure { fail() }
                }
                AudioManager.AUDIOFOCUS_GAIN -> { hasFocus = true; startIfReady() }
            }
        }.build()

    override fun onBind(intent: Intent?) = null
    override fun onCreate() {
        super.onCreate()
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(AUDIO_CHANNEL,Words.of(this).say("Quran playback"),NotificationManager.IMPORTANCE_LOW))
        session = MediaSession(this,"Daylight Quran")
        session.setCallback(object : MediaSession.Callback() { override fun onStop() { stopSelf() } })
        session.isActive = true
    }
    private fun notification(): Notification {
        val words = Words.of(this)
        val stop = PendingIntent.getService(this,0,Intent(this,RecitationService::class.java).setAction(STOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val open = PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this,AUDIO_CHANNEL).setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle("Daylight · " + words.say("Quran"))
            .setContentText(words.say("Surah {0}",chapter) + " · " + if(full) words.say("Full surah") else words.say("Ayah {0}",verse))
            .setContentIntent(open).setVisibility(Notification.VISIBILITY_PRIVATE).setOngoing(true)
            .addAction(Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel,words.say("Stop"),stop).build())
            .setStyle(Notification.MediaStyle().setMediaSession(session.sessionToken).setShowActionsInCompactView(0)).build()
    }
    private fun publish(state: String) {
        val code = when(state){
            "playing" -> PlaybackState.STATE_PLAYING
            "paused" -> PlaybackState.STATE_PAUSED
            else -> PlaybackState.STATE_BUFFERING
        }
        session.setPlaybackState(PlaybackState.Builder().setActions(PlaybackState.ACTION_STOP)
            .setState(code,PlaybackState.PLAYBACK_POSITION_UNKNOWN,if (code==PlaybackState.STATE_PLAYING) 1f else 0f).build())
        listener?.invoke(state,verse)
    }
    private fun startIfReady() {
        if (!hasFocus || !prepared) return
        try { player?.start(); publish("playing") } catch (_: RuntimeException) { fail() }
    }
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action != PLAY) { stopSelf(); return START_NOT_STICKY }
        releasePlayer()
        chapter = intent.getIntExtra("chapter",0)
        verse = intent.getIntExtra("verse",0)
        voice = intent.getIntExtra("voice",-1)
        full = intent.getBooleanExtra("full",false)
        failed = false
        try {
            val url = recitationUrl(chapter,verse,voice,full)
            startForeground(NOTICE_AUDIO,notification())
            hasFocus = manager.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
            if (!hasFocus) { fail();return START_NOT_STICKY }
            publish("loading")
            val p = MediaPlayer()
            player = p
            p.setAudioAttributes(attributes)
            p.setWakeMode(applicationContext,PowerManager.PARTIAL_WAKE_LOCK)
            p.setDataSource(url)
            p.setOnPreparedListener {
                if (it === player) {
                    handler.removeCallbacks(deadline)
                    prepared = true
                    startIfReady()
                }
            }
            p.setOnErrorListener { mp,_,_ -> if(mp === player) fail(); true }
            p.setOnCompletionListener { if(it === player) stopSelf() }
            p.setOnInfoListener { mp,what,_ ->
                if (mp === player && prepared && hasFocus) when(what) {
                    MediaPlayer.MEDIA_INFO_BUFFERING_START -> publish("buffering")
                    MediaPlayer.MEDIA_INFO_BUFFERING_END -> publish("playing")
                }
                false
            }
            handler.postDelayed(deadline,45000)
            p.prepareAsync()
        } catch (_: Exception) { fail() }
        return START_NOT_STICKY
    }
    private fun fail() {
        if (!failed) { failed = true;listener?.invoke("error",verse) }
        stopSelf()
    }
    private fun releasePlayer() {
        handler.removeCallbacks(deadline)
        prepared = false
        hasFocus = false
        val old = player
        player = null
        old?.release()
        manager.abandonAudioFocusRequest(focus)
    }
    override fun onDestroy() {
        releasePlayer()
        session.release()
        if (!failed) listener?.invoke("stopped",verse)
        listener = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }
}
