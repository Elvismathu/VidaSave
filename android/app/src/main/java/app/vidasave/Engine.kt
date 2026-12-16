package app.vidasave

import android.app.Application
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import fi.iki.elonen.NanoHTTPD

/** Starts yt-dlp + the local server (once per process). The UI is the VidaSave web UI, served from 127.0.0.1. */
object Engine {
    private val lock = Any()
    @Volatile private var port = -1
    @Volatile private var server: LocalServer? = null

    fun start(app: Application): Int = synchronized(lock) {
        if (server != null) return port

        YoutubeDL.getInstance().init(app)
        FFmpeg.getInstance().init(app)

        val s = LocalServer(app, Downloader(app))
        s.start(NanoHTTPD.SOCKET_READ_TIMEOUT, true)
        server = s
        port = s.listeningPort

        updateYtDlpInBackground(app)
        port
    }

    /** YouTube changes constantly, so refresh yt-dlp at most once a day. Failures are harmless. */
    private fun updateYtDlpInBackground(app: Application) {
        Thread {
            try {
                val prefs = app.getSharedPreferences("vidasave", 0)
                val last = prefs.getLong("ytdlp_updated", 0L)
                if (System.currentTimeMillis() - last > 24L * 60 * 60 * 1000) {
                    YoutubeDL.getInstance().updateYoutubeDL(app)
                    prefs.edit().putLong("ytdlp_updated", System.currentTimeMillis()).apply()
                }
            } catch (_: Throwable) {
            }
        }.start()
    }
}
