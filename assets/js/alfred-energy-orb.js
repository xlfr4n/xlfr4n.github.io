(() => {
  "use strict";
  const stage = document.getElementById("voice-stage");
  const homeCanvas = document.getElementById("alfred-energy-orb-home");
  const stageCanvas = document.getElementById("alfred-energy-orb");
  const targets = [homeCanvas, stageCanvas].filter(Boolean);
  if (!targets.length) return;

  const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let reducedMotion = motionQuery?.matches === true;

  const vertexSource = "attribute vec2 aPosition;\nvarying vec2 vUv;\nvoid main(){vUv=aPosition*0.5+0.5;gl_Position=vec4(aPosition,0.0,1.0);}";

  /*
   * Orbe de energía de ALFRED — ajuste cinematográfico
   * Identidad: negro vacío · bronce · oro viejo · ámbar · carmesí contenido
   * Modos: 0 listo | 1 escuchando | 2 hablando | 3 trabajando
   *         4 no disponible | 5 error | 6 preparando | 7 error de voz
   *
   * Lenguaje de la animación (a propósito, no es adorno):
   * - listo:        aliento lento, filamentos que derivan, órbitas calmas
   * - escuchando:   el núcleo se contrae un poco y sube la atención
   * - trabajando:   turbulencia interna compleja y órbitas inquietas
   * - preparando:   la energía sube y los filamentos se estiran
   * - hablando:     pulso carmesí cálido y contenido, sin destellos
   * - error:        acento ámbar-rojo, tenso pero estable
   * - error de voz: aviso más suave
   * - no disponible: quietud desaturada, todavía invitadora
   */
  const fragmentSource = `precision mediump float;
uniform float uTime;
uniform float uMode;
uniform vec2 uResolution;
varying vec2 vUv;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash31(i);
  float b = hash31(i + vec3(1., 0., 0.));
  float c = hash31(i + vec3(0., 1., 0.));
  float d = hash31(i + vec3(1., 1., 0.));
  float e = hash31(i + vec3(0., 0., 1.));
  float f1 = hash31(i + vec3(1., 0., 1.));
  float g = hash31(i + vec3(0., 1., 1.));
  float h = hash31(i + vec3(1., 1., 1.));
  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y),
    mix(mix(e, f1, f.x), mix(g, h, f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise3(p);
    p = p * 2.03 + vec3(17.1, 9.2, 13.7);
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  p.x *= uResolution.x / uResolution.y;
  float radius = length(p);
  float angle = atan(p.y, p.x);

  /* Pesos suaves y continuos: las mezclas se pueden interrumpir */
  float ready       = 1.0 - smoothstep(0.04, 0.88, abs(uMode - 0.0));
  float listening   = 1.0 - smoothstep(0.04, 0.88, abs(uMode - 1.0));
  float speaking    = 1.0 - smoothstep(0.04, 0.88, abs(uMode - 2.0));
  float working     = 1.0 - smoothstep(0.04, 0.88, abs(uMode - 3.0));
  float unsupported = 1.0 - smoothstep(0.04, 0.88, abs(uMode - 4.0));
  float errorState  = 1.0 - smoothstep(0.04, 0.88, abs(uMode - 5.0));
  float preparing   = 1.0 - smoothstep(0.04, 0.88, abs(uMode - 6.0));
  float speechErr   = 1.0 - smoothstep(0.04, 0.88, abs(uMode - 7.0));

  /* La actividad marca la velocidad y la complejidad interna */
  float activity = ready * 0.15
                 + listening * 0.70
                 + speaking * 0.55
                 + working * 1.25
                 + preparing * 1.05
                 + errorState * 0.40
                 + speechErr * 0.32
                 + unsupported * 0.08;

  float speed = 0.38 + activity * 0.92;
  float time = uTime * speed;

  /* Respiración en capas: cada estado tiene su ritmo */
  float baseBreath = 0.26 + 0.038 * sin(uTime * 0.82);
  float listenBreath = listening * (0.18 + 0.06 * sin(uTime * 1.6));
  float speakPulse  = speaking * (0.16 + 0.09 * sin(uTime * 2.1));
  float workTurb    = working * (0.28 + 0.07 * sin(uTime * 1.9));
  float prepRise    = preparing * (0.24 + 0.11 * sin(uTime * 1.4));
  float warnTense   = (errorState + speechErr * 0.8) * (0.10 + 0.04 * sin(uTime * 2.4));
  float pulse = baseBreath + listenBreath + speakPulse + workTurb + prepRise + warnTense;

  /* ===== Identidad de color ===== */
  vec3 voidDeep  = vec3(0.005, 0.003, 0.002);
  vec3 bronze    = vec3(0.30, 0.18, 0.06);
  vec3 oldGold   = vec3(0.70, 0.52, 0.19);
  vec3 amber     = vec3(0.94, 0.64, 0.17);
  vec3 coreWarm  = vec3(1.00, 0.91, 0.74);
  vec3 speakRed  = vec3(0.76, 0.15, 0.09);
  vec3 warnAmber = vec3(0.90, 0.30, 0.07);

  float warmWeight = clamp(
      ready * 0.35 + listening * 0.40 + working * 0.60 + preparing * 0.75
    + speaking * 0.12, 0.0, 1.0);
  vec3 accent = mix(oldGold, amber, warmWeight);
  accent = mix(accent, speakRed, speaking * 0.93);
  accent = mix(accent, warnAmber, max(errorState * 0.92, speechErr * 0.78));
  accent = mix(accent, mix(bronze, oldGold, 0.55), unsupported * 0.88);

  /* ===== Anillos orbitales en segmentos ===== */
  /* Periodos distintos: el movimiento se siente vivo, no mecánico */
  float orbitSpeedA = 0.42 + listening * 0.25 + working * 0.55 + preparing * 0.40;
  float orbitSpeedB = 0.29 + listening * 0.18 + working * 0.38 + preparing * 0.30;
  float orbitA = 0.836 + 0.011 * sin(angle * 2.0 + uTime * orbitSpeedA);
  float orbitB = 0.916 + 0.015 * sin(angle * 3.0 - uTime * orbitSpeedB);
  float lineA = 1.0 - smoothstep(0.0020, 0.0082, abs(radius - orbitA));
  float lineB = 1.0 - smoothstep(0.0018, 0.0072, abs(radius - orbitB));

  /* La densidad de los segmentos cambia con la atención */
  float segDensityA = 0.26 + listening * 0.08 + working * 0.12;
  float segDensityB = 0.40 + preparing * 0.10;
  float segmentA = step(segDensityA, fract((angle + 3.14159) * 0.36 + uTime * 0.026));
  float segmentB = step(segDensityB, fract((angle + 3.14159) * 0.24 - uTime * 0.017));

  float nodeA = pow(max(0.0, cos(angle * 5.0 - uTime * (0.38 + working * 0.2))), 50.0) * lineA;
  float nodeB = pow(max(0.0, cos(angle * 7.0 + uTime * (0.27 + preparing * 0.15))), 64.0) * lineB;
  float arcs = lineA * segmentA + lineB * segmentB * 0.70;
  float corona = exp(-abs(radius - 0.752) * 17.0) * (1.0 - smoothstep(0.92, 1.07, radius));

  float ringBoost = 0.82
                  + listening * 0.38
                  + working * 0.60
                  + preparing * 0.48
                  + speaking * 0.28
                  + errorState * 0.32
                  + ready * 0.12;

  if (radius > 0.772) {
    float ringAlpha = clamp((arcs * 0.40 + (nodeA + nodeB) * 0.74 + corona * 0.20) * ringBoost, 0.0, 0.80);
    vec3 ringColor = accent * (arcs * 0.50 + (nodeA + nodeB) * 1.20 + corona * 0.15);
    /* Polvo de oro fino sobre los anillos */
    float dust = pow(hash31(vec3(angle * 9.0, radius * 42.0, floor(uTime * 2.2))), 20.0);
    ringColor += oldGold * dust * (0.45 + activity * 0.25);
    gl_FragColor = vec4(ringColor, ringAlpha);
    return;
  }

  /* ===== Esfera volumétrica ===== */
  vec3 ro = vec3(0.0, 0.0, 2.62);
  vec3 rd = normalize(vec3(p, -2.62));
  float b = dot(ro, rd);
  float c = dot(ro, ro) - 0.498;
  float h = b * b - c;
  float atmosphere = exp(-max(radius - 0.61, 0.0) * 11.5)
                   * (1.0 - smoothstep(0.73, 1.09, radius));

  if (h < 0.0) {
    vec3 atmoCol = mix(accent * 0.32, oldGold * 0.22, 0.55) * atmosphere;
    gl_FragColor = vec4(atmoCol, atmosphere * 0.34);
    return;
  }

  vec3 pos = ro + rd * (-b - sqrt(h));
  vec3 normal = normalize(pos);

  /* La complejidad del flujo crece con la carga */
  float turbScale = 1.0
                  + working * 1.05
                  + preparing * 0.70
                  + listening * 0.30
                  + speaking * 0.15;
  vec3 flow = normal * (3.85 + working * 0.95 + preparing * 0.55)
            + vec3(time * 0.14, -time * 0.18, time * 0.11);
  float cloud = fbm(flow);
  float turbulence = fbm(flow * (1.60 * turbScale) + vec3(2.7, -time * 0.10, 5.0));

  /* Filamentos de energía: hilos vivos */
  float filFreq = 3.4 + working * 0.6 + preparing * 0.4;
  float filamentWave = sin((normal.x * 4.7 + normal.y * 6.5 + normal.z * 3.8
    + turbulence * 2.55) * filFreq + time * (1.1 + activity * 0.3));
  float filaments = pow(max(0.0, 1.0 - abs(filamentWave)), 16.5)
                  * (0.20 + 0.80 * turbulence);

  /* Cintas de plasma trenzadas */
  float braidSpeed = 0.52 + working * 0.25 + preparing * 0.20;
  float braided = sin(angle * 2.7 + cloud * 6.4 - time * braidSpeed + normal.z * 2.0);
  float ribbons = pow(max(0.0, 1.0 - abs(braided)), 9.2)
                * smoothstep(0.05, 0.76, cloud);

  /* Remolinos pequeños */
  float eddy = pow(max(0.0, sin(angle * 1.85 - time * 0.34 + turbulence * 4.5)), 6.2)
             * smoothstep(0.07, 0.70, radius);

  /* Partículas pequeñas de energía */
  float particleField = pow(hash31(normal * 15.0 + vec3(0.0, 0.0, floor(time * 3.8))), 24.0);
  float particles = particleField * smoothstep(0.12, 0.52, cloud) * (0.35 + activity * 0.65);

  float rim = pow(1.0 - max(dot(normal, normalize(-rd)), 0.0), 3.15);

  /* Color volumétrico de base */
  vec3 color = mix(voidDeep, bronze, smoothstep(0.10, 0.70, cloud));
  color = mix(color, oldGold, smoothstep(0.40, 0.87, cloud) * (0.26 + 0.16 * (1.0 - listening)));
  color = mix(color, amber, smoothstep(0.52, 0.93, turbulence)
            * (0.14 + listening * 0.20 + working * 0.38 + preparing * 0.32));

  /* Capas de energía */
  vec3 plasma = mix(oldGold, amber, 0.42 + working * 0.28 + preparing * 0.18);
  color += plasma * filaments * (0.46 + 0.54 * pulse);
  color += mix(oldGold, speakRed, speaking) * ribbons * (0.09 + speaking * 0.24 + preparing * 0.14);
  color += plasma * eddy * (0.055 + listening * 0.11 + working * 0.16);
  color += coreWarm * particles * (0.32 + activity * 0.45);

  /* Luz de borde */
  color += mix(mix(oldGold, amber, 0.5), speakRed, speaking) * rim * (0.40 + 0.58 * pulse);

  /* Corazón / núcleo */
  float heart = exp(-dot(p, p) * 4.2)
              * (0.036 + speaking * 0.075 + working * 0.030 + preparing * 0.050 + listening * 0.022);
  color += mix(coreWarm, speakRed, speaking * 0.72) * heart;

  /* Al hablar: velo carmesí contenido */
  color = mix(color, color * 0.52 + speakRed * 0.30, speaking * 0.44);

  /* Aviso de error o de error de voz */
  float warn = max(errorState, speechErr * 0.82);
  color = mix(color, color * 0.46 + warnAmber * 0.34, warn * 0.64);

  /* No disponible: calmo, invitador y desaturado */
  color = mix(color, mix(voidDeep, bronze, 0.68) + oldGold * 0.22, unsupported * 0.58);

  /* Preparando: la luz sube antes de empezar */
  color += amber * preparing * filaments * 0.20;
  color = mix(color, color * 1.09, preparing * 0.28);

  /* Escuchando: el núcleo se concentra (borde más frío, corazón más claro) */
  color = mix(color, color * 0.96 + coreWarm * 0.08, listening * 0.22);

  /* Microvariación viva */
  color *= 0.89 + 0.11 * sin(time * 0.62 + cloud * 3.5);

  /* Viñeta suave en el borde, para dar profundidad */
  float edgeSoft = 1.0 - smoothstep(0.66, 0.91, radius);
  color *= 0.72 + 0.28 * edgeSoft;

  gl_FragColor = vec4(color, 1.0);
}`;

  const coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches === true;
  const maxDpr = coarsePointer ? 1.15 : 1.5;
  const frameInterval = 1000 / 30;          /* un poco más alto para que el movimiento se vea fluido */
  const reducedFrameInterval = 1000 / 14;
  const reducedTimeScale = 0.16;
  const instances = [];

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("compile: " + (log || "unknown"));
    }
    return shader;
  }

  function createInstance(canvas) {
    const state = {
      canvas, gl: null, program: null, buffer: null, uniforms: null,
      failed: false, contextLost: false, mode: 0, lastDrawTime: 0
    };

    function dispose() {
      const gl = state.gl;
      if (gl) {
        if (state.buffer) { gl.deleteBuffer(state.buffer); }
        if (state.program) { gl.deleteProgram(state.program); }
        if (!state.contextLost) gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
      state.gl = null;
      state.program = null;
      state.buffer = null;
      state.uniforms = null;
    }

    function init() {
      if (state.program && state.gl) return true;
      if (state.failed || state.contextLost) return false;
      const gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: !coarsePointer,
        powerPreference: coarsePointer ? "default" : "low-power",
        premultipliedAlpha: true,
        preserveDrawingBuffer: false
      }) || canvas.getContext("experimental-webgl", { alpha: true, antialias: false });
      if (!gl) {
        state.failed = true;
        canvas.classList.add("orb-css-fallback");
        return false;
      }
      try {
        const vs = compile(gl, gl.VERTEX_SHADER, vertexSource);
        const fs = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
        const program = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("link");
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        gl.useProgram(program);
        const location = gl.getAttribLocation(program, "aPosition");
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
        state.gl = gl;
        state.program = program;
        state.buffer = buffer;
        state.uniforms = {
          time: gl.getUniformLocation(program, "uTime"),
          mode: gl.getUniformLocation(program, "uMode"),
          resolution: gl.getUniformLocation(program, "uResolution")
        };
        canvas.classList.remove("orb-css-fallback");
        return true;
      } catch (err) {
        dispose();
        state.failed = true;
        canvas.classList.add("orb-css-fallback");
        return false;
      }
    }

    function isVisible() {
      if (document.hidden) return false;
      if (canvas === stageCanvas) return stage && !stage.hidden;
      if (canvas === homeCanvas) {
        const dash = document.getElementById("dashboard");
        /* Sin panel (demo suelta), se trata como visible */
        if (!dash) return !document.hidden;
        return !dash.hidden && (!stage || stage.hidden);
      }
      return !document.hidden;
    }

    function draw(now, start) {
      if (!isVisible() || !init()) return false;
      const gl = state.gl;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(state.program);

      const t = ((now - start) / 1000) * (reducedMotion ? reducedTimeScale : 1);
      gl.uniform1f(state.uniforms.time, t);

      const home = homeCanvas?.closest(".presence-home");
      const modeName = canvas === stageCanvas
        ? (stage?.dataset?.mode || "ready")
        : (home?.dataset?.mode || "ready");

      const orbModes = {
        ready: 0,
        listening: 1,
        speaking: 2,
        working: 3,
        unsupported: 4,
        error: 5,
        preparing: 6,
        "speech-error": 7
      };
      const targetMode = orbModes[modeName] ?? 0;

      const elapsed = state.lastDrawTime
        ? Math.min(0.11, Math.max(0, (now - state.lastDrawTime) / 1000))
        : 1 / 30;
      state.lastDrawTime = now;

      /* Cada familia de estados frena distinto, para que se sienta orgánico */
      const easeRate = reducedMotion ? 2.4 : (targetMode === 2 || targetMode === 6 ? 5.2 : 4.2);
      const easing = 1 - Math.exp(-elapsed * easeRate);
      state.mode += (targetMode - state.mode) * easing;
      if (Math.abs(targetMode - state.mode) < 0.003) state.mode = targetMode;

      gl.uniform1f(state.uniforms.mode, state.mode);
      gl.uniform2f(state.uniforms.resolution, w, h);
      gl.bindBuffer(gl.ARRAY_BUFFER, state.buffer);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    }

    canvas.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      state.contextLost = true;
      dispose();
      canvas.classList.add("orb-css-fallback");
    });
    canvas.addEventListener("webglcontextrestored", () => {
      state.contextLost = false;
      state.failed = false;
      dispose();
      init();
      /* Si se pierde el contexto, el bucle compartido puede pararse: se reanuda a propósito. */
      restart();
    });

    return { draw, isVisible, dispose };
  }

  targets.forEach(c => instances.push(createInstance(c)));

  let raf = 0, active = false, start = 0, lastFrame = 0;

  function loop(now) {
    raf = 0;
    if (!active) return;
    const targetInterval = reducedMotion ? reducedFrameInterval : frameInterval;
    if (lastFrame && now - lastFrame < targetInterval - 1) {
      raf = requestAnimationFrame(loop);
      return;
    }
    lastFrame = now;
    let any = false;
    for (const inst of instances) if (inst.draw(now, start)) any = true;
    if (any) raf = requestAnimationFrame(loop);
    else active = false;
  }

  function update() {
    const need = instances.some(i => i.isVisible());
    if (!need) {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      return;
    }
    active = true;
    if (!start) start = performance.now();
    if (raf) return;
    raf = requestAnimationFrame(loop);
  }

  if (stage) {
    new MutationObserver(update).observe(stage, {
      attributes: true, attributeFilter: ["hidden", "data-mode"]
    });
  }
  const dash = document.getElementById("dashboard");
  if (dash) {
    new MutationObserver(update).observe(dash, {
      attributes: true, attributeFilter: ["hidden"]
    });
  }
  const presenceHome = document.querySelector(".presence-home");
  if (presenceHome) {
    new MutationObserver(update).observe(presenceHome, {
      attributes: true, attributeFilter: ["data-mode"]
    });
  }

  function restart() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    active = false;
    update();
  }
  function pause() {
    active = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  document.addEventListener("visibilitychange", restart);
  window.addEventListener("pageshow", restart);
  window.addEventListener("pagehide", pause);

  const onMotionPreferenceChange = event => {
    reducedMotion = event.matches;
    lastFrame = 0;
    restart();
  };
  if (motionQuery?.addEventListener) motionQuery.addEventListener("change", onMotionPreferenceChange);
  else motionQuery?.addListener?.(onMotionPreferenceChange);

  window.addEventListener("resize", update);
  update();

  globalThis.__alfredOrbUpdate = restart;
  globalThis.__alfredOrbDispose = () => {
    pause();
    instances.forEach(i => i.dispose && i.dispose());
  };
})();
