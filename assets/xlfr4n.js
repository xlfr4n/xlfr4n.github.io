(() => {
  'use strict';

  const doc = document;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  doc.documentElement.classList.add('js');

  // El año del pie se actualiza solo, sin un paso de compilación.
  const year = String(new Date().getFullYear());
  doc.querySelectorAll('[data-year]').forEach((node) => { node.textContent = year; });
  const ensureInk = (count, once) => {
    const id = (once ? 'ink-once-' : 'ink-sheet-') + count;
    if (doc.getElementById(id)) return;
    const total = once ? count + 1.2 : count + 4 + count + 3;
    const at = (step) => ((step / total) * (once ? 72 : 100)).toFixed(2);
    let css = '';
    for (let index = 0; index < count; index += 1) {
      const rise = at(index + 0.28);
      const peak = at(index + 0.55);
      const settle = at(index + 0.9);
      if (once) {
        css += `@keyframes ink-once-${count}-${index}{0%,${at(index)}%{opacity:0;transform:translateY(11px)}${rise}%{opacity:1;transform:translateY(-8px)}${peak}%{opacity:1;transform:translateY(3px)}${settle}%,100%{opacity:1;transform:none}}`;
      } else {
        const fade = at(count + 4 + (count - 1 - index));
        const gone = at(count + 4 + (count - 1 - index) + 0.65);
        css += `@keyframes ink-${count}-${index}{0%,${at(index)}%{opacity:0;transform:translateY(11px)}${rise}%{opacity:1;transform:translateY(-8px)}${peak}%{opacity:1;transform:translateY(3px)}${settle}%,${fade}%{opacity:1;transform:none}${gone}%,100%{opacity:0;transform:translateY(6px)}}`;
      }
    }
    const sheet = doc.createElement('style');
    sheet.id = id;
    sheet.textContent = css;
    doc.head.append(sheet);
  };
  const paintInk = (node, text) => {
    const chars = [...text];
    const once = !!node.closest('#cinematic-intro');
    node.classList.add('ink-line');
    node.replaceChildren();
    ensureInk(chars.length, once);
    chars.forEach((char, index) => {
      const glyph = doc.createElement('span');
      glyph.textContent = char === ' ' ? '\u00a0' : char;
      glyph.style.animationName = (once ? 'ink-once-' : 'ink-') + chars.length + '-' + index;
      if (once) {
        glyph.style.animationDuration = '7.4s';
        glyph.style.animationIterationCount = '1';
        glyph.style.animationFillMode = 'forwards';
      }
      if (char === '4') glyph.classList.add('ink-four');
      node.append(glyph);
    });
  };
  const legalLine = () => (doc.documentElement.lang === 'en'
    ? '© ' + year + ' xLFr4n · All rights reserved'
    : '© ' + year + ' xLFr4n · Todos los derechos reservados');
  const paintLegal = () => {
    doc.querySelectorAll('.footer-copy, .nav-directory-mark').forEach((node) => paintInk(node, legalLine()));
  };
  paintLegal();
  doc.addEventListener('xlfr4n:locale', paintLegal);
  doc.querySelectorAll('.footer-rights').forEach((node) => { node.hidden = true; });

  // Marca la sección o la página actual cuando hay un menú clásico.
  const currentPath = window.location.pathname.replace(/\/+$/, '/') || '/';
  doc.querySelectorAll('.navlinks a, .primary-nav a').forEach((link) => {
    try {
      const target = new URL(link.href, window.location.href);
      if (!target.hash && target.origin === window.location.origin && target.pathname.replace(/\/+$/, '/') === currentPath) {
        link.setAttribute('aria-current', 'page');
      }
    } catch { /* Ignore malformed or non-navigation links. */ }
  });

  // En la portada, Inicio sigue activo mientras el héroe ocupa la pantalla.
  // Una sección solo se marca cuando de verdad llega arriba, no por asomarse al cargar.
  const sectionLinks = [...doc.querySelectorAll('.site-header .primary-nav a[href^="#"]')];
  const sectionTargets = sectionLinks
    .map((link) => doc.getElementById(link.hash.slice(1)))
    .filter(Boolean);
  if (sectionTargets.length) {
    const homeLink = doc.querySelector('.site-header .primary-nav a[href="/"]');
    const syncSectionNav = () => {
      const headerBottom = doc.querySelector('.site-header')?.getBoundingClientRect().bottom || 68;
      const marker = headerBottom + Math.min(180, window.innerHeight * 0.32);
      const hero = doc.getElementById('inicio');
      const heroBottom = hero ? hero.getBoundingClientRect().bottom : 0;
      const stillOnHero = heroBottom > headerBottom + 72;
      let active = null;
      if (!stillOnHero) {
        sectionTargets.forEach((section) => {
          const rect = section.getBoundingClientRect();
          if (rect.top <= marker && rect.bottom > marker) active = section;
        });
      }
      sectionLinks.forEach((link) => {
        if (active && link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
        else if (link.getAttribute('aria-current') === 'location') link.removeAttribute('aria-current');
      });
      if (active) homeLink?.removeAttribute('aria-current');
      else if (homeLink) homeLink.setAttribute('aria-current', 'page');
    };
    syncSectionNav();
    window.addEventListener('scroll', syncSectionNav, { passive: true });
    window.addEventListener('resize', syncSectionNav);
    window.addEventListener('hashchange', syncSectionNav);
    window.requestAnimationFrame(syncSectionNav);
  }

  // El reloj local compacto ocupa el sitio del antiguo cambio de tema.
  const header = doc.querySelector('.site-header, .nav');
  if (header && !header.querySelector('.header-clock')) {
    const clock = doc.createElement('time');
    clock.className = 'header-clock';
    clock.setAttribute('aria-label', 'Hora local');
    clock.title = 'Hora local';
    const formatterFor = () => new Intl.DateTimeFormat(doc.documentElement.lang === 'en' ? 'en-GB' : 'es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    });
    let formatter = formatterFor();
    let clockTimer = 0;
    const updateClock = () => {
      const now = new Date();
      clock.dateTime = now.toISOString();
      clock.textContent = formatter.format(now);
      window.clearTimeout(clockTimer);
      const untilNextMinute = 60000 - (now.getSeconds() * 1000 + now.getMilliseconds());
      clockTimer = window.setTimeout(updateClock, untilNextMinute + 25);
    };
    header.append(clock);
    const lang = doc.createElement('label');
    lang.className = 'header-lang';
    const select = doc.createElement('select');
    select.setAttribute('aria-label', 'Idioma');
    [['es', 'ES'], ['en', 'EN']].forEach(([code, label]) => {
      const option = doc.createElement('option');
      option.value = code;
      option.textContent = label;
      select.append(option);
    });
    const stored = (() => {
      try { return localStorage.getItem('xlfr4n-lang'); }
      catch { return null; }
    })();
    let locale = stored === 'en' || stored === 'es' ? stored : (doc.documentElement.lang || 'es').slice(0, 2);
    if (locale !== 'en' && locale !== 'es') locale = 'es';
    const applyLocale = (next) => {
      locale = next === 'en' ? 'en' : 'es';
      if (window.XLFR4N_I18N) window.XLFR4N_I18N.apply(locale);
      else {
        doc.documentElement.lang = locale;
        doc.documentElement.dataset.locale = locale;
        try { localStorage.setItem('xlfr4n-lang', locale); }
        catch { /* El almacén puede estar bloqueado. La elección sigue en esta visita. */ }
      }
      select.value = locale;
      formatter = formatterFor();
      updateClock();
    };
    select.addEventListener('change', () => applyLocale(select.value));
    lang.append(select);
    header.append(lang);
    applyLocale(locale);
    updateClock();
    doc.addEventListener('visibilitychange', () => {
      if (!doc.hidden) updateClock();
    });
  }

 
  // El cajón de la hamburguesa contiene el directorio completo del sitio.
  const menuToggle = header?.querySelector('.menu-toggle');
  const primaryNav = header?.querySelector('.primary-nav');
  if (menuToggle && primaryNav) {
    const mobileNavQuery = window.matchMedia('(max-width: 980px)');
    const setMenuOpen = (open, restoreFocus = false) => {
      const isOpen = Boolean(open);
      menuToggle.setAttribute('aria-expanded', String(isOpen));
      menuToggle.setAttribute('aria-label', isOpen ? 'Cerrar navegación' : 'Abrir navegación');
      primaryNav.classList.toggle('is-open', isOpen);
      primaryNav.setAttribute('aria-hidden', String(!isOpen && mobileNavQuery.matches));
      menuToggle.title = isOpen ? 'Cerrar (Esc)' : 'Directorio (Ctrl/⌘ + K)';
      doc.documentElement.classList.toggle('menu-open', isOpen);
      doc.body?.classList.toggle('menu-open', isOpen);
      if (restoreFocus && !isOpen) {
        try { menuToggle.focus({ preventScroll: true }); }
        catch { menuToggle.focus(); }
      }
    };

    menuToggle.addEventListener('click', () => {
      const opening = menuToggle.getAttribute('aria-expanded') !== 'true';
      setMenuOpen(opening);
    });
    primaryNav.addEventListener('click', (event) => {
      const link = event.target.closest('a[href]');
      if (!link) return;
      // Un toque no debe dejar el recuadro azul del foco. El teclado sí conserva el anillo.
      if (event.detail !== 0) link.blur();
      setMenuOpen(false);
    });
    doc.addEventListener('click', (event) => {
      if (menuToggle.getAttribute('aria-expanded') === 'true' && !header.contains(event.target)) {
        setMenuOpen(false);
      }
    });
    doc.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false, true);
      }
    });
    const onBreakpointChange = (event) => {
      if (!event.matches) setMenuOpen(false);
      else setMenuOpen(false);
    };
    if (typeof mobileNavQuery.addEventListener === 'function') {
      mobileNavQuery.addEventListener('change', onBreakpointChange);
    } else if (typeof mobileNavQuery.addListener === 'function') {
      mobileNavQuery.addListener(onBreakpointChange);
    }
    window.addEventListener('pageshow', () => setMenuOpen(false));
    // Ctrl/⌘ + K abre o cierra el directorio desde cualquier página.
    doc.addEventListener('keydown', (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      const opening = menuToggle.getAttribute('aria-expanded') !== 'true';
      setMenuOpen(opening, !opening);
      if (opening) requestAnimationFrame(() => primaryNav.querySelector('.nav-directory-input')?.focus({ preventScroll: true }));
    });
    setMenuOpen(false);
  }

  // El revelado al hacer scroll es una mejora: sin JS el contenido sigue visible.
  const revealItems = [...doc.querySelectorAll('.reveal')];
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });
    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }

  // El filtro de proyectos vale para categorías y para tecnologías.
  const projectGrid = doc.querySelector('#project-grid');
  const count = doc.querySelector('#project-count');
  const empty = doc.querySelector('#empty-projects');
  const tagFilters = [...doc.querySelectorAll('.tag-list [data-tag]')];
  const projectSearch = doc.querySelector("#project-search");
  let activeFilter = "all", activeMode = "category";
  const cards = projectGrid ? [...projectGrid.querySelectorAll('.project-card')] : [];
  const filterButtons = [...doc.querySelectorAll('.filter-chip[data-filter]')];
  if (projectGrid && cards.length) {
    const applyFilter = (filter, mode = 'category', updateHash = true) => {
      const normalizedFilter = mode === 'category'
        && projectGrid.classList.contains('home-project-grid')
        && filter === 'software'
        ? 'engineering'
        : filter;
      activeFilter = normalizedFilter; activeMode = mode;
      const query = (projectSearch?.value || '').trim().toLowerCase();
      let visible = 0;
      cards.forEach((card) => {
        const category = card.dataset.category || '';
        const tags = (card.dataset.tags || '').toLowerCase().split(/\s+/);
        const filterMatch = mode === 'tag' ? tags.includes(normalizedFilter.toLowerCase()) : normalizedFilter === 'all' || category === normalizedFilter;
        const searchMatch = !query || card.textContent.toLowerCase().includes(query) || tags.some((tag) => tag.includes(query));
        const match = filterMatch && searchMatch;
        card.hidden = !match;
        if (match) visible += 1;
      });
      filterButtons.forEach((button) => {
        const active = mode === 'category' && button.dataset.filter === normalizedFilter;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      tagFilters.forEach((button) => {
        const active = mode === 'tag' && button.dataset.tag === filter;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      if (count) count.textContent = visible + ' ' + (visible === 1 ? 'proyecto' : 'proyectos');
      if (empty) empty.hidden = visible !== 0;
      if (updateHash) history.replaceState(null, '', '#filter=' + encodeURIComponent(mode + ':' + normalizedFilter));
    };
    filterButtons.forEach((button) => button.addEventListener('click', () => applyFilter(button.dataset.filter || 'all')));
    projectSearch?.addEventListener('input', () => applyFilter(activeFilter, activeMode));
    const savedFilter = new URLSearchParams(location.hash.slice(1)).get('filter');
    const hasFilterControls = filterButtons.length > 0 || tagFilters.length > 0 || Boolean(projectSearch);
    if (savedFilter && hasFilterControls) { const [mode, filter] = savedFilter.split(':'); if (['category','tag'].includes(mode) && filter) applyFilter(filter, mode, false); }
    tagFilters.forEach((button) => button.addEventListener('click', () => applyFilter(button.dataset.tag || '', 'tag')));
  }

  // Añade un aviso breve y amable al huevo de Bildu8 desde la terminal.
  const terminalOutput = doc.querySelector('#out');
  if (terminalOutput && !terminalOutput.dataset.bilduHint) {
    terminalOutput.dataset.bilduHint = 'ready';
  }

  const copyButtons = [...doc.querySelectorAll('[data-copy-email]')];
  let toast=doc.querySelector('#copy-toast');
  if(copyButtons.length&&!toast){
    toast=doc.createElement('div');toast.id='copy-toast';toast.className='copy-toast';
    toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');toast.setAttribute('aria-atomic','true');
    doc.body.append(toast);
  }
  let toastTimer=0;
  const showToast=(message)=>{
    if(!toast)return;toast.textContent=message;toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>toast.classList.remove('is-visible'),2600);
  };
  const fallbackCopy=(value)=>{
    const field=doc.createElement('textarea');field.value=value;field.setAttribute('readonly','');
    field.style.position='fixed';field.style.opacity='0';doc.body.append(field);field.select();
    const copied=doc.execCommand&&doc.execCommand('copy');field.remove();return Boolean(copied);
  };
  copyButtons.forEach((button)=>button.addEventListener('click',async()=>{
    const email=button.dataset.email||'';if(!email)return;
    try{
      if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(email);
      else if(!fallbackCopy(email))throw new Error('Clipboard unavailable');
      showToast('¡Correo copiado!');
    }catch{
      if(fallbackCopy(email))showToast('¡Correo copiado!');
      else showToast('No se pudo copiar el correo.');
    }
  }));


  // Búsqueda y filtros de notas, todo en el navegador.
  const writeupCards = [...doc.querySelectorAll('[data-writeup]')];
  const writeupSearch = doc.querySelector('#writeup-search');
  const writeupFilters = [...doc.querySelectorAll('[data-writeup-filter]')];
  let writeupCategory = 'all';
  const foldWriteup = (value) => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const filterWriteups = () => {
    const query = foldWriteup(writeupSearch?.value || '').trim();
    let visible = 0;
    writeupCards.forEach((card) => {
      const filter = writeupCategory;
      let categoryMatch = true;
      if (filter === 'public' || filter === 'private') categoryMatch = card.dataset.visibility === filter;
      else if (filter !== 'all') categoryMatch = card.dataset.topic === filter || card.dataset.category === filter;
      const searchMatch = !query || foldWriteup((card.dataset.search || '') + ' ' + card.textContent).includes(query);
      const show = categoryMatch && searchMatch;
      card.hidden = !show;
      card.classList.toggle('is-filtered-out', !show);
      if (show) visible += 1;
    });
    writeupFilters.forEach((button) => {
      const active = button.dataset.writeupFilter === writeupCategory;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const countNode = doc.querySelector('#writeup-count');
    if (countNode) countNode.textContent = String(visible) + (visible === 1 ? ' publicación' : ' publicaciones');
    const emptyNode = doc.querySelector('#writeup-empty');
    if (emptyNode) emptyNode.hidden = visible > 0;
  };
  writeupFilters.forEach((button) => button.addEventListener('click', () => { writeupCategory = button.dataset.writeupFilter || 'all'; filterWriteups(); }));
  writeupSearch?.addEventListener('input', filterWriteups);
  if (writeupCards.length) filterWriteups();

  const credentialBoard = doc.querySelector('[data-credential-board]');
  if (credentialBoard) {
    const credentialButtons = [...credentialBoard.querySelectorAll('[data-credential-filter]')];
    const credentialPieces = [...doc.querySelectorAll('[data-issuer]')];
    const credentialEmpty = doc.querySelector('[data-credential-empty]');
    const showCredentials = (issuer, scroll) => {
      const wanted = issuer || 'todas';
      let visible = 0;
      credentialPieces.forEach((piece) => {
        const show = wanted === 'todas' || piece.dataset.issuer === wanted;
        piece.hidden = !show;
        if (show) visible += 1;
      });
      credentialButtons.forEach((button) => {
        const active = button.dataset.credentialFilter === wanted;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      if (credentialEmpty) credentialEmpty.hidden = visible !== 0;
      if (scroll) {
        const target = credentialPieces.find((piece) => !piece.hidden) || credentialBoard;
        target.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    };
    credentialButtons.forEach((button) => {
      button.addEventListener('click', () => showCredentials(button.dataset.credentialFilter, true));
    });
    showCredentials('todas');
  }

  const articleBody=doc.querySelector('.article-body');
  if(articleBody){
    const paintReadingTime = () => {
      const words=articleBody.textContent.trim().split(/\s+/).filter(Boolean).length;
      const minutes=Math.max(1,Math.ceil(words/220));
      doc.querySelectorAll('[data-reading-time]').forEach((node)=>{node.textContent=minutes+' min de lectura';});
    };
    paintReadingTime();
  }


  // Directorio completo del sitio, pintado dentro del cajón que ya existe.
  const siteHeader = doc.querySelector('.site-header');
  if (siteHeader && primaryNav) {
    const quickLinks = [...primaryNav.querySelectorAll(':scope > a[href]')];
    const shortcuts = doc.createElement('div');
    shortcuts.className = 'primary-nav-shortcuts';
    shortcuts.setAttribute('aria-label', 'Accesos rápidos');
    quickLinks.forEach((link) => shortcuts.append(link));
    primaryNav.append(shortcuts);

    const directory = doc.createElement('section');
    directory.className = 'nav-directory';
    directory.setAttribute('aria-label', 'Directorio completo del sitio');

    const input = doc.createElement('input');
    input.type = 'search';
    input.className = 'nav-directory-input';
    input.placeholder = 'Buscar…';
    input.setAttribute('aria-label', 'Buscar en todo el sitio');
    input.setAttribute('autocomplete', 'off');

    const results = doc.createElement('div');
    results.className = 'nav-directory-results';
    results.setAttribute('role', 'region');
    results.setAttribute('aria-label', 'Secciones y recursos');
    const search = doc.createElement('div');
    search.className = 'nav-directory-search';
    const send = doc.createElement('button');
    send.type = 'button';
    send.className = 'nav-directory-send';
    send.setAttribute('aria-label', 'Ir al primer resultado');
    const mark = doc.createElement('p');
    mark.className = 'nav-directory-mark';
    mark.setAttribute('aria-hidden', 'true');
    paintInk(mark, legalLine());
    search.append(input, send);
    directory.append(search, results, mark);
    primaryNav.append(directory);

    const entries = [];
    const knownEntries = new Set();
    const addEntry = (entry) => {
      if (!entry || !entry.label || !entry.href) return;
      let href;
      try { href = new URL(entry.href, location.origin).href; } catch { return; }
      const key = entry.group === 'TECNOLOGÍAS' ? href + '|' + entry.label.toLowerCase() : href;
      if (knownEntries.has(key)) return;
      knownEntries.add(key);
      entries.push({ label: entry.label, short: entry.short || entry.label, icon: entry.icon || 'link', href, group: entry.group || 'OTROS', keywords: entry.keywords || '' });
    };

    const modules = [
      { label: 'Biografía', short: 'Biografía', icon: 'note', href: '/biografia/', group: 'REGISTROS', keywords: 'sobre mi perfil francisco calderon biografia ciberseguridad' },
      { label: 'Cronología', short: 'Cronología', icon: 'clock', href: '/timeline/', group: 'REGISTROS', keywords: 'timeline historia historial fechas actividad trayectoria evolución' },
      { label: 'Evidencias', short: 'Evidencias', icon: 'shield', href: '/evidencia/', group: 'REGISTROS', keywords: 'herramientas stack informes bug bounty pruebas documentación' },
      { label: 'Publicaciones · RSS/Atom', short: 'Publicaciones', icon: 'rss', href: '/feed/', group: 'REGISTROS', keywords: 'rss atom suscripción publicaciones feed notas lector reader' },
      { label: 'Credenciales', short: 'Credenciales', icon: 'medal', href: '/credenciales/', group: 'REGISTROS', keywords: 'credenciales credentials cisco mastermind networking academy cybersecurity ciberseguridad linux certificado badge insignia credly formación formacion curso' },

      { label: 'De dónde sale cada dato', short: 'Nota OSINT', icon: 'doc', href: '/writeups/osint-provenance/', group: 'INFORMES', keywords: 'osint provenance trazabilidad fuentes procedencia evidencia note_001' },
      { label: 'Un escritorio que no pide atención', short: 'Nota Entorno', icon: 'doc', href: '/writeups/xlfr4n-entorno/', group: 'INFORMES', keywords: 'linux bspwm escritorio entorno alfred arch kali note_002' },
      { label: 'Todas las notas', short: 'Todas las notas', icon: 'grid', href: '/writeups/', group: 'INFORMES', keywords: 'writeups documentación informes publicaciones atom notas plantilla todas' },

      { label: 'Reto criptográfico', short: 'Reto', icon: 'lock', href: '/reto/', group: 'LABORATORIO', keywords: 'kyc cifrado criptografía pgp age desafío reto' },
      { label: 'Terminal', short: 'Terminal', icon: 'terminal', href: '/terminal/', group: 'LABORATORIO', keywords: 'consola comandos shell neofetch hardware' },
      { label: 'MICRODOOM', short: 'MICRODOOM', icon: 'game', href: '/play/', group: 'LABORATORIO', keywords: 'juego demo javascript canvas jugar' },

      { label: 'xLFr4n-OSINT', short: 'OSINT', icon: 'search', href: 'https://github.com/xlfr4n/xLFr4n-OSINT', group: 'PROYECTOS', keywords: 'python reconnaissance security bug bounty investigación' },
      { label: 'xLFr4n-Entorno', short: 'Entorno', icon: 'desktop', href: '/writeups/xlfr4n-entorno/', group: 'PROYECTOS', keywords: 'linux bspwm escritorio privado' },
      { label: 'Habbo Furni Radar', short: 'Habbo Radar', icon: 'radar', href: 'https://github.com/xlfr4n/xLFr4n-Habbo-Furni-Radar', group: 'PROYECTOS', keywords: 'habbo collectibles python data automation' },
      { label: 'FMCP Labs', short: 'FMCP Labs', icon: 'globe', href: 'https://www.fmcplabs.com/', group: 'PROYECTOS', keywords: 'web desarrollo productos herramientas' },

      { label: 'GitHub · perfil', short: 'GitHub', icon: 'code', href: 'https://github.com/xlfr4n', group: 'PERFILES', keywords: 'repositorios código github' },
      { label: 'X · @H3ROBOY', short: 'X', icon: 'xlogo', href: 'https://x.com/h3r0b0y', group: 'PERFILES', keywords: 'twitter x h3r0b0y red social perfil' },
      { label: 'Hack The Box · perfil', short: 'Hack The Box', icon: 'cube', href: 'https://profile.hackthebox.com/profile/01a0a640-d278-7014-8810-1c5c3f860d44', group: 'PERFILES', keywords: 'htb ciberseguridad labs' },
      { label: 'Clave PGP', short: 'PGP', icon: 'key', href: '/pgp/', group: 'PERFILES', keywords: 'pgp openpgp gpg clave pública cifrado fingerprint contacto' }
    ];
    modules.push(
      { label: 'Todos los proyectos', short: 'Todos los proyectos', icon: 'grid', href: '/proyectos/', group: 'PROYECTOS', keywords: 'registro lista repositorios' },
      { label: 'Correo · xlfr4n@proton.me', short: 'Correo', icon: 'mail', href: 'mailto:xlfr4n@proton.me', group: 'PERFILES', keywords: 'contacto email proton' }
    );
    const groupOrder = ['REGISTROS', 'INFORMES', 'LABORATORIO', 'PROYECTOS', 'PERFILES'];
    const groupNames = {
      REGISTROS: 'Páginas',
      INFORMES: 'Notas',
      LABORATORIO: 'Laboratorio',
      PROYECTOS: 'Proyectos',
      PERFILES: 'Contacto',
      TECNOLOGÍAS: 'Herramientas'
    };
    modules.forEach(addEntry);

    const stackTools = [
      'HTML5','CSS3','JavaScript','Python','Node.js','Bash','Linux','Arch Linux','BlackArch','Kali Linux','BSPWM',
      'Git','GitHub','GitHub Actions','Vercel','Cloudflare Workers','Groq','Tailscale',
      'Burp Suite','Nmap','Wireshark','Hack The Box','OWASP','Visual Studio Code','Playwright','pytest',
      'npm','Three.js','SQLite','iOS','Scriptable','OpenSSL','SVG','WebGL','Markdown','JSON','YAML',
      'OpenPGP','AGE','Canvas API'
    ];
    stackTools.forEach((name) => addEntry({
      label: name, href: '/#stack', group: 'TECNOLOGÍAS',
      keywords: 'stack herramienta tecnología laboratorio desarrollo seguridad'
    }));

    doc.querySelectorAll('.project-card, .research-card').forEach((node) => {
      const link = node.querySelector('a[href]');
      const label = (node.querySelector('h3')?.textContent || node.querySelector('h2')?.textContent || '').trim();
      if (link && label && !entries.some((entry) => entry.label.toLowerCase() === label.toLowerCase())) addEntry({
        label, href: link.href, group: node.matches('.research-card') ? 'INFORMES' : 'PROYECTOS',
        keywords: node.textContent.toLowerCase()
      });
    });

    const iconPaths = {
      clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 7v5l3 2',
      note: 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h5',
      shield: 'M12 3l7 3v5c0 5-3 8-7 10c-4-2-7-5-7-10V6zM9 12l2 2l4-4',
      rss: 'M5 11a8 8 0 0 1 8 8M5 5a14 14 0 0 1 14 14M6 18h.01',
      doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
      template: 'M4 4h16v5H4zM4 13h7v7H4zM15 13h5v7h-5z',
      lock: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3M12 15v2',
      terminal: 'M3 5h18v14H3zM7 9l3 3l-3 3M13 15h4',
      game: 'M7 8h10a5 5 0 0 1 3 9c-2 1-3-2-4-2H8c-1 0-2 3-4 2a5 5 0 0 1 3-9zM8 10v4M6 12h4M16 12h.01',
      search: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM16 16l4 4',
      desktop: 'M3 4h18v12H3zM9 20h6M12 16v4',
      radar: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l7-7',
      globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18c-3-3-3-15 0-18',
      grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
      code: 'M8 7l-5 5l5 5M16 7l5 5l-5 5M14 5l-4 14',
      cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5l8-4.5M12 12v9',
      medal: 'M12 3.2a4.4 4.4 0 1 1 0 8.8a4.4 4.4 0 0 1 0-8.8zM9.15 11.5 7.3 21 12 18.15l4.7 2.85-1.85-9.5M12 5.2l.66 1.34 1.48.22-1.07 1.04.25 1.46L12 8.57l-1.32.69.25-1.46-1.07-1.04 1.48-.22z',
      mail: 'M3 6h18v12H3zM3 7l9 7l9-7',
      key: 'M15 8a4 4 0 1 0-3.46 3.96L8 15.5 6.5 14 5 15.5 6.5 17 5 18.5h3.2l3.3-3.3A4 4 0 0 0 15 8z',
      send: 'M4 12L20 4l-7 16-2.2-6.8z',
      xlogo: 'M5 5l14 14M19 5L5 19',
      link: 'M7 17L17 7M9 7h8v8',
      play: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM10 8l6 4l-6 4z',
      home: 'M4 11l8-7l8 7M6 10v10h12V10M10 20v-6h4v6',
      user: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM5 20a7 7 0 0 1 14 0'
    };
    const createIcon = (name) => {
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', iconPaths[name] || iconPaths.link);
      svg.append(path);
      return svg;
    };
    send.append(createIcon('send'));
    send.addEventListener('click', () => {
      results.querySelector('.nav-directory-link')?.click();
    });

    // Pie de página en mosaico. El logotipo (.footer-brand) no se toca.
    const footerLinks = doc.querySelector('.home-footer .footer-links');
    if (footerLinks) {
      const onHome = location.pathname === '/' || location.pathname === '/index.html';
      const tiles = [
        ['/', 'Inicio', 'home'],
        ['/biografia/', 'Biografía', 'user'],
        ['/proyectos/', 'Proyectos', 'grid'],
        ['/timeline/', 'Cronología', 'clock'],
        ['/writeups/', 'Notas', 'note'],
        ['/evidencia/', 'Evidencias', 'shield'],
        ['/pgp/', 'PGP', 'key'],
        ['/feed/', 'Publicaciones', 'rss'],
        ['/credenciales/', 'Credenciales', 'medal'],
        ['/reto/', 'Reto', 'lock'],
        ['/terminal/', 'Terminal', 'terminal'],
        ['/play/', 'MICRODOOM', 'game'],
        ['https://github.com/xlfr4n?tab=repositories', 'Repos', 'code'],
        ['/#contacto', 'Contacto', 'mail']
      ];
      const known = new Set(tiles.map((tile) => tile[0]));
      [...footerLinks.querySelectorAll('a')].forEach((link) => {
        if (!known.has(link.getAttribute('href'))) link.remove();
      });
      const here = (location.pathname.replace(/\/+$/, '') || '/');
      tiles.forEach(([href, label, icon], index) => {
        // Se reutiliza el enlace existente para conservar su comportamiento.
        let link = footerLinks.querySelector('a[href="' + href + '"]');
        if (!link) { link = doc.createElement('a'); link.setAttribute('href', href); }
        if (href === '/' && onHome) link.setAttribute('href', '#inicio');
        if (href === '/#contacto' && onHome) link.setAttribute('href', '#contacto');
        if (href.startsWith('http')) {
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
        const text = doc.createElement('span');
        text.textContent = label;
        link.replaceChildren(createIcon(icon), text);
        link.style.setProperty('--i', String(index));
        try {
          const target = new URL(href, location.href);
          const targetPath = target.pathname.replace(/\/+$/, '') || '/';
          if (target.origin === location.origin && targetPath === here && !target.hash) {
            link.setAttribute('aria-current', 'page');
          }
        } catch { /* El destino no es una URL de esta web. */ }
        footerLinks.append(link);
      });
      footerLinks.classList.add('footer-tiles');
      if (!reducedMotion && 'IntersectionObserver' in window) {
        footerLinks.classList.add('will-reveal');
        const footerObserver = new IntersectionObserver((items) => {
          if (!items.some((item) => item.isIntersecting)) return;
          footerLinks.classList.add('is-in');
          footerObserver.disconnect();
        }, { threshold: 0.15 });
        footerObserver.observe(footerLinks);
      }
    }

    // typeMotto: el mismo lema, en el mismo compás. Se escribe, espera y se borra.
    const phrases = {
      es: 'Investigar → Construir → Comprobar → Documentar',
      en: 'Investigate → Build → Verify → Document'
    };
    let phrase = phrases[doc.documentElement.lang === 'en' ? 'en' : 'es'];
    const mottoNodes = [...doc.querySelectorAll('.hero-wordmark-subtitle, .intro-subtitle')];
    const typedNodes = mottoNodes.map((node) => {
      const typed = doc.createElement('span');
      typed.className = node.classList.contains('hero-wordmark-subtitle') ? 'hero-motto-typed' : 'motto-typed';
      typed.setAttribute('aria-hidden', 'true');
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', phrase);
      node.replaceChildren(typed);
      node.classList.add('is-typing');
      return typed;
    });
    if (typedNodes.length) {
      let index = 0;
      let deleting = false;
      const paint = (count) => {
        const text = phrase.slice(0, count);
        typedNodes.forEach((typed) => { typed.textContent = text; });
      };
      const applyPhrase = (next) => {
        phrase = phrases[next] || phrases.es;
        mottoNodes.forEach((node) => node.setAttribute('aria-label', phrase));
        index = Math.min(index, phrase.length);
        if (reducedMotion) paint(phrase.length);
      };
      doc.addEventListener('xlfr4n:locale', (event) => applyPhrase(event.detail && event.detail.lang));
      if (reducedMotion) {
        paint(phrase.length);
      } else {
        const step = () => {
          paint(index);
          let delay = deleting ? 34 : 68;
          if (!deleting && index >= phrase.length) {
            deleting = true;
            delay = 1500;
          } else if (deleting && index <= 0) {
            deleting = false;
            delay = 480;
          } else {
            index += deleting ? -1 : 1;
          }
          window.setTimeout(step, delay);
        };
        step();
      }
    }

    const normalizeSearch = (value) => String(value || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const renderDirectory = () => {
      const query = normalizeSearch(input.value.trim());
      const matches = entries.filter((entry) => {
        const haystack = normalizeSearch(entry.label + ' ' + entry.group + ' ' + entry.keywords);
        return query ? haystack.includes(query) : entry.group !== 'TECNOLOGÍAS';
      });
      results.replaceChildren();
      results.classList.toggle('is-filtering', Boolean(query));
      let order = 0;
      const groups = new Map();
      const rank = (group) => (groupOrder.indexOf(group) + 1) || groupOrder.length + 1;
      matches.sort((x, y) => rank(x.group) - rank(y.group));
      matches.forEach((entry) => {
        if (!groups.has(entry.group)) {
          const group = doc.createElement('section');
          group.className = 'nav-directory-group';
          group.dataset.group = entry.group;
          const label = doc.createElement('h3');
          label.className = 'nav-directory-group-label';
          label.textContent = groupNames[entry.group] || entry.group;
          const links = doc.createElement('div');
          links.className = 'nav-directory-group-links';
          group.append(label, links);
          groups.set(entry.group, links);
          results.append(group);
        }
        const link = doc.createElement('a');
        link.className = 'nav-directory-link';
        link.href = entry.href;
        link.style.setProperty('--i', String(order++));
        link.setAttribute('aria-label', entry.label);
        try {
          const target = new URL(entry.href, location.href);
          const here = location.pathname.replace(/\/+$/, '') || '/';
          const targetPath = target.pathname.replace(/\/+$/, '') || '/';
          if (target.origin === location.origin && targetPath === here && !target.hash) {
            link.setAttribute('aria-current', 'page');
          }
        } catch { /* El destino no es de esta web. */ }
        const text = doc.createElement('span');
        text.textContent = entry.short;
        if (entry.group !== 'TECNOLOGÍAS') link.append(createIcon(entry.icon));
        link.append(text);
        groups.get(entry.group).append(link);
      });
      if (!matches.length) {
        const empty = doc.createElement('p');
        empty.className = 'nav-directory-empty';
        empty.textContent = 'No se encontró ninguna sección. Prueba con otro término.';
        results.append(empty);
      }
    };
    input.addEventListener('input', renderDirectory);
    // Teclado: Intro abre el primer resultado; las flechas recorren los mosaicos.
    directory.addEventListener('keydown', (event) => {
      const links = [...results.querySelectorAll('.nav-directory-link')];
      if (!links.length) return;
      const index = links.indexOf(doc.activeElement);
      if (event.target === input) {
        if (event.key === 'Enter' && input.value.trim()) { event.preventDefault(); links[0].click(); }
        if (event.key === 'ArrowDown') { event.preventDefault(); links[0].focus(); }
        return;
      }
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step || index < 0) return;
      event.preventDefault();
      (links[index + step] || (step < 0 ? input : links[index])).focus();
    });
    renderDirectory();
  }
  // Portal oculto de Bildu8: escribir el nombre del comité fuera de un campo abre una entrada discreta.
  const bildu8Sequence = 'bildu8';
  let bildu8Typed = '';
  const revealBildu8Portal = () => {
    if (doc.querySelector('.bildu8-access-toast') || !doc.body) return;
    const toast = doc.createElement('aside');
    toast.className = 'bildu8-access-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    const copy = doc.createElement('div');
    const title = doc.createElement('strong');
    title.textContent = 'SEÑAL B8 DETECTADA';
    const message = doc.createElement('p');
    message.textContent = 'Bildu8 ha dejado una puerta abierta en el escritorio.';
    copy.append(title, message);

    const link = doc.createElement('a');
    link.href = '/bildu8/';
    link.textContent = 'ABRIR ARCHIVO ↗';

    const close = doc.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Cerrar aviso secreto');
    close.textContent = '×';
    close.addEventListener('click', () => toast.remove());

    toast.append(copy, link, close);
    doc.body.append(toast);
  };

  doc.addEventListener('keydown', (event) => {
    if (!doc.body || doc.body.classList.contains('bildu8-page')) return;
    const target = event.target;
    const typing = target && (
      target.isContentEditable ||
      /INPUT|TEXTAREA|SELECT/.test(target.tagName || '') ||
      target.closest?.('[contenteditable="true"]')
    );
    if (typing) {
      bildu8Typed = '';
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
    bildu8Typed = (bildu8Typed + event.key.toLowerCase()).slice(-bildu8Sequence.length);
    if (bildu8Typed === bildu8Sequence) {
      bildu8Typed = '';
      revealBildu8Portal();
    }
  });

  // Imágenes que no están en la cabecera ni en la intro: se descodifican tarde y no compiten con el primer pintado.
  const eagerRoot = 'header, .cinematic-intro, .cinema-hero, .profile-hero, .intro-lang-notice';
  doc.querySelectorAll('img').forEach((image) => {
    if (!image.hasAttribute('decoding')) image.decoding = 'async';
    if (image.closest(eagerRoot) || image.dataset.eager === '1') return;
    if (!image.hasAttribute('loading')) image.loading = 'lazy';
  });

})();
