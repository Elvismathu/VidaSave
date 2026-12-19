<p align="center">
  <img src="assets/icon.png" alt="VidaSave" width="96">
</p>

<h1 align="center">VidaSave</h1>

<p align="center">
  Download videos from YouTube, Facebook and Instagram, as video (up to 4K) or MP3.<br>
  Web, Windows, macOS, Linux and Android.
</p>

<p align="center">
  <a href="../../releases/latest"><b>Download the app</b></a>
  &nbsp;·&nbsp;
  <a href="#run-the-website">Run the website</a>
  &nbsp;·&nbsp;
  <a href="#android-app">Android</a>
</p>

<p align="center">
  <img src="docs/screenshots/hero-light.png" alt="VidaSave home page" width="860">
</p>

<p align="center">
  <img src="docs/screenshots/demo.gif" alt="VidaSave animation" width="620">
</p>

## Features

- **Video or audio:** pick **Video** with a quality of Best, 4K, 1440p, 1080p, 720p, 480p or 360p, or **Audio · MP3**.
- **Live progress:** speed, size and time remaining, with a merging/converting step at the end.
- **Light and dark themes:** a toggle in the header cycles Light, Dark and System. System follows your device's theme (Windows, macOS, Linux and Android), switches live when the device does, and your choice is remembered, including in the apps. The layout scales from a small phone to a wide desktop.
- **Sign-in help built in:** when YouTube asks for a login, VidaSave shows what to do and has a step-by-step guide for uploading `cookies.txt` as a last resort.
- **Apps that avoid the YouTube bot check:** they download from your own device and connection.

## Screenshots

| Dark mode | Cookies guide |
| :---: | :---: |
| <img src="docs/screenshots/hero-dark.png" alt="Dark mode" width="420"> | <img src="docs/screenshots/cookies-guide.png" alt="Cookies guide" width="420"> |

| Phone (light and dark) | Sign-in help |
| :---: | :---: |
| <img src="docs/screenshots/mobile.png" alt="Mobile layout" width="420"> | <img src="docs/screenshots/login-help.png" alt="Login help" width="420"> |

<details>
<summary>Full page</summary>
<br>
<img src="docs/screenshots/full-page.png" alt="Full page" width="760">
</details>

## Download

**[Get the latest Windows / macOS / Linux / Android build from Releases](../../releases/latest)**

- **Windows:** download `VidaSave-windows.zip`, unzip it, open the `VidaSave` folder and run `VidaSave.exe`.
- **Android:** download `VidaSave-android.apk` and install it (allow "install unknown apps" if asked).
- **macOS:** download `VidaSave-macos.zip`, unzip it, right-click the app and choose Open.

## How it fits together (Render + apps)

- **Render** hosts the website and the "Get the app" download links. YouTube blocks cloud-server IPs, so web downloads
  from YouTube will often show *Login Required*; Facebook and Instagram usually work.
- **The desktop and Android apps** run the downloader on the user's own device and connection,
  which is why YouTube doesn't treat them as bots. The website sends people there when YouTube refuses.
- Set `GITHUB_REPO=owner/repo` on Render if your repo isn't `Elvismathu/VidaSave`; the download buttons use it.

## Run the website

```bash
pip install -r requirements.txt
python app.py              # http://localhost:5000
```

On Render, the included `Procfile` starts it with gunicorn (`build.sh` installs the requirements).

> **Note:** only download content you own or have permission to download. See the Terms and DMCA pages in the app.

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

**Build all three automatically:** push this repo to GitHub, then run the *Build & Release* workflow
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

1. GitHub: run the *Build & Release* workflow (Actions tab) or push a tag like `v1.0.0`. The APK is the
   `VidaSave-android` artifact, and on tags it is attached to the Release as `VidaSave-android.apk`.
2. Locally: `python build_android_assets.py`, then open the `android/` folder in Android Studio and press Run.

The APK is debug-signed so it can be installed directly ("install unknown apps" must be allowed). Publishing on Google Play
would need a release signing key, and Play does not accept YouTube downloaders.
