(() => {
  'use strict';
  const doc = document;
  const intro = doc.querySelector('#cinematic-intro');
  if (!intro) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const skip = doc.querySelector('#skip-intro');
  const fill = doc.querySelector('#intro-progress');
  const label = doc.querySelector('#intro-status');
  const value = doc.querySelector('#intro-value');
  let seen = false;
  try { seen = sessionStorage.getItem('xlfr4n-cinematic-intro-v1') === 'seen'; } catch { }
  const finish = () => {
    if (intro.dataset.finished === 'true') return;
    intro.dataset.finished = 'true';
    try { sessionStorage.setItem('xlfr4n-cinematic-intro-v1', 'seen'); } catch { }
    intro.classList.add('is-leaving');
    window.setTimeout(() => { intro.hidden = true; intro.remove(); }, 800);
  };
  if (seen || reduce) {
    intro.remove();
  } else {
    intro.hidden = false;
    let skipped = false;
    const setProgress = (amount, message) => {
      const percent = Math.max(0, Math.min(100, Math.round(amount)));
      if (fill) fill.style.width = percent + '%';
      if (value) value.textContent = percent + '%';
      if (label) label.textContent = message;
    };
    skip?.addEventListener('click', () => { skipped = true; finish(); }, { once: true });
    setProgress(12, 'Preparando interfaz');
    const images = [...doc.images].map((image) => {
      if (image.decode) return image.decode().catch(() => undefined);
      if (image.complete) return Promise.resolve();
      return new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
      });
    });
    const fonts = doc.fonts && doc.fonts.ready ? doc.fonts.ready.catch(() => undefined) : Promise.resolve();
    const page = doc.readyState === 'complete' ? Promise.resolve() : new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));
    Promise.all([fonts, ...images]).then(() => {
      if (skipped) return;
      setProgress(82, 'Recursos locales preparados');
      return page;
    }).then(() => {
      if (skipped) return;
      setProgress(100, 'Listo');
      return new Promise((resolve) => window.setTimeout(resolve, 450));
    }).then(() => { if (!skipped) finish(); }).catch(() => {
      setProgress(100, 'Listo');
      window.setTimeout(finish, 450);
    });
  }
  const hero = doc.querySelector('.cinema-hero');
  if (hero && !reduce && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let frame = 0;
    hero.addEventListener('pointermove', (event) => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
        const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
        hero.style.setProperty('--scene-x', (x * -7).toFixed(2) + 'px');
        hero.style.setProperty('--scene-y', (y * -5).toFixed(2) + 'px');
        frame = 0;
      });
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      hero.style.setProperty('--scene-x', '0px');
      hero.style.setProperty('--scene-y', '0px');
    }, { passive: true });
  }
})();