/* Render de la mascota de xLFr4n.
 * La geometría del SVG sigue igual que la mascota aprobada del pie.
 * El movimiento sale de una sola línea de tiempo en JavaScript, no de
 * animaciones CSS metidas dentro de la imagen SVG.
 */
(() => {
  'use strict';
  if (customElements.get('xlf-mascot')) return;

  const CYCLE_MS = 14000;
  const EPOCH = performance.now();
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const sample = (frames, p) => {
    if (p <= frames[0][0]) return frames[0][1];
    for (let i = 1; i < frames.length; i += 1) {
      const current = frames[i];
      if (p <= current[0]) {
        const previous = frames[i - 1];
        const span = current[0] - previous[0] || 1;
        const t = Math.max(0, Math.min(1, (p - previous[0]) / span));
        return previous[1] + (current[1] - previous[1]) * t;
      }
    }
    return frames[frames.length - 1][1];
  };

  const sequences = {
    bodyAngle: [[0,0],[.1143,0],[.1643,-8],[.2357,-13],[.2786,-13],[.3357,3],[.4071,5],[.4714,0],[.5429,2],[.60,0],[.6571,-3],[.7143,0],[.7571,4],[.8571,4],[.9143,0],[1,0]],
    bodyX: [[0,0],[.1143,0],[.1643,-2],[.2357,-3.25],[.2786,-3.25],[.3357,.75],[.4071,1.25],[.4714,0],[.5429,.5],[.60,0],[.6571,-.75],[.7143,0],[.7571,1],[.8571,1],[.9143,0],[1,0]],
    headY: [[0,0],[.6071,0],[.625,.1],[.6429,0],[.7714,0],[.7857,.1],[.8036,0],[.8286,0],[.8429,.1],[.8607,0],[.9214,0],[.9464,3.5],[.975,0],[1,0]],
    armR: [[0,0],[.2786,0],[.3214,-128],[.4286,-128],[.4714,-78],[.55,-78],[.5929,-10],[.6357,-40],[.6643,-12],[.6929,-40],[.7357,0],[1,0]],
    armL: [[0,0],[.2857,0],[.3357,22],[.4071,30],[.4571,22],[.4786,78],[.55,78],[.5929,10],[.6357,40],[.6643,12],[.6929,40],[.7357,0],[1,0]],
    foreR: [[0,0],[.3214,0],[.35,-24],[.3714,16],[.3929,-24],[.4143,16],[.4429,0],[.4786,10],[.5429,10],[.5929,0],[1,0]],
    wristR: [[0,0],[.3286,0],[.3571,18],[.3786,-14],[.40,18],[.4214,-14],[.45,0],[1,0]],
    foreL: [[0,0],[.3357,0],[.3857,-12],[.4429,6],[.4857,0],[.6357,8],[.6929,8],[.7357,0],[1,0]],
    eyeNormal: [[0,1],[.5786,1],[.5964,0],[.8964,0],[.9143,1],[1,1]],
    eyeHeart: [[0,0],[.60,0],[.6179,1],[.7107,1],[.725,0],[1,0]],
    eyeHacker: [[0,0],[.7286,0],[.7464,1],[.8786,1],[.8929,0],[1,0]],
    eyeLookX: [[0,0],[.0571,3],[.1143,-3],[.1571,-5],[.2786,-5],[.3357,4],[.4286,4],[.50,0],[.5786,0],[.9143,0],[.9429,2],[1,0]],
    eyeLookY: [[0,0],[.1143,1],[.50,-1],[1,0]],
    floatY: [[0,0],[.5,-3],[1,0]],
    torsoY: [[0,1],[.5,1.014],[1,1]],
    shadowX: [[0,1],[.5,.9],[1,1]],
    shadowOpacity: [[0,.35],[.5,.25],[1,.35]],
    blink: [[0,1],[.1571,1],[.1686,.08],[.1857,1],[.4857,1],[.4971,.08],[.5143,1],[.7571,1],[.7686,.08],[.7857,1],[1,1]]
  };

  const setSvgTransform = (node, value) => {
    if (node) node.setAttribute('transform', value);
  };
  const setOpacity = (node, value) => {
    if (node) node.style.opacity = String(value);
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
        :host([data-inline-ready="true"]) slot{display:none!important}
        svg #bot .eH,svg #bot .eT,svg #bot .eF{opacity:0}
        svg #bot .eye,svg #bot .hb,svg #bot .rg{transform-box:fill-box;transform-origin:center}
        svg #bot .tor{transform-box:fill-box;transform-origin:center bottom}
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
          const sourceStyle = svg.querySelector('style');
          let mascotCss = sourceStyle ? sourceStyle.textContent : '';
          if (sourceStyle) sourceStyle.remove();
          const motionMarker = '@media (prefers-reduced-motion:no-preference){';
          const motionStart = mascotCss.indexOf(motionMarker);
          if (motionStart >= 0) mascotCss = mascotCss.slice(0, motionStart);
          style.textContent += '\n' + mascotCss;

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

          const nodes = {
            float: svg.querySelector('.fl'),
            shadow: svg.querySelector('.sh'),
            torso: svg.querySelector('.tor'),
            headWrap: svg.querySelector('.hw'),
            head: svg.querySelector('.head'),
            armRight: svg.querySelector('.aR'),
            armLeft: svg.querySelector('.aL'),
            foreRight: svg.querySelector('.fR'),
            wristRight: svg.querySelector('.wR'),
            foreLeft: svg.querySelector('.fL'),
            normal: svg.querySelector('.eN'),
            heart: svg.querySelector('.eH'),
            hacker: svg.querySelector('.eT'),
            eyes: [...svg.querySelectorAll('.eye')],
            hearts: [...svg.querySelectorAll('.hb')],
            cursor: svg.querySelector('.cur')
          };

          if (REDUCED) {
            this.dataset.expression = 'normal';
            return;
          }

          let lastExpression = '';
          let raf = 0;
          const tick = (now) => {
            if (!this.isConnected || !shadow.host.isConnected) {
              cancelAnimationFrame(raf);
              return;
            }
            if (document.visibilityState === 'hidden') {
              raf = requestAnimationFrame(tick);
              return;
            }

            const phase = ((now - EPOCH) % CYCLE_MS) / CYCLE_MS;
            const angle = sample(sequences.bodyAngle, phase);
            const x = sample(sequences.bodyX, phase);
            setSvgTransform(nodes.float, `translate(0 ${sample(sequences.floatY, phase)})`);
            setSvgTransform(nodes.headWrap, `rotate(${angle}) translate(${x} 0)`);
            setSvgTransform(nodes.head, `translate(0 ${sample(sequences.headY, phase)})`);
            setSvgTransform(nodes.armRight, `rotate(${sample(sequences.armR, phase)})`);
            setSvgTransform(nodes.armLeft, `rotate(${sample(sequences.armL, phase)})`);
            setSvgTransform(nodes.foreRight, `rotate(${sample(sequences.foreR, phase)})`);
            setSvgTransform(nodes.wristRight, `rotate(${sample(sequences.wristR, phase)})`);
            setSvgTransform(nodes.foreLeft, `rotate(${sample(sequences.foreL, phase)})`);

            setOpacity(nodes.normal, sample(sequences.eyeNormal, phase));
            setOpacity(nodes.heart, sample(sequences.eyeHeart, phase));
            setOpacity(nodes.hacker, sample(sequences.eyeHacker, phase));
            setSvgTransform(nodes.normal, `translate(${sample(sequences.eyeLookX, phase)} ${sample(sequences.eyeLookY, phase)})`);

            const blink = sample(sequences.blink, phase);
            for (const eye of nodes.eyes) eye.style.transform = `scaleY(${blink})`;
            const heartPulse = 1 + .07 * Math.max(0, Math.sin((now / 700) * Math.PI));
            for (const heart of nodes.hearts) heart.style.transform = `scale(${heartPulse})`;
            setOpacity(nodes.cursor, .25 + .75 * (Math.sin((now / 700) * Math.PI) > 0 ? 1 : 0));
            if (nodes.torso) nodes.torso.style.transform = `scaleY(${sample(sequences.torsoY, phase)})`;
            if (nodes.shadow) {
              nodes.shadow.style.transform = `scaleX(${sample(sequences.shadowX, phase)})`;
              setOpacity(nodes.shadow, sample(sequences.shadowOpacity, phase));
            }

            const expression = phase >= .60 && phase < .725 ? 'heart'
              : phase >= .7286 && phase < .8929 ? 'hacker' : 'normal';
            if (expression !== lastExpression) {
              this.dataset.expression = expression;
              lastExpression = expression;
            }
            raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
          this._stopMotion = () => cancelAnimationFrame(raf);
        })
        .catch((error) => {
          this.dataset.loading = 'false';
          this.dataset.inlineError = 'true';
          console.warn('[xLFr4n mascot] Inline SVG mount failed; using image fallback.', error);
        });
    }

    disconnectedCallback() {
      if (this._stopMotion) this._stopMotion();
    }
  }

  customElements.define('xlf-mascot', XlfMascot);
})();
