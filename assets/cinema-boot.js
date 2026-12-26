(() => {
  'use strict';

  const root = document.documentElement;
  let reducedMotion = false;

  try {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    reducedMotion = false;
  }

  // La intro se muestra en cada visita nueva a la portada.
  // Con menos movimiento pasa a una apertura quieta y legible; no se salta.
  root.dataset.motion = reducedMotion ? 'reduced' : 'full';
  root.classList.add('cinema-pending', 'cinema-booting');

  // Si el controlador diferido no toma la primera visita, se abre igual.
  // Cuando ya ha enganchado la intro y el botón de repetir, se cancela este aviso.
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