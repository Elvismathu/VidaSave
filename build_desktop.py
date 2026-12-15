"""Build the VidaSave desktop app for the current OS:  python build_desktop.py
Output: dist/VidaSave (folder / .app).  Needs: pip install -r requirements-desktop.txt
"""
import io, os, platform, shutil, subprocess, sys, urllib.request, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SYS = platform.system()
SEP = ';' if SYS == 'Windows' else ':'

DENO = {
    ('Windows', 'AMD64'):  'deno-x86_64-pc-windows-msvc.zip',
    ('Darwin',  'arm64'):  'deno-aarch64-apple-darwin.zip',
    ('Darwin',  'x86_64'): 'deno-x86_64-apple-darwin.zip',
    ('Linux',   'x86_64'): 'deno-x86_64-unknown-linux-gnu.zip',
    ('Linux',   'aarch64'): 'deno-aarch64-unknown-linux-gnu.zip',
}


def fetch_deno():
    """yt-dlp needs a JS runtime to solve YouTube challenges; bundle deno."""
    bin_dir = ROOT / 'bin'
    exe = bin_dir / ('deno.exe' if SYS == 'Windows' else 'deno')
    if exe.exists():
        return
    name = DENO.get((SYS, platform.machine()))
    if not name:
        print(f'! No deno build known for {SYS}/{platform.machine()}; skipping (install deno manually).')
        return
    url = f'https://github.com/denoland/deno/releases/latest/download/{name}'
    print('Downloading', url)
    data = urllib.request.urlopen(url).read()
    bin_dir.mkdir(exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        z.extractall(bin_dir)
    exe.chmod(0o755)


def make_icons():
    from PIL import Image
    src = ROOT / 'assets' / 'icon.png'
    if not src.exists():
        raise SystemExit('assets/icon.png missing')
    img = Image.open(src).convert('RGBA')
    img.save(ROOT / 'assets' / 'icon.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    img.save(ROOT / 'assets' / 'icon.icns')


def main():
    fetch_deno()
    make_icons()
    icon = {'Windows': 'icon.ico', 'Darwin': 'icon.icns'}.get(SYS, 'icon.png')
    cmd = [
        sys.executable, '-m', 'PyInstaller', 'desktop.py',
        '--name', 'VidaSave', '--noconfirm', '--clean', '--windowed',
        '--icon', str(ROOT / 'assets' / icon),
        '--add-data', f'templates{SEP}templates',
        '--add-data', f'static{SEP}static',
        '--collect-all', 'yt_dlp',
        '--collect-all', 'imageio_ffmpeg',
        '--collect-all', 'fake_useragent',
        '--hidden-import', 'moduls.utlitis', '--hidden-import', 'moduls.parsing', '--hidden-import', 'moduls.expection',
    ]
    try:
        import yt_dlp_ejs  # noqa: F401
        cmd += ['--collect-all', 'yt_dlp_ejs']
    except ImportError:
        pass
    if (ROOT / 'bin').is_dir():
        cmd += ['--add-data', f'bin{SEP}bin']
    print(' '.join(cmd))
    subprocess.check_call(cmd, cwd=ROOT)
    print('\nDone ->', ROOT / 'dist')


if __name__ == '__main__':
    main()
