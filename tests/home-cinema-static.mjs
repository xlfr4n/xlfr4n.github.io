import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(path, 'utf8');
const home = read('index.html');
const projects = JSON.parse(read('data/projects.json'));
const css = read('assets/css/home-cinema.css');
const refreshCss = read('assets/css/home-refresh.css');
const iconSprite = read('assets/stack-icons.svg');
const boot = read('assets/cinema-boot.js');
const controller = read('assets/cinema.js');
const gargantua = read('assets/gargantua.js');
const browserTest = read('tests/portfolio-browser.mjs');
const shared = read('assets/xlfr4n.js');
const identityCss = read('assets/css/xlfr4n-identity.css');
const identity3d = read('assets/3d/xlfr4n-identity.js');

assert.ok(boot.includes("root.classList.add('cinema-pending', 'cinema-booting')"), 'boot must mark the first-visit fallback window');
assert.ok(boot.includes("const watchdogTimer = window.setTimeout"), 'boot must create a cancellable first-visit fallback timer');
assert.ok(boot.includes("if (root.classList.contains('cinema-booting'))"), 'fallback must run only while the controller is booting');
assert.ok(boot.includes("document.addEventListener('cinema:controller-ready'"), 'boot must wait for the controller hand-off event');
assert.ok(boot.includes('window.clearTimeout(watchdogTimer)'), 'boot must cancel the first-visit watchdog after controller hand-off');
assert.ok(controller.includes("document.dispatchEvent(new Event('cinema:controller-ready'))"), 'controller must announce readiness after registering replay controls');
assert.ok(
  gargantua.includes('function historyKey(cam, s, look)') &&
  gargantua.includes('look[0], look[1]') &&
  gargantua.includes('const key = historyKey(camera, settings, look2)'),
  'Gargantua temporal history must be invalidated when the interactive screen-space view offset changes'
);
const replayBindingIndex = controller.indexOf("document.querySelectorAll('[data-replay-intro]')");
const handoffIndex = controller.indexOf("document.dispatchEvent(new Event('cinema:controller-ready'))");
assert.ok(replayBindingIndex >= 0 && handoffIndex > replayBindingIndex, 'watchdog hand-off must happen after replay controls are bound');

assert.ok(home.includes('Portfolio xLFr4n'), 'portfolio name must remain simple');
const mascotFiles = [
  'assets/archive/identity-past/xlfr4n-favicon.svg','assets/archive/identity-past/xlfr4n-logo.svg','assets/archive/identity-past/xlfr4n-logo-animated.svg',
  'assets/archive/identity-past/xlfr4n-wordmark.svg','assets/archive/identity-past/xlfr4n-wordmark-animated.svg','assets/archive/identity-past/xlfr4n-wordmark-small.svg',
  'assets/archive/identity-past/xlfr4n-mascot.svg','assets/archive/identity-past/xlfr4n-mascot-animated.svg','assets/archive/identity-past/xlfr4n-mascot-front.svg',
  'assets/archive/identity-past/xlfr4n-mascot-side.svg','assets/archive/identity-past/xlfr4n-mascot-expressions.svg',
  'assets/archive/identity-past/xlfr4n-favicon.png','assets/archive/identity-past/xlfr4n-logo.png','assets/archive/identity-past/xlfr4n-wordmark.png','assets/archive/identity-past/xlfr4n-mascot.png',
  'assets/archive/identity-past/xlfr4n-mascot-front.png','assets/archive/identity-past/xlfr4n-mascot-side.png','assets/archive/identity-past/xlfr4n-mascot-expressions.png'
];
for (const path of mascotFiles) assert.ok(fs.existsSync(path), 'mascot asset missing: ' + path);
const mascotSvgFiles = mascotFiles.filter((path) => path.endsWith('.svg')).map(read);
assert.ok(mascotSvgFiles.every((svg) => !/L-1046|L1046/.test(svg)), 'mascot SVGs must not contain incomplete arm path coordinates');
assert.ok(
  !home.includes('class="hero-mascot"') &&
  home.includes('identity-anchor--full') &&
  home.includes('class="brand-lockup"') &&
  home.includes('/assets/3d/xlfr4n-identity.js') &&
  !home.includes('xlfr4n-mascot-animated.svg'),
  'homepage must use the shared 3D identity in intro, header and footer without loading the archived mascot SVG'
);
assert.ok(
  home.includes('identity-anchor--letters') &&
  home.includes('identity-four') &&
  home.includes('xlfr4n-identity-social.svg') &&
  read('assets/brand/xlfr4n-identity-social.svg').includes('viewBox="0 0 1200 630"') &&
  read('assets/logo.svg').includes('xLFr4n'),
  'homepage must use the animated silver-and-amber wordmark and current identity social/static assets'
);
assert.ok(
  identityCss.includes('.site-header .brand-lockup .identity-anchor--full') &&
  identityCss.includes('.home-footer .footer-brand .identity-anchor--full') &&
  identity3d.includes("mode: 'header'") && identity3d.includes("mode: 'footer'") &&
  identity3d.includes('stableBrand || reduced ? 0'),
  'shared header and footer must use one stable 3D robot-plus-wordmark lockup'
);
assert.ok(!home.includes('Perfil pendiente de configurar') && !home.includes('nivel y rango pendientes de verificación'), 'homepage must not show unconfigured profile placeholders');

assert.ok(home.includes('id="cinematic-intro"') && home.includes('role="dialog"') && home.includes('aria-modal="true"'), 'cinematic intro must be an accessible modal layer');
assert.ok(!/id="cinematic-intro"[^>]*hidden/.test(home), 'intro must be available before first paint');
assert.ok(home.includes('id="skip-intro"') && home.includes('id="intro-stage-count"') && home.includes('id="intro-status"'), 'intro must expose a skip control and real sequence stages');
assert.ok(home.includes('id="intro-progress"') && home.includes('id="intro-value"') && home.includes('role="progressbar"'), 'intro must expose an accessible milestone-based progress bar');
assert.ok(controller.includes("xlfr4n:identity-ready") && controller.includes("xlfr4n:identity-playing") && controller.includes('Cargando la identidad'), 'intro progress must follow actual identity lifecycle events');
assert.ok(home.includes('data-intro-log="interface"') && home.includes('data-intro-log="scene"') && home.includes('data-intro-log="identity"') && home.includes('data-intro-log="reveal"'), 'terminal initialization log must expose the four truthful milestones');
assert.ok(css.includes('.intro-terminal') && css.includes('.intro-code-columns') && css.includes('.intro-progress-track'), 'intro must use the terminal visual system and subtle technical background');
assert.ok(home.includes('class="intro-code-columns"') && !home.includes('class="intro-grid"') && !home.includes('class="intro-beam"') && !home.includes('class="intro-orbit"'), 'intro background must retain only the Matrix code columns');
assert.ok(css.includes('@keyframes intro-matrix-fall') && css.includes('animation:intro-matrix-fall'), 'Matrix code columns must animate vertically');
assert.ok(controller.includes('typeNextCharacter') && controller.includes('progressQueue') && controller.includes('step.duration'), 'initialization text and progress must advance with paced animations');
assert.ok(css.includes('[data-state="waiting"]') && css.includes('intro-type-cursor') && css.includes('intro-skip svg'), 'log lines must type in and the skip control must use a restrained vector arrow');
assert.ok(identity3d.includes('xlfr4n:identity-playing') && identity3d.includes("i.mode === 'intro'"), 'identity reveal milestone must also fire on intro replay');
assert.ok(identity3d.includes('detail: { duration: model.clips.intro.duration }'), 'GLB intro event must publish the exact clip duration');
assert.ok(controller.includes('startIdentityProgress(event?.detail?.duration') && controller.includes('event?.detail?.duration') && controller.includes('ratio < 1'), 'loading progress must track the actual GLB clip timeline');
assert.ok(controller.includes('identityProgressActive') && controller.includes('Math.min(99') && controller.includes('setIntroProgressImmediate(100'), 'progress must stay under 100 until the GLB completion event');
assert.ok(controller.includes('const earlyTarget = Math.min(97, startValue + 6)'), 'GLB progress must advance visibly from the first identity frame');
assert.ok(controller.includes("if (!identityProgressActive) setIntroProgress(34") && controller.includes("if (!identityProgressActive) setIntroProgress(58"), 'late resource events must not override the active GLB progress timeline');
assert.ok(!controller.includes('}, 20500));'), 'a fixed global timeout must not cut off a longer GLB intro animation');
assert.ok(home.includes('id="site-shell"') && home.includes('id="contenido"'), 'main shell and content landmark must exist');
assert.ok(home.includes('assets/cinema-boot.js') && home.includes('assets/cinema.js') && home.includes('assets/css/home-cinema.css'), 'home must load boot script, controller and home stylesheet');
const scene = read('assets/scene/hero-atrium.svg');
for (const token of ['Monumental portal frames', 'Side galleries and upper walkways', 'Light falling through the roof', 'Perspective floor', 'The energy core is a restrained feature']) {
  assert.ok(scene.includes(token), 'atrium scene missing architectural layer: ' + token);
}
assert.ok(scene.includes('core-orbit') && scene.includes('prefers-reduced-motion'), 'atrium orbit must animate and respect reduced motion');
assert.ok(scene.includes('transform-origin:1300px 430px'), 'the core orbit must rotate around its own center');
assert.ok(css.includes('width:min(26vw,360px)') && css.includes('width:min(52vw,210px)'), 'the decorative intro ring must remain secondary at desktop and mobile sizes');
assert.ok(!css.includes('width:min(77vw,1030px)') && !css.includes('width:110vw'), 'the decorative intro ring must not dominate the cinematic scene');
assert.ok(home.indexOf('assets/cinema-boot.js') < home.indexOf('assets/css/home-cinema.css'), 'boot script must run before styles to avoid an initial content flash');
assert.ok(!home.includes('id="hero-atmosphere"') && home.includes('assets/scene/hero-atrium.svg'), 'home must keep the local intro scene while omitting the retired particle canvas');
assert.ok(home.includes('id="project-grid"') && home.includes('class="project-card home-project-card'), 'the selected projects grid must remain connected to shared behavior');
assert.ok(home.includes('id="proyectos"'), 'legacy #proyectos anchor must remain available');
assert.ok(home.includes('id="stack"') && home.includes('id="contacto"') && !home.includes('id="investigacion"'), 'the compact homepage sections must exclude a duplicate timeline');
assert.ok(home.includes('Francisco') && home.includes('24 años') && home.includes('xLFr4n'), 'homepage must identify the owner and age clearly');
assert.ok(home.includes('entornos autorizados') && home.includes('ciberseguridad') && !home.includes('Me gusta entender cómo funcionan las aplicaciones') && !home.includes('En formación en ciberseguridad y desarrollo.'), 'homepage biography must use the owner’s wording and must not keep the old short profile');

const projectCards = [...home.matchAll(/<article\b[^>]*data-project-id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
assert.equal(projectCards.length, projects.length, 'homepage must retain every selected project');
const projectCardMap = new Map(projectCards.map((match) => [match[1], match[0]]));
for (const project of projects) {
  const card = projectCardMap.get(project.id);
  assert.ok(card, 'homepage card missing for project ' + project.id);
  assert.ok(card.includes(`data-category="${project.category}"`), 'project category must match catalog for ' + project.id);
  assert.ok(card.includes(`data-status="${project.status}"`), 'project status must match catalog for ' + project.id);
  assert.ok(card.includes(project.name), 'project title must match catalog for ' + project.id);
  const expectedUrl = project.url.startsWith('../') ? project.url.replace(/^\.\.\//, './') : project.url;
  assert.ok(card.includes(expectedUrl), 'project primary link must match catalog for ' + project.id);
}
for (const visual of ['visual-network','visual-terminal','visual-osint-scan','visual-env-scan']) {
  assert.ok(home.includes(visual), 'leading project card must retain its visual treatment: ' + visual);
}
for (const image of [
  'IMG_2723.jpeg',
  'E4E2DBCF-22B4-4129-B493-827185B43F1E.jpeg',
  'A6B0B4F1-AB86-47F5-AAA2-2F20870E47C6.png',
  'AE550C3E-617D-46D1-BAA8-BCAE0FB4AD8D.png',
  '0723A627-DD43-43BA-970A-9E9BB47ADD78.png'
]) {
  assert.ok(home.includes(image), 'project artwork must be present on the homepage: ' + image);
}

const techIcons = [...home.matchAll(/<span class="tech-icon"[^>]*>/g)];
const iconRefs = [...home.matchAll(/stack-icons\.svg#([a-z0-9]+)/g)].map((match) => match[1]);
const spriteIds = [...iconSprite.matchAll(/<symbol id="([a-z0-9]+)"/g)].map((match) => match[1]);
assert.equal(techIcons.length, 36, 'homepage must display exactly 36 technology icons in aligned rows');
assert.equal(new Set(iconRefs).size, 36, 'all 36 visible technology icons must be unique');
assert.equal(spriteIds.length, 40, 'the local icon sprite must contain exactly 40 symbols');
assert.ok(iconRefs.every((id) => spriteIds.includes(id)), 'every homepage technology icon must resolve to a local SVG symbol');
assert.ok(!['playwright','svg','json','yaml'].some((id) => iconRefs.includes(id)), 'removed tool and format icons must stay out of the visible stack');
assert.ok(iconRefs.includes('blackarch') && iconRefs[iconRefs.indexOf('archlinux') + 1] === 'blackarch' && !iconRefs.includes('githubpages'), 'BlackArch sits beside Arch and GitHub Pages stays off the grid');
assert.ok(refreshCss.includes('[aria-label="Linux"]{color:#FFFFFF}') && refreshCss.includes('[aria-label="BlackArch"]{color:#95ADED}'), 'Linux is white and BlackArch keeps its mark color');
assert.ok(techIcons.every((match) => /aria-label=/.test(match[0]) && /tabindex="0"/.test(match[0])), 'technology icons must remain accessible and keyboard focusable');
assert.ok(home.includes('home-project-card--featured') && home.includes('IMG_2723.jpeg') && home.includes('E4E2DBCF-22B4-4129-B493-827185B43F1E.jpeg'), 'the two leading projects must use their updated local artwork');
assert.ok(refreshCss.includes('@keyframes osint-glass-scan') && refreshCss.includes('@keyframes environment-scan'), 'real project captures must keep their distinct motion treatments');
assert.ok(refreshCss.includes('grid-template-columns:repeat(14,minmax(0,1fr))'), 'desktop tool grid must remain compact');

assert.ok(!home.includes('id="investigacion"') && !home.includes('home-timeline') && !home.includes('Fuentes y actividad'), 'homepage must not duplicate the dedicated timeline page');
assert.ok(home.includes('href="/timeline/"') && home.includes('Cronología'), 'homepage footer must provide a direct route to the dedicated timeline');
assert.ok(!home.includes('Reproducir intro') && !home.includes('footer-replay'), 'the cinematic replay control must not remain in the footer');
assert.ok(home.includes('Todos los proyectos') && home.includes('./proyectos/'), 'the full project register must remain one click away');
assert.ok(home.includes('id="directorio"') && home.includes('id="directory-title"'), 'homepage must include its standalone directory section');
for (const route of ['/proyectos/','/writeups/','/evidencia/','/timeline/','/reto/','/terminal/','/play/','/writeups/osint-provenance/','/writeups/xlfr4n-entorno/','/writeups/template/','/feed/']) {
  assert.ok(home.includes('href="' + route + '"'), 'site directory must include ' + route);
}
assert.ok(home.includes('data-copy-email') && home.includes('data-email="xlfr4n@proton.me"'), 'copy-email control must be restored');
assert.ok(home.includes('https://profile.hackthebox.com/profile/01a0a640-d278-7014-8810-1c5c3f860d44'), 'public Hack The Box profile link must remain');
assert.ok(home.includes('application/ld+json') && home.includes('ProfilePage'), 'profile structured data must remain');
assert.ok(!home.includes('HackerOne') && !home.includes('Bugcrowd'), 'unconfigured security profiles must stay out of the public homepage');
assert.ok(!home.includes('evidencia reproducible') && !home.includes('No son conceptos en una diapositiva.'), 'the homepage must not reintroduce the previous explanatory copy');
assert.ok(!home.includes('Aprender construyendo: Linux, automatización, OSINT y seguridad aplicada.'), 'the homepage must not duplicate the old profile section');
assert.ok(!home.includes('class="home-footer-motto"') && !home.includes('footer-module-nav'), 'homepage footer must not repeat the motto and must avoid a second grouped module directory');
assert.ok(!home.includes('fonts.googleapis.com'), 'home must not add an external font dependency');

const projectData = JSON.parse(read('data/projects.json'));
assert.equal(projectData.length, 5, 'project data should retain all five published/experimental entries');
for (const item of projectData) {
  assert.ok(item.description && item.description.length > 70, 'the full project catalog remains substantive outside the compact homepage: ' + item.id);
}
for (const token of ['.profile-hero', '.profile-name', '.home-project-card', '.visual-network', '.visual-terminal', '.visual-radar', '.visual-browser', '.visual-game', '.tech-grid', '.contact-panel', '.footer-links', '@media(max-width:720px)', 'prefers-reduced-motion']) {
  assert.ok(refreshCss.includes(token), 'new homepage stylesheet missing ' + token);
}
for (const token of ['@keyframes network-pulse','@keyframes cursor-blink','@keyframes radar-turn','@keyframes browser-scan','@keyframes game-float']) {
  assert.ok(refreshCss.includes(token), 'project-specific motion missing ' + token);
}
assert.ok(refreshCss.includes('@media(prefers-reduced-motion:reduce)'), 'homepage animations must respect reduced-motion preferences');
assert.ok(refreshCss.includes('repeat(12,minmax(0,1fr))') && refreshCss.includes('repeat(9,minmax(0,1fr))') && refreshCss.includes('repeat(6,minmax(0,1fr))'), '36 stack icons must align exactly at desktop, tablet and mobile breakpoints');
assert.ok(refreshCss.includes('.site-directory-grid') && refreshCss.includes('.site-directory-group'), 'directory section must have responsive grouped navigation styling');
assert.ok(!home.includes('data-replay-intro') && !home.includes('Reproducir intro'), 'the visitor-facing intro replay link must stay out of the page');
assert.ok(!/class="lvl">\s*24\s*</.test(home) && !/Apprentice/i.test(home), 'unverified HTB level and rank must not be published');
for (const token of ['.cinema-pending .cinematic-intro', '.cinematic-intro.is-leaving', '.intro-sequence', '.intro-orbit', '.hero-atmosphere', '.cinema-hero', '.home-tech-filters', '.home-writeup-strip', '.home-stack-grid', '.home-methodology', '.home-platform-status', '@media(max-width:760px)', 'prefers-reduced-motion', '@keyframes intro-camera', '@keyframes hero-scene-drift']) {
  assert.ok(css.includes(token), 'home stylesheet missing ' + token);
}
for (const token of ['prefers-reduced-motion', 'cinema-pending', 'cinema-booting', "dataset.motion", 'setTimeout']) {
  assert.ok(boot.includes(token), 'boot script missing ' + token);
}
assert.ok(boot.includes("root.classList.contains('cinema-booting')"), 'fail-open watchdog must be scoped to the first visit only');
assert.ok(controller.includes("document.dispatchEvent(new Event('cinema:controller-ready'))"), 'controller must hand off to boot after registering replay controls');
assert.ok(!boot.includes('sessionStorage'), 'fresh homepage visits must not silently skip the intro due to a previous session');
for (const token of ['playIntro', 'finishIntro', 'ResizeObserver', 'IntersectionObserver', 'requestAnimationFrame', 'shell.inert', "event.key === 'Escape'", "event.key === 'Tab'", 'data-replay-intro', 'hero-atmosphere']) {
  assert.ok(controller.includes(token), 'cinematic controller missing ' + token);
}
assert.ok(!controller.includes('sessionStorage') && !controller.includes('eval(') && !controller.includes('new Function('), 'controller must not skip the sequence or execute dynamic code');
const responsiveBrowserSuite = read('tests/portfolio-browser.mjs');
for (const token of ['__portfolioWatchdogProbe', 'window.clearTimeout', 'stale watchdog callback must not remove replay pending state', 'first-visit watchdog timer must be cancelled before replay']) {
  assert.ok(responsiveBrowserSuite.includes(token), 'responsive browser suite must exercise watchdog handoff: ' + token);
}
const reducedMotionCss = css.slice(
  css.indexOf('@media(prefers-reduced-motion:reduce)'),
  css.indexOf('/* Light theme remains available')
);
assert.ok(reducedMotionCss.includes('.cinema-pending .cinematic-intro{display:flex!important}'), 'reduced-motion visitors must still see the static opening');
assert.ok(!reducedMotionCss.includes('.cinema-pending .cinematic-intro{display:none!important}'), 'reduced-motion must not silently skip the opening');
assert.ok(controller.includes("intro.classList.remove('is-leaving', 'is-running')") && controller.includes('void intro.offsetWidth') && controller.includes("intro.classList.add('is-running')"), 'replaying the intro must force a fresh CSS animation boundary');
assert.ok(browserTest.includes('visible(animatedContent, 0.85)') && browserTest.includes('visible(intro, 0.9)'), 'browser test must verify the replayed intro overlay and animated content wrapper, not only child elements');
assert.ok(browserTest.includes('overlayOwnsTopLayer') && browserTest.includes('overlayCoversViewport'), 'browser test must prove replay physically covers the viewport');
assert.ok(browserTest.includes('replayControl.click({ timeout: 1800 })') && browserTest.includes('shell?.inert === false'), 'browser test must use a real click after the previous intro releases page interaction');
assert.ok(css.includes('.cinematic-intro.is-running .intro-content-inner{animation:intro-element-in'), 'replayed intro content must animate as a single layer');
assert.ok(css.includes('animation:intro-camera 5.45s'), 'camera motion must reach its final frame with the 5.45s entrance');
assert.ok(css.includes('pointer-events:none;opacity:.42}') && css.includes('opacity:.14'), 'Canvas network must remain restrained on desktop and mobile');
assert.ok(scene.includes('translate(468 154.8) scale(.64)'), 'energy core must remain secondary to the architecture');
assert.ok(scene.includes('rx="500" ry="370"'), 'wide ambient halo must stay bounded');
assert.ok(css.includes('object-position:94% center') && css.includes('rgba(3,9,13,.36) 72%') && css.includes('brightness(1.02)'), 'mobile framing must reveal right-side atrium architecture while preserving copy contrast');
assert.ok(!css.includes('object-position:43% center'), 'old central mobile crop must not return');

for (const token of ['[data-copy-email]', 'navigator.clipboard.writeText', 'fallbackCopy', "[data-tag]", "mode === 'tag'"]) {
  assert.ok(shared.includes(token), 'shared site script missing restored homepage behavior ' + token);
}

console.log('Home cinema static checks: PASS');
console.log('Validated first-paint gate, replayable sequence, visible movement, reduced-motion fallback, restored homepage entry points and no fake progress.');

assert.ok(controller.includes("const lowPowerViewport = window.matchMedia('(max-width: 760px)').matches") && controller.includes("if (canvas && hero && !lowPowerViewport)"), 'touch-first/mobile devices must skip the continuously-redrawn particle canvas');
assert.ok(controller.includes("let introFinished = !root.classList.contains('cinema-pending')") && controller.includes("document.addEventListener('cinema:intro-finished'") && controller.includes("|| !introFinished"), 'desktop canvas must wait until the cinematic intro has finished');
assert.ok(css.includes('.hero-atmosphere{display:none!important}') && css.includes('xlf-mobile-wordmark') && css.includes('xlf-mobile-glow') && home.includes('class="brand-lockup"') && home.includes('identity-anchor--full') && identityCss.includes('@media(max-width:760px)') && home.includes('/assets/3d/xlfr4n-identity.js'), 'mobile must keep the measured 3D lockup, its responsive sizing and lightweight hero behavior');
assert.ok(css.includes('.cinema-pending .home-page .site-shell .cinema-scene img') && css.includes('will-change:auto!important'), 'mobile must pause hidden hero layers and release unnecessary compositing hints');

const heroStartIndex = home.indexOf('<section class="cinema-hero profile-hero profile-hero--identity"');
const heroEndIndex = home.indexOf('</section>', heroStartIndex) + 10;
const heroMarkup = home.slice(heroStartIndex, heroEndIndex);
assert.ok(heroMarkup.includes('id="home-title"') && heroMarkup.includes('class="profile-brand hero-wordmark"') && heroMarkup.includes('identity-anchor--letters') && heroMarkup.includes('identity-four') && !heroMarkup.includes('cinema-title--wordmark') && !heroMarkup.includes('hero-wordmark-silver'), 'the homepage centre must use the master 3D letters without the robot');
assert.ok(heroMarkup.includes('Investigar → Construir → Comprobar → Documentar') && heroMarkup.includes('hero-motto-typed') && !heroMarkup.includes('SEGURIDAD') && !heroMarkup.includes('DESARROLLO'), 'the hero must display the animated technical motto instead of the old static tagline');
assert.ok(heroMarkup.includes('hero-identity-scene') && heroMarkup.includes('hero-scene-grid') && !heroMarkup.includes('hero-scene-light-sweep') && !heroMarkup.includes('hero-scene-spark') && !heroMarkup.includes('hero-atmosphere') && !heroMarkup.includes('hero-atrium.svg'), 'the new wordmark hero must use its own restrained static backdrop, not a particle or energy sphere scene');
assert.ok(identity3d.includes("mode: 'header'") && identity3d.includes("mode: 'intro'") && identity3d.includes("mode: 'hero'") && identity3d.includes('FRAME.letters') && !identity3d.includes("mode: 'wordmark'"), 'the hero must render the letter lockup from the same identity model');
assert.ok(!/Francisco|24 años|ciberseguridad|contacto/.test(heroMarkup), 'hero must not contain biography copy or calls to action');
const bioStartIndex = home.indexOf('<section class="home-section bio-section"');
const projectsStartIndex = home.indexOf('<section class="home-section" id="projects"');
const bioEndIndex = home.indexOf('</section>', bioStartIndex) + 10;
const bioMarkup = home.slice(bioStartIndex, bioEndIndex);
assert.ok(bioStartIndex > heroStartIndex && bioStartIndex < projectsStartIndex, 'a dedicated biography section must sit directly between the identity hero and projects');
assert.ok(bioMarkup.includes('Francisco Calderón') && bioMarkup.includes('24 años') && bioMarkup.includes('xLFr4n') && bioMarkup.includes('entornos autorizados') && bioMarkup.includes('ciberseguridad') && bioMarkup.includes('href="/biografia/"') && !bioMarkup.includes('Soy Francisco Calderón, conocido en el ámbito tecnológico como xLFr4n.'), 'homepage biography must stay a short profile and link to the full text');
const biographyPage = read('biografia/index.html');
assert.ok(biographyPage.includes('Soy Francisco Calderón, conocido en el ámbito tecnológico como xLFr4n.') && biographyPage.includes('seguridad ofensiva') && biographyPage.includes('entornos autorizados') && biographyPage.includes('Este espacio reúne una parte de ese trabajo'), 'the biography page must keep the full profile');
assert.ok(refreshCss.includes('.home-refresh .profile-hero--identity') && refreshCss.includes('.home-refresh .bio-section') && refreshCss.includes('.home-refresh .bio-name') && refreshCss.includes('.hero-wordmark') && !refreshCss.includes('.hero-wordmark:after') && refreshCss.includes('Quiet authority: restrained hero and editorial biography') && refreshCss.includes('hero-scene-grid') && home.includes('identity-anchor--letters') && identity3d.includes("mode: 'hero'") && identity3d.includes('FRAME.letters'), 'hero must use the shared GLB identity in letters-only mode without duplicated text overlays');
const finalHeroFix = refreshCss.slice(refreshCss.indexOf('/* Alineación final del hero y biografía abierta'));
assert.ok(finalHeroFix.includes('justify-content:center') && finalHeroFix.includes('width:100%') && finalHeroFix.includes('white-space:nowrap') && finalHeroFix.includes('overflow:visible') && finalHeroFix.includes('.bio-layout{'), 'hero wordmark and motto must share a centred, single-line responsive axis while the biography remains unclipped');
assert.ok(finalHeroFix.includes('background:transparent') && finalHeroFix.includes('box-shadow:none') && finalHeroFix.includes('overflow:visible') && finalHeroFix.includes('.bio-layout{'), 'biography must render as an open section rather than a clipped panel');
assert.ok(shared.includes('typeMotto') && shared.includes('hero-motto-typed') && shared.includes('Investigar → Construir → Comprobar → Documentar'), 'the hero and footer must share the same looping typewriter motto');
assert.ok(!css.includes('.hero-mascot') && !css.includes('xlf-mobile-mascot'), 'large duplicate mascot presentation must remain removed from homepage styles');
assert.ok(refreshCss.includes('min-height:210px!important') && refreshCss.includes('brightness(.96)'), 'real project captures must remain prominent and legible on mobile');

assert.ok(home.includes('<footer class="home-footer">') && home.includes('class="footer-links"') && home.includes('href="/timeline/"') && home.includes('Cronología') && !home.includes('footer-module-nav'), 'homepage must keep a simple footer with a direct chronology shortcut');
assert.ok(shared.includes('nav-directory') && shared.includes('TECNOLOGÍAS') && shared.includes('stackTools') && shared.includes('Reto criptográfico') && shared.includes('Plantilla de informe') && shared.includes('Publicaciones · RSS/Atom'), 'hamburger drawer must expose all directories and tools');
assert.ok(home.includes('home-refresh.css?v=20261224-stack-02') && home.includes('cinema.js?v=20261225-progress-01') && home.includes('xlfr4n.js?v=20261224-menu-11') && home.includes('xlfr4n-identity.js?v=identity-hero-03'), 'homepage must load the latest stack/directory styles, wordmark-only hero and unchanged hamburger directory assets');

const quietIdentity = refreshCss.slice(refreshCss.indexOf('/* xLFr4n — Quiet authority'));
assert.ok(quietIdentity.includes('animation-iteration-count:1,1') && quietIdentity.includes('font-family:"Iowan Old Style"') && quietIdentity.includes('radial-gradient') && quietIdentity.includes('background-size:148px 148px'), 'hero must use one restrained letter reveal over a subtle static field, with editorial serif typography in the biography');
assert.ok(!heroMarkup.includes('hero-scene-spark') && !heroMarkup.includes('hero-scene-ribbon') && !heroMarkup.includes('hero-atmosphere'), 'hero must not ship particle, ribbon or canvas atmosphere elements');
