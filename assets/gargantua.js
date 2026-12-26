"use strict";
var GargantuaIntro = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  // iPhone/iPad: un framebuffer retina completo más el bloom en coma flotante tumba el proceso.
  var XLF_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;

  // procede del módulo intro-mount.ts
  var intro_mount_exports = {};
  __export(intro_mount_exports, {
    look: () => look,
    start: () => start
  });

  // procede del módulo physics/color.ts
  var BLACKBODY_C = [22.748, 26.473, 33.499];
  var BLACKBODY_W = [33.398, 57.022, 172.22];
  var T_MIN = 0.5;
  var LUMA = [0.2126, 0.7152, 0.0722];
  function blackbody(T) {
    return BLACKBODY_C.map((c, i) => BLACKBODY_W[i] / Math.expm1(c / Math.max(T, T_MIN)));
  }
  function luminance(c) {
    return c.reduce((s, v, i) => s + v * LUMA[i], 0);
  }

  // procede del módulo physics/kerr.ts
  var M = 0.5;
  function rPlus(spin) {
    return M * (1 + Math.sqrt(1 - spin * spin));
  }
  function rIsco(spin) {
    const z1 = 1 + Math.cbrt(1 - spin * spin) * (Math.cbrt(1 + spin) + Math.cbrt(1 - spin));
    const z2 = Math.sqrt(3 * spin * spin + z1 * z1);
    return M * (3 + z2 - Math.sqrt((3 - z1) * (3 + z1 + 2 * z2)));
  }
  function iscoEnergyMomentum(spin) {
    const a = spin * M, r = rIsco(spin), sr = Math.sqrt(r), sm = Math.sqrt(M);
    const den = r ** 0.75 * Math.sqrt(r * sr - 3 * M * sr + 2 * a * sm);
    return { E: (r * sr - 2 * M * sr + a * sm) / den, L: sm * (r * r - 2 * a * sm * sr + a * a) / den };
  }
  function minkowskiEta(i, j) {
    if (i !== j) return 0;
    return i === 0 ? -1 : 1;
  }
  function ksMetric(pos, spin) {
    const a = spin * M, a2 = a * a;
    const [Y, Z, X] = pos;
    const b = X * X + Y * Y + Z * Z - a2;
    const r2 = 0.5 * (b + Math.sqrt(b * b + 4 * a2 * Z * Z)), r = Math.sqrt(r2), d = r2 + a2;
    const f = 2 * M * r2 * r / (r2 * r2 + a2 * Z * Z);
    const L = [1, -(r * Y + a * X) / d, -Z / r, -(r * X - a * Y) / d];
    return L.map((li, i) => L.map((lj, j) => minkowskiEta(i, j) + f * li * lj));
  }
  var dot = (g, u, v) => g.reduce((s, row, i) => s + row.reduce((t, gij, j) => t + gij * u[i] * v[j], 0), 0);
  var lower = (g, v) => g.map((row) => row.reduce((s, gij, j) => s + gij * v[j], 0));
  function cameraTetrad(pos, fwd, right, up, spin) {
    const g = ksMetric(pos, spin);
    const U = [1 / Math.sqrt(-g[0][0]), 0, 0, 0];
    const legs = [];
    for (const v of [fwd, right, up]) {
      let e = [0, ...v];
      for (const b of [U, ...legs]) {
        const c = dot(g, e, b) / dot(g, b, b);
        e = e.map((x, i) => x - c * b[i]);
      }
      const n = Math.sqrt(dot(g, e, e));
      legs.push(e.map((x) => x / n));
    }
    const Ul = lower(g, U);
    const spatial = (v) => [v[1], v[2], v[3]];
    const [f, r, u] = legs.map((e) => spatial(lower(g, e)));
    return { pos, pt: Ul[0], u: spatial(Ul).map((x) => -x), fwd: f, right: r, up: u };
  }

  // procede del módulo physics/disk.ts
  var T_UNIT = 2;
  var DISK_BRIGHTNESS = 4.5;
  function pageThorne(spin) {
    const th = Math.acos(spin);
    const roots = [2 * Math.cos((th - Math.PI) / 3), 2 * Math.cos((th + Math.PI) / 3), -2 * Math.cos(th / 3)];
    const coefs = roots.map((xi, i) => {
      const [xj, xk] = roots.filter((_, k) => k !== i);
      return 3 * (xi - spin) ** 2 / (xi * (xi - xj) * (xi - xk));
    });
    return { x0: Math.sqrt(rIsco(spin) / M), roots, coefs };
  }
  function pageThorneFlux(r, spin, pt = pageThorne(spin)) {
    const x = Math.sqrt(r / M), { x0, roots, coefs } = pt;
    if (x <= x0) return 0;
    let b = x - x0 - 1.5 * spin * Math.log(x / x0);
    roots.forEach((xi, i) => {
      b -= coefs[i] * Math.log((x - xi) / (x0 - xi));
    });
    return b / (x ** 4 * (x ** 3 - 3 * x + 2 * spin));
  }
  function keplerOmega(r, spin) {
    return Math.sqrt(M) / (r ** 1.5 + spin * M * Math.sqrt(M));
  }
  function dopplerMax(r, spin) {
    const a = spin * M, sm = Math.sqrt(M);
    const delta = r * r - 2 * M * r + a * a, A = (r * r + a * a) ** 2 - a * a * delta;
    const alpha = Math.sqrt(delta * r * r / A), omega = 2 * M * a * r / A, varpi = Math.sqrt(A) / r;
    const ut = (r ** 1.5 + a * sm) / (r ** 0.75 * Math.sqrt(r ** 1.5 - 3 * M * Math.sqrt(r) + 2 * a * sm));
    return 1 / (ut * (1 - keplerOmega(r, spin) * varpi / (alpha + varpi * omega)));
  }
  function fluxPeak(spin) {
    const pt = pageThorne(spin), k = (Math.sqrt(5) - 1) / 2;
    let lo = rIsco(spin), hi = 4 * lo;
    for (let i = 0; i < 60; i++) {
      const a = hi - k * (hi - lo), b = lo + k * (hi - lo);
      if (pageThorneFlux(a, spin, pt) > pageThorneFlux(b, spin, pt)) hi = b;
      else lo = a;
    }
    const r = (lo + hi) / 2;
    return { r, F: pageThorneFlux(r, spin, pt) };
  }
  var schwarzschildPeak = fluxPeak(0).F;
  function diskParams(spin, diskTemp) {
    const peak = fluxPeak(spin);
    const tPeak = diskTemp * T_UNIT * (peak.F / schwarzschildPeak) ** 0.25;
    const { E, L } = iscoEnergyMomentum(spin);
    return {
      pt: pageThorne(spin),
      fluxPeak: peak.F,
      tPeak,
      // Exposición del disco medida en el gas más brillante posible: el de T máxima visto con el máximo
      // Doppler de su órbita. Así diskTemp y el giro cambian el color sin hundir o quemar la imagen (en
      // el visible el brillo va como exp(-C / T)) y la radiancia cabe en RGBA16F a cualquier temperatura
      unit: DISK_BRIGHTNESS / luminance(blackbody(tPeak * dopplerMax(peak.r, spin))),
      // Ventana del mapa de flujo: los remolinos MRI viven ~media órbita; se toma la del radio de pico,
      // que domina la imagen. Una ventana unica para todo r mantiene acotada la cizalla de la textura
      flowPeriod: Math.PI / keplerOmega(peak.r, spin),
      iscoE: E,
      iscoL: L
    };
  }

  // procede del módulo shaders/common.ts
  var header = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
`;
  var fullscreenVertex = `${header}
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;
  var ign = `
float ign(vec2 pixel){
  return fract(52.9829189 * fract(dot(floor(pixel), vec2(0.06711056, 0.00583715))));
}
`;
  var hash = `
vec4 hash4(uvec4 v){
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return vec4(v >> 8u) / 16777216.0;
}
`;
  var sceneUniforms = `
uniform vec2 uRes;
uniform vec2 uJitter;
uniform vec2 uLook;
uniform float uHistoryWeight;
uniform float uFrame;
// Camara: observador estatico. uCamFwd/Right/Up son las patas espaciales de su tetrada ortonormal
// bajadas con la metrica (componentes covariantes espaciales) y uCamU = -U_i: el rayo del pixel de
// direccion unitaria n en la tetrada tiene p = uCamU + n_i. uPt = U_t = p_t (ver kerr.ts)
uniform vec3 uCamPos;
uniform vec3 uCamFwd;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamU;
uniform float uPt;
uniform float uFov;
uniform float uStars;
uniform float uSpin;
uniform float uRPlus;
uniform float uRIsco;
uniform float uAccretionDisk;

const float PI = 3.14159265;
const int MAX_STEPS = 1000;
const float DISK_OUT = 13.0;
`;

  // procede del módulo shaders/post.ts
  var BLOOM_LEVELS = 6;
  var bloomDownFragment = `${header}
uniform sampler2D uSrc;
uniform sampler2D uStarSrc;
uniform float uStarScale;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 fragColor;

vec3 tap(float x, float y){
  vec2 uv = vUv + uTexel * vec2(x, y);
  vec3 c = texture(uSrc, uv).rgb;
  if(uStarScale > 0.0) c += uStarScale * texture(uStarSrc, uv).rgb;
  return c;
}

void main(){
  vec3 c = tap(0.0, 0.0) * 0.125;
  c += (tap(-2.0, 2.0) + tap(2.0, 2.0) + tap(-2.0, -2.0) + tap(2.0, -2.0)) * 0.03125;
  c += (tap(0.0, 2.0) + tap(-2.0, 0.0) + tap(2.0, 0.0) + tap(0.0, -2.0)) * 0.0625;
  c += (tap(-1.0, 1.0) + tap(1.0, 1.0) + tap(-1.0, -1.0) + tap(1.0, -1.0)) * 0.125;
  fragColor = vec4(c, 1.0);
}
`;
  var tent = `
vec3 tent(sampler2D src, vec2 uv, vec2 texel){
  vec3 c = texture(src, uv).rgb * 4.0;
  c += (texture(src, uv + vec2(texel.x, 0.0)).rgb + texture(src, uv - vec2(texel.x, 0.0)).rgb
      + texture(src, uv + vec2(0.0, texel.y)).rgb + texture(src, uv - vec2(0.0, texel.y)).rgb) * 2.0;
  c += texture(src, uv + texel).rgb + texture(src, uv - texel).rgb
     + texture(src, uv + vec2(texel.x, -texel.y)).rgb + texture(src, uv + vec2(-texel.x, texel.y)).rgb;
  return c / 16.0;
}
`;
  var bloomUpFragment = `${header}
uniform sampler2D uSrc;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 fragColor;
${tent}
void main(){
  fragColor = vec4(tent(uSrc, vUv, uTexel), 1.0);
}
`;
  var compositeFragment = `${header}
uniform sampler2D uScene;
uniform sampler2D uStarLayer;
uniform sampler2D uBloom;
uniform vec2 uBloomTexel;
uniform float uStarScale;
uniform float uScatter;
uniform float uExposure;
uniform float uFov;
uniform float uAspect;
uniform float uFrame;
in vec2 vUv;
out vec4 fragColor;
${tent}
${ign}

// AgX minimo (Troy Sobotka; ajuste polinomico de B. Wrensch): desatura las altas luces hacia
// el blanco en vez de saturarlas por canal como ACES
const mat3 AGX_IN = mat3(
  0.842479062253094, 0.0423282422610123, 0.0423756549057051,
  0.0784335999999992, 0.878468636469772, 0.0784336,
  0.0792237451477643, 0.0791661274605434, 0.879142973793104);
const mat3 AGX_OUT = mat3(
  1.19687900512017, -0.0528968517574562, -0.0529716355144438,
  -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
  -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
const float AGX_MIN_EV = -12.47393;
const float AGX_MAX_EV = 4.026069;
// Saturacion y contraste del look tras el revelado: al aplicar AGX_OUT en lineal (donde es la
// inversa exacta de AGX_IN) se elimina la contaminacion cruzada marron en sombras y medios tonos,
// manteniendo la desaturacion suave hacia blanco puro en el nucleo con beaming Doppler
const float AGX_CONTRAST = 1.15;
const float AGX_SATURATION = 1.42;

// Devuelve sRGB lineal en [0, 1]
vec3 agx(vec3 c){
  // Compresion suave de hombro por luminancia antes de AGX_IN: preserva intacta la cromaticidad
  // del cuerpo negro y evita recortar a blanco plano el anillo de fotones y el pico Doppler
  float y = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-10);
  c *= (1.0 + y / 65.0) / (1.0 + y / 15.0);
  c = AGX_IN * c;
  c = clamp(log2(max(c, 1e-10)), AGX_MIN_EV, AGX_MAX_EV);
  c = (c - AGX_MIN_EV) / (AGX_MAX_EV - AGX_MIN_EV);
  vec3 c2 = c * c;
  vec3 c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  c = pow(max(c, 0.0), vec3(AGX_CONTRAST * 2.2));
  c = clamp(AGX_OUT * c, 0.0, 1.0);
  // Compensacion psicovisual de Bezold-Brucke en tonos calidos (R > G): evita que el amarillo
  // oscuro se perciba como marron-oliva en el lado recesivo, virandolo a ambar/naranja/rubi ardiente
  // sin alterar las altas luces blancas (c -> 1) ni las estrellas azules (B >= R)
  float warm = clamp((c.r - c.b) / max(c.r, 1e-4), 0.0, 1.0);
  c = mix(c, pow(c, vec3(1.0, 1.16, 1.32)), 0.75 * warm);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return max(l + AGX_SATURATION * (c - l), 0.0);
}

vec3 srgbEncode(vec3 c){
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main(){
  vec3 scene = texture(uScene, vUv).rgb;
  vec3 bloom = tent(uBloom, vUv, uBloomTexel) / ${BLOOM_LEVELS.toFixed(1)};
  vec3 stars = uStarScale * texture(uStarLayer, vUv).rgb;
  // Conservacion exacta de energia: el porcentaje dispersado (uScatter) de escena y estrellas viene en bloom
  vec3 c = mix(scene + stars, bloom, uScatter);

  // Vineteo natural cos^4 del angulo real de cada rayo (mismo mapeo que el raymarch), en lineal
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float cos2 = uFov * uFov / (uFov * uFov + dot(p, p));
  c *= uExposure * cos2 * cos2;

  c = srgbEncode(clamp(agx(c), 0.0, 1.0));
  // Dither de +-0.5 LSB: rompe el bandeado de 8 bits en los degradados oscuros del cielo
  c += (ign(gl_FragCoord.xy + 5.588238 * uFrame) - 0.5) / 255.0;
  fragColor = vec4(c, 1.0);
}
`;

  // procede del módulo shaders/color.ts
  var vec3 = (v) => `vec3(${v.join(", ")})`;
  var color = `
const vec3 LUMA = ${vec3(LUMA)};
vec3 blackbody(float T){
  return ${vec3(BLACKBODY_W)} / (exp(${vec3(BLACKBODY_C)} / max(T, ${T_MIN.toFixed(1)})) - 1.0);
}
`;

  // procede del módulo shaders/background.ts
  var skyCubemapFragment = `${header}
uniform float uFace;
in vec2 vUv;
out vec4 fragColor;
${hash}
${color}

const float GALAXY_RADIANCE = 0.014;
const vec3 GALAXY_AXIS = vec3(0.7793, -0.5612, 0.2787);
const vec3 GALAXY_X = vec3(0.4106, 0.8188, 0.4012);
const vec3 GALAXY_Z = vec3(-0.4733, -0.1222, 0.8724);
const float GALAXY_T = 6.8;

vec3 restTint(float T){
  vec3 bb = blackbody(T) / dot(blackbody(T), LUMA);
  return mix(vec3(1.0), bb, 0.78);
}

float hashNoise(vec3 p){
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  uvec3 b = uvec3(ivec3(i) + 32768);
  float c000 = hash4(uvec4(b, 1u)).x;
  float c100 = hash4(uvec4(b + uvec3(1u, 0u, 0u), 1u)).x;
  float c010 = hash4(uvec4(b + uvec3(0u, 1u, 0u), 1u)).x;
  float c110 = hash4(uvec4(b + uvec3(1u, 1u, 0u), 1u)).x;
  float c001 = hash4(uvec4(b + uvec3(0u, 0u, 1u), 1u)).x;
  float c101 = hash4(uvec4(b + uvec3(1u, 0u, 1u), 1u)).x;
  float c011 = hash4(uvec4(b + uvec3(0u, 1u, 1u), 1u)).x;
  float c111 = hash4(uvec4(b + uvec3(1u, 1u, 1u), 1u)).x;
  float c00 = mix(c000, c100, u.x), c10 = mix(c010, c110, u.x);
  float c01 = mix(c001, c101, u.x), c11 = mix(c011, c111, u.x);
  return mix(mix(c00, c10, u.y), mix(c01, c11, u.y), u.z);
}

float skyFbm(vec3 p, int octaves, float gain){
  float v = 0.0, total = 0.0, a = 1.0;
  for(int i = 0; i < octaves; i++){
    v += a * (hashNoise(p) - 0.5);
    total += a * a;
    p = p * 2.03 + vec3(1.7, 2.3, 1.1);
    a *= gain;
  }
  return v * inversesqrt(total) / 0.235;
}

vec3 cubeDir(int face, vec2 uv){
  if(face == 0) return normalize(vec3(1.0, -uv.y, -uv.x));
  if(face == 1) return normalize(vec3(-1.0, -uv.y, uv.x));
  if(face == 2) return normalize(vec3(uv.x, 1.0, uv.y));
  if(face == 3) return normalize(vec3(uv.x, -1.0, -uv.y));
  if(face == 4) return normalize(vec3(uv.x, -uv.y, 1.0));
  return normalize(vec3(-uv.x, -uv.y, -1.0));
}

void main(){
  vec3 d = cubeDir(int(uFace + 0.5), vUv * 2.0 - 1.0);
  float lat = dot(d, GALAXY_AXIS);
  float lon = atan(dot(d, GALAXY_Z), dot(d, GALAXY_X));
  float center = max(dot(d, GALAXY_X), 0.0);

  // Geometria galactica: bulbo central, disco fino estelar y halo oscuro para contraste de espacio profundo
  float bulge = 1.05 * exp(-3.4 * (1.0 - center) - 9.0 * lat * lat);
  float thinDisk = exp(-26.0 * lat * lat);
  float thickDisk = 0.18 * exp(-5.5 * lat * lat);
  float band = thinDisk + thickDisk;
  float corePlane = exp(-72.0 * lat * lat);

  // Warp de dominio 3D (horneado una sola vez al inicio): evita manchas de baja frecuencia bajo lente
  vec3 warp = vec3(
    skyFbm(d * 6.0 + vec3(0.5, 1.2, 2.7), 4, 0.55),
    skyFbm(d * 6.0 + vec3(4.1, 2.8, 0.9), 4, 0.55),
    skyFbm(d * 6.0 + vec3(1.9, 5.3, 3.4), 4, 0.55)
  );
  vec3 dw = d + 0.11 * warp;

  // Nubes estelares no resueltas y brazos espirales de alta definición
  float clouds = 0.55 + 0.48 * smoothstep(-1.1, 1.2, skyFbm(dw * 11.5 + vec3(0.4, 1.3, 2.1), 7, 0.56));
  float fineStars = 0.76 + 0.36 * smoothstep(-0.9, 1.2, skyFbm(dw * 32.0 + vec3(5.2, 1.9, 3.4), 5, 0.55));

  // Filamentos finos de polvo molecular con extincion selectiva CCM89
  float dust1 = skyFbm(dw * 14.0, 7, 0.56);
  float dust2 = skyFbm(dw * 31.0 + vec3(1.7, 3.2, 0.5), 6, 0.54);
  float ridgeDust = 1.0 - abs(skyFbm(dw * 21.0 + vec3(3.1, 0.7, 4.8), 5, 0.56));
  float dustTau = (0.08 + 1.45 * corePlane + 0.28 * thinDisk)
    * smoothstep(-0.18, 0.90, 0.68 * dust1 + 0.45 * dust2 + 0.42 * (ridgeDust - 0.62));
  vec3 extinction = exp(-dustTau * vec3(0.72, 0.98, 1.32));
  vec3 nearVeil = exp(-0.22 * dustTau * vec3(0.76, 0.98, 1.26));
  float clear = dot(extinction, LUMA);

  // Capa lejana (bulbo marfil + brazos estelares azul-plata) + velo cercano
  vec3 farLight = (bulge * restTint(5.2) + band * clouds * restTint(GALAXY_T)) * fineStars * extinction;
  vec3 armBlue = 0.34 * thinDisk * smoothstep(0.08, 1.05, clouds * fineStars - 0.30) * extinction * restTint(12.5);
  vec3 nearLight = 0.14 * (0.70 * thinDisk + thickDisk) * fineStars * nearVeil * restTint(7.4);

  // Regiones H II ionizadas (emisión Balmer H-alfa/H-beta + [O III]) y nebulosas de reflexión OB
  float h2Knots = corePlane * smoothstep(0.38, 0.92, skyFbm(dw * 20.0 + vec3(4.1, 0.8, 2.9), 6, 0.56));
  float o3Mix = smoothstep(-0.3, 0.6, skyFbm(dw * 28.0 + vec3(8.3, 2.4, 6.1), 4, 0.55));
  vec3 hAlpha = mix(vec3(1.0, 0.22, 0.42), vec3(0.20, 0.78, 0.94), 0.38 * o3Mix);
  vec3 emissionNeb = 0.32 * h2Knots * mix(nearVeil, extinction, 0.55) * hAlpha;

  float reflField = thinDisk * smoothstep(0.18, 0.86, skyFbm(dw * 14.5 + vec3(2.2, 6.4, 1.5), 5, 0.55));
  vec3 reflectionNeb = 0.24 * reflField * (0.5 + 0.5 * sin(lon * 2.0 + dust1)) * nearVeil * restTint(16.5);

  vec3 radiance = GALAXY_RADIANCE * (farLight + armBlue + nearLight + emissionNeb + reflectionNeb);
  float starBoost = clamp((band + 0.45 * bulge) * (0.30 + 0.70 * clear), 0.0, 1.6);
  fragColor = vec4(max(radiance, 0.0), starBoost);
}
`;
  var background = `
uniform samplerCube uSkyCube;

// Anchura de la PSF del sensor en pixeles (>= 0.60 cumple Nyquist sin parpadeo en rotacion) y escala
// angular efectiva de regularizacion de caustica en radianes (forma arcos finos de Einstein en det J -> 0)
const float STAR_PSF = 0.60;
const float STAR_CAUSTIC = 4.2e-5;

const int STAR_TIER0_CELLS = 32;
const int STAR_TIER1_CELLS = 340;
const float STAR_FLUX_SPLIT = 1.5e-6;
const float STAR_FLUX_MIN = 8.5e-9;
const float STAR_FLUX_MAX = 4.8e-4;
const float GALAXY_BASE_T = 5.8;

// Corrimiento al azul gravitatorio del observador estatico (g = -1/uPt): conserva intacta la ganancia
// bolometrica relativista dot(bb, LUMA) ~ g^4 al ajustar la pureza cromatica para AgX
vec3 skyBlackbody(float T){
  vec3 bb = blackbody(-T / uPt) / dot(blackbody(T), LUMA);
  float luma = dot(bb, LUMA);
  return mix(vec3(luma), bb, 0.78);
}

vec2 octEncode(vec3 d){
  d /= abs(d.x) + abs(d.y) + abs(d.z);
  return d.z >= 0.0 ? d.xy : (1.0 - abs(d.yx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.y >= 0.0 ? 1.0 : -1.0);
}

vec3 octDecode(vec2 e, out float jacobian){
  vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if(v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * vec2(v.x >= 0.0 ? 1.0 : -1.0, v.y >= 0.0 ? 1.0 : -1.0);
  // Jacobiano exacto de angulo solido del octaedro proyectado a S^2, normalizado a <= 1 en el centro de cara
  jacobian = 0.19245 * pow(dot(v, v), -1.5);
  return normalize(v);
}

// Envoltura por reflexion especular en los pliegues del octaedro (N par): continuidad 100 % sin costuras
ivec2 octWrap(ivec2 c, int n){
  if(c.x < 0){ c.x = -1 - c.x; c.y = n - 1 - c.y; }
  else if(c.x >= n){ c.x = 2 * n - 1 - c.x; c.y = n - 1 - c.y; }
  if(c.y < 0){ c.y = -1 - c.y; c.x = n - 1 - c.x; }
  else if(c.y >= n){ c.y = 2 * n - 1 - c.y; c.x = n - 1 - c.x; }
  return clamp(c, ivec2(0), ivec2(n - 1));
}

// Evalua un nivel jerarquico de estrellas mediante convolucion eliptica EWA en el plano tangente (e1, e2)
vec3 starTier(
  vec3 d0,
  vec3 e1,
  vec3 e2,
  vec2 r1,
  vec2 r2,
  vec3 cov,
  float detCov,
  float sMax,
  int nCells,
  uint tier,
  float density
){
  float fade = 1.0 - smoothstep(0.65, 1.30, sMax * float(nCells));
  if(fade <= 0.0) return vec3(0.0);

  float nf = float(nCells);
  ivec2 baseCell = ivec2(floor((octEncode(d0) * 0.5 + 0.5) * nf));
  float invTwoPiSqrtD = fade / (2.0 * PI * sqrt(detCov));
  float psf2 = STAR_PSF * STAR_PSF;
  vec3 sum = vec3(0.0);

  for(int j = -1; j <= 1; j++){
    for(int i = -1; i <= 1; i++){
      ivec2 cw = octWrap(baseCell + ivec2(i, j), nCells);
      vec4 h = hash4(uvec4(uvec2(cw), tier, 7u));
      float octJ;
      vec3 sDir = octDecode((vec2(cw) + h.xy) / nf * 2.0 - 1.0, octJ);
      float keep = min(0.96, density * octJ);
      if(h.z >= keep || dot(sDir, d0) < 0.85) continue;

      // Desplazamiento angular verdadero en radianes sobre el plano tangente ortogonal a d0
      vec2 delta = vec2(dot(sDir, e1), dot(sDir, e2));
      vec2 invS = vec2(cov.z * delta.x - cov.y * delta.y, cov.x * delta.y - cov.y * delta.x) / detCov;
      float d2 = dot(delta, invS);
      if(d2 > 52.0 && tier == 1u) continue;

      float u = max(h.z / keep, 1e-12);
      float F = tier == 0u
        ? min(STAR_FLUX_SPLIT * pow(u, -0.78), STAR_FLUX_MAX)
        : min(STAR_FLUX_MIN * pow(u, -0.74), STAR_FLUX_SPLIT);

      float core = exp(-0.5 * d2);
      float halo = 0.0;
      if(tier == 0u){
        // Coordenada de pantalla regularizada (exacta fuera de caustica y acotada en det J = 0)
        vec2 qPx = psf2 * (r1 * invS.x + r2 * invS.y);
        float rPx = length(qPx);
        if(rPx > 16.0 && d2 > 44.0) continue;
        float bright = smoothstep(2.2e-6, 3.5e-5, F);
        float spike = exp(-abs(qPx.x) * 1.75 - abs(qPx.y) * 0.28) + exp(-abs(qPx.y) * 1.75 - abs(qPx.x) * 0.28);
        halo = 0.055 * exp(-0.95 * sqrt(d2 * psf2)) + bright * 0.048 * spike;
      }

      float k = core + halo;
      if(k < 1e-4) continue;

      // Distribución espectral HR realista:
      // - Nivel 0 (brillantes): bimodal entre gigantes K/M ámbar-rojas (3.2-4.8 kK) y OB/A azules (8.5-27 kK)
      // - Nivel 1 (campo): secuencia principal ponderada por IMF de Kroupa (enanas calidas 2.9-10.5 kK)
      float T = tier == 0u
        ? (h.w < 0.34 ? 3.2 + 1.6 * (h.w / 0.34) : 8.2 * pow(3.3, pow((h.w - 0.34) / 0.66, 0.85)))
        : 2.9 * pow(3.8, pow(h.w, 1.35));
      vec3 tint = skyBlackbody(T);
      float whiteCore = tier == 0u ? 0.55 * smoothstep(4.0e-6, 6.0e-5, F) * core : 0.0;
      sum += mix(tint, vec3(dot(tint, LUMA)), whiteCore) * (F * k);
    }
  }
  return sum * invTwoPiSqrtD;
}

vec3 stars(vec3 d, vec3 ddx, vec3 ddy, float galBoost){
  // Centro exacto del pixel sin el desplazamiento subpixel de Halton: evita vibracion en reposo
  vec3 d0 = normalize(d - ddx * uJitter.x - ddy * uJitter.y);
  vec3 up = abs(d0.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 e1 = normalize(cross(up, d0));
  vec3 e2 = cross(d0, e1);

  // Jacobiano celeste J_Omega del pixel en radianes sobre el plano tangente: |det J_Omega| = Omega_sky
  vec2 r1 = vec2(dot(e1, ddx), dot(e1, ddy));
  vec2 r2 = vec2(dot(e2, ddx), dot(e2, ddy));
  float psf2 = STAR_PSF * STAR_PSF;
  float src2 = STAR_CAUSTIC * STAR_CAUSTIC;

  // Matriz de covarianza EWA Sigma_sky = sigma_src^2 I + sigma_psf^2 J_Omega J_Omega^T
  vec3 cov = vec3(
    src2 + psf2 * dot(r1, r1),
    psf2 * dot(r1, r2),
    src2 + psf2 * dot(r2, r2)
  );
  float detCov = max(cov.x * cov.z - cov.y * cov.y, 1e-26);
  float sMax = max(length(r1), length(r2));

  vec3 s0 = starTier(d0, e1, e2, r1, r2, cov, detCov, sMax, STAR_TIER0_CELLS, 0u, 0.52 + 0.58 * galBoost);
  vec3 s1 = starTier(d0, e1, e2, r1, r2, cov, detCov, sMax, STAR_TIER1_CELLS, 1u, 1.05 + 1.15 * galBoost);
  return s0 + s1;
}

vec3 background(vec3 d, vec3 ddx, vec3 ddy, out vec3 starLight){
  // 1 sola lectura anisotropica hardware: filtra sin aliasing la Via Lactea incluso en los subanillos n=1,2
  vec4 sky = textureGrad(uSkyCube, d, ddx, ddy);
  vec3 restGal = mix(vec3(1.0), blackbody(GALAXY_BASE_T) / dot(blackbody(GALAXY_BASE_T), LUMA), 0.78);
  vec3 blueShift = skyBlackbody(GALAXY_BASE_T) / max(restGal, vec3(1e-4));

  starLight = uStars * stars(d, ddx, ddy, sky.a);
  return uStars * sky.rgb * blueShift;
}
`;

  // procede del módulo shaders/disk.ts
  var disk = `
uniform vec2 uIscoEL;     // E y L especificos de la orbita del ISCO: los conserva el gas que cae
uniform vec3 uNtRoots;    // Page-Thorne: raices x_i de x^3 - 3x + 2a
uniform vec3 uNtCoefs;    // Page-Thorne: c_i = 3 (x_i - a)^2 / (x_i (x_i - x_j)(x_i - x_k))
uniform float uFluxPeak;  // flujo maximo (mismas unidades que pageThorneFlux)
uniform float uTPeak;     // temperatura efectiva maxima, kK
uniform float uDiskUnit;  // unidades de radiancia del disco (ver physics/disk.ts)
uniform float uFlowPeriod;// ventana base de media orbita en r_peak, r_s / c
uniform vec2 uLayerPhase; // fase de cada capa del mapa de flujo en [0, 1) (reloj en CPU, doble precision)
uniform vec2 uLayerEpoch; // numero de siembra de cada capa (entero modulo 65536)

// Profundidad optica vertical base del disco en el anillo interno: mantiene el disco opticamente
// grueso hasta el borde exterior y conserva lenguas espirales en la caida al ISCO
const float DISK_TAU = 9.0;
// Velocidad radial transonica de entrada al ISCO (~ c_s en discos magnetizados GRMHD): produce
// lenguas espirales semitransparentes visibles entre r_ISCO y el horizonte r+
const float ISCO_INFLOW = 0.015;
// Dispersion de ln(densidad) y ln(disipacion) de la turbulencia MRI: filamentos de choque MHD
// definidos y canales entre brazos con profundidad volumetrica real
const vec2 TURBULENCE = vec2(0.84, 0.56);
// Celdas base por vuelta: multiplo exacto de NOISE_SIZE.x (64), azimut 100 % sin costura
const float GAS_CELLS = 256.0;
// Celdas radiales por unidad de sqrt(r): mantiene el espesor fino de los filamentos hasta el borde
const float GAS_RADIAL = 22.0;
// Demagnificacion de Lyapunov por medio giro en la esfera de fotones para el LOD de anillos n>=1
const float LENS_DEMAG = 6.0;
// Peso relativo de la segunda cascada de filamentos finos
const float CASCADE_GAIN = 0.56;
// Sesgo de la huella del LOD: el jitter subpixel acumulado en la historia supermuestrea
const float LOD_BIAS = 0.45;

// Escala de altura volumetrica con flaring suave (H/r ~ 0.022 * r^0.10): cuerpo 3D visible
// estilo Interstellar, estrechamiento limpio en el borde exterior y adelgazamiento hacia r+
float diskHeight(float r){
  float flare = pow(max(r / uRIsco, 1.0), 0.10);
  float outerTaper = mix(0.45, 1.0, smoothstep(DISK_OUT, 0.78 * DISK_OUT, r));
  return 0.022 * r * flare * outerTaper * sqrt(max(0.0, (r - uRPlus) / r));
}

// 4-velocidad del gas (u^t, u^r, u^phi) en Boyer-Lindquist. Fuera del ISCO, orbita circular prograda
// exacta; dentro, geodesica que cae conservando E y L del ISCO: (u^r)^2 = (1 - E^2)(r_isco/r - 1)^3
vec3 gasVelocity(float r){
  float a = spinA(), sm = sqrt(0.5);
  if(r >= uRIsco){
    float r32 = r * sqrt(r);
    float ut = (r32 + a * sm) / sqrt(r32 * (r32 - 1.5 * sqrt(r) + 2.0 * a * sm));
    return vec3(ut, 0.0, sm / (r32 + a * sm) * ut);
  }
  float E = uIscoEL.x, L = uIscoEL.y, delta = max(r * r - r + a * a, 1e-6);
  float ur = -sqrt((1.0 - E * E) * pow(uRIsco / r - 1.0, 3.0));
  float uphi = (L * (1.0 - 1.0 / r) + a * E / r) / delta;
  float ut = ((r * r + a * a + a * a / r) * E - a * L / r) / delta;
  return vec3(ut, ur, uphi);
}

// Flujo de Page-Thorne (ver physics/disk.ts) en x = sqrt(r / M)
float pageThorneFlux(float r){
  float x = sqrt(2.0 * r), x0 = sqrt(2.0 * uRIsco);
  float b = x - x0 - 1.5 * uSpin * log(x / x0) - dot(uNtCoefs, log((x - uNtRoots) / (x0 - uNtRoots)));
  return max(b, 0.0) / (x * x * x * x * (x * x * x - 3.0 * x + 2.0 * uSpin));
}

// Temperatura efectiva continua a traves del ISCO: incluye el par magnetico interno no nulo de
// Agol y Krolik (2000) y enfriamiento radial que despliega el espectro blanco-oro-naranja-carmesi
float diskTeff(float r, float d){
  if(r >= uRIsco){
    float fNorm = pageThorneFlux(r) / uFluxPeak + 0.065 * pow(uRIsco / r, 3.1) + 0.012 * pow(uRIsco / r, 1.35);
    return uTPeak * pow(d * fNorm, 0.225) * 0.99;
  }
  float u = clamp((r - uRPlus) / max(uRIsco - uRPlus, 1e-3), 0.0, 1.0);
  float plunge = (0.18 + 0.82 * u * u * (3.0 - 2.0 * u)) * exp(-1.10 * (1.0 - u));
  return uTPeak * pow(d * 0.077, 0.225) * 0.99 * plunge;
}

// Profundidad optica vertical en r: perfil compacto y denso hasta el borde exterior para evitar
// que la periferia se disuelva en gas difuso
float diskColumn(float r, float ur){
  float edge = smoothstep(DISK_OUT, 0.86 * DISK_OUT, r);
  float radial = pow(uRIsco / max(r, uRIsco), 0.65);
  return DISK_TAU * edge * radial / (1.0 + r * abs(ur) / (uRIsco * ISCO_INFLOW));
}

// Turbulencia MRI en 2 cascadas:
// - Coordenada radial en sqrt(r) y espiral apretada (~8-12 grados) para formar filamentos
//   conc\xE9ntricos tipo Interstellar hasta el borde exterior sin brazos de galaxia
// - Rotacion diferencial casi kepleriana (omega^0.78) y caida radial solo cerca/dentro del ISCO
// - Estructura 3D vertical marcada (q.z ~ 3.6 y/H) con nubes frias absorbentes en altura
vec2 gasFields(vec3 x, float r, float H, float omega, float fp){
  float sr = sqrt(r);
  vec3 q = vec3(atan(x.x, x.z) * GAS_CELLS / (2.0 * PI), sr * GAS_RADIAL, 3.6 * x.y / H);
  // Espiral apretada tipo Kepler/MRI (~8-12 grados de angulo de paso en el disco principal)
  float spiral = 9.0;
  q.x += spiral * q.y;
  float shear = 0.5 * spiral * GAS_RADIAL * sr;
  if(r < uRIsco){
    float span = max(uRIsco - uRPlus, 0.08);
    float u = (uRIsco - r) / span;
    q.x -= 1.4 * u * u / (u + 0.20) * GAS_CELLS / (2.0 * PI);
    shear += 1.4 * u * (u + 0.40) / ((u + 0.20) * (u + 0.20)) * r / span * GAS_CELLS / (2.0 * PI);
  }

  float normCasc = inversesqrt(1.0 + CASCADE_GAIN * CASCADE_GAIN);
  float omegaPeak = PI / uFlowPeriod;
  // Velocidad angular diferencial cercana a la kepleriana: nucleo rapido, borde exterior sereno
  float omegaPat = omegaPeak * pow(max(omega / omegaPeak, 1e-3), 0.78);
  float flowSpan = 0.55 * uFlowPeriod * GAS_CELLS / (2.0 * PI);
  float inflow = smoothstep(1.20 * uRIsco, uRPlus, r);
  float fp0 = LOD_BIAS * fp * length(vec2(0.5 * GAS_CELLS / (2.0 * PI), shear)) / r;
  float hLayer = smoothstep(0.45, 1.75, abs(x.y) / H);
  vec2 sum = vec2(0.0);
  float w2 = 0.0, kept = 0.0;

  for(int i = 0; i < 2; i++){
    float f = uLayerPhase[i];
    float w = 1.0 - abs(2.0 * f - 1.0);
    float layerShear = shear + 1.17 * (f - 0.35) * omegaPat * flowSpan;
    float fp1 = 4.0 * fp0 * sqrt(1.0 + 6.0e-5 * layerShear * layerShear);
    float w1 = 1.0 - smoothstep(4.5, 11.0, fp1);
    float v0 = 1.0 / (1.0 + 0.05 * fp0 * fp0);
    float v1 = (w1 * w1) / (1.0 + 0.05 * fp1 * fp1);
    kept += w * w * (v0 + CASCADE_GAIN * CASCADE_GAIN * v1) / (1.0 + CASCADE_GAIN * CASCADE_GAIN);

    vec3 seed = hash4(uvec4(uint(uLayerEpoch[i]), uint(i), 0u, 0u)).xyz * NOISE_SIZE;
    // floor(seed.x / 4) * 4 conserva la periodicidad exacta en 0.25 * qi.x (64) y 0.5 * qi.x (128)
    vec3 qi = q + vec3(floor(seed.x * 0.25) * 4.0, seed.yz);
    qi.x -= (f - 0.35) * omegaPat * flowSpan;
    qi.y += (f - 0.35) * (0.12 + 1.8 * inflow);

    // 1 sola lectura macro (0.25 * 256 = 64 = NOISE_SIZE.x, 100 % sin costura en azimut):
    // warp 3D suave para ondular filamentos y capas verticales sin crear brazos de galaxia
    vec4 macro = turbulence(qi * vec3(0.25, 0.90, 0.65), fp0 * 0.35);
    vec3 qw = qi + vec3(macro.wx * vec2(2.6, 0.75), macro.z * 0.90);

    vec3 c0 = turbulence(qw * vec3(0.5, 1.25, 1.0), fp0 * 0.65).xyz;
    if(w1 > 0.0){
      vec3 c1 = turbulence(qw * vec3(2.0, 4.0, 3.0) + vec3(0.0, 19.3, 7.1), fp1 * 0.55).xyz;
      c0 += (CASCADE_GAIN * w1) * c1;
    }
    c0 *= normCasc;

    // c0.x = rho, c0.y = diss, c0.z = ridge (filamentos de choque MHD densos e incandescentes).
    // En el plano medio (hLayer=0) la densidad y la temperatura se refuerzan; en las capas altas
    // (hLayer=1) las nubes densas se enfrian y crean vetas de absorcion volumetrica 3D
    vec2 g = vec2(
      0.72 * c0.x + 0.56 * c0.z + 0.16 * macro.z,
      0.62 * c0.y + 0.78 * c0.z + mix(0.32, -0.45, hLayer) * c0.x
    );
    sum += w * g;
    w2 += w * w;
  }
  float totalVar = min(kept / w2 + 0.22, 1.15);
  return exp(TURBULENCE * sum * inversesqrt(w2) - 0.5 * TURBULENCE * TURBULENCE * totalVar);
}

// erfc(x), x >= 0 (Abramowitz-Stegun 7.1.27, error < 5e-4)
float erfc(float x){
  float d = 1.0 + x * (0.278393 + x * (0.230389 + x * (0.000972 + x * 0.078108)));
  d *= d;
  return 1.0 / (d * d);
}

// Profundidad optica vertical efectiva hacia el nucleo caliente
float diskDepth(float y, float H, float column){
  return min(max(column, 1.2), 2.6) * 0.5 * erfc(abs(y) / (sqrt(2.0) * H));
}

// Integral analitica del perfil gaussiano vertical entre y0 e y1 en el marco comovil del plasma,
// conservando profundidad volumetrica a angulos rasantes sin ocultar del todo el nucleo
float diskSlabTau(float y0, float y1, float H, float column, float q, float dtComoving){
  float dy = abs(y1 - y0);
  float dtEff = min(dtComoving, 3.0 * dy + 0.45 * dtComoving);
  if(dy < 1e-4 * H){
    float ym = 0.5 * (y0 + y1);
    return q * column * exp(-0.5 * ym * ym / (H * H)) / (sqrt(2.0 * PI) * H) * dtEff;
  }
  float s0 = y0 >= 0.0 ? 0.5 * erfc(y0 / (sqrt(2.0) * H)) : 1.0 - 0.5 * erfc(-y0 / (sqrt(2.0) * H));
  float s1 = y1 >= 0.0 ? 0.5 * erfc(y1 / (sqrt(2.0) * H)) : 1.0 - 0.5 * erfc(-y1 / (sqrt(2.0) * H));
  return q * column * abs(s1 - s0) * (dtEff / dy);
}

// Curva Doppler C1-suave en g = 1 y exacta en el horizonte (g -> 0): acentua el contraste relativista
// y mantiene incandescente en rojo rubi/ambar el lado recesivo sin apagar sus filamentos
float effectiveRedshift(float g){
  float gc = max(g, 0.0);
  if(gc >= 1.0) return gc;
  float u = 1.0 - gc;
  return sqrt(gc * gc + 0.58 * gc * u * u);
}

// Funcion fuente S = B(g T) con estratificacion vertical de Eddington y soporte en la cola de Wien
// moderado para que las nubes frias en altura aporten sombreado volumetrico delante del nucleo
vec3 diskSource(float g, float teff, float tau){
  float gEff = effectiveRedshift(g);
  float T = gEff * teff * sqrt(sqrt(0.75 * (tau + 0.55)));
  float wienSupport = pow(max(uTPeak / max(T, 1.4), 1.0), 1.10);
  return blackbody(T) * (wienSupport * uDiskUnit);
}

// Corona magnetizada interna opticamente fina (H_cor = 3.0 H): halo relativista alrededor del ISCO y r+
float coronaColumn(float r){
  float inner = pow(uRIsco / max(r, 0.82 * uRIsco), 1.75);
  return 0.042 * inner * smoothstep(uRPlus, uRPlus + 0.10, r) * smoothstep(4.6, 1.7, r);
}
`;

  // procede del módulo shaders/kerr.ts
  var kerr = `
float spinA(){ return 0.5 * uSpin; }

// r de Boyer-Lindquist en un punto: raiz de x^2 + z^2 + y^2 = r^2 + a^2 (1 - y^2 / r^2)
float ksRadius(vec3 x){
  float a2 = spinA() * spinA();
  float b = dot(x, x) - a2;
  return sqrt(0.5 * (b + sqrt(b * b + 4.0 * a2 * x.y * x.y)));
}

// Ecuaciones de Hamilton, H = 1/2 g^{mu nu} p_mu p_nu, del rayo trazado hacia atras:
// dx = dx/dlambda, dp = dp/dlambda (layout del shader). Devuelve r.
float geodesic(vec3 x, vec3 p, out vec3 dx, out vec3 dp){
  float a = spinA(), a2 = a * a;
  // Orden KS (X, Y, Z) = (z, x, y): las formulas quedan en su forma habitual
  vec3 q = x.zxy, k = p.zxy;
  float r = ksRadius(x), r2 = r * r;
  float iden = 1.0 / (r2 * r2 + a2 * q.z * q.z), id = 1.0 / (r2 + a2), ir = 1.0 / r;
  float f = r2 * r * iden;
  vec3 gradR = vec3(f * q.x, f * q.y, r * (r2 + a2) * q.z * iden);
  float P = q.x * k.x + q.y * k.y, Q = q.y * k.x - q.x * k.y;
  vec3 m = vec3(r * q.x - a * q.y, r * q.y + a * q.x, q.z * (r2 + a2) * ir) * id;
  // s = L^mu p_mu (con el signo del trazado)
  float mp = (r * P - a * Q) * id;
  float s = mp + q.z * k.z * ir - uPt;
  float dsdr = (P - 2.0 * r * mp) * id - q.z * k.z * ir * ir;
  vec3 ds = vec3((r * k.x + a * k.y) * id, (r * k.y - a * k.x) * id, k.z * ir) + dsdr * gradR;
  vec3 df = f * ((3.0 * ir - 4.0 * f) * gradR - vec3(0.0, 0.0, 2.0 * a2 * q.z * iden));
  dx = (k - f * s * m).yzx;
  dp = (0.5 * s * s * df + f * s * ds).yzx;
  return r;
}

// 4-velocidad ecuatorial del gas (u^t, u^r, u^phi de Boyer-Lindquist) en coordenadas Kerr-Schild
// salientes, layout vec4(u^x, u^y, u^z, u^t). Fuera del ISCO (u^r = 0) es la orbita circular exacta;
// dentro del ISCO incluye la caida radial geodesica y su transformacion exacta a KS saliente,
// cumpliendo g_{mu nu} u^mu u^nu = -1 y produciendo g -> 0 exacto al acercarse al horizonte r+
vec4 ksVelocity(vec3 x, float r, vec3 gas){
  float a = spinA(), r2 = r * r, id = 1.0 / (r2 + a * a);
  float delta = max(r2 - r + a * a, 1e-6);
  float ut = gas.x - r * gas.y / delta;
  float uphi = gas.z - a * gas.y / delta;
  vec3 phiVec = uphi * vec3(x.z, 0.0, -x.x);
  vec3 radVec = (gas.y * id) * vec3(r * x.x + a * x.z, 0.0, r * x.z - a * x.x);
  return vec4(phiVec + radVec, ut);
}

// Corrimiento g = nu_obs / nu_emit de un emisor con 4-velocidad u (layout de ksVelocity)
float redshift(vec3 p, vec4 u){
  return -1.0 / (uPt * u.w - dot(p, u.xyz));
}
`;

  // procede del módulo shaders/noise.ts
  var NOISE_SIZE = [64, 128, 32];
  var TURB_SCALE = 0.22;
  var noise = `
uniform sampler3D uNoise;
const vec3 NOISE_SIZE = vec3(${NOISE_SIZE.map((n) => n.toFixed(1)).join(", ")});
const float NOISE_SD = ${TURB_SCALE.toFixed(2)};

// Lectura de los 4 canales pre-horneados (rho, diss, ridge, warp) normalizados a media 0 y varianza 1.
// Las 3 octavas internas (periodos 8, 4 y 2 texels) ya llevan interpolacion quintica C2 en la red
vec4 turbulence(vec3 p, float fp){
  vec4 t = textureLod(uNoise, p / NOISE_SIZE, log2(max(fp, 0.5)));
  return (t - 0.5) / NOISE_SD;
}
`;

  // procede del módulo shaders/raymarch.ts
  var raymarchFragment = `${header}
${sceneUniforms}
${ign}
${hash}
${noise}
${kerr}
${color}
${background}
${disk}

// Semiespesor de la fotosfera turbulenta densa (3 H) y de la corona caliente opticamente fina (5 H)
const float SLAB = 3.0;
const float CORONA_SLAB = 5.0;
// Maximo de RGBA16F: un Inf en la historia la envenenaria hasta el siguiente reinicio
const float F16_MAX = 65000.0;

layout(location = 0) out vec4 fragColor;
layout(location = 1) out vec4 starColor;

void main(){
  // Subpixel de Halton por frame: la acumulacion temporal lo convierte en antialiasing
  vec2 uv = (gl_FragCoord.xy + uJitter - 0.5 * uRes) / uRes.y - uLook;
  // n_i: vector unitario de la tetrada del observador estatico hacia el pixel
  vec3 n = (uCamFwd * uFov + uCamRight * uv.x + uCamUp * uv.y) / length(vec3(uFov, uv));
  vec3 x = uCamPos;
  vec3 p = uCamU + n;
  float pixelAngle = 1.0 / (uRes.y * uFov);

  // Fase estratificada de bajo ruido azul (IGN + razon aurea temporal) para el sub-muestreo del volumen
  float jitter = fract(ign(gl_FragCoord.xy) + 0.6180339887 * uFrame);
  bool hasDisk = uAccretionDisk > 0.5;
  float s = 0.0;

  vec3 col = vec3(0.0);
  float tr = 1.0;
  bool captured = false;
  int crossings = 0;
  int order = 0;
  vec3 dx, dp;

  for(int i = 0; i < MAX_STEPS; i++){
    float r = geodesic(x, p, dx, dp);
    if(r < uRPlus){ captured = true; break; }
    if(r > 60.0 && dot(x, dx) > 0.0) break;

    // Macro-paso geodesico gobernado solo por la curvatura del espaciotiempo (desacoplado de H)
    float dt = clamp(0.09 * r * r / (r + 2.0), 0.012, 1.3);
    if(r < 3.4) dt = min(dt, 0.014 + 0.032 * (r - uRPlus));
    if(hasDisk && r < DISK_OUT + 1.2 && abs(x.y) < 0.25 * r) dt = min(dt, 0.032 * r);

    float speed = length(dx);
    float h = dt / speed;
    vec3 dx2, dp2;
    geodesic(x + h * dx, p + h * dp, dx2, dp2);
    vec3 nextX = x + 0.5 * h * (dx + dx2);
    vec3 nextP = p + 0.5 * h * (dp + dp2);

    // Interseccion exacta del segmento [x, nextX] con la envoltura del disco y la corona: nunca salta
    // losas finas en los anillos de fotones (n = 1, 2) y tiene coste nulo en el espacio vacio
    if(hasDisk && crossings < 3 && (min(abs(x.y), abs(nextX.y)) < 2.9 || x.y * nextX.y <= 0.0)){
      vec3 midX = 0.5 * (x + nextX);
      float midR = ksRadius(midX);
      if(midR > uRPlus && midR < DISK_OUT){
        float H = diskHeight(midR);
        float corH = CORONA_SLAB * H;
        bool inZone = H > 1e-6 && min(x.y, nextX.y) < corH && max(x.y, nextX.y) > -corH;
        if(!inZone) order = min(crossings, 2);

        if(inZone){
          vec3 midP = 0.5 * (p + nextP);
          vec3 gas = gasVelocity(midR);
          float gMid = max(redshift(midP, ksVelocity(midX, midR, gas)), 1e-3);
          float dtComoving = dt / max(gMid * speed, 0.08);
          float corCol = coronaColumn(midR);
          float corHScale = 3.0 * H;
          vec3 corSrc = corCol > 0.0 ? blackbody(effectiveRedshift(gMid) * 1.22 * uTPeak) * uDiskUnit : vec3(0.0);

          float slabH = SLAB * H;
          float dySeg = nextX.y - x.y;
          float t0 = 0.0, t1 = 1.0;
          if(abs(dySeg) > 1e-7){
            float ta = (-slabH - x.y) / dySeg;
            float tb = ( slabH - x.y) / dySeg;
            t0 = clamp(min(ta, tb), 0.0, 1.0);
            t1 = clamp(max(ta, tb), 0.0, 1.0);
          } else if(abs(x.y) >= slabH){
            t0 = 0.0;
            t1 = 0.0;
          }

          // 1. Corona frontal [0, t0]
          if(corCol > 0.0 && t0 > 0.0){
            float tauF = diskSlabTau(x.y, mix(x.y, nextX.y, t0), corHScale, corCol, 1.0, t0 * dtComoving);
            col += tr * (1.0 - exp(-tauF)) * corSrc;
            tr *= exp(-tauF);
          }

          // 2. Fotosfera turbulenta [t0, t1] con sub-muestreo estratificado
          if(t1 > t0 && tr >= 0.005){
            // El arco primario inferior cruza y=0 una vez en vacio antes del pericentro pero mantiene
            // imagen de orden 0 (magnificacion O(1)); la demagnificacion de Lyapunov aplica junto a la
            // esfera de fotones (midR < 2.2) y en los sub-anillos relativistas n >= 2
            float lens = order >= 2 ? LENS_DEMAG * LENS_DEMAG : (order == 1 && midR < 2.2 ? LENS_DEMAG : 1.0);
            float subLen = (t1 - t0) * dt;
            float subDy = abs(dySeg) * (t1 - t0);
            int maxSteps = order == 0 ? 12 : 6;
            int steps = clamp(int(ceil(max(subLen * 0.5 * GAS_RADIAL / (2.2 * sqrt(midR)), max(subLen / (0.75 * H), subDy / (0.45 * H))))), 1, maxSteps);
            float invSteps = 1.0 / float(steps);

            for(int k = 0; k < steps; k++){
              float ta = mix(t0, t1, float(k) * invSteps);
              float tb = mix(t0, t1, float(k + 1) * invSteps);
              float tm = mix(ta, tb, 0.25 + 0.5 * jitter);
              vec3 sx = mix(x, nextX, tm);
              vec3 sp = mix(p, nextP, tm);
              // Todo lo que depende de r se evalua en la muestra: continuo entre macro-pasos, sin costuras
              float sr = max(ksRadius(sx), uRPlus + 1e-4);
              vec3 sGas = gasVelocity(sr);
              float sH = diskHeight(sr);
              float sColumn = diskColumn(sr, sGas.y);
              float sg = redshift(sp, ksVelocity(sx, sr, sGas));
              float fp = (s + tm * dt) * pixelAngle * lens;
              vec2 field = gasFields(sx, sr, sH, sGas.z / sGas.x, fp);
              float subComoving = (tb - ta) * dt / max(sg * speed, 0.08);
              float dtau = diskSlabTau(mix(x.y, nextX.y, ta), mix(x.y, nextX.y, tb), sH, sColumn, field.x, subComoving);
              float teff = diskTeff(sr, field.y);
              if(teff > 0.0) col += tr * (1.0 - exp(-dtau)) * diskSource(sg, teff, diskDepth(sx.y, sH, sColumn * mix(0.45, 1.35, clamp(field.x, 0.0, 2.0))));
              tr *= exp(-dtau);
              if(tr < 0.005) break;
            }
          }

          // 3. Corona posterior [t1, 1] (ocluida naturalmente por la transmitancia del disco)
          if(corCol > 0.0 && t1 < 1.0 && tr >= 0.005){
            float tauB = diskSlabTau(mix(x.y, nextX.y, t1), nextX.y, corHScale, corCol, 1.0, (1.0 - t1) * dtComoving);
            col += tr * (1.0 - exp(-tauB)) * corSrc;
            tr *= exp(-tauB);
          }

          if(tr < 0.005) break;
        }
        if((x.y < 0.0 && nextX.y >= 0.0) || (x.y > 0.0 && nextX.y <= 0.0)){
          crossings++;
          if(!inZone) order = min(crossings, 2);
        }
      }
    }

    x = nextX;
    p = nextP;
    s += dt;
  }

  // Cola asintotica de deflexion gravitatoria desde r_esc hasta el infinito (-M x_perp / r^2, M = 0.5)
  bool hitSky = !captured && tr >= 0.005;
  vec3 dir = normalize(dx);
  if(hitSky){
    vec3 xPerp = x - dir * dot(x, dir);
    dir = normalize(dir - 0.5 * xPerp / max(dot(x, x), 1.0));
  }

  // Derivadas de pantalla sanitizadas frente a discontinuidades del quad 2x2 junto a la sombra o el disco
  float valid = hitSky ? 1.0 : 0.0;
  vec3 ddx = dFdx(dir), ddy = dFdy(dir);
  float badX = abs(dFdx(valid)), badY = abs(dFdy(valid));
  if(badX > 0.5){
    vec3 fallback = normalize(cross(dir, abs(dir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))) * pixelAngle;
    ddx = badY < 0.5 ? cross(dir, ddy) : fallback;
  }
  if(badY > 0.5) ddy = badX < 0.5 ? cross(ddx, dir) : cross(dir, ddx);

  vec3 stars = vec3(0.0);
  if(hitSky){
    col += tr * background(dir, ddx, ddy, stars);
    stars *= tr;
  }

  // Cota inferior 0.25 al compensar la mezcla hardware: impide que stars / uHistoryWeight sature F16_MAX
  // en escenas estaticas; post y bloom aplican el factor complementario uStarScale
  starColor = vec4(min(stars / max(uHistoryWeight, 0.25), vec3(F16_MAX)), 1.0);
  fragColor = vec4(min(col, vec3(F16_MAX)), 1.0);
}
`;

  // procede del módulo render/gl.ts
  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  }
  var Program = class {
    constructor(gl, fragment) {
      this.gl = gl;
      const vs = compile(gl, gl.VERTEX_SHADER, fullscreenVertex);
      const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
      this.program = gl.createProgram();
      gl.attachShader(this.program, vs);
      gl.attachShader(this.program, fs);
      gl.linkProgram(this.program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(this.program) ?? "program");
      }
    }
    gl;
    program;
    locations = /* @__PURE__ */ new Map();
    use() {
      this.gl.useProgram(this.program);
      return this;
    }
    loc(name) {
      if (!this.locations.has(name)) this.locations.set(name, this.gl.getUniformLocation(this.program, name));
      return this.locations.get(name);
    }
    f(name, ...v) {
      const l = this.loc(name);
      if (v.length === 1) this.gl.uniform1f(l, v[0]);
      else if (v.length === 2) this.gl.uniform2f(l, v[0], v[1]);
      else this.gl.uniform3f(l, v[0], v[1], v[2]);
      return this;
    }
    // Asocia un sampler a una unidad de textura
    tex(name, unit, texture, target = this.gl.TEXTURE_2D) {
      this.gl.activeTexture(this.gl.TEXTURE0 + unit);
      this.gl.bindTexture(target, texture);
      this.gl.uniform1i(this.loc(name), unit);
      return this;
    }
    dispose() {
      this.gl.deleteProgram(this.program);
    }
  };
  function createTarget(gl, width, height, count = 1) {
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    const layers = Array.from({ length: count }, (_, i) => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
      return texture;
    });
    gl.drawBuffers(layers.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture: layers[0], layers, fbo, width, height };
  }
  function deleteTarget(gl, t) {
    gl.deleteFramebuffer(t.fbo);
    t.layers.forEach((l) => {
      gl.deleteTexture(l);
    });
  }
  function drawTo(gl, target, width = target.width, height = target.height) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, width, height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // procede del módulo render/bloom.ts
  var Bloom = class {
    constructor(gl) {
      this.gl = gl;
      this.down = new Program(gl, bloomDownFragment);
      this.up = new Program(gl, bloomUpFragment);
    }
    gl;
    down;
    up;
    levels = [];
    get output() {
      return this.levels[0];
    }
    resize(width, height) {
      this.disposeLevels();
      for (let i = 1; i <= BLOOM_LEVELS; i++) {
        this.levels.push(createTarget(this.gl, Math.max(1, width >> i), Math.max(1, height >> i)));
      }
    }
    render(src, starScale = 0) {
      const gl = this.gl;
      this.down.use();
      let from = src;
      for (let i = 0; i < this.levels.length; i++) {
        const level = this.levels[i];
        const includeStars = i === 0 && src.layers.length > 1 && starScale > 0;
        this.down.tex("uSrc", 0, from.texture).f("uTexel", 1 / from.width, 1 / from.height).f("uStarScale", includeStars ? starScale : 0);
        if (includeStars) this.down.tex("uStarSrc", 1, src.layers[1]);
        drawTo(gl, level);
        from = level;
      }
      this.up.use();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = this.levels.length - 2; i >= 0; i--) {
        const small = this.levels[i + 1];
        const level = this.levels[i];
        this.up.tex("uSrc", 0, small.texture).f("uTexel", 1 / small.width, 1 / small.height);
        drawTo(gl, level);
      }
      gl.disable(gl.BLEND);
    }
    disposeLevels() {
      for (const t of this.levels) deleteTarget(this.gl, t);
      this.levels = [];
    }
    dispose() {
      this.disposeLevels();
      this.down.dispose();
      this.up.dispose();
    }
  };

  // procede del módulo render/camera.ts
  var ROLL = 0.06;
  function cameraBasis(cam) {
    const cp = Math.cos(cam.phi), sp = Math.sin(cam.phi);
    const pos = [cam.dist * cp * Math.cos(cam.theta), cam.dist * sp, cam.dist * cp * Math.sin(cam.theta)];
    const len = Math.hypot(...pos);
    const f = [-pos[0] / len, -pos[1] / len, -pos[2] / len];
    const rl = Math.hypot(f[2], f[0]) || 1;
    const r = [-f[2] / rl, 0, f[0] / rl];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const cr = Math.cos(ROLL), sr = Math.sin(ROLL);
    return {
      pos,
      fwd: f,
      right: [r[0] * cr + u[0] * sr, r[1] * cr + u[1] * sr, r[2] * cr + u[2] * sr],
      up: [u[0] * cr - r[0] * sr, u[1] * cr - r[1] * sr, u[2] * cr - r[2] * sr]
    };
  }

  // procede del módulo render/gpuTimer.ts
  var MAX_IN_FLIGHT = 4;
  var GpuTimer = class _GpuTimer {
    constructor(gl, ext) {
      this.gl = gl;
      this.ext = ext;
    }
    gl;
    ext;
    pending = [];
    active = null;
    static create(gl) {
      const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      return ext ? new _GpuTimer(gl, ext) : null;
    }
    begin() {
      if (this.pending.length >= MAX_IN_FLIGHT) return;
      this.active = this.gl.createQuery();
      this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.active);
    }
    end() {
      if (!this.active) return;
      this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      this.pending.push(this.active);
      this.active = null;
    }
    // Ultima medida disponible en ms, o null si aun no ha llegado ninguna nueva
    poll() {
      const gl = this.gl;
      let ms = null;
      while (this.pending.length && gl.getQueryParameter(this.pending[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = this.pending.shift();
        const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
        if (!gl.getParameter(this.ext.GPU_DISJOINT_EXT)) ms = ns / 1e6;
        gl.deleteQuery(q);
      }
      return ms;
    }
    dispose() {
      for (const q of this.pending) this.gl.deleteQuery(q);
      this.pending.length = 0;
    }
  };

  // procede del módulo render/halton.ts
  function halton(index, base) {
    let f = 1;
    let r = 0;
    for (let i = index; i > 0; i = Math.floor(i / base)) {
      f /= base;
      r += f * (i % base);
    }
    return r;
  }
  var JITTER_PERIOD = 16;
  function subpixelJitter(frame) {
    const i = frame % JITTER_PERIOD + 1;
    return [halton(i, 2) - 0.5, halton(i, 3) - 0.5];
  }

  // procede del módulo render/noiseTexture.ts
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var quintic = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function addOctave(out, w, h, d, step, amp, rand) {
    const gw = w / step, gh = h / step, gd = d / step;
    const grid = new Float32Array(gw * gh * gd);
    for (let i = 0; i < grid.length; i++) grid[i] = rand() - 0.5;
    const ix0 = new Int32Array(w), ix1 = new Int32Array(w), wx = new Float32Array(w);
    const iy0 = new Int32Array(h), iy1 = new Int32Array(h), wy = new Float32Array(h);
    const iz0 = new Int32Array(d), iz1 = new Int32Array(d), wz = new Float32Array(d);
    for (let x = 0; x < w; x++) {
      const u = x / step, i = Math.floor(u);
      ix0[x] = i % gw;
      ix1[x] = (i + 1) % gw;
      wx[x] = quintic(u - i);
    }
    for (let y = 0; y < h; y++) {
      const u = y / step, i = Math.floor(u);
      iy0[y] = i % gh * gw;
      iy1[y] = (i + 1) % gh * gw;
      wy[y] = quintic(u - i);
    }
    for (let z = 0; z < d; z++) {
      const u = z / step, i = Math.floor(u);
      iz0[z] = i % gd * gh * gw;
      iz1[z] = (i + 1) % gd * gh * gw;
      wz[z] = quintic(u - i);
    }
    let idx = 0;
    for (let z = 0; z < d; z++) {
      const z0 = iz0[z], z1 = iz1[z], fz = wz[z];
      for (let y = 0; y < h; y++) {
        const y00 = z0 + iy0[y], y10 = z0 + iy1[y], y01 = z1 + iy0[y], y11 = z1 + iy1[y], fy = wy[y];
        for (let x = 0; x < w; x++) {
          const x0 = ix0[x], x1 = ix1[x], fx = wx[x];
          const c00 = grid[y00 + x0] + fx * (grid[y00 + x1] - grid[y00 + x0]);
          const c10 = grid[y10 + x0] + fx * (grid[y10 + x1] - grid[y10 + x0]);
          const c01 = grid[y01 + x0] + fx * (grid[y01 + x1] - grid[y01 + x0]);
          const c11 = grid[y11 + x0] + fx * (grid[y11 + x1] - grid[y11 + x0]);
          const c0 = c00 + fy * (c10 - c00);
          const c1 = c01 + fy * (c11 - c01);
          out[idx++] += amp * (c0 + fz * (c1 - c0));
        }
      }
    }
  }
  function packNormalizedChannel(rgba, ch, buf, w) {
    const n = buf.length;
    for (let row = 0; row < n; row += w) {
      let rowSum = 0;
      for (let x = 0; x < w; x++) rowSum += buf[row + x];
      const rowMean = rowSum / w;
      for (let x = 0; x < w; x++) buf[row + x] -= rowMean;
    }
    let varSum = 0;
    for (let i = 0; i < n; i++) varSum += buf[i] * buf[i];
    const scale = TURB_SCALE / Math.sqrt(varSum / n);
    for (let i = 0; i < n; i++) {
      const u = Math.min(1, Math.max(0, 0.5 + buf[i] * scale));
      rgba[i * 4 + ch] = Math.round(u * 255);
    }
  }
  function generateTurbulence(w, h, d, seed = 1) {
    const rand = mulberry32(seed);
    const voxels = w * h * d;
    const rgba = new Uint8Array(voxels * 4);
    const gain = 0.78;
    const rho = new Float32Array(voxels);
    const diss = new Float32Array(voxels);
    const rawRidge = new Float32Array(voxels);
    const warp = new Float32Array(voxels);
    for (const [step, amp] of [[8, 1], [4, gain], [2, gain * gain]]) {
      addOctave(rho, w, h, d, step, amp, rand);
      addOctave(diss, w, h, d, step, amp, rand);
      addOctave(rawRidge, w, h, d, step, amp * 0.96, rand);
    }
    const eps2 = 0.0625 * rawRidge.reduce((acc, g) => acc + g * g, 0) / voxels;
    for (let i = 0; i < voxels; i++) rawRidge[i] = -Math.sqrt(rawRidge[i] ** 2 + eps2);
    addOctave(warp, w, h, d, 8, 1, rand);
    addOctave(warp, w, h, d, 4, 0.55, rand);
    packNormalizedChannel(rgba, 0, rho, w);
    packNormalizedChannel(rgba, 1, diss, w);
    packNormalizedChannel(rgba, 2, rawRidge, w);
    packNormalizedChannel(rgba, 3, warp, w);
    return rgba;
  }
  function createNoiseTexture(gl) {
    const tex = gl.createTexture();
    const [w, h, d] = NOISE_SIZE;
    gl.bindTexture(gl.TEXTURE_3D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, w, h, d, 0, gl.RGBA, gl.UNSIGNED_BYTE, generateTurbulence(w, h, d));
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) {
      gl.texParameteri(gl.TEXTURE_3D, wrap, gl.REPEAT);
    }
    return tex;
  }

  // procede del módulo render/skyCubemap.ts
  var SKY_SIZE = XLF_IOS ? 256 : 512;
  var SKY_MIPS = XLF_IOS ? 9 : 10;
  function createSkyCubemap(gl) {
    const cube = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, SKY_MIPS, gl.RGBA16F, SKY_SIZE, SKY_SIZE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const prog = new Program(gl, skyCubemapFragment);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, SKY_SIZE, SKY_SIZE);
    prog.use();
    for (let face = 0; face < 6; face++) {
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_CUBE_MAP_POSITIVE_X + face,
        cube,
        0
      );
      prog.f("uFace", face);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    prog.dispose();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    return cube;
  }

  // procede del módulo render/temporal.ts
  var SHUTTER = 1 / 12;
  function blendWeight(samples, dt, moving) {
    const cumulative = 1 / (samples + 1);
    return moving ? Math.max(cumulative, 1 / (1 + SHUTTER / (2 * dt))) : cumulative;
  }
  function historyKey(cam, s, look) {
    // uLook cambia la vista sin mover la pose de la cámara.
    // Al arrastrar se invalidan las muestras temporales para que no queden
    // fantasmas de los píxeles acumulados en el encuadre anterior.
    return [cam.phi, cam.dist, look[0], look[1], s.fov, s.spin, s.diskTemp, s.stars, s.accretionDisk ? 1 : 0];
  }
  function sameKey(a, b) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }

  // procede del módulo render/renderer.ts
  var MAX_DT = 0.25;
  var EPOCHS = 65536;
  var SCATTER_PER_GLOW = 0.05;
  var EXPOSURE_PER_INTENSITY = 4;
  var MIN_HW_WEIGHT = 1 / 64;
  var Renderer = class _Renderer {
    constructor(gl) {
      this.gl = gl;
      this.raymarch = new Program(gl, raymarchFragment);
      this.composite = new Program(gl, compositeFragment);
      this.bloom = new Bloom(gl);
      this.noise = createNoiseTexture(gl);
      this.timer = GpuTimer.create(gl);
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      this.skyCube = createSkyCubemap(gl);
    }
    gl;
    raymarch;
    composite;
    bloom;
    noise;
    skyCube;
    vao;
    timer;
    history = null;
    key = [];
    samples = 0;
    frame = 0;
    flowCycle = 0;
    // ciclos del mapa de flujo del gas, en [0, EPOCHS)
    theta = Number.NaN;
    disk = null;
    // null si no hay WebGL2, no se puede renderizar en coma flotante o los shaders no compilan
    static create(canvas) {
      const gl = canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        depth: true,
        stencil: false,
        // high-performance cierra Safari en iOS; en escritorio se mantiene.
        powerPreference: XLF_IOS ? "default" : "high-performance"
      });
      if (!gl?.getExtension("EXT_color_buffer_float")) return null;
      try {
        return new _Renderer(gl);
      } catch (e) {
        console.error(e);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return null;
      }
    }
    get hasGpuTimer() {
      return this.timer !== null;
    }
    // Tiempo de GPU del ultimo frame medido (ms) o null si no hay medida nueva
    pollGpuMs() {
      return this.timer?.poll() ?? null;
    }
    get context() {
      return this.gl;
    }
    render({ camera, settings, dt, scale, look: lookAt }) {
      const look2 = lookAt ?? [0, 0];
      const gl = this.gl;
      gl.bindVertexArray(this.vao);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.colorMask(true, true, true, true);
      const canvas = gl.canvas;
      const dpr = Math.min(window.devicePixelRatio || 1, XLF_IOS ? 1.15 : 2);
      const cw = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const w = Math.max(1, Math.round(cw * scale));
      const h = Math.max(1, Math.round(ch * scale));
      if (this.history?.width !== w || this.history?.height !== h) this.resize(w, h);
      const history = this.history;
      const key = historyKey(camera, settings, look2);
      if (!sameKey(key, this.key)) this.samples = 0;
      this.key = key;
      this.timer?.begin();
      if (this.disk?.spin !== settings.spin || this.disk.temp !== settings.diskTemp) {
        this.disk = { spin: settings.spin, temp: settings.diskTemp, params: diskParams(settings.spin, settings.diskTemp) };
      }
      const disk2 = this.disk.params;
      const advance = Math.min(dt, MAX_DT) * settings.diskSpeed / (2 * disk2.flowPeriod);
      this.flowCycle = (this.flowCycle + advance) % EPOCHS;
      const layers = [this.flowCycle, this.flowCycle + 0.5];
      const moving = settings.accretionDisk && advance > 0 || camera.theta !== this.theta;
      this.theta = camera.theta;
      const weight = Math.max(blendWeight(this.samples, dt, moving), MIN_HW_WEIGHT);
      const starScale = Math.max(weight, 0.25) / weight;
      gl.bindFramebuffer(gl.FRAMEBUFFER, history.fbo);
      gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 1]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      gl.blendColor(0, 0, 0, weight);
      const basis = cameraBasis(camera);
      const cam = cameraTetrad(basis.pos, basis.fwd, basis.right, basis.up, settings.spin);
      const [jx, jy] = subpixelJitter(this.frame);
      this.raymarch.use().tex("uNoise", 0, this.noise, gl.TEXTURE_3D).tex("uSkyCube", 1, this.skyCube, gl.TEXTURE_CUBE_MAP).f("uRes", w, h).f("uJitter", jx, jy).f("uLook", ...look2).f("uHistoryWeight", weight).f("uFrame", this.frame % 64).f("uCamPos", ...cam.pos).f("uCamFwd", ...cam.fwd).f("uCamRight", ...cam.right).f("uCamUp", ...cam.up).f("uCamU", ...cam.u).f("uPt", cam.pt).f("uFov", settings.fov).f("uFlowPeriod", disk2.flowPeriod).f("uLayerPhase", ...layers.map((c) => c - Math.floor(c))).f("uLayerEpoch", ...layers.map((c) => Math.floor(c) % EPOCHS)).f("uIscoEL", disk2.iscoE, disk2.iscoL).f("uNtRoots", ...disk2.pt.roots).f("uNtCoefs", ...disk2.pt.coefs).f("uFluxPeak", disk2.fluxPeak).f("uTPeak", disk2.tPeak).f("uDiskUnit", disk2.unit).f("uStars", settings.stars).f("uSpin", settings.spin).f("uRPlus", rPlus(settings.spin)).f("uRIsco", rIsco(settings.spin)).f("uAccretionDisk", settings.accretionDisk ? 1 : 0);
      drawTo(gl, history);
      gl.disable(gl.BLEND);
      this.samples++;
      this.bloom.render(history, starScale);
      const bloom = this.bloom.output;
      this.composite.use().tex("uScene", 0, history.texture).tex("uBloom", 1, bloom.texture).tex("uStarLayer", 2, history.layers[1]).f("uBloomTexel", 1 / bloom.width, 1 / bloom.height).f("uStarScale", starScale).f("uScatter", settings.glow * SCATTER_PER_GLOW).f("uExposure", settings.intensity * EXPOSURE_PER_INTENSITY).f("uFov", settings.fov).f("uAspect", cw / ch).f("uFrame", this.frame % 64);
      drawTo(gl, null, cw, ch);
      this.timer?.end();
      this.frame++;
    }
    resize(w, h) {
      if (this.history) deleteTarget(this.gl, this.history);
      this.history = createTarget(this.gl, w, h, 2);
      this.bloom.resize(w, h);
      this.samples = 0;
    }
    dispose() {
      const gl = this.gl;
      if (this.history) deleteTarget(gl, this.history);
      this.bloom.dispose();
      this.raymarch.dispose();
      this.composite.dispose();
      this.timer?.dispose();
      gl.deleteTexture(this.noise);
      gl.deleteTexture(this.skyCube);
      gl.deleteVertexArray(this.vao);
      // Liberar el contexto: iOS no lo recupera solo y el siguiente WebGL revienta la pestaña.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  };

  // procede del módulo render/scaler.ts
  var QUANTUM = 0.05;
  var SMOOTHING = 0.1;
  var SETTLE = 20;
  var SLOW = 1.15;
  var FAST = 0.8;
  var PROBE = 180;
  var MAX_SAMPLE_MS = 250;
  var quantize = (s) => Math.round(s / QUANTUM) * QUANTUM;
  var AdaptiveScaler = class {
    constructor(options) {
      this.options = options;
      this.scale = options.maxScale;
    }
    options;
    ema = 0;
    sinceChange = 0;
    probeEvery = PROBE;
    probed = false;
    scale;
    // Cambia el objetivo o los limites (p. ej. al cambiar la calidad) y vuelve al maximo
    configure(options) {
      this.options = options;
      this.scale = options.maxScale;
      this.reset();
    }
    // Devuelve true si la escala cambia
    update(ms) {
      if (ms > MAX_SAMPLE_MS) return false;
      this.ema = this.ema === 0 ? ms : this.ema + (ms - this.ema) * SMOOTHING;
      if (++this.sinceChange < SETTLE) return false;
      const { targetMs, minScale, maxScale } = this.options;
      const ideal = Math.floor(this.scale * Math.sqrt(targetMs / this.ema) / QUANTUM + 1e-6) * QUANTUM;
      let next = this.scale;
      let probe = false;
      if (this.ema > targetMs * SLOW) next = Math.min(this.scale - QUANTUM, ideal);
      else if (this.ema < targetMs * FAST) next = Math.max(this.scale + QUANTUM, ideal);
      else if (this.sinceChange >= this.probeEvery) {
        next = this.scale + QUANTUM;
        probe = true;
      }
      next = Math.min(maxScale, Math.max(minScale, quantize(next)));
      if (next === this.scale) return false;
      if (next < this.scale && this.probed) this.probeEvery *= 2;
      this.probed = probe;
      this.scale = next;
      this.reset();
      return true;
    }
    reset() {
      this.ema = 0;
      this.sinceChange = 0;
    }
  };

  // procede del módulo intro-mount.ts
  function look(nx, ny, width, height) {
    const aspect = width / Math.max(1, height);
    return [(nx - 0.5) * aspect, 0.5 - ny];
  }
  function start(canvas, options) {
    const renderer = Renderer.create(canvas);
    if (!renderer) return null;
    const scaler = new AdaptiveScaler({
      targetMs: renderer.hasGpuTimer ? 14 : 1e3 / 50,
      minScale: options.narrow || XLF_IOS ? 0.28 : 0.45,
      maxScale: XLF_IOS ? 0.46 : options.narrow ? 0.62 : 0.85
    });
    scaler.scale = XLF_IOS ? 0.32 : options.narrow ? 0.4 : 0.55;
    const camera = { theta: 1.2, phi: 0.08, dist: options.narrow ? 46 : 28 };
    const settings = {
      intensity: 0.86,
      diskSpeed: options.still ? 0 : 0.4,
      diskTemp: 2.05,
      stars: 1.7,
      glow: 0.7,
      autoRotate: false,
      fov: options.narrow ? 0.68 : 0.9,
      spin: 0.9,
      accretionDisk: true
    };
    let raf = 0;
    let last = performance.now();
    let dead = false;
    const frame = (now) => {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1e3);
      last = now;
      if (!options.still) camera.theta += dt * 0.025;
      const ms = renderer.hasGpuTimer ? renderer.pollGpuMs() : dt * 1e3;
      if (ms !== null) scaler.update(ms);
      renderer.render({ camera, settings, dt, scale: scaler.scale, look: options.look });
      options.onFrame?.(renderer.context, dt);
    };
    raf = requestAnimationFrame(frame);
    return {
      camera,
      settings,
      stop() {
        dead = true;
        cancelAnimationFrame(raf);
        renderer.dispose();
      }
    };
  }
  return __toCommonJS(intro_mount_exports);
})();
