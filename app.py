from flask import Flask, render_template, request, jsonify, send_file, Response, stream_with_context
from moduls.utlitis import downloder, VALID_QUALITIES, VALID_MODES
import os, sys, json, time, uuid, threading, shutil, subprocess, webbrowser
from pathlib import Path
from werkzeug.utils import secure_filename

# Desktop build: bundled resources live in sys._MEIPASS, user data in VIDASAVE_DATA_DIR
_BASE = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
_DATA = os.environ.get('VIDASAVE_DATA_DIR')
IS_DESKTOP = os.environ.get('VIDASAVE_DESKTOP') == '1'
IS_ANDROID = os.environ.get('VIDASAVE_ANDROID') == '1'
GITHUB_REPO = os.environ.get('GITHUB_REPO', 'Elvismathu/VidaSave')   # owner/repo that hosts the Releases
RELEASE_BASE = f'https://github.com/{GITHUB_REPO}/releases/latest'

app = Flask(__name__,
            template_folder=os.path.join(_BASE, 'templates'),
            static_folder=os.path.join(_BASE, 'static'))
app.config['UPLOAD_FOLDER'] = os.path.join(_DATA, 'downloads') if _DATA else 'downloads'
app.config['MAX_CONTENT_LENGTH'] = 2 * 1024 * 1024 * 1024  # 2 GB

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# ── In-memory task store ──────────────────────────────────────────────────────
tasks = {}
tasks_lock = threading.Lock()

def _push(task_id, data):
    with tasks_lock:
        if task_id in tasks:
            tasks[task_id]['events'].append(data)
            tasks[task_id].update({k: v for k, v in data.items() if k != 'events'})

def _fmt_bytes(b):
    if not b: return ''
    for unit in ['B','KB','MB','GB']:
        if b < 1024: return f"{b:.1f} {unit}"
        b /= 1024
    return f"{b:.1f} TB"

def _run_download(task_id, url, mode='video', quality='best'):
    timestamp = str(int(time.time()))
    try:
        with downloder(url) as dl:
            platform    = dl.platform
            ext         = 'mp3' if mode == 'audio' else 'mp4'
            output_file = f"{app.config['UPLOAD_FOLDER']}/{platform}_{timestamp}.{ext}"

            _push(task_id, {'status': 'starting', 'mode': mode, 'percent': 0, 'speed': '', 'eta': '', 'size': '', 'downloaded': ''})

            def on_progress(d):
                if d.get('status') == 'downloading':
                    total     = d.get('total_bytes') or d.get('total_bytes_estimate') or 0
                    dl_bytes  = d.get('downloaded_bytes', 0) or 0
                    speed     = d.get('speed', 0) or 0
                    eta_secs  = d.get('eta', 0) or 0

                    # Percent
                    try:
                        pct = float(d.get('_percent_str', '0%').strip().replace('%',''))
                    except:
                        pct = (dl_bytes / total * 100) if total else 0

                    # ETA formatting
                    if eta_secs:
                        m, s = divmod(int(eta_secs), 60)
                        eta_str = f"{m}m {s}s" if m else f"{s}s"
                    else:
                        eta_str = ''

                    _push(task_id, {
                        'status':      'downloading',
                        'percent':     round(pct, 1),
                        'speed':       _fmt_bytes(speed) + '/s' if speed else '',
                        'eta':         eta_str,
                        'size':        _fmt_bytes(total),
                        'downloaded':  _fmt_bytes(dl_bytes),
                    })

                elif d.get('status') == 'finished':
                    _push(task_id, {'status': 'merging', 'mode': mode, 'percent': 99, 'eta': 'Converting…' if mode == 'audio' else 'Merging…', 'speed': '', 'size': '', 'downloaded': ''})

            final_file = dl.save_file(url, output_file=output_file, progress_callback=on_progress, mode=mode, quality=quality)

            _push(task_id, {
                'status':   'done',
                'mode':     mode,
                'percent':  100,
                'filename': os.path.basename(final_file),
                'size':     _fmt_bytes(os.path.getsize(final_file)),
                'eta': '', 'speed': '', 'downloaded': '',
            })

    except Exception as e:
        _push(task_id, {'status': 'error', 'percent': 0, 'error': str(e)})


# ── Routes ────────────────────────────────────────────────────────────────────

@app.context_processor
def _inject_desktop():
    return {
        'desktop': IS_DESKTOP or IS_ANDROID,   # both run downloads locally on the user's device
        'android': IS_ANDROID,
        'app_links': {
            'windows': f'{RELEASE_BASE}/download/VidaSave-windows.zip',
            'android': f'{RELEASE_BASE}/download/VidaSave-android.apk',
            'macos':   f'{RELEASE_BASE}/download/VidaSave-macos.zip',
            'all':     RELEASE_BASE,
        },
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/privacy')
def privacy():
    return render_template('privacy.html')

@app.route('/terms')
def terms():
    return render_template('terms.html')

@app.route('/dmca')
def dmca():
    return render_template('dmca.html')

@app.route('/cookies-status')
def cookies_status():
    from moduls.utlitis import COOKIES_FILE
    return jsonify({'cookies_loaded': os.path.exists(COOKIES_FILE)})

@app.route('/upload-cookies', methods=['POST'])
def upload_cookies():
    try:
        from moduls.utlitis import COOKIES_FILE
        if 'cookies' not in request.files:
            return jsonify({'success': False, 'error': 'No file provided'}), 400
        f = request.files['cookies']
        if not f.filename.endswith('.txt'):
            return jsonify({'success': False, 'error': 'File must be .txt'}), 400
        f.save(COOKIES_FILE)
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/get-info', methods=['POST'])
def get_info():
    try:
        url = (request.get_json() or {}).get('url', '').strip()
        if not url:
            return jsonify({'success': False, 'error': 'URL is required'}), 400
        with downloder(url) as dl:
            platform = dl.platform
            info     = dl.facebook_video() if platform == 'facebook' else \
                       dl.youtube_video()  if platform == 'youtube'  else \
                       dl.instagram_video()
        return jsonify({'success': True, 'platform': platform, 'info': info})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/download', methods=['POST'])
def start_download():
    """Start background download, return task_id for SSE progress."""
    try:
        body    = request.get_json() or {}
        url     = body.get('url', '').strip()
        mode    = str(body.get('mode', 'video')).lower()
        quality = str(body.get('quality', 'best')).lower()
        if not url:
            return jsonify({'success': False, 'error': 'URL is required'}), 400
        if mode not in VALID_MODES:
            return jsonify({'success': False, 'error': 'Invalid format'}), 400
        if quality not in VALID_QUALITIES:
            quality = 'best'

        task_id = str(uuid.uuid4())
        with tasks_lock:
            tasks[task_id] = {
                'status': 'pending', 'percent': 0, 'speed': '',
                'eta': '', 'size': '', 'downloaded': '',
                'filename': '', 'error': '', 'events': [],
            }

        threading.Thread(target=_run_download, args=(task_id, url, mode, quality), daemon=True).start()
        return jsonify({'success': True, 'task_id': task_id})

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/progress/<task_id>')
def progress_stream(task_id):
    """SSE endpoint — streams live progress events to the browser."""
    if task_id not in tasks:
        return jsonify({'error': 'Unknown task'}), 404

    def generate():
        sent = 0
        while True:
            with tasks_lock:
                task       = tasks.get(task_id)
                if not task: break
                new_events = task['events'][sent:]
                sent      += len(new_events)

            for event in new_events:
                yield f"data: {json.dumps(event)}\n\n"
                if event.get('status') in ('done', 'error'):
                    return

            time.sleep(0.2)

    return Response(
        stream_with_context(generate()),
        mimetype='text/event-stream',
        headers={'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no'},
    )

@app.route('/api/download-file/<filename>')
def download_file(filename):
    try:
        safe  = secure_filename(filename)
        path  = os.path.join(app.config['UPLOAD_FOLDER'], safe)
        if not os.path.exists(path):
            return jsonify({'success': False, 'error': 'File not found'}), 404

        # Stream file with explicit headers for reliable browser save
        file_size = os.path.getsize(path)

        def stream():
            with open(path, 'rb') as f:
                while chunk := f.read(1024 * 1024):
                    yield chunk

        return Response(
            stream_with_context(stream()),
            mimetype='audio/mpeg' if safe.lower().endswith('.mp3') else 'video/mp4',
            headers={
                'Content-Disposition': f'attachment; filename="{safe}"',
                'Content-Length':      str(file_size),
                'Cache-Control':       'no-cache',
                'X-Accel-Buffering':   'no',
            }
        )
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

def _system_dark():
    """True/False if the OS theme can be read, else None (the browser's own media query is used)."""
    try:
        if sys.platform.startswith('win'):
            import winreg
            k = winreg.OpenKey(winreg.HKEY_CURRENT_USER, r'Software\Microsoft\Windows\CurrentVersion\Themes\Personalize')
            return winreg.QueryValueEx(k, 'AppsUseLightTheme')[0] == 0
        if sys.platform == 'darwin':
            r = subprocess.run(['defaults', 'read', '-g', 'AppleInterfaceStyle'], capture_output=True, text=True, timeout=2)
            return r.stdout.strip().lower() == 'dark'
        r = subprocess.run(['gsettings', 'get', 'org.gnome.desktop.interface', 'color-scheme'],
                           capture_output=True, text=True, timeout=2)
        if r.returncode == 0 and r.stdout.strip():
            return 'dark' in r.stdout
    except Exception:
        pass
    return None


def _prefs_path():
    return Path(_DATA or '.') / 'prefs.json'


def _read_prefs():
    try:
        return json.loads(_prefs_path().read_text(encoding='utf-8'))
    except Exception:
        return {}


@app.route('/api/prefs', methods=['GET', 'POST'])
def prefs():
    """Desktop only: settings (theme, last format/quality) kept in the app's data folder."""
    if not IS_DESKTOP:
        return jsonify({'success': False}), 404
    if request.method == 'GET':
        return jsonify({'prefs': _read_prefs(), 'systemDark': _system_dark()})
    body = request.get_json() or {}
    key, value = body.get('key'), body.get('value')
    if key == 'theme' and value not in ('light', 'dark', 'system'):
        return jsonify({'success': False, 'error': 'Invalid theme'}), 400
    if key not in ('theme', 'opts'):
        return jsonify({'success': False, 'error': 'Unknown setting'}), 400
    data = _read_prefs(); data[key] = value
    _prefs_path().parent.mkdir(parents=True, exist_ok=True)
    _prefs_path().write_text(json.dumps(data), encoding='utf-8')
    return jsonify({'success': True})


@app.route('/api/save-local', methods=['POST'])
def save_local():
    """Desktop only: copy a finished download into the user's Downloads folder."""
    if not IS_DESKTOP:
        return jsonify({'success': False, 'error': 'Not available'}), 404
    try:
        name = secure_filename((request.get_json() or {}).get('filename', ''))
        src  = Path(app.config['UPLOAD_FOLDER']) / name
        if not name or not src.is_file():
            return jsonify({'success': False, 'error': 'File not found'}), 404
        dest_dir = Path.home() / 'Downloads'
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest, n = dest_dir / name, 1
        while dest.exists():
            dest = dest_dir / f"{src.stem} ({n}){src.suffix}"; n += 1
        shutil.copy2(src, dest)
        return jsonify({'success': True, 'path': str(dest), 'folder': str(dest_dir)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/open-folder', methods=['POST'])
def open_folder():
    """Desktop only: reveal the Downloads folder in the OS file manager."""
    if not IS_DESKTOP:
        return jsonify({'success': False}), 404
    folder = str(Path.home() / 'Downloads')
    try:
        if sys.platform.startswith('win'):   os.startfile(folder)            # noqa
        elif sys.platform == 'darwin':       subprocess.Popen(['open', folder])
        else:                                subprocess.Popen(['xdg-open', folder])
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/open-external', methods=['POST'])
def open_external():
    """Desktop only: open an http(s) link in the user's default browser."""
    if not IS_DESKTOP:
        return jsonify({'success': False}), 404
    url = (request.get_json() or {}).get('url', '')
    if not url.startswith(('http://', 'https://')):
        return jsonify({'success': False, 'error': 'Invalid URL'}), 400
    webbrowser.open(url)
    return jsonify({'success': True})

@app.route('/api/supported-platforms')
def supported_platforms():
    return jsonify({'platforms': [
        {'name': 'YouTube',   'icon': 'youtube',   'color': '#FF0000'},
        {'name': 'Facebook',  'icon': 'facebook',  'color': '#1877F2'},
        {'name': 'Instagram', 'icon': 'instagram', 'color': '#E4405F'},
    ]})

def _cleanup():
    while True:
        time.sleep(3600)
        try:
            now = time.time()
            for fname in os.listdir(app.config['UPLOAD_FOLDER']):
                path = os.path.join(app.config['UPLOAD_FOLDER'], fname)
                if os.path.isfile(path) and now - os.path.getmtime(path) > 3600:
                    os.remove(path)
        except Exception as e:
            print(f"[cleanup] {e}")

threading.Thread(target=_cleanup, daemon=True).start()

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000, threaded=True)
