(() => {
  'use strict';

  const root = document.documentElement;
  const intro = document.querySelector('#cinematic-intro');
  const introMascot = intro?.querySelector('.intro-mascot');
  const shell = document.querySelector('#site-shell');
  const main = document.querySelector('#contenido');
  const skip = document.querySelector('#skip-intro');
  const stage = document.querySelector('#intro-status');
  const stageCount = document.querySelector('#intro-stage-count');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let runToken = 0;
  let timers = [];
  let finishing = false;
  let introStartedAt = 0;

  const clearSequenceTimers = () => {
    timers.forEach((timer) => window.clearTimeout(timer));
    timers = [];
  };

  const announceStage = (message, count) => {
    if (stage) stage.textContent = message;
    if (stageCount) stageCount.textContent = count;
  };

  const finishIntro = (focusMain = true) => {
    if (!intro || finishing) return;
    finishing = true;
    clearSequenceTimers();
    root.classList.add('cinema-entered');
    intro.classList.add('is-leaving');

    timers.push(window.setTimeout(() => {
      intro.hidden = true;
      if (introMascot) introMascot.hidden = true;
      root.classList.remove('cinema-pending', 'cinema-running');
      intro.classList.remove('is-leaving', 'is-running');
      intro.style.removeProperty('opacity');
      intro.style.removeProperty('visibility');
      intro.style.removeProperty('pointer-events');
      const introContent = intro.querySelector('.intro-content');
      if (introContent) {
        introContent.style.removeProperty('opacity');
        introContent.style.removeProperty('visibility');
        introContent.style.removeProperty('transform');
      }
      if (shell) shell.inert = false;
      root.classList.remove('cinema-running');
      finishing = false;
      window.dispatchEvent(new Event('cinema:intro-finished'));
      if (focusMain) main?.focus({ preventScroll: true });
    }, reducedMotion ? 40 : 850));
  };

  const playIntro = ({ focus = true } = {}) => {
    if (!intro) return;
    runToken += 1;
    const token = runToken;
    clearSequenceTimers();
    finishing = false;

    intro.hidden = false;
    if (introMascot) introMascot.hidden = false;
    intro.classList.remove('is-leaving', 'is-running');

    // The CSS class boundary below restarts the single content-wrapper animation.
    // Avoid cancelling child animations individually: WebKit can leave their
    // fill state at opacity zero when replaying a previously hidden subtree.
    intro.style.removeProperty('opacity');
    intro.style.removeProperty('visibility');
    intro.style.removeProperty('pointer-events');
    const introContent = intro.querySelector('.intro-content');
    if (introContent) {
      introContent.style.removeProperty('opacity');
      introContent.style.removeProperty('visibility');
      introContent.style.removeProperty('transform');
    }

    root.classList.remove('cinema-entered');
    root.classList.add('cinema-pending', 'cinema-running');
    if (shell) shell.inert = true;

    // Force a style boundary so the entrance keyframes restart after the reset.
    void intro.offsetWidth;
    intro.classList.add('is-running');

    if (focus) skip?.focus({ preventScroll: true });

    if (reducedMotion) {
      announceStage('Entrada simplificada', '01 / 01');
      timers.push(window.setTimeout(() => {
        if (token === runToken) finishIntro(true);
      }, 1200));
      return;
    }

    introStartedAt = performance.now();
    announceStage('Despertando la escena', '01 / 04');
    timers.push(window.setTimeout(() => {
      if (token === runToken) announceStage('Preparando la identidad', '02 / 04');
    }, 1550));
    timers.push(window.setTimeout(() => {
      if (token === runToken) announceStage('Revelando xLFr4n', '03 / 04');
    }, 3550));
    timers.push(window.setTimeout(() => {
      if (token === runToken) announceStage('Completando las expresiones', '04 / 04');
    }, 10450));
    timers.push(window.setTimeout(() => {
      if (token !== runToken) return;
      // Con la identidad 3D en carga o reproduciéndose, el final real lo marca el evento xlfr4n:intro-complete.
      const identity = root.dataset.identityIntro;
      if (identity === 'playing' || identity === 'loading') return;
      finishIntro(true);
    }, 14350));

    // A final safety release is independent of the animation sequence.
    timers.push(window.setTimeout(() => {
      if (token !== runToken || !root.classList.contains('cinema-running')) return;
      if (root.dataset.identityIntro === 'playing') {
        // La secuencia 3D sigue en marcha: se amplía la seguridad una sola vez.
        timers.push(window.setTimeout(() => {
          if (token === runToken && root.classList.contains('cinema-running')) finishIntro(true);
        }, 6000));
        return;
      }
      finishIntro(true);
    }, 16500));
  };

  if (!intro || !root.classList.contains('cinema-pending')) {
    if (introMascot) introMascot.hidden = true;
    if (shell) shell.inert = false;
    root.classList.remove('cinema-pending', 'cinema-running');
    root.classList.add('cinema-entered');
  } else {
    playIntro();
  }

  // La identidad 3D avisa del final real de su secuencia o de que no está disponible.
  window.addEventListener('xlfr4n:intro-complete', () => {
    if (root.classList.contains('cinema-running')) finishIntro(true);
  });
  window.addEventListener('xlfr4n:identity-off', () => {
    if (root.classList.contains('cinema-running') && performance.now() - introStartedAt >= 14350) finishIntro(true);
  });

  skip?.addEventListener('click', () => finishIntro(true));

  intro?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      finishIntro(true);
      return;
    }
    if (event.key === 'Tab') {
      const focusable = [...intro.querySelectorAll('button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')];
      if (focusable.length === 1) {
        event.preventDefault();
        focusable[0].focus();
      }
    }
  });

  document.querySelectorAll('[data-replay-intro]').forEach((control) => {
    control.addEventListener('click', (event) => {
      event.preventDefault();
      playIntro();
    });
  });

  // The controller now owns the initial sequence and every later replay.
  // Dispatching this event cancels the first-visit fail-open watchdog.
  document.dispatchEvent(new Event('cinema:controller-ready'));

  // Lightweight animated atmosphere: no external libraries, tracking or network calls.
  const canvas = document.querySelector('#hero-atmosphere');
  const hero = document.querySelector('.cinema-hero');
  // Touch-first phones and tablets use the lightweight CSS brand motion instead
  // of a continuously redrawn particle canvas.
  const lowPowerViewport = window.matchMedia('(max-width: 760px)').matches
    || window.matchMedia('(pointer: coarse)').matches;

  if (canvas && hero && !lowPowerViewport) {
    const context = canvas.getContext('2d', { alpha: true });
    if (context) {
      const motionAllowed = !reducedMotion;
      const points = [];
      let width = 0;
      let height = 0;
      let frame = 0;
      let lastFrame = 0;
      let visible = true;
      let introFinished = !root.classList.contains('cinema-pending');
      const maxDpr = 1.5;

      const resize = () => {
        const bounds = hero.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
        width = Math.max(1, bounds.width);
        height = Math.max(1, bounds.height);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        points.length = 0;

        const count = window.matchMedia('(max-width: 760px)').matches ? 32 : 62;
        for (let i = 0; i < count; i += 1) {
          points.push({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.22,
            vy: (Math.random() - 0.5) * 0.18,
            radius: 0.7 + Math.random() * 1.3,
            phase: Math.random() * Math.PI * 2
          });
        }
        draw(0, false);
        if (motionAllowed && visible && !document.hidden) start();
      };

      const draw = (time, move) => {
        context.clearRect(0, 0, width, height);
        if (move) {
          points.forEach((point) => {
            point.x += point.vx;
            point.y += point.vy;
            point.phase += 0.012;
            if (point.x < -12) point.x = width + 12;
            if (point.x > width + 12) point.x = -12;
            if (point.y < -12) point.y = height + 12;
            if (point.y > height + 12) point.y = -12;
          });
        }

        const maxDistance = Math.min(148, width * 0.3);
        for (let i = 0; i < points.length; i += 1) {
          const a = points[i];
          for (let j = i + 1; j < points.length; j += 1) {
            const b = points[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const distance = Math.hypot(dx, dy);
            if (distance < maxDistance) {
              const alpha = (1 - distance / maxDistance) * 0.18;
              context.strokeStyle = 'rgba(83, 225, 231, ' + alpha.toFixed(3) + ')';
              context.lineWidth = 0.7;
              context.beginPath();
              context.moveTo(a.x, a.y);
              context.lineTo(b.x, b.y);
              context.stroke();
            }
          }
        }

        points.forEach((point) => {
          const pulse = move ? 0.52 + Math.sin(point.phase) * 0.22 : 0.58;
          context.beginPath();
          context.fillStyle = 'rgba(125, 246, 239, ' + pulse.toFixed(3) + ')';
          context.arc(point.x, point.y, point.radius, 0, Math.PI * 2);
          context.fill();
        });

        if (move) {
          const sweepX = ((time % 11500) / 11500) * (width + 260) - 130;
          const gradient = context.createLinearGradient(sweepX - 72, 0, sweepX + 72, 0);
          gradient.addColorStop(0, 'rgba(80, 235, 235, 0)');
          gradient.addColorStop(0.5, 'rgba(80, 235, 235, 0.055)');
          gradient.addColorStop(1, 'rgba(80, 235, 235, 0)');
          context.fillStyle = gradient;
          context.fillRect(sweepX - 72, 0, 144, height);
        }
      };

      const stop = () => {
        if (!frame) return;
        window.cancelAnimationFrame(frame);
        frame = 0;
      };

      const tick = (time) => {
        frame = 0;
        if (!visible || document.hidden) return;
        if (time - lastFrame >= 28) {
          draw(time, true);
          lastFrame = time;
        }
        frame = window.requestAnimationFrame(tick);
      };

      const start = () => {
        if (!motionAllowed || frame || !visible || document.hidden || !introFinished) return;
        frame = window.requestAnimationFrame(tick);
      };

      document.addEventListener('cinema:intro-finished', () => {
        introFinished = true;
        start();
      }, { once: true });

      if (typeof ResizeObserver === 'function') {
        const observer = new ResizeObserver(resize);
        observer.observe(hero);
      } else {
        window.addEventListener('resize', resize, { passive: true });
      }
      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
          visible = Boolean(entries[0]?.isIntersecting);
          if (visible) start();
          else stop();
        }, { threshold: 0.05 });
        observer.observe(hero);
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else start();
      });
      resize();
      if (!motionAllowed) draw(0, false);
    }
  }

  // Desktop pointer parallax, throttled to one update per animation frame.
  if (hero && !reducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let frame = 0;
    hero.addEventListener('pointermove', (event) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        const bounds = hero.getBoundingClientRect();
        const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
        const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
        hero.style.setProperty('--scene-x', (x * -9).toFixed(2) + 'px');
        hero.style.setProperty('--scene-y', (y * -6).toFixed(2) + 'px');
        frame = 0;
      });
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      hero.style.setProperty('--scene-x', '0px');
      hero.style.setProperty('--scene-y', '0px');
    }, { passive: true });
  }
})();