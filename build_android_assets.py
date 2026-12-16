"""Render the VidaSave web UI into the Android app's assets:  python build_android_assets.py
The Android app serves these files from a local 127.0.0.1 server, so the UI is identical to the website."""
import os, shutil, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'android' / 'app' / 'src' / 'main' / 'assets' / 'www'

# Same switches the desktop app uses: "runs locally on the user's device" + Android-specific sign-in flow
os.environ['VIDASAVE_DESKTOP'] = '1'
os.environ['VIDASAVE_ANDROID'] = '1'
tmp = tempfile.mkdtemp(prefix='vidasave-')
os.environ['VIDASAVE_DATA_DIR'] = tmp
sys.path.insert(0, str(ROOT))

import app as vidasave  # noqa: E402

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)

client = vidasave.app.test_client()
for route, name in [('/', 'index.html'), ('/privacy', 'privacy.html'), ('/terms', 'terms.html'), ('/dmca', 'dmca.html')]:
    r = client.get(route)
    assert r.status_code == 200, f'{route} -> {r.status_code}'
    (OUT / name).write_bytes(r.data)
    print('rendered', name, len(r.data), 'bytes')

shutil.copytree(ROOT / 'static', OUT / 'static')
shutil.rmtree(tmp, ignore_errors=True)
print('assets ->', OUT)
