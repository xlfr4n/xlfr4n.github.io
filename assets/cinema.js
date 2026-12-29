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
    // El tramo del 14 % solo sube hasta 28. Si la barra ya está ahí,
    // dejarlo activo congela el número unos 2 s de un clip de 14 s.
    const handoffRatio = startValue + 0.05 < earlyTarget ? 0.14 : 0;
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
      let value;
      if (handoffRatio > 0 && ratio < handoffRatio) {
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
        const next = Math.min(99, progressNow + 0.4);
        renderIntroProgress(next);
        progressTarget = Math.max(progressTarget, next);
        scheduleSequence(holdTick, 680);
      };
      holdTick();
    };

    progressFrame = window.requestAnimationFrame(tick);

    // El seguro usa la duración real del clip más un margen.
    // Si la pestaña está detrás, se espera a que vuelva a verse.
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
    const clipSeconds = Number(event?.detail?.duration);
    if (Number.isFinite(clipSeconds) && clipSeconds > 0) shipExitAt = performance.now() + clipSeconds * 1000;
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
  let holeView = null;
  let holeLook = null;
  let binaryRunning = false;
  let binaryWidth = 0;
  let binaryHeight = 0;
  let spaceField = null;
  let galaxySprite = null;
  let galaxySize = 0;
  let twinkles = [];
  let meteors = [];
  let visit = null;
  let gargBake = null;
  let planetSkin = null;
  let cloudSkin = null;
  let planetFrame = null;

  const spaceRand = (seed) => {
    let value = seed >>> 0;
    return () => {
      value = (value + 0x6d2b79f5) >>> 0;
      let t = Math.imul(value ^ (value >>> 15), 1 | value);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const rollVisit = () => {
    const rand = spaceRand((Math.random() * 0x100000000) >>> 0 || 1);
    visit = {
      starSeed: (rand() * 0x100000000) >>> 0,
      galaxySeed: (rand() * 0x100000000) >>> 0,
      galaxyTilt: 0.58 + rand() * 0.3,
      galaxySpin: (rand() < 0.5 ? -1 : 1) * (0.01 + rand() * 0.016),
      galaxyPhase: rand() * Math.PI * 2,
      galaxyX: 0.4 + rand() * 0.12,
      galaxyY: 0.36 + rand() * 0.1,
      gargInc: 1.4 + rand() * 0.08,
      gargSpin: rand() < 0.5 ? -1 : 1,
      gargX: 0.8 + rand() * 0.07,
      gargY: 0.64 + rand() * 0.08,
      gargRoll: (rand() - 0.5) * 0.12,
      gargScale: 0.5 + rand() * 0.1,
      planetKind: 0.2,
      planetSpin: 0.05,
      planetLight: 0.85,
      cloudSpin: 0.075,
      ring: false,
      ringTilt: -0.5 + rand() * 0.4,
      meteorRate: 0.018 + rand() * 0.03,
      meteorCap: 3 + (rand() * 3 | 0),
      meteorAim: -0.4 + rand() * 1.4,
      ufoSpeed: 0.22 + rand() * 0.28,
      ufoPhase: rand() * Math.PI * 2,
      ufoAx: 90 + rand() * 80,
      ufoAy: 28 + rand() * 36,
      spotIndex: (rand() * 3) | 0,
      holeNX: 0,
      holeNY: 0,
      drift: 6 + rand() * 12
    };
  };

  const paintStar = (context, x, y, size, color, alpha) => {
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.fillRect(x, y, size, size);
    if (size > 2.4) {
      context.globalAlpha = alpha * 0.45;
      context.fillRect(x - size * 2.2, y + size * 0.3, size * 5.4, Math.max(0.6, size * 0.28));
      context.fillRect(x + size * 0.3, y - size * 2.2, Math.max(0.6, size * 0.28), size * 5.4);
    }
  };

  const valueNoise = (x, y, seed) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const hash = (ix, iy) => {
      let h = Math.imul(ix + seed, 374761393) ^ Math.imul(iy - seed, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const a = hash(x0, y0);
    const b = hash(x0 + 1, y0);
    const c = hash(x0, y0 + 1);
    const d = hash(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };

  const fbm = (x, y, seed) => valueNoise(x, y, seed) * 0.52
    + valueNoise(x * 2.05 + 4, y * 2.05, seed + 11) * 0.26
    + valueNoise(x * 4.2 + 9, y * 4.2, seed + 29) * 0.14
    + valueNoise(x * 8.1, y * 8.1, seed + 47) * 0.08;

  const buildPlanetSkins = () => {
    const width = 360;
    const height = 180;
    planetSkin = new Uint8ClampedArray(width * height * 4);
    cloudSkin = new Uint8Array(width * height);
    const kind = 0.2;
    const landA = [78, 122, 62];
    const landB = [36, 74, 40];
    const sea = [16, 58, 112];
    const seed = 0x51a7c0de;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const u = x / width;
        const v = y / height;
        const lat = Math.abs(v - 0.5) * 2;
        const n = fbm(u * 5.2, v * 3.1, seed);
        const coast = fbm(u * 13, v * 7.5, seed + 5);
        const ridge = fbm(u * 18 + 2, v * 9, seed + 3);
        const ice = lat > 0.92;
        const land = n + (coast - 0.5) * 0.22 > 0.5;
        const index = (y * width + x) * 4;
        let r;
        let g;
        let b;
        if (ice) {
          r = 220 + ridge * 30;
          g = 226 + ridge * 24;
          b = 232;
        } else if (land) {
          const blend = ridge;
          r = landB[0] + (landA[0] - landB[0]) * blend;
          g = landB[1] + (landA[1] - landB[1]) * blend;
          b = landB[2] + (landA[2] - landB[2]) * blend;
        } else {
          r = sea[0] + ridge * 18;
          g = sea[1] + ridge * 22;
          b = sea[2] + ridge * 28;
        }
        planetSkin[index] = r;
        planetSkin[index + 1] = g;
        planetSkin[index + 2] = b;
        planetSkin[index + 3] = land || ice ? 0 : 1;
        cloudSkin[y * width + x] = Math.max(0, Math.min(255, (fbm(u * 4.2 + 20, v * 2.4, seed + 90) - 0.58) * 780));
      }
    }
  };

  const buildSpaceField = (width, height) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(width));
    canvas.height = Math.max(1, Math.floor(height));
    const context = canvas.getContext('2d');
    const rand = spaceRand(visit.starSeed);
    const sky = context.createLinearGradient(0, 0, width, height);
    sky.addColorStop(0, '#090b1c');
    sky.addColorStop(0.42, '#050712');
    sky.addColorStop(1, '#02030a');
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    const veil = (x, y, radius, color) => {
      const glow = context.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    };
    const nebulaColors = ['rgba(48,28,82,0.28)', 'rgba(18,42,92,0.22)', 'rgba(92,36,48,0.16)', 'rgba(36,24,70,0.2)'];
    for (let index = 0; index < 3; index += 1) {
      veil(rand() * width, rand() * height, width * (0.12 + rand() * 0.1), nebulaColors[(rand() * nebulaColors.length) | 0]);
    }

    const count = Math.min(4600, Math.round((width * height) / 340));
    const bright = [];
    for (let index = 0; index < count; index += 1) {
      const x = rand() * width;
      const y = rand() * height;
      const roll = rand();
      const tone = rand();
      const color = tone < 0.12 ? '#9eb6ff' : tone < 0.22 ? '#ffd0a4' : tone < 0.28 ? '#ff9d92' : '#f4f7ff';
      const size = roll > 0.992 ? 2.2 : roll > 0.96 ? 1.35 : roll > 0.8 ? 1 : 0.65;
      paintStar(context, x, y, size, color, 0.18 + rand() * 0.75);
      if (roll > 0.965) bright.push({ x, y, size, color, phase: rand() * Math.PI * 2 });
    }
    context.globalAlpha = 1;
    twinkles = bright;
    return canvas;
  };

  const buildGalaxy = (size) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    const rand = spaceRand(visit.galaxySeed);
    const cx = size * 0.5;
    const cy = size * 0.5;
    const maxR = size * 0.46;
    const tilt = visit.galaxyTilt;
    const place = (angle, radius) => ({
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius * tilt
    });
    const bulge = context.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.36);
    bulge.addColorStop(0, 'rgba(255,248,236,0.92)');
    bulge.addColorStop(0.14, 'rgba(255,186,110,0.5)');
    bulge.addColorStop(0.42, 'rgba(120,58,72,0.14)');
    bulge.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = bulge;
    context.beginPath();
    context.ellipse(cx, cy, maxR * 0.36, maxR * 0.36 * tilt, 0, 0, Math.PI * 2);
    context.fill();
    context.globalCompositeOperation = 'lighter';
    for (let arm = 0; arm < 2; arm += 1) {
      const offset = visit.galaxyPhase + arm * Math.PI;
      for (let index = 0; index < 64; index += 1) {
        const along = index / 64;
        const theta = offset + along * Math.PI * 3.2;
        const radius = maxR * (0.1 + Math.pow(along, 0.72) * 0.9);
        const point = place(theta, radius);
        const dustRadius = maxR * (0.045 + along * 0.08);
        const dust = context.createRadialGradient(point.x, point.y, 0, point.x, point.y, dustRadius);
        const hot = 1 - along;
        dust.addColorStop(0, 'rgba(' + (210 + (hot * 40 | 0)) + ',' + (150 + (hot * 50 | 0)) + ',120,' + (0.14 + hot * 0.14).toFixed(3) + ')');
        dust.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = dust;
        context.beginPath();
        context.arc(point.x, point.y, dustRadius, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalCompositeOperation = 'source-over';
    context.save();
    context.translate(cx, cy);
    context.scale(1, tilt);
    const lane = context.createLinearGradient(-maxR, 0, maxR, 0);
    lane.addColorStop(0, 'rgba(0,0,0,0)');
    lane.addColorStop(0.3, 'rgba(6,4,8,0.22)');
    lane.addColorStop(0.5, 'rgba(4,3,6,0.38)');
    lane.addColorStop(0.7, 'rgba(6,4,8,0.22)');
    lane.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = lane;
    context.fillRect(-maxR, -maxR * 0.035, maxR * 2, maxR * 0.07);
    context.restore();
    for (let index = 0; index < 520; index += 1) {
      const along = rand();
      const theta = visit.galaxyPhase + (index % 2) * Math.PI + along * Math.PI * 3.2 + (rand() - 0.5) * 0.4;
      const radius = maxR * (0.1 + Math.pow(along, 0.72) * 0.9) + (rand() - 0.5) * maxR * 0.05;
      const point = place(theta, radius);
      paintStar(context, point.x, point.y, rand() > 0.98 ? 1.3 : 0.55, along < 0.25 ? '#ffe6c4' : '#f3f6ff', 0.22 + rand() * 0.55);
    }
    context.globalAlpha = 1;
    return canvas;
  };

  // Schwarzschild, M = 1. Ecuación de órbita u'' = 3u² − u, con u = 1/r.
  // Los cruces del disco usan el plano del rayo. El brillo es el factor g de Luminet, g³.
  const diskHit = { r: 0, g: 0, b: 0, a: 0, cap: false };
  const traceDisk = (alpha, beta, inc, spin) => {
    diskHit.r = 0;
    diskHit.g = 0;
    diskHit.b = 0;
    diskHit.a = 0;
    diskHit.cap = false;
    const b = Math.hypot(alpha, beta);
    if (b < 0.04) {
      diskHit.cap = true;
      diskHit.a = 255;
      return;
    }
    const tiltA = Math.cos(inc);
    const tiltB = (beta / b) * Math.sin(inc);
    const bPhi = Math.sin(inc) * alpha * spin;
    let u = 1 / 80;
    let velocity = Math.sqrt(Math.max(0, 1 / (b * b) - u * u + 2 * u * u * u));
    let phi = 0;
    const dphi = 0.0085;
    let prevZ = tiltA;
    let rr = 0;
    let gg = 0;
    let bb = 0;
    let energy = 0;
    let minU = u;
    let crossings = 0;
    const addLight = (rHit, weight) => {
      const den = Math.sqrt(Math.max(1e-4, 1 - 3 / rHit));
      const shift = (1 - bPhi * Math.sqrt(1 / (rHit * rHit * rHit))) / den;
      const gFactor = shift > 0.05 ? Math.min(2.7, 1 / shift) : 0;
      const intensity = Math.min(3.4, weight * gFactor * gFactor * gFactor);
      if (intensity <= 0) return;
      const temp = Math.min(1.25, gFactor * Math.pow(6 / rHit, 0.5));
      let cr;
      let cg;
      let cb;
      if (temp < 0.4) {
        const mix = temp / 0.4;
        cr = 120 + mix * 90;
        cg = 24 + mix * 36;
        cb = 16;
      } else if (temp < 0.82) {
        const mix = (temp - 0.4) / 0.42;
        cr = 210 + mix * 18;
        cg = 60 + mix * 133;
        cb = 16 + mix * 106;
      } else {
        const mix = Math.min(1, (temp - 0.82) / 0.43);
        cr = 228 + mix * 27;
        cg = 193 + mix * 55;
        cb = 122 + mix * 120;
      }
      rr += cr * intensity;
      gg += cg * intensity;
      bb += cb * intensity;
      energy += intensity;
    };

    for (let step = 0; step < 980; step += 1) {
      const bend = 3 * u * u - u;
      velocity += bend * dphi * 0.5;
      u += velocity * dphi;
      velocity += (3 * u * u - u) * dphi * 0.5;
      phi += dphi;
      if (u > minU) minU = u;
      if (u > 0.49) {
        diskHit.cap = true;
        break;
      }
      if (u < 1 / 95 && phi > 0.45) break;
      const zed = tiltA * Math.cos(phi) + tiltB * Math.sin(phi);
      if (prevZ * zed < 0) {
        crossings += 1;
        const rHit = 1 / Math.max(u, 1e-4);
        if (rHit > 6 && rHit < 24) addLight(rHit, Math.pow(6 / rHit, 1.65) * (crossings > 1 ? 0.72 : 1));
      }
      prevZ = zed;
      if (phi > 6.8) break;
    }
    if (energy > 0.05) {
      const scale = Math.min(1.05, 0.28 + energy * 0.5) / energy;
      diskHit.r = Math.min(255, rr * scale);
      diskHit.g = Math.min(255, gg * scale);
      diskHit.b = Math.min(255, bb * scale);
      diskHit.a = Math.min(235, energy * 140);
      return;
    }
    if (diskHit.cap && b < 5.45) diskHit.a = 255;
  };

  const beginGargantua = () => {
    const narrow = binaryWidth < 760;
    const size = reducedMotion ? (narrow ? 160 : 200) : (narrow ? 200 : 280);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    gargBake = {
      canvas,
      context,
      image: context.createImageData(size, size),
      size,
      y: 0,
      done: false,
      view: 13.2,
      inc: visit.gargInc,
      spin: visit.gargSpin,
      rows: reducedMotion ? size : (narrow ? 10 : 6)
    };
  };

  const bakeGargantuaRows = () => {
    const job = gargBake;
    if (!job || job.done) return;
    const end = Math.min(job.size, job.y + job.rows);
    const data = job.image.data;
    const { size, view, inc, spin } = job;
    for (let y = job.y; y < end; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const alpha = ((x + 0.5) / size - 0.5) * view * 2;
        const beta = (0.5 - (y + 0.5) / size) * view * 2;
        if (alpha * alpha + beta * beta > view * view) continue;
        traceDisk(alpha, beta, inc, spin);
        const index = (y * size + x) * 4;
        data[index] = diskHit.r;
        data[index + 1] = diskHit.g;
        data[index + 2] = diskHit.b;
        data[index + 3] = diskHit.a;
      }
    }
    job.y = end;
    job.context.putImageData(job.image, 0, 0);
    if (job.y >= size) {
      job.done = true;
      const baked = job.context.getImageData(0, 0, size, size);
      const src = baked.data;
      const blurred = new Uint8ClampedArray(src.length);
      const radius = 1;
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          let red = 0;
          let green = 0;
          let blue = 0;
          let alpha = 0;
          let count = 0;
          for (let oy = -radius; oy <= radius; oy += 1) {
            const yy = y + oy;
            if (yy < 0 || yy >= size) continue;
            for (let ox = -radius; ox <= radius; ox += 1) {
              const xx = x + ox;
              if (xx < 0 || xx >= size) continue;
              const index = (yy * size + xx) * 4;
              const weight = src[index + 3];
              red += src[index] * weight;
              green += src[index + 1] * weight;
              blue += src[index + 2] * weight;
              alpha += weight;
              count += 1;
            }
          }
          const index = (y * size + x) * 4;
          if (alpha > 0) {
            blurred[index] = red / alpha;
            blurred[index + 1] = green / alpha;
            blurred[index + 2] = blue / alpha;
            blurred[index + 3] = alpha / count;
          }
        }
      }
      baked.data.set(blurred);
      job.context.putImageData(baked, 0, 0);
      const smooth = document.createElement('canvas');
      smooth.width = size * 2;
      smooth.height = size * 2;
      const smoothed = smooth.getContext('2d');
      smoothed.imageSmoothingEnabled = true;
      smoothed.imageSmoothingQuality = 'high';
      smoothed.drawImage(job.canvas, 0, 0, smooth.width, smooth.height);
      job.canvas = smooth;
    }
  };

  const drawPlanet = (context, time) => {
    if (!planetSkin) return;
    const narrow = binaryWidth < 760;
    const radius = visit.planetR || (narrow
      ? Math.max(26, Math.min(36, binaryWidth * 0.09))
      : Math.max(40, Math.min(56, Math.min(binaryWidth, binaryHeight) * 0.055)));
    const cx = visit.planetX || radius + (narrow ? 8 : 18);
    const cy = visit.planetY || radius + (narrow ? 12 : 20);
    const spin = time * visit.planetSpin;
    const clouds = time * visit.cloudSpin;
    const light = visit.planetLight;
    const lx = Math.cos(light);
    const ly = 0.22;
    const lz = Math.sin(light);
    const size = Math.min(420, Math.round(radius * 4));
    if (!planetFrame || planetFrame.width !== size) {
      planetFrame = document.createElement('canvas');
      planetFrame.width = planetFrame.height = size;
    }
    const frame = planetFrame.getContext('2d');
    const image = frame.createImageData(size, size);
    const data = image.data;
    const skinW = 360;
    const skinH = 180;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const nx = ((x + 0.5) / size) * 2 - 1;
        const ny = ((y + 0.5) / size) * 2 - 1;
        const rr = nx * nx + ny * ny;
        const index = (y * size + x) * 4;
        if (rr > 1) continue;
        const nz = Math.sqrt(1 - rr);
        const lat = Math.asin(Math.max(-1, Math.min(1, -ny)));
        const lon = Math.atan2(nx, nz) + spin;
        const u = ((lon / (Math.PI * 2)) % 1 + 1) % 1;
        const v = Math.max(0, Math.min(0.999, lat / Math.PI + 0.5));
        const sx = (u * skinW) | 0;
        const sy = (v * skinH) | 0;
        const sample = (sy * skinW + sx) * 4;
        const ocean = planetSkin[sample + 3] === 1;
        const ndot = Math.max(0, nx * lx + ny * ly + nz * lz);
        const sun = 0.2 + Math.max(0, ndot) * 0.8;
        const limb = 0.78 + nz * 0.22;
        let r = planetSkin[sample] * sun * limb;
        let g = planetSkin[sample + 1] * sun * limb;
        let b = planetSkin[sample + 2] * sun * limb;
        if (ocean && ndot > 0) {
          const hx = lx;
          const hy = ly;
          const hz = lz + 1;
          const hl = Math.hypot(hx, hy, hz) || 1;
          const spec = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), 42);
          r += spec * 220;
          g += spec * 210;
          b += spec * 180;
        }
        const cu = ((u + clouds) % 1 + 1) % 1;
        const cloud = cloudSkin[(sy * skinW + ((cu * skinW) | 0)) % cloudSkin.length] / 255;
        if (cloud > 0.04 && ndot > 0.02) {
          const veil = cloud * (0.2 + ndot * 0.55);
          r = r * (1 - veil) + 232 * veil;
          g = g * (1 - veil) + 236 * veil;
          b = b * (1 - veil) + 242 * veil;
        }
        data[index] = Math.min(255, r);
        data[index + 1] = Math.min(255, g);
        data[index + 2] = Math.min(255, b);
        data[index + 3] = 255;
      }
    }
    frame.putImageData(image, 0, 0);

    const air = context.createRadialGradient(cx, cy, radius * 0.9, cx, cy, radius * 1.08);
    air.addColorStop(0, 'rgba(0,0,0,0)');
    air.addColorStop(0.62, 'rgba(150,190,230,0.16)');
    air.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = air;
    context.beginPath();
    context.arc(cx, cy, radius * 1.08, 0, Math.PI * 2);
    context.fill();
    context.drawImage(planetFrame, cx - radius, cy - radius);
  };

  const drawUfo = (context, time) => {
    const narrow = binaryWidth < 760;
    const baseX = binaryWidth * (narrow ? 0.72 : 0.78);
    const baseY = binaryHeight * (narrow ? 0.2 : 0.16);
    const travel = time * visit.ufoSpeed + visit.ufoPhase;
    const x = baseX + Math.sin(travel) * visit.ufoAx * (narrow ? 0.45 : 1);
    const y = baseY + Math.cos(travel * 0.85) * visit.ufoAy + Math.sin(travel * 2.2) * 6;
    const bank = Math.cos(travel) * 0.22;
    context.save();
    context.translate(x, y);
    context.rotate(bank);
    const pulse = 0.45 + Math.sin(time * 7) * 0.2;
    const beam = context.createLinearGradient(0, 2, 0, 54);
    beam.addColorStop(0, 'rgba(228,193,122,' + (0.28 * pulse).toFixed(3) + ')');
    beam.addColorStop(1, 'rgba(228,193,122,0)');
    context.fillStyle = beam;
    context.beginPath();
    context.moveTo(-5, 4);
    context.lineTo(5, 4);
    context.lineTo(18, 56);
    context.lineTo(-18, 56);
    context.fill();
    context.fillStyle = 'rgba(210, 214, 220, 0.95)';
    context.beginPath();
    context.ellipse(0, 2, 26, 8, 0, 0, Math.PI * 2);
    context.fill();
    const hull = context.createLinearGradient(0, -8, 0, 10);
    hull.addColorStop(0, '#f7f4ee');
    hull.addColorStop(0.45, '#9aa3ae');
    hull.addColorStop(1, '#2c3138');
    context.fillStyle = hull;
    context.beginPath();
    context.ellipse(0, 0, 24, 7.5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(228,193,122,0.95)';
    context.fillRect(-24, -1, 48, 1.4);
    const dome = context.createLinearGradient(0, -16, 0, 0);
    dome.addColorStop(0, 'rgba(210,236,255,0.95)');
    dome.addColorStop(1, 'rgba(90,140,170,0.35)');
    context.fillStyle = dome;
    context.beginPath();
    context.ellipse(0, -2, 9, 11, 0, Math.PI, 0);
    context.fill();
    for (let index = 0; index < 6; index += 1) {
      const angle = time * 2.4 + index / 6 * Math.PI * 2;
      const on = Math.sin(time * 6 + index) > -0.2;
      context.fillStyle = on ? '#ffe3a3' : 'rgba(228,193,122,0.25)';
      context.beginPath();
      context.arc(Math.cos(angle) * 16, Math.sin(angle) * 4.2, 1.35, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  };

  const parkPlanet = () => {
    if (!visit) return;
    const narrow = binaryWidth < 760;
    visit.holeNX = narrow ? 0.84 : 0.88;
    visit.holeNY = narrow ? 0.14 : 0.28;
    const host = intro?.getBoundingClientRect();
    const label = intro?.querySelector('.intro-terminal-head span');
    const title = intro?.querySelector('#intro-title');
    const percent = document.getElementById('intro-value');
    if (host && label && title && percent && host.width > 8) {
      const labelBox = label.getBoundingClientRect();
      const titleBox = title.getBoundingClientRect();
      const percentBox = percent.getBoundingClientRect();
      const top = titleBox.bottom - host.top;
      const bottom = percentBox.top - host.top;
      const band = Math.max(28, bottom - top);
      const radius = Math.max(52, Math.min(band * 0.78, narrow ? 78 : 108, host.width * 0.24));
      let x = host.width - radius - (narrow ? 16 : 28);
      let y = (labelBox.top + labelBox.bottom) / 2 - host.top + (narrow ? 46 : 34);
      y = Math.max(top + radius * 0.35, Math.min(bottom - radius - 6, y));
      visit.planetR = radius;
      visit.planetX = x;
      visit.planetY = y;
      return;
    }
    const radius = narrow
      ? Math.max(22, Math.min(30, binaryWidth * 0.08))
      : Math.max(36, Math.min(48, Math.min(binaryWidth, binaryHeight) * 0.05));
    visit.planetR = radius;
    visit.planetX = binaryWidth * (narrow ? 0.78 : 0.72);
    visit.planetY = binaryHeight * (narrow ? 0.42 : 0.46);
  };

  const resizeIntroBinary = () => {
    if (!introBinary) return;
    if (!visit) rollVisit();
    const context = introBinary.getContext('2d', { alpha: true });
    if (!context) return;
    const dpr = Math.min(window.devicePixelRatio || 1, window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2);
    binaryWidth = window.innerWidth;
    binaryHeight = window.innerHeight;
    introBinary.width = Math.max(1, Math.floor(binaryWidth * dpr));
    introBinary.height = Math.max(1, Math.floor(binaryHeight * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    parkPlanet();
    buildPlanetSkins();
    planetFrame = null;
    meteors = [];
    if (!window.GargantuaIntro) buildFallbackSky();
  };

  const buildFallbackSky = () => {
    spaceField = buildSpaceField(binaryWidth, binaryHeight);
    galaxySize = Math.max(280, Math.min(binaryWidth, binaryHeight) * (binaryWidth < 760 ? 0.62 : 0.5));
    galaxySprite = buildGalaxy(Math.round(Math.min(860, galaxySize)));
    beginGargantua();
    if (reducedMotion) {
      while (gargBake && !gargBake.done) bakeGargantuaRows();
    }
  };

  const paintIntroBinary = (now) => {
    if (!introBinary) return;
    const context = introBinary.getContext('2d', { alpha: true });
    if (!context || !binaryWidth || !visit) return;
    const time = (now || 0) / 1000;
    parkPlanet();
    const kerr = intro?.classList.contains('has-gargantua');
    if (kerr) {
      context.clearRect(0, 0, binaryWidth, binaryHeight);
    } else {
      if (!spaceField) return;
      const driftX = Math.sin(time * 0.08) * visit.drift;
      const driftY = Math.cos(time * 0.05) * visit.drift * 0.7;
      context.drawImage(spaceField, driftX - 16, driftY - 12, binaryWidth + 32, binaryHeight + 24);

    if (galaxySprite) {
      const spin = reducedMotion ? visit.galaxyPhase : visit.galaxyPhase + time * visit.galaxySpin;
      const size = galaxySize * (1 + Math.sin(time * 0.4) * 0.008);
      context.save();
      context.translate(binaryWidth * (binaryWidth < 760 ? 0.5 : visit.galaxyX), binaryHeight * (binaryWidth < 760 ? 0.36 : visit.galaxyY));
      context.rotate(spin);
      context.drawImage(galaxySprite, -size / 2, -size / 2, size, size);
      context.restore();
    }

    for (const star of twinkles) {
      const alpha = 0.2 + (Math.sin(time * (1.4 + star.phase) + star.phase) * 0.5 + 0.5) * 0.8;
      paintStar(context, star.x + driftX, star.y + driftY, star.size, star.color, alpha);
    }
    context.globalAlpha = 1;

    if (gargBake) {
      const narrow = binaryWidth < 760;
      const drawSize = Math.min(binaryWidth, binaryHeight) * (narrow ? 0.3 : 0.28);
      const gx = binaryWidth * (narrow ? 0.78 : 0.86);
      const gy = binaryHeight * (narrow ? 0.1 : 0.26);
      context.save();
      context.translate(gx, gy);
      context.rotate(visit.gargRoll);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      if (!gargBake.done) {
        /* El disco aún se está trazando. Un círculo de relleno se vería falso. */
      } else {
        context.drawImage(gargBake.canvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      }
      context.restore();
    }
    }

    if (!reducedMotion) {
      if (meteors.length < visit.meteorCap && Math.random() < visit.meteorRate) {
        const angle = visit.meteorAim + (Math.random() - 0.5) * 0.8;
        const speed = 9 + Math.random() * 10;
        const tone = Math.random();
        meteors.push({
          x: Math.random() * binaryWidth,
          y: Math.random() * binaryHeight * 0.72,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.65 + 1.5,
          life: 1,
          wide: 1.1 + Math.random() * 2.1,
          color: tone < 0.45 ? '255,236,196' : tone < 0.75 ? '228,193,122' : '186,214,255',
          sparks: []
        });
      }
      for (let index = meteors.length - 1; index >= 0; index -= 1) {
        const meteor = meteors[index];
        meteor.x += meteor.vx;
        meteor.y += meteor.vy;
        meteor.life -= 0.008;
        if (Math.random() < 0.45) {
          meteor.sparks.push({
            x: meteor.x,
            y: meteor.y,
            vx: (Math.random() - 0.5) * 1.4,
            vy: (Math.random() - 0.5) * 1.4,
            life: 0.35
          });
        }
        if (meteor.life <= 0 || meteor.x < -80 || meteor.x > binaryWidth + 80 || meteor.y > binaryHeight + 40) {
          meteors.splice(index, 1);
          continue;
        }
        const tail = 5 + meteor.wide * 3.2;
        const gradient = context.createLinearGradient(
          meteor.x, meteor.y,
          meteor.x - meteor.vx * tail * 0.35,
          meteor.y - meteor.vy * tail * 0.35
        );
        gradient.addColorStop(0, 'rgba(255,252,245,' + meteor.life + ')');
        gradient.addColorStop(0.25, 'rgba(' + meteor.color + ',' + (meteor.life * 0.85).toFixed(3) + ')');
        gradient.addColorStop(1, 'rgba(' + meteor.color + ',0)');
        context.strokeStyle = gradient;
        context.lineWidth = meteor.wide;
        context.lineCap = 'round';
        context.beginPath();
        context.moveTo(meteor.x, meteor.y);
        context.lineTo(meteor.x - meteor.vx * tail * 0.35, meteor.y - meteor.vy * tail * 0.35);
        context.stroke();
        const glow = context.createRadialGradient(meteor.x, meteor.y, 0, meteor.x, meteor.y, meteor.wide * 4);
        glow.addColorStop(0, 'rgba(255,250,240,' + (meteor.life * 0.9).toFixed(3) + ')');
        glow.addColorStop(1, 'rgba(' + meteor.color + ',0)');
        context.fillStyle = glow;
        context.beginPath();
        context.arc(meteor.x, meteor.y, meteor.wide * 4, 0, Math.PI * 2);
        context.fill();
        for (let spark = meteor.sparks.length - 1; spark >= 0; spark -= 1) {
          const bit = meteor.sparks[spark];
          bit.x += bit.vx;
          bit.y += bit.vy;
          bit.life -= 0.02;
          if (bit.life <= 0) {
            meteor.sparks.splice(spark, 1);
            continue;
          }
          context.fillStyle = 'rgba(' + meteor.color + ',' + bit.life.toFixed(3) + ')';
          context.fillRect(bit.x, bit.y, 1.4, 1.4);
        }
      }
      if (gargBake && !gargBake.done) bakeGargantuaRows();
    }
  };

  let spaceTime = 0;
  let shipTravel = 0;
  let shipExitAt = 0;
  let spaceDrag = null;
  let spaceBound = false;
  const scenePan = { x: 0, y: 0 };
  const sceneTarget = { x: 0, y: 0 };
  const sceneTilt = { x: 0, y: 0 };
  const scenePointer = { x: 0, y: 0 };
  let planetLock = null;
  let shipLock = null;
  let lastPlanet = null;
  let lastShip = null;

  const shipAnchor = () => {
    const host = intro?.getBoundingClientRect();
    if (!host || !visit) return { x: -30, y: 420, s: 110 };
    const narrow = host.width < 760;
    const s = narrow ? Math.min(108, Math.max(88, host.width * 0.26)) : Math.min(146, host.width * 0.14);
    const legal = intro.querySelector('.intro-legal')?.getBoundingClientRect();
    const legalTop = legal ? legal.top - host.top : host.height - 36;
    const y = Math.max(s * 0.55, legalTop - s * 0.46);
    const now = performance.now();
    const started = introStartedAt || now;
    const total = Math.max(4, ((shipExitAt || (started + 14000)) - started) / 1000);
    const t = Math.min(1, (now - started) / 1000 / total);
    const startX = -s * 0.72;
    const offX = host.width + s * 0.78;
    const x = startX + (offX - startX) * Math.min(1, t / 0.96);
    const bob = Math.sin(t * 10) * 3;
    return { x, y: y + bob, s };
  };

  const bindSpaceInput = () => {
    if (spaceBound || !intro) return;
    spaceBound = true;
    intro.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button, a, input, label')) return;
      if (!holeView || !intro) return;
      const host = intro.getBoundingClientRect();
      const x = event.clientX - host.left;
      const y = event.clientY - host.top;
      if (lastShip && Math.abs(x - lastShip.x) <= lastShip.s * 0.5 && Math.abs(y - lastShip.y) <= lastShip.s * 0.5) return;
      spaceDrag = { x: event.clientX, y: event.clientY, moved: false, id: event.pointerId };
    }, true);
    intro.addEventListener('pointermove', (event) => {
      if (!spaceDrag || event.pointerId !== spaceDrag.id || !holeView) return;
      const dx = event.clientX - spaceDrag.x;
      const dy = event.clientY - spaceDrag.y;
      if (Math.hypot(dx, dy) > 12) spaceDrag.moved = true;
      spaceDrag.x = event.clientX;
      spaceDrag.y = event.clientY;
      const host = intro?.getBoundingClientRect();
      if (host) {
        scenePointer.x = (event.clientX - host.left) / host.width * 2 - 1;
        scenePointer.y = (event.clientY - host.top) / host.height * 2 - 1;
      }
      if (!spaceDrag.moved) return;
      if (planetLock) window.PlanetPass?.orbit(dx);
      else {
        sceneTarget.x = Math.max(-150, Math.min(150, sceneTarget.x + dx));
        sceneTarget.y = Math.max(-110, Math.min(110, sceneTarget.y + dy));
      }
    });
    intro.addEventListener('pointerup', (event) => {
      if (!spaceDrag || event.pointerId !== spaceDrag.id) return;
      const tap = !spaceDrag.moved;
      spaceDrag = null;
      if (!tap || !intro) return;
      const host = intro.getBoundingClientRect();
      const x = event.clientX - host.left;
      const y = event.clientY - host.top;
      const onShip = lastShip && Math.abs(x - lastShip.x) <= lastShip.s * 0.5 && Math.abs(y - lastShip.y) <= lastShip.s * 0.5;
      const onPlanet = lastPlanet && Math.hypot(x - lastPlanet.x, y - lastPlanet.y) <= lastPlanet.s * 0.55;
      if (onShip) return;
      if (onPlanet) {
        planetLock = planetLock ? null : { x: lastPlanet.x - scenePan.x, y: lastPlanet.y - scenePan.y, s: lastPlanet.s * 2.2 };
        shipLock = null;
      } else {
        shipLock = null;
        planetLock = null;
      }
      if (shipLock) window.ShipPass?.setInspect?.(true);
      else window.ShipPass?.leave();
      if (planetLock) window.PlanetPass?.setInspect?.(true);
      else window.PlanetPass?.leave();
    }, true);
    intro.addEventListener('wheel', (event) => {
      if (!holeView) return;
      event.preventDefault();
      if (shipLock) window.ShipPass?.zoom(event.deltaY);
      else holeView.camera.dist = Math.max(18, Math.min(86, holeView.camera.dist * (1 + event.deltaY * 0.001)));
    }, { passive: false });
    intro.addEventListener('pointermove', (event) => {
      const host = intro.getBoundingClientRect();
      if (!host.width || !host.height) return;
      scenePointer.x = (event.clientX - host.left) / host.width * 2 - 1;
      scenePointer.y = (event.clientY - host.top) / host.height * 2 - 1;
    }, { passive: true });
    window.addEventListener('deviceorientation', (event) => {
      if (event.gamma == null) return;
      sceneTilt.x = Math.max(-1, Math.min(1, event.gamma / 28)) * 26;
      sceneTilt.y = Math.max(-1, Math.min(1, ((event.beta || 0) - 42) / 32)) * 16;
    }, { passive: true });
  };

  const stopIntroBinary = () => {
    binaryRunning = false;
    if (binaryFrame) window.cancelAnimationFrame(binaryFrame);
    binaryFrame = 0;
    if (holeView) {
      holeView.stop();
      holeView = null;
    }
    window.ShipPass?.leave();
    window.PlanetPass?.leave();
    shipLock = null;
    planetLock = null;
    shipTravel = 0;
    shipExitAt = 0;
    scenePan.x = 0;
    scenePan.y = 0;
    sceneTarget.x = 0;
    sceneTarget.y = 0;
    holeLook = null;
    intro?.classList.remove('has-gargantua');
  };

  const mountHole = () => {
    const canvas = document.getElementById('intro-hole');
    const mount = window.GargantuaIntro;
    if (!canvas || !mount || !visit || holeView) return;
    const narrow = binaryWidth < 760;
    holeLook = mount.look(visit.holeNX, visit.holeNY, binaryWidth, binaryHeight);
    holeView = mount.start(canvas, {
      look: holeLook,
      narrow,
      still: reducedMotion,
      onFrame(gl, dt) {
        spaceTime += reducedMotion ? 0 : dt;
        if (!shipLock && !reducedMotion) shipTravel += dt;
        const restX = sceneTilt.x + scenePointer.x * 18;
        const restY = sceneTilt.y + scenePointer.y * 12;
        if (!spaceDrag) {
          sceneTarget.x += (restX - sceneTarget.x) * Math.min(1, dt * 1.4);
          sceneTarget.y += (restY - sceneTarget.y) * Math.min(1, dt * 1.4);
        }
        scenePan.x += (sceneTarget.x - scenePan.x) * Math.min(1, dt * 7);
        scenePan.y += (sceneTarget.y - scenePan.y) * Math.min(1, dt * 7);
        parkPlanet();
        if (holeLook && intro) {
          const host = intro.getBoundingClientRect();
          const aspect = host.width / Math.max(1, host.height);
          holeLook[0] = (visit.holeNX - 0.5) * aspect + scenePan.x / Math.max(1, host.width) * aspect;
          holeLook[1] = (0.5 - visit.holeNY) - scenePan.y / Math.max(1, host.height);
        }
        let globe = (visit.planetR || 28) * 2.2;
        let px = visit.planetX;
        let py = visit.planetY;
        let ship = shipAnchor();
        if (planetLock) {
          px = planetLock.x;
          py = planetLock.y;
          globe = planetLock.s;
        }
        if (shipLock) ship = { x: shipLock.x, y: shipLock.y, s: shipLock.s };
        px += scenePan.x;
        py += scenePan.y;
        ship = { x: ship.x + scenePan.x, y: ship.y + scenePan.y, s: ship.s };
        lastPlanet = { x: px, y: py, s: globe };
        lastShip = ship;
        window.PlanetPass?.draw(gl, px - globe / 2, py - globe / 2, globe, spaceTime);
        window.ShipPass?.draw(gl, dt, ship, spaceTime, reducedMotion);
        if (!reducedMotion) paintIntroBinary(performance.now());
      }
    });
    if (!holeView) return;
    intro?.classList.add('has-gargantua');
    const gl = canvas.getContext('webgl2');
    if (gl) {
      window.PlanetPass?.attach(gl);
      window.ShipPass?.attach(gl);
    }
  };

  const startIntroBinary = () => {
    if (!introBinary) return;
    stopIntroBinary();
    rollVisit();
    resizeIntroBinary();
    mountHole();
    bindSpaceInput();
    if (!holeView) buildFallbackSky();
    if (reducedMotion) {
      paintIntroBinary(0);
      return;
    }
    binaryRunning = true;
    if (holeView) return;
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
  window.visualViewport?.addEventListener('resize', () => {
    if (!binaryRunning && !reducedMotion) return;
    resizeIntroBinary();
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
      showLangNotice();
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

    // El cambio de clase de abajo reinicia la animación del bloque entero.
    // No se cancelan los hijos uno a uno: WebKit puede dejarlos
    // con opacidad cero al repetir un bloque que estaba oculto.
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

    // Se fuerza un límite de estilo para que la entrada vuelva a empezar tras el reinicio.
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
    // Si WebGL no arranca, se suelta la intro de reserva. Cuando empieza el clip GLB,
    // su duración y su aviso de fin mandan el avance y el paso a la página.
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

  const langNotice = document.querySelector('#intro-lang-notice');
  let langNoticeShown = false;
  let langNoticeOpenedAt = 0;
  let langNoticeReturn = null;
  let flagStops = [];
  let flagToken = 0;

  const stopLangFlags = () => {
    flagToken += 1;
    flagStops.forEach((stop) => stop());
    flagStops = [];
  };

  const traceStar = (ctx, x, y, radius) => {
    ctx.beginPath();
    for (let point = 0; point < 5; point += 1) {
      const outer = -Math.PI / 2 + point * (Math.PI * 2 / 5);
      const inner = outer + Math.PI / 5;
      ctx.lineTo(x + Math.cos(outer) * radius, y + Math.sin(outer) * radius);
      ctx.lineTo(x + Math.cos(inner) * radius * 0.4, y + Math.sin(inner) * radius * 0.4);
    }
    ctx.closePath();
  };

  const drawSpain = (ctx, width, height) => {
    const band = height / 4;
    ctx.fillStyle = '#aa151b';
    ctx.fillRect(0, 0, width, band);
    ctx.fillStyle = '#f1bf00';
    ctx.fillRect(0, band, width, band * 2);
    ctx.fillStyle = '#aa151b';
    ctx.fillRect(0, band * 3, width, height - band * 3);

    const armsH = height * 0.92;
    const armsW = armsH * 0.78;
    const ax = (width - armsW) / 2;
    const ay = (height - armsH) / 2;
    const pillarW = Math.max(2, armsW * 0.075);

    ctx.fillStyle = '#e6ebf0';
    ctx.fillRect(ax, ay + armsH * 0.22, pillarW, armsH * 0.58);
    ctx.fillRect(ax + armsW - pillarW, ay + armsH * 0.22, pillarW, armsH * 0.58);
    ctx.fillStyle = '#e4c17a';
    ctx.fillRect(ax - pillarW * 0.25, ay + armsH * 0.16, pillarW * 1.5, armsH * 0.055);
    ctx.fillRect(ax + armsW - pillarW * 1.25, ay + armsH * 0.16, pillarW * 1.5, armsH * 0.055);
    ctx.fillStyle = '#aa151b';
    ctx.fillRect(ax - pillarW * 0.15, ay + armsH * 0.34, pillarW * 1.35, armsH * 0.045);
    ctx.fillRect(ax + armsW - pillarW * 1.2, ay + armsH * 0.42, pillarW * 1.35, armsH * 0.045);

    const sw = armsW * 0.5;
    const sh = armsH * 0.62;
    const sx = ax + (armsW - sw) / 2;
    const sy = ay + armsH * 0.22;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + sw, sy);
    ctx.lineTo(sx + sw, sy + sh * 0.62);
    ctx.quadraticCurveTo(sx + sw / 2, sy + sh * 1.08, sx, sy + sh * 0.62);
    ctx.closePath();
    ctx.clip();

    const midX = sx + sw / 2;
    const midY = sy + sh * 0.46;
    ctx.fillStyle = '#aa151b';
    ctx.fillRect(sx, sy, sw / 2, midY - sy);
    ctx.fillStyle = '#f4e7c1';
    ctx.fillRect(midX, sy, sw / 2, midY - sy);
    ctx.fillStyle = '#f1bf00';
    ctx.fillRect(sx, midY, sw / 2, sy + sh - midY);
    ctx.fillStyle = '#aa151b';
    ctx.fillRect(midX, midY, sw / 2, sy + sh - midY);

    ctx.fillStyle = '#f4e7c1';
    const castleX = sx + sw * 0.25;
    const castleY = sy + (midY - sy) * 0.58;
    ctx.fillRect(castleX - sw * 0.11, castleY, sw * 0.22, (midY - sy) * 0.3);
    ctx.fillRect(castleX - sw * 0.13, castleY - sh * 0.07, sw * 0.05, sh * 0.08);
    ctx.fillRect(castleX - sw * 0.025, castleY - sh * 0.09, sw * 0.05, sh * 0.1);
    ctx.fillRect(castleX + sw * 0.08, castleY - sh * 0.07, sw * 0.05, sh * 0.08);
    ctx.fillStyle = '#aa151b';
    ctx.fillRect(castleX - sw * 0.025, castleY + sh * 0.08, sw * 0.05, (midY - castleY) * 0.55);

    ctx.fillStyle = '#7a3e86';
    ctx.beginPath();
    ctx.ellipse(midX + sw * 0.25, sy + (midY - sy) * 0.58, sw * 0.07, sh * 0.11, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#aa151b';
    ctx.lineWidth = Math.max(1, sw * 0.035);
    for (let stripe = 0; stripe < 4; stripe += 1) {
      const x = sx + sw * (0.08 + stripe * 0.1);
      ctx.beginPath();
      ctx.moveTo(x, midY + sh * 0.06);
      ctx.lineTo(x, sy + sh * 0.9);
      ctx.stroke();
    }

    ctx.strokeStyle = '#f1bf00';
    ctx.lineWidth = Math.max(1, sw * 0.02);
    ctx.strokeRect(midX + sw * 0.08, midY + sh * 0.08, sw * 0.34, sh * 0.28);
    ctx.beginPath();
    ctx.moveTo(midX + sw * 0.08, midY + sh * 0.08);
    ctx.lineTo(midX + sw * 0.42, midY + sh * 0.36);
    ctx.moveTo(midX + sw * 0.42, midY + sh * 0.08);
    ctx.lineTo(midX + sw * 0.08, midY + sh * 0.36);
    ctx.stroke();

    ctx.fillStyle = '#f4e7c1';
    ctx.beginPath();
    ctx.arc(sx + sw / 2, sy + sh * 0.9, sw * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#aa151b';
    ctx.beginPath();
    ctx.arc(sx + sw / 2, sy + sh * 0.9, sw * 0.028, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0b3d91';
    ctx.beginPath();
    ctx.ellipse(sx + sw / 2, midY, sw * 0.11, sh * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f1bf00';
    for (let fleur = -1; fleur <= 1; fleur += 1) {
      ctx.beginPath();
      ctx.arc(sx + sw / 2 + fleur * sw * 0.045, midY + (fleur === 0 ? -sh * 0.03 : sh * 0.035), sw * 0.018, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = '#e4c17a';
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.18, sy + sh * 0.02);
    ctx.lineTo(sx + sw * 0.32, sy - sh * 0.1);
    ctx.lineTo(sx + sw * 0.5, sy + sh * 0.02);
    ctx.lineTo(sx + sw * 0.68, sy - sh * 0.1);
    ctx.lineTo(sx + sw * 0.82, sy + sh * 0.02);
    ctx.lineTo(sx + sw * 0.86, sy + sh * 0.08);
    ctx.lineTo(sx + sw * 0.14, sy + sh * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aa151b';
    ctx.fillRect(sx + sw * 0.42, sy - sh * 0.16, sw * 0.16, sh * 0.07);
  };

  const drawUnitedStates = (ctx, width, height) => {
    const stripe = height / 13;
    for (let row = 0; row < 13; row += 1) {
      ctx.fillStyle = row % 2 === 0 ? '#b22234' : '#ffffff';
      ctx.fillRect(0, row * stripe, width, stripe + 0.6);
    }
    const unionH = stripe * 7;
    const unionW = width * 0.4;
    ctx.fillStyle = '#3c3b6e';
    ctx.fillRect(0, 0, unionW, unionH);
    ctx.fillStyle = '#ffffff';
    for (let row = 0; row < 9; row += 1) {
      const count = row % 2 === 0 ? 6 : 5;
      const y = unionH * ((row + 0.5) / 9);
      for (let col = 0; col < count; col += 1) {
        const x = unionW * ((col + 1) / (count + 1));
        traceStar(ctx, x, y, unionH * 0.028);
        ctx.fill();
      }
    }
  };

  const waveFlag = (canvas, kind, reduced) => {
    const cssW = canvas.clientWidth || (kind === 'us' ? 40 : 34);
    const cssH = canvas.clientHeight || 22;
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const scale = touch ? 2 : 3;
    canvas.width = Math.round(cssW * scale);
    canvas.height = Math.round(cssH * scale);
    const source = document.createElement('canvas');
    source.width = canvas.width;
    source.height = canvas.height;
    const sourceCtx = source.getContext('2d');
    if (kind === 'us') drawUnitedStates(sourceCtx, source.width, source.height);
    else drawSpain(sourceCtx, source.width, source.height);
    const ctx = canvas.getContext('2d');
    let frame = 0;
    let time = 0;
    const step = 2;
    const paint = () => {
      if (document.hidden) {
        frame = window.requestAnimationFrame(paint);
        return;
      }
      time += 0.055;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const columns = canvas.width;
      for (let x = 0; x < columns; x += step) {
        const along = x / columns;
        const amplitude = reduced ? 0 : canvas.height * (0.012 + along * 0.055);
        const offset = Math.sin(x * 0.045 - time) * amplitude
          + Math.sin(x * 0.02 + time * 1.35) * amplitude * 0.4;
        ctx.globalAlpha = 0.86 + (reduced ? 0.14 : 0.14 * Math.sin(x * 0.05 - time));
        ctx.drawImage(source, x, 0, step, source.height, x, offset, step, source.height);
      }
      ctx.globalAlpha = 1;
      if (!reduced) frame = window.requestAnimationFrame(paint);
    };
    paint();
    return () => window.cancelAnimationFrame(frame);
  };

  const startLangFlags = () => {
    stopLangFlags();
    const token = flagToken;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.requestAnimationFrame(() => {
      if (token !== flagToken || !langNotice || langNotice.hidden) return;
      langNotice.querySelectorAll('canvas[data-flag]').forEach((canvas) => {
        flagStops.push(waveFlag(canvas, canvas.dataset.flag, reduced));
      });
    });
  };

  // Mientras el aviso está abierto, la página de detrás no se mueve.
  const lockPageScroll = () => {
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    document.documentElement.classList.add('lang-notice-open');
    document.body.dataset.langScroll = String(y);
    document.body.style.position = 'fixed';
    document.body.style.top = `-${y}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
  };

  const unlockPageScroll = () => {
    const y = Number(document.body.dataset.langScroll || 0);
    document.documentElement.classList.remove('lang-notice-open');
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    delete document.body.dataset.langScroll;
    window.scrollTo(0, y);
  };

  const closeLangNotice = () => {
    if (!langNotice) return;
    stopLangFlags();
    langNotice.classList.remove('is-open');
    langNotice.hidden = true;
    unlockPageScroll();
    const back = langNoticeReturn;
    langNoticeReturn = null;
    if (back && back.isConnected) back.focus({ preventScroll: true });
  };

  function showLangNotice() {
    // El aviso de "traducción en proceso" ya no aplica: el selector ES/EN traduce la página.
    return;
    const introOpen = intro && !intro.hidden && (
      root.classList.contains('cinema-pending')
      || root.classList.contains('cinema-running')
      || intro.classList.contains('is-running')
      || intro.classList.contains('is-leaving')
    );
    if (introOpen) return;
    langNoticeShown = true;
    langNoticeOpenedAt = performance.now();
    langNoticeReturn = document.activeElement;
    document.body.append(langNotice);
    langNotice.hidden = false;
    langNotice.classList.add('is-open');
    lockPageScroll();
    startLangFlags();
    langNotice.focus({ preventScroll: true });
  }

  langNotice?.querySelectorAll('[data-close-lang-notice]').forEach((button) => {
    button.addEventListener('click', closeLangNotice);
  });
  langNotice?.addEventListener('click', (event) => {
    if (performance.now() - langNoticeOpenedAt < 700) return;
    if (event.target === langNotice) closeLangNotice();
  });
  langNotice?.addEventListener('touchmove', (event) => {
    if (langNotice.scrollHeight <= langNotice.clientHeight + 2) event.preventDefault();
  }, { passive: false });
  langNotice?.addEventListener('wheel', (event) => {
    if (langNotice.scrollHeight <= langNotice.clientHeight + 2) event.preventDefault();
  }, { passive: false });
  langNotice?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeLangNotice();
      return;
    }
    if (event.key !== 'Tab' || !langNotice) return;
    const items = [...langNotice.querySelectorAll('button:not([disabled])')];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === langNotice)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  document.addEventListener('cinema:intro-finished', showLangNotice);
  const langNoticeWatch = window.setInterval(() => {
    showLangNotice();
    if (langNoticeShown) window.clearInterval(langNoticeWatch);
  }, 250);
  window.setTimeout(() => window.clearInterval(langNoticeWatch), 30000);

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

  // El controlador ya lleva la secuencia inicial y cada repetición.
  // Este aviso cancela el seguro de la primera visita.
  document.dispatchEvent(new Event('cinema:controller-ready'));

  // Atmósfera ligera: sin librerías, sin rastreo y sin red.
  const canvas = document.querySelector('#hero-atmosphere');
  const hero = document.querySelector('.cinema-hero');
  // En móvil y tableta la marca se mueve con CSS, no con un lienzo
  // de partículas que se redibuja sin parar.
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

  // Paralaje del puntero en escritorio: como mucho un cambio por fotograma.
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