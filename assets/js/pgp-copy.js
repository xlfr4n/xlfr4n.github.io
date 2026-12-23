(() => {
  const field = document.querySelector('#pgp-armor');
  const button = document.querySelector('#pgp-copy');
  const status = document.querySelector('#pgp-status');
  if (!field || !button || !status) return;

  const armor = () => field.textContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  const fallbackCopy = (value) => {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.append(area);
    area.focus();
    area.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { copied = false; }
    area.remove();
    return copied;
  };

  button.addEventListener('click', async () => {
    const value = armor();
    const complete = value.startsWith('-----BEGIN PGP PUBLIC KEY BLOCK-----') && value.includes('-----END PGP PUBLIC KEY BLOCK-----\n');
    if (!complete) {
      status.textContent = 'La clave de esta página está incompleta. Usa el archivo .asc.';
      return;
    }
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch { copied = false; }
    if (!copied) copied = fallbackCopy(value);
    if (copied) {
      button.textContent = 'Copiada';
      button.classList.add('is-done');
      status.textContent = 'Clave pública copiada. Incluye el bloque completo.';
      window.setTimeout(() => {
        button.textContent = 'Copiar clave';
        button.classList.remove('is-done');
      }, 2200);
      return;
    }
    const range = document.createRange();
    range.selectNodeContents(field);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = 'No se pudo copiar sola. La clave ya está seleccionada: pulsa Ctrl+C o Cmd+C.';
  });
})();

(() => {
  const canvas = document.querySelector('#pgp-rain');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const phrase = 'PGP';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fontSize = 16;
  const step = 22;
  let width = 0;
  let height = 0;
  let columns = [];
  let running = false;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gap = width < 700 ? 18 : 22;
    const count = Math.max(10, Math.ceil(width / gap));
    columns = Array.from({ length: count }, (_, index) => ({
      x: index * gap + 1,
      speed: 26 + (index % 7) * 8,
      shift: index % phrase.length
    }));
  };

  const paint = (now) => {
    ctx.fillStyle = '#031109';
    ctx.fillRect(0, 0, width, height);
    ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textBaseline = 'top';
    const rows = Math.ceil(height / step) + 2;
    for (const column of columns) {
      const travel = ((now / 1000) * column.speed) % step;
      const turned = Math.floor((now / 1000) * column.speed / step);
      for (let row = 0; row < rows; row += 1) {
        const y = row * step - travel;
        const index = turned + row + column.shift;
        const bright = index % 8 === 0;
        ctx.fillStyle = bright ? 'rgba(214,255,150,0.7)' : 'rgba(92,186,78,0.22)';
        ctx.fillText(phrase[index % phrase.length], column.x, y);
      }
    }
  };

  const frame = (now) => {
    if (!running) return;
    paint(now);
    window.requestAnimationFrame(frame);
  };

  const start = () => {
    if (reduce || running || document.hidden) return;
    running = true;
    window.requestAnimationFrame(frame);
  };

  resize();
  paint(reduce ? 0 : performance.now());
  start();
  window.addEventListener('resize', () => {
    resize();
    if (!running) paint(reduce ? 0 : performance.now());
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) running = false;
    else start();
  });
})();

