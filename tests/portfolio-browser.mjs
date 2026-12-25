import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createServer } from 'node:https';
import { extname, join, resolve, sep } from 'node:path';
import { chromium, webkit } from 'playwright';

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
  const browser = await engine.launch({ headless: true });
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

    document.addEventListener('DOMContentLoaded', () => {
      const node = document.getElementById('intro-stage-count');
      if (!node) return;
      const record = () => {
        const value = node.textContent?.trim() || '';
        const history = window.__portfolioIntroStages;
        if (value && history[history.length - 1] !== value) history.push(value);
      };
      record();
      new MutationObserver(record).observe(node, { childList: true, characterData: true, subtree: true });
    }, { once: true });
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('#cinematic-intro').waitFor({ state: 'visible', timeout: 5000 });

    const styles = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => ({
      loaded: Boolean(link.sheet),
      rules: link.sheet?.cssRules?.length ?? 0
    })));
    assert.equal(styles.length, 6, 'homepage stylesheets must stay linked');
    assert.ok(styles.every((style) => style.loaded && style.rules > 0), 'homepage stylesheets must load and apply');
    await page.waitForFunction(() => document.documentElement.classList.contains('cinema-running'), null, { timeout: 3000 });
    assert.equal(
      await page.locator('html').evaluate((node) => node.classList.contains('cinema-booting')),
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

    assert.equal(await page.locator('#skip-intro').isVisible(), true, 'skip control must be visible');

    try {
      // Observe the stage transition itself. WebKit can load the page after the
      // 02 / 04 interval has started, so checking only the current text is racy.
      await page.waitForFunction(
        () => window.__portfolioIntroStages?.includes('02 / 04'),
        null,
        { timeout: 5500 }
      );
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
    assert.ok(observedStages.includes('01 / 04') && observedStages.includes('02 / 04'),
      'sequence must pass through opening and scene preparation stages');
    await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-sequence.png` });

    // When WebGL is available, progress must continue moving with the active identity clip.
    await page.waitForFunction(() => {
      const state = document.documentElement.dataset.identityIntro;
      return state === 'playing' || state === 'off' || state === 'done';
    }, null, { timeout: 15000 });
    const identityProgressStart = await page.evaluate(() => ({
      state: document.documentElement.dataset.identityIntro,
      value: Number(document.getElementById('intro-progress')?.getAttribute('aria-valuenow') || 0)
    }));
    if (identityProgressStart.state === 'playing') {
      await wait(900);
      const identityProgressNext = await page.evaluate(() => ({
        state: document.documentElement.dataset.identityIntro,
        value: Number(document.getElementById('intro-progress')?.getAttribute('aria-valuenow') || 0)
      }));
      assert.ok(identityProgressNext.value > identityProgressStart.value && identityProgressNext.value < 100,
        `progress must advance gradually with the GLB animation (before=${identityProgressStart.value}, after=${identityProgressNext.value}, state=${identityProgressNext.state})`);
    }

    await page.locator('#site-shell').waitFor({ state: 'visible', timeout: 45000 });
    await page.waitForFunction(() => {
      const intro = document.getElementById('cinematic-intro');
      const shell = document.getElementById('site-shell');
      return intro?.hidden === true
        && shell?.inert === false
        && document.documentElement.classList.contains('cinema-entered');
    }, null, { timeout: 3000 });
    await wait(250);
    const completedStages = await page.evaluate(() => window.__portfolioIntroStages || []);
    assert.ok(completedStages.includes('04 / 04'), 'sequence must reach the final GLB identity arrival stage');
    assert.equal(await page.locator('html').evaluate((node) => node.classList.contains('cinema-entered')), true, 'main page must be revealed after the sequence');

    const identityLayout = await page.evaluate(() => {
      const inner = document.querySelector('#inicio .cinema-hero-inner');
      const wordmark = document.querySelector('#home-title');
      const motto = document.querySelector('.hero-wordmark-subtitle');
      const letterAnchor = document.querySelector('#home-title .identity-anchor--letters');
      const bio = document.querySelector('#biografia');
      const bioLayout = document.querySelector('#biografia .bio-layout');
      const identity = window.XLFR4N_IDENTITY;
      const heroInstance = identity?.instances?.find((instance) => instance.mode === 'hero');
      const heroIdentityRendered = Boolean(
        heroInstance &&
        heroInstance.canvas?.width > 0 &&
        heroInstance.canvas?.height > 0 &&
        heroInstance.host?.classList.contains('xlf3d-on')
      );
      const identityFallback = identity?.state === 'off';
      if (!inner || !wordmark || !motto || !letterAnchor || !bio || !bioLayout || (!heroIdentityRendered && !identityFallback)) return null;
      const rect = (node) => node.getBoundingClientRect();
      const innerRect = rect(inner);
      const wordRect = rect(wordmark);
      const mottoRect = rect(motto);
      const bioStyle = getComputedStyle(bio);
      const viewportCenter = document.documentElement.clientWidth / 2;
      return {
        wordmarkCenterDelta: Math.abs((wordRect.left + wordRect.width / 2) - viewportCenter),
        innerCenterDelta: Math.abs((innerRect.left + innerRect.width / 2) - viewportCenter),
        innerRect: { left: innerRect.left, width: innerRect.width },
        wordmarkRect: { left: wordRect.left, width: wordRect.width },
        layoutStyles: {
          innerDisplay: getComputedStyle(inner).display,
          innerMarginLeft: getComputedStyle(inner).marginLeft,
          wordmarkMarginLeft: getComputedStyle(wordmark).marginLeft,
          wordmarkMarginRight: getComputedStyle(wordmark).marginRight,
          wordmarkTransform: getComputedStyle(wordmark).transform,
          identityOnlyWidth: getComputedStyle(document.querySelector('.profile-identity-only')).width,
          lockupWidth: getComputedStyle(document.querySelector('.hero-wordmark-lockup')).width
        },
        mottoCenterDelta: Math.abs((mottoRect.left + mottoRect.width / 2) - (wordRect.left + wordRect.width / 2)),
        mottoClientWidth: motto.clientWidth,
        mottoScrollWidth: motto.scrollWidth,
        mottoClientHeight: motto.clientHeight,
        mottoScrollHeight: motto.scrollHeight,
        identityState: identity?.state || 'missing',
        heroIdentityRendered,
        bioWidth: rect(bio).width,
        viewportWidth: document.documentElement.clientWidth,
        bioBorderLeft: bioStyle.borderLeftWidth,
        bioBorderRight: bioStyle.borderRightWidth,
        bioBackground: bioStyle.backgroundColor,
        bioOverflow: bioStyle.overflow
      };
    });
    assert.ok(identityLayout, 'hero and biography layout nodes must exist');
    if (identityLayout.wordmarkCenterDelta > 2) console.error('Wordmark centring diagnostic:', JSON.stringify(identityLayout));
    assert.ok(identityLayout.wordmarkCenterDelta <= 2, `wordmark must be centred in the hero (delta=${identityLayout.wordmarkCenterDelta}px; inner=${JSON.stringify(identityLayout.innerRect)}; wordmark=${JSON.stringify(identityLayout.wordmarkRect)}; styles=${JSON.stringify(identityLayout.layoutStyles)})`);
    assert.ok(identityLayout.mottoCenterDelta <= 2, `motto must be centred under the wordmark (delta=${identityLayout.mottoCenterDelta}px)`);
    assert.ok(identityLayout.mottoClientWidth > 0 && identityLayout.mottoScrollWidth <= identityLayout.mottoClientWidth + 1,
      `motto must remain on one unclipped line (client=${identityLayout.mottoClientWidth}px, scroll=${identityLayout.mottoScrollWidth}px)`);
    assert.ok(identityLayout.mottoScrollHeight <= identityLayout.mottoClientHeight + 1,
      'motto must not create a second clipped line');
    assert.ok(identityLayout.heroIdentityRendered || identityLayout.identityState === 'off',
      `letters-only hero must render through the shared GLB identity or use its static fallback (state=${identityLayout.identityState})`);
    assert.equal(identityLayout.bioWidth, identityLayout.viewportWidth, 'biography section must not be constrained into a cropped card');
    assert.equal(identityLayout.bioBorderLeft, '0px', 'biography must not have a clipped left frame');
    assert.equal(identityLayout.bioBorderRight, '0px', 'biography must not have a clipped right frame');
    assert.equal(identityLayout.bioBackground, 'rgba(0, 0, 0, 0)', 'biography must remain an open, transparent section');
    assert.equal(identityLayout.bioOverflow, 'visible', 'biography content must not be clipped');


    // Start a real manual replay after the first sequence has fully closed.
    // The test probes the original timer callback directly after its cancellation
    // rather than depending on runner speed or a wall-clock deadline.
    await page.evaluate(() => {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'replay-probe';
      button.setAttribute('data-replay-intro', '');
      button.textContent = 'replay';
      button.style.cssText = 'position:fixed;left:0;bottom:0;width:12px;height:12px;opacity:0;z-index:10000';
      document.body.append(button);
    });
    const replayControl = page.locator('#replay-probe');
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
    await replayControl.click({ timeout: 1800 });
    await page.waitForFunction(() => {
      const intro = document.getElementById('cinematic-intro');
      const shell = document.getElementById('site-shell');
      const root = document.documentElement;
      return Boolean(intro && !intro.hidden
        && root.classList.contains('cinema-pending')
        && root.classList.contains('cinema-running')
        && shell?.inert === true);
    }, null, { polling: 50, timeout: 1800 });
    // Invoke the captured callback once more after clearTimeout, simulating a
    // stale timer delivery. The boot guard must make it a no-op while replay is active.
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
    await page.waitForFunction(() => {
      const intro = document.getElementById('cinematic-intro');
      const shell = document.getElementById('site-shell');
      const root = document.documentElement;
      const style = intro ? getComputedStyle(intro) : null;
      const rect = intro?.getBoundingClientRect();
      return Boolean(intro && !intro.hidden
        && root.classList.contains('cinema-pending')
        && root.classList.contains('cinema-running')
        && shell?.inert === true
        && style?.display !== 'none'
        && style?.visibility === 'visible'
        && style?.position === 'fixed'
        && rect?.width >= innerWidth - 2
        && rect?.height >= innerHeight - 2);
    }, null, { polling: 50, timeout: 1200 });

    assert.equal(
      await page.locator('html').evaluate((node) => node.classList.contains('cinema-booting')),
      false,
      'first-visit watchdog must not be re-armed by a replay'
    );
    const replaySkip = page.locator('#skip-intro');
    try {
      await page.waitForFunction(
        () => {
          const intro = document.getElementById('cinematic-intro');
          const button = document.getElementById('skip-intro');
          const style = button && getComputedStyle(button);
          const box = button?.getBoundingClientRect();
          return Boolean(intro && !intro.hidden && button && style
            && style.display !== 'none'
            && style.visibility !== 'hidden'
            && box?.width > 0
            && box?.height > 0);
        },
        null,
        { timeout: 1800 }
      );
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
    // Confirm the replayed title, stage and lockup remain visible during the longer GLB identity animation.
    // A longer timeout would inspect only the already-hidden final page.
    try {
      await page.waitForFunction(() => {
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
      }, null, { polling: 50, timeout: 3200 });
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
    // Wait for compositor paint so the preview records the validated overlay, not a stale frame.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-replay.png` });
    // Trigger skip only after the replayed intro is visibly rendered.
    await replaySkip.click();
    await page.waitForFunction(() => document.getElementById('cinematic-intro')?.hidden === true, null, { timeout: 2500 });
    assert.equal(await page.locator('#site-shell').evaluate((node) => node.inert), false, 'skip/replay must restore interaction');

    assert.equal(await page.locator('#hero-atmosphere, #inicio .hero-scene-spark, #inicio .hero-scene-ribbon, #inicio .hero-scene-light-sweep').count(), 0,
      'quiet hero must not render particles, animated ribbons, light sweeps or a canvas layer');
    const heroIdentity = await page.evaluate(() => {
      const anchor = document.querySelector('#home-title .identity-anchor--letters');
      const api = window.XLFR4N_IDENTITY;
      const instance = api?.instances?.find((item) => item.mode === 'hero');
      const rendered = Boolean(
        instance &&
        instance.canvas?.width > 0 &&
        instance.canvas?.height > 0 &&
        instance.host?.classList.contains('xlf3d-on')
      );
      return {
        anchor: Boolean(anchor),
        state: api?.state || 'missing',
        rendered,
        fallback: api?.state === 'off'
      };
    });
    assert.ok(heroIdentity.anchor && (heroIdentity.rendered || heroIdentity.fallback),
      `wordmark must use the shared GLB letters-only identity or its static fallback (state=${heroIdentity.state})`);
    await page.locator('#inicio').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-home.png` });

    if (isMobile) {
      const menu = page.locator('#menu');
      await menu.click();
      assert.equal(await menu.getAttribute('aria-expanded'), 'true', 'mobile menu must open');
      assert.equal(await page.locator('#primary-nav').evaluate((node) => node.classList.contains('is-open')), true, 'mobile navigation panel must open');
      await menu.click();
      await page.waitForFunction(() => {
        const toggle = document.getElementById('menu');
        const nav = document.getElementById('primary-nav');
        return toggle?.getAttribute('aria-expanded') === 'false' && !nav?.classList.contains('is-open');
      }, null, { timeout: 5000 });

      const headerClock = page.locator('.site-header .header-clock');
      assert.equal(await headerClock.isVisible(), true, 'shared local clock must remain visible on mobile');
      const headerBox = await page.locator('.site-header').boundingBox();
      assert.ok(headerBox && headerBox.x >= -1 && headerBox.x + headerBox.width <= viewport.width + 1,
        'mobile header must stay within the viewport');
      assert.ok(headerBox.height >= 60 && headerBox.height <= 84,
        'mobile header must keep a consistent compact height');
    }

    const openMobileNav = async () => {
      if (!isMobile) return;
      const menu = page.locator('#menu');
      if (await menu.getAttribute('aria-expanded') !== 'true') await menu.click();
      await page.waitForFunction(() => {
        const toggle = document.getElementById('menu');
        const nav = document.getElementById('primary-nav');
        const rect = nav?.getBoundingClientRect();
        return toggle?.getAttribute('aria-expanded') === 'true'
          && nav?.classList.contains('is-open')
          && getComputedStyle(nav).display !== 'none'
          && Boolean(rect && rect.width > 0 && rect.height > 0);
      }, null, { timeout: 5000 });
    };
    const closeMobileNav = async () => {
      if (!isMobile) return;
      await page.waitForFunction(() => {
        const toggle = document.getElementById('menu');
        const nav = document.getElementById('primary-nav');
        return toggle?.getAttribute('aria-expanded') === 'false' && !nav?.classList.contains('is-open');
      }, null, { timeout: 5000 });
    };

    const bioNav = page.locator('.site-header .primary-nav a[href="#biografia"]');
    const projectsNav = page.locator('.site-header .primary-nav a[href="#projects"]');
    if (isMobile) {
      // The mobile drawer intentionally hides the desktop quick-link row and
      // exposes the full directory tiles instead.
      await openMobileNav();
      const directoryDiagnostic = await page.evaluate(() => {
        const nav = document.getElementById('primary-nav');
        const directory = nav?.querySelector('.nav-directory');
        const results = directory?.querySelector('.nav-directory-results');
        const links = [...(results?.querySelectorAll('.nav-directory-link') || [])];
        const target = links.find((node) => new URL(node.href).pathname === '/biografia/');
        return {
          navClass: nav?.className,
          navDisplay: nav ? getComputedStyle(nav).display : null,
          navVisibility: nav ? getComputedStyle(nav).visibility : null,
          navAriaHidden: nav?.getAttribute('aria-hidden'),
          directoryDisplay: directory ? getComputedStyle(directory).display : null,
          resultsDisplay: results ? getComputedStyle(results).display : null,
          linkCount: links.length,
          biographyFound: Boolean(target),
          biographyDisplay: target ? getComputedStyle(target).display : null,
          biographyVisibility: target ? getComputedStyle(target).visibility : null,
          biographyRect: target ? (() => { const r = target.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; })() : null,
          groups: [...(results?.querySelectorAll('.nav-directory-group') || [])].map((group) => ({
            name: group.dataset.group,
            count: group.querySelectorAll('.nav-directory-link').length
          }))
        };
      });
      console.log('Mobile directory diagnostic:', JSON.stringify(directoryDiagnostic));
      await page.screenshot({ path: `${output}/${engineName}-mobile-directory-open.png` });
      const biographyEntry = page.locator('.site-header .primary-nav .nav-directory-link[href$="/biografia/"]');
      const projectsEntry = page.locator('.site-header .primary-nav .nav-directory-link[href$="/proyectos/"]');
      assert.equal(await biographyEntry.count(), 1, 'mobile directory must contain the full biography page');
      assert.equal(await projectsEntry.count(), 1, 'mobile directory must contain the full project register');
      assert.equal(new URL(await biographyEntry.getAttribute('href')).pathname, '/biografia/');
      assert.equal(new URL(await projectsEntry.getAttribute('href')).pathname, '/proyectos/');
      await page.locator('#menu').click();
      await closeMobileNav();
    } else {
      await bioNav.click();
      await page.waitForFunction(() =>
        document.querySelector('.site-header .primary-nav a[href="#biografia"]')?.getAttribute('aria-current') === 'location'
      );
      assert.equal((await page.locator('#biografia h2').textContent())?.trim(), 'Biografía', 'biography section must be reachable from the homepage navigation');

      await projectsNav.click();
      await page.waitForFunction(() =>
        document.querySelector('.site-header .primary-nav a[href="#projects"]')?.getAttribute('aria-current') === 'location'
      );
    }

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
    assert.equal(await page.locator('.feed-entry').count(), 2, 'publications page must show the two Atom entries');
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
    // Capture the static reduced-motion opening immediately; the 1200ms
    // presentation is deliberately long enough to be perceived, but finite.
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.locator('#cinematic-intro').waitFor({ state: 'visible', timeout: 1000 });
    await page.screenshot({ path: `${output}/${engineName}-mobile-reduced-motion.png` });
    await page.locator('#site-shell').waitFor({ state: 'visible', timeout: 3500 });
    await page.waitForFunction(() => document.getElementById('cinematic-intro')?.hidden === true, null, { timeout: 1500 });
    assert.equal(await page.locator('#cinematic-intro').evaluate((node) => node.hidden), true, 'reduced-motion intro must finish without hiding the page');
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
  if (failures.length) throw new Error(failures.join('\n'));
  console.log('Portfolio browser smoke: PASS');
  console.log('WebKit + Chromium: intro, mid-sequence, home, mobile menu, tag filter, search, replay/skip and reduced-motion.');
  console.log('Screenshots saved to artifacts/portfolio-preview/');
} finally {
  await new Promise((resolveClose) => server.close(resolveClose));
  await fsp.rm(tlsDir, { recursive: true, force: true });
}
