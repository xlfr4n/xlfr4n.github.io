(() => {
  'use strict';

  const root = document.documentElement;
  const intro = document.querySelector('#cinematic-intro');
  const shell = document.querySelector('#site-shell');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const revealWithoutIntro = () => {
    intro?.remove();
    if (shell) shell.inert = false;
    root.classList.remove('cinema-pending', 'cinema-running');
    root.classList.add('cinema-entered');
  };

  if (!intro || !root.classList.contains('cinema-pending') || reduce) {
    revealWithoutIntro();
    return;
  }

  if (shell) shell.inert = true;
  root.classList.add('cinema-running');

  const skip = document.querySelector('#skip-intro');
  const progress = document.querySelector('#intro-progress');
  const progressValue = document.querySelector('#intro-value');
  const status = document.querySelector('#intro-status');
  const startedAt = performance.now();
  const minimumDuration = 1900;
  let completed = 0;
  let finished = false;
  let skipped = false;

  const tasks = [
    {
      name: 'Estructura preparada',
      promise: Promise.resolve()
    },
    {
      name: 'Escena visual preparada',
      promise: Promise.all([...new Set([...document.images].map((image) => image.currentSrc || image.src))]
        .map((source) => {
          const image = [...document.images].find((item) => (item.currentSrc || item.src) === source);
          return image?.decode ? image.decode().catch(() => false) : Promise.resolve(true);
        }))
    },
    {
      name: 'Estilos y scripts preparados',
      promise: Promise.resolve()
    },
    {
      name: 'Tipografía disponible',
      promise: document.fonts?.ready ? document.fonts.ready.catch(() => false) : Promise.resolve(true)
    },
    {
      name: 'Recursos cargados',
      promise: document.readyState === 'complete'
        ? Promise.resolve()
        : new Promise((resolve) => window.addEventListener('load', resolve, { once: true }))
    },
    {
      name: 'Interfaz dibujada',
      promise: new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }
  ];

  const setProgress = (amount, message) => {
    const value = Math.max(0, Math.min(100, Math.round(amount)));
    if (progress) progress.style.width = value + '%';
    if (progressValue) progressValue.textContent = value + '%';
    if (progress) progress.setAttribute('aria-valuenow', String(value));
    if (status) status.textContent = message;
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(watchdog);
    try { sessionStorage.setItem('xlfr4n-cinematic-intro-v2', 'seen'); } catch { }
    root.classList.add('cinema-entered');
    root.classList.remove('cinema-pending');
    intro.classList.add('is-leaving');

    window.setTimeout(() => {
      intro.remove();
      if (shell) shell.inert = false;
      root.classList.remove('cinema-running');
      document.querySelector('#contenido')?.focus({ preventScroll: true });
    }, 850);
  };

  const watchdog = window.setTimeout(() => {
    skipped = true;
    setProgress(100, 'Abriendo portfolio');
    finish();
  }, 10500);

  skip?.addEventListener('click', () => {
    skipped = true;
    setProgress(100, 'Abriendo portfolio');
    finish();
  }, { once: true });

  if (skip) skip.focus({ preventScroll: true });
  intro.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      skip?.click();
      return;
    }
    if (event.key === 'Tab') {
      const focusable = [...intro.querySelectorAll('button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')];
      if (focusable.length === 1) {
        event.preventDefault();
        focusable[0].focus();
      }
    }
  });
  setProgress(0, 'Preparando portfolio');

  const completeTask = (task) => Promise.resolve(task.promise)
    .catch(() => false)
    .then(() => {
      if (skipped || finished) return;
      completed += 1;
      setProgress((completed / tasks.length) * 100, task.name);
    });

  Promise.all(tasks.map(completeTask)).then(() => {
    if (skipped || finished) return;
    const remaining = Math.max(0, minimumDuration - (performance.now() - startedAt));
    window.setTimeout(() => {
      if (skipped || finished) return;
      setProgress(100, 'Portfolio preparado');
      window.setTimeout(finish, 260);
    }, remaining);
  });

  const hero = document.querySelector('.cinema-hero');
  if (hero && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let frame = 0;
    hero.addEventListener('pointermove', (event) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        const bounds = hero.getBoundingClientRect();
        const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
        const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
        hero.style.setProperty('--scene-x', (x * -6).toFixed(2) + 'px');
        hero.style.setProperty('--scene-y', (y * -4).toFixed(2) + 'px');
        frame = 0;
      });
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      hero.style.setProperty('--scene-x', '0px');
      hero.style.setProperty('--scene-y', '0px');
    }, { passive: true });
  }
})();