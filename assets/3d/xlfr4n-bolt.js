/* Rayo del wordmark. Un canvas WebGL2, el mismo tipo de render que las letras. */
(() => {
  const host = document.querySelector('.profile-hero--identity .hero-wordmark-dot');
  if (!host) return;
  let reduced = false;
  try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-bolt-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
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
void main(){gl_Position=vec4(a,0.0,1.0);}`));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uStill;
out vec4 fragColor;
float sdSeg(vec2 p, vec2 a, vec2 b, out float h){
  vec2 pa=p-a, ba=b-a;
  float l2=max(dot(ba,ba),1e-5);
  h=clamp(dot(pa,ba)/l2,0.0,1.0);
  return length(pa-ba*h);
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float aspect=uRes.x/max(uRes.y,1.0);
  vec2 p=vec2((uv.x-0.5)*aspect, 1.0-uv.y);
  float t=uStill>0.5?0.0:uTime;
  float sway=sin(t*1.05)*0.016;
  vec2 A=vec2(0.055+sway, 0.03);
  vec2 B=vec2(-0.095-sin(t*0.7)*0.012, 0.34);
  vec2 C=vec2(0.07+sin(t*1.35)*0.014, 0.46);
  vec2 D=vec2(-0.11+sway*0.6, 0.72);
  vec2 E=vec2(0.01, 0.975);
  float h1,h2,h3,h4;
  float d1=sdSeg(p,A,B,h1);
  float d2=sdSeg(p,B,C,h2);
  float d3=sdSeg(p,C,D,h3);
  float d4=sdSeg(p,D,E,h4);
  float dist=min(min(d1,d2),min(d3,d4));
  float lenAB=length(B-A), lenBC=length(C-B), lenCD=length(D-C), lenDE=length(E-D);
  float total=lenAB+lenBC+lenCD+lenDE;
  float along=h1*lenAB;
  float best=d1;
  if(d2<best){best=d2; along=lenAB+h2*lenBC;}
  if(d3<best){best=d3; along=lenAB+lenBC+h3*lenCD;}
  if(d4<best){along=lenAB+lenBC+lenCD+h4*lenDE;}
  float trip=uStill>0.5?0.35:fract(t*0.38);
  float band=exp(-pow((along/total-trip)/0.055,2.0));
  float fork=uStill>0.5?0.0:smoothstep(0.08,0.22,fract(t*0.16))*(1.0-smoothstep(0.46,0.72,fract(t*0.16)));
  vec2 tip=C+vec2(0.155+sin(t*2.1)*0.01, 0.07);
  float hb; float db=sdSeg(p,C,tip,hb);
  float core=smoothstep(0.034,0.008,dist);
  float glow=exp(-pow(dist/0.075,2.0));
  float branch=exp(-pow(db/0.04,2.0))*fork;
  vec3 deep=vec3(0.42,0.22,0.05);
  vec3 gold=vec3(0.894,0.757,0.478);
  vec3 hot=vec3(1.0,0.97,0.9);
  float body=clamp(core+glow*0.8,0.0,1.0);
  vec3 col=mix(deep,gold,body);
  col=mix(col,hot,core*(0.35+band*0.85));
  col+=gold*glow*0.28;
  col+=hot*branch*0.85;
  float strike=uStill>0.5?0.0:exp(-pow(trip-0.97,2.0)/0.0008);
  col+=hot*strike*exp(-dist*16.0)*0.55;
  float alpha=clamp(core*0.95+glow*0.62+branch,0.0,1.0);
  fragColor=vec4(col*alpha, alpha);
}`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(program, 'uRes');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uStill = gl.getUniformLocation(program, 'uStill');
  host.classList.add('is-live');
  host.appendChild(canvas);
  let raf = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    if (document.hidden || document.documentElement.classList.contains('cinema-running')) return;
    const rect = host.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.round(rect.width * dpr));
    const h = Math.max(2, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(uRes, w, h);
    gl.uniform1f(uTime, now / 1000);
    gl.uniform1f(uStill, reduced ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  raf = requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(draw); });
})();
