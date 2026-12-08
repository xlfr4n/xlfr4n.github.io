import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(path, 'utf8');
const home = read('index.html');
const css = read('assets/css/home-cinema.css');
const boot = read('assets/cinema-boot.js');
const controller = read('assets/cinema.js');

assert.ok(home.includes('Portfolio xLFr4n'), 'portfolio name must remain simple');
assert.ok(home.includes('id="cinematic-intro"') && home.includes('role="dialog"') && home.includes('aria-modal="true"'), 'cinematic intro must be a modal layer');
assert.ok(!/id="cinematic-intro"[^>]*hidden/.test(home), 'intro must not start hidden after the boot class is applied');
assert.ok(home.includes('id="skip-intro"') && home.includes('id="intro-progress"') && home.includes('role="progressbar"'), 'intro must expose skip and accessible loading progress');
assert.ok(home.includes('id="site-shell"') && home.includes('id="contenido"'), 'main shell and content landmark must exist');
assert.ok(home.includes('assets/cinema-boot.js') && home.includes('assets/cinema.js') && home.includes('assets/css/home-cinema.css'), 'home must load the boot script, controller and home stylesheet');
assert.ok(home.indexOf('assets/cinema-boot.js') < home.indexOf('assets/css/home-cinema.css'), 'boot script must run before styles to avoid an initial content flash');
assert.ok(home.includes('id="project-grid"') && home.includes('class="project-card home-project-card'), 'project grid must retain hooks used by the shared filtering logic');
assert.ok(home.includes('id="project-search"') && home.includes('id="project-count"') && home.includes('id="empty-projects"'), 'project search, count and empty state must remain');
assert.ok(home.includes('data-filter="security"') && home.includes('data-filter="systems"') && home.includes('data-filter="engineering"'), 'project category filters must remain');
assert.ok(home.includes('https://profile.hackthebox.com/profile/01a0a640-d278-7014-8810-1c5c3f860d44'), 'structured profile link must remain');
assert.ok(home.includes('application/ld+json') && home.includes('ProfilePage'), 'profile structured data must remain');
assert.ok(!/class="lvl">\s*24\s*</.test(home) && !/Apprentice/i.test(home), 'unverified HTB level and rank must not be published');
assert.ok(!home.includes('fonts.googleapis.com'), 'home must not add an external font dependency');

for (const token of ['.cinema-pending .cinematic-intro', '.cinematic-intro.is-leaving', '.intro-orbit', '.intro-progress-fill', '.cinema-hero', '.home-project-grid', '@media(max-width:760px)', 'prefers-reduced-motion']) {
  assert.ok(css.includes(token), 'home stylesheet missing ' + token);
}
for (const token of ['sessionStorage', 'prefers-reduced-motion', 'cinema-pending', 'setTimeout']) {
  assert.ok(boot.includes(token), 'boot script missing ' + token);
}
for (const token of ['image.decode', 'document.fonts', 'window.addEventListener', 'requestAnimationFrame', 'aria-valuenow', 'shell.inert', "event.key === 'Escape'", "event.key === 'Tab'"]) {
  assert.ok(controller.includes(token), 'cinematic controller missing ' + token);
}
assert.ok(!controller.includes('eval(') && !controller.includes('new Function('), 'cinematic controller must not execute dynamic code');

console.log('Home cinema static checks: PASS');
console.log('Validated first-paint gate, cinematic intro, real resource progress, keyboard access, reduced motion and project filtering hooks.');
