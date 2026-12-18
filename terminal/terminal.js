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
    github: 'https://github.com/xlfr4n', contact: '/#contacto'
  });

  const ALIASES = Object.assign(Object.create(null), {
    ayuda: 'help',
    proyectos: 'projects',
    contacto: 'contact',
    evidencia: 'evidence',
    limpiar: 'clear'
  });

  const HIDDEN = new Set(['sudo', 'rm', 'secret', 'x', 'bildu8']);
  const TAKES_ARGS = new Set(['open', 'echo', 'bildu8', 'theme']);
  const BILDU8_ARGS = ['help', 'auditoria', 'roast', 'protocolo', 'expediente'];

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
  function detectEnvironment() {
    const nav = window.navigator || {};
    const ua = String(nav.userAgent || '');
    const touchMac = /Macintosh/i.test(ua) && Number(nav.maxTouchPoints || 0) > 1;
    const device = /iPhone/i.test(ua) ? 'iPhone' : (/iPad/i.test(ua) || touchMac) ? 'iPad' : /Android/i.test(ua) ? 'Android device' : /Windows/i.test(ua) ? 'PC' : /Macintosh|Mac OS/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux device' : 'Browser device';
    const platform = /iPhone|iPad|iPod/i.test(ua) || touchMac ? 'iOS / iPadOS' :
      /Android/i.test(ua) ? 'Android' :
      /Windows NT/i.test(ua) ? 'Windows' :
      /Mac OS X/i.test(ua) ? 'macOS' :
      /Linux/i.test(ua) ? 'Linux' : (nav.platform || 'No identificado');
    const browser = /EdgiOS|Edg\//i.test(ua) ? 'Microsoft Edge' :
      /CriOS/i.test(ua) ? 'Chrome' :
      /FxiOS|Firefox/i.test(ua) ? 'Firefox' :
      /OPiOS|OPR\//i.test(ua) ? 'Opera' :
      /SamsungBrowser/i.test(ua) ? 'Samsung Internet' :
      /Chrome\//i.test(ua) ? 'Chrome / Chromium' :
      /Safari\//i.test(ua) ? 'Safari / WebKit' : 'Navegador no identificado';
    const viewport = Math.round(document.documentElement.clientWidth) + ' × ' + Math.round(window.innerHeight) + ' px';
    const dpr = Number(window.devicePixelRatio || 1).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    let timezone = 'No disponible';
    try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || timezone; } catch (error) { /* API opcional */ }
    const duration = Math.max(0, Date.now() - startedAt);
    const totalSeconds = Math.floor(duration / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const session = hours ? hours + 'h ' + minutes + 'm' : minutes ? minutes + 'm ' + seconds + 's' : seconds + 's';
    return [
      ['HOST', window.location.host || 'local'],
      ['PLATFORM', platform + ' · ' + device],
      ['BROWSER', browser],
      ['VIEWPORT', viewport],
      ['PIXEL RATIO', dpr + '×'],
      ['LANGUAGE', nav.language || 'No disponible'],
      ['TIME ZONE', timezone],
      ['NETWORK HINT', nav.onLine === false ? 'OFFLINE' : 'ONLINE'],
      ['CPU THREADS', Number.isFinite(nav.hardwareConcurrency) ? String(nav.hardwareConcurrency) : 'No expuesto'],
      ['SESSION UPTIME', session]
    ];
  }

  function buildNeofetchCard() {
    const card = document.createElement('section');
    card.className = 'neofetch-card';
    card.setAttribute('aria-label', 'Resumen visual del entorno de ejecución');
    const header = document.createElement('div');
    header.className = 'neofetch-header';
    const identity = document.createElement('div');
    identity.className = 'neofetch-identity';
    const mark = document.createElement('pre');
    mark.className = 'neofetch-mark';
    mark.textContent = ['       ▲', '      ╱ ╲', '     ╱ ⚡ ╲', '    ╱_____╲'].join('\n');
    const wordmark = document.createElement('strong');
    wordmark.className = 'neofetch-wordmark';
    wordmark.textContent = 'xLFr4n';
    const subtitle = document.createElement('span');
    subtitle.className = 'neofetch-subtitle';
    subtitle.textContent = 'PERSONAL LAB / WEB RUNTIME';
    identity.append(mark, wordmark, subtitle);
    const heading = document.createElement('div');
    heading.className = 'neofetch-heading';
    const eyebrow = document.createElement('span');
    eyebrow.className = 'neofetch-eyebrow';
    eyebrow.textContent = 'SYSTEM SNAPSHOT';
    const title = document.createElement('strong');
    title.textContent = 'Entorno de ejecución';
    const timestamp = document.createElement('span');
    timestamp.className = 'neofetch-timestamp';
    timestamp.textContent = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    heading.append(eyebrow, title, timestamp);
    header.append(identity, heading);
    const divider = document.createElement('div');
    divider.className = 'neofetch-divider';
    const grid = document.createElement('div');
    grid.className = 'neofetch-grid';
    detectEnvironment().forEach(([label, value], index) => {
      const item = document.createElement('div');
      item.className = 'neofetch-item';
      const key = document.createElement('span');
      key.className = 'neofetch-key';
      key.textContent = label;
      const val = document.createElement('strong');
      val.className = 'neofetch-value';
      val.textContent = value;
      item.append(key, val);
      if (index < 2) item.classList.add('neofetch-item--wide');
      grid.appendChild(item);
    });
    const footer = document.createElement('div');
    footer.className = 'neofetch-footer';
    const signature = document.createElement('span');
    signature.textContent = 'READ ONLY · NO SYSTEM SHELL';
    const live = document.createElement('span');
    live.textContent = 'LIVE DATA / ' + new Date().toISOString().slice(0, 10);
    footer.append(signature, live);
    card.append(header, divider, grid, footer);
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
        appendNode(buildNeofetchCard());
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
      '  neofetch    resumen del laboratorio',
      '  labs        mapa de laboratorios',
      '  projects    lista de repositorios',
      '  stack       tecnologías exploradas',
      '  status      abrir el registro de proyectos',
      '  writeups    abrir las notas técnicas',
      '  evidence    listar fuentes verificables',
      '  timeline    últimos hitos y cronología',
      '  platforms   estado de HackerOne y Bugcrowd',
      '  htb         abrir perfil HTB',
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

    neofetch: () => ({ widget: 'neofetch' }),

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
          return ['Nivel y rango: pendientes de verificación.'];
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
        'GitHub: ' + (data.github || 'no publicado'),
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
      const pool = head === 'open' ? destinationNames() : head === 'bildu8' ? BILDU8_ARGS : head === 'theme' ? ['blue', 'amber'] : null;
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
    const fontSize = 13;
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
      density = Math.min(1.25, Math.max(1, Number(window.devicePixelRatio || 1)));
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      context.setTransform(density, 0, 0, density, 0, 0);
      columns = Array.from({ length: Math.ceil(width / 27) }, () => ({
        y: Math.random() * height * -1,
        speed: 0.35 + Math.random() * 0.9,
        opacity: 0.09 + Math.random() * 0.12
      }));
      context.clearRect(0, 0, width, height);
    }

    function draw(now) {
      if (!running || document.hidden) { running = false; frameId = 0; return; }
      if (now - lastFrame < 48) { frameId = window.requestAnimationFrame(draw); return; }
      lastFrame = now;
      context.clearRect(0, 0, width, height);
      context.font = fontSize + 'px ui-monospace, SFMono-Regular, Menlo, monospace';
      context.textAlign = 'center';
      columns.forEach((column, index) => {
        const x = index * 27 + 12;
        for (let trail = 0; trail < 4; trail += 1) {
          if (Math.random() > 0.72) continue;
          const glyph = glyphs[Math.floor(Math.random() * glyphs.length)];
          const alpha = column.opacity * (1 - trail * 0.19);
          context.fillStyle = Math.random() > 0.992 && trail === 0
            ? 'rgba(125, 190, 255, 0.32)'
            : 'rgba(91, 190, 139, ' + alpha + ')';
          context.fillText(glyph, x, column.y - trail * 15);
        }
        column.y += column.speed * 1.7;
        if (column.y > height + 80) {
          column.y = -Math.random() * height * 0.25;
          column.speed = 0.35 + Math.random() * 0.9;
          column.opacity = 0.09 + Math.random() * 0.12;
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