package app.vidasave

import android.app.Application
import android.app.DownloadManager
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import fi.iki.elonen.NanoHTTPD
import fi.iki.elonen.NanoHTTPD.Response
import fi.iki.elonen.NanoHTTPD.Response.Status
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/**
 * Tiny local server (127.0.0.1 only). It serves the VidaSave web UI from the app's assets and
 * implements the same endpoints as the Flask backend, so the UI runs unchanged.
 */
class LocalServer(private val app: Application, private val dl: Downloader) : NanoHTTPD("127.0.0.1", 0) {

    private val tasks = ConcurrentHashMap<String, Task>()

    override fun serve(session: IHTTPSession): Response =
        try {
            route(session)
        } catch (e: Throwable) {
            json(Status.INTERNAL_ERROR, JSONObject().put("success", false).put("error", e.message ?: "Error"))
        }

    private fun route(s: IHTTPSession): Response {
        val uri = s.uri
        val get = s.method == Method.GET
        val post = s.method == Method.POST
        return when {
            get && uri == "/" -> page("index.html")
            get && (uri == "/privacy" || uri == "/terms" || uri == "/dmca") -> page(uri.trim('/') + ".html")
            get && uri.startsWith("/static/") -> asset("www$uri")
            get && uri == "/cookies-status" ->
                json(Status.OK, JSONObject().put("cookies_loaded", dl.cookiesFile.length() > 0))
            post && uri == "/upload-cookies" -> uploadCookies(s)
            post && uri == "/api/download" -> startDownload(s)
            get && uri.startsWith("/api/progress/") -> progress(uri.substringAfterLast('/'))
            get && uri == "/api/prefs" -> getPrefs()
            post && uri == "/api/prefs" -> setPref(s)
            post && uri == "/api/save-local" -> saveLocal(s)
            post && uri == "/api/open-folder" -> {
                launch(Intent(DownloadManager.ACTION_VIEW_DOWNLOADS))
                ok()
            }
            post && uri == "/api/open-signin" -> {
                launch(Intent(app, CookieLoginActivity::class.java))
                ok()
            }
            post && uri == "/api/open-external" -> {
                val url = body(s).optString("url")
                if (!url.startsWith("http://") && !url.startsWith("https://"))
                    json(Status.BAD_REQUEST, JSONObject().put("success", false).put("error", "Invalid URL"))
                else {
                    launch(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    ok()
                }
            }
            else -> newFixedLengthResponse(Status.NOT_FOUND, "text/plain", "Not found")
        }
    }

    // ── Endpoints ───────────────────────────────────────────────────────────
    private fun startDownload(s: IHTTPSession): Response {
        val b = body(s)
        val url = b.optString("url").trim()
        val mode = b.optString("mode", "video").lowercase()
        val quality = b.optString("quality", "best").lowercase()
        if (url.isEmpty()) return fail(Status.BAD_REQUEST, "URL is required")
        if (mode !in Downloader.MODES) return fail(Status.BAD_REQUEST, "Invalid format")

        val task = Task(UUID.randomUUID().toString())
        tasks[task.id] = task
        Thread { dl.run(task, url, mode, quality) }.start()
        return json(Status.OK, JSONObject().put("success", true).put("task_id", task.id))
    }

    private fun progress(id: String): Response {
        val task = tasks[id] ?: return fail(Status.NOT_FOUND, "Unknown task")
        val res = newChunkedResponse(Status.OK, "text/event-stream", SseStream(task))
        res.addHeader("Cache-Control", "no-cache")
        return res
    }

    // ── Settings (theme, last format/quality) kept in the app's own storage, plus the phone's dark/light mode ──
    private val prefsFile get() = File(dl.dataDir, "prefs.json")

    private fun readPrefs(): JSONObject =
        try { JSONObject(prefsFile.readText()) } catch (e: Exception) { JSONObject() }

    private fun systemDark(): Boolean =
        (app.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

    private fun getPrefs(): Response =
        json(Status.OK, JSONObject().put("prefs", readPrefs()).put("systemDark", systemDark()))

    private fun setPref(s: IHTTPSession): Response {
        val b = body(s)
        val key = b.optString("key")
        if (key != "theme" && key != "opts") return fail(Status.BAD_REQUEST, "Unknown setting")
        if (key == "theme" && b.optString("value") !in setOf("light", "dark", "system"))
            return fail(Status.BAD_REQUEST, "Invalid theme")
        val data = readPrefs()
        data.put(key, b.get("value"))
        prefsFile.writeText(data.toString())
        return ok()
    }

    private fun saveLocal(s: IHTTPSession): Response {
        val name = body(s).optString("filename")
        val f = dl.fileFor(name)
        if (name.isEmpty() || !f.isFile) return fail(Status.NOT_FOUND, "File not found")
        val path = dl.saveToDownloads(f)
        return json(Status.OK, JSONObject().put("success", true).put("path", path).put("folder", "Downloads/VidaSave"))
    }

    private fun uploadCookies(s: IHTTPSession): Response {
        val files = HashMap<String, String>()
        s.parseBody(files)
        val tmp = files["cookies"] ?: return fail(Status.BAD_REQUEST, "No file provided")
        val name = s.parameters["cookies"]?.firstOrNull() ?: ""
        if (!name.endsWith(".txt")) return fail(Status.BAD_REQUEST, "File must be .txt")
        File(tmp).copyTo(dl.cookiesFile, overwrite = true)
        return ok()
    }

    // ── Helpers ─────────────────────────────────────────────────────────────
    private fun body(s: IHTTPSession): JSONObject {
        val files = HashMap<String, String>()
        s.parseBody(files)
        return JSONObject(files["postData"] ?: "{}")
    }

    private fun launch(i: Intent) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        app.startActivity(i)
    }

    private fun ok() = json(Status.OK, JSONObject().put("success", true))
    private fun fail(st: Status, msg: String) = json(st, JSONObject().put("success", false).put("error", msg))
    private fun json(st: Status, o: JSONObject) = newFixedLengthResponse(st, "application/json", o.toString())

    private fun page(name: String): Response {
        val res = asset("www/$name")
        res.addHeader("Cache-Control", "no-store")
        return res
    }

    private fun asset(path: String): Response =
        try {
            newChunkedResponse(Status.OK, mimeOf(path), app.assets.open(path))
        } catch (e: IOException) {
            newFixedLengthResponse(Status.NOT_FOUND, "text/plain", "Not found")
        }

    private fun mimeOf(p: String) = when (p.substringAfterLast('.').lowercase()) {
        "html" -> "text/html; charset=utf-8"
        "css" -> "text/css; charset=utf-8"
        "js" -> "application/javascript; charset=utf-8"
        "json" -> "application/json"
        "png" -> "image/png"
        "svg" -> "image/svg+xml"
        "ico" -> "image/x-icon"
        "woff2" -> "font/woff2"
        else -> "application/octet-stream"
    }

    /** Server-sent events: blocks until the next progress event, ends after "done" / "error". */
    private class SseStream(private val task: Task) : InputStream() {
        private var buf = ByteArray(0)
        private var pos = 0
        private var sent = 0
        private var finished = false
        private val deadline = System.currentTimeMillis() + 60 * 60 * 1000L

        override fun read(): Int {
            val one = ByteArray(1)
            val n = read(one, 0, 1)
            return if (n <= 0) -1 else one[0].toInt() and 0xff
        }

        override fun read(b: ByteArray, off: Int, len: Int): Int {
            while (pos >= buf.size) {
                if (finished || System.currentTimeMillis() > deadline) return -1
                if (sent < task.events.size) {
                    val e = task.events[sent++]
                    buf = "data: $e\n\n".toByteArray(Charsets.UTF_8)
                    pos = 0
                    val st = e.optString("status")
                    if (st == "done" || st == "error") finished = true
                } else {
                    Thread.sleep(200)
                }
            }
            val n = minOf(len, buf.size - pos)
            System.arraycopy(buf, pos, b, off, n)
            pos += n
            return n
        }
    }
}
