(() => {
  'use strict';

  const doc = document;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  doc.documentElement.classList.add('js');

  // Keep the footer year current without requiring a build step.
  const year = String(new Date().getFullYear());
  doc.querySelectorAll('[data-year]').forEach((node) => { node.textContent = year; });

  // Mark the current section/page where a conventional nav is present.
  const currentPath = window.location.pathname.replace(/\/+$/, '/') || '/';
  doc.querySelectorAll('.navlinks a, .primary-nav a').forEach((link) => {
    try {
      const target = new URL(link.href, window.location.href);
      if (!target.hash && target.origin === window.location.origin && target.pathname.replace(/\/+$/, '/') === currentPath) {
        link.setAttribute('aria-current', 'page');
      }
    } catch { /* Ignore malformed or non-navigation links. */ }
  });

  // Homepage section navigation follows the section currently in view.
  const sectionLinks = [...doc.querySelectorAll('.site-header .primary-nav a[href^="#"]')];
  const sectionTargets = sectionLinks
    .map((link) => doc.getElementById(link.hash.slice(1)))
    .filter(Boolean);
  if (sectionTargets.length && 'IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver((entries) => {
      const current = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!current) return;
      sectionLinks.forEach((link) => {
        if (link.hash === '#' + current.target.id) {
          link.setAttribute('aria-current', 'location');
        } else if (link.getAttribute('aria-current') === 'location') {
          link.removeAttribute('aria-current');
        }
      });
      doc.querySelector('.site-header .primary-nav a[href="/"]')?.removeAttribute('aria-current');
    }, { rootMargin: '-34% 0px -56% 0px', threshold: 0 });
    sectionTargets.forEach((section) => sectionObserver.observe(section));
  }

  // Compact local clock replaces the former theme switch and mobile menu control.
  const header = doc.querySelector('.site-header, .nav');
  if (header && !header.querySelector('.header-clock')) {
    const clock = doc.createElement('time');
    clock.className = 'header-clock';
    clock.setAttribute('aria-label', 'Hora local');
    clock.title = 'Hora local';
    const formatter = new Intl.DateTimeFormat('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    });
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
    updateClock();
    doc.addEventListener('visibilitychange', () => {
      if (!doc.hidden) updateClock();
    });
  }

 
  // Shared accessible mobile navigation for every site section.
  const menuToggle = header?.querySelector('.menu-toggle');
  const primaryNav = header?.querySelector('.primary-nav');
  if (menuToggle && primaryNav) {
    const mobileNavQuery = window.matchMedia('(max-width: 980px)');
    const setMenuOpen = (open, restoreFocus = false) => {
      const isOpen = Boolean(open && mobileNavQuery.matches);
      menuToggle.setAttribute('aria-expanded', String(isOpen));
      menuToggle.setAttribute('aria-label', isOpen ? 'Cerrar navegación' : 'Abrir navegación');
      primaryNav.classList.toggle('is-open', isOpen);
      primaryNav.setAttribute('aria-hidden', String(!isOpen && mobileNavQuery.matches));
      doc.documentElement.classList.toggle('menu-open', isOpen);
      doc.body?.classList.toggle('menu-open', isOpen);
      if (restoreFocus && !isOpen) {
        try { menuToggle.focus({ preventScroll: true }); }
        catch { menuToggle.focus(); }
      }
    };

    menuToggle.addEventListener('click', () => {
      setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
    });
    primaryNav.addEventListener('click', (event) => {
      if (event.target.closest('a[href]')) setMenuOpen(false);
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
    setMenuOpen(false);
  }

  // Reveal motion is progressive enhancement; content remains visible without JS/Observer.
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

  // Project filtering works for category chips and technology chips.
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
      if (count) count.textContent = `${visible} ${visible === 1 ? 'proyecto' : 'proyectos'}`;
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

  // Add a small, friendly acknowledgement to the Bildu8 easter egg from the terminal.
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


  // Client-side writeup search and category filters.
  const writeupCards = [...doc.querySelectorAll('[data-writeup]')];
  const writeupSearch = doc.querySelector('#writeup-search');
  const writeupFilters = [...doc.querySelectorAll('[data-writeup-filter]')];
  let writeupCategory = 'all';
  const filterWriteups = () => {
    const query = (writeupSearch?.value || '').trim().toLowerCase();
    let visible = 0;
    writeupCards.forEach((card) => {
      const categoryMatch = writeupCategory === 'all' || card.dataset.category === writeupCategory;
      const searchMatch = !query || (card.dataset.search + ' ' + card.textContent).toLowerCase().includes(query);
      card.hidden = !(categoryMatch && searchMatch);
      if (!card.hidden) visible += 1;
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

  const articleBody=doc.querySelector('.article-body');
  if(articleBody){
    const words=articleBody.textContent.trim().split(/\s+/).filter(Boolean).length;
    const minutes=Math.max(1,Math.ceil(words/220));
    doc.querySelectorAll('[data-reading-time]').forEach((node)=>{node.textContent=minutes+' min de lectura';});
  }


  // Global module directory: fixed routes + live project/note cards + the complete tool stack.
  const siteHeader = doc.querySelector('.site-header');
  if (siteHeader) {
    const openPaletteButton = doc.createElement('button');
    openPaletteButton.type = 'button';
    openPaletteButton.className = 'command-open';
    openPaletteButton.setAttribute('aria-label', 'Abrir módulos y búsqueda global');
    const buttonLabel = doc.createElement('span');
    buttonLabel.textContent = 'Módulos';
    const buttonShortcut = doc.createElement('kbd');
    buttonShortcut.textContent = '⌘K';
    openPaletteButton.append(buttonLabel, buttonShortcut);
    siteHeader.insertBefore(openPaletteButton, siteHeader.querySelector('.header-cta'));

    const dialog = doc.createElement('dialog');
    dialog.className = 'command-dialog';
    dialog.setAttribute('aria-labelledby', 'command-title');
    dialog.setAttribute('aria-describedby', 'command-description');
    const panel = doc.createElement('div');
    panel.className = 'command-panel';
    const kicker = doc.createElement('p');
    kicker.className = 'command-kicker';
    kicker.textContent = 'DIRECTORIO / XLFR4N';
    const title = doc.createElement('h2');
    title.id = 'command-title';
    title.textContent = 'Módulos';
    const description = doc.createElement('p');
    description.id = 'command-description';
    description.className = 'command-description';
    description.textContent = 'Busca páginas, proyectos, notas, herramientas y recursos del laboratorio.';
    const input = doc.createElement('input');
    input.type = 'search';
    input.className = 'command-input';
    input.placeholder = 'Buscar un módulo, proyecto o herramienta…';
    input.setAttribute('aria-label', 'Buscar módulos, proyectos y herramientas');
    input.setAttribute('autocomplete', 'off');
    const results = doc.createElement('div');
    results.className = 'command-results';
    results.setAttribute('role', 'region');
    results.setAttribute('aria-label', 'Resultados del directorio');
    const close = doc.createElement('button');
    close.type = 'button';
    close.className = 'command-close';
    close.textContent = 'Cerrar · Esc';
    panel.append(kicker, title, description, input, results, close);
    dialog.append(panel);
    doc.body.append(dialog);

    const entries = [];
    const knownEntries = new Set();
    const addEntry = (entry) => {
      if (!entry || !entry.label || !entry.href) return;
      let href;
      try { href = new URL(entry.href, location.origin).href; } catch { return; }
      const key = entry.group === 'TECNOLOGÍAS' ? href + '|' + entry.label.toLowerCase() : href;
      if (knownEntries.has(key)) return;
      knownEntries.add(key);
      entries.push({
        label: entry.label, href, group: entry.group || 'OTROS',
        keywords: entry.keywords || '', searchOnly: Boolean(entry.searchOnly)
      });
    };

    const modules = [
      { label: 'Inicio', href: '/#inicio', group: 'PORTADA', keywords: 'home portada identidad xLFr4n principal' },
      { label: 'Biografía', href: '/#biografia', group: 'PORTADA', keywords: 'francisco calderon perfil edad presentación sobre mi' },
      { label: 'Proyectos', href: '/proyectos/', group: 'PORTADA', keywords: 'catálogo proyectos trabajos repositorios portfolio' },
      { label: 'Stack y laboratorio', href: '/#stack', group: 'PORTADA', keywords: 'tecnologías herramientas lenguajes laboratorio stack' },
      { label: 'Contacto', href: '/#contacto', group: 'PORTADA', keywords: 'correo email proton perfiles github' },

      { label: 'Cronología', href: '/timeline/', group: 'REGISTROS', keywords: 'timeline historia historial fechas actividad trayectoria evolución' },
      { label: 'Notas técnicas', href: '/writeups/', group: 'REGISTROS', keywords: 'writeups documentación informes publicaciones atom' },
      { label: 'Evidencias', href: '/evidencia/', group: 'REGISTROS', keywords: 'fuentes pruebas evidencias procedencia htb' },
      { label: 'Feed de notas (Atom)', href: '/feed.xml', group: 'REGISTROS', keywords: 'rss suscripción publicaciones feed atom' },

      { label: 'xLFr4n-OSINT · nota técnica', href: '/writeups/osint-provenance/', group: 'INFORMES', keywords: 'osint provenance trazabilidad fuentes procedencia evidencia' },
      { label: 'xLFr4n-Entorno · nota técnica', href: '/writeups/xlfr4n-entorno/', group: 'INFORMES', keywords: 'linux bspwm escritorio entorno alfred arch' },
      { label: 'Plantilla de informe', href: '/writeups/template/', group: 'INFORMES', keywords: 'report plantilla auditoría seguridad documentación' },

      { label: 'Reto criptográfico', href: '/reto/', group: 'LABORATORIO', keywords: 'kyc cifrado criptografía pgp age desafío reto' },
      { label: 'Terminal', href: '/terminal/', group: 'LABORATORIO', keywords: 'consola comandos shell neofetch hardware' },
      { label: 'MICRODOOM', href: '/play/', group: 'LABORATORIO', keywords: 'juego demo javascript canvas jugar' },

      { label: 'xLFr4n-OSINT', href: 'https://github.com/xlfr4n/xLFr4n-OSINT', group: 'PROYECTOS', keywords: 'python reconnaissance security bug bounty investigación' },
      { label: 'xLFr4n-Entorno', href: '/writeups/xlfr4n-entorno/', group: 'PROYECTOS', keywords: 'linux bspwm escritorio privado' },
      { label: 'Habbo Furni Radar', href: 'https://github.com/xlfr4n/xLFr4n-Habbo-Furni-Radar', group: 'PROYECTOS', keywords: 'habbo collectibles python data automation' },
      { label: 'FMCP Labs', href: 'https://www.fmcplabs.com/', group: 'PROYECTOS', keywords: 'web desarrollo productos herramientas' },

      { label: 'GitHub · perfil', href: 'https://github.com/xlfr4n', group: 'PERFILES', keywords: 'repositorios código github' },
      { label: 'Hack The Box · perfil', href: 'https://profile.hackthebox.com/profile/01a0a640-d278-7014-8810-1c5c3f860d44', group: 'PERFILES', keywords: 'htb ciberseguridad labs' }
    ];
    modules.forEach(addEntry);

    const stackTools = [
      'HTML5','CSS3','JavaScript','Python','Node.js','Bash','Linux','Arch Linux','Kali Linux','BSPWM',
      'Git','GitHub','GitHub Actions','GitHub Pages','Vercel','Cloudflare Workers','Groq','Tailscale',
      'Burp Suite','Nmap','Wireshark','Hack The Box','OWASP','Visual Studio Code','Playwright','pytest',
      'npm','Three.js','SQLite','iOS','Scriptable','OpenSSL','SVG','WebGL','Markdown','JSON','YAML',
      'OpenPGP','AGE','Canvas API'
    ];
    stackTools.forEach((name) => addEntry({
      label: name, href: '/#stack', group: 'TECNOLOGÍAS',
      keywords: 'stack herramienta tecnología laboratorio desarrollo seguridad',
      searchOnly: true
    }));

    // Add page-specific cards without replacing the complete site-wide directory.
    doc.querySelectorAll('.project-card, .research-card').forEach((node) => {
      const link = node.querySelector('a[href]');
      const label = (node.querySelector('h3')?.textContent || node.querySelector('h2')?.textContent || '').trim();
      if (link && label) addEntry({
        label, href: link.href, group: node.matches('.research-card') ? 'INFORMES' : 'PROYECTOS',
        keywords: node.textContent.toLowerCase()
      });
    });
    doc.querySelectorAll('.primary-nav a[href], .footer-module-nav a[href]').forEach((link) => {
      const label = link.textContent.trim();
      if (label) addEntry({ label, href: link.href, group: 'NAVEGACIÓN', keywords: label.toLowerCase() });
    });

    const normalizeSearch = (value) => String(value || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const renderResults = () => {
      const query = normalizeSearch(input.value.trim());
      const matches = entries.filter((entry) => {
        if (!query && entry.searchOnly) return false;
        const haystack = normalizeSearch(entry.label + ' ' + entry.group + ' ' + entry.keywords);
        return !query || haystack.includes(query);
      }).slice(0, 36);
      results.replaceChildren();
      let activeGroup = '';
      let groupNode = null;
      matches.forEach((entry) => {
        if (entry.group !== activeGroup) {
          activeGroup = entry.group;
          groupNode = doc.createElement('section');
          groupNode.className = 'command-group';
          const heading = doc.createElement('h3');
          heading.className = 'command-group-label';
          heading.textContent = activeGroup;
          groupNode.append(heading);
          results.append(groupNode);
        }
        const link = doc.createElement('a');
        link.className = 'command-result';
        link.href = entry.href;
        const label = doc.createElement('span');
        label.className = 'command-result-label';
        label.textContent = entry.label;
        const arrow = doc.createElement('span');
        arrow.className = 'command-result-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '↗';
        link.append(label, arrow);
        groupNode.append(link);
      });
      if (!matches.length) {
        const empty = doc.createElement('p');
        empty.className = 'command-empty';
        empty.textContent = 'No se encontraron módulos. Prueba con otro término.';
        results.append(empty);
      }
    };
    const openPalette = () => {
      if (!dialog.open) dialog.showModal();
      input.value = '';
      renderResults();
      input.focus();
    };
    openPaletteButton.addEventListener('click', openPalette);
    close.addEventListener('click', () => dialog.close());
    input.addEventListener('input', renderResults);
    results.addEventListener('click', (event) => {
      if (event.target.closest('a')) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (doc.contains(openPaletteButton)) openPaletteButton.focus();
    });
    doc.addEventListener('keydown', (event) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(doc.activeElement?.tagName || '');
      if ((event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing)) {
        event.preventDefault();
        openPalette();
      }
      if (event.key === 'Tab' && dialog.open) {
        const focusable = [...dialog.querySelectorAll('input,button,a[href]')].filter((el) => !el.disabled);
        if (!focusable.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  }

  // Hidden Bildu8 portal: typing the committee name on a page (outside inputs) reveals a discreet entry.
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

})();
