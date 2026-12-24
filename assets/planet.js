/* Earth raymarch by Julien Sulpis, textures NASA Visible Earth. Drawn over the Kerr sky. */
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

  async function start(canvas) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      depth: false
    });
    if (!gl) return null;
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

    const textures = images.map((image, index) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + index);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      return texture;
    });

    const loc = (name) => gl.getUniformLocation(program, name);
    gl.useProgram(program);
    files.forEach((entry, index) => gl.uniform1i(loc(entry[0]), index));
    gl.uniform3f(loc('uPlanetPosition'), 0, 0, -8);
    gl.uniform1f(loc('uPlanetRadius'), 2.35);
    gl.uniform1f(loc('uRotationOffset'), 0.6);
    gl.uniform1f(loc('uBumpStrength'), 0.01);
    gl.uniform1f(loc('uCloudsDensity'), 0.52);
    gl.uniform3f(loc('uAtmosphereColor'), 0.05, 0.3, 0.9);
    gl.uniform1f(loc('uAtmosphereDensity'), 0.32);
    gl.uniform1f(loc('uAmbientLight'), 0.02);
    gl.uniform1f(loc('uSunIntensity'), 2.6);
    gl.uniform2f(loc('sunDirectionXY'), 0.85, 0.35);
    gl.uniform1f(loc('uQuality'), 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    let css = 0;
    let time = 0;
    let last = performance.now();
    let raf = 0;
    let dead = false;
    const uTime = loc('uTime');
    const uResolution = loc('uResolution');

    const draw = (now) => {
      if (dead) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt * 0.45;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const next = Math.max(2, Math.round(css * dpr));
      if (canvas.width !== next) {
        canvas.width = canvas.height = next;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, time);
      gl.uniform2f(uResolution, css || 2, css || 2);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return {
      setBox(x, y, diameter) {
        const size = Math.max(48, diameter * 1.85);
        css = size;
        canvas.style.width = size + 'px';
        canvas.style.height = size + 'px';
        canvas.style.left = (x - size / 2) + 'px';
        canvas.style.top = (y - size / 2) + 'px';
      },
      stop() {
        dead = true;
        cancelAnimationFrame(raf);
        textures.forEach((texture) => gl.deleteTexture(texture));
        gl.deleteProgram(program);
        gl.deleteBuffer(buffer);
        gl.deleteVertexArray(vao);
        canvas.style.display = 'none';
      }
    };
  }

  window.PlanetIntro = {
    start(canvas) {
      return start(canvas).catch((error) => {
        console.error(error);
        return null;
      });
    }
  };
}());
