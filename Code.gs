/**
 * =========================================================================
 * NEW YEAR 2027 – A LETTER FROM CARTOON
 * Google Apps Script Web App API (Code.gs)
 * =========================================================================
 *
 * Connected Sheets (auto-created with headers if missing):
 *   1. "Visitors"
 *      Visitor ID | Visitor Name | Visit Date | Visit Time |
 *      Device Type | Envelope Opened | Greeting Viewed | Wish Form Opened
 *
 *   2. "New Year Wishes"
 *      Submission ID | Visitor Name | Wish for 2027 | Personal Goal |
 *      Message for Cartoon | Submission Date | Submission Time
 *
 * Deployment:
 *   1. Create a Google Spreadsheet.
 *   2. Open Extensions -> Apps Script.
 *   3. Paste this file into Code.gs and save.
 *   4. (Optional) Click Run -> setupSheets to initialize formatted tabs right away.
 *   5. Deploy -> New deployment -> Select type: Web app
 *      - Execute as: Me
 *      - Who has access: Anyone
 *   6. Copy the generated Web App URL (.../exec) into js/google-sheets.js
 */

const CONFIG = {
  TIMEZONE: 'Asia/Bangkok',
  VISITORS_SHEET: 'Visitors',
  WISHES_SHEET: 'New Year Wishes',
  VISITORS_HEADERS: [
    'Visitor ID',
    'Visitor Name',
    'Visit Date',
    'Visit Time',
    'Device Type',
    'Envelope Opened',
    'Greeting Viewed',
    'Wish Form Opened'
  ],
  WISHES_HEADERS: [
    'Submission ID',
    'Visitor Name',
    'Wish for 2027',
    'Personal Goal',
    'Message for Cartoon',
    'Submission Date',
    'Submission Time'
  ],
  MAX_FIELD_LENGTH: 1500,
  DEDUPE_WINDOW_SECONDS: 60
};

/**
 * Helper to create a JSON response.
 * Note: Google Apps Script serves JSON cleanly when the client posts with
 * Content-Type: text/plain;charset=utf-8 (avoiding CORS preflight OPTIONS).
 */
function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Format current date/time strings in configured timezone.
 */
function getFormattedTimestamp() {
  const now = new Date();
  return {
    date: Utilities.formatDate(now, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
    time: Utilities.formatDate(now, CONFIG.TIMEZONE, 'HH:mm:ss')
  };
}

/**
 * Prevent spreadsheet formula injection and trim excessive length.
 */
function sanitizeText(value, maxLen) {
  if (value === null || value === undefined) return '';
  const limit = maxLen || CONFIG.MAX_FIELD_LENGTH;
  let str = String(value).replace(/\r\n/g, '\n').trim();
  if (str.length > limit) {
    str = str.slice(0, limit);
  }
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return str;
}

/**
 * Ensure required sheets exist with styled header rows.
 * Can also be run manually from the Apps Script editor.
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet(ss, CONFIG.VISITORS_SHEET, CONFIG.VISITORS_HEADERS, '#11224D');
  ensureSheet(ss, CONFIG.WISHES_SHEET, CONFIG.WISHES_HEADERS, '#1B4AD6');
  return { success: true, message: 'Sheets are ready.' };
}

function ensureSheet(ss, name, headers, headerColor) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }

  if (sheet.getLastRow() === 0) {
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange.setBackground(headerColor);
    headerRange.setFontColor('#FFF1C9');
    headerRange.setFontWeight('bold');
    headerRange.setHorizontalAlignment('center');
    headerRange.setVerticalAlignment('middle');
    sheet.setRowHeight(1, 34);
    sheet.setFrozenRows(1);

    // Helpful default column widths
    for (let i = 1; i <= headers.length; i++) {
      sheet.setColumnWidth(i, i === 3 && name === CONFIG.WISHES_SHEET ? 300 : 170);
    }
  }
  return sheet;
}

/**
 * Find the row number (1-indexed) of a visitor by Visitor ID.
 * Searches from the bottom up so the latest session row is matched quickly.
 */
function findVisitorRow(sheet, visitorId) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]).trim() === visitorId) {
      return i + 2;
    }
  }
  return -1;
}

/**
 * Compute live visitor and wish statistics directly from the sheets.
 */
function getStats() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const visitorsSheet = ensureSheet(ss, CONFIG.VISITORS_SHEET, CONFIG.VISITORS_HEADERS, '#11224D');
  const wishesSheet = ensureSheet(ss, CONFIG.WISHES_SHEET, CONFIG.WISHES_HEADERS, '#1B4AD6');

  const vLast = visitorsSheet.getLastRow();
  let totalVisits = 0;
  let uniqueSessions = 0;
  let envelopeClicks = 0;
  let greetingViews = 0;
  let wishFormOpens = 0;

  if (vLast > 1) {
    const rows = visitorsSheet.getRange(2, 1, vLast - 1, 8).getValues();
    const uniqueSet = {};
    totalVisits = rows.length;

    rows.forEach(function (row) {
      const id = String(row[0] || '').trim();
      if (id) uniqueSet[id] = true;
      if (String(row[5]).toLowerCase() === 'yes') envelopeClicks++;
      if (String(row[6]).toLowerCase() === 'yes') greetingViews++;
      if (String(row[7]).toLowerCase() === 'yes') wishFormOpens++;
    });

    uniqueSessions = Object.keys(uniqueSet).length;
  }

  const wLast = wishesSheet.getLastRow();
  const totalWishes = wLast > 1 ? wLast - 1 : 0;

  return {
    success: true,
    stats: {
      totalVisits: totalVisits,
      uniqueVisitorSessions: uniqueSessions,
      envelopeClicks: envelopeClicks,
      greetingPageViews: greetingViews,
      wishFormOpens: wishFormOpens,
      totalWishes: totalWishes
    },
    updatedAt: new Date().toISOString()
  };
}

/**
 * Handle GET requests:
 *   ?action=ping   -> Health check
 *   ?action=stats  -> Returns aggregate visitor & wish metrics
 */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'ping';

    if (action === 'stats') {
      return jsonResponse(getStats());
    }

    return jsonResponse({
      success: true,
      service: 'New Year 2027 - A Letter from Cartoon API',
      status: 'online',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return jsonResponse({
      success: false,
      error: err && err.message ? err.message : 'Unexpected server error'
    });
  }
}

/**
 * Handle POST requests:
 *   action: "track_visit"    -> Logs a visit or updates existing Visitor ID row
 *   action: "update_visitor" -> Updates Envelope Opened / Greeting Viewed / Wish Form Opened / Name
 *   action: "submit_wish"    -> Saves a wish row in "New Year Wishes" and links Visitor Name
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  let acquired = false;

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ success: false, error: 'Missing request body.' });
    }

    let data;
    try {
      data = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse({ success: false, error: 'Invalid JSON payload.' });
    }

    const action = sanitizeText(data.action, 40);
    if (!action) {
      return jsonResponse({ success: false, error: 'Missing action field.' });
    }

    acquired = lock.tryLock(10000);
    if (!acquired) {
      return jsonResponse({
        success: false,
        error: 'The sheet is busy right now. Please try again in a moment.'
      });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'track_visit' || action === 'update_visitor') {
      return handleVisitorEvent(ss, data, action);
    }

    if (action === 'submit_wish') {
      return handleWishSubmission(ss, data);
    }

    return jsonResponse({ success: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({
      success: false,
      error: err && err.message ? err.message : 'Failed to save data.'
    });
  } finally {
    if (acquired) {
      try {
        lock.releaseLock();
      } catch (releaseErr) {
        // Ignore lock release errors
      }
    }
  }
}

function handleVisitorEvent(ss, data, action) {
  const sheet = ensureSheet(ss, CONFIG.VISITORS_SHEET, CONFIG.VISITORS_HEADERS, '#11224D');
  const visitorId = sanitizeText(data.visitorId, 80);

  if (!visitorId) {
    return jsonResponse({ success: false, error: 'Missing visitorId.' });
  }

  const ts = getFormattedTimestamp();
  const visitorName = sanitizeText(data.visitorName, 120);
  const deviceType = sanitizeText(data.deviceType, 60) || 'Unknown';
  const envelopeOpened = data.envelopeOpened ? 'Yes' : 'No';
  const greetingViewed = data.greetingViewed ? 'Yes' : 'No';
  const wishFormOpened = data.wishFormOpened ? 'Yes' : 'No';

  const existingRow = findVisitorRow(sheet, visitorId);

  if (existingRow === -1) {
    sheet.appendRow([
      visitorId,
      visitorName,
      ts.date,
      ts.time,
      deviceType,
      envelopeOpened,
      greetingViewed,
      wishFormOpened
    ]);
    return jsonResponse({
      success: true,
      action: action,
      created: true,
      visitorId: visitorId,
      date: ts.date,
      time: ts.time
    });
  }

  // Update existing visitor session row (sticky "Yes" values so flags never regress)
  const current = sheet.getRange(existingRow, 1, 1, 8).getValues()[0];
  const updatedName = visitorName || String(current[1] || '');
  const updatedDevice = deviceType !== 'Unknown' ? deviceType : String(current[4] || 'Unknown');
  const updatedEnvelope = (String(current[5]).toLowerCase() === 'yes' || data.envelopeOpened) ? 'Yes' : 'No';
  const updatedGreeting = (String(current[6]).toLowerCase() === 'yes' || data.greetingViewed) ? 'Yes' : 'No';
  const updatedWishForm = (String(current[7]).toLowerCase() === 'yes' || data.wishFormOpened) ? 'Yes' : 'No';

  sheet.getRange(existingRow, 2).setValue(updatedName);
  sheet.getRange(existingRow, 5, 1, 4).setValues([[
    updatedDevice,
    updatedEnvelope,
    updatedGreeting,
    updatedWishForm
  ]]);

  return jsonResponse({
    success: true,
    action: action,
    created: false,
    visitorId: visitorId
  });
}

function handleWishSubmission(ss, data) {
  const visitorName = sanitizeText(data.visitorName, 120);
  const wish = sanitizeText(data.wish, CONFIG.MAX_FIELD_LENGTH);
  const goal = sanitizeText(data.goal, CONFIG.MAX_FIELD_LENGTH);
  const message = sanitizeText(data.message, CONFIG.MAX_FIELD_LENGTH);
  const visitorId = sanitizeText(data.visitorId, 80);
  const requestId = sanitizeText(data.requestId, 80);

  if (!visitorName || !wish || !goal) {
    return jsonResponse({
      success: false,
      error: 'Please fill in your name, your wish for 2027, and one thing you want to achieve.'
    });
  }

  // Deduplicate accidental double-submissions within a short window
  if (requestId) {
    const cache = CacheService.getScriptCache();
    const cacheKey = 'wish_req_' + requestId;
    const cachedId = cache.get(cacheKey);
    if (cachedId) {
      return jsonResponse({
        success: true,
        duplicate: true,
        submissionId: cachedId,
        message: 'Your wish was already saved.'
      });
    }

    const saved = saveWishRow(ss, visitorName, wish, goal, message, visitorId);
    cache.put(cacheKey, saved.submissionId, CONFIG.DEDUPE_WINDOW_SECONDS);
    return jsonResponse(saved);
  }

  return jsonResponse(saveWishRow(ss, visitorName, wish, goal, message, visitorId));
}

function saveWishRow(ss, visitorName, wish, goal, message, visitorId) {
  const wishesSheet = ensureSheet(ss, CONFIG.WISHES_SHEET, CONFIG.WISHES_HEADERS, '#1B4AD6');
  const ts = getFormattedTimestamp();
  const shortCode = Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase();
  const submissionId = 'NY27-' + shortCode;

  wishesSheet.appendRow([
    submissionId,
    visitorName,
    wish,
    goal,
    message,
    ts.date,
    ts.time
  ]);

  // Also link the visitor's name in the Visitors sheet if we have their session ID
  if (visitorId) {
    const visitorsSheet = ensureSheet(ss, CONFIG.VISITORS_SHEET, CONFIG.VISITORS_HEADERS, '#11224D');
    const rowNum = findVisitorRow(visitorsSheet, visitorId);
    if (rowNum !== -1) {
      visitorsSheet.getRange(rowNum, 2).setValue(visitorName);
      visitorsSheet.getRange(rowNum, 8).setValue('Yes');
    }
  }

  return {
    success: true,
    submissionId: submissionId,
    date: ts.date,
    time: ts.time,
    message: 'Wish saved successfully.'
  };
}
