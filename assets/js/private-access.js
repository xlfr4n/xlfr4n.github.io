(() => {
  'use strict';

  const NOTES = [
    '/writeups/xlfr4n-entorno/',
    '/writeups/alfred/',
    '/writeups/habbo-portfolio/',
    '/writeups/desencryp/',
    '/writeups/devsai/'
  ];

  const pathOf = (href) => {
    try {
      const url = new URL(href, location.href);
      if (url.origin !== location.origin) return '';
      let path = url.pathname;
      if (!path.endsWith('/')) path += '/';
      return path;
    } catch (error) {
      return '';
    }
  };

  const isPrivatePath = (path) => NOTES.some((note) => path === note || path.endsWith(note));
  const seenKey = (path) => 'xlfr4n-private-seen:' + path;
  const seen = (path) => {
    try { return sessionStorage.getItem(seenKey(path)) === '1'; }
    catch (error) { return false; }
  };
  const mark = (path) => {
    try { sessionStorage.setItem(seenKey(path), '1'); }
    catch (error) { /* almacenamiento bloqueado */ }
  };

  const dialog = document.createElement('dialog');
  dialog.id = 'private-access-dialog';
  dialog.className = 'private-access-dialog';
  dialog.setAttribute('aria-labelledby', 'private-access-title');
  dialog.setAttribute('aria-describedby', 'private-access-copy');

  const kicker = document.createElement('p');
  kicker.className = 'private-access-kicker';
  kicker.textContent = 'REPOSITORIO PRIVADO';

  const title = document.createElement('h2');
  title.id = 'private-access-title';
  title.textContent = 'El código no se publica aquí.';

  const copy = document.createElement('p');
  copy.id = 'private-access-copy';
  copy.textContent = 'La nota se puede leer. El repositorio, no. Si quieres que te pase el código, escríbeme en Contacto y lo hablamos.';

  const actions = document.createElement('div');
  actions.className = 'private-access-actions';

  const contact = document.createElement('a');
  contact.className = 'private-access-primary';
  contact.href = '/#contacto';
  contact.textContent = 'Ir a Contacto';

  const read = document.createElement('a');
  read.className = 'private-access-quiet';
  read.textContent = 'Leer la nota';

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'private-access-quiet';
  close.textContent = 'Seguir leyendo';
  close.autofocus = true;

  actions.append(contact, read, close);
  dialog.append(kicker, title, copy, actions);
  document.body.appendChild(dialog);

  let pendingPath = '';

  const finish = () => {
    if (pendingPath) mark(pendingPath);
    if (dialog.open) dialog.close();
    else {
      dialog.removeAttribute('open');
      dialog.classList.remove('is-fallback');
    }
  };

  const open = (path, href) => {
    pendingPath = path;
    if (href) {
      read.href = href;
      read.hidden = false;
    } else {
      read.removeAttribute('href');
      read.hidden = true;
    }
    if (dialog.open) return;
    try { dialog.showModal(); }
    catch (error) {
      dialog.setAttribute('open', '');
      dialog.classList.add('is-fallback');
    }
  };

  close.addEventListener('click', finish);
  contact.addEventListener('click', finish);
  read.addEventListener('click', finish);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    finish();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) finish();
  });

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link || link.target === '_blank' || link.origin && link.origin !== location.origin) return;
    const path = pathOf(link.getAttribute('href'));
    if (!isPrivatePath(path) || seen(path)) return;
    event.preventDefault();
    open(path, link.href);
  });

  const here = pathOf(location.href);
  if (document.body.hasAttribute('data-private-note') && isPrivatePath(here) && !seen(here)) {
    window.setTimeout(() => open(here, ''), 280);
  }
})();
