/* xLFr4n inline mascot loader.
 * Fetches the existing approved SVG and mounts it as inline SVG inside an
 * isolated shadow root. This lets WebKit run the SVG's own CSS timeline
 * instead of treating it as a static external image document.
 */
(() => {
  'use strict';
  if (customElements.get('xlf-mascot')) return;

  class XlfMascot extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot || this.dataset.loading === 'true') return;
      this.dataset.loading = 'true';

      const fallbackSrc = '/assets/mascot/xlfr4n-mascot-animated.svg';
      const source = this.getAttribute('src') || fallbackSrc;
      const shadow = this.attachShadow({ mode: 'open' });

      const style = document.createElement('style');
      style.textContent = `
        :host{display:block;width:100%;height:100%;line-height:0;overflow:visible}
        svg{display:block;width:100%;height:100%;max-width:100%;overflow:visible}
        :host([data-inline-ready="true"]) slot{display:none}
      `;
      const slot = document.createElement('slot');
      shadow.append(style, slot);

      fetch(source, { credentials: 'same-origin', cache: 'force-cache' })
        .then((response) => {
          if (!response.ok) throw new Error('Mascot SVG request failed: ' + response.status);
          return response.text();
        })
        .then((markup) => {
          if (!this.isConnected) return;
          const parsed = new DOMParser().parseFromString(markup, 'image/svg+xml');
          if (parsed.querySelector('parsererror') || parsed.documentElement.localName !== 'svg') {
            throw new Error('Mascot SVG is not valid XML');
          }

          const svg = document.importNode(parsed.documentElement, true);
          svg.setAttribute('width', '100%');
          svg.setAttribute('height', '100%');
          svg.setAttribute('focusable', 'false');
          svg.setAttribute('aria-hidden', 'true');
          svg.querySelectorAll('script').forEach((node) => node.remove());
          svg.querySelectorAll('*').forEach((node) => {
            for (const attribute of [...node.attributes]) {
              if (/^on/i.test(attribute.name)) node.removeAttribute(attribute.name);
            }
          });

          shadow.insertBefore(svg, slot);
          this.dataset.inlineReady = 'true';
          this.dataset.loading = 'false';
        })
        .catch((error) => {
          this.dataset.loading = 'false';
          this.dataset.inlineError = 'true';
          // Keep the original img fallback visible if inline rendering fails.
          console.warn('[xLFr4n mascot] Inline SVG mount failed; using image fallback.', error);
        });
    }
  }

  customElements.define('xlf-mascot', XlfMascot);
})();
