import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(path, 'utf8');
const readJson = (path) => JSON.parse(read(path));

const home = read('index.html');
const css = read('assets/css/portfolio.css');
const homeCss = read('assets/css/home-cinema.css');
const refreshCss = read('assets/css/home-refresh.css');
const sharedJs = read('assets/xlfr4n.js');
const chromeCss = read('assets/css/site-chrome.css');
const identityCss = read('assets/css/xlfr4n-identity.css');
const identityJs = read('assets/3d/xlfr4n-identity.js');
const cinemaJs = read('assets/cinema.js');
const projectsPage = read('proyectos/index.html');
const evidencePage = read('evidencia/index.html');
const timelinePage = read('timeline/index.html');
const writeupsPage = read('writeups/index.html');
const feedPage = read('feed/index.html');
const feedCss = read('assets/css/feed.css');
const feedJs = read('assets/js/feed.js');
const article = read('writeups/osint-provenance/index.html');
const reportTemplate = read('writeups/template/index.html');
const entornoNote = read('writeups/xlfr4n-entorno/index.html');
const privateAccessJs = read('assets/js/private-access.js');
const credentialsPage = read('credenciales/index.html');
const credentialsCss = read('assets/css/credenciales.css');
const entornoNoteCss = read('assets/css/entorno-note.css');
const entornoNoteJs = read('assets/js/entorno-note.js');
const alfredOrbJs = read('assets/js/alfred-energy-orb.js');
const alfredOrbCss = read('assets/css/alfred-energy-orb.css');
const challenge = read('reto/index.html');
const challengeJs = read('reto/challenge.js');
const registrationJs = read('reto/registration.js');
const terminal = read('terminal/index.html');
const terminalJs = read('terminal/terminal.js');
const terminalCss = read('assets/css/terminal.css');
const bildu8 = read('bildu8/index.html');
const bildu8Js = read('bildu8/portal.js');
const bildu8Css = read('bildu8/portal.css');
const play = read('play/index.html');
const errorPage = read('404.html');
const githubSync = read('assets/github-public.js');

const projects = readJson('data/projects.json');
const evidence = readJson('data/evidence.json');
const timeline = readJson('data/timeline.json');
const writeups = readJson('data/writeups.json');
const htb = readJson('data/htb.json');
const platforms = readJson('data/security-platforms.json');
const contact = readJson('data/contact.json');

assert.ok(home.includes('<title>Francisco Calderón | xLFr4n'), 'home title must lead with the personal name');
assert.ok(home.includes('id="cinematic-intro"') && home.includes('id="skip-intro"'), 'cinematic intro and skip control must exist');
assert.ok(identityCss.includes('.identity-anchor--full') && identityCss.includes('.home-footer .footer-brand .identity-anchor--full') && identityJs.includes("mode: 'header'") && identityJs.includes("mode: 'footer'") && identityJs.includes("mode: 'intro'") && identityJs.includes("mode: 'hero'") && !identityJs.includes("mode: 'wordmark'") && identityJs.includes('stableBrand || reduced ? 0') && !chromeCss.includes('xlfr4n-wordmark-animated.svg'), 'shared header and footer must use one stable 3D identity lockup');
assert.ok(home.includes('assets/scene/hero-atrium.svg') && home.includes('assets/cinema.js'), 'home must load the local scene and cinematic controller');
assert.ok(home.includes('id="intro-stage-count"') && home.includes('id="intro-status"'), 'intro must expose the stage counter and milestone-based progress status');
assert.ok(home.includes('id="biografia"') && home.includes('id="projects"') && home.includes('id="stack"') && home.includes('id="contacto"') && !home.includes('id="investigacion"'), 'home must expose core sections without duplicating the dedicated timeline');
assert.ok(home.includes('id="project-grid"') && (home.match(/data-project-id=/g) || []).length === 5, 'home must show five compact selected project cards');
assert.ok(credentialsPage.includes('Introduction to Cybersecurity') && credentialsPage.includes('Privacidad y protección de datos') && credentialsPage.includes('Introducción a Linux') && credentialsPage.includes('Gestión de paquetes') && credentialsPage.includes('https://mastermind.ac/usuario/certificado/aa4da1f74864453e9a05fa94fd22c4f6'), 'credentials page must show Cisco and Mastermind certificates with a short skills summary');
assert.ok(!credentialsPage.includes('<a href="/proyectos/" aria-current="page">'), 'credentials page must not highlight Projects as the current section');
assert.ok(home.includes('id="credenciales-preview"') && home.includes('href="/credenciales/"') && home.includes('class="credential-teaser"') && home.includes('Dos acreditaciones verificables') && !home.includes('CISCO NETWORKING ACADEMY') && !home.includes('data-share-badge-id="d001cb9a-681b-43c1-bc51-ebedd3111943"'), 'homepage must show a compact credentials teaser that links to the dedicated page');
assert.ok(credentialsPage.includes('https://www.credly.com/badges/d001cb9a-681b-43c1-bc51-ebedd3111943/public_url') && credentialsPage.includes('../assets/credenciales/cisco-introduction-to-cybersecurity.png') && credentialsPage.includes('../assets/credenciales/mastermind-introduccion-a-linux.png') && !credentialsPage.includes('cdn.credly.com'), 'credentials must use the local certificate art and the public verification links, without a third-party embed');
assert.ok(credentialsPage.includes("script-src 'self';") && credentialsPage.includes("frame-src 'none';") && credentialsCss.includes('.credential-piece') && credentialsCss.includes('credential-drift') && credentialsCss.includes('@media(max-width:760px)') && credentialsCss.includes('prefers-reduced-motion') && !credentialsCss.includes('.credential-record'), 'the credentials page must stay self-hosted, responsive, and free of the old bordered record');
assert.ok(credentialsCss.includes('html[data-theme="light"] .credentials-intro h1{color:#1c1915}') && credentialsCss.includes('html[data-theme="light"] .credentials-kicker{color:#8a5e2b}') && !credentialsCss.includes('.home-refresh .credential-teaser-copy strong{color:#1c1915}'), 'light theme must recolor only the credentials page; the homepage teaser stays on the dark home');
assert.ok(sharedJs.includes("{ label: 'Credenciales', short: 'Credenciales', icon: 'medal', href: '/credenciales/', group: 'REGISTROS'") && sharedJs.includes("['/feed/', 'Publicaciones', 'rss'],\n        ['/credenciales/', 'Credenciales', 'medal']") && !sharedJs.includes("group: 'CREDENCIALES'") && !sharedJs.includes('Cisco · Ciberseguridad') && sharedJs.includes('a4.4 4.4 0 1 1 0 8.8'), 'credentials must leave the dropdown group and sit after Publications with the medal icon');
assert.ok(home.includes('href="/reto/"'), 'home must link the crypto challenge');
assert.ok(home.includes('application/ld+json') && home.includes('ProfilePage'), 'home must expose structured profile data');
assert.ok(home.includes('profile.hackthebox.com/profile/01a0a640-d278-7014-8810-1c5c3f860d44'), 'home must retain the supplied public HTB profile');
assert.ok(!/class="lvl">\s*24\s*</.test(home) && !/Apprentice/i.test(home), 'home must not publish unverified HTB level or rank');
assert.ok(home.includes('href="./assets/css/portfolio.css?v=20261227-es-01"') && home.includes('src="./assets/xlfr4n.js?v=20261230-credenciales-02"') && home.includes('xlfr4n-identity.js?v=identity-hero-07'), 'home must use current cache-busted shared assets and the letters-only centre wordmark');
assert.ok(home.includes('data-copy-email') && sharedJs.includes('[data-copy-email]'), 'home copy-email control must be handled by the shared script');
assert.ok(home.includes('class="tech-grid"') && (home.match(/class="tech-icon"/g) || []).length === 36, 'homepage must show its 36-icon aligned technology grid');

for (const token of ['.cinema-hero', '.cinematic-intro', '.intro-sequence', '.hero-atmosphere', '.home-tech-filters', '.home-writeup-strip', '.home-stack-grid', '.focus-grid', '.home-project-grid', '.challenge-preview', 'prefers-reduced-motion']) {
  assert.ok(homeCss.includes(token), 'home stylesheet missing ' + token);
}
for (const token of ['nav-directory-input', 'nav-directory-results', 'IntersectionObserver', 'writeup-search', 'project-grid']) {
  assert.ok(sharedJs.includes(token), 'existing global interactions missing ' + token);
}
for (const token of ['playIntro', 'skip-intro', 'data-replay-intro', 'ResizeObserver', 'requestAnimationFrame', 'prefers-reduced-motion']) {
  assert.ok(cinemaJs.includes(token), 'cinematic controller missing ' + token);
}

const livePages = [
  ['index.html', home], ['credenciales/index.html', credentialsPage], ['proyectos/index.html', projectsPage], ['evidencia/index.html', evidencePage],
  ['timeline/index.html', timelinePage], ['writeups/index.html', writeupsPage], ['feed/index.html', feedPage],
  ['biografia/index.html', read('biografia/index.html')],
  ['pgp/index.html', read('pgp/index.html')],
  ['writeups/osint-provenance/index.html', article], ['writeups/xlfr4n-entorno/index.html', entornoNote], ['writeups/template/index.html', reportTemplate],
  ['reto/index.html', challenge], ['terminal/index.html', terminal], ['play/index.html', play], ['404.html', errorPage], ['bildu8/index.html', bildu8]
];
const sharedHeader = projectsPage.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0];
const homeHeader = home.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0];
const sharedFooter = projectsPage.match(/<footer class="home-footer">[\s\S]*?<\/footer>/)?.[0];
const homeFooter = home.match(/<footer class="home-footer">[\s\S]*?<\/footer>/)?.[0];
const normalizeChrome = (markup) => markup?.replace(/>\s+</g, '><').replace(/\s+/g, ' ').replace(/ aria-current="page"/g, '').trim();
assert.ok(sharedHeader && homeHeader && sharedFooter && homeFooter, 'homepage and inner pages must define their site chrome');
assert.ok(homeFooter.includes('class="footer-links"') && homeFooter.includes('href="/timeline/"') && homeFooter.includes('Cronología') && homeFooter.includes('href="/writeups/"') && !homeFooter.includes('footer-module-nav'), 'homepage footer must provide a simple link row and direct chronology shortcut');
assert.ok(homeHeader.includes('href="#biografia"') && homeHeader.includes('href="#projects"') && homeHeader.includes('href="#stack"') && homeHeader.includes('href="#contacto"') && !homeHeader.includes('href="#investigacion"'), 'homepage header must link core sections without a duplicate timeline entry');
assert.ok(homeHeader.includes('href="https://github.com/xlfr4n"') && !homeHeader.includes('href="/writeups/'), 'homepage header must prioritize GitHub and avoid a long page directory');
assert.ok(sharedJs.includes('nav-directory') && sharedJs.includes('primary-nav-shortcuts') && sharedJs.includes("menuToggle.addEventListener('click'") && !sharedJs.includes("buttonLabel.textContent = 'Módulos'") && !sharedJs.includes('command-dialog'), 'the hamburger drawer must own the complete directory without a separate Módulos button or dialog');
for (const [path, html] of livePages) {
  const pageHeader = html.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0];
  const pageFooter = html.match(/<footer class="home-footer">[\s\S]*?<\/footer>/)?.[0];
  if (path !== 'index.html') {
    assert.equal(normalizeChrome(pageHeader), normalizeChrome(sharedHeader), 'inner-page header identity and navigation must remain consistent on ' + path);
  }
  if (path !== 'index.html') assert.equal(normalizeChrome(pageFooter), normalizeChrome(sharedFooter), 'inner-page footer must remain consistent on ' + path);
  assert.ok(html.includes('site-chrome.css'), 'shared chrome stylesheet must load on ' + path);
}
for (const token of [
  '.site-header{',
  '@media(max-width:980px)',
  '.site-header .menu-toggle,',
  '.site-header .primary-nav.is-open',
  'grid-template-columns:minmax(128px,164px) minmax(0,1fr) minmax(180px,250px) auto',
  '-webkit-backdrop-filter:none;backdrop-filter:none'
]) {
  assert.ok(chromeCss.includes(token), 'shared responsive chrome missing ' + token);
}
assert.ok(sharedJs.includes("const menuToggle = header?.querySelector('.menu-toggle')") &&
  sharedJs.includes("primaryNav.classList.toggle('is-open', isOpen)") &&
  sharedJs.includes("event.key === 'Escape'"),
  'all sections must share a working accessible mobile navigation controller');
assert.ok(!homeCss.includes('.home-page .site-header .menu-toggle{display:none!important}') &&
  !homeCss.includes('.home-page .site-header .primary-nav{position:static!important') &&
  !css.includes('Minimal shared header: local digital clock, no theme or hamburger controls.'),
  'page-specific legacy mobile header overrides must not compete with shared chrome');
for (const [path, html] of livePages) {
  assert.ok(html.includes('Content-Security-Policy'), 'CSP must exist on ' + path);
  assert.ok(html.includes('portfolio.css'), 'shared stylesheet must be used on ' + path);
  assert.ok(!html.includes('assets/xlfr4n.css') && !html.includes('assets/article.css'), 'legacy stylesheet reference remains in ' + path);
  assert.ok(!html.includes('https://xlfr4n.github.io/xLFr4n/'), 'legacy project-site URL remains in ' + path);
}

assert.ok(projectsPage.includes('xLFr4n-OSINT') && projectsPage.includes('REPO PRIVADO') && projectsPage.includes('FMCP Labs'), 'project register must keep principal projects and visibility labels');
assert.ok(projectsPage.includes('id="github-public-load"') && githubSync.includes('api.github.com/users/xlfr4n/repos'), 'opt-in GitHub public lookup must remain');
assert.ok(!evidencePage.includes('Herramientas que nombro') && !evidencePage.includes('id="stack-burp"') && !evidencePage.includes('Fechas, en la cronología') && evidencePage.includes('stack-icons.svg#blackarch') && (evidencePage.match(/class="evidence-mark"/g) || []).length === 36, 'evidence page shows the full logo stack, with BlackArch, and without the declared-tool cards');
assert.ok(timelinePage.includes('timeline-item') && timeline.length > 0, 'timeline route and data must exist');
assert.ok(writeupsPage.includes('NOTE_001') && writeupsPage.includes('NOTE_002') && writeupsPage.includes('application/atom+xml') && writeupsPage.includes('../feed.xml') && writeupsPage.includes('../feed/') && writeupsPage.includes('./template/'), 'writeups index must expose publications, the visual subscription guide and the Atom endpoint');
assert.ok(feedPage.includes('<title>Publicaciones — xLFr4n') && feedPage.includes('application/atom+xml') && feedPage.includes('https://xlfr4n.github.io/feed.xml'), 'visual feed page must advertise the canonical Atom endpoint');
assert.ok(feedPage.includes('NOTE_001') && feedPage.includes('NOTE_002') && feedPage.includes('data-copy-feed'), 'visual feed page must show the two notes and its copy action');
assert.ok(feedJs.includes('navigator.clipboard') && feedCss.includes('.feed-copy-button'), 'feed URL copy action must be wired and styled');
assert.ok(feedPage.includes('RSS / Atom') && feedPage.includes('lector') && feedPage.includes('/feed.xml'), 'feed page must explain reader-based subscription instead of pretending the page subscribes the visitor');
assert.ok(article.includes('provenance.source_url') && article.includes('observed_at'), 'OSINT note must document provenance');
assert.ok(entornoNote.includes('FIELD NOTE / 002') && entornoNote.includes('xLFr4n-Entorno') && entornoNote.includes('data-private-note') && entornoNote.includes('../../assets/js/private-access.js') && privateAccessJs.includes("dialog.id = 'private-access-dialog'"), 'Entorno note must use the shared private-repository notice');
assert.ok(entornoNote.includes('id="alfred-energy-orb-home"') && entornoNote.includes('data-orb-mode="working"') && entornoNote.includes('Vista de demostración'), 'Entorno note must embed ALFRED orb and disclose manual preview states');
assert.ok(entornoNote.includes('no controla BSPWM') && entornoNote.includes('no ejecuta comandos') && entornoNote.includes('integración con el escritorio todavía no está activa'), 'ALFRED integration must state current limits accurately');
assert.ok(entornoNoteCss.includes('#entorno-matrix') && entornoNoteCss.includes('prefers-reduced-motion') && entornoNoteCss.includes('.entorno-private-dialog'), 'Entorno note CSS must include Matrix, reduced motion and private dialog styling');
assert.ok(entornoNoteJs.includes('IntersectionObserver') && privateAccessJs.includes('sessionStorage') && entornoNoteJs.includes('data-orb-mode') && entornoNoteJs.includes('visibilitychange'), 'Entorno note JS and shared access controller must include reveal, notice, orb preview and page-visibility handling');
assert.ok(alfredOrbJs.includes('Orbe de energía de ALFRED') && alfredOrbJs.includes('webglcontextlost') && alfredOrbJs.includes('__alfredOrbDispose'), 'Embedded orb must retain ALFRED WebGL lifecycle');
assert.ok(alfredOrbCss.includes('.presence-home-glow') && alfredOrbCss.includes('aura azul en reposo') && alfredOrbCss.includes('núcleo de oro cálido'), 'Embedded orb must preserve ALFRED blue aura and warm core identity');
assert.ok(reportTemplate.includes('Scope') && reportTemplate.includes('Evidencia saneada') && reportTemplate.includes('Limitaciones') && reportTemplate.includes('Mitigación'), 'report template must cover scope, evidence, limitations and remediation');

assert.ok(challenge.includes('EN PREPARACIÓN') && challenge.includes('No es posible garantizar que una IA no ayude'), 'challenge page must be honest about AI limitations');
assert.ok(challenge.includes('observación y comprobación fuera de la web') && challenge.includes('no se publicará íntegra en el HTML, CSS o JavaScript'), 'challenge design must remain layered and must not expose decisive material to the client');
assert.ok(challenge.includes('respuesta esperada no se incluirá en HTML, CSS, JavaScript'), 'challenge must not expose answer material to the client');
assert.ok(challenge.includes('data-enabled="false"') && challenge.includes('Canje cerrado'), 'challenge validator must remain disabled until the physical challenge is finalized');
assert.ok(challenge.includes('src="./challenge.js"') && challenge.includes('https://xlfr4n-crypto-challenge.xlfr4n.workers.dev'), 'challenge page must load the client and allow its exact Worker endpoint in CSP');
assert.ok(challengeJs.includes('form.dataset.enabled !== "true"'), 'challenge client must fail closed while participation is disabled');
assert.ok(challengeJs.includes('credentials: "omit"') && challengeJs.includes('cache: "no-store"'), 'challenge client must not send credentials or cache validation requests');
assert.ok(challengeJs.includes('method: "POST"') && challengeJs.includes('JSON.stringify({ code, participantToken })'), 'challenge client must submit code with its registered participant token');
assert.ok(challenge.includes('data-registration-form') && challenge.includes('data-enabled="false"'), 'private participant registration must remain closed by default');
assert.ok(registrationJs.includes('/api/register/challenge') && registrationJs.includes('/api/register/complete'), 'registration client must use the server-side PGP proof endpoints');
assert.ok(registrationJs.includes('sessionStorage.setItem(tokenStorageKey'), 'participant token must stay in the current browser session');
assert.ok(challenge.includes('data-stat-in-progress') && challenge.includes('data-stat-completed'), 'public page must expose only aggregate progress counters');
assert.ok(!challengeJs.includes('CHALLENGE_SIGNING_KEY') && !challengeJs.includes('RATE_LIMIT_SECRET'), 'private Worker secrets must never appear in the client');
assert.ok(read('docs/CRYPTO-CHALLENGE.md').includes('La validación de respuestas se realiza en servidor'), 'challenge security plan must define server-side validation');

assert.ok(terminalJs.includes("getJson('../data/projects.json')") && terminalJs.includes("getJson('../data/evidence.json')") && terminalJs.includes("getJson('../data/timeline.json')") && terminalJs.includes("getJson('../data/writeups.json')"), 'terminal must consume the shared public JSON catalogues');
assert.ok(terminalJs.includes('Object.create(null)') && terminalJs.includes('function bildu8') && terminalJs.includes('bildu8State.secondReview') && terminalJs.includes('line-bildu8-link') && terminal.includes('id="cmd"') && terminal.includes('id="termform"') && terminal.includes('<noscript>') && !terminalJs.includes('eval(') && !terminalJs.includes('new Function('), 'terminal must use a bounded command registry, preserve Bildu8 and provide a no-script fallback');
assert.ok(terminalJs.includes('destinationNames()') && terminalJs.includes('findProject(name)') && terminalJs.includes('terminalTheme') && terminalJs.includes('window.localStorage') && terminalJs.includes('terminal-keyboard-open'), 'terminal must derive project destinations from shared data and support persistent history, themes and mobile viewport handling');
assert.ok(!terminalJs.includes('xLFr4n-Kali-BSPWM') && terminal.includes('href="#cmd"') && terminal.includes('terminal.js?v=20261229-term-02') && terminal.includes('property="og:image"'), 'terminal must use current project names, direct input skip link, cache-busted script and social image');
assert.ok(terminalCss.includes('.terminal-core{display:grid;grid-template-rows:48px minmax(0,1fr) auto 34px') && terminalCss.includes('min-height:0!important') && terminalCss.includes('font:16px/1.4') && terminalCss.includes('prefers-reduced-motion') && terminalCss.includes('.line-error') && !terminalCss.includes('.terminal-mascot'), 'terminal CSS must keep the output scroll region separate from a fixed command prompt without decorative mascot');
assert.ok(!terminal.includes('terminal-page-footer') && !terminalCss.includes('.terminal-page-footer'), 'terminal must omit the redundant designed-by footer strip');
assert.ok(terminal.includes('id="terminal-matrix"') && terminalJs.includes('function startMatrixBackground()') && terminalJs.includes('startMatrixBackground();') && terminalJs.includes('document.hidden') && terminalJs.includes('columnGap = 19') && terminalJs.includes('rgba(4, 9, 15, 0.17)') && terminalCss.includes('.terminal-page::before') && terminalCss.includes('.terminal-page::after') && terminalCss.includes('.terminal-matrix{opacity:.62'), 'terminal must provide a visible animated hacker background with persistent glyph trails, visibility and reduced-motion handling');
assert.ok(terminalJs.includes('async function collectNeofetch()') && terminalJs.includes('async function buildNeofetchCard(options = {})') && terminalJs.includes("neofetch: (rest)") && terminalJs.includes('nav.hardwareConcurrency') && terminalJs.includes('nav.deviceMemory') && terminalJs.includes('WEBGL_debug_renderer_info') && terminalJs.includes('Storage Estimate API') && terminalJs.includes('Network Information API') && terminalCss.includes('.nf-card'), 'neofetch must collect browser-reported hardware, graphics, network and storage metrics');
assert.ok(terminalJs.includes("brands.find((entry) => entry && /Microsoft Edge|Opera|Google Chrome/i.test") && terminalJs.includes("'WebKit (iOS browser)'") && terminalJs.includes("? 'Blink' : /AppleWebKit"), 'neofetch must prioritize browser brands and distinguish Blink from WebKit accurately');
assert.ok(terminalJs.includes("logo.src = '../assets/logo.svg'") && terminal.includes('terminal.js?v=20261229-term-02') && terminalJs.includes('COPIAR INFORME') && terminalJs.includes('REESCANEAR') && terminalJs.includes('--full') && terminalJs.includes('--compact'), 'neofetch must use the official robot+wordmark and support full, compact, copy and rescan actions');
assert.ok(!terminal.includes('terminal-mascot') && !terminal.includes('data-cmd="bildu8 help"') && !terminalJs.includes('mascota') && !terminalJs.includes("const HIDDEN = new Set(['sudo', 'rm']);") && terminalJs.includes("'bildu8'"), 'terminal mascot must be removed and Bildu8 remain executable but undisclosed in the visible UI and autocomplete');
assert.ok(terminalJs.slice(terminalJs.indexOf('help: ()'), terminalJs.indexOf('about: ()')).includes('no todos los comandos') && !terminalJs.slice(terminalJs.indexOf('help: ()'), terminalJs.indexOf('about: ()')).includes('bildu8'), 'help must give only a subtle hint rather than disclose Bildu8');
assert.ok(sharedJs.includes("const bildu8Sequence = 'bildu8'") && sharedJs.includes("link.href = '/bildu8/'"), 'typing Bildu8 outside form fields must reveal a discreet portal entry');
assert.ok(bildu8.includes('noindex, nofollow') && bildu8.includes('ARCHIVO FUERA DE CATÁLOGO'), 'Bildu8 archive must remain unindexed and hidden from navigation');
for (const reference of ['TEMPLEOS', 'WINDOWS XP', 'GRAND THEFT AUTO', 'GOD OF WAR', 'MR. ROBOT', 'WALL‑E']) {
  assert.ok(bildu8.toUpperCase().includes(reference), 'hidden archive must include the cultural reference ' + reference);
}
assert.ok(bildu8Js.includes('data-launch') && bildu8Js.includes('data-b8-terminal') && bildu8Js.includes('plantClicks < 8'), 'hidden archive must provide working local app windows, terminal and plant easter egg');
assert.ok(bildu8Css.includes('@keyframes b8-glitch') && bildu8Css.includes('@keyframes b8-glyph-drift') && bildu8Css.includes('prefers-reduced-motion'), 'hidden archive must include ambient motion and reduced-motion support');
assert.ok(!read('sitemap.xml').includes('/bildu8/'), 'hidden Bildu8 archive must stay out of the public sitemap');

assert.ok(play.includes('rel="canonical"') && play.includes('href="/proyectos/"') && !play.includes('href="../status/"'), 'MICRODOOM canonical route and project link must remain');
assert.ok(play.includes('identity-anchor--full') && !play.includes('xlfr4n-mascot-animated.svg') && !play.includes('xlfr4n-wordmark-animated.svg'), 'MICRODOOM must use the shared 3D identity without legacy SVG layers');
assert.ok(errorPage.includes('class="error-identity"') && errorPage.includes('identity-anchor--full') && !errorPage.includes('xlfr4n-mascot-animated.svg') && !errorPage.includes('xlfr4n-wordmark.svg'), '404 page must use the shared 3D identity');
for (const path of ['assets/logo.svg','assets/favicon.svg','assets/xlfr4n-banner.svg','assets/archive/identity-past/README.md']) {
  assert.ok(fs.existsSync(path), 'legacy brand asset must remain available: ' + path);
}
assert.ok(home.includes('identity-anchor--full') && home.includes('identity-anchor--letters') && home.includes('assets/brand/xlfr4n-identity-social.svg') && read('assets/logo.svg').includes('xLFr4n'), 'the upper brand and the animated centre wordmark must use the current 3D xLFr4n identity');
assert.ok(!read('assets/archive/identity-past/xlfr4n-mascot.svg').includes('M3-8L-6 4H5M3-8V8'), 'robot chest must not contain the old 4-shaped mark');
const robotMotion = read('assets/archive/identity-past/xlfr4n-mascot-animated.svg');
assert.ok(robotMotion.includes('viewBox="-100 -112 200 216"') && robotMotion.includes('@keyframes fl') && robotMotion.includes('.fl{animation:fl 3.5s ease-in-out infinite}') && robotMotion.includes('.aR{animation:c3 14s ease-in-out infinite}') && robotMotion.includes('@media (prefers-reduced-motion:no-preference)'), 'robot SVG must include the new floating idle motion, articulated arm cycle and reduced-motion handling');
assert.ok(identityJs.includes('model.pose(clip, t)') && identityJs.includes("mode: 'intro'") && identityJs.includes("mode: 'header'") && !identityJs.includes("mode: 'wordmark'") && identityCss.includes('.identity-anchor--full'), 'homepage must animate the shared GLB identity with the 3D controller');
assert.ok(!read('assets/archive/identity-past/xlfr4n-wordmark-animated.svg').includes('var(--i)*.12s'), 'animated wordmark must not rely on unsupported CSS multiplication in calc()');

assert.ok(errorPage.includes('<base href="/">'), '404 must resolve assets from the user-site root');

assert.ok(Array.isArray(projects) && projects.some((item) => item.name === 'xLFr4n-OSINT'), 'project data must contain xLFr4n-OSINT');
assert.ok(projects.some((item) => item.name === 'xLFr4n-Entorno' && item.status === 'private' && item.url === './writeups/xlfr4n-entorno/'), 'private Kali repository must remain marked private');
assert.ok(Array.isArray(evidence) && evidence.length > 0, 'evidence data must remain');
assert.ok(Object.hasOwn(platforms, 'hackerone') && Object.hasOwn(platforms, 'bugcrowd'), 'security profiles must remain represented');
assert.ok(htb.profile_url.includes('profile.hackthebox.com') && htb.level === null && htb.rank === null && htb.verified_at === null, 'HTB level and rank must stay unverified');
assert.ok(Array.isArray(writeups) && writeups.some((item) => item.slug === 'osint-provenance' && item.url === '/writeups/osint-provenance/') && writeups.some((item) => item.slug === 'xlfr4n-entorno' && item.url === '/writeups/xlfr4n-entorno/'), 'writeup data must retain root paths');
assert.ok(contact.email && contact.github && contact.pgp === 'https://xlfr4n.github.io/pgp/', 'contact data must remain available');
assert.ok(home.includes('href="/pgp/"') && !home.includes('-----BEGIN PGP PUBLIC KEY BLOCK-----'), 'homepage contact must link the key page without inlining the block');
const pgpArmor = read('pgp/xlfr4n.asc');
const pgpPage = read('pgp/index.html');
assert.ok(pgpArmor.startsWith('-----BEGIN PGP PUBLIC KEY BLOCK-----\n') && pgpArmor.endsWith('-----END PGP PUBLIC KEY BLOCK-----\n'), 'armored public key must be a complete block');
assert.ok(pgpPage.includes('<pre id="pgp-armor"') && pgpPage.includes('id="pgp-copy"') && pgpPage.includes(pgpArmor) && pgpPage.includes('../assets/js/pgp-copy.js'), 'key page must show the same block and a copy control');
assert.ok(sharedJs.includes("href: '/pgp/'") && sharedJs.includes("icon: 'key'"), 'directory must include the PGP module');
assert.ok(read('sitemap.xml').includes('https://xlfr4n.github.io/reto/'), 'sitemap must include challenge route');
assert.ok(read('README.md').includes('/reto/'), 'README must document challenge route');
const atomFeed = read('feed.xml');
assert.ok(atomFeed.includes('https://xlfr4n.github.io/writeups/') && atomFeed.includes('https://xlfr4n.github.io/writeups/xlfr4n-entorno/') && atomFeed.includes('<author>'), 'Atom feed must use canonical root URLs and identify its publisher');
assert.equal((atomFeed.match(/<entry>/g) || []).length, 9, 'Atom feed must contain one entry per repository note');
assert.ok(read('sitemap.xml').includes('https://xlfr4n.github.io/feed/'), 'sitemap must include the visual publications page');
assert.ok(read('robots.txt').includes('Sitemap: https://xlfr4n.github.io/sitemap.xml'), 'robots must advertise root sitemap');
assert.ok(read('sitemap.xml').includes('<loc>https://xlfr4n.github.io/</loc>') && read('sitemap.xml').includes('https://xlfr4n.github.io/writeups/xlfr4n-entorno/'), 'sitemap must include the root');
assert.ok(read('.well-known/security.txt').includes('Canonical: https://xlfr4n.github.io/.well-known/security.txt'), 'security.txt canonical must use the root domain');

console.log('Portfolio xLFr4n smoke: PASS');
console.log('Validated one shared stable 3D identity lockup on every route, legacy identity archival, Bildu8 QA layers, cinematic entry, search, challenge disclosure, terminal, MICRODOOM and metadata.');

const mascotVariants = [
  'assets/archive/identity-past/xlfr4n-mascot.svg',
  'assets/archive/identity-past/xlfr4n-mascot-animated.svg',
  'assets/archive/identity-past/xlfr4n-mascot-front.svg',
  'assets/archive/identity-past/xlfr4n-mascot-expressions.svg',
  'assets/archive/identity-past/xlfr4n-logo.svg',
  'assets/archive/identity-past/xlfr4n-logo-animated.svg',
  'assets/logo.svg',
  'assets/xlfr4n-banner.svg'
].map(read);
assert.ok(mascotVariants.every((svg) => !svg.includes('#4da3ff') && !svg.includes('class="scan"') && !svg.includes('scan-sweep')), 'all robot identity SVGs must be free of the blue vertical visor scanner');
assert.ok(!mascotVariants.some((svg) => svg.includes('M3-8L-6 4H5M3-8V8')), 'legacy identity SVGs must not restore the retired chest mark');

assert.ok(sharedJs.includes('nav-directory') && sharedJs.includes('primary-nav-shortcuts') && sharedJs.includes('stackTools') && sharedJs.includes('TECNOLOGÍAS') && sharedJs.includes('Publicaciones · RSS/Atom') && sharedJs.includes("href: '/feed/'") && !sharedJs.includes('Feed de notas (Atom)') && !sharedJs.includes('command-dialog'), 'the hamburger drawer must include all page, project, publication and technology directory entries');
assert.ok(chromeCss.includes('.nav-directory') && chromeCss.includes('.site-header .menu-toggle::before') && chromeCss.includes('.site-header .menu-toggle') && !chromeCss.includes('.site-header .command-open') && homeFooter.includes('class="footer-links"'), 'shared chrome must style a three-line hamburger directory without a separate Módulos button');
assert.ok(refreshCss.includes('.hero-wordmark') && refreshCss.includes('@keyframes hero-glyph-reveal') && refreshCss.includes('@keyframes hero-glyph-shimmer') && !refreshCss.includes('.hero-wordmark:after') && !refreshCss.includes('command-open'), 'homepage must retain the animated per-letter metallic wordmark without duplicate text layers');
assert.ok(home.includes('Investigar → Construir → Comprobar → Documentar') && home.includes('hero-motto-typed') && sharedJs.includes('typeMotto'), 'homepage must use the same animated technical motto as the footer');
assert.ok(timelinePage.includes('timeline-item') && timeline.length > 0, 'full chronology must remain on its dedicated route');
