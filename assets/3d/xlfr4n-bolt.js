/* Rayo del wordmark. Silueta cerrada y pequeña, en el oro de las letras. */
(() => {
  const host = document.querySelector('.profile-hero--identity .hero-wordmark-dot');
  if (!host) return;
  let reduced = false;
  try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-bolt-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: !touch, powerPreference: touch ? 'default' : 'low-power' });
  if (!gl) return;
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, `#version 300 es
layout(location=0) in vec2 a;
layout(location=1) in float c;
uniform float uScale;
out float vY;
void main(){
  vY=a.y;
  gl_Position=vec4(a*uScale,0.0,1.0);
}`));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform float uTime;
uniform float uStill;
in float vY;
out vec4 fragColor;
void main(){
  float t=uStill>0.5?0.15:fract(uTime*0.7);
  float sweep=exp(-pow((vY-(0.85-t*1.7))/0.22,2.0));
  vec3 deep=vec3(0.62,0.38,0.08);
  vec3 gold=vec3(0.93,0.78,0.46);
  vec3 hot=vec3(1.0,0.98,0.9);
  vec3 col=mix(deep,gold,smoothstep(-0.7,0.7,vY));
  col=mix(col,hot,sweep*0.72);
  fragColor=vec4(col,1.0);
}`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  const pts = [[14, 0], [3, 16], [11, 16], [9, 32], [23, 12], [14, 12]];
  const clip = pts.map(([x, y]) => [(x / 24 - 0.5) * 1.35, (0.5 - y / 32) * 1.55]);
  const tris = [[0, 1, 5], [5, 1, 2], [5, 2, 4], [2, 3, 4]];
  const data = new Float32Array(tris.length * 3 * 2);
  let o = 0;
  tris.forEach((tri) => tri.forEach((i) => { data[o++] = clip[i][0]; data[o++] = clip[i][1]; }));
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const uScale = gl.getUniformLocation(program, 'uScale');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uStill = gl.getUniformLocation(program, 'uStill');
  host.classList.add('is-live');
  host.appendChild(canvas);
  const draw = (now) => {
    requestAnimationFrame(draw);
    if (document.hidden || document.documentElement.classList.contains('cinema-running')) return;
    const rect = host.getBoundingClientRect();
    if (rect.width < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2);
    const w = Math.max(2, Math.round(rect.width * dpr));
    const h = Math.max(2, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform1f(uTime, now / 1000);
    gl.uniform1f(uStill, reduced ? 1 : 0);
    gl.uniform1f(uScale, 1.08);
    gl.drawArrays(gl.TRIANGLES, 0, 12);
  };
  requestAnimationFrame(draw);
})();
