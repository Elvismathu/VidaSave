## How it fits together (Render + apps)

- **Render** hosts the website and the "Get the app" download links. YouTube blocks cloud-server IPs, so web downloads
  from YouTube will often show *Login Required*; Facebook and Instagram usually work.
- **The Windows/macOS/Linux and Android apps** run the downloader on the user's own device and connection,
  which is why YouTube doesn't treat them as bots. The website sends people there when YouTube refuses.
- Set `GITHUB_REPO=owner/repo` on Render if your repo isn't `Elvismathu/VidaSave`; the download buttons use it.

## Download

**[Get the latest Windows / macOS / Linux app from Releases](../../releases/latest)**
(Windows: download `VidaSave-windows.zip`, unzip it, open the `VidaSave` folder and run `VidaSave.exe`.)

# VidaSave
YOutube,INstagram and FAcebook video downloader

---

## Desktop app (Windows / macOS / Linux)

The desktop app runs VidaSave on your own computer in a native window, so YouTube sees your normal home connection and
VidaSave can use the YouTube login from the browser you already use (sign in to YouTube there, then press Download).
Finished files are saved straight to your **Downloads** folder.

**Run from source**
```bash
pip install -r requirements-desktop.txt      # Linux also: pip install "pywebview[qt]" PyQt6 PyQt6-WebEngine
python desktop.py
```

**Windows, easiest:** double-click `build_windows.bat` -> `dist\VidaSave\VidaSave.exe`

**Build an installable app** (run on each OS you want to target)
```bash
python build_desktop.py        # -> dist/VidaSave  (Windows: VidaSave.exe, macOS: VidaSave.app)
```
`build_desktop.py` downloads `deno` (needed by yt-dlp for YouTube) and bundles it with ffmpeg.

**Build all three automatically:** push this repo to GitHub, then run the *Build desktop apps* workflow
(Actions tab), or push a tag like `v1.0.0` to publish a release with the Windows, macOS and Linux downloads.

Notes
- Windows needs the Edge WebView2 runtime (already included in Windows 10/11).
- macOS: the first launch may need right-click → Open because the app isn't code-signed.
- Close Chrome/Edge before downloading if sign-in via the browser fails (they lock their cookie files);
  Firefox is the most reliable browser for this. Otherwise use *Upload cookies.txt* as a last resort.
- Your data (cookies.txt, temporary downloads) lives in `%APPDATA%\VidaSave`, `~/Library/Application Support/VidaSave`
  or `~/.local/share/VidaSave`.
- Update yt-dlp by rebuilding the app (YouTube changes often, so rebuild every few weeks).


---

## Android app

The Android app bundles yt-dlp + ffmpeg (via `youtubedl-android`) and shows the same VidaSave UI. A tiny local server
inside the app (127.0.0.1 only) serves the UI and implements the same endpoints as the Flask backend.

- Needs Android 10+. Saves finished files to **Downloads/VidaSave**.
- yt-dlp refreshes itself at most once a day, so YouTube changes are picked up without a new APK.
- **Sign in to YouTube** (shown when YouTube asks for it) opens Google's sign-in inside the app and hands the session
  to yt-dlp. Google sometimes refuses sign-in in embedded browsers; then use *Upload cookies.txt*.
- Keep the app open while a download runs; Android may pause it in the background.

**Build the APK** (needs GitHub, or Android Studio locally)
1. GitHub: run the *Build Android app* workflow (Actions tab) or push a tag like `v1.0.0`. The APK is the
   `VidaSave-android` artifact, and on tags it is attached to the Release as `VidaSave-android.apk`.
2. Locally: `python build_android_assets.py`, then open the `android/` folder in Android Studio and press Run.

The APK is debug-signed so it can be installed directly ("install unknown apps" must be allowed). Publishing on Google Play
would need a release signing key, and Play does not accept YouTube downloaders.
