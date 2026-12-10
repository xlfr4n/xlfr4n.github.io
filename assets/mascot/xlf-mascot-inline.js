/* xLFr4n inline mascot renderer.
 * Move the source SVG stylesheet into the component's HTML shadow root.
 * This makes the SVG animation CSS an active stylesheet in WebKit instead
 * of relying on an imported SVG <style> element to be reprocessed.
 */
(() => {
  'use strict';
  if (customElements.get('xlf-mascot')) return;

  const unwrapMediaBlock = (css, marker) => {
    const start = css.indexOf(marker);
    if (start < 0) return css;
    const brace = css.indexOf('{', start);
    if (brace < 0) return css;

    let depth = 0;
    let end = -1;
    for (let i = brace; i < css.length; i += 1) {
      if (css[i] === '{') depth += 1;
      else if (css[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end < 0) return css;

    const inner = css.slice(brace + 1, end);
    return css.slice(0, start) + inner + css.slice(end + 1);
  };

  class XlfMascot extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot || this.dataset.loading === 'true') return;
      this.dataset.loading = 'true';

      const source = this.getAttribute('src') || '/assets/mascot/xlfr4n-mascot-animated.svg';
      const shadow = this.attachShadow({ mode: 'open' });

      const style = document.createElement('style');
      style.textContent = `
        :host{display:block;width:100%;height:100%;line-height:0;overflow:visible}
        svg{display:block;width:100%;height:100%;max-width:100%;overflow:visible}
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
          const embeddedStyle = svg.querySelector('style');
          let mascotCss = embeddedStyle ? embeddedStyle.textContent : '';
          if (embeddedStyle) embeddedStyle.remove();

          // The source animation is authored for normal-motion users.
          // Unwrap it here, then apply an explicit reduced-motion opt-out.
          mascotCss = unwrapMediaBlock(
            mascotCss,
            '@media (prefers-reduced-motion:no-preference){'
          );
          style.textContent += '\\n' + mascotCss +
            '\\n@media(prefers-reduced-motion:reduce){svg #bot *{animation:none!important;-webkit-animation:none!important}}';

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
          console.warn('[xLFr4n mascot] Inline SVG mount failed; using image fallback.', error);
        });
    }
  }

  customElements.define('xlf-mascot', XlfMascot);
})();
