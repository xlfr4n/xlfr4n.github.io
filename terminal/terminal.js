(() => {
  'use strict';

  const out = document.querySelector('#out');
  const input = document.querySelector('#cmd');
  const form = document.querySelector('#termform');
  const state = document.querySelector('#state');
  const workbench = document.querySelector('.terminal-workbench');
  if (!out || !input || !form || !state || !workbench) return;

  const MAX_LINES = 500;
  const MAX_INPUT = 200;
  const MAX_HISTORY = 50;
  const HISTORY_KEY = 'xlfr4n-terminal-history-v2';
  const THEME_KEY = 'xlfr4n-terminal-theme';
  const FETCH_TIMEOUT_MS = 6000;
  const NAV_DELAY_MS = 900;
  const startedAt = Date.now();
  const isTouch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  let terminalTheme = 'blue';
  let projectsCache = null;
  let idleTimer = 0;

  // Accesibilidad y teclado móvil: se garantizan aquí aunque el HTML no los tenga.
  out.tabIndex = 0;
  out.setAttribute('aria-label', 'Salida de la terminal');
  state.setAttribute('role', 'status');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('enterkeyhint', 'send');
  input.setAttribute('maxlength', String(MAX_INPUT));

  // Objetos sin prototipo: "constructor", "__proto__" o "toString" ya no
  // resuelven a funciones internas de JavaScript.
  const links = Object.assign(Object.create(null), {
    evidence: '../evidencia/', timeline: '../timeline/', projects: '../proyectos/',
    writeups: '../writeups/', microdoom: '../play/',
    htb: 'https://profile.hackthebox.com/profile/01a0a640-d278-7014-8810-1c5c3f860d44',
    github: 'https://github.com/xlfr4n',
    twitter: 'https://x.com/h3r0b0y',
    contact: '/#contacto'
  });

  const ALIASES = Object.assign(Object.create(null), {
    ayuda: 'help',
    proyectos: 'projects',
    contacto: 'contact',
    evidencia: 'evidence',
    limpiar: 'clear'
  });

  const HIDDEN = new Set(['sudo', 'rm', 'secret', 'x', 'bildu8']);
  const TAKES_ARGS = new Set(['open', 'echo', 'bildu8', 'theme', 'neofetch']);
  const BILDU8_ARGS = ['help', 'auditoria', 'roast', 'protocolo', 'expediente'];
  const NEOFETCH_ARGS = ['--full', '--compact', '--refresh', '--help'];

  const bildu8State = { secretUnlocked: false, secondReview: false };

  // ---------------------------------------------------------------- salida

  function appendNode(node) {
    out.appendChild(node);
    while (out.childElementCount > MAX_LINES) out.firstElementChild.remove();
    out.scrollTop = out.scrollHeight;
  }

  function print(value = '', kind = 'line-out') {
    const line = document.createElement('div');
    line.className = kind;
    // Una línea vacía colapsa a 0 px; el espacio duro conserva la separación.
    line.textContent = value === '' ? '\u00a0' : value;
    appendNode(line);
    return line;
  }

  function safeHref(url) {
    return /^(https:\/\/|\.{1,2}\/|\/(?!\/))/i.test(String(url)) ? String(url) : null;
  }

  function printLink(label, href, external, cls) {
    const safe = safeHref(href);
    if (!safe) {
      print(label);
      return;
    }
    const row = document.createElement('div');
    row.className = 'line-out';
    const anchor = document.createElement('a');
    anchor.href = safe;
    anchor.textContent = label;
    anchor.className = cls || 'line-link';
    if (external) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    row.appendChild(anchor);
    appendNode(row);
  }

  let stateTimer = 0;
  function setState(text, resetAfterMs) {
    window.clearTimeout(stateTimer);
    state.textContent = text;
    const mood = /EJECUTANDO|QA/.test(text) ? 'busy' : /ERROR|DESCONOCIDO/.test(text) ? 'error' : /CAPA|ABRIENDO|COMPLETADO/.test(text) ? 'success' : 'idle';
    state.dataset.state = mood;
    const statusWrap = state.closest('.termbar-status');
    if (statusWrap) statusWrap.dataset.mood = mood;
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => { if (state.textContent !== 'EJECUTANDO…') setState('EN ESPERA'); }, 60000);
    if (resetAfterMs) stateTimer = window.setTimeout(() => { setState('LISTO'); }, resetAfterMs);
  }

  const L = (lines, kind) => lines.map((text) => ({ text, kind }));

  // Un manejador devuelve texto, objetos o promesas con esta forma:
  //   'texto'                         línea normal
  //   { text, kind }                  línea con clase CSS
  //   { link, label, external, cls }  enlace pulsable
  //   { navigate, label }             enlace y cambio de página tras una pausa
  //   { clear: true }                 limpia la terminal
  //   { status }                      estado transitorio en la barra
  //   { state, flash }                estado final de la barra
  const unavailable = 'No expuesto por el navegador';

  function matchMediaValue(query) {
    try { return !!(window.matchMedia && window.matchMedia(query).matches); } catch (error) { return false; }
  }

  function formatBytes(value) {
    if (!Number.isFinite(value) || value < 0) return unavailable;
    if (value < 1024) return value + ' B';
    const units = ['KB', 'MB', 'GB', 'TB'];
    let amount = value / 1024;
    let unit = 0;
    while (amount >= 1024 && unit < units.length - 1) { amount /= 1024; unit += 1; }
    return amount.toFixed(amount >= 100 ? 0 : 1) + ' ' + units[unit];
  }

  function formatDuration(milliseconds) {
    const seconds = Math.max(0, Math.floor(milliseconds / 1000));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = seconds % 60;
    if (hours) return hours + ' h ' + minutes + ' min';
    if (minutes) return minutes + ' min ' + rest + ' s';
    return rest + ' s';
  }

  function parseBrowser(ua, uaData, hints) {
    const brands = (hints && hints.fullVersionList) || (uaData && uaData.brands) || [];
    const brand = brands.find((entry) => entry && /Microsoft Edge|Opera|Google Chrome/i.test(entry.brand || '')) ||
      brands.find((entry) => entry && !/not.?a.?brand|chromium/i.test(entry.brand || '')) ||
      brands.find((entry) => entry && !/not.?a.?brand/i.test(entry.brand || ''));
    if (brand && brand.brand) {
      const name = /Microsoft Edge/i.test(brand.brand) ? 'Microsoft Edge' :
        /Opera/i.test(brand.brand) ? 'Opera' :
        /Google Chrome/i.test(brand.brand) ? 'Chrome' :
        /Chromium/i.test(brand.brand) ? 'Chromium' : brand.brand;
      const version = (hints && hints.uaFullVersion) || brand.version || unavailable;
      return { name, version };
    }
    const patterns = [
      ['Microsoft Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/i],
      ['Opera', /(?:OPR|OPiOS)\/([\d.]+)/i],
      ['Samsung Internet', /SamsungBrowser\/([\d.]+)/i],
      ['Chrome', /(?:CriOS|Chrome)\/([\d.]+)/i],
      ['Firefox', /(?:FxiOS|Firefox)\/([\d.]+)/i],
      ['Safari', /Version\/([\d.]+).*Safari/i],
      ['Safari / WebKit', /AppleWebKit\/([\d.]+)/i]
    ];
    for (const [name, pattern] of patterns) {
      const match = ua.match(pattern);
      if (match) return { name, version: match[1] + (name === 'Safari / WebKit' ? ' (WebKit)' : '') };
    }
    return { name: 'Navegador no identificado', version: unavailable };
  }

  function parsePlatform(ua, uaData, hints) {
    const hinted = (hints && hints.platform) || (uaData && uaData.platform);
    let name = hinted || 'No identificado';
    let version = (hints && hints.platformVersion) || '';
    if (!hinted) {
      if (/iPhone|iPad|iPod/i.test(ua)) name = 'iOS / iPadOS';
      else if (/Android/i.test(ua)) name = 'Android';
      else if (/Windows NT/i.test(ua)) name = 'Windows';
      else if (/Mac OS X/i.test(ua)) name = 'macOS';
      else if (/Linux/i.test(ua)) name = 'Linux';
    }
    const patterns = [
      [/iPhone OS ([\d_]+)/i, 'iOS / iPadOS'],
      [/CPU OS ([\d_]+)/i, 'iOS / iPadOS'],
      [/Android ([\d.]+)/i, 'Android'],
      [/Windows NT ([\d.]+)/i, 'Windows'],
      [/Mac OS X ([\d_]+)/i, 'macOS']
    ];
    if (!version) {
      const found = patterns.find(([pattern, label]) => label === name && pattern.test(ua));
      if (found) {
        const match = ua.match(found[0]);
        if (match) version = match[1].replace(/_/g, '.');
      }
    }
    if (name === 'Windows' && version) {
      const map = { '10.0': '10 / 11 (NT 10.0)' };
      version = map[version] || version;
    }
    return { name, version: version || unavailable };
  }

  function readGraphics() {
    const canvas = document.createElement('canvas');
    let gl = null;
    let version = 'No disponible';
    try {
      gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
      if (gl) version = 'WebGL 2';
      else {
        gl = canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
          canvas.getContext('experimental-webgl');
        if (gl) version = 'WebGL 1';
      }
      if (!gl) return { version, vendor: unavailable, renderer: unavailable, debug: false };
      let vendor = '';
      let renderer = '';
      let debug = false;
      try {
        const extension = gl.getExtension('WEBGL_debug_renderer_info');
        if (extension) {
          vendor = String(gl.getParameter(extension.UNMASKED_VENDOR_WEBGL) || '');
          renderer = String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) || '');
          debug = true;
        }
      } catch (error) { /* El navegador puede ocultar datos de GPU. */ }
      if (!vendor) {
        try { vendor = String(gl.getParameter(gl.VENDOR) || ''); } catch (error) { /* noop */ }
      }
      if (!renderer) {
        try { renderer = String(gl.getParameter(gl.RENDERER) || ''); } catch (error) { /* noop */ }
      }
      const result = {
        version,
        vendor: vendor || 'Enmascarado / no expuesto',
        renderer: renderer || 'Enmascarado / no expuesto',
        debug
      };
      try {
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      } catch (error) { /* Contexto temporal. */ }
      return result;
    } catch (error) {
      return { version: 'Bloqueado por el navegador', vendor: unavailable, renderer: unavailable, debug: false };
    }
  }

  async function readStorage() {
    const nav = window.navigator || {};
    const info = {
      usage: unavailable,
      quota: unavailable,
      persisted: unavailable,
      localStorage: 'No disponible',
      indexedDB: !!window.indexedDB,
      cookies: nav.cookieEnabled === true ? 'Habilitadas' : nav.cookieEnabled === false ? 'Deshabilitadas' : unavailable,
      cache: !!window.caches,
      serviceWorker: !!(nav.serviceWorker),
      serviceWorkerControl: nav.serviceWorker && nav.serviceWorker.controller ? 'Controlado por SW' : (nav.serviceWorker ? 'API disponible · sin controlador' : unavailable)
    };
    try {
      const storage = window.localStorage;
      const key = '__xlf_neofetch_probe__';
      storage.setItem(key, '1');
      storage.removeItem(key);
      info.localStorage = 'Disponible';
    } catch (error) {
      info.localStorage = 'Bloqueado / no disponible';
    }
    if (nav.storage) {
      try {
        const estimate = typeof nav.storage.estimate === 'function' ? await nav.storage.estimate() : null;
        if (estimate) {
          info.usage = Number.isFinite(estimate.usage) ? formatBytes(estimate.usage) : unavailable;
          info.quota = Number.isFinite(estimate.quota) ? formatBytes(estimate.quota) : unavailable;
        }
      } catch (error) { info.usage = 'Consulta bloqueada'; }
      try {
        if (typeof nav.storage.persisted === 'function') {
          info.persisted = (await nav.storage.persisted()) ? 'Persistente' : 'No persistente';
        }
      } catch (error) { info.persisted = unavailable; }
    }
    return info;
  }

  async function readBattery() {
    const nav = window.navigator || {};
    if (typeof nav.getBattery !== 'function') return unavailable;
    try {
      const battery = await nav.getBattery();
      const level = Math.round(Number(battery.level) * 100);
      return (Number.isFinite(level) ? level + '%' : unavailable) +
        (battery.charging === true ? ' · cargando' : battery.charging === false ? ' · batería' : '');
    } catch (error) {
      return 'API disponible · acceso bloqueado';
    }
  }

  async function collectNeofetch() {
    const nav = window.navigator || {};
    const ua = String(nav.userAgent || unavailable);
    const uaData = nav.userAgentData || null;
    let hints = {};
    if (uaData && typeof uaData.getHighEntropyValues === 'function') {
      try {
        hints = await uaData.getHighEntropyValues([
          'architecture', 'bitness', 'model', 'platformVersion',
          'uaFullVersion', 'fullVersionList', 'wow64'
        ]);
      } catch (error) { hints = {}; }
    }

    const browser = parseBrowser(ua, uaData, hints);
    const platform = parsePlatform(ua, uaData, hints);
    const graphics = readGraphics();
    const [storage, battery] = await Promise.all([readStorage(), readBattery()]);
    const screenInfo = window.screen || {};
    const visual = window.visualViewport || null;
    const dpr = Number(window.devicePixelRatio || 1);
    const screenWidth = Number(screenInfo.width || 0);
    const screenHeight = Number(screenInfo.height || 0);
    const layoutWidth = Math.round(document.documentElement.clientWidth || window.innerWidth || 0);
    const layoutHeight = Math.round(window.innerHeight || 0);
    const visualWidth = visual ? Math.round(visual.width) : layoutWidth;
    const visualHeight = visual ? Math.round(visual.height) : layoutHeight;
    const connection = nav.connection || nav.mozConnection || nav.webkitConnection || null;
    const jsMemory = window.performance && window.performance.memory ? window.performance.memory : null;
    const navigation = window.performance && typeof window.performance.getEntriesByType === 'function'
      ? window.performance.getEntriesByType('navigation')[0] : null;
    const orientation = screenInfo.orientation && screenInfo.orientation.type
      ? screenInfo.orientation.type
      : (matchMediaValue('(orientation: portrait)') ? 'portrait' : 'landscape');
    let timezone = unavailable;
    try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || timezone; } catch (error) { /* Intl opcional. */ }
    const languages = Array.isArray(nav.languages) && nav.languages.length
      ? nav.languages.slice(0, 5).join(', ') : (nav.language || unavailable);
    const device = hints.model || (/iPhone/i.test(ua) ? 'Modelo no expuesto por Safari' :
      /iPad/i.test(ua) ? 'iPad · modelo no expuesto' :
      /Android/i.test(ua) ? 'Android · modelo no expuesto' :
      /Windows|Mac OS|Linux/i.test(ua) ? 'Equipo de escritorio · modelo no expuesto' : unavailable);
    const architecture = hints.architecture
      ? hints.architecture + (hints.bitness ? ' · ' + hints.bitness + '-bit' : '')
      : unavailable;
    const memory = Number.isFinite(nav.deviceMemory)
      ? '≈ ' + nav.deviceMemory + ' GB (estimación del navegador)' : unavailable;
    const cpu = Number.isFinite(nav.hardwareConcurrency)
      ? String(nav.hardwareConcurrency) + ' hilos lógicos (valor reportado)' : unavailable;
    const estimatedPixels = screenWidth && screenHeight && dpr
      ? Math.round(screenWidth * dpr) + ' × ' + Math.round(screenHeight * dpr) + ' px aprox.' : unavailable;
    const localNow = new Date();
    const sessionUptime = formatDuration(Date.now() - startedAt);
    const loadTime = navigation && Number.isFinite(navigation.loadEventEnd) && navigation.loadEventEnd > 0
      ? Math.round(navigation.loadEventEnd - navigation.startTime) + ' ms' : unavailable;
    const effectiveType = connection && connection.effectiveType ? connection.effectiveType.toUpperCase() : unavailable;
    const downlink = connection && Number.isFinite(connection.downlink) ? connection.downlink + ' Mbps (estimado)' : unavailable;
    const rtt = connection && Number.isFinite(connection.rtt) ? connection.rtt + ' ms (estimado)' : unavailable;
    const saveData = connection && typeof connection.saveData === 'boolean'
      ? (connection.saveData ? 'Activado' : 'Desactivado') : unavailable;
    const memoryUsed = jsMemory && Number.isFinite(jsMemory.usedJSHeapSize)
      ? formatBytes(jsMemory.usedJSHeapSize) : unavailable;
    const memoryLimit = jsMemory && Number.isFinite(jsMemory.jsHeapSizeLimit)
      ? formatBytes(jsMemory.jsHeapSizeLimit) : unavailable;
    const uaBrands = (hints.fullVersionList || (uaData && uaData.brands) || [])
      .map((item) => item.brand + ' ' + item.version).join(' · ') || unavailable;
    const platformName = platform.name;
    const rows = [
      { title: 'SYSTEM', rows: [
        ['OS / PLATFORM', platformName, 'UA / Client Hints'],
        ['OS VERSION', platform.version, 'UA / Client Hints'],
        ['DEVICE MODEL', device, 'Client Hints / UA'],
        ['BROWSER', browser.name, 'User-Agent'],
        ['BROWSER VERSION', browser.version, 'User-Agent / Client Hints'],
        ['RENDER ENGINE', /(?:CriOS|FxiOS|EdgiOS|OPiOS)\//i.test(ua) ? 'WebKit (iOS browser)' : /(?:Chrome|Chromium|Edg|OPR)\//i.test(ua) ? 'Blink' : /AppleWebKit/i.test(ua) ? 'WebKit' : /Gecko\//i.test(ua) ? 'Gecko' : unavailable, 'User-Agent']
      ]},
      { title: 'HARDWARE', rows: [
        ['CPU THREADS', cpu, 'navigator.hardwareConcurrency'],
        ['DEVICE MEMORY', memory, 'navigator.deviceMemory'],
        ['ARCHITECTURE', architecture, 'User-Agent Client Hints'],
        ['TOUCH POINTS', Number.isFinite(nav.maxTouchPoints) ? String(nav.maxTouchPoints) : unavailable, 'navigator.maxTouchPoints'],
        ['BATTERY', battery, 'Battery Status API'],
        ['JS HEAP USED', memoryUsed, 'performance.memory'],
        ['JS HEAP LIMIT', memoryLimit, 'performance.memory']
      ]},
      { title: 'DISPLAY', rows: [
        ['SCREEN', screenWidth && screenHeight ? screenWidth + ' × ' + screenHeight + ' CSS px' : unavailable, 'screen.width / height'],
        ['EST. PIXELS', estimatedPixels, 'screen × devicePixelRatio'],
        ['VIEWPORT', layoutWidth + ' × ' + layoutHeight + ' CSS px', 'document / window'],
        ['VISUAL VIEWPORT', visualWidth + ' × ' + visualHeight + ' px' + (visual ? ' · escala ' + Number(visual.scale || 1).toFixed(2) : ''), 'visualViewport'],
        ['PIXEL RATIO', dpr + '×', 'window.devicePixelRatio'],
        ['COLOR DEPTH', Number.isFinite(screenInfo.colorDepth) ? screenInfo.colorDepth + '-bit' : unavailable, 'screen.colorDepth'],
        ['ORIENTATION', orientation, 'screen.orientation / media query'],
        ['COLOR SCHEME', matchMediaValue('(prefers-color-scheme: dark)') ? 'Dark' : 'Light', 'prefers-color-scheme']
      ]},
      { title: 'GRAPHICS', rows: [
        ['WEBGL', graphics.version, 'Canvas API'],
        ['GPU VENDOR', graphics.vendor, graphics.debug ? 'WEBGL_debug_renderer_info' : 'WebGL masked info'],
        ['GPU RENDERER', graphics.renderer, graphics.debug ? 'WEBGL_debug_renderer_info' : 'WebGL masked info'],
        ['WEBGPU', nav.gpu ? 'API disponible · adaptador no consultado' : unavailable, 'navigator.gpu']
      ]},
      { title: 'NETWORK', rows: [
        ['CONNECTIVITY', nav.onLine === false ? 'OFFLINE (browser hint)' : 'ONLINE (browser hint)', 'navigator.onLine'],
        ['EFFECTIVE TYPE', effectiveType, 'Network Information API'],
        ['DOWNLINK', downlink, 'Network Information API'],
        ['ROUND TRIP', rtt, 'Network Information API'],
        ['DATA SAVER', saveData, 'Network Information API']
      ]},
      { title: 'STORAGE', rows: [
        ['ORIGIN USAGE', storage.usage, 'Storage Estimate API'],
        ['ORIGIN QUOTA', storage.quota, 'Storage Estimate API'],
        ['PERSISTENCE', storage.persisted, 'StorageManager.persisted'],
        ['LOCAL STORAGE', storage.localStorage, 'Web Storage API'],
        ['INDEXED DB', storage.indexedDB ? 'Disponible' : 'No disponible', 'IndexedDB'],
        ['SERVICE WORKER', storage.serviceWorker ? 'API disponible' : unavailable, 'Service Worker API'],
        ['SW CONTROL', storage.serviceWorkerControl, 'navigator.serviceWorker.controller'],
        ['COOKIES', storage.cookies, 'navigator.cookieEnabled'],
        ['CACHE API', storage.cache ? 'Disponible' : unavailable, 'Cache API']
      ]},
      { title: 'RUNTIME & LOCALE', rows: [
        ['LANGUAGE', nav.language || unavailable, 'navigator.language'],
        ['LANGUAGES', languages, 'navigator.languages'],
        ['TIME ZONE', timezone, 'Intl.DateTimeFormat'],
        ['LOCAL TIME', localNow.toLocaleString(), 'Date / Intl'],
        ['SESSION UPTIME', sessionUptime, 'performance.now / Date.now'],
        ['PAGE LOAD', loadTime, 'Performance Navigation Timing'],
        ['NETWORK MODE', connection && connection.type ? connection.type : unavailable, 'Network Information API'],
        ['PWA MODE', (nav.standalone || matchMediaValue('(display-mode: standalone)')) ? 'Standalone' : 'Browser tab', 'display-mode / navigator.standalone']
      ]}
    ];

    const capabilities = [
      ['WebAssembly', typeof WebAssembly !== 'undefined'],
      ['Web Workers', typeof window.Worker === 'function'],
      ['Service Worker', !!nav.serviceWorker],
      ['WebSocket', typeof window.WebSocket === 'function'],
      ['WebRTC', !!(window.RTCPeerConnection || window.webkitRTCPeerConnection)],
      ['Clipboard', !!(nav.clipboard && nav.clipboard.writeText)],
      ['Geolocation API', !!nav.geolocation],
      ['WebGL 2', graphics.version === 'WebGL 2'],
      ['WebGPU API', !!nav.gpu],
      ['User-Agent Client Hints', !!uaData],
      ['Battery Status API', typeof nav.getBattery === 'function'],
      ['Storage Estimate API', !!(nav.storage && nav.storage.estimate)],
      ['Vibration API', typeof nav.vibrate === 'function'],
      ['Media Devices', !!(nav.mediaDevices && nav.mediaDevices.enumerateDevices)],
      ['Touch Input', Number(nav.maxTouchPoints || 0) > 0]
    ];
    const raw = {
      userAgent: ua,
      platform: nav.platform || unavailable,
      vendor: nav.vendor || unavailable,
      product: nav.product || unavailable,
      productSub: nav.productSub || unavailable,
      userAgentBrands: uaBrands,
      architecture,
      platformVersion: (hints && hints.platformVersion) || unavailable,
      modelHint: (hints && hints.model) || unavailable,
      maxTouchPoints: Number.isFinite(nav.maxTouchPoints) ? nav.maxTouchPoints : unavailable,
      hardwareConcurrency: Number.isFinite(nav.hardwareConcurrency) ? nav.hardwareConcurrency : unavailable,
      deviceMemoryGiB: Number.isFinite(nav.deviceMemory) ? nav.deviceMemory : unavailable,
      webglDebugRendererInfo: graphics.debug ? 'exposed' : 'masked / blocked',
      screenAvailable: screenInfo.availWidth && screenInfo.availHeight ? screenInfo.availWidth + ' × ' + screenInfo.availHeight : unavailable,
      orientationAngle: screenInfo.orientation && Number.isFinite(screenInfo.orientation.angle) ? screenInfo.orientation.angle + '°' : unavailable,
      connection: connection ? JSON.stringify({
        type: connection.type || null,
        effectiveType: connection.effectiveType || null,
        downlink: Number.isFinite(connection.downlink) ? connection.downlink : null,
        rtt: Number.isFinite(connection.rtt) ? connection.rtt : null,
        saveData: typeof connection.saveData === 'boolean' ? connection.saveData : null
      }) : unavailable,
      jsHeap: jsMemory ? JSON.stringify({
        used: formatBytes(jsMemory.usedJSHeapSize),
        total: formatBytes(jsMemory.totalJSHeapSize),
        limit: formatBytes(jsMemory.jsHeapSizeLimit)
      }) : unavailable,
      capabilities: capabilities.map(([name, available]) => name + ': ' + (available ? 'available' : 'not exposed')).join('\n')
    };
    return { rows, capabilities, raw, compact: [
      rows[0], rows[1], rows[2], rows[3]
    ] };
  }

  function buildReportText(snapshot) {
    const lines = ['xLFr4n // WEB SYSTEM REPORT', ''];
    snapshot.rows.forEach((group) => {
      lines.push('[' + group.title + ']');
      group.rows.forEach(([key, value, source]) => lines.push(key + ': ' + value + ' [' + source + ']'));
      lines.push('');
    });
    lines.push('[CAPABILITIES]', snapshot.capabilities.map(([name, available]) => name + ': ' + (available ? 'available' : 'not exposed')).join(' · '));
    lines.push('', '[RAW USER AGENT]', snapshot.raw.userAgent);
    return lines.join('\n');
  }

  function buildNeofetchSection(group) {
    const section = document.createElement('section');
    section.className = 'nf-section';
    const title = document.createElement('h4');
    title.className = 'nf-section-title';
    title.textContent = group.title;
    const list = document.createElement('dl');
    list.className = 'nf-rows';
    group.rows.forEach(([key, value, source]) => {
      const row = document.createElement('div');
      row.className = 'nf-row';
      const dt = document.createElement('dt');
      dt.textContent = key;
      dt.title = source;
      const dd = document.createElement('dd');
      dd.textContent = value;
      dd.title = source + ': ' + value;
      row.append(dt, dd);
      list.appendChild(row);
    });
    section.append(title, list);
    return section;
  }

  async function buildNeofetchCard(options = {}) {
    const snapshot = await collectNeofetch();
    const full = !!options.full;
    const compact = !!options.compact;
    const card = document.createElement('section');
    card.className = 'neofetch-card nf-card';
    card.setAttribute('aria-label', 'Informe real de capacidades y entorno del navegador');

    const head = document.createElement('div');
    head.className = 'nf-head';
    const brand = document.createElement('div');
    brand.className = 'nf-brand';
    const logo = document.createElement('img');
    logo.className = 'nf-logo';
    logo.src = '../assets/logo.svg';
    logo.alt = 'Robot oficial y wordmark xLFr4n';
    logo.width = 640;
    logo.height = 180;
    logo.decoding = 'async';
    brand.appendChild(logo);
    const heading = document.createElement('div');
    heading.className = 'nf-heading';
    const eyebrow = document.createElement('span');
    eyebrow.className = 'nf-eyebrow';
    eyebrow.textContent = 'NEOFETCH / BROWSER-REPORTED';
    const title = document.createElement('strong');
    title.textContent = 'SYSTEM INFORMATION';
    const stamp = document.createElement('span');
    stamp.className = 'nf-stamp';
    stamp.textContent = new Date().toLocaleString();
    heading.append(eyebrow, title, stamp);
    head.append(brand, heading);

    const facts = document.createElement('div');
    facts.className = 'nf-facts';
    const groups = compact ? snapshot.compact : snapshot.rows;
    groups.forEach((group) => facts.appendChild(buildNeofetchSection(group)));

    const capabilities = document.createElement('details');
    capabilities.className = 'nf-details';
    capabilities.open = full;
    const capabilitySummary = document.createElement('summary');
    capabilitySummary.textContent = 'CAPACIDADES Y APIs DEL NAVEGADOR';
    const capabilityGrid = document.createElement('div');
    capabilityGrid.className = 'nf-capabilities';
    snapshot.capabilities.forEach(([name, available]) => {
      const item = document.createElement('span');
      item.className = 'nf-capability ' + (available ? 'is-available' : 'is-hidden');
      const marker = document.createElement('i');
      marker.setAttribute('aria-hidden', 'true');
      const label = document.createElement('b');
      label.textContent = name;
      const value = document.createElement('small');
      value.textContent = available ? 'AVAILABLE' : 'NOT EXPOSED';
      item.append(marker, label, value);
      capabilityGrid.appendChild(item);
    });
    capabilities.append(capabilitySummary, capabilityGrid);

    const raw = document.createElement('details');
    raw.className = 'nf-details nf-raw';
    raw.open = full;
    const rawSummary = document.createElement('summary');
    rawSummary.textContent = 'DATOS BRUTOS / USER AGENT / CLIENT HINTS';
    const rawList = document.createElement('dl');
    rawList.className = 'nf-raw-list';
    Object.entries(snapshot.raw).forEach(([key, value]) => {
      const row = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = key.replace(/([A-Z])/g, ' $1').toUpperCase();
      const dd = document.createElement('dd');
      dd.textContent = String(value);
      row.append(dt, dd);
      rawList.appendChild(row);
    });
    raw.append(rawSummary, rawList);

    const tools = document.createElement('div');
    tools.className = 'nf-tools';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'nf-tool';
    copy.textContent = 'COPIAR INFORME';
    const refresh = document.createElement('button');
    refresh.type = 'button';
    refresh.className = 'nf-tool nf-tool--primary';
    refresh.textContent = 'REESCANEAR';
    const status = document.createElement('span');
    status.className = 'nf-tool-status';
    status.setAttribute('role', 'status');
    tools.append(copy, refresh, status);

    const note = document.createElement('p');
    note.className = 'nf-note';
    note.textContent = 'Los valores proceden de APIs del navegador y pueden estar limitados por iOS, privacidad o permisos. “No expuesto” significa que el navegador no entrega ese dato; no se sustituye por una suposición.';
    card.append(head, facts, capabilities, raw, tools, note);

    copy.addEventListener('click', () => {
      const text = buildReportText(snapshot);
      if (!window.navigator.clipboard || typeof window.navigator.clipboard.writeText !== 'function') {
        status.textContent = 'PORTAPAPELES NO EXPUESTO';
        return;
      }
      let pendingCopy;
      try { pendingCopy = window.navigator.clipboard.writeText(text); }
      catch (error) { status.textContent = 'NO SE PUDO COPIAR'; return; }
      Promise.resolve(pendingCopy).then(() => {
        status.textContent = 'INFORME COPIADO';
        copy.textContent = 'COPIADO ✓';
      }).catch(() => { status.textContent = 'PERMISO DE COPIA BLOQUEADO'; });
    });

    refresh.addEventListener('click', async () => {
      refresh.disabled = true;
      refresh.textContent = 'LEYENDO…';
      try {
        const replacement = await buildNeofetchCard(options);
        if (card.parentNode) card.replaceWith(replacement);
        else appendNode(replacement);
      } catch (error) {
        refresh.disabled = false;
        refresh.textContent = 'REINTENTAR';
        status.textContent = 'FALLO AL CONSULTAR EL ENTORNO';
      }
    });

    return card;
  }

  async function emit(items, ctx) {
    const resolved = await items;
    if (resolved === undefined || resolved === null) return;
    const list = Array.isArray(resolved) ? resolved : [resolved];
    for (const item of list) {
      if (typeof item === 'string') {
        print(item);
      } else if (Array.isArray(item) || (item && typeof item.then === 'function')) {
        await emit(item, ctx);
      } else if (item && item.widget === 'neofetch') {
        appendNode(await buildNeofetchCard(item));
      } else if (item && item.clear) {
        out.replaceChildren();
        ctx.clear = true;
      } else if (item && item.status) {
        setState(item.status);
      } else if (item && item.state) {
        ctx.state = item.state;
        ctx.flash = !!item.flash;
      } else if (item && item.navigate) {
        printLink((item.label || 'Abrir') + ' → ' + item.navigate, item.navigate, false);
        ctx.state = 'ABRIENDO…';
        window.setTimeout(() => { window.location.href = item.navigate; }, NAV_DELAY_MS);
      } else if (item && item.link) {
        printLink(item.label || item.link, item.link, !!item.external, item.cls);
      } else if (item && typeof item.text === 'string') {
        print(item.text, item.kind);
      }
    }
  }

  // ----------------------------------------------------------------- datos

  const cache = new Map();
  function normalizeProjectKey(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^xlfr4n[-_ ]/i, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function projectAliases(project) {
    return [project.id, project.name, project.slug, ...(Array.isArray(project.aliases) ? project.aliases : [])].filter(Boolean).map(normalizeProjectKey);
  }
  function projectDestination(project) {
    if (!project || typeof project.url !== 'string') return null;
    return project.url.startsWith('./') ? '/' + project.url.slice(2) : project.url;
  }
  function findProject(key) {
    const wanted = normalizeProjectKey(key);
    return Array.isArray(projectsCache) ? projectsCache.find((item) => projectAliases(item).includes(wanted)) || null : null;
  }
  function destinationNames() {
    const names = Object.keys(links);
    if (Array.isArray(projectsCache)) projectsCache.forEach((item) => names.push(...projectAliases(item)));
    return Array.from(new Set(names.filter(Boolean))).sort();
  }
  function getJson(path) {
    if (!cache.has(path)) {
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : 0;
      const request = fetch(path, controller ? { signal: controller.signal } : undefined)
        .then((response) => {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then((data) => {
          if (path === '../data/projects.json' && Array.isArray(data)) {
            projectsCache = data;
            refreshSuggestions();
          }
          return { ok: true, data };
        }, () => ({ ok: false, data: null }))
        .then((result) => {
          window.clearTimeout(timer);
          if (!result.ok) cache.delete(path); // un fallo no queda en caché: se reintenta
          return result;
        });
      cache.set(path, request);
    }
    return cache.get(path);
  }

  const asList = (result) => (result.ok && Array.isArray(result.data) ? result.data : null);
  const joinFields = (...parts) => parts.filter(Boolean).join(' — ');
  const readError = (file, openLink) => [
    { text: 'No se pudo leer ' + file + '. Vuelve a ejecutar el comando.', kind: 'line-error' },
    openLink,
    { state: 'ERROR', flash: true }
  ];

  function inventory() {
    const names = ['projects', 'evidence', 'timeline', 'writeups'];
    return Promise.all(names.map((name) => getJson('../data/' + name + '.json')))
      .then((results) => {
        const inv = {};
        names.forEach((name, index) => { inv[name] = asList(results[index]); });
        return inv;
      });
  }

  // ------------------------------------------------------------- historial

  let history = [];
  try {
    const saved = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) history = saved.filter((s) => typeof s === 'string').slice(-MAX_HISTORY);
  } catch (error) { /* sin almacenamiento: el historial vive solo en memoria */ }
  let historyIndex = history.length;
  let draft = '';

  function remember(value) {
    if (history[history.length - 1] !== value) history.push(value);
    history = history.slice(-MAX_HISTORY);
    historyIndex = history.length;
    try { window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch (error) { /* noop */ }
  }

  // -------------------------------------------------------------- Bildu8

  function bildu8(rest) {
    const action = rest.trim().toLowerCase();

    if (!action || action === 'help' || action === 'ayuda') {
      return L([
        '╔══ BILDU8 // COMITÉ DE CALIDAD NO OFICIAL ══╗',
        'UNIDAD: QA · HUMOR · CONTROL DE HUMO',
        'ESTADO: EN OBSERVACIÓN',
        '',
        '«¿Esto impresiona?»',
        'DICTAMEN: necesito más pruebas.',
        '',
        'ÓRDENES DISPONIBLES:',
        '  bildu8 auditoria    inventario de datos públicos',
        '  bildu8 roast        solicitar un dictamen sin filtros',
        '  bildu8 protocolo    consultar los principios del comité',
        '  bildu8 expediente   abrir el archivo de segunda revisión',
        '',
        'PISTA: secret → x → bildu8 expediente'
      ], 'line-bildu8-title');
    }

    if (action === 'auditoria' || action === 'audit') {
      return [
        { text: 'BILDU8 // LECTURA DEL INVENTARIO LOCAL', kind: 'line-bildu8-title' },
        { text: 'Consultando los catálogos JSON públicos…', kind: 'line-bildu8-muted' },
        { status: 'BILDU8 / QA' },
        inventory().then((inv) => {
          const count = (list) => (list ? String(list.length) : 'no disponible');
          const failed = Object.keys(inv).some((key) => !inv[key]);
          return [
            { text: 'PROYECTOS REGISTRADOS: ' + count(inv.projects), kind: 'line-bildu8' },
            { text: 'EVIDENCIAS INDEXADAS: ' + count(inv.evidence), kind: 'line-bildu8' },
            { text: 'HITOS EN TIMELINE: ' + count(inv.timeline), kind: 'line-bildu8' },
            { text: 'WRITEUPS PUBLICADOS: ' + count(inv.writeups), kind: 'line-bildu8' },
            {
              text: failed
                ? 'No ha sido posible leer uno o varios catálogos.'
                : 'DICTAMEN: inventario leído; no se ha ejecutado un test de seguridad.',
              kind: 'line-bildu8-verdict'
            },
            { text: 'Una cifra en un catálogo no demuestra por sí sola la calidad del contenido.', kind: 'line-bildu8-muted' }
          ];
        })
      ];
    }

    if (action === 'roast' || action === 'dictamen') {
      return L([
        'BILDU8 // DICTAMEN SIN FILTROS',
        '1. «Ya casi está» no es un criterio de aceptación.',
        '2. Un gradiente bonito no reemplaza una prueba.',
        '3. «En mi móvil funciona» requiere una segunda revisión.',
        '4. Un commit verde no convierte una idea en evidencia.',
        '',
        'VEREDICTO: aprobado para seguir trabajando.',
        'NO APROBADO para declarar la misión terminada.'
      ], 'line-bildu8-verdict');
    }

    if (action === 'protocolo' || action === 'protocol') {
      return L([
        'BILDU8 // PROTOCOLO DE CALIDAD',
        '01 / ALCANCE: saber qué se está comprobando.',
        '02 / EVIDENCIA: conservar una prueba reproducible.',
        '03 / REGRESIÓN: comprobar que lo anterior sigue funcionando.',
        '04 / PRIVACIDAD: no publicar secretos ni datos sensibles.',
        '05 / HONESTIDAD: separar lo verificado de lo que falta.',
        '',
        'REGLA DE ORO: la aprobación del comité nunca sustituye a los tests.'
      ], 'line-bildu8');
    }

    if (action === 'expediente' || action === 'dossier') {
      if (!bildu8State.secretUnlocked) {
        return L(['EXPEDIENTE CERRADO.', 'El comité requiere una autorización previa.', 'Pista: prueba secret.'], 'line-bildu8-verdict');
      }
      if (!bildu8State.secondReview) {
        return L(['PRIMERA CAPA AUTORIZADA.', 'Falta la segunda revisión.', 'Pista: ejecuta x y vuelve con bildu8 expediente.'], 'line-bildu8');
      }
      return L([
        '╔══ EXPEDIENTE INTERNO / B8-02 ══╗',
        'CLASIFICACIÓN: HUMOR TÉCNICO',
        '',
        'NOTA 01: el wordmark puede animarse; la navegación debe seguir siendo clara.',
        'NOTA 02: la interfaz es una puerta de entrada, no un sustituto de la documentación.',
        'NOTA 03: «me encanta» es una buena señal; «test superado» necesita pruebas.',
        '',
        'CONCLUSIÓN DEL COMITÉ:',
        'La misión no termina cuando impresiona.',
        'Termina cuando funciona, se puede comprobar y se puede explicar.',
        '',
        'FIRMA: BILDU8 · QA NO OFICIAL',
        'SELLO: APROBADO CON HUMOR / PENDIENTE DE TESTS REALES'
      ], 'line-bildu8-title').concat([
        { link: '../bildu8/', label: 'ABRIR ARCHIVO FUERA DE CATÁLOGO →', cls: 'line-bildu8-link' }
      ]);
    }

    return L([
      'ORDEN NO RECONOCIDA: ' + action.slice(0, 40),
      'Escribe bildu8 help para consultar las órdenes válidas.'
    ], 'line-bildu8-verdict');
  }

  // ------------------------------------------------------------- comandos

  // Abre una pestaña de forma síncrona (dentro del gesto del usuario, que es
  // lo que exige Safari) y devuelve además un enlace pulsable de respaldo.
  function openTarget(url) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return { link: url, label: 'abriendo → ' + url, external: /^https?:/i.test(url) };
  }

  const commands = Object.assign(Object.create(null), {
    help: () => [
      'comandos disponibles:',
      '  about       identidad y objetivo',
      '  whoami      quién es xLFr4n',
      '  neofetch    informe de sistema (--full / --compact)',
      '  labs        mapa de laboratorios',
      '  projects    lista de repositorios',
      '  stack       tecnologías exploradas',
      '  status      abrir el registro de proyectos',
      '  writeups    abrir las notas técnicas',
      '  evidence    listar fuentes verificables',
      '  timeline    últimos hitos y cronología',
      '  platforms   estado de HackerOne y Bugcrowd',
      '  htb         abrir perfil HTB',
      '  twitter     abrir perfil de X',
      '  contact     mostrar canales públicos',
      '  play        abrir MICRODOOM',
      '  github      abrir perfil de GitHub',
      '  open NAME   abrir un destino (sin nombre: lista)',
      '  echo TEXTO  repetir un texto',
      '  pwd / ls    ruta y contenido virtual',
      '  date        fecha y hora actuales',
      '  history     comandos anteriores',
      '  theme       alternar acento visual',
      '  clear       limpiar terminal',
      '  --          no todos los comandos aparecen en este índice'
    ],

    about: () => [
      'xLFr4n // personal technical laboratory',
      '',
      'Entender → Construir → Comprobar → Automatizar → Documentar.',
      'Pruebas antes que suposiciones. Reproducibilidad antes que magia.'
    ],

    whoami: () => ['xLFr4n', 'software · Linux · seguridad · análisis técnico · automatización'],

    neofetch: (rest) => {
      const args = rest.trim().toLowerCase().split(/\s+/).filter(Boolean);
      if (args.includes('--help') || args.includes('-h')) return [
        'neofetch · informe de hardware y capacidades expuestas por el navegador',
        '  neofetch             informe completo',
        '  neofetch --full      abre capacidades y datos brutos',
        '  neofetch --compact   resumen de sistema, hardware y pantalla',
        '  neofetch --refresh   vuelve a consultar las APIs',
        '  COPIAR INFORME      copia el snapshot desde la tarjeta'
      ];
      const allowed = new Set(['--full', '-a', '--compact', '--refresh']);
      const invalid = args.find((arg) => !allowed.has(arg));
      if (invalid) return ['opción no reconocida: ' + invalid, 'usa neofetch --help'];
      return { widget: 'neofetch', full: args.includes('--full') || args.includes('-a'), compact: args.includes('--compact'), refresh: args.includes('--refresh') };
    },

    labs: () => getJson('../data/projects.json').then((result) => {
      const items = asList(result);
      if (!items) return readError('data/projects.json', { link: '../proyectos/', label: 'Abrir registro de proyectos' });
      return items.map((item) => joinFields(String(item.category || 'LAB').toUpperCase(), item.name, item.status)).concat(['EXPERIMENTO  MICRODOOM', 'QA NO OFICIAL  Bildu8']);
    }),

    projects: () => getJson('../data/projects.json').then((result) => {
      const items = asList(result);
      const open = { link: '../proyectos/', label: 'Abrir registro → ../proyectos/' };
      if (!items) return readError('data/projects.json', open);
      if (!items.length) return ['Aún no hay proyectos registrados.', open];
      return items.map((item) => {
        const href = projectDestination(item);
        return href ? { link: href, label: joinFields(item.name, item.status) + ' ↗', external: href.startsWith('https://') } : joinFields(item.name, item.status, 'sin destino público');
      }).concat([open]);
    }),

    evidence: () => getJson('../data/evidence.json').then((result) => {
      const items = asList(result);
      const open = { link: '../evidencia/', label: 'Abrir evidencias → ../evidencia/' };
      if (!items) return readError('data/evidence.json', open);
      if (!items.length) return ['Aún no hay evidencias públicas registradas.', open];
      return items
        .map((item) => (item.url
          ? { link: item.url, label: joinFields(item.claim, item.url), external: /^https?:/i.test(item.url) }
          : String(item.claim || '')))
        .concat([open]);
    }),

    timeline: () => getJson('../data/timeline.json').then((result) => {
      const items = asList(result);
      const open = { link: '../timeline/', label: 'Abrir cronología → ../timeline/' };
      if (!items) return readError('data/timeline.json', open);
      if (!items.length) return ['Aún no hay hitos en la cronología.', open];
      return items.slice(0, 5).map((item) => joinFields(item.date, item.label)).concat([open]);
    }),

    htb: () => {
      const profile = openTarget(links.htb);
      return [
        profile,
        getJson('../data/htb.json').then((result) => {
          const data = result.ok && result.data && !Array.isArray(result.data) ? result.data : {};
          if (data.level && data.rank) {
            return ['Nivel ' + data.level + ' · ' + data.rank + (data.checked_at ? ' (verificado ' + data.checked_at + ')' : '')];
          }
          return ['El rango está en el perfil. Entra y míralo allí.'];
        })
      ];
    },

    platforms: () => getJson('../data/security-platforms.json').then((result) => {
      if (!result.ok || !result.data || Array.isArray(result.data)) {
        return ['No se pudo leer data/security-platforms.json. Vuelve a ejecutar el comando.'];
      }
      const data = result.data;
      return [
        'HackerOne: ' + ((data.hackerone && data.hackerone.profile_url) || 'perfil pendiente de configurar.'),
        'Bugcrowd: ' + ((data.bugcrowd && data.bugcrowd.profile_url) || 'perfil pendiente de configurar.')
      ];
    }),

    contact: () => getJson('../data/contact.json').then((result) => {
      if (!result.ok || !result.data || Array.isArray(result.data)) {
        return ['No se pudo leer data/contact.json.', 'Canales públicos: GitHub y correo.', { link: links.github, label: 'GitHub → ' + links.github, external: true }];
      }
      const data = result.data;
      return [
        'Email: ' + (data.email || 'no publicado'),
        'PGP: ' + (data.pgp || 'no publicada'),
        'GitHub: ' + (data.github || 'no publicado'),
        'X: ' + (data.x || 'no publicado'),
        'HTB: ' + (data.hackthebox || 'no publicado')
      ];
    }),

    stack: () => [
      'Linux · Bash · Python · JavaScript · TypeScript',
      'HTML · CSS · Git · GitHub · Next.js',
      'Las tecnologías listadas son herramientas utilizadas o exploradas, no certificaciones.'
    ],

    status: () => ['PROJECT REGISTER → ../proyectos/', { navigate: '../proyectos/', label: 'Abrir registro de proyectos' }],
    writeups: () => getJson('../data/writeups.json').then((result) => {
      const items = asList(result);
      const published = items ? items.filter((item) => item && (!item.status || item.status === 'published')) : null;
      if (!published) return readError('data/writeups.json', { link: '../writeups/', label: 'Abrir notas técnicas' });
      if (!published.length) return ['No hay notas publicadas en el catálogo.', { link: '../writeups/', label: 'Abrir notas técnicas' }];
      return published.map((item) => ({ link: item.url || ('../writeups/' + item.slug + '/'), label: joinFields(item.title || item.slug, item.category || 'nota') + ' ↗' })).concat([{ link: '../writeups/', label: 'Abrir todas las notas ↗' }]);
    }),
    play: () => ['MICRODOOM → ../play/', { navigate: '../play/', label: 'Abrir MICRODOOM' }],
    github: () => [openTarget(links.github)],
    twitter: () => [openTarget(links.twitter)],

    pwd: () => ['/home/xLFr4n/lab'],
    ls: () => [
      'README.md  BRAND.md  index.html',
      'proyectos/  evidencia/  writeups/  terminal/  play/  data/'
    ],

    date: () => {
      const now = new Date();
      try {
        return [now.toLocaleString('es-ES', { dateStyle: 'full', timeStyle: 'medium' })];
      } catch (error) {
        return [now.toString()];
      }
    },

    history: () => (history.length
      ? history.map((entry, index) => String(index + 1).padStart(3, ' ') + '  ' + entry)
      : ['historial vacío']),

    theme: (rest) => {
      const requested = rest.trim().toLowerCase();
      terminalTheme = requested === 'blue' || requested === 'azul' ? 'blue' : requested === 'amber' || requested === 'ambar' ? 'amber' : (terminalTheme === 'blue' ? 'amber' : 'blue');
      workbench.dataset.theme = terminalTheme;
      try { window.localStorage.setItem(THEME_KEY, terminalTheme); } catch (error) { /* noop */ }
      return ['Tema de terminal: ' + (terminalTheme === 'blue' ? 'azul' : 'ámbar'), 'Usa theme blue o theme amber para elegir.'];
    },

    clear: () => [{ clear: true }],

    echo: (rest) => [rest],

    open: (rest) => {
      const name = normalizeProjectKey(rest.trim());
      if (!name) return ['uso: open NOMBRE', 'destinos: ' + destinationNames().join(' · ')];
      if (Object.prototype.hasOwnProperty.call(links, name)) return [openTarget(links[name])];
      return getJson('../data/projects.json').then((result) => {
        const items = asList(result);
        const project = findProject(name);
        if (!items) return readError('data/projects.json', 'No se pudo resolver el destino sin el catálogo.');
        if (!project) return ['destino no reconocido: ' + name.slice(0, 40), 'destinos: ' + destinationNames().join(' · ')];
        const href = projectDestination(project);
        return href ? [{ link: href, label: 'Abrir ' + (project.name || project.id) + ' ↗', external: href.startsWith('https://') }] : ['El proyecto existe, pero no tiene un destino público configurado.'];
      });
    },

    secret: () => {
      bildu8State.secretUnlocked = true;
      return [
        '[ CAPA OCULTA ]',
        '',
        'El comité de calidad ha sido convocado.',
        'Canal interno autorizado para una segunda revisión.',
        'Prueba: bildu8 → x → bildu8 expediente',
        { state: 'CAPA 1 / ABIERTA' }
      ];
    },

    x: () => {
      if (bildu8State.secretUnlocked) {
        bildu8State.secondReview = true;
        return [
          '⚡ XLFR4N // THERE IS ALWAYS ANOTHER LAYER.',
          'Bildu8 ha autorizado la segunda revisión.',
          'Expediente disponible: bildu8 expediente',
          { state: 'CAPA 2 / ABIERTA' }
        ];
      }
      return [
        '⚡ XLFR4N // THERE IS ALWAYS ANOTHER LAYER.',
        'Bildu8 ha solicitado una segunda revisión.'
      ];
    },

    bildu8: (rest) => bildu8(rest),

    // Ocultos: no aparecen en help ni en el autocompletado.
    sudo: () => ['xLFr4n no figura en el archivo sudoers.', 'Este incidente se ha comunicado al comité Bildu8.'],
    rm: () => ['rm: operación denegada. Aquí se construye, no se borra.']
  });

  const visibleNames = Object.keys(commands).filter((name) => !HIDDEN.has(name)).sort();

  // ------------------------------------------------- sugerencias y TAB

  function distance(a, b) {
    let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
      const row = [i];
      for (let j = 1; j <= b.length; j += 1) {
        row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      previous = row;
    }
    return previous[b.length];
  }

  function closest(word) {
    const limit = word.length <= 3 ? 1 : 2;
    let best = null;
    let bestScore = limit + 1;
    visibleNames.forEach((name) => {
      const score = distance(word, name);
      if (score < bestScore) {
        best = name;
        bestScore = score;
      }
    });
    return best;
  }

  function unknown(word) {
    const shown = word.slice(0, 40);
    const guess = closest(word.toLowerCase());
    return [
      'comando no encontrado: ' + shown + ' — escribe help',
      guess ? '¿quisiste decir ' + guess + '?' : '',
      { state: 'DESCONOCIDO', flash: true }
    ].filter((item) => item !== '');
  }

  function candidates(value) {
    const text = value.replace(/^\s+/, '');
    const withArg = text.match(/^(\S+)\s+(\S*)$/);
    if (withArg) {
      const head = withArg[1].toLowerCase();
      const pool = head === 'open' ? destinationNames() : head === 'bildu8' ? BILDU8_ARGS : head === 'theme' ? ['blue', 'amber'] : head === 'neofetch' ? NEOFETCH_ARGS : null;
      if (!pool) return { head: '', token: '', list: [] };
      const token = withArg[2].toLowerCase();
      return { head: withArg[1] + ' ', token, list: pool.filter((name) => name.startsWith(token) && name !== token) };
    }
    if (!text || /\s/.test(text)) return { head: '', token: '', list: [] };
    const token = text.toLowerCase();
    return { head: '', token, list: visibleNames.filter((name) => name.startsWith(token) && name !== token) };
  }

  const completion = (head, name) => head + name + (!head && TAKES_ARGS.has(name) ? ' ' : '');

  const suggestBar = document.querySelector('#terminal-suggestions') || document.createElement('div');
  suggestBar.className = 'quick quick--suggest';
  suggestBar.setAttribute('role', 'group');
  suggestBar.setAttribute('aria-label', 'Sugerencias de comandos');
  suggestBar.hidden = true;
  const quickBar = document.querySelector('.quick--actions');
  if (!suggestBar.parentNode && quickBar && quickBar.parentNode) quickBar.parentNode.insertBefore(suggestBar, quickBar);
  else if (!suggestBar.parentNode && form.parentNode) form.parentNode.appendChild(suggestBar);

  function refreshSuggestions() {
    const { head, list } = candidates(input.value);
    suggestBar.replaceChildren();
    list.slice(0, 8).forEach((name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      // Evita que el botón le quite el foco al campo (y cierre el teclado en iOS).
      button.addEventListener('pointerdown', (event) => event.preventDefault());
      button.addEventListener('click', () => {
        input.value = completion(head, name);
        input.focus();
        refreshSuggestions();
      });
      suggestBar.appendChild(button);
    });
    suggestBar.hidden = list.length === 0;
  }

  let tabCycle = null;

  // ------------------------------------------------------------ ejecución

  let tail = Promise.resolve();
  let pending = 0;
  let lastState = { state: 'LISTO', flash: false };

  function run(raw) {
    const value = String(raw).trim().slice(0, MAX_INPUT);
    if (!value) return;
    remember(value);

    const first = value.split(/\s+/)[0];
    const rest = value.slice(first.length).trim();
    const lowered = first.toLowerCase();
    const name = ALIASES[lowered] || lowered;
    const handler = commands[name];

    // La parte síncrona del manejador (window.open) se ejecuta aquí, dentro
    // del gesto del usuario; la salida se imprime después, siempre en orden.
    let result;
    try {
      result = handler ? handler(rest) : unknown(first);
    } catch (error) {
      result = L(['error interno: ' + String((error && error.message) || error).slice(0, 80)], 'line-muted');
    }

    const ctx = { state: 'LISTO', flash: false, clear: false };
    pending += 1;
    setState('EJECUTANDO…');
    tail = tail
      .then(() => {
        const echo = print('$ ' + value, 'line-cmd');
        echo.dataset.cmd = value;
        echo.title = 'Tocar para reutilizar este comando';
        return emit(result, ctx);
      })
      .catch((error) => {
        print('error interno: ' + String((error && error.message) || error).slice(0, 80), 'line-muted');
      })
      .then(() => {
        if (!ctx.clear) print('', 'line-muted');
        lastState = { state: ctx.state, flash: ctx.flash };
        pending -= 1;
        if (pending === 0) setState(lastState.state, lastState.flash ? 800 : 0);
      });
  }

  // --------------------------------------------------------------- eventos

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    tabCycle = null;
    run(value);
    refreshSuggestions();
  });

  input.addEventListener('input', () => {
    tabCycle = null;
    refreshSuggestions();
  });

  document.querySelectorAll('[data-cmd]').forEach((button) => {
    button.addEventListener('click', () => {
      run(button.dataset.cmd);
      // En móvil no se enfoca el campo: abriría el teclado y taparía la salida.
      if (!isTouch) input.focus();
    });
  });

  out.addEventListener('click', (event) => {
    const target = event.target && event.target.closest ? event.target.closest('.line-cmd') : null;
    if (!target || !target.dataset.cmd) return;
    input.value = target.dataset.cmd;
    refreshSuggestions();
    if (!isTouch) input.focus();
  });

  function putCursorAtEnd() {
    const end = input.value.length;
    if (input.setSelectionRange) input.setSelectionRange(end, end);
  }

  input.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'l') {
      event.preventDefault();
      out.replaceChildren();
      setState('LISTO');
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (historyIndex === history.length) draft = input.value;
      historyIndex = Math.max(0, historyIndex - 1);
      input.value = history[historyIndex] || '';
      putCursorAtEnd();
      refreshSuggestions();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      historyIndex = Math.min(history.length, historyIndex + 1);
      input.value = historyIndex === history.length ? draft : history[historyIndex] || '';
      putCursorAtEnd();
      refreshSuggestions();
    } else if (event.key === 'Escape') {
      input.value = '';
      tabCycle = null;
      refreshSuggestions();
    } else if (event.key === 'Tab' && !event.shiftKey) {
      if (tabCycle) {
        event.preventDefault();
        print('OPCIONES: ' + tabCycle.list.join(' · '), 'line-muted');
        tabCycle.index = (tabCycle.index + 1) % tabCycle.list.length;
        input.value = completion(tabCycle.head, tabCycle.list[tabCycle.index]);
        putCursorAtEnd();
        return;
      }
      const { head, token, list } = candidates(input.value);
      // Sin coincidencias, TAB conserva su función normal (mover el foco).
      if (!list.length) return;
      event.preventDefault();
      if (list.length === 1) {
        input.value = completion(head, list[0]);
      } else {
        let prefix = list[0];
        list.forEach((name) => {
          while (!name.startsWith(prefix)) prefix = prefix.slice(0, -1);
        });
        if (prefix.length > token.length) {
          input.value = head + prefix;
        } else {
          tabCycle = { head, list, index: 0 };
          input.value = completion(head, list[0]);
        }
      }
      putCursorAtEnd();
      refreshSuggestions();
    }
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) setState('LISTO');
  });

  try {
    const savedTheme = window.localStorage.getItem(THEME_KEY);
    if (savedTheme === 'blue' || savedTheme === 'amber') terminalTheme = savedTheme;
  } catch (error) { /* noop */ }
  workbench.dataset.theme = terminalTheme;

  function startMatrixBackground() {
    const canvas = document.querySelector('#terminal-matrix');
    if (!canvas) return;
    const context = canvas.getContext && canvas.getContext('2d');
    if (!context) { canvas.hidden = true; return; }
    const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const glyphs = '01アカサタナハマヤラワ<>/{}[];$#';
    const fontSize = 14;
    const columnGap = 19;
    let width = 0;
    let height = 0;
    let density = 1;
    let columns = [];
    let frameId = 0;
    let lastFrame = 0;
    let running = false;

    function resize() {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      density = Math.min(1.35, Math.max(1, Number(window.devicePixelRatio || 1)));
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      context.setTransform(density, 0, 0, density, 0, 0);
      columns = Array.from({ length: Math.ceil(width / columnGap) }, () => ({
        y: Math.random() * height,
        speed: 0.55 + Math.random() * 1.05,
        opacity: 0.24 + Math.random() * 0.24,
        seed: Math.random()
      }));
      context.clearRect(0, 0, width, height);
    }

    function draw(now) {
      if (!running || document.hidden) { running = false; frameId = 0; return; }
      if (now - lastFrame < 52) { frameId = window.requestAnimationFrame(draw); return; }
      lastFrame = now;
      context.fillStyle = 'rgba(4, 9, 15, 0.17)';
      context.fillRect(0, 0, width, height);
      context.font = fontSize + 'px ui-monospace, SFMono-Regular, Menlo, monospace';
      context.textAlign = 'center';
      columns.forEach((column, index) => {
        const x = index * columnGap + columnGap / 2;
        const head = glyphs[Math.floor((column.seed + now * 0.0007) * glyphs.length) % glyphs.length];
        context.fillStyle = 'rgba(164, 255, 196, ' + Math.min(0.82, column.opacity + 0.28) + ')';
        context.fillText(head, x, column.y);
        for (let trail = 1; trail <= 7; trail += 1) {
          if (Math.random() > 0.88) continue;
          const glyph = glyphs[Math.floor(Math.random() * glyphs.length)];
          const alpha = Math.max(0.045, column.opacity * (1 - trail * 0.105));
          context.fillStyle = 'rgba(70, 207, 142, ' + alpha + ')';
          context.fillText(glyph, x, column.y - trail * 16);
        }
        if (index % 7 === 0) {
          context.fillStyle = 'rgba(97, 171, 235, 0.23)';
          context.fillRect(x - 1, column.y + 4, 2, 9);
        }
        column.y += column.speed * 1.7;
        if (column.y > height + 135) {
          column.y = -Math.random() * 240;
          column.speed = 0.55 + Math.random() * 1.05;
          column.opacity = 0.24 + Math.random() * 0.24;
          column.seed = Math.random();
        }
      });
      frameId = window.requestAnimationFrame(draw);
    }

    function stop() {
      running = false;
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
    function start() {
      if (motion && motion.matches) { canvas.hidden = true; stop(); return; }
      canvas.hidden = false;
      if (running || document.hidden) return;
      running = true;
      frameId = window.requestAnimationFrame(draw);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    if (motion && motion.addEventListener) motion.addEventListener('change', () => motion.matches ? stop() : start());
    else if (motion && motion.addListener) motion.addListener(() => motion.matches ? stop() : start());
    start();
  }

  function syncVisualViewport() {
    if (!window.visualViewport) return;
    const height = Math.round(window.visualViewport.height);
    document.documentElement.style.setProperty('--terminal-visual-height', height + 'px');
    document.documentElement.classList.toggle('terminal-keyboard-open', height < window.innerHeight - 120);
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncVisualViewport, { passive: true });
    window.visualViewport.addEventListener('scroll', syncVisualViewport, { passive: true });
    syncVisualViewport();
  }

  let deepCommand = '';
  try { deepCommand = decodeURIComponent(window.location.hash.slice(1)).trim(); } catch (error) { deepCommand = ''; }
  if (deepCommand && /^[a-z][a-z0-9_-]{0,30}$/i.test(deepCommand)) {
    window.setTimeout(() => { if (commands[deepCommand.toLowerCase()]) run(deepCommand); }, 100);
  }

  startMatrixBackground();

  const whenIdle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn) : window.setTimeout(fn, 1200));
  whenIdle(() => {
    ['projects', 'evidence', 'timeline', 'writeups'].forEach((name) => getJson('../data/' + name + '.json'));
  });

  print('xLFr4n terminal del laboratorio personal');
  print('escribe help para explorar · no se ejecutan comandos del sistema', 'line-muted');
  print('');
})();