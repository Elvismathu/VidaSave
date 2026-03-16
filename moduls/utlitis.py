import os
import warnings
import yt_dlp
import imageio_ffmpeg
import random, string
warnings.filterwarnings("ignore")
from .expection import DownloaderError, InvalidURL, DownloadFailed, NetworkError, FileWriteError
from .parsing import get_video_id, headers_fb, YT_cookie_dict, YT_headers, headers_ins

_FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

# Deno is expected to be installed system-wide (deno --version to verify)
_DENO_PATH = 'deno'

_FORMAT = (
    'bestvideo[ext=mp4]+bestaudio[ext=m4a]'
    '/bestvideo+bestaudio'
    '/bestvideo'
    '/best'
)

# Path where the cookies file should be placed
COOKIES_FILE = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'cookies.txt')

def rand_str(n): return ''.join(random.choices(string.ascii_letters + string.digits + '-_', k=n))


class downloder:
    def __init__(self, url):
        self.url = url
        self.Fyle_type = None

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        pass

    @property
    def platform(self):
        if not self.url.startswith("http"):
            raise InvalidURL("URL must start with http or https")
        if 'youtube.com' in self.url or 'youtu.be' in self.url:
            return 'youtube'
        elif 'facebook.com' in self.url or 'fb.watch' in self.url:
            return 'facebook'
        elif 'instagram' in self.url.lower():
            return 'instagram'
        else:
            raise InvalidURL("Unsupported platform URL")

    def _quick_info(self):
        return {
            'url': self.url,
            'download_url': self.url,
            'output_file': f"{self.platform}_video.mp4",
            'title': 'Video',
            'Fyle_type': 'Video',
            'platform': self.platform,
            'success': True,
        }

    def facebook_video(self):  return self._quick_info()
    def youtube_video(self, quality=1080): return self._quick_info()
    def instagram_video(self): return self._quick_info()

    def save_file(self, url, output_file='output_file.mp4', progress_callback=None):
        """Download at max quality. Uses cookies.txt if present for authentication."""
        try:
            dir_path = os.path.dirname(output_file)
            if dir_path:
                os.makedirs(dir_path, exist_ok=True)

            base = output_file[:-4] if output_file.endswith('.mp4') else output_file
            cookies_exist = os.path.exists(COOKIES_FILE)

            if cookies_exist:
                print(f"[yt-dlp] Using cookies from {COOKIES_FILE}")

            opts = {
                'format': _FORMAT,
                'merge_output_format': 'mp4',
                'ffmpeg_location': _FFMPEG,
                'prefer_ffmpeg': True,
                'outtmpl': base + '.%(ext)s',
                'quiet': False,
                'noplaylist': True,
                'retries': 5,
                'fragment_retries': 5,
                'concurrent_fragment_downloads': 16,
                'buffersize': 1024 * 16,
                'http_chunk_size': 10485760,
                'postprocessors': [{'key': 'FFmpegVideoConvertor', 'preferedformat': 'mp4'}],
                'progress_hooks': [progress_callback] if progress_callback else [],
            }

            # Strategy 1: use uploaded cookies.txt if present
            # Strategy 2: auto-read from installed browser (no setup needed)
            # Strategy 3: fallback player clients

            downloaded = False
            last_error = None

            # --- Try cookies.txt first ---
            if cookies_exist:
                try:
                    print("[yt-dlp] Trying cookies.txt...")
                    opts['cookiefile'] = COOKIES_FILE
                    with yt_dlp.YoutubeDL(opts) as ydl:
                        ydl.download([self.url])
                    downloaded = True
                except Exception as e:
                    last_error = e
                    print(f"[yt-dlp] cookies.txt failed: {e}")
                finally:
                    opts.pop('cookiefile', None)

            # --- Auto-read from installed browser ---
            if not downloaded:
                browsers = ['chrome', 'firefox', 'edge', 'safari', 'brave', 'opera']
                for browser in browsers:
                    try:
                        print(f"[yt-dlp] Trying browser cookies: {browser}...")
                        opts['cookiesfrombrowser'] = (browser,)
                        with yt_dlp.YoutubeDL(opts) as ydl:
                            ydl.download([self.url])
                        downloaded = True
                        print(f"[yt-dlp] Success using {browser} cookies")
                        break
                    except Exception as e:
                        last_error = e
                        print(f"[yt-dlp] {browser} failed, trying next...")
                        continue
                    finally:
                        opts.pop('cookiesfrombrowser', None)

            # --- Fallback: player clients ---
            if not downloaded:
                clients = ['ios', 'mweb', 'tv_embedded', 'android_vr', 'android', 'web']
                for client in clients:
                    try:
                        print(f"[yt-dlp] Trying player client: {client}...")
                        opts['extractor_args'] = {'youtube': {'player_client': [client]}}
                        with yt_dlp.YoutubeDL(opts) as ydl:
                            ydl.download([self.url])
                        downloaded = True
                        print(f"[yt-dlp] Success with client: {client}")
                        break
                    except Exception as e:
                        last_error = e
                        print(f"[yt-dlp] Client {client} failed, trying next...")
                        continue

            if not downloaded:
                err = str(last_error).lower()
                if 'sign in' in err or 'bot' in err or 'login' in err or 'cookies' in err:
                    raise Exception(
                        "LOGIN_REQUIRED: This video requires you to be signed into YouTube. "
                        "Please log into YouTube in your browser and try again."
                    )
                elif 'age' in err or 'age-restricted' in err:
                    raise Exception(
                        "AGE_RESTRICTED: This video is age-restricted and requires a signed-in YouTube account. "
                        "Please log into YouTube in your browser and try again."
                    )
                elif 'private' in err:
                    raise Exception(
                        "PRIVATE_VIDEO: This video is private and cannot be downloaded."
                    )
                elif 'unavailable' in err or 'not available' in err:
                    raise Exception(
                        "VIDEO_UNAVAILABLE: This video is unavailable or has been removed."
                    )
                elif 'region' in err or 'country' in err or 'geo' in err:
                    raise Exception(
                        "REGION_BLOCKED: This video is not available in your region."
                    )
                else:
                    raise Exception(str(last_error))

            # Locate the saved file
            final = base + '.mp4'
            if not os.path.exists(final):
                parent = os.path.dirname(base) or '.'
                stem = os.path.basename(base)
                for fname in os.listdir(parent):
                    if fname.startswith(stem):
                        final = os.path.join(parent, fname)
                        break

            print(f"\n✅ Download complete: {final}")
            return final

        except Exception as e:
            raise NetworkError(f"Network error: {e}")

    def download(self, output_file=None):
        if not self.url.startswith("http"):
            raise InvalidURL("URL must start with http or https")
        info = self._quick_info()
        dest = output_file or info['output_file']
        return self.save_file(self.url, output_file=dest)
