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
  const glyphs = ['P', 'G', 'P'];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let drops = [];
  let running = false;
  let last = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gap = width < 700 ? 16 : 18;
    const count = Math.max(12, Math.ceil(width / gap));
    drops = Array.from({ length: count }, (_, index) => ({
      x: index * gap + gap * 0.35,
      y: Math.random() * height,
      speed: 22 + Math.random() * 34,
      step: index % glyphs.length,
      bright: Math.random() > 0.82
    }));
    ctx.fillStyle = '#031109';
    ctx.fillRect(0, 0, width, height);
  };

  const paint = (move) => {
    ctx.fillStyle = 'rgba(3,17,9,0.12)';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textBaseline = 'top';
    for (const drop of drops) {
      const letter = glyphs[drop.step % glyphs.length];
      ctx.fillStyle = drop.bright ? 'rgba(214,255,138,0.9)' : 'rgba(90,176,72,0.42)';
      ctx.fillText(letter, drop.x, drop.y);
      if (!move) continue;
      drop.y += drop.speed * move;
      drop.step += 1;
      if (drop.y > height + 8) {
        drop.y = -18 - Math.random() * 80;
        drop.bright = Math.random() > 0.82;
      }
    }
  };

  const frame = (now) => {
    if (!running) return;
    const delta = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    paint(delta);
    window.requestAnimationFrame(frame);
  };

  const start = () => {
    if (reduce || running || document.hidden) return;
    running = true;
    last = performance.now();
    window.requestAnimationFrame(frame);
  };

  const stop = () => { running = false; };

  resize();
  paint(0);
  if (!reduce) start();
  window.addEventListener('resize', () => { resize(); paint(0); }, { passive: true });
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
})();
