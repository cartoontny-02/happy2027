/**
 * NEW YEAR 2027 – Google Sheets API Client
 * ------------------------------------------------------------------------
 * Paste your deployed Google Apps Script Web App URL (.../exec) below.
 * Follow README.md for step-by-step setup instructions.
 */
(function (global) {
  'use strict';

  const SHEETS_CONFIG = {
    // Replace with your deployed Google Apps Script Web App URL:
    // Example: 'https://script.google.com/macros/s/AKfycbx.../exec'
    API_URL: '',
    REQUEST_TIMEOUT_MS: 18000,
    VISITOR_STORAGE_KEY: 'ny2027_visitor_id',
    VISITOR_FLAGS_KEY: 'ny2027_visitor_flags',
    VISITOR_NAME_KEY: 'ny2027_visitor_name'
  };

  function isConfigured() {
    const url = (SHEETS_CONFIG.API_URL || '').trim();
    return Boolean(url) && /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/i.test(url);
  }

  function generateId(prefix) {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return `${prefix}-${global.crypto.randomUUID().split('-')[0].toUpperCase()}${Date.now().toString(36).slice(-4).toUpperCase()}`;
    }
    const rand = Math.random().toString(36).slice(2, 10).toUpperCase();
    return `${prefix}-${rand}`;
  }

  function getOrCreateVisitorId() {
    try {
      let id = localStorage.getItem(SHEETS_CONFIG.VISITOR_STORAGE_KEY);
      if (!id) {
        id = generateId('V27');
        localStorage.setItem(SHEETS_CONFIG.VISITOR_STORAGE_KEY, id);
      }
      return id;
    } catch (_) {
      return generateId('V27');
    }
  }

  function getSavedFlags() {
    try {
      const raw = localStorage.getItem(SHEETS_CONFIG.VISITOR_FLAGS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {
      // Ignore storage read errors
    }
    return {
      envelopeOpened: false,
      greetingViewed: false,
      wishFormOpened: false
    };
  }

  function saveFlags(flags) {
    try {
      localStorage.setItem(SHEETS_CONFIG.VISITOR_FLAGS_KEY, JSON.stringify(flags));
    } catch (_) {
      // Ignore storage write errors
    }
  }

  function getSavedName() {
    try {
      return localStorage.getItem(SHEETS_CONFIG.VISITOR_NAME_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function setSavedName(name) {
    try {
      if (name) {
        localStorage.setItem(SHEETS_CONFIG.VISITOR_NAME_KEY, name);
      }
    } catch (_) {
      // Ignore storage write errors
    }
  }

  function detectDeviceType() {
    const ua = navigator.userAgent || '';
    const width = global.innerWidth || screen.width || 0;

    if (/iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
      return 'iPad / Tablet';
    }
    if (/iPhone/i.test(ua)) {
      return 'iPhone';
    }
    if (/Android/i.test(ua)) {
      return /Mobile/i.test(ua) ? 'Android Phone' : 'Android Tablet';
    }
    if (/Macintosh|Mac OS X/i.test(ua)) {
      return 'Mac Desktop';
    }
    if (/Windows/i.test(ua)) {
      return 'Windows Desktop';
    }
    if (/Linux/i.test(ua)) {
      return 'Linux Desktop';
    }
    if (width > 0 && width <= 640) return 'Mobile';
    if (width > 640 && width <= 1024) return 'Tablet';
    return 'Desktop';
  }

  /**
   * Perform a CORS-friendly POST to Google Apps Script using text/plain
   * so browsers skip OPTIONS preflight and still let us read the JSON reply.
   */
  async function postJson(payload) {
    if (!isConfigured()) {
      return {
        success: false,
        notConfigured: true,
        error: 'Google Sheets API URL is not configured yet. Please add your deployed Apps Script Web App URL in js/google-sheets.js.'
      };
    }

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), SHEETS_CONFIG.REQUEST_TIMEOUT_MS)
      : null;

    try {
      const response = await fetch(SHEETS_CONFIG.API_URL.trim(), {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload),
        redirect: 'follow',
        signal: controller ? controller.signal : undefined
      });

      if (!response.ok) {
        throw new Error(`Server responded with status ${response.status}`);
      }

      const text = await response.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (_) {
        throw new Error('Unexpected response format from Google Apps Script. Verify the deployment URL ends in /exec and access is set to "Anyone".');
      }

      if (!data || data.success !== true) {
        return {
          success: false,
          error: (data && data.error) ? data.error : 'Unable to save to Google Sheets right now.'
        };
      }

      return data;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return {
          success: false,
          error: 'The request timed out while connecting to Google Sheets. Please check your internet connection and try again.'
        };
      }
      return {
        success: false,
        error: err && err.message
          ? err.message
          : 'Network error while sending data to Google Sheets.'
      };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  /**
   * Track initial visit or update session flags in the "Visitors" sheet.
   */
  async function syncVisitor(action, flagUpdates) {
    const visitorId = getOrCreateVisitorId();
    const currentFlags = getSavedFlags();
    const nextFlags = Object.assign({}, currentFlags, flagUpdates || {});
    saveFlags(nextFlags);

    if (!isConfigured()) {
      console.info('[NY2027 Sheets] Tracking skipped (API_URL not set):', action, {
        visitorId,
        ...nextFlags
      });
      return { success: false, notConfigured: true };
    }

    return postJson({
      action: action || 'track_visit',
      visitorId,
      visitorName: getSavedName(),
      deviceType: detectDeviceType(),
      envelopeOpened: Boolean(nextFlags.envelopeOpened),
      greetingViewed: Boolean(nextFlags.greetingViewed),
      wishFormOpened: Boolean(nextFlags.wishFormOpened)
    });
  }

  /**
   * Save a visitor's New Year 2027 wish to the "New Year Wishes" sheet.
   */
  async function submitWish({ visitorName, wish, goal, message, requestId }) {
    const cleanName = String(visitorName || '').trim();
    const cleanWish = String(wish || '').trim();
    const cleanGoal = String(goal || '').trim();
    const cleanMessage = String(message || '').trim();

    if (!cleanName || !cleanWish || !cleanGoal) {
      return {
        success: false,
        error: 'Please fill in your name, your wish for 2027, and one thing you want to achieve.'
      };
    }

    const result = await postJson({
      action: 'submit_wish',
      visitorId: getOrCreateVisitorId(),
      requestId: requestId || generateId('REQ'),
      visitorName: cleanName,
      wish: cleanWish,
      goal: cleanGoal,
      message: cleanMessage
    });

    if (result.success) {
      setSavedName(cleanName);
      saveFlags(Object.assign({}, getSavedFlags(), { wishFormOpened: true }));
    }

    return result;
  }

  /**
   * Fetch live stats from doGet(?action=stats)
   */
  async function fetchStats() {
    if (!isConfigured()) {
      return { success: false, notConfigured: true };
    }
    try {
      const separator = SHEETS_CONFIG.API_URL.includes('?') ? '&' : '?';
      const response = await fetch(`${SHEETS_CONFIG.API_URL.trim()}${separator}action=stats`, {
        method: 'GET',
        redirect: 'follow'
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } catch (err) {
      return {
        success: false,
        error: err && err.message ? err.message : 'Could not fetch stats.'
      };
    }
  }

  global.SheetsAPI = {
    config: SHEETS_CONFIG,
    isConfigured,
    getVisitorId: getOrCreateVisitorId,
    generateRequestId: () => generateId('REQ'),
    detectDeviceType,
    trackVisit: () => syncVisitor('track_visit'),
    markEnvelopeOpened: () => syncVisitor('update_visitor', { envelopeOpened: true }),
    markGreetingViewed: () => syncVisitor('update_visitor', { greetingViewed: true }),
    markWishFormOpened: () => syncVisitor('update_visitor', { wishFormOpened: true }),
    submitWish,
    fetchStats
  };
})(window);
