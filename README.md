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
