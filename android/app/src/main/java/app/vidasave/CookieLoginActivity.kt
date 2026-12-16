package app.vidasave

import android.os.Bundle
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import java.io.File

/**
 * Sign in to YouTube inside the app; the session cookies are then given to yt-dlp.
 * Note: Google sometimes refuses sign-in inside embedded browsers. If that happens, use "Upload cookies.txt".
 */
class CookieLoginActivity : ComponentActivity() {

    private val userAgent =
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) " +
            "Chrome/126.0.0.0 Mobile Safari/537.36"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val web = WebView(this)
        web.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        val done = Button(this).apply {
            text = "Done - I'm signed in"
            setOnClickListener { saveCookies(); finish() }
        }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(web)
            addView(done, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }
        setContentView(root)

        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.userAgentString = userAgent
        web.webViewClient = WebViewClient()
        web.loadUrl("https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F")
    }

    /** WebView cookies -> Netscape cookies.txt (the format yt-dlp reads). */
    private fun saveCookies() {
        val cm = CookieManager.getInstance()
        cm.flush()
        val expiry = System.currentTimeMillis() / 1000 + 365L * 24 * 3600
        val sources = listOf(
            "https://www.youtube.com" to ".youtube.com",
            "https://www.google.com" to ".google.com",
            "https://accounts.google.com" to "accounts.google.com",
        )
        val seen = HashSet<String>()
        val sb = StringBuilder("# Netscape HTTP Cookie File\n")
        for ((url, domain) in sources) {
            val raw = cm.getCookie(url) ?: continue
            for (pair in raw.split(";")) {
                val kv = pair.trim()
                val eq = kv.indexOf('=')
                if (eq <= 0) continue
                val name = kv.substring(0, eq)
                val value = kv.substring(eq + 1)
                if (!seen.add("$domain|$name")) continue
                val sub = if (domain.startsWith(".")) "TRUE" else "FALSE"
                sb.append("$domain\t$sub\t/\tTRUE\t$expiry\t$name\t$value\n")
            }
        }
        if (seen.isEmpty()) {
            Toast.makeText(this, "No cookies found. Sign in first, or upload cookies.txt instead.", Toast.LENGTH_LONG).show()
            return
        }
        val dir = File(filesDir, "vidasave").apply { mkdirs() }
        File(dir, "cookies.txt").writeText(sb.toString())
        Toast.makeText(this, "Signed in. Go back and press Try again.", Toast.LENGTH_LONG).show()
    }
}
