# How to Get Your YouTube cookies.txt

YouTube requires authentication to confirm you're not a bot.
The easiest fix is to export your browser cookies and drop them in this folder.

## Step 1 — Install the browser extension

Install one of these extensions:
- **Chrome/Edge:** [Get cookies.txt LOCALLY](https://chrome.google.com/webstore/detail/get-cookiestxt-locally/cclelndahbckbenkjhflpdbgdldlbecc)
- **Firefox:** [cookies.txt](https://addons.mozilla.org/en-US/firefox/addon/cookies-txt/)

## Step 2 — Export cookies from YouTube

1. Open your browser and go to **https://www.youtube.com**
2. Make sure you are **logged in** to your Google account
3. Click the extension icon
4. Select **Export** or **Download cookies.txt**
5. Save the file as `cookies.txt`

## Step 3 — Add to VidaSave

**Option A — Upload via the website:**
- Run the app and open http://localhost:5000
- Click the **"Upload cookies.txt"** button on the main page
- Select your cookies.txt file

**Option B — Place manually:**
- Copy `cookies.txt` into the root folder of the project
  (same folder as `app.py`)

## Done!
The status indicator on the site will turn green confirming cookies are loaded.
YouTube downloads will now work without the bot detection error.

## Note
- Cookies expire periodically — if downloads stop working again, re-export
- Keep your cookies.txt private — it contains your login session
- Add `cookies.txt` to your `.gitignore` so it never gets pushed to GitHub
