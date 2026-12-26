/* xLFr4n · controlador único de la identidad 3D.
   - Un solo GLB, un solo contexto WebGL, un solo bucle requestAnimationFrame y un solo reloj (performance.now).
   - Tres modos sobre el mismo modelo: intro (robot + letras, una vez), header (robot + letras, bucle) y
     wordmark (solo letras, robot oculto).
   - Fallback: si algo falla se retiran los canvas y siguen visibles los SVG originales (nunca se tocan en el DOM).
   - El pie de página no se toca: ningún selector lo alcanza. */
(() => {
  'use strict';
  const root = document.documentElement;
  const SRC = document.currentScript && document.currentScript.src;
  const MODEL = new URL('xlfr4n-identity.glb.gz', SRC || location.href).href;
  let reduced = false; try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }
  const DEFS = [
    { mode: 'intro', host: '.intro-brand-lockup', imgs: '.identity-anchor--full', aspect: 3.3 },
    { mode: 'header', host: '.site-header .brand', imgs: '.identity-anchor--full', aspect: 3.3 },
    { mode: 'footer', host: '.home-footer .footer-brand', imgs: '.identity-anchor--full', aspect: 3.3 },
    { mode: 'error', host: '.error-identity', imgs: '.identity-anchor--full', aspect: 3.3 },
    { mode: 'hero', host: '.profile-hero--identity .hero-wordmark', imgs: '.identity-anchor--letters', aspect: 3.05 },
    { mode: 'notice', host: '.intro-lang-logo', imgs: '.identity-anchor--full', aspect: 3.3 },
  ];
  const FRAME = {
    full: { cx: 4.6, cy: .15, halfW: 6.7, halfH: 2.05, fov: .38 },
    letters: { cx: 6.85, cy: .18, halfW: 4.85, halfH: 1.72, fov: .46 }
  };
  const inst = [], api = window.XLFR4N_IDENTITY = { version: '1.1.0', state: 'loading', frames: 0, error: null, instances: inst };
  const targets = DEFS.map(d => { const host = document.querySelector(d.host); if (!host) return null; const imgs = [...host.querySelectorAll(d.imgs)]; return imgs.length ? Object.assign({ hostEl: host, imgEls: imgs }, d) : null; }).filter(Boolean);
  if (!targets.length) return;
  const hasIntro = targets.some(t => t.mode === 'intro');
  if (hasIntro) root.dataset.identityIntro = reduced ? 'off' : 'loading';
  let model, rend, raf = 0, io = null, quality = 1;
  const FORCE = /[?&]xlf3d=force\b/.test(location.search), perf = { ema: 0, n: 0 }; // ?xlf3d=force desactiva la guarda de rendimiento (pruebas)

  const fail = (err) => {
    if (api.state === 'off') return; api.state = 'off'; api.error = String(err && err.message || err);
    cancelAnimationFrame(raf); inst.forEach(i => { i.canvas.remove(); i.host.classList.remove('xlf3d-on', 'xlf3d-host'); }); inst.length = 0;
    if (hasIntro) root.dataset.identityIntro = 'off';
    window.dispatchEvent(new CustomEvent('xlfr4n:identity-off', { detail: api.error }));
  };
  const supported = () => {
    try {
      if (!(window.XLFGLB && window.WebGL2RenderingContext)) return false;
      // El lienzo de prueba hay que soltarlo: en iOS cada contexto cuenta y no se libera solo.
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      const ok = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return ok;
    } catch (e) { return false; }
  };
  const off = /[?&]xlf3d=off\b/.test(location.search) || window.XLFR4N_IDENTITY_OFF === true || !!(navigator.connection && navigator.connection.saveData); // interruptor manual y modo ahorro de datos
  if (off || !supported()) { api.state = 'off'; api.error = off ? 'desactivado (xlf3d=off, ahorro de datos o interruptor)' : 'WebGL2 no disponible'; if (hasIntro) root.dataset.identityIntro = 'off'; window.dispatchEvent(new CustomEvent('xlfr4n:identity-off', { detail: api.error })); return; }

  const layout = (i) => {
    const hr = i.host.getBoundingClientRect(); let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    i.imgs.forEach(m => { const q = m.getBoundingClientRect(); if (q.width) { l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); } });
    if (r < l) return false; let w = r - l, h = b - t; if (i.aspect) { const nh = w / i.aspect; if (nh > h) { t -= (nh - h) / 2; h = nh; } } // la intro crece en altura para dar más presencia
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2) * quality, pw = Math.max(2, Math.round(w * dpr)), ph = Math.max(2, Math.round(h * dpr)), c = i.canvas;
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; i.dirty = true; }
    const s = c.style; s.left = (l - hr.left - (parseFloat(getComputedStyle(i.host).borderLeftWidth) || 0)) + 'px'; s.top = (t - hr.top - (parseFloat(getComputedStyle(i.host).borderTopWidth) || 0)) + 'px'; s.width = w + 'px'; s.height = h + 'px'; return true;
  };
  const isActive = (i) => {
    if (i.mode === 'intro') { const el = document.getElementById('cinematic-intro'); return !!el && !el.hidden && el.classList.contains('is-running'); }
    if (i.mode === 'notice') { const el = document.getElementById('intro-lang-notice'); return !!el && !el.hidden && !root.classList.contains('cinema-running'); }
    return !root.classList.contains('cinema-running');
  };
  const pose = (i, now) => {
    const C = model.clips; let clip = null, t = 0;
    if (!reduced) {
      const el = (now - i.t0) / 1000;
      if (i.mode === 'intro') { clip = C.intro; t = el; if (el >= clip.duration) { t = clip.duration; if (!i.done) { i.done = true; root.dataset.identityIntro = 'done'; window.dispatchEvent(new CustomEvent('xlfr4n:intro-complete')); } } }
      else if (i.mode === 'header' || i.mode === 'footer' || i.mode === 'error' || i.mode === 'notice') { clip = C.cycle; t = el % clip.duration; }
      else if (el < C.letters_in.duration) { clip = C.letters_in; t = el; } else { clip = C.letters; t = (el - C.letters_in.duration) % clip.duration; }
    }
    model.pose(clip, t);
    // The full brand lockup stays vertically fixed. Keep the robot's gestures,
    // eyes and lights, but remove the small linear bob that made the whole mark
    // feel as if it were jumping between positions in the navigation bar.
    if (i.mode === 'header' || i.mode === 'footer' || i.mode === 'error') model.byName.robot.t[1] = 0;
    if (i.mode === 'hero') {
      const robot = model.byName.robot;
      if (robot) robot.s = [0.001, 0.001, 0.001];
      const elapsed = reduced ? 99 : (now - i.t0) / 1000;
      if (!reduced && elapsed < model.clips.letters_in.duration) {
        ['letter_x', 'letter_L', 'letter_F', 'letter_r', 'letter_4', 'letter_n'].forEach((name) => {
          const node = model.byName[name];
          if (!node) return;
          const progress = Math.max(0, Math.min(1, (node.s[0] - 0.001) / 0.999));
          if (progress < 0.02) return;
          node.t[1] += Math.sin(progress * Math.PI) * 0.36;
          const punch = 1 + Math.sin(progress * Math.PI) * 0.2;
          node.s = [node.s[0] * punch, node.s[1] * punch, node.s[2] * punch];
        });
      }
    }
  };
  const frame = (now) => {
    raf = requestAnimationFrame(frame); if (document.hidden || rend.lost) return;
    try { tick(now); } catch (e) { fail(e); }
  };
  const tick = (now) => {
    for (const i of inst) {
      const a = isActive(i);
      if (a && !i.was) { i.t0 = now; i.done = false; i.layoutAt = 0; if (i.mode === 'intro') { root.dataset.identityIntro = reduced ? 'off' : 'playing'; if (!reduced) window.dispatchEvent(new CustomEvent('xlfr4n:identity-playing', { detail: { duration: model.clips.intro.duration } })); } }
      if (!a && i.was && i.mode === 'intro' && root.dataset.identityIntro === 'playing') root.dataset.identityIntro = 'idle';
      i.was = a; if (!a || !i.vis) continue;
      if (now - i.layoutAt > 800) { i.layoutAt = now; layout(i); }
      const w = i.canvas.width, h = i.canvas.height; if (w < 2 || h < 2) continue; if (reduced && !i.dirty) continue;
      if (!reduced && now - i.last < (i.mode === 'intro' ? 15 : 33)) continue; i.last = now; // intro a pleno ritmo; cabecera y wordmark a ~30 fps para ahorrar GPU
      pose(i, now);
      const s = reduced ? 0 : now / 1000;
      const stableBrand = i.mode === 'header' || i.mode === 'footer' || i.mode === 'error' || i.mode === 'notice';
      const lettersOnly = i.mode === 'hero';
      const cam = Object.assign({
        swayX: stableBrand || reduced ? 0 : Math.sin(s * (lettersOnly ? .28 : .45)) * (lettersOnly ? .012 : .035),
        swayY: stableBrand || reduced ? 0 : Math.sin(s * .31) * (lettersOnly ? .006 : .012)
      }, lettersOnly ? FRAME.letters : FRAME.full);
      const c0 = performance.now(); rend.draw(w, h, cam); const x = i.ctx; x.clearRect(0, 0, w, h); x.drawImage(rend.canvas, 0, rend.canvas.height - h, w, h, 0, 0, w, h);
      if (!FORCE && !reduced) { // guarda de rendimiento: en equipos sin aceleración se reduce la resolución y, si no basta, se vuelve a los SVG
        const d = performance.now() - c0; perf.ema = perf.n ? perf.ema * .85 + d * .15 : d; perf.n++;
        if (perf.n >= 12) { if (perf.ema > 70 || (quality < 1 && perf.ema > 45)) { fail('rendimiento insuficiente (' + Math.round(perf.ema) + ' ms/fotograma)'); return; }
          if (perf.ema > 45) { quality = .6; perf.n = 0; inst.forEach(k => { k.layoutAt = 0; }); } }
      }
      if (!i.shown) { i.shown = true; i.host.classList.add('xlf3d-on'); } api.frames++; i.frames++;
      i.dirty = false; // con movimiento reducido solo se redibuja si cambia el tamaño o la visibilidad
    }
  };
  const start = () => {
    try {
      rend = new XLFGLB.Renderer(model); rend.onlost = () => fail('contexto WebGL perdido');
      io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { const i = inst.find(k => k.host === e.target); if (i) { i.vis = e.isIntersecting; if (e.isIntersecting) { i.layoutAt = 0; i.dirty = true; } } }), { rootMargin: '60px' }) : null;
      targets.forEach(d => {
        const canvas = document.createElement('canvas'); canvas.className = 'xlf3d-canvas'; canvas.setAttribute('aria-hidden', 'true'); d.hostEl.classList.add('xlf3d-host'); d.hostEl.appendChild(canvas);
        const i = { mode: d.mode, host: d.hostEl, imgs: d.imgEls, aspect: d.aspect, canvas, ctx: canvas.getContext('2d'), vis: !io, was: false, shown: false, t0: 0, layoutAt: 0, frames: 0, done: false, dirty: true, last: 0 }; inst.push(i); if (io) io.observe(d.hostEl);
      });
      const ro = 'ResizeObserver' in window ? new ResizeObserver(() => inst.forEach(i => { i.layoutAt = 0; i.dirty = true; })) : null; if (ro) inst.forEach(i => ro.observe(i.host));
      addEventListener('resize', () => inst.forEach(i => { i.layoutAt = 0; i.dirty = true; }), { passive: true });
      api.state = 'ready'; api.model = model; if (hasIntro && root.dataset.identityIntro === 'loading') root.dataset.identityIntro = 'idle'; window.dispatchEvent(new CustomEvent('xlfr4n:identity-ready'));
            raf = requestAnimationFrame(frame);
    } catch (e) { fail(e); }
  };
  const bootIdentity = () => {
    const timeout = setTimeout(() => { if (api.state === 'loading') fail('tiempo de carga agotado'); }, hasIntro ? 7000 : 12000);
    XLFGLB.load(MODEL).then(m => { clearTimeout(timeout); if (api.state === 'off') return; model = m; start(); }).catch(e => { clearTimeout(timeout); fail(e); });
  };
  // La portada lo necesita ya para la cinemática. El resto espera al hueco del navegador y pinta antes el HTML.
  if (hasIntro) bootIdentity();
  else if ('requestIdleCallback' in window) requestIdleCallback(bootIdentity, { timeout: 900 });
  else setTimeout(bootIdentity, 160);
})();
