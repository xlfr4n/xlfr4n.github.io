/*!
 * BILDU8 ENGINE — Bloque 2 · v2.0.3
 * Capa aditiva para /bildu8/
 *
 * Cambios respecto a v2.0.2:
 *  - window.Bildu8Engine.state ya no expone update() ni reset().
 *    Solo quedan get() (lectura sanitizada) y el getter backend.
 *  - El botón «Reiniciar memoria local» conserva todo su flujo
 *    interno (usa Storage.reset() directamente, no la API pública).
 *
 * Protección de prioridad mientras los mensajes sigan visibles.
 * say() devuelve { shown, reason, target }.
 * Los cooldowns de módulo/comando solo se consumen al mostrar.
 * detectConnections() solo marca el descubrimiento anunciado.
 *
 * Modos:
 *   ?b8engine=on      (por defecto)
 *   ?b8engine=debug   + logs
 *   ?b8engine=off     motor desactivado
 */
(function () {
  'use strict';

  if (window.Bildu8Engine) return;

  var qs = new URLSearchParams(location.search);
  var MODE = qs.get('b8engine') || 'on';
  if (MODE === 'off') {
    try { console.info('[BILDU8] Motor desactivado (?b8engine=off).'); } catch (e) {}
    return;
  }
  var DEBUG = MODE === 'debug' || window.B8_ENGINE_DEBUG === true;

  function log() {
    if (!DEBUG) return;
    try {
      var a = [].slice.call(arguments);
      a.unshift('%c[BILDU8]', 'color:#f0b400;font-weight:bold');
      console.log.apply(console, a);
    } catch (e) {}
  }
  function warn() {
    try {
      var a = [].slice.call(arguments);
      a.unshift('[BILDU8]');
      console.warn.apply(console, a);
    } catch (e) {}
  }

  var CAPS = {
    storage: (function () {
      try { var k = '__b8_p__'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; }
      catch (e) { return false; }
    })(),
    sessionStorage: (function () {
      try { var k = '__b8_sp__'; sessionStorage.setItem(k, '1'); sessionStorage.removeItem(k); return true; }
      catch (e) { return false; }
    })(),
    audio: !!(window.AudioContext || window.webkitAudioContext),
    reducedMotion: window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
    saveData: !!(navigator.connection && navigator.connection.saveData)
  };
  log('CAPS', CAPS);

  var VALID_MOODS   = ['idle', 'curious', 'sleepy', 'surprised', 'annoyed', 'happy'];
  var VALID_MODULES = ['temple', 'xp', 'city', 'runes', 'root', 'droid'];
  var STORAGE_KEY       = 'bildu8:engine:state:v2';
  var SCHEMA            = 2;
  var SESSION_GREET_KEY = 'bildu8:greeted';
  var BLOCKED_FLAGS     = ['__proto__', 'constructor', 'prototype'];
  var MAX_FLAGS         = 40;

  var TOAST_HIDE_MS             = 4500;
  var MODULE_REACT_COOLDOWN_MS  = 45000;
  var GLOBAL_NORMAL_COOLDOWN_MS = 15000;
  var PER_LEVEL_COOLDOWN_MS     = 4000;
  var COMMAND_COOLDOWN_MS       = 30000;

  var PRIO_NORMAL    = 0;
  var PRIO_DISCOVERY = 1;
  var PRIO_IMPORTANT = 2;

  function safeMood(m)   { return VALID_MOODS.indexOf(m) >= 0 ? m : 'idle'; }
  function safeModule(m) { return VALID_MODULES.indexOf(m) >= 0 ? m : null; }
  function clone(o) {
    try { return JSON.parse(JSON.stringify(o)); }
    catch (e) { return null; }
  }
  function safeFlagKey(k) {
    if (typeof k !== 'string') return false;
    if (k.length === 0 || k.length >= 64) return false;
    if (BLOCKED_FLAGS.indexOf(k) !== -1) return false;
    if (k.indexOf('__') === 0) return false;
    return true;
  }

  var pendingTimers = [];
  function scheduleTimeout(fn, ms) {
    var id = setTimeout(function () {
      pendingTimers = pendingTimers.filter(function (t) { return t !== id; });
      try { fn(); } catch (e) { warn('timer error', e); }
    }, ms);
    pendingTimers.push(id);
    return id;
  }
  function cancelAllTimers() {
    pendingTimers.forEach(function (id) { try { clearTimeout(id); } catch (e) {} });
    pendingTimers = [];
  }

  var Storage = (function () {
    var memory = null;
    var backend = CAPS.storage ? 'local' : 'memory';

    function defaults() {
      return {
        schema: SCHEMA,
        firstVisit: Date.now(), lastVisit: Date.now(),
        visits: 1, soundEnabled: false, quietMode: false,
        mood: 'idle',
        flags: Object.create(null),
        modulesVisited: {},
        memories: []
      };
    }

    function sanitize(raw) {
      var base = defaults();
      if (!raw || typeof raw !== 'object') return base;
      if (raw.schema !== SCHEMA) return base;
      if (typeof raw.firstVisit === 'number' && raw.firstVisit > 0) base.firstVisit = raw.firstVisit;
      if (typeof raw.lastVisit  === 'number' && raw.lastVisit  > 0) base.lastVisit  = raw.lastVisit;
      if (typeof raw.visits === 'number' && raw.visits >= 1) base.visits = Math.floor(raw.visits);
      if (typeof raw.soundEnabled === 'boolean') base.soundEnabled = raw.soundEnabled;
      if (typeof raw.quietMode    === 'boolean') base.quietMode    = raw.quietMode;
      base.mood = safeMood(raw.mood);
      if (raw.flags && typeof raw.flags === 'object') {
        Object.keys(raw.flags).slice(0, MAX_FLAGS).forEach(function (k) {
          if (safeFlagKey(k)) base.flags[k] = !!raw.flags[k];
        });
      }
      if (raw.modulesVisited && typeof raw.modulesVisited === 'object') {
        Object.keys(raw.modulesVisited).forEach(function (k) {
          var sm = safeModule(k);
          if (sm) base.modulesVisited[sm] = Math.max(0, parseInt(raw.modulesVisited[k], 10) || 0);
        });
      }
      if (Array.isArray(raw.memories)) {
        base.memories = raw.memories
          .filter(function (m) { return typeof m === 'string' && m.length < 128; })
          .slice(0, 200);
      }
      return base;
    }

    function load() {
      if (backend === 'memory') {
        if (!memory) memory = defaults();
        return sanitize(memory);
      }
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) { var f = defaults(); save(f); return f; }
        return sanitize(JSON.parse(raw));
      } catch (e) {
        warn('localStorage corrupto; fallback a memoria', e);
        backend = 'memory'; memory = defaults();
        return sanitize(memory);
      }
    }

    function save(state) {
      var clean = sanitize(state);
      if (backend === 'memory') { memory = clean; return false; }
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)); return true; }
      catch (e) {
        warn('save falló; fallback a memoria', e);
        backend = 'memory'; memory = clean; return false;
      }
    }

    function update(mutator) {
      var snapshot = load();
      var working = clone(snapshot);
      if (!working) { warn('update: clone falló'); return snapshot; }
      var result;
      try { result = mutator(working); }
      catch (e) { warn('mutator lanzó; estado sin cambios', e); return snapshot; }
      if (result === undefined || result === null) result = working;
      save(result);
      return sanitize(result);
    }

    function reset() {
      var fresh = defaults();
      memory = fresh;
      if (backend === 'local') {
        try { localStorage.removeItem(STORAGE_KEY); }
        catch (e) { warn('removeItem falló; backend = memory', e); backend = 'memory'; }
      }
      return sanitize(fresh);
    }

    return {
      get backend() { return backend; },
      load: load, save: save, update: update, reset: reset
    };
  })();

  Storage.update(function (s) {
    var now = Date.now();
    if (now - s.lastVisit > 30000) s.visits = (s.visits || 1) + 1;
    s.lastVisit = now;
    return s;
  });

  var Sound = (function () {
    var ctx = null, master = null;
    var supported = CAPS.audio;
    var enabled = false;
    var pref = false;
    var onStateChange = null;

    function setOnStateChange(cb) { onStateChange = (typeof cb === 'function') ? cb : null; }
    function notify() { if (onStateChange) { try { onStateChange(); } catch (e) {} } }

    function closeCtxQuietly() {
      if (!ctx) { master = null; return; }
      try {
        if (typeof ctx.close === 'function') {
          var p = ctx.close();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
      } catch (e) {}
      ctx = null; master = null;
    }

    function handleResumeFailure(err, currentCtx) {
      if (err) warn('resume() rechazó/lanzó', err);
      if (currentCtx && ctx !== currentCtx) return;
      enabled = false; pref = false;
      closeCtxQuietly();
      Storage.update(function (s) { s.soundEnabled = false; return s; });
      notify();
    }

    function ensureCtx() {
      if (!supported) return null;
      if (ctx) {
        if (ctx.state === 'closed') { warn('AudioContext closed; recreando.'); closeCtxQuietly(); }
        else return ctx;
      }
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        var fresh = new AC();
        if (!fresh) return null;
        if (fresh.state === 'closed') {
          try { fresh.close().catch(function () {}); } catch (e) {}
          supported = false; return null;
        }
        ctx = fresh;
        master = ctx.createGain();
        master.gain.value = 0.12;
        master.connect(ctx.destination);
        return ctx;
      } catch (e) {
        warn('AudioContext no disponible', e);
        supported = false; ctx = null; master = null;
        return null;
      }
    }

    function tryResume(c) {
      var st = c.state;
      if (st !== 'suspended' && st !== 'interrupted') return false;
      var p;
      try { p = c.resume(); }
      catch (e) { handleResumeFailure(e, c); return false; }
      if (p && typeof p.then === 'function') {
        p.catch(function (err) { handleResumeFailure(err, c); });
      }
      return true;
    }

    function enable() {
      if (!supported) { notify(); return false; }
      var c = ensureCtx();
      if (!c) { notify(); return false; }
      if (c.state === 'closed') { closeCtxQuietly(); notify(); return false; }
      enabled = true; pref = true;
      Storage.update(function (s) { s.soundEnabled = true; return s; });
      tryResume(c);
      notify();
      return true;
    }

    function disable() {
      enabled = false; pref = false;
      if (ctx) {
        if (ctx.state === 'running') { try { ctx.suspend().catch(function () {}); } catch (e) {} }
        else if (ctx.state === 'closed') closeCtxQuietly();
      }
      Storage.update(function (s) { s.soundEnabled = false; return s; });
      notify();
      return false;
    }

    function restorePreference() {
      var s = Storage.load();
      pref = !!(s.soundEnabled && supported);
      return pref;
    }

    function tone(opts) {
      if (!enabled || !supported) return;
      if (!ctx) return;
      if (ctx.state === 'closed') { handleResumeFailure(null, ctx); return; }
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') { tryResume(ctx); return; }
      var c = ctx;
      var o = opts || {};
      var t0 = c.currentTime;
      var dur = typeof o.duration === 'number' ? o.duration : 0.12;
      var osc = c.createOscillator();
      var g   = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(typeof o.freq === 'number' ? o.freq : 440, t0);
      if (typeof o.slideTo === 'number') osc.frequency.linearRampToValueAtTime(o.slideTo, t0 + dur);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(typeof o.gain === 'number' ? o.gain : 0.4, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(master);
      try { osc.start(t0); osc.stop(t0 + dur + 0.02); } catch (e) {}
    }

    var sounds = {
      open:  function () { tone({ freq: 520, duration: 0.09, type: 'square', gain: 0.22 }); },
      close: function () { tone({ freq: 320, duration: 0.09, type: 'square', gain: 0.2  }); }
    };

    return {
      get supported() { return supported; },
      enable: enable, disable: disable,
      restorePreference: restorePreference,
      setOnStateChange: setOnStateChange,
      isEnabled: function () {
        if (!enabled || !supported) return false;
        if (!ctx) return false;
        if (ctx.state === 'closed' || ctx.state === 'interrupted') return false;
        return true;
      },
      getPreference: function () { return pref; },
      play: function (n) {
        if (!enabled || !supported) return;
        if (!sounds[n]) return;
        try { sounds[n](); } catch (e) {}
      }
    };
  })();

  Sound.restorePreference();

  function markDiscovery(flag, memoryId) {
    if (!safeFlagKey(flag)) return false;
    var s = Storage.load();
    if (s.flags && s.flags[flag]) return false;
    Storage.update(function (st) {
      st.flags[flag] = true;
      if (memoryId && st.memories.indexOf(memoryId) < 0) st.memories.push(memoryId);
      return st;
    });
    return true;
  }

  var Bildu8 = (function () {
    var MODULE_LINES = {
      temple: ['Geometría sagrada detectada. Respeto.', 'El núcleo no se toca sin permiso.'],
      xp:     ['Nostalgia detectada. Nivel: alto.', 'Ese escritorio es más viejo que yo.'],
      city:   ['Ciudad nocturna. Cuidado con los atajos.', 'Luces, ruido, señales. Como siempre.'],
      runes:  ['Símbolos antiguos. No traduzcas en voz alta.', 'Las runas guardan silencio si se les pide.'],
      root:   ['Terminal simulada. Lo sé.', 'Root sin backend es poesía.'],
      droid:  ['Un pequeño robot. Reparación lenta pero segura.', 'Los recuerdos se almacenan, no se borran.']
    };

    var CONNECTION_LINES = {
      'connection:city-runes':   'La ciudad y las runas se responden. Ahora lo notas, ¿verdad?',
      'connection:temple-droid': 'El robot pequeño repara lo que el templo dejó.',
      'connection:all':          'Los seis. Todos. Esto ya no es una visita, es una costumbre.'
    };

    var COMMAND_REPLIES = {
      help:   'La ayuda ayuda. A veces. Escribe otra cosa.',
      whoami: 'Alguien curioso. Con acceso. Suficiente.',
      ls:     'Pocos archivos. Los importantes suelen estar ocultos.',
      signal: 'Señal registrada. Eco recibido. Algo te escucha.',
      exit:   'No te vayas. Bueno, si quieres. La puerta está al lado.'
    };

    var mood = safeMood(Storage.load().mood);
    var lastMsgAt = 0;
    var lastReactionAt = {};
    var lastCmdAt = {};
    var lastMsgText = null;
    var currentPriority = -1;
    var currentAt = 0;
    var currentTarget = 'none';
    var globalNormalLastAt = 0;
    var rootEl, bubbleEl, toastEl, panelEl, panelMsgEl;
    var soundBtn, statusBtn, resetBtn, closeBtn, metaEl;
    var hideTimer = null;
    var panelOpen = false;

    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

    function injectStyles() {
      if (document.getElementById('b8e-styles')) return;
      var s = document.createElement('style');
      s.id = 'b8e-styles';
      s.textContent = [
        '.b8e-root{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;',
        'font-size:12px;color:#f0b400;user-select:none;-webkit-user-select:none;}',
        '.b8e-bubble{position:fixed;left:calc(8px + env(safe-area-inset-left,0px));',
        'top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;',
        'background:radial-gradient(circle at 30% 30%,#1a1a1a,#000);',
        'border:2px solid #f0b400;display:flex;align-items:center;justify-content:center;',
        'cursor:pointer;box-shadow:0 0 14px rgba(240,180,0,.35);padding:0;',
        'z-index:2147483000;transition:transform .18s ease,box-shadow .18s ease;}',
        '.b8e-bubble:hover{transform:translateY(-50%) scale(1.06);',
        'box-shadow:0 0 22px rgba(240,180,0,.6);}',
        '.b8e-bubble svg{width:32px;height:32px;display:block;}',
        '.b8e-toast{position:fixed;left:calc(8px + env(safe-area-inset-left,0px));',
        'top:calc(50% - 100px);max-width:280px;background:rgba(5,5,5,.94);',
        'border:1px solid #f0b400;color:#f0b400;padding:8px 10px;border-radius:6px;',
        'line-height:1.35;opacity:0;transition:opacity .2s ease;pointer-events:none;',
        'z-index:2147482999;box-shadow:0 4px 20px rgba(0,0,0,.6);}',
        '.b8e-toast.show{opacity:1;}',
        '.b8e-panel{position:fixed;left:calc(60px + env(safe-area-inset-left,0px));',
        'top:50%;transform:translateY(-50%);width:240px;background:rgba(5,5,5,.97);',
        'border:1px solid #f0b400;border-radius:8px;padding:10px;display:none;',
        'flex-direction:column;gap:8px;z-index:2147483001;',
        'box-shadow:0 8px 30px rgba(0,0,0,.75);max-height:min(70vh,420px);overflow:auto;}',
        '.b8e-panel.open{display:flex;}',
        '.b8e-panel:focus{outline:none;}',
        '.b8e-panel h4{margin:0 0 4px;font-size:11px;letter-spacing:.12em;',
        'text-transform:uppercase;color:#8a6a00;}',
        '.b8e-panel-msg{font-size:11px;color:#f0b400;line-height:1.4;',
        'background:rgba(240,180,0,.08);border:1px solid rgba(240,180,0,.35);',
        'border-radius:4px;padding:6px 8px;display:none;word-break:break-word;}',
        '.b8e-panel-msg.show{display:block;}',
        '.b8e-panel button{background:transparent;border:1px solid #444;color:#f0b400;',
        'padding:6px 8px;border-radius:4px;font:inherit;font-size:11px;cursor:pointer;',
        'text-align:left;transition:border-color .15s ease,color .15s ease;}',
        '.b8e-panel button:hover:not(:disabled){border-color:#f0b400;color:#ffd54a;}',
        '.b8e-panel button[aria-pressed="true"]{border-color:#f0b400;color:#ffd54a;}',
        '.b8e-panel button:disabled{opacity:.5;cursor:not-allowed;}',
        '.b8e-panel .b8e-meta{font-size:10px;color:#777;line-height:1.4;}',
        '.b8e-panel .b8e-meta strong{color:#f0b400;font-weight:600;}',
        '@media (prefers-reduced-motion: reduce){',
        '.b8e-bubble,.b8e-toast{transition:none!important;}',
        '.b8e-bubble:hover{transform:translateY(-50%);}}',
        '@media (max-width:600px){',
        '.b8e-bubble{left:calc(4px + env(safe-area-inset-left,0px));}',
        '.b8e-toast{left:calc(4px + env(safe-area-inset-left,0px));',
        'top:calc(50% - 120px);max-width:calc(100vw - 8px);}',
        '.b8e-panel{left:calc(52px + env(safe-area-inset-left,0px));',
        'width:min(240px,calc(100vw - 66px));}}'
      ].join('');
      (document.head || document.documentElement).appendChild(s);
    }

    function faceSVG(m) {
      m = safeMood(m);
      var eyes, mouth;
      if (m === 'sleepy') {
        eyes = '<path d="M10 16 Q14 19 18 16" stroke="#f0b400" stroke-width="2" fill="none" stroke-linecap="round"/>' +
               '<path d="M22 16 Q26 19 30 16" stroke="#f0b400" stroke-width="2" fill="none" stroke-linecap="round"/>';
        mouth = '<path d="M14 26 Q20 29 26 26" stroke="#f0b400" stroke-width="1.5" fill="none" stroke-linecap="round"/>';
      } else if (m === 'happy') {
        eyes = '<circle cx="14" cy="17" r="2.4" fill="#f0b400"/><circle cx="26" cy="17" r="2.4" fill="#f0b400"/>';
        mouth = '<path d="M13 25 Q20 31 27 25" stroke="#f0b400" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
      } else if (m === 'surprised') {
        eyes = '<circle cx="14" cy="17" r="3" fill="#f0b400"/><circle cx="26" cy="17" r="3" fill="#f0b400"/>';
        mouth = '<circle cx="20" cy="27" r="2.5" fill="none" stroke="#f0b400" stroke-width="1.6"/>';
      } else if (m === 'annoyed') {
        eyes = '<line x1="11" y1="15" x2="17" y2="17" stroke="#f0b400" stroke-width="2" stroke-linecap="round"/>' +
               '<line x1="23" y1="17" x2="29" y2="15" stroke="#f0b400" stroke-width="2" stroke-linecap="round"/>';
        mouth = '<line x1="14" y1="27" x2="26" y2="27" stroke="#f0b400" stroke-width="1.8" stroke-linecap="round"/>';
      } else {
        eyes = '<circle cx="14" cy="17" r="2.2" fill="#f0b400"/><circle cx="26" cy="17" r="2.2" fill="#f0b400"/>';
        mouth = '<path d="M15 26 Q20 28 25 26" stroke="#f0b400" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
      }
      return '<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
             '<rect x="4" y="6" width="32" height="28" rx="6" fill="none" stroke="#f0b400" stroke-width="1.4"/>' +
             '<line x1="20" y1="2" x2="20" y2="6" stroke="#f0b400" stroke-width="1.4"/>' +
             '<circle cx="20" cy="2" r="1.4" fill="#f0b400"/>' +
             eyes + mouth + '</svg>';
    }

    function clearHideTimer() {
      if (hideTimer) { try { clearTimeout(hideTimer); } catch (e) {} hideTimer = null; }
    }

    function setMessageTarget(text) {
      lastMsgText = text;
      if (panelOpen) {
        if (toastEl) { toastEl.classList.remove('show'); toastEl.textContent = ''; }
        clearHideTimer();
        if (panelMsgEl) { panelMsgEl.textContent = text; panelMsgEl.classList.add('show'); }
        currentTarget = 'panel';
        return 'panel';
      }
      if (panelMsgEl) { panelMsgEl.classList.remove('show'); panelMsgEl.textContent = ''; }
      if (toastEl) { toastEl.textContent = text; toastEl.classList.add('show'); }
      clearHideTimer();
      hideTimer = setTimeout(function () {
        hideTimer = null;
        if (toastEl) toastEl.classList.remove('show');
        if (mood !== 'idle' && mood !== 'sleepy') setMood('idle');
      }, TOAST_HIDE_MS);
      currentTarget = 'toast';
      return 'toast';
    }

    function isCurrentlyProtected() {
      if (currentTarget === 'panel') {
        return !!(panelOpen && panelMsgEl && panelMsgEl.classList.contains('show'));
      }
      if (currentTarget === 'toast') {
        return !!(toastEl && toastEl.classList.contains('show'));
      }
      return false;
    }

    function say(text, m, optsOrForce) {
      if (typeof text !== 'string') {
        return { shown: false, reason: 'invalid', target: 'none' };
      }
      build();
      var opts;
      if (optsOrForce === true) opts = { force: true };
      else if (!optsOrForce || optsOrForce === false) opts = {};
      else if (typeof optsOrForce === 'object') opts = optsOrForce;
      else opts = {};

      var priority = (typeof opts.priority === 'number') ? opts.priority : PRIO_NORMAL;
      var force = !!opts.force;
      var now = Date.now();

      if (!force) {
        // Una prioridad inferior no sustituye a otra superior mientras siga visible.
        if (priority < currentPriority && isCurrentlyProtected()) {
          return { shown: false, reason: 'priority', target: 'none' };
        }
        if (priority === PRIO_NORMAL && now - globalNormalLastAt < GLOBAL_NORMAL_COOLDOWN_MS) {
          return { shown: false, reason: 'global-cooldown', target: 'none' };
        }
        // El cooldown por nivel se aplica a prioridades iguales o inferiores.
        if (priority <= currentPriority && now - lastMsgAt < PER_LEVEL_COOLDOWN_MS) {
          return { shown: false, reason: 'per-level-cooldown', target: 'none' };
        }
      }

      lastMsgAt = now;
      if (priority === PRIO_NORMAL) globalNormalLastAt = now;
      currentPriority = priority;
      currentAt = now;
      if (m) setMood(m);
      var target = setMessageTarget(String(text).slice(0, 300));
      return { shown: true, reason: 'ok', target: target };
    }

    function build() {
      if (bubbleEl) return;
      injectStyles();

      rootEl = document.createElement('div');
      rootEl.className = 'b8e-root';

      bubbleEl = document.createElement('button');
      bubbleEl.type = 'button';
      bubbleEl.className = 'b8e-bubble';
      bubbleEl.setAttribute('aria-label', 'Bildu8: abrir panel');
      bubbleEl.setAttribute('aria-expanded', 'false');
      bubbleEl.innerHTML = faceSVG(mood);

      toastEl = document.createElement('div');
      toastEl.className = 'b8e-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');

      panelEl = document.createElement('div');
      panelEl.className = 'b8e-panel';
      panelEl.setAttribute('role', 'dialog');
      panelEl.setAttribute('aria-label', 'Panel de Bildu8');
      panelEl.setAttribute('tabindex', '-1');

      var h4 = document.createElement('h4');
      h4.textContent = 'BILDU8 · núcleo';
      panelEl.appendChild(h4);

      metaEl = document.createElement('div');
      metaEl.className = 'b8e-meta';
      panelEl.appendChild(metaEl);

      panelMsgEl = document.createElement('div');
      panelMsgEl.className = 'b8e-panel-msg';
      panelMsgEl.setAttribute('role', 'status');
      panelMsgEl.setAttribute('aria-live', 'polite');
      panelEl.appendChild(panelMsgEl);

      soundBtn = document.createElement('button');
      soundBtn.type = 'button';
      panelEl.appendChild(soundBtn);

      statusBtn = document.createElement('button');
      statusBtn.type = 'button';
      statusBtn.textContent = 'Ver estado del sistema';
      panelEl.appendChild(statusBtn);

      resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.textContent = 'Reiniciar memoria local';
      panelEl.appendChild(resetBtn);

      closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = 'Cerrar panel';
      panelEl.appendChild(closeBtn);

      rootEl.appendChild(bubbleEl);
      rootEl.appendChild(toastEl);
      rootEl.appendChild(panelEl);
      (document.body || document.documentElement).appendChild(rootEl);

      function refreshMeta() {
        var s = Storage.load();
        metaEl.textContent = '';
        function line(label, value) {
          var d = document.createElement('div');
          d.appendChild(document.createTextNode(label + ': '));
          var strong = document.createElement('strong');
          strong.textContent = String(value);
          d.appendChild(strong);
          metaEl.appendChild(d);
        }
        line('visitas', s.visits);
        line('módulos visitados', Object.keys(s.modulesVisited).length);
        line('memorias', s.memories.length);
        line('estado', mood);
        line('backend', Storage.backend);
      }
      panelEl._refreshMeta = refreshMeta;

      function refreshSoundUI() {
        if (!Sound.supported) {
          soundBtn.textContent = 'Sonido: no disponible';
          soundBtn.setAttribute('aria-pressed', 'false');
          soundBtn.disabled = true;
          soundBtn.title = 'Este navegador no puede reproducir audio ahora mismo.';
          return;
        }
        soundBtn.disabled = false;
        var on = Sound.isEnabled();
        var p  = Sound.getPreference();
        soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) { soundBtn.textContent = 'Sonido: ON'; soundBtn.title = ''; }
        else if (p) { soundBtn.textContent = 'Sonido: reactivar';
          soundBtn.title = 'Preferencia guardada; pulsa para reactivar.'; }
        else { soundBtn.textContent = 'Sonido: OFF'; soundBtn.title = ''; }
      }
      panelEl._refreshSoundUI = refreshSoundUI;
      Sound.setOnStateChange(function () { try { refreshSoundUI(); } catch (e) {} });
      refreshSoundUI();

      function openPanel() {
        panelEl.classList.add('open');
        bubbleEl.setAttribute('aria-expanded', 'true');
        panelOpen = true;
        refreshMeta();
        if (toastEl && toastEl.classList.contains('show') && lastMsgText) {
          toastEl.classList.remove('show');
          clearHideTimer();
          if (panelMsgEl) { panelMsgEl.textContent = lastMsgText; panelMsgEl.classList.add('show'); }
          currentTarget = 'panel';
        }
        try { panelEl.focus({ preventScroll: true }); } catch (e) { try { panelEl.focus(); } catch (e2) {} }
      }
      function closePanel() {
        panelEl.classList.remove('open');
        bubbleEl.setAttribute('aria-expanded', 'false');
        panelOpen = false;
        if (panelMsgEl && panelMsgEl.classList.contains('show') && lastMsgText) {
          panelMsgEl.classList.remove('show');
          panelMsgEl.textContent = '';
          if (toastEl) {
            toastEl.textContent = lastMsgText;
            toastEl.classList.add('show');
            clearHideTimer();
            hideTimer = setTimeout(function () {
              hideTimer = null;
              if (toastEl) toastEl.classList.remove('show');
              if (mood !== 'idle' && mood !== 'sleepy') setMood('idle');
            }, TOAST_HIDE_MS);
          }
          currentTarget = 'toast';
        }
        try { bubbleEl.focus({ preventScroll: true }); } catch (e) { try { bubbleEl.focus(); } catch (e2) {} }
      }
      function onEscape(e) { if (e.key === 'Escape' && panelOpen) closePanel(); }

      bubbleEl.addEventListener('click', function () { panelOpen ? closePanel() : openPanel(); });
      closeBtn.addEventListener('click', closePanel);
      panelEl.addEventListener('keydown', onEscape);
      bubbleEl.addEventListener('keydown', onEscape);

      soundBtn.addEventListener('click', function () {
        if (!Sound.supported) return;
        if (Sound.isEnabled()) Sound.disable();
        else {
          var ok = Sound.enable();
          if (!ok) say('Audio no disponible en este navegador ahora mismo.', 'annoyed',
                       { priority: PRIO_DISCOVERY, force: true });
        }
        refreshSoundUI();
      });

      statusBtn.addEventListener('click', function () {
        var s = Storage.load();
        say(
          'Visitas: ' + s.visits +
          '. Módulos: ' + Object.keys(s.modulesVisited).length +
          '. Memorias: ' + s.memories.length + '.',
          'curious', { priority: PRIO_DISCOVERY, force: true }
        );
      });

      // Flujo interno completo del reset. Usa Storage.reset() directamente,
      // NO la API pública. No se modifica en v2.0.3.
      resetBtn.addEventListener('click', function () {
        if (!window.confirm('¿Reiniciar la memoria local de Bildu8? No afecta al resto del sitio.')) return;

        cancelAllTimers();
        clearHideTimer();

        lastMsgText = null;
        if (toastEl) { toastEl.classList.remove('show'); toastEl.textContent = ''; }
        if (panelMsgEl) { panelMsgEl.classList.remove('show'); panelMsgEl.textContent = ''; }

        Storage.reset();
        Sound.disable();

        lastReactionAt = {};
        lastCmdAt = {};
        lastMsgAt = 0;
        globalNormalLastAt = 0;
        currentPriority = -1;
        currentAt = 0;
        currentTarget = 'none';
        mood = 'idle';
        if (bubbleEl) bubbleEl.innerHTML = faceSVG(mood);

        refreshMeta();
        refreshSoundUI();

        say('Memoria reiniciada. Empezamos de cero. Otra vez.', 'annoyed',
            { priority: PRIO_IMPORTANT, force: true });
      });
    }

    function setMood(m) {
      m = safeMood(m);
      mood = m;
      if (bubbleEl) bubbleEl.innerHTML = faceSVG(m);
      Storage.update(function (s) { s.mood = m; return s; });
    }

    function chooseReaction(m) {
      return pick(MODULE_LINES[m] || ['...']);
    }

    function detectConnections() {
      var s = Storage.load();
      var visited = Object.keys(s.modulesVisited);
      var pending = [];

      if (visited.indexOf('city') >= 0 && visited.indexOf('runes') >= 0
          && !s.flags['connection:city-runes']) {
        pending.push({
          flag: 'connection:city-runes',
          memory: 'memory:city-runes',
          message: CONNECTION_LINES['connection:city-runes']
        });
      }
      if (visited.indexOf('temple') >= 0 && visited.indexOf('droid') >= 0
          && !s.flags['connection:temple-droid']) {
        pending.push({
          flag: 'connection:temple-droid',
          memory: 'memory:temple-droid',
          message: CONNECTION_LINES['connection:temple-droid']
        });
      }
      if (visited.length === 6 && !s.flags['connection:all']) {
        pending.push({
          flag: 'connection:all',
          memory: 'memory:all-modules',
          message: CONNECTION_LINES['connection:all']
        });
      }
      return pending;
    }

    function reactToModule(module) {
      var m = safeModule(module);
      if (!m) return;

      var candidates = detectConnections();
      if (candidates.length > 0) {
        var best = null;
        for (var i = 0; i < candidates.length; i++) {
          if (candidates[i].flag === 'connection:all') { best = candidates[i]; break; }
        }
        if (!best) best = candidates[0];

        var r = say(best.message, 'surprised', { priority: PRIO_IMPORTANT, force: true });
        if (r.shown) markDiscovery(best.flag, best.memory);
        return;
      }

      var now = Date.now();
      if (lastReactionAt[m] && now - lastReactionAt[m] < MODULE_REACT_COOLDOWN_MS) return;

      var result = say(chooseReaction(m), 'curious', { priority: PRIO_NORMAL });
      if (result.shown) lastReactionAt[m] = now;
    }

    function handleCommand(cmd) {
      var first = String(cmd || '').trim().toLowerCase().split(/\s+/)[0];
      if (!first) return;
      var now = Date.now();
      if (lastCmdAt[first] && now - lastCmdAt[first] < COMMAND_COOLDOWN_MS) return;

      if (COMMAND_REPLIES[first]) {
        var result = say(COMMAND_REPLIES[first], 'curious', { priority: PRIO_DISCOVERY });
        if (result.shown) {
          lastCmdAt[first] = now;
          if (first === 'signal') {
            if (markDiscovery('discovery:signal', 'memory:signal-received')) {
              say('Señal confirmada en el registro. Algo te escucha.', 'surprised',
                  { priority: PRIO_IMPORTANT, force: true });
            }
          }
        }
      } else {
        say('Ese comando no está en mi lista. Prueba otra cosa.', 'annoyed',
            { priority: PRIO_NORMAL });
      }
    }

    return {
      build: build, say: say, setMood: setMood,
      reactToModule: reactToModule,
      handleCommand: handleCommand,
      detectConnections: detectConnections,
      get mood() { return mood; }
    };
  })();

  function attachGlyphHook() {
    var btn = document.querySelector('[data-glyph-test]');
    if (!btn) { log('glyph: [data-glyph-test] no encontrado'); return; }
    btn.addEventListener('click', function () {
      scheduleTimeout(function () {
        var disabled = btn.disabled === true
          || btn.getAttribute('aria-disabled') === 'true'
          || btn.hasAttribute('disabled');
        if (disabled && markDiscovery('discovery:glyph', 'memory:glyph-decoded')) {
          Bildu8.say('El glifo ha cedido. No todos los días se ve.', 'surprised',
                     { priority: PRIO_IMPORTANT, force: true });
        }
      }, 0);
    }, true);
  }

  function attachPlantHook() {
    var btn = document.querySelector('[data-plant-button]');
    if (!btn) { log('plant: [data-plant-button] no encontrado'); return; }
    btn.addEventListener('click', function () {
      scheduleTimeout(function () {
        if (Storage.load().flags['discovery:plant']) return;
        var out = document.querySelector('[data-plant-output]');
        var txt = out ? String(out.textContent || '') : '';
        var certified =
          btn.disabled === true ||
          btn.getAttribute('aria-disabled') === 'true' ||
          /certificad[oa]|completad[oa]|auditor[ií]a\s+completad[oa]/i.test(txt);
        if (certified && markDiscovery('discovery:plant', 'memory:plant-certified')) {
          Bildu8.say('La planta sobrevive a la auditoría. Tú también.', 'happy',
                     { priority: PRIO_IMPORTANT, force: true });
        }
      }, 0);
    }, true);
  }

  function attachTerminalHook() {
    var term = document.querySelector('[data-b8-terminal]');
    if (!term) { log('terminal: [data-b8-terminal] no encontrado'); return; }

    var lastValue = '';
    term.addEventListener('input', function (e) {
      try { if (e.target && typeof e.target.value === 'string') lastValue = e.target.value; }
      catch (err) {}
    }, true);

    if (term.tagName === 'FORM') {
      term.addEventListener('submit', function () {
        var inp = term.querySelector('input, textarea');
        var val = inp ? String(inp.value || '') : lastValue;
        val = val.trim();
        if (!val) return;
        lastValue = '';
        scheduleTimeout(function () { Bildu8.handleCommand(val); }, 0);
      }, true);
    } else {
      term.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var val = '';
        try { val = e.target && typeof e.target.value === 'string' ? e.target.value : lastValue; }
        catch (err) { val = lastValue; }
        val = String(val || '').trim();
        if (!val) return;
        lastValue = '';
        scheduleTimeout(function () { Bildu8.handleCommand(val); }, 0);
      }, true);
    }
  }

  function attachModuleHooks() {
    attachGlyphHook();
    attachPlantHook();
    attachTerminalHook();
  }

  function onDesktopClick(e) {
    if (!e.target || !e.target.closest) return;
    var t = e.target.closest('[data-launch],[data-close-window]');
    if (!t) return;
    if (t.hasAttribute('data-launch')) {
      var mod = safeModule(t.getAttribute('data-launch'));
      if (mod) {
        Sound.play('open');
        Storage.update(function (s) {
          s.modulesVisited[mod] = (s.modulesVisited[mod] || 0) + 1;
          return s;
        });
        Bildu8.reactToModule(mod);
      }
    } else if (t.hasAttribute('data-close-window')) {
      Sound.play('close');
    }
  }

  function shouldGreet() {
    if (!CAPS.sessionStorage) return false;
    try {
      if (sessionStorage.getItem(SESSION_GREET_KEY) === '1') return false;
      sessionStorage.setItem(SESSION_GREET_KEY, '1');
      return true;
    } catch (e) { return false; }
  }

  function whenReady(cb) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', cb, { once: true });
    } else { cb(); }
  }

  whenReady(function () {
    Bildu8.build();

    var desk = document.getElementById('b8-desktop');
    if (desk) desk.addEventListener('click', onDesktopClick, true);
    else warn('#b8-desktop no encontrado; handler del escritorio no enlazado.');

    attachModuleHooks();

    if (shouldGreet()) {
      scheduleTimeout(function () {
        Bildu8.say(
          'Bildu8 en línea. Si es tu primera visita hoy, bienvenido. Si no, ya sabes dónde estás.',
          'curious', { priority: PRIO_DISCOVERY, force: true }
        );
      }, 1500);
    }
  });

  // ─── API pública (v2.0.3) ───
  // Solo lectura para el estado: get() y getter backend.
  // El reset completo permanece dentro del botón de administración local.
  window.Bildu8Engine = {
    version: '2.0.3-block2',
    mode: MODE,
    caps: CAPS,
    state: {
      get:  function () { return Storage.load(); },
      get backend() { return Storage.backend; }
    },
    sound: {
      isEnabled:     Sound.isEnabled,
      getPreference: Sound.getPreference,
      isSupported:   function () { return Sound.supported; }
    },
    bildu8: {
      say:            Bildu8.say,
      setMood:        Bildu8.setMood,
      reactToModule:  Bildu8.reactToModule,
      get mood() { return Bildu8.mood; }
    }
  };

  log('Bildu8Engine listo. Versión:', window.Bildu8Engine.version);
})();
