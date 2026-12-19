"""VidaSave desktop launcher: runs the Flask app locally and shows it in a native window."""
import os, sys, socket, threading, argparse
from pathlib import Path

APP_NAME = 'VidaSave'


def _data_dir() -> Path:
    if sys.platform.startswith('win'):
        base = Path(os.environ.get('APPDATA', Path.home() / 'AppData' / 'Roaming'))
    elif sys.platform == 'darwin':
        base = Path.home() / 'Library' / 'Application Support'
    else:
        base = Path(os.environ.get('XDG_DATA_HOME', Path.home() / '.local' / 'share'))
    d = base / APP_NAME
    d.mkdir(parents=True, exist_ok=True)
    return d


# Must be set BEFORE importing app (it reads these at import time)
os.environ['VIDASAVE_DESKTOP'] = '1'
os.environ.setdefault('VIDASAVE_DATA_DIR', str(_data_dir()))

# Bundled helper binaries (deno, needed by yt-dlp for YouTube) live in <bundle>/bin
_bundle = Path(getattr(sys, '_MEIPASS', Path(__file__).resolve().parent))
_bin = _bundle / 'bin'
if _bin.is_dir():
    os.environ['PATH'] = str(_bin) + os.pathsep + os.environ.get('PATH', '')

from werkzeug.serving import make_server  # noqa: E402
import app as vidasave                      # noqa: E402


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--headless', action='store_true', help='run the server only (no window), for testing')
    ap.add_argument('--port', type=int, default=0)
    args = ap.parse_args()

    port = args.port or _free_port()
    server = make_server('127.0.0.1', port, vidasave.app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}/'

    if args.headless:
        print(f'VidaSave running at {url}', flush=True)
        try:
            threading.Event().wait()
        except KeyboardInterrupt:
            pass
        return

    import webview
    webview.create_window(APP_NAME, url, width=1180, height=820, min_size=(420, 600), background_color='#f3faf5')
    webview.start(private_mode=False, storage_path=str(_data_dir() / 'webview'))
    server.shutdown()


if __name__ == '__main__':
    main()
