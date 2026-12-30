import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createServer } from 'node:https';
import { extname, join, resolve, sep } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

const port = 4173;
const baseUrl = `https://127.0.0.1:${port}/`;
const output = 'artifacts/portfolio-preview';
const root = process.cwd();
const tlsDir = await fsp.mkdtemp(join(tmpdir(), 'portfolio-preview-tls-'));
const keyFile = join(tlsDir, 'key.pem');
const certFile = join(tlsDir, 'cert.pem');
const certificate = spawnSync('openssl', [
  'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
  '-keyout', keyFile, '-out', certFile, '-days', '1',
  '-subj', '/CN=127.0.0.1'
], { stdio: 'ignore' });

if (certificate.status !== 0) throw new Error('Could not create temporary HTTPS certificate');

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json'
};

await fsp.mkdir(output, { recursive: true });

const server = createServer({
  key: fs.readFileSync(keyFile),
  cert: fs.readFileSync(certFile)
}, async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url || '/', baseUrl).pathname);
    let filePath = resolve(root, '.' + pathname);
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    let info = await fsp.stat(filePath).catch(() => null);
    if (info?.isDirectory()) {
      filePath = join(filePath, 'index.html');
      info = await fsp.stat(filePath).catch(() => null);
    }
    if (!info?.isFile()) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, {
      'content-type': mimeTypes[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    fs.createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(500).end('Server error');
  }
});

await new Promise((resolveListen, rejectListen) => {
  server.once('error', rejectListen);
  server.listen(port, '127.0.0.1', resolveListen);
});

const wait = (ms) => new Promise((resolveWait) => setTimeout(resolveWait, ms));
const failures = [];

async function runExperience(engineName, engine, viewport, isMobile = false) {
  const browser = await engine.launch({
    headless: true,
    args: engineName === 'chromium' ? ['--ignore-certificate-errors', '--allow-insecure-localhost'] : []
  });
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: isMobile ? 2 : 1,
    isMobile,
    hasTouch: isMobile,
    serviceWorkers: 'block',
    ignoreHTTPSErrors: true,
    reducedMotion: 'no-preference'
  });
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors = [];
  await page.addInitScript(() => {
    window.__portfolioIntroStages = [];

    const nativeSetTimeout = window.setTimeout.bind(window);
    const nativeClearTimeout = window.clearTimeout.bind(window);
    const watchdogProbe = { id: null, callback: null, cleared: false };
    Object.defineProperty(window, '__portfolioWatchdogProbe', { value: watchdogProbe });
    window.setTimeout = (callback, delay, ...args) => {
      const id = nativeSetTimeout(callback, delay, ...args);
      if (delay === 9000 && watchdogProbe.id === null) {
        watchdogProbe.id = id;
        watchdogProbe.callback = callback;
      }
      return id;
    };
    window.clearTimeout = (id) => {
      if (id === watchdogProbe.id) watchdogProbe.cleared = true;
      return nativeClearTimeout(id);
    };

    let observedStageNode = null;
    const attachIntroStageObserver = () => {
      const node = document.getElementById('intro-stage-count');
      if (!node || node === observedStageNode) return;
      observedStageNode = node;
      const recordValue = (rawValue) => {
        const value = String(rawValue || '').trim();
        const history = window.__portfolioIntroStages;
        if (value && history[history.length - 1] !== value) history.push(value);
      };
      recordValue(node.textContent);
      new MutationObserver((records) => {
        for (const mutation of records) {
          if (mutation.type === 'childList') {
            for (const addedNode of mutation.addedNodes) recordValue(addedNode.textContent);
          } else {
            recordValue(mutation.target.textContent);
          }
        }
        recordValue(node.textContent);
      }).observe(node, { childList: true, characterData: true, subtree: true });
    };
    // Observar desde el principio del documento: los módulos deferidos pueden
    // actualizar el contador de etapa antes de que DOMContentLoaded se dispare.
    const stageNodeObserver = new MutationObserver(attachIntroStageObserver);
    stageNodeObserver.observe(document, { childList: true, subtree: true });
    attachIntroStageObserver();

    document.addEventListener('DOMContentLoaded', () => {
      // La medición ocurre dentro de la página, entre frames. Un evaluate del
      // test puede quedar encolado hasta que la intro ya se cerró.
      const sampleSkip = () => {
        const button = document.getElementById('skip-intro');
        const inner = document.querySelector('.intro-content-inner');
        const root = document.documentElement;
        if (!button || !inner || !root.classList.contains('cinema-running')) return;
        const style = getComputedStyle(button);
        const box = button.getBoundingClientRect();
        const opacity = Number.parseFloat(style.opacity);
        const innerOpacity = Number.parseFloat(getComputedStyle(inner).opacity);
        const sample = {
          display: style.display,
          visibility: style.visibility,
          opacity,
          innerOpacity,
          width: Math.round(box.width),
          height: Math.round(box.height),
          top: Math.round(box.top)
        };
        const seen = window.__portfolioSkipSamples || [];
        if (seen.length < 6) seen.push(sample);
        window.__portfolioSkipSamples = seen;
        if (style.display !== 'none'
          && style.visibility !== 'hidden'
          && opacity > 0
          && box.width > 0
          && box.height > 0
          && box.top < window.innerHeight
          && box.bottom > 0) {
          window.__portfolioSkipSeen = sample;
        }
      };
      const tick = () => {
        sampleSkip();
        if (!window.__portfolioSkipSeen) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      new MutationObserver(sampleSkip).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }, { once: true });
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  try {
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    const introDeadline = Date.now() + 8000;
    let introState = null;
    while (Date.now() < introDeadline) {
      introState = await page.evaluate(() => {
        const node = document.getElementById('cinematic-intro');
        const root = document.documentElement;
        const snapshot = {
          ready: false,
          running: root.classList.contains('cinema-running'),
          pending: root.classList.contains('cinema-pending'),
          entered: root.classList.contains('cinema-entered'),
          booting: root.classList.contains('cinema-booting'),
          cls: root.className,
          motion: root.dataset.motion || '',
          identity: root.dataset.identityIntro || '',
          hidden: node ? node.hidden : null
        };
        if (!node || node.hidden) return snapshot;
        const style = getComputedStyle(node);
        const box = node.getBoundingClientRect();
        snapshot.ready = style.display !== 'none'
          && style.visibility !== 'hidden'
          && Number.parseFloat(style.opacity) > 0
          && box.width > 100
          && box.height > 100;
        return snapshot;
      });
      if (introState.ready && introState.running && !introState.booting) break;
      await wait(100);
    }
    if (!introState?.ready || !introState.running || introState.booting) {
      throw new Error(`intro controller was not running while the overlay was painted ${JSON.stringify(introState)}`);
    }
    // waitForFunction usa el reloj de Node y expira aunque las hojas ya estén aplicadas
    // y el hilo siga dentro de WebGL. page.evaluate espera a que la página pueda responder.
    const expectedStyles = [
      './assets/css/portfolio.css?v=20261227-es-01',
      './assets/css/home-cinema.css?v=20261227-es-02',
      './assets/css/site-chrome.css?v=20261229-private-01',
      '/assets/css/xlfr4n-identity.css?v=3d6',
      './assets/css/home-refresh.css?v=20261227-es-01',
      './assets/css/bug-bounty.css?v=20261225-01',
      './assets/css/credenciales.css?v=20261230-03',
      './assets/css/hero-professional.css?v=20261230-wordmark-01'
    ];
    const styleDeadline = Date.now() + 8000;
    let styles = [];
    while (Date.now() < styleDeadline) {
      styles = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => ({
        href: link.getAttribute('href'),
        loaded: Boolean(link.sheet),
        rules: link.sheet?.cssRules?.length ?? 0
      })));
      if (styles.length === expectedStyles.length && styles.every((style) => style.loaded && style.rules > 0)) break;
      await wait(50);
    }
    assert.deepEqual(styles.map((style) => style.href), expectedStyles, 'homepage stylesheets must stay linked');
    assert.ok(styles.every((style) => style.loaded && style.rules > 0), 'homepage stylesheets must load and apply');
    assert.equal(
      introState.booting,
      false,
      'first-visit watchdog marker must be retired once the controller owns the intro'
    );
    const firstVisitWatchdog = await page.evaluate(() => ({
      scheduled: window.__portfolioWatchdogProbe?.id !== null,
      cancelled: window.__portfolioWatchdogProbe?.cleared === true,
      callbackCaptured: typeof window.__portfolioWatchdogProbe?.callback === 'function'
    }));
    assert.deepEqual(firstVisitWatchdog, {
      scheduled: true,
      cancelled: true,
      callbackCaptured: true
    }, 'controller hand-off must explicitly cancel the original fail-open timer');
    const reduceMotionActive = await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    assert.equal(reduceMotionActive, false, 'full-motion browser run must emulate no-preference');

    // El fundido intro-element-in dura menos de un segundo, pero el hilo puede
    // no atender al test hasta que la intro termina. La muestra la toma la página.
    const skipShownDeadline = Date.now() + 1500;
    let skipShown = null;
    while (Date.now() < skipShownDeadline) {
      skipShown = await page.evaluate(() => ({
        seen: window.__portfolioSkipSeen || null,
        samples: window.__portfolioSkipSamples || []
      }));
      if (skipShown.seen) break;
      await wait(50);
    }
    assert.ok(skipShown?.seen, `skip control must be visible ${JSON.stringify(skipShown)}`);

    try {
      // Se observa el propio cambio de etapa. WebKit puede cargar la página cuando
      // el intervalo 02 / 04 ya empezó, así que mirar solo el texto actual es una carrera.
      // page.evaluate espera a que el hilo responda; waitForFunction corta a los 5,5 s
      // aunque la clase ya esté puesta y el hilo siga dentro de WebGL.
      const stageDeadline = Date.now() + 5500;
      let stagesSeen = [];
      while (Date.now() < stageDeadline) {
        stagesSeen = await page.evaluate(() => window.__portfolioIntroStages || []);
        if (stagesSeen.includes('02 / 04')) break;
        await wait(100);
      }
      if (!stagesSeen.includes('02 / 04')) {
        throw new Error('stage 02 was not observed');
      }
    } catch (error) {
      const diagnostic = await page.evaluate(() => ({
        stagesSeen: window.__portfolioIntroStages,
        stage: document.getElementById('intro-stage-count')?.textContent,
        status: document.getElementById('intro-status')?.textContent,
        rootClass: document.documentElement.className,
        motionPreference: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        introClass: document.getElementById('cinematic-intro')?.className,
        introHidden: document.getElementById('cinematic-intro')?.hidden,
        motionData: document.documentElement.dataset.motion
      }));
      await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-stage-timeout.png` });
      throw new Error(`Intro stages were ${JSON.stringify(diagnostic)}. ${error.message}`);
    }
    const observedStages = await page.evaluate(() => window.__portfolioIntroStages || []);
    assert.ok(observedStages.includes('01 / 04'),
      `sequence must announce its opening stage (${JSON.stringify(observedStages)})`);
    assert.ok(
      observedStages.includes('02 / 04') || observedStages.includes('03 / 04'),
      `sequence must announce scene preparation or the documented identity fallback (${JSON.stringify(observedStages)})`
    );
    await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-sequence.png` });

    const identityDeadline = Date.now() + 15000;
    let identityProgressStart = null;
    while (Date.now() < identityDeadline) {
      identityProgressStart = await page.evaluate(() => ({
        state: document.documentElement.dataset.identityIntro || '',
        value: Number(document.getElementById('intro-progress')?.getAttribute('aria-valuenow') || 0)
      }));
      if (identityProgressStart.state === 'playing' || identityProgressStart.state === 'off' || identityProgressStart.state === 'done') break;
      await wait(50);
    }
    assert.ok(
      identityProgressStart && ['playing', 'off', 'done'].includes(identityProgressStart.state),
      `identity intro must be playing, off or done (${JSON.stringify(identityProgressStart)})`
    );
    if (identityProgressStart.state === 'playing') {
      const progressDeadline = Date.now() + 4500;
      let identityProgressNext = identityProgressStart;
      while (Date.now() < progressDeadline) {
        identityProgressNext = await page.evaluate(() => ({
          state: document.documentElement.dataset.identityIntro || '',
          value: Number(document.getElementById('intro-progress')?.getAttribute('aria-valuenow') || 0)
        }));
        if (identityProgressNext.value > identityProgressStart.value) break;
        await wait(50);
      }
      assert.ok(identityProgressNext.value > identityProgressStart.value && identityProgressNext.value < 100,
        `progress must advance gradually with the GLB animation (before=${identityProgressStart.value}, after=${identityProgressNext.value}, state=${identityProgressNext.state})`);
    }

    await page.locator('#site-shell').waitFor({ state: 'visible', timeout: 45000 });
    const revealed = await page.evaluate(() => {
      const intro = document.getElementById('cinematic-intro');
      const shell = document.getElementById('site-shell');
      return {
        hidden: intro?.hidden === true,
        inert: shell?.inert === false,
        entered: document.documentElement.classList.contains('cinema-entered'),
        cls: document.documentElement.className
      };
    });
    if (!revealed.hidden || !revealed.inert || !revealed.entered) {
      throw new Error(`main page was not revealed after the sequence ${JSON.stringify(revealed)}`);
    }
    await wait(250);
    const completedStages = await page.evaluate(() => window.__portfolioIntroStages || []);
    assert.ok(completedStages.includes('04 / 04'), 'sequence must reach the final GLB identity arrival stage');
    assert.equal(await page.locator('html').evaluate((node) => node.classList.contains('cinema-entered')), true, 'main page must be revealed after the sequence');

    const identityLayout = await page.evaluate(() => {
      const inner = document.querySelector('#inicio .cinema-hero-inner');
      const wordmark = document.querySelector('#home-title');
      const motto = document.querySelector('.hero-wordmark-subtitle');
      const anchor = document.querySelector('#home-title .identity-anchor--letters');
      const canvas = document.querySelector('#home-title canvas.xlf3d-canvas');
      const fallback = document.querySelector('#home-title .identity-fallback');
      const bio = document.querySelector('#biografia');
      const bioLayout = document.querySelector('#biografia .bio-layout');
      const missing = [
        !inner && 'hero inner',
        !wordmark && 'wordmark',
        !motto && 'motto',
        !anchor && 'identity anchor',
        !bio && 'biography',
        !bioLayout && 'biography layout'
      ].filter(Boolean);
      if (missing.length) return { missing };
      const rect = (node) => node.getBoundingClientRect();
      const innerRect = rect(inner);
      const wordRect = rect(wordmark);
      const mottoRect = rect(motto);
      const bioStyle = getComputedStyle(bio);
      const anchorRect = rect(anchor);
      return {
        missing,
        hasCanvas: Boolean(canvas),
        hostClass: wordmark.className,
        identityState: window.XLFR4N_IDENTITY?.state || 'missing',
        fallbackText: (fallback?.textContent || '').replace(/\s+/g, ''),
        anchorWidth: anchorRect.width,
        anchorHeight: anchorRect.height,
        wordmarkCenterDelta: Math.abs((wordRect.left + wordRect.width / 2) - (innerRect.left + innerRect.width / 2)),
        wordmarkBox: `${Math.round(wordRect.left)}+${Math.round(wordRect.width)}`,
        innerBox: `${Math.round(innerRect.left)}+${Math.round(innerRect.width)}`,
        mottoCenterDelta: Math.abs((mottoRect.left + mottoRect.width / 2) - (wordRect.left + wordRect.width / 2)),
        mottoClientWidth: motto.clientWidth,
        mottoScrollWidth: motto.scrollWidth,
        mottoClientHeight: motto.clientHeight,
        mottoScrollHeight: motto.scrollHeight,
        bioWidth: rect(bio).width,
        viewportWidth: document.documentElement.clientWidth,
        bioBorderLeft: bioStyle.borderLeftWidth,
        bioBorderRight: bioStyle.borderRightWidth,
        bioBackground: bioStyle.backgroundColor,
        bioOverflow: bioStyle.overflow
      };
    });
    assert.ok(identityLayout && identityLayout.missing.length === 0,
      `hero and biography layout nodes must exist (${(identityLayout && identityLayout.missing || []).join(', ')})`);
    assert.equal(identityLayout.fallbackText, 'xLFr4n', 'hero fallback must still spell the alias');
    assert.ok(identityLayout.anchorWidth > 40 && identityLayout.anchorHeight > 10,
      `hero identity anchor must keep a visible box (${Math.round(identityLayout.anchorWidth)}x${Math.round(identityLayout.anchorHeight)})`);
    assert.ok(identityLayout.hasCanvas || identityLayout.identityState === 'off',
      `hero must mount the WebGL wordmark or the explicit fallback after a slow frame (canvas=${identityLayout.hasCanvas}, state=${identityLayout.identityState}, host=${identityLayout.hostClass})`);
    assert.ok(identityLayout.wordmarkCenterDelta <= 2,
      `wordmark must be centred in the hero (delta=${identityLayout.wordmarkCenterDelta}px, word=${identityLayout.wordmarkBox}, inner=${identityLayout.innerBox})`);
    assert.ok(identityLayout.mottoCenterDelta <= 2, `motto must be centred under the wordmark (delta=${identityLayout.mottoCenterDelta}px)`);
    assert.ok(identityLayout.mottoClientWidth > 0 && identityLayout.mottoScrollWidth <= identityLayout.mottoClientWidth + 1,
      `motto must remain on one unclipped line (client=${identityLayout.mottoClientWidth}px, scroll=${identityLayout.mottoScrollWidth}px)`);
    assert.ok(identityLayout.mottoScrollHeight <= identityLayout.mottoClientHeight + 1,
      'motto must not create a second clipped line');
    assert.ok(Math.abs(identityLayout.bioWidth - identityLayout.viewportWidth) <= 1,
      `biography section must not be constrained into a cropped card (${identityLayout.bioWidth} vs ${identityLayout.viewportWidth})`);
    assert.equal(identityLayout.bioBorderLeft, '0px', 'biography must not have a clipped left frame');
    assert.equal(identityLayout.bioBorderRight, '0px', 'biography must not have a clipped right frame');
    assert.ok(identityLayout.bioBackground === 'rgba(0, 0, 0, 0)' || identityLayout.bioBackground === 'transparent',
      `biography must remain an open, transparent section (${identityLayout.bioBackground})`);
    assert.equal(identityLayout.bioOverflow, 'visible', 'biography content must not be clipped');


    // Se lanza una repetición manual real cuando la primera secuencia ya se cerró.
    // El test llama al temporizador original justo después de cancelarlo,
    // sin depender de la velocidad del runner ni de un reloj de pared.
    await page.evaluate(() => {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'replay-probe';
      button.setAttribute('data-replay-intro', '');
      button.textContent = 'replay';
      button.style.cssText = 'position:fixed;left:0;bottom:0;width:12px;height:12px;opacity:0;z-index:10000';
      document.body.append(button);
    });
    const replayPrecondition = await page.evaluate(() => ({
      shellInert: document.getElementById('site-shell')?.inert,
      introHidden: document.getElementById('cinematic-intro')?.hidden,
      watchdogMarker: document.documentElement.classList.contains('cinema-booting'),
      watchdogCancelled: window.__portfolioWatchdogProbe?.cleared === true
    }));
    assert.equal(replayPrecondition.shellInert, false, 'page must be interactive before replay is requested');
    assert.equal(replayPrecondition.introHidden, true, 'previous intro must be fully closed before replay');
    assert.equal(replayPrecondition.watchdogMarker, false, 'first-visit watchdog marker must be retired before replay');
    assert.equal(replayPrecondition.watchdogCancelled, true, 'first-visit watchdog timer must be cancelled before replay');
    // El clic de coordenadas sigue siendo el gesto real. En WebKit táctil puede
    // no alcanzar el botón de 12px; si la intro no quedó abierta, el click DOM
    // dispara el mismo listener. El estado se lee cuando el hilo responde,
    // no con un waitForFunction de 1800 ms que expira durante el frame WebGL.
    const replayControl = page.locator('#replay-probe');
    await replayControl.click({ timeout: 4000, force: true });
    const replayOpened = await page.evaluate(() => {
      const intro = document.getElementById('cinematic-intro');
      const root = document.documentElement;
      const opened = intro && !intro.hidden && root.classList.contains('cinema-running');
      if (!opened) document.getElementById('replay-probe')?.click();
      const shell = document.getElementById('site-shell');
      const style = intro ? getComputedStyle(intro) : null;
      const rect = intro?.getBoundingClientRect();
      return {
        hidden: intro ? intro.hidden : null,
        pending: root.classList.contains('cinema-pending'),
        running: root.classList.contains('cinema-running'),
        entered: root.classList.contains('cinema-entered'),
        booting: root.classList.contains('cinema-booting'),
        inert: shell?.inert === true,
        display: style?.display || '',
        visibility: style?.visibility || '',
        position: style?.position || '',
        width: rect?.width || 0,
        height: rect?.height || 0,
        innerWidth,
        innerHeight,
        cls: root.className
      };
    });
    assert.equal(replayOpened.hidden, false, `replay overlay must be open ${JSON.stringify(replayOpened)}`);
    assert.equal(replayOpened.pending, true, `replay must be pending ${JSON.stringify(replayOpened)}`);
    assert.equal(replayOpened.running, true, `replay must be running ${JSON.stringify(replayOpened)}`);
    assert.equal(replayOpened.inert, true, `replay must lock the page ${JSON.stringify(replayOpened)}`);
    assert.equal(replayOpened.booting, false, `replay must not re-arm the first-visit watchdog ${JSON.stringify(replayOpened)}`);
    assert.notEqual(replayOpened.display, 'none', `replay overlay must be displayed ${JSON.stringify(replayOpened)}`);
    assert.equal(replayOpened.visibility, 'visible', `replay overlay must be visible ${JSON.stringify(replayOpened)}`);
    assert.equal(replayOpened.position, 'fixed', `replay overlay must cover as a fixed layer ${JSON.stringify(replayOpened)}`);
    assert.ok(
      replayOpened.width >= replayOpened.innerWidth - 2 && replayOpened.height >= replayOpened.innerHeight - 2,
      `replay overlay must cover the viewport ${JSON.stringify(replayOpened)}`
    );
    // Se llama otra vez al callback tras clearTimeout, como si el temporizador
    // llegara tarde. El seguro de arranque tiene que ignorarlo mientras hay una repetición.
    const staleWatchdogProbe = await page.evaluate(() => {
      const state = window.__portfolioWatchdogProbe;
      const intro = document.getElementById('cinematic-intro');
      const shell = document.getElementById('site-shell');
      const before = {
        cleared: state?.cleared === true,
        pending: document.documentElement.classList.contains('cinema-pending'),
        running: document.documentElement.classList.contains('cinema-running'),
        hidden: intro?.hidden,
        shellInert: shell?.inert
      };
      if (typeof state?.callback === 'function') state.callback();
      return {
        ...before,
        afterPending: document.documentElement.classList.contains('cinema-pending'),
        afterRunning: document.documentElement.classList.contains('cinema-running'),
        afterHidden: intro?.hidden,
        afterShellInert: shell?.inert
      };
    });
    assert.equal(staleWatchdogProbe.cleared, true, 'stale fail-open callback must already have been cancelled');
    assert.equal(staleWatchdogProbe.pending, true, 'replay must be pending before stale callback probe');
    assert.equal(staleWatchdogProbe.running, true, 'replay must be active before stale callback probe');
    assert.equal(staleWatchdogProbe.hidden, false, 'replay overlay must be visible before stale callback probe');
    assert.equal(staleWatchdogProbe.shellInert, true, 'background page must remain locked before stale callback probe');
    assert.equal(staleWatchdogProbe.afterPending, true, 'stale watchdog callback must not remove replay pending state');
    assert.equal(staleWatchdogProbe.afterRunning, true, 'stale watchdog callback must not end the replay');
    assert.equal(staleWatchdogProbe.afterHidden, false, 'stale watchdog callback must not hide the intro');
    assert.equal(staleWatchdogProbe.afterShellInert, true, 'stale watchdog callback must not unlock the background');

    assert.equal(
      await page.locator('html').evaluate((node) => node.classList.contains('cinema-booting')),
      false,
      'first-visit watchdog must not be re-armed by a replay'
    );
    const replaySkip = page.locator('#skip-intro');
    try {
      const skipDeadline = Date.now() + 1800;
      let skipVisible = false;
      while (Date.now() < skipDeadline) {
        skipVisible = await page.evaluate(() => {
          const intro = document.getElementById('cinematic-intro');
          const button = document.getElementById('skip-intro');
          const style = button && getComputedStyle(button);
          const box = button?.getBoundingClientRect();
          return Boolean(intro && !intro.hidden && button && style
            && style.display !== 'none'
            && style.visibility !== 'hidden'
            && box?.width > 0
            && box?.height > 0);
        });
        if (skipVisible) break;
        await wait(50);
      }
      if (!skipVisible) throw new Error('skip control was not visible during replay');
    } catch (error) {
      const diagnostic = await page.evaluate(() => {
        const intro = document.getElementById('cinematic-intro');
        const content = intro?.querySelector('.intro-content');
        const inner = intro?.querySelector('.intro-content-inner');
        const button = document.getElementById('skip-intro');
        const style = (node) => {
          if (!node) return null;
          const css = getComputedStyle(node);
          const box = node.getBoundingClientRect();
          return {
            display: css.display,
            visibility: css.visibility,
            opacity: css.opacity,
            pointerEvents: css.pointerEvents,
            rect: { x: box.x, y: box.y, width: box.width, height: box.height }
          };
        };
        return {
          viewport: { width: innerWidth, height: innerHeight, scrollY },
          rootClass: document.documentElement.className,
          introHidden: intro?.hidden,
          introClass: intro?.className,
          intro: style(intro),
          content: style(content),
          inner: style(inner),
          skip: style(button),
          shellInert: document.getElementById('site-shell')?.inert
        };
      });
      await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-replay-timeout.png` });
      throw new Error('Replay skip control visibility diagnostic: ' + JSON.stringify(diagnostic) + '. ' + error.message);
    }
    // El título, la etapa y el logo repetidos siguen visibles durante la animación larga del GLB.
    // Esperar más solo vería la página final, que ya está oculta.
    try {
      const contentDeadline = Date.now() + 3200;
      let replayContentVisible = false;
      while (Date.now() < contentDeadline) {
        replayContentVisible = await page.evaluate(() => {
          const intro = document.getElementById('cinematic-intro');
          const title = document.getElementById('intro-title');
          const sequence = document.querySelector('.intro-sequence');
          const content = document.querySelector('.intro-content');
          const animatedContent = document.querySelector('.intro-content-inner');
          const visible = (node, minimumOpacity = 0.5) => {
            if (!node) return false;
            const style = getComputedStyle(node);
            const box = node.getBoundingClientRect();
            return style.display !== 'none'
              && style.visibility !== 'hidden'
              && Number.parseFloat(style.opacity) > minimumOpacity
              && box.width > 0
              && box.height > 0;
          };
          const rect = intro?.getBoundingClientRect();
          const centerElement = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
          const overlayCoversViewport = Boolean(rect
            && rect.left <= 1 && rect.top <= 1
            && rect.right >= innerWidth - 1 && rect.bottom >= innerHeight - 1);
          const overlayOwnsTopLayer = Boolean(intro && centerElement && intro.contains(centerElement));
          const introStyle = intro ? getComputedStyle(intro) : null;
          return Boolean(intro && !intro.hidden
            && document.documentElement.classList.contains('cinema-running')
            && document.getElementById('site-shell')?.inert === true
            && introStyle?.position === 'fixed'
            && Number.parseInt(introStyle.zIndex, 10) >= 2500
            && overlayCoversViewport
            && overlayOwnsTopLayer
            && visible(intro, 0.9)
            && visible(content, 0.85)
            && visible(animatedContent, 0.85)
            && visible(title, 0.5)
            && visible(sequence, 0.5));
        });
        if (replayContentVisible) break;
        await wait(50);
      }
      if (!replayContentVisible) throw new Error('replay content was not visible');
    } catch (error) {
      const diagnostic = await page.evaluate(() => {
        const inspect = (node) => {
          if (!node) return null;
          const style = getComputedStyle(node);
          const box = node.getBoundingClientRect();
          return {
            display: style.display,
            visibility: style.visibility,
            opacity: style.opacity,
            position: style.position,
            zIndex: style.zIndex,
            animationName: style.animationName,
            animationPlayState: style.animationPlayState,
            rect: { x: box.x, y: box.y, width: box.width, height: box.height }
          };
        };
        const intro = document.getElementById('cinematic-intro');
        const animated = intro?.querySelector('.intro-content-inner');
        return {
          viewport: { width: innerWidth, height: innerHeight, scrollY },
          rootClass: document.documentElement.className,
          introHidden: intro?.hidden,
          shellInert: document.getElementById('site-shell')?.inert,
          intro: inspect(intro),
          content: inspect(document.querySelector('.intro-content')),
          animatedContent: inspect(animated),
          title: inspect(document.getElementById('intro-title')),
          sequence: inspect(document.querySelector('.intro-sequence')),
          sequenceText: document.querySelector('.intro-sequence')?.textContent,
          animations: animated?.getAnimations?.().map((animation) => ({
            name: animation.animationName,
            playState: animation.playState,
            currentTime: animation.currentTime,
            effectTiming: animation.effect?.getTiming?.()
          })) || [],
          centerElement: (() => {
            const node = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
            return node ? { tag: node.tagName, id: node.id, className: String(node.className || '') } : null;
          })(),
          centerInsideIntro: (() => {
            const intro = document.getElementById('cinematic-intro');
            return Boolean(intro && intro.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2)));
          })(),
          replayPrecondition: window.__replayPrecondition || null,
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches
        };
      });
      console.error('Replay content visibility diagnostic:', JSON.stringify(diagnostic));
      await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-replay-content-timeout.png` });
      throw new Error('Replay content visibility diagnostic: ' + JSON.stringify(diagnostic) + '. ' + error.message);
    }
    // Se espera al pintado del compositor para grabar la capa ya validada, no un fotograma viejo.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-replay.png` });
    // El salto solo se dispara cuando la intro repetida ya se ve.
    await replaySkip.click();
    await page.waitForFunction(() => document.getElementById('cinematic-intro')?.hidden === true, null, { timeout: 2500 });
    assert.equal(await page.locator('#site-shell').evaluate((node) => node.inert), false, 'skip/replay must restore interaction');

    assert.equal(await page.locator('#hero-atmosphere, #inicio .hero-scene-spark, #inicio .hero-scene-ribbon, #inicio .hero-scene-light-sweep').count(), 0,
      'quiet hero must not render particles, animated ribbons, light sweeps or a canvas layer');
    assert.equal(await page.locator('#home-title .hero-wordmark-glyph').count(), 0,
      'retired per-letter wordmark glyphs must stay out of the hero');
    const identityState = await page.evaluate(() => window.XLFR4N_IDENTITY?.state || 'missing');
    const canvasCount = await page.locator('#home-title canvas.xlf3d-canvas').count();
    if (identityState === 'off') {
      assert.equal(canvasCount, 0, 'a rejected WebGL context must remove the hero canvas and leave the fallback');
    } else {
      assert.equal(canvasCount, 1, `hero wordmark must use one WebGL identity canvas (state=${identityState})`);
    }
    const anchorBox = await page.locator('#home-title .identity-anchor--letters').boundingBox();
    assert.ok(anchorBox && anchorBox.width > 40 && anchorBox.height > 10,
      `hero identity anchor must keep a visible box (${anchorBox ? Math.round(anchorBox.width) + 'x' + Math.round(anchorBox.height) : 'missing'})`);
    await page.locator('#inicio').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-home.png` });

    if (isMobile) {
      const menu = page.locator('#menu');
      await menu.click();
      assert.equal(await menu.getAttribute('aria-expanded'), 'true', 'mobile menu must open');
      assert.equal(await page.locator('#primary-nav').evaluate((node) => node.classList.contains('is-open')), true, 'mobile navigation panel must open');
      await menu.click();

      const headerClock = page.locator('.site-header .header-clock');
      assert.equal(await headerClock.isVisible(), true, 'shared local clock must remain visible on mobile');
      const headerBox = await page.locator('.site-header').boundingBox();
      assert.ok(headerBox && headerBox.x >= -1 && headerBox.x + headerBox.width <= viewport.width + 1,
        'mobile header must stay within the viewport');
      assert.ok(headerBox.height >= 60 && headerBox.height <= 84,
        'mobile header must keep a consistent compact height');
    }

    const revealSection = (selector) => page.locator(selector).evaluate((node) => {
      const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 68;
      const top = window.scrollY + node.getBoundingClientRect().top;
      // El espía ignora la sección mientras el héroe sigue más de 72 px bajo la cabecera.
      window.scrollTo({ top: Math.max(0, top - headerBottom - 36), behavior: 'auto' });
    });
    const bioNav = page.locator('.site-header .primary-nav a[href="#biografia"]');
    if (isMobile) await revealSection('#biografia');
    else await bioNav.click();
    try {
      await page.waitForFunction(() =>
        document.querySelector('.site-header .primary-nav a[href="#biografia"]')?.getAttribute('aria-current') === 'location',
        null,
        { timeout: 4000 }
      );
    } catch (error) {
      const diagnostic = await page.evaluate(() => {
        const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
        const hero = document.getElementById('inicio')?.getBoundingClientRect();
        const bio = document.getElementById('biografia')?.getBoundingClientRect();
        return {
          scrollY: window.scrollY,
          headerBottom,
          heroBottom: hero?.bottom,
          bioTop: bio?.top,
          bioBottom: bio?.bottom,
          current: document.querySelector('.site-header .primary-nav a[href="#biografia"]')?.getAttribute('aria-current') || null,
          innerHeight: window.innerHeight
        };
      });
      throw new Error(`biography nav spy ${JSON.stringify(diagnostic)}. ${error.message}`);
    }
    assert.equal((await page.locator('#biografia h2').textContent())?.trim(), 'Biografía', 'biography section must be reachable from the homepage navigation');

    const projectsNav = page.locator('.site-header .primary-nav a[href="#projects"]');
    if (isMobile) await revealSection('#projects');
    else await projectsNav.click();
    await page.waitForFunction(() =>
      document.querySelector('.site-header .primary-nav a[href="#projects"]')?.getAttribute('aria-current') === 'location',
      null,
      { timeout: 4000 }
    );

    const projectCards = page.locator('#project-grid .home-project-card');
    assert.equal(await projectCards.count(), 5, 'homepage must show the five selected project cards');
    await page.locator('[data-project-id="xlfr4n-osint"]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const image = document.querySelector('[data-project-id="xlfr4n-osint"] img');
      return Boolean(image && image.complete && image.naturalWidth > 0);
    });
    await page.locator('[data-project-id="xlfr4n-entorno"]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const image = document.querySelector('[data-project-id="xlfr4n-entorno"] img');
      return Boolean(image && image.complete && image.naturalWidth > 0);
    });
    if (isMobile) {
      const visibleImagePanels = await page.locator('[data-project-id="xlfr4n-osint"] .home-project-visual, [data-project-id="xlfr4n-entorno"] .home-project-visual').evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
      assert.ok(visibleImagePanels.length === 2 && visibleImagePanels.every((height) => height >= 200), 'both real project captures must have large mobile image panels');
    }
    const projectLinks = await page.locator('#project-grid .home-project-card a[href]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('href')).filter(Boolean)
    );
    assert.ok(projectLinks.length >= 6, 'every project card must expose a real destination');
    assert.ok(projectLinks.includes('https://github.com/xlfr4n/xLFr4n-OSINT'), 'OSINT card must open its repository');
    assert.ok(projectLinks.includes('./play/'), 'MICRODOOM card must open the playable demo');

    assert.equal(await page.locator('.tech-grid .tech-icon').count(), 36, 'the stack must render exactly 36 aligned technology icons');
    assert.equal(await page.locator('.tech-grid use[href^="./assets/stack-icons.svg#"]').count(), 36, 'all visible technology icons must use the local SVG sprite');
    assert.equal(await page.locator('#investigacion, .home-timeline').count(), 0, 'the homepage must not repeat the dedicated timeline');
    assert.equal(await page.locator('.home-footer .footer-links a[href="/timeline/"]').count(), 1, 'the simple footer must provide one direct chronology shortcut');

    const hamburger = page.locator('.site-header .menu-toggle');
    assert.equal(await hamburger.isVisible(), true, 'the existing three-line menu must remain visible');
    const hamburgerGlyph = await hamburger.evaluate((node) => ({ bars: node.querySelectorAll('span').length + Number(getComputedStyle(node, '::before').content !== 'none') }));
    assert.equal(hamburgerGlyph.bars, 3, 'the hamburger control must display three horizontal bars');
    await hamburger.click();
    assert.equal(await hamburger.getAttribute('aria-expanded'), 'true', 'the hamburger must open the site directory drawer');
    assert.equal(await page.locator('.nav-directory').isVisible(), true, 'the complete directory must live inside the hamburger drawer');
    assert.equal(await page.locator('.home-footer--modules, .footer-module-nav, .command-open, .command-dialog').count(), 0, 'no separate Módulos button, footer directory or detached dialog may exist');
    const moduleInput = page.locator('.nav-directory-input');
    await moduleInput.fill('cronologia');
    assert.equal(await page.locator('.nav-directory-link').filter({ hasText: 'Cronología' }).count(), 1, 'the hamburger directory must find the dedicated chronology module');
    await moduleInput.fill('nmap');
    assert.equal(await page.locator('.nav-directory-link').filter({ hasText: 'Nmap' }).count(), 1, 'the hamburger directory must index individual stack tools');
    await hamburger.click();
    assert.equal(await hamburger.getAttribute('aria-expanded'), 'false', 'the hamburger must close the directory drawer');

    await page.locator('#contacto').scrollIntoViewIfNeeded();
    assert.equal(await page.locator('[data-copy-email]').isVisible(), true, 'the email copy action must be available');

    await page.goto(new URL('/feed/', baseUrl).href, { waitUntil: 'networkidle' });
    assert.equal(await page.locator('.feed-entry').count(), 9, 'publications page must show one Atom entry per note');
    assert.equal(await page.locator('#feed-url').textContent(), 'https://xlfr4n.github.io/feed.xml', 'publications page must show the canonical subscription address');
    const feedPageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(feedPageWidth <= viewport.width + 1, 'publications page must not overflow horizontally');
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (value) => { window.__feedClipboardValue = value; } } });
    });
    await page.locator('[data-copy-feed]').click();
    await page.waitForFunction(() => window.__feedClipboardValue === 'https://xlfr4n.github.io/feed.xml');
    assert.match(await page.locator('#feed-copy-status').textContent(), /Dirección copiada/, 'copy-feed action must confirm the Atom address was copied');


    if (isMobile) {
      await page.goto(new URL('/bildu8/', baseUrl).href, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.querySelector('.header-clock') && document.querySelector('#b8-desktop'));
      const bilduChrome = await page.evaluate(() => {
        const box = (selector) => {
          const node = document.querySelector(selector);
          if (!node) return null;
          const rect = node.getBoundingClientRect();
          return { left: rect.left, right: rect.right, width: rect.width, height: rect.height, top: rect.top, bottom: rect.bottom };
        };
        return {
          viewport: window.innerWidth,
          header: box('.site-header'),
          brand: box('.site-header .brand'),
          clock: box('.site-header .header-clock'),
          menu: box('.site-header .menu-toggle'),
          footer: box('.home-footer'),
          footerLogo: box('.home-footer .footer-brand .identity-anchor')
        };
      });
      assert.ok(bilduChrome.header && bilduChrome.footer && bilduChrome.footerLogo,
        'Bildu8 must render the shared header and footer');
      assert.ok(bilduChrome.header.left >= -1 && bilduChrome.header.right <= bilduChrome.viewport + 1,
        'Bildu8 header must fit the iPhone viewport');
      assert.ok(bilduChrome.brand.right <= bilduChrome.clock.left + 2 &&
        bilduChrome.clock.right <= bilduChrome.menu.left + 2,
        'Bildu8 brand, clock and menu button must not overlap');
      assert.ok(bilduChrome.footer.left >= -1 && bilduChrome.footer.right <= bilduChrome.viewport + 1,
        'Bildu8 footer must fit the iPhone viewport');
      assert.ok(bilduChrome.footerLogo.left >= bilduChrome.footer.left - 1 &&
        bilduChrome.footerLogo.right <= bilduChrome.footer.right + 1,
        'Bildu8 signature must stay inside the footer');
      const bilduMenu = page.locator('#menu');
      await bilduMenu.click();
      assert.equal(await bilduMenu.getAttribute('aria-expanded'), 'true', 'Bildu8 mobile navigation must open');
      assert.equal(await page.locator('#primary-nav').evaluate((node) => node.classList.contains('is-open')), true,
        'Bildu8 must use the same mobile navigation drawer');
      await bilduMenu.click();
      await page.screenshot({ path: `${output}/${engineName}-bildu8-mobile-chrome.png` });
    }

    if (errors.length) failures.push(`${engineName} ${isMobile ? 'mobile' : 'desktop'}: ${errors.join(' | ')}`);
  } finally {
    await context.close();
    await browser.close();
  }
}

async function runReducedMotion(engineName, engine) {
  const browser = await engine.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    ignoreHTTPSErrors: true
  });
  const page = await context.newPage();
  try {
    // La apertura quieta se captura al momento. Los 1200 ms
    // duran lo bastante para notarse, pero se acaban.
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    // La apertura quieta dura 1200 ms. En un runner lento el test llega
    // antes de que se pinte o justo después de que ya se cerró. Las dos
    // cosas son válidas; quedarse a medias no lo es.
    const reducedDeadline = Date.now() + 4000;
    let reduced = null;
    while (Date.now() < reducedDeadline) {
      reduced = await page.evaluate(() => {
        const intro = document.getElementById('cinematic-intro');
        const shell = document.getElementById('site-shell');
        const root = document.documentElement;
        const style = intro ? getComputedStyle(intro) : null;
        const box = intro?.getBoundingClientRect();
        const shellStyle = shell ? getComputedStyle(shell) : null;
        return {
          visible: Boolean(intro && !intro.hidden && style
            && style.display !== 'none'
            && style.visibility !== 'hidden'
            && Number.parseFloat(style.opacity) > 0
            && box.width > 100
            && box.height > 100),
          hidden: intro?.hidden === true,
          entered: root.classList.contains('cinema-entered'),
          shellShown: Boolean(shell && shellStyle && shellStyle.display !== 'none' && shellStyle.visibility !== 'hidden' && shell.inert === false),
          motion: root.dataset.motion || '',
          cls: root.className
        };
      });
      if (reduced.visible || (reduced.hidden && reduced.entered && reduced.shellShown)) break;
      await wait(50);
    }
    assert.equal(reduced?.motion, 'reduced', `reduced-motion run must be marked reduced ${JSON.stringify(reduced)}`);
    if (reduced.visible) {
      await page.screenshot({ path: `${output}/${engineName}-mobile-reduced-motion.png` });
      const finishDeadline = Date.now() + 3500;
      let finished = false;
      while (Date.now() < finishDeadline) {
        finished = await page.evaluate(() => document.getElementById('cinematic-intro')?.hidden === true);
        if (finished) break;
        await wait(50);
      }
      assert.equal(finished, true, 'reduced-motion intro must finish without hiding the page');
    } else {
      await page.screenshot({ path: `${output}/${engineName}-mobile-reduced-motion.png` });
      assert.equal(reduced.hidden && reduced.entered && reduced.shellShown, true,
        `reduced-motion intro must be on screen or already finished ${JSON.stringify(reduced)}`);
    }
  } finally {
    await context.close();
    await browser.close();
  }
}

try {
  await runExperience('webkit', webkit, { width: 390, height: 844 }, true);
  await runExperience('webkit', webkit, { width: 1440, height: 960 }, false);
  await runReducedMotion('webkit', webkit);
  await runExperience('chromium', chromium, { width: 390, height: 844 }, true);
  await runExperience('chromium', chromium, { width: 1440, height: 960 }, false);
  await runExperience('firefox', firefox, { width: 1440, height: 960 }, false);
  if (failures.length) throw new Error(failures.join('\n'));
  console.log('Portfolio browser smoke: PASS');
  console.log('WebKit + Chromium: mobile and desktop; Firefox: desktop; reduced-motion: WebKit.');
  console.log('Screenshots saved to artifacts/portfolio-preview/');
} finally {
  await new Promise((resolveClose) => server.close(resolveClose));
  await fsp.rm(tlsDir, { recursive: true, force: true });
}
