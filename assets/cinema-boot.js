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
  root.classList.add('cinema-pending');

  // Fail open if the deferred controller is blocked or fails before it can reveal the page.
  window.setTimeout(() => {
    if (root.classList.contains('cinema-pending')) {
      root.classList.remove('cinema-pending', 'cinema-running');
      root.classList.add('cinema-entered');
    }
  }, 9000);
})();