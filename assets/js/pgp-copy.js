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
