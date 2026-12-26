/* Trazado de la Tierra, de Julien Sulpis (GPL-3.0). Se dibuja en el contexto de Kerr, sin un segundo lienzo. */
(function () {
  const files = [
    ['uEarthColor', './assets/planet/2k_earth_color.jpeg'],
    ['uEarthNight', './assets/planet/2k_earth_night.jpeg'],
    ['uEarthClouds', './assets/planet/2k_earth_clouds.jpeg'],
    ['uEarthSpecular', './assets/planet/2k_earth_specular.jpeg'],
    ['uEarthBump', './assets/planet/2k_earth_bump.jpg']
  ];

  const loadImage = (url) => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(url));
    image.src = url;
  });

  const compile = (gl, type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || 'shader');
    }
    return shader;
  };

  let job = null;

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

  function attach(gl) {
    if (job) return job;
    job = (async () => {
      const [vertexSource, fragmentSource, images] = await Promise.all([
        fetch('./assets/planet/earth.vert.glsl').then((response) => response.text()),
        fetch('./assets/planet/earth.frag.glsl').then((response) => response.text()),
        Promise.all(files.map((entry) => loadImage(entry[1])))
      ]);
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertexSource));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
      gl.bindAttribLocation(program, 0, 'position');
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'program');
      }
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        0, 0, 0, 1, 0, 0, 0, 1, 0,
        0, 1, 0, 1, 0, 0, 1, 1, 0
      ]), gl.STATIC_DRAW);
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      images.forEach((image, index) => {
        const texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
        // En móvil el globo ocupa pocos píxeles: 1024 basta y no llena la memoria de la GPU.
        const source = fitTexture(image, window.matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
      });
      gl.useProgram(program);
      const loc = (name) => gl.getUniformLocation(program, name);
      files.forEach((entry, index) => gl.uniform1i(loc(entry[0]), index));
      gl.uniform3f(loc('uPlanetPosition'), 0, 0, -8);
      gl.uniform1f(loc('uPlanetRadius'), 2.35);
      gl.uniform1f(loc('uRotationOffset'), 0.6);
      gl.uniform1f(loc('uCloudsDensity'), 0.52);
      gl.uniform3f(loc('uAtmosphereColor'), 0.05, 0.3, 0.9);
      gl.uniform1f(loc('uAtmosphereDensity'), 0.32);
      gl.uniform1f(loc('uAmbientLight'), 0.02);
      gl.uniform1f(loc('uSunIntensity'), 2.6);
      gl.uniform2f(loc('sunDirectionXY'), 0.85, 0.35);
      gl.uniform1f(loc('uQuality'), 1);
      return {
        program,
        vao,
        uTime: loc('uTime'),
        uResolution: loc('uResolution')
      };
    })().catch((error) => {
      console.error(error);
      job = null;
      return null;
    });
    return job;
  }

  let pass = null;
  let inspect = false;
  let extra = 0;
  let rect = { left: 0, top: 0, size: 0 };
  window.PlanetPass = {
    get inspecting() { return inspect; },
    toggle() { inspect = !inspect; },
    setInspect(on) { inspect = !!on; },
    leave() { inspect = false; },
    orbit(dx) { extra += dx * 0.012; },
    pick(x, y) {
      return x >= rect.left && x <= rect.left + rect.size && y >= rect.top && y <= rect.top + rect.size;
    },
    attach(gl) {
      return attach(gl).then((value) => {
        pass = value;
        return value;
      });
    },
    draw(gl, x, y, size, time) {
      if (!pass || size < 8) return;
      const canvas = gl.canvas;
      rect = { left: x, top: y, size };
      const dpr = canvas.width / Math.max(1, canvas.clientWidth);
      const px = Math.round(x * dpr);
      const py = Math.round(canvas.height - (y + size) * dpr);
      const ps = Math.max(2, Math.round(size * dpr));
      gl.bindVertexArray(pass.vao);
      gl.useProgram(pass.program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      gl.viewport(px, py, ps, ps);
      gl.uniform1f(pass.uTime, time + extra);
      gl.uniform2f(pass.uResolution, size, size);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disable(gl.BLEND);
    }
  };
}());
