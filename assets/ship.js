/* Nave de JazOone, CC-BY-4.0, vía BradPerbs/Helios.
   Se dibuja en el contexto WebGL2 de Kerr, después del pase relativista.
   El casco no se traza por la métrica: una malla no puede compartir esa geodésica nula. */
(function () {
  // Recorta texturas grandes en móvil para que el casco siga igual sin llenar la GPU.
  function fitTexture(image, max) {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height || Math.max(width, height) <= max) return image;
    const scale = max / Math.max(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  const VERT = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform mat4 uViewProj;
uniform mat4 uSpin;
uniform vec3 uEye;
out vec3 vN;
out vec3 vWorld;
out vec2 vUv;
void main() {
  vec4 world = uSpin * vec4(position, 1.0);
  vWorld = world.xyz;
  vN = mat3(uSpin) * normal;
  vUv = uv;
  gl_Position = uViewProj * world;
}`;

  const FRAG = `#version 300 es
precision highp float;
in vec3 vN;
in vec3 vWorld;
in vec2 vUv;
uniform sampler2D uBase;
uniform sampler2D uMetal;
uniform sampler2D uEmit;
uniform vec3 uEye;
uniform vec3 uLight;
uniform float uTime;
out vec4 fragColor;
void main() {
  vec3 albedo = texture(uBase, vUv).rgb;
  vec3 mr = texture(uMetal, vUv).rgb;
  float rough = clamp(mr.g, 0.045, 1.0);
  float metal = clamp(mr.b, 0.0, 1.0);
  vec3 N = normalize(vN);
  vec3 L = normalize(uLight);
  vec3 V = normalize(uEye - vWorld);
  float ndl = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float specPow = mix(10.0, 96.0, 1.0 - rough);
  float spec = pow(max(dot(N, H), 0.0), specPow) * (1.0 - rough);
  vec3 lit = albedo * (0.045 + ndl * mix(vec3(1.0), vec3(0.18), metal));
  lit += spec * mix(vec3(0.04), albedo, metal);
  float pulse = 0.82 + 0.18 * sin(uTime * 2.4);
  vec3 emit = texture(uEmit, vUv).rgb * 3.34 * pulse;
  fragColor = vec4(lit + emit, 1.0);
}`;

  const PLUME_VERT = `#version 300 es
layout(location=0) in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

  const PLUME_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uTime;
uniform float uHot;
out vec4 fragColor;
void main() {
  float along = 1.0 - vUv.x;
  float across = abs(vUv.y - 0.5) * 2.0;
  float width = mix(0.28, 0.9, along);
  float core = exp(-pow(across / max(width, 0.08), 2.0) * 3.4);
  float fade = exp(-along * 2.8) * (1.0 - smoothstep(0.72, 1.0, along));
  float flicker = 0.9 + 0.1 * sin(uTime * 24.0 - along * 10.0);
  vec3 hot = vec3(1.0, 0.05, 0.01);
  vec3 tail = vec3(0.62, 0.0, 0.0);
  vec3 color = mix(hot, tail, along);
  float alpha = core * fade * flicker * uHot;
  fragColor = vec4(color * 1.8, alpha);
}`;

  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c += 1) {
      for (let r = 0; r < 4; r += 1) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  };

  const model = new Float32Array([
    1, 0, 0, 0,
    0, 2.220446049250313e-16, -1, 0,
    0, 1, 2.220446049250313e-16, 0,
    0, 0, 0, 1
  ]);
  const fbx = new Float32Array([
    0.01, 0, 0, 0,
    0, 0, 0.01, 0,
    0, -0.01, 0, 0,
    0, 0, 0, 1
  ]);

  const compile = (gl, type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'shader');
    return shader;
  };

  let yaw = 1.55;
  let pitch = 1.05;
  let zoom = 1;
  let inspect = false;
  let rect = { left: 0, top: 0, size: 0 };
  let job = null;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function lookAt(eye, target) {
    const z = [eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]];
    let len = Math.hypot(z[0], z[1], z[2]);
    z[0] /= len; z[1] /= len; z[2] /= len;
    const up = [0, 1, 0];
    const x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]];
    len = Math.hypot(x[0], x[1], x[2]);
    x[0] /= len; x[1] /= len; x[2] /= len;
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
      -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
      -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]),
      1
    ]);
  }

  function perspective(fovy, aspect) {
    const f = 1 / Math.tan(fovy / 2);
    const near = 0.05;
    const far = 40;
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, (2 * far * near) / (near - far), 0
    ]);
  }

  function spinMatrix(angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return new Float32Array([
      c, 0, -s, 0,
      0, 1, 0, 0,
      s, 0, c, 0,
      0, 0, 0, 1
    ]);
  }

  function attach(gl) {
    if (job) return job;
    job = (async () => {
      const [bin, base, metal, emit] = await Promise.all([
        fetch('./assets/ship/scene.bin').then((response) => response.arrayBuffer()),
        loadImage('./assets/ship/base.jpg'),
        loadImage('./assets/ship/metal.jpg'),
        loadImage('./assets/ship/emit.jpg')
      ]);
      const world = mul(model, fbx);
      const linear = [
        [world[0], world[4], world[8]],
        [world[1], world[5], world[9]],
        [world[2], world[6], world[10]]
      ];
      const det = linear[0][0] * (linear[1][1] * linear[2][2] - linear[1][2] * linear[2][1])
        - linear[0][1] * (linear[1][0] * linear[2][2] - linear[1][2] * linear[2][0])
        + linear[0][2] * (linear[1][0] * linear[2][1] - linear[1][1] * linear[2][0]);
      const inv3 = (m) => {
        const i = 1 / det;
        return [
          (m[1][1] * m[2][2] - m[1][2] * m[2][1]) * i,
          (m[0][2] * m[2][1] - m[0][1] * m[2][2]) * i,
          (m[0][1] * m[1][2] - m[0][2] * m[1][1]) * i,
          (m[1][2] * m[2][0] - m[1][0] * m[2][2]) * i,
          (m[0][0] * m[2][2] - m[0][2] * m[2][0]) * i,
          (m[0][2] * m[1][0] - m[0][0] * m[1][2]) * i,
          (m[1][0] * m[2][1] - m[1][1] * m[2][0]) * i,
          (m[0][1] * m[2][0] - m[0][0] * m[2][1]) * i,
          (m[0][0] * m[1][1] - m[0][1] * m[1][0]) * i
        ];
      };
      const invT = inv3(linear);
      const srcP = new Float32Array(bin, 1146304, 27335 * 3);
      const srcN = new Float32Array(bin, 1474324, 27335 * 3);
      const srcU = new Float32Array(bin, 271584, 27335 * 2);
      const indices = new Uint32Array(bin, 0, 67896);
      const baked = new Float32Array(27335 * 8);
      let maxR = 0;
      const tmp = new Float32Array(27335 * 3);
      for (let i = 0; i < 27335; i += 1) {
        const x = srcP[i * 3];
        const y = srcP[i * 3 + 1];
        const z = srcP[i * 3 + 2];
        tmp[i * 3] = world[0] * x + world[4] * y + world[8] * z + world[12];
        tmp[i * 3 + 1] = world[1] * x + world[4 + 1] * y + world[9] * z + world[13];
        tmp[i * 3 + 2] = world[2] * x + world[6] * z + world[8 + 2] * y + world[14];
      }
      // La línea de arriba mezclaba columnas. Se recalcula con una multiplicación directa.
      let cx = 0; let cy = 0; let cz = 0;
      for (let i = 0; i < 27335; i += 1) {
        const x = srcP[i * 3];
        const y = srcP[i * 3 + 1];
        const z = srcP[i * 3 + 2];
        const px = world[0] * x + world[4] * y + world[8] * z + world[12];
        const py = world[1] * x + world[5] * y + world[9] * z + world[13];
        const pz = world[2] * x + world[6] * y + world[10] * z + world[14];
        tmp[i * 3] = px; tmp[i * 3 + 1] = py; tmp[i * 3 + 2] = pz;
        cx += px; cy += py; cz += pz;
      }
      cx /= 27335; cy /= 27335; cz /= 27335;
      for (let i = 0; i < 27335; i += 1) {
        const px = tmp[i * 3] - cx;
        const py = tmp[i * 3 + 1] - cy;
        const pz = tmp[i * 3 + 2] - cz;
        maxR = Math.max(maxR, Math.hypot(px, py, pz));
        tmp[i * 3] = px; tmp[i * 3 + 1] = py; tmp[i * 3 + 2] = pz;
      }
      const fit = maxR > 0 ? 1.15 / maxR : 1;
      for (let i = 0; i < 27335; i += 1) {
        const nx = srcN[i * 3];
        const ny = srcN[i * 3 + 1];
        const nz = srcN[i * 3 + 2];
        const ox = invT[0] * nx + invT[3] * ny + invT[6] * nz;
        const oy = invT[1] * nx + invT[4] * ny + invT[7] * nz;
        const oz = invT[2] * nx + invT[5] * ny + invT[8] * nz;
        const nl = Math.hypot(ox, oy, oz) || 1;
        baked[i * 8] = tmp[i * 3] * fit;
        baked[i * 8 + 1] = tmp[i * 3 + 1] * fit;
        baked[i * 8 + 2] = tmp[i * 3 + 2] * fit;
        baked[i * 8 + 3] = ox / nl;
        baked[i * 8 + 4] = oy / nl;
        baked[i * 8 + 5] = oz / nl;
        baked[i * 8 + 6] = srcU[i * 2];
        baked[i * 8 + 7] = srcU[i * 2 + 1];
      }
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'program');
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, baked, gl.STATIC_DRAW);
      const stride = 32;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 24);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      const textures = [base, metal, emit].map((image, index) => {
        const texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        const touch = window.matchMedia('(pointer: coarse)').matches;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fitTexture(image, touch ? 1024 : 2048));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.generateMipmap(gl.TEXTURE_2D);
        return texture;
      });
      gl.useProgram(program);
      const loc = (name) => gl.getUniformLocation(program, name);
      gl.uniform1i(loc('uBase'), 0);
      gl.uniform1i(loc('uMetal'), 1);
      gl.uniform1i(loc('uEmit'), 2);
      const plume = gl.createProgram();
      gl.attachShader(plume, compile(gl, gl.VERTEX_SHADER, PLUME_VERT));
      gl.attachShader(plume, compile(gl, gl.FRAGMENT_SHADER, PLUME_FRAG));
      gl.bindAttribLocation(plume, 0, 'position');
      gl.linkProgram(plume);
      if (!gl.getProgramParameter(plume, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(plume) || 'plume');
      const plumeVao = gl.createVertexArray();
      gl.bindVertexArray(plumeVao);
      const plumeBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, plumeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      return {
        program, vao, textures, loc, radius: 1.15, plume, plumeVao,
        uTime: gl.getUniformLocation(plume, 'uTime'),
        uHot: gl.getUniformLocation(plume, 'uHot')
      };
    })().catch((error) => {
      console.error(error);
      job = null;
      return null;
    });
    return job;
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(url));
      image.src = url;
    });
  }

  let mesh = null;
  window.ShipPass = {
    get inspecting() { return inspect; },
    toggle() { inspect = !inspect; },
    setInspect(on) { inspect = !!on; if (!on) zoom = 1; },
    leave() { inspect = false; zoom = 1; },
    orbit(dx, dy) {
      yaw += dx * 0.008;
      pitch = clamp(pitch + dy * 0.006, -0.7, 0.85);
    },
    zoom(delta) { zoom = clamp(zoom * (1 + delta * 0.0012), 0.5, 2.6); },
    pick(x, y) {
      return x >= rect.left && x <= rect.left + rect.size && y >= rect.top && y <= rect.top + rect.size;
    },
    attach(gl) {
      return attach(gl).then((value) => {
        mesh = value;
        return value;
      });
    },
    draw(gl, dt, box, time, reduced) {
      if (!mesh) return;
      const canvas = gl.canvas;
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      const dpr = canvas.width / Math.max(1, cssW);
      let size = box.s;
      let left = box.x - size / 2;
      let top = box.y - size / 2;
      if (!inspect && !reduced) {
        yaw += (1.55 - yaw) * Math.min(1, dt * 3);
        pitch += (1.05 - pitch) * Math.min(1, dt * 3);
      } else if (!reduced) yaw += dt * 0.08;
      rect = { left, top, size };
      const dist = (mesh.radius / Math.tan(0.42)) * 1.35 * (inspect ? zoom : 1);
      const eye = [
        Math.sin(yaw) * Math.cos(pitch) * dist,
        Math.sin(pitch) * dist + 0.12 + (reduced ? 0 : Math.sin(time * 0.8) * 0.08),
        Math.cos(yaw) * Math.cos(pitch) * dist
      ];
      const view = lookAt(eye, [0, 0, 0]);
      const proj = perspective(0.78, 1);
      const viewProj = mul(proj, view);
      const spin = spinMatrix(inspect ? time * 0.12 : Math.PI);
      gl.bindVertexArray(mesh.vao);
      gl.useProgram(mesh.program);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.viewport(Math.round(left * dpr), Math.round(canvas.height - (top + size) * dpr), Math.round(size * dpr), Math.round(size * dpr));
      const loc = mesh.loc;
      gl.uniformMatrix4fv(loc('uViewProj'), false, viewProj);
      gl.uniformMatrix4fv(loc('uSpin'), false, spin);
      gl.uniform3f(loc('uEye'), eye[0], eye[1], eye[2]);
      gl.uniform3f(loc('uLight'), 0.45, 0.75, 0.55);
      gl.uniform1f(loc('uTime'), time);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, mesh.textures[0]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, mesh.textures[1]);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, mesh.textures[2]);
      gl.drawElements(gl.TRIANGLES, 67896, gl.UNSIGNED_INT, 0);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.bindVertexArray(mesh.plumeVao);
      gl.useProgram(mesh.plume);
      gl.uniform1f(mesh.uTime, time);
      const project = (point) => {
        const x = spin[0] * point[0] + spin[4] * point[1] + spin[8] * point[2];
        const y = spin[1] * point[0] + spin[5] * point[1] + spin[9] * point[2];
        const z = spin[2] * point[0] + spin[6] * point[1] + spin[10] * point[2];
        const clipX = viewProj[0] * x + viewProj[4] * y + viewProj[8] * z + viewProj[12];
        const clipY = viewProj[1] * x + viewProj[5] * y + viewProj[9] * z + viewProj[13];
        const clipW = viewProj[3] * x + viewProj[7] * y + viewProj[11] * z + viewProj[15];
        if (clipW <= 0.001) return null;
        return [
          left + (clipX / clipW * 0.5 + 0.5) * size,
          top + (1 - (clipY / clipW * 0.5 + 0.5)) * size
        ];
      };
      const nozzles = [[-0.307, -0.02, -0.72], [0.297, -0.02, -0.72]].map((engine) => {
        const hot = project(engine);
        const tip = project([engine[0], engine[1], engine[2] - 0.85]);
        if (!hot || !tip) return null;
        return { hot, tip };
      }).filter(Boolean);
      if (nozzles.length === 2) {
        const mid = (nozzles[0].hot[1] + nozzles[1].hot[1]) / 2;
        const gap = Math.max(Math.abs(nozzles[0].hot[1] - nozzles[1].hot[1]), size * 0.26);
        const sign = nozzles[0].hot[1] <= nozzles[1].hot[1] ? -1 : 1;
        nozzles[0].hot[1] = mid + sign * gap / 2;
        nozzles[1].hot[1] = mid - sign * gap / 2;
      }
      nozzles.forEach(({ hot, tip }) => {
        const dx = tip[0] - hot[0];
        const dy = tip[1] - hot[1];
        const len = Math.hypot(dx, dy) || 1;
        const reach = size * 0.72;
        const thick = size * 0.05;
        const plumeLeft = hot[0] + (dx / len) * reach;
        const plumeTop = hot[1] + (dy / len) * reach * 0.5 - thick / 2;
        const plumeWidth = Math.max(8, Math.abs(hot[0] - plumeLeft));
        gl.uniform1f(mesh.uHot, 1.45);
        gl.viewport(
          Math.round(Math.min(hot[0], plumeLeft) * dpr),
          Math.round(canvas.height - (plumeTop + thick) * dpr),
          Math.round(plumeWidth * dpr),
          Math.max(2, Math.round(thick * dpr))
        );
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      });
      gl.disable(gl.BLEND);
    }
  };
}());
