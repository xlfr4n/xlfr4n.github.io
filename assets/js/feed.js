(() => {
  'use strict';

  const fold = (value) => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const entries = [...document.querySelectorAll('[data-feed-item]')];
  const search = document.querySelector('#feed-search');
  const chips = [...document.querySelectorAll('[data-feed-filter]')];
  const empty = document.querySelector('#feed-empty');
  const count = document.querySelector('#feed-count');
  let feedFilter = 'all';
  const applyFeedFilter = () => {
    const query = fold(search?.value || '').trim();
    let visible = 0;
    entries.forEach((entry) => {
      let categoryOk = true;
      if (feedFilter === 'public' || feedFilter === 'private') categoryOk = entry.dataset.visibility === feedFilter;
      else if (feedFilter !== 'all') categoryOk = entry.dataset.topic === feedFilter;
      const textOk = !query || fold((entry.dataset.search || '') + ' ' + entry.textContent).includes(query);
      const show = categoryOk && textOk;
      entry.classList.toggle('is-filtered-out', !show);
      entry.hidden = !show;
      if (show) visible += 1;
    });
    chips.forEach((chip) => {
      const active = chip.dataset.feedFilter === feedFilter;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    if (count) count.textContent = String(visible) + (visible === 1 ? ' publicación' : ' publicaciones');
    if (empty) empty.hidden = visible > 0;
  };
  chips.forEach((chip) => chip.addEventListener('click', () => {
    feedFilter = chip.dataset.feedFilter || 'all';
    applyFeedFilter();
  }));
  search?.addEventListener('input', applyFeedFilter);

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
