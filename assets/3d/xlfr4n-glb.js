/* xLFr4n · reproductor GLB mínimo (WebGL2, sin dependencias).
   Lee glTF 2.0 binario, evalúa clips de animación por nodos (TRS) y dibuja con un PBR ligero.
   Los nodos 'light_sweep' y 'light_four' actúan como luces puntuales: posición = nodo, intensidad = escala X. */
(function (G) {
  'use strict';
  const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
uniform mat4 uVP, uW; out vec3 vN, vP;
void main(){ vec4 w=uW*vec4(aP,1.); vP=w.xyz; vN=transpose(inverse(mat3(uW)))*aN; gl_Position=uVP*w; }`;
  const FS = `#version 300 es
precision highp float;
in vec3 vN, vP; out vec4 o;
uniform vec3 uBase, uEmis, uCam; uniform vec2 uMR; uniform vec4 uLP[2]; uniform vec3 uLC[2];
vec3 env(vec3 r){
  vec3 c=mix(vec3(.03,.035,.045),vec3(.55,.6,.7),smoothstep(-.1,.9,r.y));
  c+=vec3(1.,.96,.9)*1.5*smoothstep(.45,.75,r.y)*(1.-smoothstep(.75,.95,r.y))*smoothstep(-.7,-.1,r.x*.6+r.z*.6);
  c+=vec3(1.,.72,.35)*.5*smoothstep(.2,.9,-r.x)*smoothstep(.1,-.4,r.y);
  return c; }
vec3 lit(vec3 N,vec3 V,vec3 L,vec3 lc,vec3 diff,vec3 F0,float rough){
  float nl=max(dot(N,L),0.); vec3 H=normalize(L+V); float nh=max(dot(N,H),0.);
  float a=max(rough*rough,.02); float p=min(2./(a*a)-2.,800.);
  vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.);
  return (diff/3.14159+pow(nh,p)*(p+2.)/6.2832*F)*lc*nl; }
void main(){
  vec3 N=normalize(vN), V=normalize(uCam-vP); if(dot(N,V)<0.) N=-N;
  vec3 diff=uBase*(1.-uMR.x), F0=mix(vec3(.04),uBase,uMR.x); vec3 c=vec3(0.);
  c+=lit(N,V,normalize(vec3(-.4,.8,.7)),vec3(1.,.96,.9)*3.2,diff,F0,uMR.y);
  c+=lit(N,V,normalize(vec3(.8,.2,.5)),vec3(.5,.65,1.)*1.4,diff,F0,uMR.y);
  c+=lit(N,V,normalize(vec3(.1,.3,-1.)),vec3(.8,.85,1.)*2.2,diff,F0,uMR.y);
  for(int i=0;i<2;i++){ vec3 d=uLP[i].xyz-vP; float att=uLP[i].w/(1.+dot(d,d)*.6); c+=lit(N,V,normalize(d),uLC[i]*6.*att,diff,F0,uMR.y); }
  float NV=max(dot(N,V),0.); vec3 Fe=F0+(max(vec3(1.-uMR.y),F0)-F0)*pow(1.-NV,5.);
  c+=env(reflect(-V,N))*Fe*(1.-uMR.y*.55)+diff*mix(vec3(.03),vec3(.16,.18,.22),N.y*.5+.5)+uEmis*1.15;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); o=vec4(pow(c,vec3(1./2.2)),1.); }`;

  // ---- matrices (column-major) ----
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const compose = (t, q, s) => { const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    return new Float32Array([(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1]); };
  const persp = (f, a, n, fa) => { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / a; o[5] = t; o[10] = (fa + n) / (n - fa); o[11] = -1; o[14] = 2 * fa * n / (n - fa); return o; };
  const look = (e, c) => { let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; const l = Math.hypot(...z); z = z.map(v => v / l); let x = [z[2], 0, -z[0]]; const lx = Math.hypot(...x); x = x.map(v => v / lx); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]); };

  // ---- carga del GLB ----
  G.load = async (url) => {
    const res = await fetch(url, { credentials: 'same-origin' }); if (!res.ok) throw new Error('GLB ' + res.status);
    let buf = await res.arrayBuffer();
    // GitHub Pages serves the precompressed model as a static .gz file. Browsers
    // that transparently decode Content-Encoding already return a GLB here.
    const sig = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
    if (sig[0] === 0x1f && sig[1] === 0x8b) {
      if (typeof DecompressionStream !== 'function') throw new Error('el navegador no admite descompresión gzip');
      const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      buf = await new Response(stream).arrayBuffer();
    }
    const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('no es GLB');
    let off = 12, json, bin; while (off < buf.byteLength) { const len = dv.getUint32(off, true), ty = dv.getUint32(off + 4, true), d = buf.slice(off + 8, off + 8 + len); if (ty === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(d)); else if (ty === 0x004E4942) bin = d; off += 8 + len; }
    return new Model(json, bin);
  };
  class Model {
    constructor(g, bin) {
      this.g = g; this.bin = bin; const A = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType]; return new T(bin, (v.byteOffset || 0) + (a.byteOffset || 0), a.count * n); }; this.A = A;
      this.nodes = g.nodes.map((n, i) => ({ i, name: n.name, mesh: n.mesh, kids: n.children || [], t: n.translation || [0, 0, 0], r: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1], extras: n.extras || {}, wm: new Float32Array(16) }));
      this.rest = this.nodes.map(n => [n.t.slice(), n.r.slice(), n.s.slice()]); this.byName = {}; this.nodes.forEach(n => this.byName[n.name] = n);
      this.clips = {}; for (const a of g.animations) this.clips[a.name] = { name: a.name, duration: a.extras.duration, loop: a.extras.loop, ch: a.channels.map(c => { const s = a.samplers[c.sampler]; return { n: c.target.node, p: c.target.path, t: A(s.input), v: A(s.output), step: s.interpolation === 'STEP' }; }) };
      this.root = g.scenes[g.scene].nodes;
    }
    reset() { this.nodes.forEach((n, i) => { n.t = this.rest[i][0].slice(); n.r = this.rest[i][1].slice(); n.s = this.rest[i][2].slice(); }); }
    pose(clip, time) { // time ya recortado/ciclado por el controlador
      this.reset(); if (!clip) return; const t0 = Math.max(0, Math.min(time, clip.duration));
      for (const c of clip.ch) {
        const ts = c.t, k = ts.length, w = c.p === 'rotation' ? 4 : 3; let i = 0, lo = 0, hi = k - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ts[m] <= t0) lo = m; else hi = m - 1; } i = lo;
        const o = []; if (i >= k - 1 || c.step || t0 <= ts[0]) { const j = Math.min(i, k - 1); for (let q = 0; q < w; q++) o.push(c.v[j * w + q]); } else { const f = (t0 - ts[i]) / (ts[i + 1] - ts[i]); for (let q = 0; q < w; q++) o.push(c.v[i * w + q] + (c.v[(i + 1) * w + q] - c.v[i * w + q]) * f); if (w === 4) { const l = Math.hypot(...o); for (let q = 0; q < 4; q++) o[q] /= l; } }
        const n = this.nodes[c.n]; if (c.p === 'translation') n.t = o; else if (c.p === 'rotation') n.r = o; else n.s = o;
      }
    }
    updateWorld() { const go = (i, pm, hid) => { const n = this.nodes[i]; n.wm = pm ? mul(pm, compose(n.t, n.r, n.s)) : compose(n.t, n.r, n.s); n.hid = hid || Math.max(...n.s.map(Math.abs)) < .01 || n.hide === true; n.kids.forEach(k => go(k, n.wm, n.hid)); }; this.root.forEach(r => go(r, null, false)); }
  }

  // ---- renderizador (un único contexto WebGL compartido) ----
  G.Renderer = class {
    constructor(model) {
      const c = this.canvas = document.createElement('canvas');
      // Sin antialias en táctil: el MSAA duplica memoria y en iOS cierra la pestaña. El modelo se ve igual.
      const touch = window.matchMedia('(pointer: coarse)').matches;
      const gl = this.gl = c.getContext('webgl2', { alpha: true, antialias: !touch, premultipliedAlpha: true, powerPreference: touch ? 'default' : 'low-power' }); if (!gl) throw new Error('sin WebGL2');
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const p = this.prog = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      this.u = {}; ['uVP', 'uW', 'uBase', 'uEmis', 'uCam', 'uMR', 'uLP', 'uLC'].forEach(n => this.u[n] = gl.getUniformLocation(p, n));
      this.model = model; const g = model.g; this.meshes = g.meshes.map(m => m.primitives.map(pr => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const mk = (data, loc) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0); };
        mk(model.A(pr.attributes.POSITION), 0); mk(model.A(pr.attributes.NORMAL), 1); const idx = model.A(pr.indices), ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
        const m2 = g.materials[pr.material], pb = m2.pbrMetallicRoughness; return { vao, n: idx.length, base: pb.baseColorFactor.slice(0, 3), mr: [pb.metallicFactor, pb.roughnessFactor], em: m2.emissiveFactor || [0, 0, 0] }; }));
      gl.bindVertexArray(null); this.lost = false; c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; if (this.onlost) this.onlost(); });
    }
    /* cam: {cx,cy,halfW,halfH,fov,swayX,swayY}. Dibuja en la esquina inferior izquierda (w×h) del canvas compartido. */
    draw(w, h, cam) {
      const gl = this.gl, c = this.canvas; if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
      gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      const m = this.model, asp = w / h, tn = Math.tan(cam.fov / 2), dist = Math.max(cam.halfH / tn, cam.halfW / (tn * asp)), eye = [cam.cx + (cam.swayX || 0) * dist, cam.cy + (cam.swayY || 0) * dist, dist];
      const VP = mul(persp(cam.fov, asp, dist * .2, dist * 3), look(eye, [cam.cx, cam.cy, 0]));
      m.updateWorld(); const L = new Float32Array(8), LC = new Float32Array([1, .95, .88, 1, .62, .2]);
      [['light_sweep', 0], ['light_four', 1]].forEach(([nm, i]) => { const n = m.byName[nm]; if (n) { L[i * 4] = n.wm[12]; L[i * 4 + 1] = n.wm[13]; L[i * 4 + 2] = n.wm[14]; L[i * 4 + 3] = Math.max(0, n.s[0]); } });
      gl.useProgram(this.prog); gl.uniformMatrix4fv(this.u.uVP, false, VP); gl.uniform3fv(this.u.uCam, eye); gl.uniform4fv(this.u.uLP, L); gl.uniform3fv(this.u.uLC, LC);
      for (const n of m.nodes) { if (n.mesh == null || n.hid) continue; gl.uniformMatrix4fv(this.u.uW, false, n.wm);
        for (const p of this.meshes[n.mesh]) { gl.uniform3fv(this.u.uBase, p.base); gl.uniform3fv(this.u.uEmis, p.em); gl.uniform2fv(this.u.uMR, p.mr); gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, 0); } }
      gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
    }
  };
})(window.XLFGLB = window.XLFGLB || {});
