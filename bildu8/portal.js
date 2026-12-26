(() => {
  const desktop = document.querySelector('#b8-desktop');
  if (!desktop) return;

  const startButton = desktop.querySelector('[data-start-button]');
  const startMenu = desktop.querySelector('[data-start-menu]');
  const windows = [...desktop.querySelectorAll('[data-app-window]')];
  let activeWindow = 'welcome';
  let plantClicks = 0;

  // El menú de inicio se ancla a su esquina inferior izquierda, no al centro como las ventanas.
  if (startMenu) startMenu.style.animation = 'none';

  const closeWindows = () => {
    windows.forEach((windowEl) => {
      windowEl.hidden = true;
      windowEl.classList.remove('is-active');
    });
    activeWindow = '';
  };

  const openWindow = (name) => {
    const target = windows.find((windowEl) => windowEl.dataset.appWindow === name);
    if (!target) return;
    closeWindows();
    target.hidden = false;
    target.classList.add('is-active');
    activeWindow = name;
    if (startMenu) startMenu.hidden = true;
    if (startButton) startButton.setAttribute('aria-expanded', 'false');
    const heading = target.querySelector('h2');
    if (heading) heading.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  };

  desktop.addEventListener('click', (event) => {
    const launch = event.target.closest('[data-launch]');
    if (launch) {
      openWindow(launch.dataset.launch);
      return;
    }

    if (event.target.closest('[data-close-window]')) {
      closeWindows();
      startButton?.focus();
      return;
    }

    const glyphButton = event.target.closest('[data-glyph-test]');
    if (glyphButton) {
      const output = desktop.querySelector('[data-glyph-output]');
      if (output) output.textContent = 'GLIFO 0xB8: SEÑAL RECONOCIDA · 64 BITS DE NOSTALGIA · 0 PRUEBAS DE REALIDAD';
      glyphButton.textContent = 'GLIFO DECODIFICADO ✓';
      glyphButton.disabled = true;
      return;
    }

    const plantButton = event.target.closest('[data-plant-button]');
    if (plantButton) {
      plantClicks += 1;
      const output = desktop.querySelector('[data-plant-output]');
      const remaining = Math.max(0, 8 - plantClicks);
      const counter = plantButton.querySelector('span');
      if (counter) counter.textContent = Math.min(plantClicks, 8) + '/8';
      if (plantClicks < 8) {
        if (output) output.textContent = 'Bildu8: «un poco más de agua no mata a nadie» · faltan ' + remaining;
      } else {
        plantClicks = 8;
        if (output) output.textContent = 'BILDU8: «AUDITORÍA COMPLETADA». La planta ha sido ascendida a responsable de bienestar del servidor.';
        plantButton.innerHTML = 'PLANTA CERTIFICADA <span>✓</span>';
        plantButton.disabled = true;
        desktop.classList.add('b8-plant-approved');
      }
    }
  });

  startButton?.addEventListener('click', () => {
    const willOpen = Boolean(startMenu?.hidden);
    if (startMenu) startMenu.hidden = !willOpen;
    startButton.setAttribute('aria-expanded', String(willOpen));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeWindows();
      if (startMenu) startMenu.hidden = true;
      startButton?.setAttribute('aria-expanded', 'false');
      startButton?.focus();
    }
  });

  const rootForm = desktop.querySelector('[data-b8-terminal]');
  const rootInput = rootForm?.querySelector('input[name="command"]');
  const rootOutput = desktop.querySelector('[data-b8-terminal-output]');
  const rootCommands = {
    help: 'Comandos: help · whoami · ls · signal · exit',
    whoami: 'quality_ghost // Bildu8 no confirma identidades después de medianoche.',
    ls: 'temple.core  xp.mem  night-city.map  rune.archive  little-droid.log',
    signal: 'SEÑAL RECIBIDA: ☉ ⟁ 𐌗 ᚷ // origen no resuelto.',
    exit: 'No puedes salir de una memoria. Cierra la ventana para volver al escritorio.'
  };

  rootForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const command = (rootInput?.value || '').trim().toLowerCase();
    if (rootOutput) rootOutput.textContent = rootCommands[command] || 'Comando no reconocido. Escribe help.';
    if (rootInput) rootInput.value = '';
  });

  const clocks = [...desktop.querySelectorAll('[data-b8-clock]')];
  const updateClock = () => {
    const now = new Date();
    clocks.forEach((clock) => {
      clock.textContent = new Intl.DateTimeFormat('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      }).format(now);
    });
  };
  updateClock();
  window.setInterval(updateClock, 1000);

  // El panel de bienvenida es la ventana inicial del escritorio.
  openWindow('welcome');
})();