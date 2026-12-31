/**
 * NEW YEAR 2027 – Visual Canvas & Particle Engine
 * Smooth, mobile-friendly stars, shooting stars, ambient drifting glow,
 * colorful fireworks, sparkling bursts, and floating hearts.
 */
(function (global) {
  'use strict';

  const PALETTE = [
    '#F2D28B', // Champagne gold
    '#FFF1C9', // Warm light gold
    '#A9CEFF', // Pastel blue
    '#4C8BFF', // Royal sky blue
    '#F6B7CE', // Subtle blush pink
    '#FFD7E6', // Soft pink
    '#FFFFFF'  // Soft white
  ];

  const isReducedMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = () => global.innerWidth <= 768;

  class SkyEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 0;
      this.height = 0;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);

      this.stars = [];
      this.bokeh = [];
      this.shootingStars = [];
      this.rockets = [];
      this.particles = [];
      this.heartParticles = [];

      this.ambientFireworks = true;
      this.onExplode = null;
      this.lastAmbientLaunch = 0;
      this.ambientInterval = isMobile() ? 3800 : 2800;
      this.lastShootingStar = 0;
      this.rafId = null;
      this.lastTime = 0;
      this.running = false;

      this.handleResize = this.handleResize.bind(this);
      this.tick = this.tick.bind(this);

      this.handleResize();
      global.addEventListener('resize', this.handleResize, { passive: true });
    }

    handleResize() {
      this.width = global.innerWidth;
      this.height = global.innerHeight;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.initStars();
      this.initBokeh();
    }

    initStars() {
      const count = isMobile()
        ? Math.min(85, Math.floor((this.width * this.height) / 5500))
        : Math.min(160, Math.floor((this.width * this.height) / 8500));

      this.stars = Array.from({ length: count }, () => {
        const size = Math.random() < 0.14 ? Math.random() * 1.9 + 1.4 : Math.random() * 1.2 + 0.35;
        return {
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: size,
          baseAlpha: Math.random() * 0.65 + 0.25,
          twinkleSpeed: Math.random() * 1.8 + 0.6,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.22 ? '#FFF1C9' : Math.random() < 0.18 ? '#CFE2FF' : '#FFFFFF'
        };
      });
    }

    initBokeh() {
      const count = isMobile() ? 8 : 14;
      const colors = ['rgba(242, 210, 139, 0.08)', 'rgba(169, 206, 255, 0.09)', 'rgba(246, 183, 206, 0.07)'];
      this.bokeh = Array.from({ length: count }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: Math.random() * 48 + 20,
        vx: (Math.random() - 0.5) * 8,
        vy: -(Math.random() * 10 + 4),
        color: colors[Math.floor(Math.random() * colors.length)]
      }));
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }

    setAmbientInterval(ms) {
      this.ambientInterval = ms;
    }

    spawnShootingStar() {
      const startX = Math.random() * this.width * 0.7;
      const startY = Math.random() * this.height * 0.32;
      const speed = 520 + Math.random() * 240;
      const angle = Math.PI * (0.14 + Math.random() * 0.1);
      this.shootingStars.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45,
        length: 90 + Math.random() * 60
      });
    }

    launchFirework(options = {}) {
      if (isReducedMotion && !options.force) return;

      const x = options.x !== undefined
        ? options.x
        : this.width * (0.12 + Math.random() * 0.76);
      const targetY = options.targetY !== undefined
        ? options.targetY
        : this.height * (0.14 + Math.random() * 0.36);

      const primary = options.color || PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const secondary = PALETTE[Math.floor(Math.random() * PALETTE.length)];

      this.rockets.push({
        x,
        y: this.height + 12,
        targetY,
        vx: (Math.random() - 0.5) * 40,
        vy: -(480 + Math.random() * 180),
        color: primary,
        secondary,
        size: options.subtle ? 1.8 : 2.5,
        subtle: Boolean(options.subtle),
        trail: [],
        withHearts: Boolean(options.withHearts)
      });
    }

    explode(x, y, primary, secondary, subtle = false, withHearts = false) {
      const maxParticles = isMobile() ? 38 : 64;
      const count = subtle ? Math.floor(maxParticles * 0.55) : maxParticles;
      const shape = Math.random() < 0.25 && !subtle ? 'ring' : 'burst';

      for (let i = 0; i < count; i++) {
        const angle = shape === 'ring'
          ? (Math.PI * 2 * i) / count
          : Math.random() * Math.PI * 2;
        const speed = shape === 'ring'
          ? (subtle ? 95 : 155) + Math.random() * 18
          : (subtle ? 45 : 70) + Math.random() * (subtle ? 95 : 165);

        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: (subtle ? 0.9 : 1.2) + Math.random() * 0.75,
          size: (subtle ? 1.4 : 2.0) + Math.random() * 1.8,
          color: Math.random() < 0.65 ? primary : secondary,
          gravity: 58,
          drag: 0.965,
          twinkle: Math.random() < 0.45
        });
      }

      // Soft warm glow spark ring
      if (!subtle) {
        this.particles.push({
          x,
          y,
          vx: 0,
          vy: 0,
          life: 0,
          maxLife: 0.38,
          size: 46,
          color: primary,
          isFlash: true
        });
      }

      if (withHearts) {
        const heartCount = isMobile() ? 4 : 6;
        for (let i = 0; i < heartCount; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 35 + Math.random() * 65;
          this.heartParticles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 35,
            life: 0,
            maxLife: 1.6 + Math.random() * 0.7,
            size: 11 + Math.random() * 7,
            color: i % 2 === 0 ? '#F6B7CE' : '#FFD7E6',
            rot: (Math.random() - 0.5) * 0.5
          });
        }
      }

      if (!subtle && typeof this.onExplode === 'function') {
        this.onExplode(x, y);
      }
    }

    burstSparkles(x, y, count = 28, withHearts = true) {
      const cap = isMobile() ? Math.min(count, 26) : count;
      for (let i = 0; i < cap; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 80 + Math.random() * 210;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 90,
          life: 0,
          maxLife: 1.0 + Math.random() * 0.9,
          size: 2.0 + Math.random() * 2.8,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          gravity: 120,
          drag: 0.955,
          twinkle: true
        });
      }

      if (withHearts) {
        const hearts = isMobile() ? 6 : 10;
        for (let i = 0; i < hearts; i++) {
          this.heartParticles.push({
            x: x + (Math.random() - 0.5) * 50,
            y: y + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 140,
            vy: -(90 + Math.random() * 140),
            life: 0,
            maxLife: 1.7 + Math.random() * 0.9,
            size: 10 + Math.random() * 8,
            color: ['#F6B7CE', '#FFD7E6', '#F2D28B'][i % 3],
            rot: (Math.random() - 0.5) * 0.6
          });
        }
      }
    }

    launchShow(volleys = 6, withHearts = true) {
      for (let i = 0; i < volleys; i++) {
        setTimeout(() => {
          this.launchFirework({
            x: this.width * (0.1 + Math.random() * 0.8),
            targetY: this.height * (0.12 + Math.random() * 0.34),
            subtle: false,
            withHearts: withHearts && i % 2 === 0,
            force: true
          });
        }, i * (isMobile() ? 310 : 230));
      }
    }

    drawHeart(ctx, x, y, size, color, alpha, rotation) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.scale(size / 20, size / 20);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-10, -2, -12, -11, -5, -12);
      ctx.bezierCurveTo(-1, -13, 0, -8, 0, -7);
      ctx.bezierCurveTo(0, -8, 1, -13, 5, -12);
      ctx.bezierCurveTo(12, -11, 10, -2, 0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    tick(now) {
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Ambient drifting bokeh orbs
      for (let i = 0; i < this.bokeh.length; i++) {
        const b = this.bokeh[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -b.r * 2) {
          b.y = this.height + b.r;
          b.x = Math.random() * this.width;
        }
        if (b.x < -b.r * 2) b.x = this.width + b.r;
        if (b.x > this.width + b.r * 2) b.x = -b.r;

        const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        grad.addColorStop(0, b.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Twinkling stars
      const timeSec = now * 0.001;
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const alpha = isReducedMotion
          ? s.baseAlpha
          : s.baseAlpha * (0.55 + 0.45 * Math.sin(timeSec * s.twinkleSpeed + s.phase));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Occasional shooting stars
      if (!isReducedMotion && now - this.lastShootingStar > 5600 + Math.random() * 4500) {
        this.spawnShootingStar();
        this.lastShootingStar = now;
      }

      for (let i = this.shootingStars.length - 1; i >= 0; i--) {
        const st = this.shootingStars[i];
        st.life += dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        const progress = st.life / st.maxLife;
        if (progress >= 1) {
          this.shootingStars.splice(i, 1);
          continue;
        }
        const alpha = Math.sin(progress * Math.PI) * 0.85;
        const norm = Math.hypot(st.vx, st.vy) || 1;
        const tailX = st.x - (st.vx / norm) * st.length;
        const tailY = st.y - (st.vy / norm) * st.length;
        const grad = ctx.createLinearGradient(st.x, st.y, tailX, tailY);
        grad.addColorStop(0, `rgba(255, 241, 201, ${alpha})`);
        grad.addColorStop(1, 'rgba(255, 241, 201, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
      }

      // Subtle background fireworks
      if (this.ambientFireworks && !isReducedMotion && now - this.lastAmbientLaunch > this.ambientInterval) {
        this.launchFirework({ subtle: true });
        this.lastAmbientLaunch = now + Math.random() * 900;
      }

      // Update rockets
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 8) r.trail.shift();

        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 120 * dt;

        // Draw rocket trail
        for (let t = 0; t < r.trail.length; t++) {
          const p = r.trail[t];
          ctx.globalAlpha = ((t + 1) / r.trail.length) * (r.subtle ? 0.35 : 0.7);
          ctx.fillStyle = r.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r.size * ((t + 1) / r.trail.length), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        if (r.y <= r.targetY || r.vy >= -25) {
          this.explode(r.x, r.y, r.color, r.secondary, r.subtle, r.withHearts);
          this.rockets.splice(i, 1);
        }
      }

      // Update firework & sparkle particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        const progress = p.life / p.maxLife;
        if (progress >= 1) {
          this.particles.splice(i, 1);
          continue;
        }

        if (p.isFlash) {
          const radius = p.size * (0.4 + progress * 1.4);
          const alpha = (1 - progress) * 0.25;
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = alpha;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          continue;
        }

        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        let alpha = 1 - progress;
        if (p.twinkle && Math.random() < 0.35) {
          alpha *= 0.4;
        }
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - progress * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Update floating hearts
      for (let i = this.heartParticles.length - 1; i >= 0; i--) {
        const h = this.heartParticles[i];
        h.life += dt;
        const progress = h.life / h.maxLife;
        if (progress >= 1) {
          this.heartParticles.splice(i, 1);
          continue;
        }
        h.vx *= 0.985;
        h.vy -= 12 * dt;
        h.x += h.vx * dt + Math.sin(progress * 6 + i) * 0.45;
        h.y += h.vy * dt;
        this.drawHeart(ctx, h.x, h.y, h.size, h.color, (1 - progress) * 0.92, h.rot);
      }

      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  /**
   * Spawn floating DOM emojis (hearts / sparkles) around a target element.
   */
  function spawnFloatingEmojis(container, emojis, count = 6) {
    if (!container || isReducedMotion) return;
    for (let i = 0; i < count; i++) {
      const span = document.createElement('span');
      span.className = 'floating-emoji';
      span.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      const angleX = (Math.random() - 0.5) * 90;
      const startX = 20 + Math.random() * 60;
      span.style.left = `${startX}%`;
      span.style.bottom = `${20 + Math.random() * 30}%`;
      span.style.setProperty('--drift-x', `${angleX}px`);
      span.style.animationDuration = `${1.6 + Math.random() * 0.9}s`;
      span.style.animationDelay = `${i * 0.08}s`;
      span.style.fontSize = `${0.95 + Math.random() * 0.55}rem`;
      container.appendChild(span);
      setTimeout(() => span.remove(), 2700);
    }
  }

  function spawnSkyFacePopup(layer, imgSrc, x, y) {
    if (!layer || isReducedMotion) return;
    const node = document.createElement('div');
    node.className = 'sky-face-pop';
    // Clamp gently inside visible viewport so faces never clip off-screen
    const safeX = Math.max(58, Math.min(global.innerWidth - 58, x));
    const safeY = Math.max(100, Math.min(global.innerHeight - 100, y));
    node.style.left = `${safeX}px`;
    node.style.top = `${safeY}px`;
    const rStart = (Math.random() - 0.5) * 36;
    const rMid = (Math.random() - 0.5) * 18;
    const rEnd = (Math.random() - 0.5) * 14;
    node.style.setProperty('--start-rot', `${rStart}deg`);
    node.style.setProperty('--mid-rot', `${rMid}deg`);
    node.style.setProperty('--end-rot', `${rEnd}deg`);

    const img = document.createElement('img');
    img.src = imgSrc;
    img.alt = '';
    node.appendChild(img);
    layer.appendChild(node);
    setTimeout(() => node.remove(), 2950);
  }

  global.SkyEngine = SkyEngine;
  global.spawnFloatingEmojis = spawnFloatingEmojis;
  global.spawnSkyFacePopup = spawnSkyFacePopup;
})(window);
