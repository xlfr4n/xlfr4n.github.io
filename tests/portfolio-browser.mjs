import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { chromium, webkit } from 'playwright';

const port = 4173;
const qaIndex = '__portfolio-qa.html';
const baseUrl = `http://127.0.0.1:${port}/${qaIndex}`;
const output = 'artifacts/portfolio-preview';
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { stdio: 'ignore' });
const failures = [];

await fs.mkdir(output, { recursive: true });
const productionIndex = await fs.readFile('index.html', 'utf8');
const qaIndexContent = productionIndex.replace(
  /(<meta\\s+http-equiv="Content-Security-Policy"\\s+content=")([^"]+)(")/i,
  (_match, prefix, policy, suffix) => {
    const localPolicy = policy.split(';').map((rule) => rule.trim())
      .filter((rule) => rule && rule.toLowerCase() !== 'upgrade-insecure-requests')
      .join('; ');
    return prefix + localPolicy + suffix;
  }
);
if (qaIndexContent === productionIndex) throw new Error('Could not prepare local-only CSP for browser test');
await fs.writeFile(qaIndex, qaIndexContent, 'utf8');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runExperience(engineName, engine, viewport, isMobile = false) {
  const browser = await engine.launch({ headless: true });
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: isMobile ? 2 : 1,
    isMobile,
    hasTouch: isMobile,
    serviceWorkers: 'block',
    reducedMotion: 'no-preference'
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('#cinematic-intro').waitFor({ state: 'visible', timeout: 5000 });
    await wait(250);
    await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-intro.png` });
    await page.waitForFunction(() => document.documentElement.classList.contains('cinema-running'), null, { timeout: 3000 });
    assert.equal(await page.locator('html').evaluate((node) => node.classList.contains('cinema-running')), true, 'intro must start automatically');
    assert.equal(await page.locator('#skip-intro').isVisible(), true, 'skip control must be visible');

    await wait(1850);
    const stage = await page.locator('#intro-stage-count').textContent();
    assert.equal(stage?.trim(), '02 / 03', 'sequence must reach the camera traversal stage');
    await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-traversal.png` });

    await page.locator('#site-shell').waitFor({ state: 'visible', timeout: 9000 });
    await page.waitForFunction(() => document.getElementById('cinematic-intro')?.hidden === true, null, { timeout: 3000 });
    await wait(250);
    assert.equal(await page.locator('html').evaluate((node) => node.classList.contains('cinema-entered')), true, 'main page must be revealed after the sequence');
    const canvasState = await page.locator('#hero-atmosphere').evaluate((canvas) => ({
      width: canvas.width,
      height: canvas.height,
      context: Boolean(canvas.getContext('2d'))
    }));
    assert.ok(canvasState.width > 0 && canvasState.height > 0 && canvasState.context, 'hero atmosphere canvas must be initialised');
    await page.screenshot({ path: `${output}/${engineName}-${isMobile ? 'mobile' : 'desktop'}-home.png` });

    if (isMobile) {
      const menu = page.locator('#menu');
      await menu.click();
      assert.equal(await menu.getAttribute('aria-expanded'), 'true', 'mobile menu must open');
      assert.equal(await page.locator('#primary-nav').evaluate((node) => node.classList.contains('is-open')), true, 'mobile navigation panel must open');
      await menu.click();
      const themeButton = page.locator('.theme-toggle');
      assert.equal(await themeButton.isVisible(), true, 'theme switch must remain accessible on small mobile screens');
      const themeBefore = await page.locator('html').getAttribute('data-theme');
      await themeButton.click();
      const themeAfter = await page.locator('html').getAttribute('data-theme');
      assert.notEqual(themeAfter, themeBefore, 'theme switch must change the active theme');
      await themeButton.click();
    }

    await page.locator('[data-tag="python"]').click();
    const filteredCount = await page.locator('#project-grid .project-card:not([hidden])').count();
    assert.equal(filteredCount, 2, 'technology filter must show both Python projects');
    await page.locator('[data-filter="all"]').click();
    await page.locator('#project-search').fill('MICRODOOM');
    assert.equal(await page.locator('#project-grid .project-card:not([hidden])').count(), 1, 'project search must still work');
    await page.locator('#project-search').fill('');

    await page.locator('[data-replay-intro]').click();
    await page.locator('#cinematic-intro').waitFor({ state: 'visible', timeout: 2000 });
    await page.locator('#skip-intro').click();
    await page.waitForFunction(() => document.getElementById('cinematic-intro')?.hidden === true, null, { timeout: 2500 });
    assert.equal(await page.locator('#site-shell').evaluate((node) => node.inert), false, 'skip/replay must restore interaction');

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
    serviceWorkers: 'block'
  });
  const page = await context.newPage();
  try {
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.locator('#cinematic-intro').waitFor({ state: 'visible', timeout: 5000 });
    await page.screenshot({ path: `${output}/${engineName}-mobile-reduced-motion.png` });
    await page.locator('#site-shell').waitFor({ state: 'visible', timeout: 3500 });
    assert.equal(await page.locator('#cinematic-intro').evaluate((node) => node.hidden), true, 'reduced-motion intro must finish without hiding the page');
  } finally {
    await context.close();
    await browser.close();
  }
}

try {
  await wait(700);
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
  server.kill('SIGTERM');
  await fs.rm(qaIndex, { force: true });
}
