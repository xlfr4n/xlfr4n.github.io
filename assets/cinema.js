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
  let progressFrame = 0;
  let progressRunId = 0;
  let progressQueue = [];
  let progressAnimating = false;
  let identityProgressActive = false;

  const clearSequenceTimers = () => {
    timers.forEach((timer) => window.clearTimeout(timer));
    timers = [];
    progressRunId += 1;
    if (progressFrame) window.cancelAnimationFrame(progressFrame);
    progressFrame = 0;
    progressQueue = [];
    progressAnimating = false;
    identityProgressActive = false;
  };

  const scheduleSequence = (callback, delay) => {
    timers.push(window.setTimeout(callback, delay));
  };

  const announceStage = (message, count) => {
    if (stage) stage.textContent = message;
    if (stageCount) stageCount.textContent = count;
  };

  let introStageIndex = 0;
  const announceIntroMilestone = (index, message) => {
    if (index < introStageIndex) return;
    introStageIndex = index;
    announceStage(message, String(index).padStart(2, '0') + ' / 04');
  };

  const progressTrack = intro?.querySelector('#intro-progress');
  const progressFill = progressTrack?.querySelector('.intro-progress-fill');
  const progressValue = intro?.querySelector('#intro-value');
  const progressLabel = intro?.querySelector('#intro-progress-label');
  const introLogs = new Map(
    [...(intro?.querySelectorAll('[data-intro-log]') || [])].map((row) => [row.dataset.introLog, row])
  );
  const introLogDefaults = new Map(
    [...introLogs].map(([name, row]) => [name, row.querySelector('[data-log-message]')?.textContent || ''])
  );
  const introLogMessages = new Map(introLogDefaults);
  const introLogOrder = ['interface', 'scene', 'identity', 'reveal'];
  let progressNow = 0;
  let progressTarget = 0;
  let logMilestones = {};
  let nextLogIndex = 0;
  let logTyping = false;

  const renderIntroProgress = (value) => {
    progressNow = value;
    const displayed = Math.round(value);
    if (progressTrack) {
      progressTrack.setAttribute('aria-valuenow', String(displayed));
      progressTrack.style.setProperty('--intro-progress', value + '%');
    }
    if (progressFill) progressFill.style.width = value + '%';
    if (progressValue && progressValue.textContent !== String(displayed).padStart(2, '0') + '%') {
      progressValue.textContent = String(displayed).padStart(2, '0') + '%';
    }
  };

  const runNextIntroProgress = () => {
    if (progressAnimating || !progressQueue.length) return;
    const step = progressQueue.shift();
    const from = progressNow;
    const to = Math.max(from, step.value);
    const runId = ++progressRunId;
    if (step.label && progressLabel) progressLabel.textContent = step.label;
    if (reducedMotion || to <= from) {
      renderIntroProgress(to);
      runNextIntroProgress();
      return;
    }
    progressAnimating = true;
    const startedAt = performance.now();
    const tick = (now) => {
      if (runId !== progressRunId) return;
      const ratio = Math.min(1, (now - startedAt) / step.duration);
      const eased = 1 - Math.pow(1 - ratio, 3);
      renderIntroProgress(from + (to - from) * eased);
      if (ratio < 1) {
        progressFrame = window.requestAnimationFrame(tick);
      } else {
        progressFrame = 0;
        progressAnimating = false;
        renderIntroProgress(to);
        runNextIntroProgress();
      }
    };
    progressFrame = window.requestAnimationFrame(tick);
  };

  const setIntroProgress = (value, label, duration = 720) => {
    const next = Math.max(progressTarget, Math.min(100, value));
    if (next <= progressTarget) return;
    progressTarget = next;
    progressQueue.push({ value: next, label, duration: Math.max(460, duration) });
    runNextIntroProgress();
  };

  const setIntroProgressImmediate = (value, label) => {
    progressRunId += 1;
    if (progressFrame) window.cancelAnimationFrame(progressFrame);
    progressFrame = 0;
    progressQueue = [];
    progressAnimating = false;
    progressTarget = Math.max(0, Math.min(100, value));
    renderIntroProgress(progressTarget);
    if (label && progressLabel) progressLabel.textContent = label;
  };

  const startIdentityProgress = (durationSeconds, token = runToken) => {
    const seconds = Number(durationSeconds);
    const durationMs = Number.isFinite(seconds) && seconds > 0
      ? Math.max(1800, seconds * 1000)
      : 12000;

    progressRunId += 1;
    const runId = progressRunId;
    if (progressFrame) window.cancelAnimationFrame(progressFrame);
    progressFrame = 0;
    progressQueue = [];
    progressAnimating = false;
    identityProgressActive = true;
    progressTarget = progressNow;

    const startedAt = performance.now();
    const startValue = progressNow;
    const earlyTarget = Math.max(startValue, 28);
    let lastPhase = '';

    const phases = [
      { at: 0, label: 'Revelando la firma' },
      { at: 0.12, label: 'Ajustando la luz' },
      { at: 0.24, label: 'Componiendo el encuadre' },
      { at: 0.36, label: 'Sincronizando el movimiento' },
      { at: 0.48, label: 'Perfilando el contorno' },
      { at: 0.60, label: 'Estabilizando la pose' },
      { at: 0.72, label: 'Afinando la expresión' },
      { at: 0.84, label: 'Cerrando la secuencia' },
      { at: 0.93, label: 'Último fotograma' }
    ];

    const tick = (now) => {
      if (runId !== progressRunId || token !== runToken || !root.classList.contains('cinema-running')) return;

      const ratio = Math.min(1, (now - startedAt) / durationMs);
      const handoffRatio = 0.14;
      let value;
      if (ratio < handoffRatio) {
        const local = ratio / handoffRatio;
        const eased = 1 - Math.pow(1 - local, 3);
        value = startValue + (earlyTarget - startValue) * eased;
      } else {
        const local = (ratio - handoffRatio) / (1 - handoffRatio);
        value = earlyTarget + (97 - earlyTarget) * local;
      }

      renderIntroProgress(value);

      let phase = phases[0];
      for (const candidate of phases) {
        if (ratio >= candidate.at) phase = candidate;
      }
      if (phase.label !== lastPhase) {
        lastPhase = phase.label;
        if (progressLabel) progressLabel.textContent = phase.label;
        setIntroLog('interface', 'done');
        setIntroLog('scene', 'done');
        setIntroLog('identity', 'done');
        setIntroLog('reveal', 'active', phase.label);
      }

      if (ratio < 1) {
        progressFrame = window.requestAnimationFrame(tick);
        return;
      }

      progressFrame = 0;
      identityProgressActive = false;
      progressAnimating = false;
      progressNow = 97;
      progressTarget = 97;
      renderIntroProgress(97);
      const holdLines = ['Cerrando la secuencia', 'Último fotograma', 'Preparando la entrada'];
      let hold = 0;
      const holdTick = () => {
        if (runId !== progressRunId || token !== runToken || !root.classList.contains('cinema-running')) return;
        const line = holdLines[hold % holdLines.length];
        hold += 1;
        if (progressLabel) progressLabel.textContent = line;
        setIntroLog('interface', 'done');
        setIntroLog('scene', 'done');
        setIntroLog('identity', 'done');
        setIntroLog('reveal', 'active', line);
        const next = Math.min(99, progressNow + 0.4);
        renderIntroProgress(next);
        progressTarget = Math.max(progressTarget, next);
        scheduleSequence(holdTick, 680);
      };
      holdTick();
    };

    progressFrame = window.requestAnimationFrame(tick);

    // Failsafe is based on the real clip length plus a grace period.
    // If the tab is backgrounded, defer the failsafe until it is visible again.
    const checkClipFailsafe = () => {
      if (token !== runToken || !root.classList.contains('cinema-running')
        || root.dataset.identityIntro === 'done') return;
      if (document.hidden) {
        scheduleSequence(checkClipFailsafe, 2500);
        return;
      }
      finishIntro(true);
    };
    scheduleSequence(checkClipFailsafe, durationMs + 5000);
  };

  const setIntroLog = (name, state, message) => {
    const row = introLogs.get(name);
    if (!row) return;
    row.dataset.state = state;
    const prefix = row.querySelector('.intro-log-prefix');
    const copy = row.querySelector('[data-log-message]');
    if (prefix) prefix.textContent = state === 'done' ? '[OK]' : state === 'active' ? '[>>]' : '[--]';
    if (message !== undefined) {
      introLogMessages.set(name, message);
      if (copy) copy.textContent = message;
    }
  };

  const processIntroLogs = (token = runToken) => {
    if (logTyping || token !== runToken || !root.classList.contains('cinema-running')) return;
    const name = introLogOrder[nextLogIndex];
    if (!name || !logMilestones[name]) return;
    const row = introLogs.get(name);
    const copy = row?.querySelector('[data-log-message]');
    if (!row || !copy) return;
    logTyping = true;
    setIntroLog(name, 'active');
    copy.textContent = '';
    let character = 0;
    let typedMessage = '';
    const typeNextCharacter = () => {
      if (token !== runToken || !root.classList.contains('cinema-running')) return;
      const message = introLogMessages.get(name) || '';
      if (message !== typedMessage) {
        typedMessage = message;
        character = 0;
      }
      character += 1;
      copy.textContent = message.slice(0, character);
      if (character < message.length) {
        scheduleSequence(typeNextCharacter, 22);
        return;
      }
      setIntroLog(name, name === 'reveal' && identityProgressActive ? 'active' : 'done', message);
      nextLogIndex += 1;
      logTyping = false;
      processIntroLogs(token);
    };
    scheduleSequence(typeNextCharacter, 120);
  };

  const resetIntroFeedback = () => {
    progressNow = 0;
    progressTarget = 0;
    progressQueue = [];
    progressAnimating = false;
    if (progressFrame) window.cancelAnimationFrame(progressFrame);
    progressFrame = 0;
    nextLogIndex = 0;
    logTyping = false;
    introStageIndex = 1;
    logMilestones = { interface: true, scene: false, identity: false, reveal: false };
    introLogOrder.forEach((name) => {
      introLogMessages.set(name, introLogDefaults.get(name) || '');
      const row = introLogs.get(name);
      const copy = row?.querySelector('[data-log-message]');
      if (copy) copy.textContent = '';
      setIntroLog(name, 'waiting');
    });
    renderIntroProgress(0);
    if (progressLabel) progressLabel.textContent = 'Preparando la interfaz';
    setIntroProgress(8, 'Preparando la interfaz', 520);
    announceIntroMilestone(1, 'Preparando la interfaz');
    processIntroLogs(runToken);
  };

  const markSceneReady = () => {
    if (!intro || !root.classList.contains('cinema-running') || logMilestones.scene) return;
    logMilestones.scene = true;
    if (!identityProgressActive) setIntroProgress(34, 'Componiendo la escena', 780);
    announceIntroMilestone(2, 'Componiendo la escena');
    processIntroLogs();
  };

  const markIdentityReady = () => {
    if (reducedMotion || !intro || !root.classList.contains('cinema-running') || logMilestones.identity) return;
    logMilestones.identity = true;
    if (!identityProgressActive) setIntroProgress(58, 'Cargando la identidad', 820);
    announceIntroMilestone(3, 'Cargando la identidad');
    processIntroLogs();
  };

  const markIdentityPlaying = (event) => {
    if (reducedMotion || !intro || !root.classList.contains('cinema-running') || logMilestones.reveal) return;
    logMilestones.reveal = true;
    startIdentityProgress(event?.detail?.duration, runToken);
    announceIntroMilestone(3, 'Cargando la identidad');
    processIntroLogs();
  };

  const markIdentityFallback = () => {
    if (reducedMotion || !intro || !root.classList.contains('cinema-running')) return;
    if (!logMilestones.identity) {
      logMilestones.identity = true;
      setIntroLog('identity', 'waiting', 'Modo compatible activado');
      setIntroProgress(58, 'Modo compatible', 760);
      announceIntroMilestone(3, 'Cargando la identidad');
    }
    if (!logMilestones.reveal) {
      logMilestones.reveal = true;
      setIntroLog('reveal', 'waiting', 'Entrada preparada');
      setIntroProgress(84, 'Modo compatible activado', 860);
      announceIntroMilestone(4, 'Entrada preparada');
    }
    processIntroLogs();
  };

  const completeIntroFeedback = (skipped = false) => {
    if (skipped) {
      setIntroLog('interface', 'done', introLogDefaults.get('interface'))
      ;['scene', 'identity', 'reveal'].forEach((name) => setIntroLog(name, 'skipped', 'NO EJECUTADO'));
      if (stage) stage.textContent = 'Entrada omitida';
      if (progressLabel) progressLabel.textContent = 'Entrada omitida';
      return;
    }
    const fallback = window.XLFR4N_IDENTITY?.state === 'off';
    introLogOrder.forEach((name) => {
      const message = fallback && name === 'identity' ? 'Modo compatible activado'
        : fallback && name === 'reveal' ? 'Entrada preparada' : introLogDefaults.get(name);
      setIntroLog(name, 'done', message);
    });
    setIntroProgressImmediate(100, 'Listo');
    announceStage('Entrada lista', reducedMotion ? '01 / 01' : '04 / 04');
  };
  const introBinary = intro?.querySelector('#intro-binary');
  let binaryFrame = 0;
  let binaryRunning = false;
  let binaryWidth = 0;
  let binaryHeight = 0;
  let binaryColumns = [];

  const resizeIntroBinary = () => {
    if (!introBinary) return;
    const context = introBinary.getContext('2d', { alpha: false });
    if (!context) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    binaryWidth = window.innerWidth;
    binaryHeight = window.innerHeight;
    introBinary.width = Math.max(1, Math.floor(binaryWidth * dpr));
    introBinary.height = Math.max(1, Math.floor(binaryHeight * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gap = binaryWidth < 700 ? 16 : 20;
    const count = Math.max(12, Math.ceil(binaryWidth / gap));
    binaryColumns = Array.from({ length: count }, (_, index) => ({
      x: index * gap,
      speed: 24 + (index % 6) * 9,
      shift: index % 2
    }));
  };

  const paintIntroBinary = (now) => {
    if (!introBinary) return;
    const context = introBinary.getContext('2d', { alpha: false });
    if (!context || !binaryWidth) return;
    const step = 18;
    context.fillStyle = '#02110c';
    context.fillRect(0, 0, binaryWidth, binaryHeight);
    context.font = '600 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    context.textBaseline = 'top';
    const rows = Math.ceil(binaryHeight / step) + 2;
    for (const column of binaryColumns) {
      const travel = ((now / 1000) * column.speed) % step;
      const turned = Math.floor((now / 1000) * column.speed / step);
      const edge = Math.abs((column.x / Math.max(1, binaryWidth)) - 0.5) * 2;
      for (let row = 0; row < rows; row += 1) {
        const y = row * step - travel;
        const index = turned + row + column.shift;
        const bright = index % 11 === 0;
        const alpha = (bright ? 0.72 : 0.2) * (0.28 + edge * 0.72);
        context.fillStyle = bright
          ? 'rgba(214,255,170,' + alpha.toFixed(3) + ')'
          : 'rgba(86,190,96,' + alpha.toFixed(3) + ')';
        context.fillText(index % 2 === 0 ? '0' : '1', column.x, y);
      }
    }
  };

  const stopIntroBinary = () => {
    binaryRunning = false;
    if (binaryFrame) window.cancelAnimationFrame(binaryFrame);
    binaryFrame = 0;
  };

  const startIntroBinary = () => {
    if (!introBinary) return;
    stopIntroBinary();
    resizeIntroBinary();
    if (reducedMotion) {
      paintIntroBinary(0);
      return;
    }
    binaryRunning = true;
    const frame = (now) => {
      if (!binaryRunning) return;
      paintIntroBinary(now);
      binaryFrame = window.requestAnimationFrame(frame);
    };
    binaryFrame = window.requestAnimationFrame(frame);
  };

  window.addEventListener('resize', () => {
    if (!binaryRunning && !reducedMotion) return;
    resizeIntroBinary();
    if (!binaryRunning) paintIntroBinary(0);
  }, { passive: true });

  const finishIntro = (focusMain = true, skipped = false) => {
    if (!intro || finishing) return;
    finishing = true;
    clearSequenceTimers();
    completeIntroFeedback(skipped);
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
      stopIntroBinary();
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
    resetIntroFeedback();
    startIntroBinary();
    if (document.readyState === 'complete') markSceneReady();
    // Si la identidad ya está lista, se espera un instante para que la etapa 02
    // llegue a pintarse. Si no, el salto 01 → 03 ocurre en el mismo turno.
    const releaseReadyIdentity = () => {
      const identityApi = window.XLFR4N_IDENTITY;
      if (identityApi?.state === 'ready') markIdentityReady();
      else if (identityApi?.state === 'off' && !reducedMotion) markIdentityFallback();
    };
    timers.push(window.setTimeout(() => {
      if (token === runToken) releaseReadyIdentity();
    }, 180));

    if (focus) skip?.focus({ preventScroll: true });

    if (reducedMotion) {
      clearSequenceTimers();
      setIntroLog('interface', 'done', introLogDefaults.get('interface'));
      setIntroLog('scene', 'done', 'Escena estática preparada');
      setIntroLog('identity', 'done', 'Modo estático activado');
      setIntroLog('reveal', 'done', 'Entrada preparada');
      setIntroProgressImmediate(100, 'Entorno preparado');
      announceStage('Entrada lista', '01 / 01');
      timers.push(window.setTimeout(() => {
        if (token === runToken) finishIntro(true);
      }, 1200));
      return;
    }

    introStartedAt = performance.now();

    // El avance lo marcan el documento, la escena y la identidad 3D.
    if (document.readyState === 'complete') markSceneReady();
    // If WebGL never starts, release the fallback intro. Once the GLB clip starts,
    // its own duration + completion event controls both progress and the hand-off.
    timers.push(window.setTimeout(() => {
      if (token !== runToken || !root.classList.contains('cinema-running')) return;
      const identity = root.dataset.identityIntro;
      if (identity === 'playing' || identity === 'loading') return;
      finishIntro(true);
    }, 14350));
  };

  window.addEventListener('load', markSceneReady, { once: true });
  window.addEventListener('xlfr4n:identity-ready', markIdentityReady);
  window.addEventListener('xlfr4n:identity-playing', markIdentityPlaying);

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
    if (!reducedMotion) markIdentityFallback();
    if (root.classList.contains('cinema-running') && performance.now() - introStartedAt >= 14350) finishIntro(true);
  });

  skip?.addEventListener('click', () => finishIntro(true, true));

  intro?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      finishIntro(true, true);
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
    control.dataset.replayBound = '1';
    control.addEventListener('click', (event) => {
      event.preventDefault();
      playIntro();
    });
  });
  document.addEventListener('click', (event) => {
    const control = event.target instanceof Element ? event.target.closest('[data-replay-intro]') : null;
    if (!control || control.dataset.replayBound === '1') return;
    event.preventDefault();
    playIntro();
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
              context.strokeStyle = 'rgba(207, 169, 111, ' + alpha.toFixed(3) + ')';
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
          context.fillStyle = 'rgba(235, 207, 163, ' + pulse.toFixed(3) + ')';
          context.arc(point.x, point.y, point.radius, 0, Math.PI * 2);
          context.fill();
        });

        if (move) {
          const sweepX = ((time % 11500) / 11500) * (width + 260) - 130;
          const gradient = context.createLinearGradient(sweepX - 72, 0, sweepX + 72, 0);
          gradient.addColorStop(0, 'rgba(223, 182, 119, 0)');
          gradient.addColorStop(0.5, 'rgba(223, 182, 119, 0.055)');
          gradient.addColorStop(1, 'rgba(223, 182, 119, 0)');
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