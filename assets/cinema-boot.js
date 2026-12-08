(() => {
  'use strict';

  const root = document.documentElement;
  let reducedMotion = false;

  try {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    reducedMotion = false;
  }

  // The intro is deliberately shown on every fresh visit to the homepage.
  // Reduced motion changes the sequence to a still, readable opening; it does not skip it.
  root.dataset.motion = reducedMotion ? 'reduced' : 'full';
  root.classList.add('cinema-pending', 'cinema-booting');

  // Fail open if the deferred controller never claims the first visit.
  // Once it has bound the intro and replay controls, cancel this one-shot timer.
  const watchdogTimer = window.setTimeout(() => {
    if (root.classList.contains('cinema-booting')) {
      root.classList.remove('cinema-booting', 'cinema-pending', 'cinema-running');
      root.classList.add('cinema-entered');
    }
  }, 9000);

  document.addEventListener('cinema:controller-ready', () => {
    window.clearTimeout(watchdogTimer);
    root.classList.remove('cinema-booting');
  }, { once: true });
})();