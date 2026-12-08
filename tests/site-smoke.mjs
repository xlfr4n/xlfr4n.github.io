import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(path, 'utf8');
const readJson = (path) => JSON.parse(read(path));

const home = read('index.html');
const siteCss = read('assets/css/site.css');
const siteInit = read('assets/js/init.js');
const siteJs = read('assets/js/site.js');
const secondaryCss = read('assets/xlfr4n.css');
const secondaryJs = read('assets/xlfr4n.js');
const terminal = read('terminal/index.html');
const terminalJs = read('terminal/terminal.js');
const projectsPage = read('proyectos/index.html');
const evidencePage = read('evidencia/index.html');
const timelinePage = read('timeline/index.html');
const writeupsPage = read('writeups/index.html');
const article = read('writeups/osint-provenance/index.html');
const reportTemplate = read('writeups/template/index.html');
const statusPage = read('status/index.html');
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

assert.equal((home.match(/<section\b/g) || []).length, 5, 'home must contain five primary sections');
for (const id of ['top', 'about', 'projects', 'research', 'contact']) {
  assert.ok(home.includes('id="' + id + '"'), 'home page must include #' + id);
}
for (const token of [
  'id="main"', 'id="nav"', 'id="menu"', 'id="open-settings"', 'id="settings"',
  'id="reset"', 'id="bildu"', 'data-logo', 'data-reveal',
  'href="./assets/css/site.css"', 'src="./assets/js/init.js"',
  'src="./assets/js/site.js"', 'https://xlfr4n.github.io/'
]) {
  assert.ok(home.includes(token), 'home page missing ' + token);
}
assert.ok(home.includes('application/ld+json') && home.includes('ProfilePage'),
  'home must expose ProfilePage structured data');
assert.ok(home.includes('profile.hackthebox.com/profile/01a0a640-d278-7014-8810-1c5c3f860d44'),
  'home must link the supplied public HTB profile');
assert.ok(!/class="lvl">\s*24\s*</.test(home) && !/Apprentice/i.test(home),
  'home must not publish unverified HTB level or rank');
assert.ok(home.includes('<aside id="bildu"') && home.includes('id="bildu" role="dialog"'),
  'Bildu8 must remain a hidden easter egg rather than a visible homepage section');

for (const token of ['.bar', '.hero', '.cards', '.progress']) {
  assert.ok(siteCss.includes(token), 'active homepage stylesheet missing ' + token);
}
for (const token of ['xlfr4n-settings', 'showModal', 'IntersectionObserver', 'aria-expanded',
  'bildu8', '.cards .card', '.hero-bolt']) {
  assert.ok(siteJs.includes(token), 'active homepage script missing ' + token);
}
assert.ok(siteInit.length > 0, 'homepage initialization script must not be empty');
assert.ok(!home.includes('fonts.googleapis.com') &&
  !siteCss.includes('fonts.googleapis.com') &&
  !secondaryCss.includes('fonts.googleapis.com'),
  'site must not load Google Fonts');
assert.ok(secondaryJs.includes('IntersectionObserver'),
  'secondary pages must retain their shared interaction script');

assert.ok(projectsPage.includes('xLFr4n-OSINT') &&
  projectsPage.includes('REPO PRIVADO') &&
  projectsPage.includes('FMCP Labs'),
  'project register must keep principal projects and visibility labels');
assert.ok(projectsPage.includes('id="github-public-load"') &&
  githubSync.includes('api.github.com/users/xlfr4n/repos'),
  'public GitHub lookup must remain opt-in');
assert.ok(evidencePage.includes('id="stack-burp"') &&
  evidencePage.includes('id="stack-nmap"') &&
  evidencePage.includes('id="stack-wireshark"') &&
  evidencePage.includes('id="stack-python"'),
  'evidence register must retain the stack evidence anchors');
assert.ok(timelinePage.includes('timeline-item') && timeline.length > 0,
  'timeline route and structured data must exist');

assert.ok(writeupsPage.includes('NOTE_001') &&
  writeupsPage.includes('application/atom+xml') &&
  writeupsPage.includes('../feed.xml') &&
  writeupsPage.includes('./template/'),
  'writeups index must expose its published note, Atom feed and report template');
assert.ok(article.includes('provenance.source_url') &&
  article.includes('observed_at') &&
  article.includes('No es automáticamente'),
  'OSINT note must document provenance and the evidence/interpretation boundary');
assert.ok(reportTemplate.includes('Scope') &&
  reportTemplate.includes('Evidencia saneada') &&
  reportTemplate.includes('Limitaciones') &&
  reportTemplate.includes('Mitigación'),
  'professional report template must cover scope, evidence, limitations and remediation');

assert.ok(terminalJs.includes("loadJson('../data/projects.json')") &&
  terminalJs.includes("loadJson('../data/evidence.json')") &&
  terminalJs.includes("loadJson('../data/timeline.json')"),
  'terminal must consume the shared project, evidence and timeline data');
assert.ok(terminalJs.includes("const commands={") &&
  terminalJs.includes("bildu8:['") &&
  terminalJs.includes("writeups:['") &&
  terminal.includes('id="cmd"') &&
  terminal.includes('id="termform"') &&
  !/\\beval\\s*\\(/.test(terminalJs) &&
  !/new Function\\s*\\(/.test(terminalJs),
  'terminal must expose fixed in-page commands without arbitrary code execution');

assert.ok(statusPage.includes('../proyectos/') && statusPage.includes('noindex'),
  'legacy project route must redirect to /proyectos/');
assert.ok(play.includes('rel="canonical"') &&
  play.includes('href="../proyectos/"') &&
  !play.includes('href="../status/"'),
  'MICRODOOM must keep its canonical URL and direct project-register link');
assert.ok(errorPage.includes('<base href="/">'),
  '404 must resolve assets from the user-site root');

assert.ok(Array.isArray(projects) && projects.some((item) => item.name === 'xLFr4n-OSINT'),
  'project register must contain xLFr4n-OSINT');
assert.ok(projects.some((item) => item.name === 'Kali BSPWM' && item.status === 'private'),
  'private Kali repository must remain marked private');
assert.ok(Array.isArray(evidence) && evidence.length > 0,
  'evidence register must contain structured entries');
assert.ok(Array.isArray(platforms.hackerone) || Object.hasOwn(platforms, 'hackerone'),
  'HackerOne profile state must be represented in structured data');
assert.ok(Object.hasOwn(platforms, 'bugcrowd'),
  'Bugcrowd profile state must be represented in structured data');
assert.ok(htb.profile_url.includes('profile.hackthebox.com') &&
  htb.level === null && htb.rank === null && htb.verified_at === null,
  'HTB level and rank must stay hidden until evidence is verified');
assert.ok(Array.isArray(writeups) && writeups.some((item) =>
  item.slug === 'osint-provenance' &&
  item.url === '/writeups/osint-provenance/'),
  'writeup data must use the GitHub Pages root path');
assert.ok(writeups.every((item) => !String(item.url || '').startsWith('/xLFr4n/')),
  'legacy project-site paths must not remain in writeup data');
assert.ok(contact.email && contact.github,
  'public contact data must remain available');

assert.ok(read('feed.xml').includes('<feed') &&
  read('feed.xml').includes('https://xlfr4n.github.io/writeups/'),
  'Atom feed must use the root-domain writeups URL');
assert.ok(read('robots.txt').includes('Sitemap: https://xlfr4n.github.io/sitemap.xml'),
  'robots.txt must advertise the root sitemap');
assert.ok(read('sitemap.xml').includes('<loc>https://xlfr4n.github.io/</loc>'),
  'sitemap must include the root homepage');
assert.ok(read('.well-known/security.txt').includes(
  'Canonical: https://xlfr4n.github.io/.well-known/security.txt'),
  'security.txt canonical must use the root domain');

const legacyRoot = 'https://xlfr4n.github.io/xLFr4n/';
const htmlPages = [
  ['index.html', home],
  ['proyectos/index.html', projectsPage],
  ['evidencia/index.html', evidencePage],
  ['timeline/index.html', timelinePage],
  ['writeups/index.html', writeupsPage],
  ['writeups/osint-provenance/index.html', article],
  ['writeups/template/index.html', reportTemplate],
  ['terminal/index.html', terminal],
  ['play/index.html', play],
  ['404.html', errorPage]
];
for (const [path, html] of htmlPages) {
  assert.ok(html.includes('Content-Security-Policy'), 'CSP must exist on ' + path);
  assert.ok(!html.includes(legacyRoot), 'legacy project-site URL must not remain in ' + path);
}

console.log('xLFr4n root-site smoke: PASS');
console.log('Validated home, navigation, settings, project/evidence data, writeups, terminal, MICRODOOM links, HTB disclosure and root-domain metadata.');
