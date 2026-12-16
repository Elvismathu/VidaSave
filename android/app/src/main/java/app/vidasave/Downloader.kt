package app.vidasave

import android.app.Application
import android.content.ContentValues
import android.os.Environment
import android.provider.MediaStore
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import org.json.JSONObject
import java.io.File
import java.util.concurrent.CopyOnWriteArrayList

/** One download. The UI reads its events as a stream (same JSON shape as the Flask backend). */
class Task(val id: String) {
    val events = CopyOnWriteArrayList<JSONObject>()
    fun push(o: JSONObject) { events.add(o) }
}

class Downloader(private val app: Application) {

    val dataDir = File(app.filesDir, "vidasave").apply { mkdirs() }
    val outDir = File(app.cacheDir, "downloads").apply { mkdirs() }
    val cookiesFile = File(dataDir, "cookies.txt")

    companion object {
        val MODES = setOf("video", "audio")
        val QUALITIES = setOf("best", "2160", "1440", "1080", "720", "480", "360")
        private const val BEST = "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best"

        fun videoFormat(q: String): String {
            if (q == "best" || q !in QUALITIES) return BEST
            return "bestvideo[height<=$q][ext=mp4]+bestaudio[ext=m4a]" +
                "/bestvideo[height<=$q]+bestaudio/best[height<=$q]/best"
        }
    }

    fun fileFor(name: String): File = File(outDir, File(name).name)

    // ── Run one download ────────────────────────────────────────────────────
    fun run(task: Task, url: String, modeIn: String, qualityIn: String) {
        val mode = if (modeIn in MODES) modeIn else "video"
        val quality = if (qualityIn in QUALITIES) qualityIn else "best"
        val platform = platformOf(url)
        val prefix = "${platform}_${System.currentTimeMillis() / 1000}"

        task.push(event("starting", mode).put("percent", 0))

        // On YouTube, try a few player clients if the first attempt is refused.
        val clients: List<String?> =
            if (platform == "youtube") listOf(null, "android_vr", "tv", "mweb", "ios") else listOf(null)

        var last: Throwable? = null
        for (client in clients) {
            try {
                val req = YoutubeDLRequest(url)
                req.addOption("--no-playlist")
                req.addOption("--no-mtime")
                req.addOption("--newline")
                req.addOption("-o", File(outDir, "$prefix.%(ext)s").absolutePath)
                if (mode == "audio") {
                    req.addOption("-f", "bestaudio/best")
                    req.addOption("-x")
                    req.addOption("--audio-format", "mp3")
                    req.addOption("--audio-quality", "0")
                } else {
                    req.addOption("-f", videoFormat(quality))
                    req.addOption("--merge-output-format", "mp4")
                }
                if (cookiesFile.length() > 0) req.addOption("--cookies", cookiesFile.absolutePath)
                if (client != null) req.addOption("--extractor-args", "youtube:player_client=$client")

                YoutubeDL.getInstance().execute(req, task.id) { percent, eta, line ->
                    onProgress(task, mode, percent, eta, line)
                }

                val file = outDir.listFiles()?.firstOrNull {
                    it.name.startsWith("$prefix.") && !it.name.endsWith(".part") && !it.name.endsWith(".ytdl")
                } ?: throw Exception("Output file not found")

                task.push(
                    event("done", mode).put("percent", 100)
                        .put("filename", file.name).put("size", fmtBytes(file.length().toDouble()))
                )
                return
            } catch (e: Throwable) {
                last = e
                val m = (e.message ?: "").lowercase()
                // No point trying other clients for these
                if ("private" in m || "unavailable" in m || "not available" in m || "region" in m) break
            }
        }
        task.push(event("error", mode).put("percent", 0).put("error", classify(last)))
    }

    // ── Progress parsing ────────────────────────────────────────────────────
    private val sizeRe = Regex("""of\s+~?\s*([\d.]+\s?[KMGT]?i?B)""")
    private val speedRe = Regex("""at\s+([\d.]+\s?[KMGT]?i?B/s)""")

    private fun onProgress(task: Task, mode: String, percent: Float, eta: Long, line: String) {
        if (line.contains("[Merger]") || line.contains("[ExtractAudio]") || line.contains("[VideoConvertor]")) {
            task.push(
                event("merging", mode).put("percent", 99)
                    .put("eta", if (mode == "audio") "Converting…" else "Merging…")
            )
            return
        }
        if (percent < 0f) return
        val etaStr = if (eta > 0) {
            val m = eta / 60; val s = eta % 60
            if (m > 0) "${m}m ${s}s" else "${s}s"
        } else ""
        task.push(
            event("downloading", mode)
                .put("percent", Math.round(percent * 10) / 10.0)
                .put("size", sizeRe.find(line)?.groupValues?.get(1) ?: "")
                .put("speed", speedRe.find(line)?.groupValues?.get(1) ?: "")
                .put("eta", etaStr)
        )
    }

    private fun event(status: String, mode: String) = JSONObject()
        .put("status", status).put("mode", mode)
        .put("percent", 0).put("speed", "").put("eta", "").put("size", "").put("downloaded", "")

    private fun platformOf(url: String): String {
        val u = url.lowercase()
        return when {
            "youtube.com" in u || "youtu.be" in u -> "youtube"
            "facebook.com" in u || "fb.watch" in u -> "facebook"
            "instagram.com" in u -> "instagram"
            else -> "video"
        }
    }

    private fun fmtBytes(bytesIn: Double): String {
        var b = bytesIn
        for (unit in listOf("B", "KB", "MB", "GB")) {
            if (b < 1024) return String.format("%.1f %s", b, unit)
            b /= 1024
        }
        return String.format("%.1f TB", b)
    }

    /** Same codes the web UI already knows how to explain. */
    private fun classify(e: Throwable?): String {
        val raw = e?.message ?: e?.toString() ?: "Download failed"
        val err = raw.lowercase()
        return when {
            "sign in" in err || "not a bot" in err || "bot" in err || "login" in err || "cookies" in err ->
                "LOGIN_REQUIRED: This video requires you to be signed into YouTube."
            "age-restricted" in err || "confirm your age" in err ->
                "AGE_RESTRICTED: This video is age-restricted and requires a signed-in YouTube account."
            "private" in err -> "PRIVATE_VIDEO: This video is private and cannot be downloaded."
            "unavailable" in err || "not available" in err ->
                "VIDEO_UNAVAILABLE: This video is unavailable or has been removed."
            "region" in err || "country" in err || "geo" in err ->
                "REGION_BLOCKED: This video is not available in your region."
            else -> raw.lines().lastOrNull { it.isNotBlank() } ?: raw
        }
    }

    // ── Save into the public Downloads folder (no permission needed on Android 10+) ──
    fun saveToDownloads(file: File): String {
        val mime = if (file.name.endsWith(".mp3")) "audio/mpeg" else "video/mp4"
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, file.name)
            put(MediaStore.MediaColumns.MIME_TYPE, mime)
            put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/VidaSave")
        }
        val resolver = app.contentResolver
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            ?: throw Exception("Could not create file in Downloads")
        resolver.openOutputStream(uri)!!.use { out -> file.inputStream().use { it.copyTo(out) } }
        return "Downloads/VidaSave/${file.name}"
    }
}
