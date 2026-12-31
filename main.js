/**
 * NEW YEAR 2027 – A LETTER FROM CARTOON
 * Main interactive controller:
 *   - Stage transitions (Envelope -> Greeting -> Wish & Fireworks)
 *   - Clear Play/Pause Music toggle (uploaded New Year piano + Web Audio chimes)
 *   - Real childhood photo sticker reactions & idle joyful jumps
 *   - Real child face pop-ups bursting right out of fireworks!
 *   - Wish form validation, duplicate prevention, and honest Google Sheets status
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
   * 1. DOM REFERENCES
   * ------------------------------------------------------------------ */
  const canvas = document.getElementById('sky-canvas');
  const skyFacesLayer = document.getElementById('sky-faces-layer');
  const sky = new window.SkyEngine(canvas);

  const REAL_FACES = [
    'assets/images/real-face-laugh.png',
    'assets/images/real-face-peace.png'
  ];
  let faceToggleIdx = 0;

  // Pop up the real child's adorable face right where each major firework explodes!
  sky.onExplode = (x, y) => {
    if (currentScreen === 'envelope' && !envelopeOpenedOnce) return;
    // Keep layer lightweight (max ~9 simultaneous faces)
    if (skyFacesLayer && skyFacesLayer.children.length < 9) {
      const src = REAL_FACES[faceToggleIdx % REAL_FACES.length];
      faceToggleIdx++;
      window.spawnSkyFacePopup(skyFacesLayer, src, x, y);
    }
  };

  sky.start();

  const screens = {
    envelope: document.getElementById('screen-envelope'),
    greeting: document.getElementById('screen-greeting'),
    wish: document.getElementById('screen-wish')
  };

  // Envelope
  const envelopeTrigger = document.getElementById('envelope-trigger');
  const envelopeObj = document.getElementById('envelope-object');
  const envelopeSparkles = document.getElementById('envelope-sparkles');
  const envelopeHint = document.getElementById('envelope-hint');
  const brandHome = document.getElementById('brand-home');

  // Greeting & Real Photo Sticker
  const toWishBtn = document.getElementById('to-wish-btn');
  const greetingFireworksBtn = document.getElementById('greeting-fireworks-btn');
  const chibiTapBtn = document.getElementById('chibi-tap-btn');
  const chibiHearts = document.getElementById('chibi-hearts');
  const bubbleEn = document.getElementById('bubble-en');
  const bubbleTh = document.getElementById('bubble-th');

  // Wish Form & Success
  const wishForm = document.getElementById('wish-form');
  const wishSubmitBtn = document.getElementById('wish-submit-btn');
  const wishError = document.getElementById('wish-error');
  const wishErrorTitle = document.getElementById('wish-error-title');
  const wishErrorText = document.getElementById('wish-error-text');
  const wishSuccess = document.getElementById('wish-success');
  const receiptIdEl = document.getElementById('receipt-id');
  const successFireworksBtn = document.getElementById('success-fireworks-btn');
  const writeAnotherBtn = document.getElementById('write-another-btn');

  // Fireworks & Corner Face
  const launchFireworksBtn = document.getElementById('launch-fireworks-btn');
  const fireworksMessage = document.getElementById('fireworks-message');
  const cornerChibi = document.getElementById('corner-chibi');
  const cornerHearts = document.getElementById('corner-hearts');
  const replayEnvelopeBtn = document.getElementById('replay-envelope-btn');

  // Audio Controls
  const bgMusic = document.getElementById('bg-music');
  const musicDock = document.getElementById('music-dock');
  const musicToggleBtn = document.getElementById('music-toggle-btn');
  const musicBtnEn = document.getElementById('music-btn-en');
  const musicBtnTh = document.getElementById('music-btn-th');
  const muteToggleBtn = document.getElementById('mute-toggle-btn');
  const volumeSlider = document.getElementById('volume-slider');

  const toastEl = document.getElementById('toast');

  /* ------------------------------------------------------------------
   * 2. STATE
   * ------------------------------------------------------------------ */
  let currentScreen = 'envelope';
  let envelopeOpenedOnce = false;
  let isTransitioning = false;
  let isSubmittingWish = false;
  let activeRequestId = null;
  let skyTapEnabled = false;
  let cornerChibiTimer = null;
  let chibiIdleInterval = null;
  let toastTimer = null;

  /* ------------------------------------------------------------------
   * 3. TOAST HELPER
   * ------------------------------------------------------------------ */
  function showToast(message, duration = 3200) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      setTimeout(() => {
        if (!toastEl.classList.contains('is-visible')) toastEl.hidden = true;
      }, 320);
    }, duration);
  }

  /* ------------------------------------------------------------------
   * 4. AUDIO & MAGICAL SOUND EFFECTS (Never autoplays before gesture)
   * ------------------------------------------------------------------ */
  let audioCtx = null;
  let targetVolume = parseFloat(volumeSlider.value) || 0.55;
  let isMuted = false;
  let fadeRaf = null;
  let userPausedManually = false;

  bgMusic.volume = targetVolume;

  function ensureAudioContext() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playMagicalChime(type = 'open') {
    if (isMuted) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const volScale = Math.max(0.08, targetVolume * 0.24);
    const notes = type === 'open'
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : type === 'wish'
        ? [587.33, 739.99, 880.0, 1174.66, 1479.98]
        : type === 'pop'
          ? [659.25, 880.0, 1046.5]
          : [440, 554.37, 659.25, 880];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);

      const start = now + idx * 0.08;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volScale / (1 + idx * 0.16), start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.2);
    });
  }

  function updateMusicUI() {
    const playing = !bgMusic.paused;
    musicDock.classList.toggle('is-playing', playing);
    musicDock.classList.toggle('is-muted', isMuted || targetVolume === 0);
    musicToggleBtn.setAttribute('aria-label', playing ? 'Pause music (ปิดเพลง)' : 'Play music (เปิดเพลง)');
    muteToggleBtn.setAttribute('aria-label', isMuted ? 'Unmute sound (เปิดเสียง)' : 'Mute sound (ปิดเสียง)');

    if (playing) {
      musicBtnEn.textContent = isMuted ? 'Muted' : 'Pause';
      musicBtnTh.textContent = isMuted ? 'ปิดเสียงอยู่' : 'ปิดเพลง';
    } else {
      musicBtnEn.textContent = 'Play Music';
      musicBtnTh.textContent = 'เปิดเพลง';
    }
  }

  function fadeVolumeTo(dest, durationMs = 700, onDone) {
    cancelAnimationFrame(fadeRaf);
    const startVol = bgMusic.volume;
    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / durationMs);
      bgMusic.volume = Math.max(0, Math.min(1, startVol + (dest - startVol) * t));
      if (t < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else if (typeof onDone === 'function') {
        onDone();
      }
    }
    fadeRaf = requestAnimationFrame(step);
  }

  async function startMusic(withFade = true) {
    try {
      ensureAudioContext();
      bgMusic.muted = isMuted;
      if (withFade && !isMuted) {
        bgMusic.volume = 0;
      } else {
        bgMusic.volume = isMuted ? 0 : targetVolume;
      }
      await bgMusic.play();
      if (withFade && !isMuted) {
        fadeVolumeTo(targetVolume, 1200);
      }
      updateMusicUI();
    } catch (_) {
      updateMusicUI();
    }
  }

  function pauseMusic() {
    fadeVolumeTo(0, 320, () => {
      bgMusic.pause();
      bgMusic.volume = isMuted ? 0 : targetVolume;
      updateMusicUI();
    });
  }

  musicToggleBtn.addEventListener('click', () => {
    if (bgMusic.paused) {
      userPausedManually = false;
      startMusic(true);
      showToast('Playing New Year Piano 🎵 (เปิดเพลงแล้ว)', 2200);
    } else {
      userPausedManually = true;
      pauseMusic();
      showToast('Music paused (ปิดเพลงแล้ว)', 2000);
    }
  });

  muteToggleBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    bgMusic.muted = isMuted;
    bgMusic.volume = isMuted ? 0 : targetVolume;
    updateMusicUI();
    showToast(isMuted ? 'Sound muted (ปิดเสียง)' : 'Sound unmuted (เปิดเสียง)', 1800);
  });

  volumeSlider.addEventListener('input', () => {
    targetVolume = parseFloat(volumeSlider.value);
    if (targetVolume > 0 && isMuted) {
      isMuted = false;
      bgMusic.muted = false;
    }
    bgMusic.volume = isMuted ? 0 : targetVolume;
    updateMusicUI();
  });

  bgMusic.addEventListener('play', updateMusicUI);
  bgMusic.addEventListener('pause', updateMusicUI);
  updateMusicUI();

  /* ------------------------------------------------------------------
   * 5. SCREEN TRANSITIONS & TRACKING
   * ------------------------------------------------------------------ */
  function setEnvelopeHint(enText, thText) {
    envelopeHint.innerHTML = `<span class="hint-main">${enText}</span><span class="th-sub hint-th">${thText}</span>`;
  }

  function showScreen(targetKey) {
    if (!screens[targetKey] || isTransitioning || currentScreen === targetKey) return;
    isTransitioning = true;

    const outgoing = screens[currentScreen];
    const incoming = screens[targetKey];

    outgoing.classList.remove('is-active');
    outgoing.classList.add('is-leaving');

    setTimeout(() => {
      outgoing.hidden = true;
      outgoing.classList.remove('is-leaving');

      if (targetKey === 'envelope') {
        envelopeObj.classList.remove('is-open');
        envelopeTrigger.classList.remove('is-opening');
        setEnvelopeHint(
          '<span class="hint-spark" aria-hidden="true">✦</span> Tap the envelope to open <span class="hint-spark" aria-hidden="true">✦</span>',
          'แตะที่ซองจดหมายเพื่อเปิดอ่าน'
        );
        sky.setAmbientInterval(3200);
        stopChibiIdleLoop();
      }

      incoming.hidden = false;
      window.scrollTo({ top: 0, behavior: 'instant' });

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          incoming.classList.add('is-active');
          currentScreen = targetKey;
          isTransitioning = false;

          if (targetKey === 'greeting') {
            sky.setAmbientInterval(2600);
            window.SheetsAPI.markGreetingViewed();
            startChibiIdleLoop();
            setTimeout(() => sky.launchShow(3, true), 450);
          }

          if (targetKey === 'wish') {
            sky.setAmbientInterval(3600);
            stopChibiIdleLoop();
            window.SheetsAPI.markWishFormOpened();
          }
        });
      });
    }, 420);
  }

  document.querySelectorAll('.journey-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-target');
      if (target === 'screen-envelope') showScreen('envelope');
      if (target === 'screen-greeting') showScreen('greeting');
      if (target === 'screen-wish') showScreen('wish');
    });
  });

  brandHome.addEventListener('click', () => showScreen('envelope'));
  brandHome.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      showScreen('envelope');
    }
  });

  /* ------------------------------------------------------------------
   * 6. STAGE 1: ENVELOPE INTERACTION
   * ------------------------------------------------------------------ */
  function openEnvelope() {
    if (envelopeTrigger.classList.contains('is-opening') || isTransitioning) return;

    envelopeTrigger.classList.add('is-opening');
    envelopeObj.classList.add('is-open');
    setEnvelopeHint('Opening your letter... ✨', 'กำลังเปิดซองจดหมาย...');

    if (!envelopeOpenedOnce) {
      envelopeOpenedOnce = true;
    }
    window.SheetsAPI.markEnvelopeOpened();

    playMagicalChime('open');
    if (bgMusic.paused && !userPausedManually) {
      startMusic(true);
    }

    const rect = envelopeObj.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.42;
    sky.burstSparkles(cx, cy, 44, true);
    window.spawnFloatingEmojis(envelopeSparkles, ['✨', '♡', '💛', '⭐', '🌸'], 10);

    setTimeout(() => {
      sky.launchFirework({ x: cx - 120, targetY: window.innerHeight * 0.22, withHearts: true, force: true });
      sky.launchFirework({ x: cx + 120, targetY: window.innerHeight * 0.2, withHearts: false, force: true });
    }, 320);

    setTimeout(() => {
      showScreen('greeting');
    }, 1350);
  }

  envelopeTrigger.addEventListener('click', openEnvelope);

  /* ------------------------------------------------------------------
   * 7. STAGE 2: REAL PHOTO STICKER ANIMATIONS
   * ------------------------------------------------------------------ */
  const BUBBLE_PHRASES = [
    { en: 'Sending you lots of love! ♡', th: 'ส่งความรักให้เยอะๆ เลยน้า! ♡' },
    { en: 'Happy New Year 2027! ✨', th: 'สุขสันต์วันปีใหม่ 2027 นะ! ✨' },
    { en: 'Hope you smile every day!', th: 'ขอให้ยิ้มได้ทุกๆ วันเลยนะ' },
    { en: 'Stay happy & healthy! 💙', th: 'ขอให้มีความสุขและสุขภาพดีนะ 💙' }
  ];
  let phraseIdx = 0;

  function triggerPhotoJump(cyclePhrase = false) {
    if (!chibiTapBtn) return;
    chibiTapBtn.classList.remove('is-jumping');
    void chibiTapBtn.offsetWidth;
    chibiTapBtn.classList.add('is-jumping');
    window.spawnFloatingEmojis(chibiHearts, ['♡', '💖', '✨', '💙', '⭐'], 6);

    if (cyclePhrase && bubbleEn && bubbleTh) {
      phraseIdx = (phraseIdx + 1) % BUBBLE_PHRASES.length;
      bubbleEn.textContent = BUBBLE_PHRASES[phraseIdx].en;
      bubbleTh.textContent = BUBBLE_PHRASES[phraseIdx].th;
    }

    setTimeout(() => {
      chibiTapBtn.classList.remove('is-jumping');
    }, 760);
  }

  function startChibiIdleLoop() {
    stopChibiIdleLoop();
    chibiIdleInterval = setInterval(() => {
      if (currentScreen === 'greeting') {
        triggerPhotoJump(false);
      }
    }, 5200);
  }

  function stopChibiIdleLoop() {
    if (chibiIdleInterval) {
      clearInterval(chibiIdleInterval);
      chibiIdleInterval = null;
    }
  }

  chibiTapBtn.addEventListener('click', () => {
    playMagicalChime('pop');
    triggerPhotoJump(true);
    const rect = chibiTapBtn.getBoundingClientRect();
    sky.burstSparkles(rect.left + rect.width / 2, rect.top + rect.height * 0.35, 18, true);
    window.spawnSkyFacePopup(
      skyFacesLayer,
      REAL_FACES[faceToggleIdx++ % REAL_FACES.length],
      rect.left + rect.width / 2,
      Math.max(120, rect.top - 30)
    );
  });

  toWishBtn.addEventListener('click', () => {
    playMagicalChime('pop');
    showScreen('wish');
  });

  greetingFireworksBtn.addEventListener('click', () => {
    playMagicalChime('fx');
    sky.launchShow(4, true);
    triggerPhotoJump(true);
    showCornerFace();
  });

  /* ------------------------------------------------------------------
   * 8. STAGE 3: WISH FORM & HONEST GOOGLE SHEETS SUBMISSION
   * ------------------------------------------------------------------ */
  function hideWishError() {
    wishError.hidden = true;
  }

  function showWishError(title, message) {
    wishErrorTitle.textContent = title;
    wishErrorText.textContent = message;
    wishError.hidden = false;
  }

  function clearInvalidStates() {
    wishForm.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
  }

  wishForm.querySelectorAll('input, textarea').forEach((field) => {
    field.addEventListener('input', () => {
      field.classList.remove('is-invalid');
      hideWishError();
    });
  });

  wishForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmittingWish) return;

    clearInvalidStates();
    hideWishError();

    const nameEl = document.getElementById('visitor-name');
    const wishEl = document.getElementById('wish-text');
    const goalEl = document.getElementById('goal-text');
    const msgEl = document.getElementById('message-text');

    const visitorName = nameEl.value.trim();
    const wish = wishEl.value.trim();
    const goal = goalEl.value.trim();
    const message = msgEl.value.trim();

    let firstInvalid = null;
    if (!visitorName) { nameEl.classList.add('is-invalid'); firstInvalid = firstInvalid || nameEl; }
    if (!wish) { wishEl.classList.add('is-invalid'); firstInvalid = firstInvalid || wishEl; }
    if (!goal) { goalEl.classList.add('is-invalid'); firstInvalid = firstInvalid || goalEl; }

    if (firstInvalid) {
      showWishError(
        'Please complete the required fields (กรุณากรอกข้อมูลให้ครบ)',
        'Share your name, your wish for 2027, and one thing you want to achieve.'
      );
      firstInvalid.focus();
      return;
    }

    if (!activeRequestId) {
      activeRequestId = window.SheetsAPI.generateRequestId();
    }

    isSubmittingWish = true;
    wishSubmitBtn.disabled = true;
    wishSubmitBtn.classList.add('is-loading');
    const submitLabel = wishSubmitBtn.querySelector('.btn-label');
    submitLabel.textContent = 'Sending your wish...';

    try {
      const result = await window.SheetsAPI.submitWish({
        visitorName,
        wish,
        goal,
        message,
        requestId: activeRequestId
      });

      if (!result || result.success !== true) {
        if (result && result.notConfigured) {
          showWishError(
            'Google Sheets is not connected yet (ยังไม่ได้เชื่อมต่อ Google Sheets)',
            'Your wish was not saved yet. Deploy google-apps-script/Code.gs as a Web App and paste its /exec URL into js/google-sheets.js (see README.md).'
          );
        } else {
          showWishError(
            'Could not save your wish (บันทึกคำอธิษฐานไม่สำเร็จ)',
            (result && result.error)
              ? result.error
              : 'Something went wrong while connecting to Google Sheets. Please try again.'
          );
        }
        return;
      }

      activeRequestId = null;
      receiptIdEl.textContent = result.submissionId || 'Saved';

      wishForm.hidden = true;
      wishSuccess.hidden = false;

      playMagicalChime('wish');
      sky.launchShow(7, true);
      showCornerFace();
      const cardRect = wishSuccess.getBoundingClientRect();
      sky.burstSparkles(cardRect.left + cardRect.width / 2, cardRect.top + 80, 42, true);
      wishSuccess.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (_) {
      showWishError(
        'Network error (เกิดข้อผิดพลาดในการเชื่อมต่อ)',
        'We could not reach Google Sheets. Please check your connection and try again.'
      );
    } finally {
      isSubmittingWish = false;
      wishSubmitBtn.disabled = false;
      wishSubmitBtn.classList.remove('is-loading');
      submitLabel.textContent = 'Send My Wish ✨';
    }
  });

  writeAnotherBtn.addEventListener('click', () => {
    wishForm.reset();
    clearInvalidStates();
    hideWishError();
    wishSuccess.hidden = true;
    wishForm.hidden = false;
    activeRequestId = null;
    document.getElementById('visitor-name').focus();
  });

  /* ------------------------------------------------------------------
   * 9. INTERACTIVE FIREWORKS SHOW + REAL FACE POP-UPS
   * ------------------------------------------------------------------ */
  function showCornerFace() {
    cornerChibi.classList.add('is-visible');
    cornerChibi.setAttribute('aria-hidden', 'false');
    window.spawnFloatingEmojis(cornerHearts, ['♡', '✨', '💙', '💖'], 7);

    clearTimeout(cornerChibiTimer);
    cornerChibiTimer = setTimeout(() => {
      cornerChibi.classList.remove('is-visible');
      cornerChibi.setAttribute('aria-hidden', 'true');
    }, 9000);
  }

  function triggerGrandFireworks() {
    playMagicalChime('fx');
    sky.launchShow(8, true);
    fireworksMessage.hidden = false;
    showCornerFace();
    skyTapEnabled = true;

    // Immediate joyful pair of real child faces popping up in the sky
    const w = window.innerWidth;
    const h = window.innerHeight;
    setTimeout(() => window.spawnSkyFacePopup(skyFacesLayer, REAL_FACES[0], w * 0.25, h * 0.28), 320);
    setTimeout(() => window.spawnSkyFacePopup(skyFacesLayer, REAL_FACES[1], w * 0.75, h * 0.26), 620);

    showToast('Tap anywhere on the sky for more fireworks & cute faces! 🎆 (แตะท้องฟ้าได้เลย)', 3800);
  }

  launchFireworksBtn.addEventListener('click', triggerGrandFireworks);
  successFireworksBtn.addEventListener('click', triggerGrandFireworks);

  replayEnvelopeBtn.addEventListener('click', () => {
    showScreen('envelope');
  });

  document.addEventListener('click', (e) => {
    if (!skyTapEnabled) return;
    if (e.target.closest('button, input, textarea, a, form, .music-dock, .letter-card, .wish-card, .fireworks-card, .brand-pill')) {
      return;
    }
    sky.launchFirework({
      x: e.clientX,
      targetY: Math.max(90, Math.min(e.clientY, window.innerHeight * 0.55)),
      withHearts: Math.random() < 0.7,
      force: true
    });
  });

  /* ------------------------------------------------------------------
   * 10. INITIAL VISIT TRACKING
   * ------------------------------------------------------------------ */
  window.SheetsAPI.trackVisit();
})();
