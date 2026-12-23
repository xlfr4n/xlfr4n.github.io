(() => {
  'use strict';

  const button = document.querySelector('[data-copy-feed]');
  const source = document.querySelector('#feed-url');
  const status = document.querySelector('#feed-copy-status');
  const label = button?.querySelector('[data-copy-feed-label]');
  if (!button || !source || !status || !label) return;

  const feedUrl = source.textContent.trim();
  const originalLabel = label.textContent;

  const fallbackCopy = (value) => {
    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.setAttribute('aria-hidden', 'true');
    field.style.position = 'fixed';
    field.style.inset = '0 auto auto 0';
    field.style.width = '1px';
    field.style.height = '1px';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    let copied = false;
    try { copied = Boolean(document.execCommand && document.execCommand('copy')); }
    catch { copied = false; }
    field.remove();
    return copied;
  };

  let resetTimer = 0;
  button.addEventListener('click', async () => {
    button.disabled = true;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(feedUrl);
        copied = true;
      } else {
        copied = fallbackCopy(feedUrl);
      }
    } catch {
      copied = fallbackCopy(feedUrl);
    }

    if (copied) {
      label.textContent = 'URL copiada';
      status.textContent = 'Dirección copiada. Pégala en tu lector RSS / Atom para añadir la fuente.';
    } else {
      label.textContent = originalLabel;
      status.textContent = 'No se pudo copiar automáticamente. Selecciona la dirección y cópiala manualmente.';
    }

    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      label.textContent = originalLabel;
      button.disabled = false;
    }, copied ? 2400 : 500);
    if (!copied) button.disabled = false;
  });
})();
