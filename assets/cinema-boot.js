(() => {
  'use strict';
  const root = document.documentElement;
  let seen = false;
  let reduced = false;
  try {
    seen = sessionStorage.getItem('xlfr4n-cinematic-intro-v2') === 'seen';
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  if (seen || reduced) return;
  root.classList.add('cinema-pending');
  // If the deferred controller fails to load, reveal the page instead of trapping visitors.
  window.setTimeout(() => root.classList.remove('cinema-pending'), 12000);
})();