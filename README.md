# NEW YEAR 2027 – A Letter from Cartoon

An interactive, magical, mobile-first New Year greeting website celebrating **2027**, complete with:
- Interactive 3D envelope with glowing rising letter, sparkle bursts, and soft magical chimes
- Animated New Year greeting letter with custom chibi Chelsea football character illustrations based on your uploaded photos
- Your uploaded piano background music (`assets/audio/new-year-piano.mp3`) with Play/Pause, Volume slider, and Mute controls (never autoplays before user interaction)
- Interactive **Make a Wish for 2027** form with duplicate-submission protection and honest error handling
- Interactive **Fireworks Show** with tap-the-sky fireworks, floating hearts, and corner chibi popup
- Full **Google Sheets + Google Apps Script Web App API** integration for visitor tracking and wish storage

---

## Project Structure

```text
NEW-YEAR-2027/
  index.html
  css/
    style.css
  js/
    main.js
    animations.js
    google-sheets.js
  assets/
    images/
      real-chelsea-photo.png
      real-face-laugh.png
      real-face-peace.png
    audio/
      new-year-piano.mp3
  google-apps-script/
    Code.gs
  README.md
```

---

## Step 1: Create the Google Spreadsheet

1. Go to [Google Sheets](https://sheets.google.com) and create a new blank spreadsheet.
2. Name it something like **`New Year 2027 - Cartoon's Letter`**.
3. You can leave the default tab as-is — the Apps Script will automatically create and format both sheets for you:
   - **`Visitors`**: `Visitor ID | Visitor Name | Visit Date | Visit Time | Device Type | Envelope Opened | Greeting Viewed | Wish Form Opened`
   - **`New Year Wishes`**: `Submission ID | Visitor Name | Wish for 2027 | Personal Goal | Message for Cartoon | Submission Date | Submission Time`

---

## Step 2: Deploy Google Apps Script as a Web App

1. Inside your Google Spreadsheet, click **Extensions → Apps Script**.
2. Delete any starter code in `Code.gs`.
3. Open [`google-apps-script/Code.gs`](google-apps-script/Code.gs), copy all of its contents, and paste it into the Apps Script editor.
4. Click the **Save** icon (or press `Cmd + S` / `Ctrl + S`).
5. *(Recommended)* In the toolbar dropdown, select **`setupSheets`** and click **Run**. Grant permissions when prompted so both formatted sheet tabs are created right away.
6. Click **Deploy → New deployment**.
7. Click the gear icon next to **Select type** and choose **Web app**.
8. Configure:
   - **Description**: `New Year 2027 API v1`
   - **Execute as**: **Me**
   - **Who has access**: **Anyone**
9. Click **Deploy**, authorize if asked, and **copy the Web App URL** (it must end with **`/exec`**).

---

## Step 3: Connect the API URL to the Website

1. Open [`js/google-sheets.js`](js/google-sheets.js).
2. Find `API_URL: ''` near the top of the file.
3. Paste your deployed Web App URL:

```js
API_URL: 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec',
```

4. Save the file.

> **Privacy & Security Note**: Never put API secrets or passwords in front-end JavaScript. Because `Code.gs` runs under your Google account as a Web App and validates/sanitizes all inputs with `LockService` and formula-injection guards, visitors only send public greeting/wish data without needing credentials.

---

## Step 4: Test Locally

You can open the site with a local static server (recommended so audio/assets behave identically to production):

```bash
cd NEW-YEAR-2027
python3 -m http.server 8080
```

Then open **`http://localhost:8080`** in your browser.

### Testing Visitor Tracking
1. Open the website and check the **`Visitors`** tab in Google Sheets — a new row appears with your `Visitor ID`, date, time, and detected device type.
2. Tap the envelope → **`Envelope Opened`** updates to `Yes`.
3. View the greeting letter → **`Greeting Viewed`** updates to `Yes`.
4. Click **Make a New Year Wish ✨** → **`Wish Form Opened`** updates to `Yes`.
5. You can also visit `YOUR_WEB_APP_URL?action=stats` in a browser to see live JSON totals:
   - `totalVisits`
   - `uniqueVisitorSessions`
   - `envelopeClicks`
   - `greetingPageViews`
   - `wishFormOpens`
   - `totalWishes`

### Testing Wish Submissions
1. Fill out **Your Name**, **Your Wish for 2027**, **One Thing You Want to Achieve**, and optional **A Message for Cartoon**.
2. Click **Send My Wish ✨**.
3. Verify:
   - Button shows a loading spinner and disables itself while sending (preventing duplicate submissions).
   - Once saved, fireworks celebrate and the confirmation message displays a reference ID like `NY27-XXXXXXXX`.
   - A new row appears in the **`New Year Wishes`** tab, and **`Visitor Name`** updates in the **`Visitors`** tab.
   - If the API URL is missing or offline, the form honestly shows an error message instead of faking success.

---

## Step 5: Publish the Website Online

This is a pure static site (`HTML`, `CSS`, `JS`, images, and MP3 audio), so you can publish it for free in minutes:

- **Netlify Drop**: Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drag the `NEW-YEAR-2027` folder in.
- **GitHub Pages**: Push the `NEW-YEAR-2027` folder to a GitHub repository, then go to **Settings → Pages → Deploy from branch (`main` / root)**.
- **Vercel / Cloudflare Pages**: Import the repository with no build command and output directory `/`.

After publishing, test on both **iPhone/Android** and **Desktop** to verify touch responsiveness, music controls, envelope animation, fireworks, and Google Sheets writes.

---

## Updating Your Deployed Apps Script Later

If you ever edit `Code.gs`:
1. Click **Deploy → Manage deployments**.
2. Click the pencil icon (Edit) → choose **Version: New version** → click **Deploy**.
3. Your existing `/exec` URL stays the same!
