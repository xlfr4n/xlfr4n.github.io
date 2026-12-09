(() => {
  const out = document.querySelector('#out');
  const input = document.querySelector('#cmd');
  const form = document.querySelector('#termform');
  const state = document.querySelector('#state');
  if (!out || !input || !form || !state) return;

  const commands = {
    help: [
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
      '  timeline    abrir cronología de proyectos',
      '  platforms   estado de HackerOne y Bugcrowd',
      '  htb         abrir perfil HTB',
      '  contact     mostrar canales públicos',
      '  play        abrir MICRODOOM',
      '  github      abrir perfil de GitHub',
      '  open NAME   abrir un repositorio conocido',
      '  pwd / ls    ruta y contenido virtual',
      '  date        fecha del navegador',
      '  clear       limpiar terminal',
      '  secret      desbloquear una capa oculta',
      '  x           continuar la ruta oculta',
      '  bildu8 help abrir el manual del comité QA'
    ],
    about: [
      'xLFr4n // personal technical laboratory',
      '',
      'Entender → Construir → Comprobar → Automatizar → Documentar.',
      'Pruebas antes que suposiciones. Reproducibilidad antes que magia.'
    ],
    whoami: ['xLFr4n', 'software · Linux · seguridad · análisis técnico · automatización'],
    neofetch: [
      '       ⚡ xLFr4n',
      '       --------------------------------',
      '       SISTEMA   GitHub Pages',
      '       TERMINAL  xLFr4n-web',
      '       MÉTODO    CONSTRUIR / COMPROBAR',
      '       ENFOQUE   sistemas · análisis · desarrollo web',
      '                 OSINT · automatización · experimentos'
    ],
    labs: [
      'SISTEMAS       xLFr4n-Kali-BSPWM',
      'OSINT          xLFr4n-OSINT',
      'DATOS          xLFr4n-Habbo-Furni-Radar',
      'PRODUCTO       FMCP Labs',
      'EXPERIMENTO    MICRODOOM',
      'QA NO OFICIAL  Bildu8'
    ],
    projects: ['Cargando proyectos públicos desde data/projects.json…'],
    evidence: ['Cargando evidencias públicas desde data/evidence.json…'],
    htb: ['Perfil público HTB enlazado; nivel y rango pendientes de verificación.'],
    timeline: ['TIMELINE → ../timeline/'],
    platforms: ['HackerOne: perfil pendiente de configurar.', 'Bugcrowd: perfil pendiente de configurar.'],
    contact: ['Canales públicos: GitHub y correo.'],
    stack: [
      'Linux · Bash · Python · JavaScript · TypeScript',
      'HTML · CSS · Git · GitHub · Next.js',
      'Las tecnologías listadas son herramientas utilizadas o exploradas, no certificaciones.'
    ],
    status: ['PROJECT REGISTER → ../proyectos/'],
    writeups: ['FIELD NOTES → ../writeups/', 'Una nota publicada: procedencia y evidencia en xLFr4n-OSINT.'],
    play: ['MICRODOOM → ../play/'],
    pwd: ['/home/xLFr4n/lab'],
    ls: ['README.md  BRAND.md  index.html', 'proyectos/  evidencia/  writeups/  terminal/  play/  data/'],
    date: [new Date().toString()],
    secret: ['[ CAPA OCULTA ]', '', 'El comité de calidad ha sido convocado.', 'Prueba: bildu8'],
    bildu8: ['BILDU8 // COMITÉ DE CALIDAD NO OFICIAL']
  };

  const loadJson = (path) => fetch(path)
    .then((response) => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    })
    .catch(() => []);

  const projectsPromise = loadJson('../data/projects.json');
  const evidencePromise = loadJson('../data/evidence.json');
  const timelinePromise = loadJson('../data/timeline.json');
  const writeupsPromise = loadJson('../data/writeups.json');

  projectsPromise.then((items) => {
    if (items.length) commands.projects = items.map((item) => item.name + ' — ' + item.status);
  });
  evidencePromise.then((items) => {
    if (items.length) commands.evidence = items.map((item) => item.claim + ' — ' + item.url);
  });
  loadJson('../data/htb.json').then((item) => {
    if (item.profile_url) commands.htb = ['Perfil público: ' + item.profile_url, 'Nivel y rango: pendientes de verificación.'];
  });
  loadJson('../data/security-platforms.json').then((item) => {
    commands.platforms = [
      'HackerOne: ' + (item.hackerone?.profile_url || 'perfil pendiente'),
      'Bugcrowd: ' + (item.bugcrowd?.profile_url || 'perfil pendiente')
    ];
  });
  timelinePromise.then((items) => {
    if (items.length) commands.timeline = items.slice(0, 5)
      .map((item) => item.date + ' — ' + item.label)
      .concat(['Abrir cronología → ../timeline/']);
  });
  loadJson('../data/contact.json').then((item) => {
    commands.contact = [
      'Email: ' + (item.email || 'no publicado'),
      'GitHub: ' + (item.github || 'no publicado'),
      'HTB: ' + (item.hackthebox || 'no publicado')
    ];
  });

  // Bildu8 reads only the public JSON catalogue already used by the site.
  const inventoryPromise = Promise.all([
    projectsPromise, evidencePromise, timelinePromise, writeupsPromise
  ]).then(([projects, evidence, timeline, writeups]) => ({
    projects: Array.isArray(projects) ? projects : [],
    evidence: Array.isArray(evidence) ? evidence : [],
    timeline: Array.isArray(timeline) ? timeline : [],
    writeups: Array.isArray(writeups) ? writeups : []
  }));

  const links = {
    evidence: '../evidencia/',
    timeline: '../timeline/',
    projects: '../proyectos/',
    htb: 'https://profile.hackthebox.com/profile/01a0a640-d278-7014-8810-1c5c3f860d44',
    osint: 'https://github.com/xlfr4n/xLFr4n-OSINT',
    kali: 'https://github.com/xlfr4n/xLFr4n-Kali-BSPWM',
    radar: 'https://github.com/xlfr4n/xLFr4n-Habbo-Furni-Radar'
  };

  const history = [];
  let historyIndex = 0;
  const bildu8State = { secretUnlocked: false, secondReview: false };

  function print(value, kind = 'line-out') {
    const line = document.createElement('div');
    line.className = kind;
    line.textContent = value;
    out.appendChild(line);
    out.scrollTop = out.scrollHeight;
  }

  function printBildu(lines, kind = 'line-bildu8') {
    lines.forEach((line) => print(line, kind));
    print('', 'line-muted');
  }

  function runBildu8(subcommand = '') {
    const action = subcommand.trim().toLowerCase();
    state.textContent = 'BILDU8 / QA';

    if (!action || action === 'help' || action === 'ayuda') {
      printBildu([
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
      state.textContent = 'LISTO';
      return;
    }

    if (action === 'auditoria' || action === 'audit') {
      print('BILDU8 // LECTURA DEL INVENTARIO LOCAL', 'line-bildu8-title');
      print('Consultando los catálogos JSON públicos…', 'line-bildu8-muted');
      inventoryPromise.then((inventory) => {
        print('PROYECTOS REGISTRADOS: ' + inventory.projects.length, 'line-bildu8');
        print('EVIDENCIAS INDEXADAS: ' + inventory.evidence.length, 'line-bildu8');
        print('HITOS EN TIMELINE: ' + inventory.timeline.length, 'line-bildu8');
        print('WRITEUPS PUBLICADOS: ' + inventory.writeups.length, 'line-bildu8');
        print('DICTAMEN: inventario leído; no se ha ejecutado un test de seguridad.', 'line-bildu8-verdict');
        print('Una cifra en un catálogo no demuestra por sí sola la calidad del contenido.', 'line-bildu8-muted');
        print('', 'line-muted');
        state.textContent = 'LISTO';
      }).catch(() => {
        print('No ha sido posible leer uno o varios catálogos.', 'line-bildu8-verdict');
        state.textContent = 'LISTO';
      });
      return;
    }

    if (action === 'roast' || action === 'dictamen') {
      printBildu([
        'BILDU8 // DICTAMEN SIN FILTROS',
        '1. «Ya casi está» no es un criterio de aceptación.',
        '2. Un gradiente bonito no reemplaza una prueba.',
        '3. «En mi móvil funciona» requiere una segunda revisión.',
        '4. Un commit verde no convierte una idea en evidencia.',
        '',
        'VEREDICTO: aprobado para seguir trabajando.',
        'NO APROBADO para declarar la misión terminada.'
      ], 'line-bildu8-verdict');
      state.textContent = 'LISTO';
      return;
    }

    if (action === 'protocolo' || action === 'protocol') {
      printBildu([
        'BILDU8 // PROTOCOLO DE CALIDAD',
        '01 / ALCANCE: saber qué se está comprobando.',
        '02 / EVIDENCIA: conservar una prueba reproducible.',
        '03 / REGRESIÓN: comprobar que lo anterior sigue funcionando.',
        '04 / PRIVACIDAD: no publicar secretos ni datos sensibles.',
        '05 / HONESTIDAD: separar lo verificado de lo que falta.',
        '',
        'REGLA DE ORO: la aprobación del comité nunca sustituye a los tests.'
      ], 'line-bildu8');
      state.textContent = 'LISTO';
      return;
    }

    if (action === 'expediente' || action === 'dossier') {
      if (!bildu8State.secretUnlocked) {
        printBildu(['EXPEDIENTE CERRADO.', 'El comité requiere una autorización previa.', 'Pista: prueba secret.'], 'line-bildu8-verdict');
      } else if (!bildu8State.secondReview) {
        printBildu(['PRIMERA CAPA AUTORIZADA.', 'Falta la segunda revisión.', 'Pista: ejecuta x y vuelve con bildu8 expediente.'], 'line-bildu8');
      } else {
        printBildu([
          '╔══ EXPEDIENTE INTERNO / B8-02 ══╗',
          'CLASIFICACIÓN: HUMOR TÉCNICO',
          '',
          'NOTA 01: el wordmark puede animarse; la navegación debe seguir siendo clara.',
          'NOTA 02: el robot es una mascota, no un sustituto de la documentación.',
          'NOTA 03: «me encanta» es una buena señal; «test superado» necesita pruebas.',
          '',
          'CONCLUSIÓN DEL COMITÉ:',
          'La misión no termina cuando impresiona.',
          'Termina cuando funciona, se puede comprobar y se puede explicar.',
          '',
          'FIRMA: BILDU8 · QA NO OFICIAL',
          'SELLO: APROBADO CON HUMOR / PENDIENTE DE TESTS REALES'
        ], 'line-bildu8-title');
        const portalLink = document.createElement('a');
        portalLink.href = '../bildu8/';
        portalLink.className = 'line-bildu8-link';
        portalLink.textContent = 'ABRIR ARCHIVO FUERA DE CATÁLOGO →';
        out.append(portalLink);
        print('');
      }
      state.textContent = 'LISTO';
      return;
    }

    printBildu([
      'ORDEN NO RECONOCIDA: ' + action,
      'Escribe bildu8 help para consultar las órdenes válidas.'
    ], 'line-bildu8-verdict');
    state.textContent = 'LISTO';
  }

  function run(raw) {
    const value = raw.trim();
    if (!value) return;
    print('$ ' + value, 'line-cmd');
    history.push(value);
    historyIndex = history.length;
    const command = value.toLowerCase();

    if (command === 'clear') {
      out.replaceChildren();
      state.textContent = 'LISTO';
      return;
    }

    if (command === 'secret') {
      bildu8State.secretUnlocked = true;
      commands.secret = [
        '[ CAPA OCULTA ]',
        '',
        'El comité de calidad ha sido convocado.',
        'Canal interno autorizado para una segunda revisión.',
        'Prueba: bildu8 → x → bildu8 expediente'
      ];
      commands.secret.forEach((line) => print(line));
      print('');
      state.textContent = 'CAPA 1 / ABIERTA';
      return;
    }

    if (command === 'x') {
      if (bildu8State.secretUnlocked) {
        bildu8State.secondReview = true;
        print('⚡ XLFR4N // THERE IS ALWAYS ANOTHER LAYER.');
        print('Bildu8 ha autorizado la segunda revisión.');
        print('Expediente disponible: bildu8 expediente');
      } else {
        print('⚡ XLFR4N // THERE IS ALWAYS ANOTHER LAYER.');
        print('Bildu8 ha solicitado una segunda revisión.');
      }
      print('');
      return;
    }

    if (command === 'bildu8' || command.startsWith('bildu8 ')) {
      runBildu8(value.slice('bildu8'.length));
      return;
    }

    if (command.startsWith('echo ')) {
      print(value.slice(5));
      print('');
      return;
    }

    if (command.startsWith('open ')) {
      const name = command.slice(5).trim();
      const url = links[name];
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
        print('abriendo → ' + url);
      } else {
        print('repositorio no reconocido — prueba: projects');
      }
      print('');
      return;
    }

    if (commands[command]) {
      commands[command].forEach((line) => print(line));
      if (command === 'status') window.location.href = '../proyectos/';
      if (command === 'timeline') window.location.href = '../timeline/';
      if (command === 'evidence') window.location.href = '../evidencia/';
      if (command === 'htb') window.open(links.htb, '_blank', 'noopener,noreferrer');
      if (command === 'writeups') window.location.href = '../writeups/';
      if (command === 'play') window.location.href = '../play/';
      if (command === 'github') window.open('https://github.com/xlfr4n', '_blank', 'noopener,noreferrer');
      print('');
      state.textContent = 'LISTO';
      return;
    }

    print('comando no encontrado — escribe help');
    print('');
    state.textContent = 'DESCONOCIDO';
    window.setTimeout(() => { state.textContent = 'LISTO'; }, 800);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run(input.value);
    input.value = '';
  });

  document.querySelectorAll('[data-cmd]').forEach((button) => {
    button.addEventListener('click', () => {
      input.value = button.dataset.cmd;
      input.focus();
      form.requestSubmit();
    });
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      historyIndex = Math.max(0, historyIndex - 1);
      input.value = history[historyIndex] || '';
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      historyIndex = Math.min(history.length, historyIndex + 1);
      input.value = history[historyIndex] || '';
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const names = Object.keys(commands).concat(['clear', 'echo', 'open', 'bildu8']);
      const match = names.find((name) => name.startsWith(input.value.toLowerCase()) && name !== input.value.toLowerCase());
      if (match) input.value = match;
    }
  });

  print('xLFr4n terminal del laboratorio personal');
  print('escribe help para explorar · no se ejecutan comandos del sistema', 'line-muted');
  print('');
})();