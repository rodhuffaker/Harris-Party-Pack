package com.harrispartypack.pad

// Harris Party Pad: a phone app that is the controller for Harris Party Pack.
// The controllers are the same web pages a browser gets, loaded from the big screen
// (so they always match its games); this app adds what a browser can't do:
//   - it keeps who the player is (Profile), the same at every party
//   - it finds the big screen by itself (Finder), over whichever network is the Wi-Fi
//   - the pages may use the microphone, camera and motion sensors (Pipe)
// The app's own page is src/main/assets/index.html; pages talk to it through
// window.PartyPad (Bridge, below).

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ContentValues
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Base64
import android.util.Log
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.Inet4Address
import java.net.NetworkInterface
import java.util.Collections
import javax.net.SocketFactory

class MainActivity : Activity() {

    companion object {
        private const val PORT = 47800            // kept the same, so pages find what they saved
        private const val HOME = "/_pad/"         // the app's own page and files
        private const val RELEASES = "https://github.com/trout1758-cpu/Harris-Party-Pack/releases/"
        private const val ASK_MEDIA = 1
    }

    private lateinit var web: WebView
    private lateinit var profile: Profile
    private val pipe = Pipe { if (overWifi) ways().first().sockets else SocketFactory.getDefault() }
    private var base = ""
    private var wifiLock: WifiManager.WifiLock? = null
    private var mediaAsk: PermissionRequest? = null
    private val main = Handler(Looper.getMainLooper())

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        profile = Profile(this)

        web = WebView(this)
        web.setBackgroundColor(0xFF1A2133.toInt())
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            textZoom = 100                        // the pads are laid out to fit; big system text would push buttons off
        }
        web.addJavascriptInterface(Bridge(), "PartyPad")
        web.webViewClient = Pages()
        web.webChromeClient = Media()
        val frame = FrameLayout(this)
        frame.addView(web)
        // the page shrinks to stay above the keyboard (Android 15 no longer does it for full-screen apps)
        if (Build.VERSION.SDK_INT >= 30) frame.setOnApplyWindowInsetsListener { v, insets ->
            v.setPadding(0, 0, 0, insets.getInsets(WindowInsets.Type.ime()).bottom)
            insets
        }
        setContentView(frame)
        web.requestFocus()                    // typing goes to the page
        applyFullscreen()

        // quick Wi-Fi while playing (a phone otherwise naps between messages)
        val wm = applicationContext.getSystemService(WIFI_SERVICE) as WifiManager
        val mode = if (Build.VERSION.SDK_INT >= 29) WifiManager.WIFI_MODE_FULL_LOW_LATENCY else @Suppress("DEPRECATION") WifiManager.WIFI_MODE_FULL_HIGH_PERF
        wifiLock = wm.createWifiLock(mode, "HarrisPartyPad").apply { setReferenceCounted(false); acquire() }

        Thread {
            try {
                base = "http://localhost:${pipe.start(PORT)}"
                main.post { web.loadUrl(base + HOME) }
            } catch (e: IOException) {
                main.post { Toast.makeText(this, "Couldn't start: ${e.message}", Toast.LENGTH_LONG).show() }
            }
        }.start()
    }

    // ---- the network the party is on -------------------------------------------------------
    // A Wi-Fi without internet (a tablet's hotspot) isn't the phone's default network, so
    // a browser may go looking for the big screen over mobile data. The app asks for Wi-Fi
    // first, and then looks the ordinary way (this phone may be the hotspot itself).
    private class Way(val name: String, val sockets: SocketFactory, val addresses: List<String>)

    // The way that reached the party pack. Not the network itself: Wi-Fi that drops and comes back is a new one.
    @Volatile private var overWifi = false

    @Suppress("DEPRECATION")
    private fun ways(): List<Way> {
        val cm = getSystemService(CONNECTIVITY_SERVICE) as ConnectivityManager
        val wifi = cm.allNetworks.filter { n ->
            val c = cm.getNetworkCapabilities(n) ?: return@filter false
            !c.hasTransport(NetworkCapabilities.TRANSPORT_VPN) &&
                (c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || c.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET))
        }.map { n ->
            Way("network $n", n.socketFactory, cm.getLinkProperties(n)?.linkAddresses.orEmpty().map { it.address }.filterIsInstance<Inet4Address>().mapNotNull { it.hostAddress })
        }
        val own = try {
            // leave mobile data and VPNs alone
            Collections.list(NetworkInterface.getNetworkInterfaces())
                .filter { it.isUp && !it.isLoopback && !it.isPointToPoint && !it.name.matches(Regex("(rmnet|ccmni|pdp|tun|ppp|v4-|clat|dummy).*")) }
                .flatMap { Collections.list(it.inetAddresses) }
                .filterIsInstance<Inet4Address>().filter { it.isSiteLocalAddress }.mapNotNull { it.hostAddress }
        } catch (e: IOException) {
            emptyList()
        }
        return wifi + Way("the default network", SocketFactory.getDefault(), own)
    }

    /** Every party pack in reach, looking one way after another until there is one. */
    private fun lookAround(): List<String> {
        for (way in ways()) {
            val found = try { Finder.find(way.sockets, way.addresses) } catch (e: InterruptedException) { emptyList() }
            Log.i("PartyPad", "looked from ${way.addresses} on ${way.name}: found $found; ${Finder.failures}")
            if (found.isNotEmpty()) return found
        }
        return emptyList()
    }

    /** Is the party pack at this address? Remembers which way it was reached. */
    private fun reach(address: String): Boolean {
        val ways = ways()
        val way = ways.firstOrNull { Finder.isPack(it.sockets, address) } ?: return false
        overWifi = way !== ways.last()
        return true
    }

    // ---- what the pages can ask the app ----------------------------------------------------
    inner class Bridge {
        @JavascriptInterface fun id(): String = profile.id
        @JavascriptInterface fun name(): String = profile.name
        @JavascriptInterface fun setName(name: String) { profile.name = name }
        @JavascriptInterface fun build(): Int = BuildConfig.VERSION_CODE

        /** Look for party packs; the page gets window.PAD.found([addresses]). all=false stops at the last one used, if it's there. */
        @JavascriptInterface
        fun search(all: Boolean) {
            Thread {
                val last = profile.lastPack
                val list = if (!all && last != null && reach(last)) listOf(last) else lookAround()
                js("window.PAD && PAD.found(${JSONArray(list)})")
            }.start()
        }

        /** Use the party pack at this address (as typed); the page gets window.PAD.connected(address, ok). */
        @JavascriptInterface
        fun connect(typed: String) {
            Thread {
                val address = Finder.address(typed)
                val ok = address != null && reach(address)
                if (ok) {
                    pipe.setTarget(address)
                    profile.lastPack = address
                }
                js("window.PAD && PAD.connected(${JSONObject.quote(address ?: typed)}, $ok)")
            }.start()
        }

        /** Turn the phone sideways for this page (it turns back on the next one). */
        @JavascriptInterface
        fun landscape() { main.post { requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_USER_LANDSCAPE } }

        /** Put a file (base64) in the phone's Downloads. A WebView can't download one a page made. */
        @JavascriptInterface
        fun saveFile(name: String, type: String, data: String): Boolean {
            if (Build.VERSION.SDK_INT < 29) { toast("Saving needs Android 10 or newer."); return false }
            val row = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name.replace(Regex("[\\\\/:*?\"<>|]"), "").take(100))
                put(MediaStore.Downloads.MIME_TYPE, type)
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
            }
            return try {
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, row) ?: throw IOException("no Downloads folder")
                (contentResolver.openOutputStream(uri) ?: throw IOException("can't write")).use { it.write(Base64.decode(data, Base64.DEFAULT)) }
                toast("Saved to Downloads.")
                true
            } catch (e: Exception) {
                toast("Couldn't save: ${e.message}")
                false
            }
        }

        /** The app's own downloads (a new version) open in the browser. */
        @JavascriptInterface
        fun openLink(url: String) { if (url.startsWith(RELEASES)) main.post { view(Uri.parse(url)) } }
    }

    private fun js(code: String) = main.post { web.evaluateJavascript(code, null) }
    private fun toast(text: String) = main.post { Toast.makeText(this, text, Toast.LENGTH_LONG).show() }
    private fun view(uri: Uri) { try { startActivity(Intent(Intent.ACTION_VIEW, uri)) } catch (e: Exception) { toast("No app can open that link.") } }

    private fun atHome() = web.url?.startsWith(base + HOME) == true

    // ---- pages: the app's own from its assets, the rest from the big screen ---------------------
    private inner class Pages : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val u = request.url
            // PartyPad is only for the party pack's pages: anything else opens in the browser
            if (u.toString().startsWith("$base/")) return false
            if (u.scheme == "https") view(u)
            return true
        }

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            val u = request.url
            if (u.host != "localhost" || u.path?.startsWith(HOME) != true) return null
            val file = u.path!!.removePrefix(HOME).ifEmpty { "index.html" }
            val type = when (file.substringAfterLast('.')) {
                "html" -> "text/html"; "js" -> "text/javascript"; "css" -> "text/css"; "woff2" -> "font/woff2"; else -> "application/octet-stream"
            }
            return try {
                WebResourceResponse(type, "utf-8", assets.open(file))
            } catch (e: IOException) {
                WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null)
            }
        }

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_USER
        }

        // the big screen went away while a page was loading: go and look for it again
        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame && !request.url.toString().startsWith(base + HOME)) view.loadUrl(base + HOME)
        }
    }

    // ---- microphone and camera: a game asks with getUserMedia, Android asks the player ---------
    private inner class Media : WebChromeClient() {
        override fun onPermissionRequest(request: PermissionRequest) {
            main.post {
                val need = request.resources.mapNotNull { permissionFor(it) }
                if (!request.origin.toString().startsWith(base) || need.isEmpty()) { request.deny(); return@post }
                if (need.all { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }) { request.grant(request.resources); return@post }
                mediaAsk?.deny()
                mediaAsk = request
                requestPermissions(need.toTypedArray(), ASK_MEDIA)
            }
        }

        override fun onPermissionRequestCanceled(request: PermissionRequest) { if (mediaAsk == request) mediaAsk = null }
    }

    private fun permissionFor(resource: String) = when (resource) {
        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> Manifest.permission.RECORD_AUDIO
        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> Manifest.permission.CAMERA
        else -> null
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<String>, results: IntArray) {
        val ask = mediaAsk ?: return
        if (code != ASK_MEDIA) return
        mediaAsk = null
        val ok = ask.resources.filter { r -> permissionFor(r)?.let { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED } == true }
        if (ok.isEmpty()) ask.deny() else ask.grant(ok.toTypedArray())
    }

    // ---- Back, full screen, coming and going -------------------------------------------------
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // on the menu there's no game to leave
        if (atHome() || base.isEmpty() || web.url == "$base/pad/") { finish(); return }
        // the TV remote, open over a game's controller, closes first (web/shared/remote.js)
        web.evaluateJavascript("!!(window.REMOTE && REMOTE.close())") { closed -> if (closed != "true" && !isFinishing) askToLeave() }
    }

    private fun askToLeave() {
        AlertDialog.Builder(this)
            .setMessage("Leave this game? Your seat is kept, so you can come back.")
            .setPositiveButton("Leave") { _, _ -> web.loadUrl("$base$HOME?left") }
            .setNegativeButton("Stay", null)
            .setOnDismissListener { applyFullscreen() }
            .show()
    }

    private fun applyFullscreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN or
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyFullscreen()
    }

    override fun onPause() { super.onPause(); web.onPause() }
    override fun onResume() { super.onResume(); web.onResume() }

    override fun onDestroy() {
        wifiLock?.release()
        pipe.stop()
        web.destroy()
        super.onDestroy()
    }
}
