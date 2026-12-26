# THIRD-PARTY NOTICES
## Inventario de componentes externos — xLFr4n / Portfolio

**Fecha de revisión:** 26 de diciembre de 2026  
**Rama revisada:** `main`  
**Sitio principal:** HTML, CSS, JavaScript y recursos locales; el README indica que la experiencia principal no necesita bibliotecas o fuentes externas.  
**Subproyecto Worker:** `cloudflare/crypto-challenge-worker/package.json`.

---

# ESPAÑOL

## 1. OpenPGP.js — dependencia del Worker

| Campo | Valor |
|---|---|
| Paquete npm | `openpgp` |
| Versión declarada | `6.3.3` |
| Uso | Operaciones OpenPGP del Worker del reto |
| Upstream | https://github.com/openpgpjs/openpgpjs |
| Licencia declarada por upstream para 6.3.3 | LGPL-3.0-or-later (`LGPL-3.0+`) |
| Texto de licencia conservado | [THIRD_PARTY_LICENSES/OPENPGPJS-LGPL-3.0.txt](THIRD_PARTY_LICENSES/OPENPGPJS-LGPL-3.0.txt) |

OpenPGP.js no es propiedad de xLFr4n. La dependencia conserva su licencia LGPL-3.0-or-later, copyright, avisos y condiciones. Si se redistribuye una copia o un bundle que incluya OpenPGP.js, deben revisarse y cumplirse las obligaciones LGPL que correspondan a esa forma de distribución. No se aplica la reserva propietaria de xLFr4n al código de OpenPGP.js.

## 2. Tipografía Outfit

El sitio contiene:

- `assets/fonts/outfit-wordmark.woff2`
- `assets/fonts/Outfit-OFL.txt`

La fuente Outfit corresponde a The Outfit Project Authors y está distribuida bajo SIL Open Font License 1.1 (OFL-1.1). El texto de licencia y atribución se conserva en `assets/fonts/Outfit-OFL.txt`.

La fuente y cualquier modificación de la Font Software siguen bajo OFL-1.1; no quedan relicenciadas por la licencia propietaria del sitio. Deben respetarse, entre otras, las restricciones de la OFL respecto de vender la fuente por sí sola y utilizar Reserved Font Names en versiones modificadas.

Upstream: https://github.com/Outfitio/Outfit-Fonts

## 3. Herramientas utilizadas por GitHub Actions

El workflow de Pages contiene estas acciones externas:

| Acción | Referencia usada | Licencia upstream identificada |
|---|---|---|
| `actions/checkout` | `v7` | MIT |
| `actions/setup-node` | `v4` | MIT |
| `actions/upload-artifact` | `v4` | MIT |
| `actions/configure-pages` | `v6` | MIT |
| `actions/upload-pages-artifact` | `v5` | MIT |
| `actions/deploy-pages` | `v5` | MIT |

La CI también instala herramientas temporales:
- `wrangler@4.171.1`, licencia declarada `MIT OR Apache-2.0`.
- `playwright`, instalado sin versión fijada en el comando del workflow; upstream declara Apache-2.0. Al no estar fijado, la versión concreta puede variar entre ejecuciones.

Estas herramientas de desarrollo y despliegue no se convierten en propiedad de xLFr4n. Deben conservarse sus avisos cuando se redistribuyan copias.

## 4. Plataforma Cloudflare

El Worker se ejecuta y despliega mediante servicios y APIs de Cloudflare Workers. El runtime, la plataforma, los servicios de despliegue y sus marcas pertenecen a Cloudflare y se rigen por sus condiciones. La inclusión de referencias a Cloudflare no supone afiliación ni transferencia de derechos.

## 5. Recursos gráficos, marcas y modelos

Los nombres, marcas, APIs, modelos, imágenes, fuentes, servicios y contenidos externos utilizados en el sitio o en el reto conservan sus propios derechos y licencias. Los elementos locales de identidad xLFr4n solo se consideran originales del titular en la medida en que su autoría y titularidad le correspondan. Esta sección concreta tres grupos que la revisión del 24 de diciembre de 2026 no nombraba.

### 5.1 Sprite de herramientas (`assets/stack-icons.svg`)

El sprite tiene 40 símbolos (`<symbol id>`), en este orden. La cuadrícula visible de la portada usa 36 iconos distintos. Fuera de esa cuadrícula, pero dentro del sprite, quedan `githubpages`, `svg`, `json` y `yaml`. `playwright` no está en el sprite ni en la cuadrícula.

El 26 de diciembre de 2026 se pidió `https://cdn.simpleicons.org/{slug}` para cada id. Treinta y tres respondieron HTTP 200 y siete respondieron HTTP 404. Simple Icons publica los iconos de su colección bajo CC0-1.0 (https://github.com/simple-icons/simple-icons). CC0 no concede derechos de marca. Este inventario no compara el path SVG local con el path upstream byte a byte: solo registra que el slug existía en el CDN. No se afirma que cada trazo sea un archivo sin modificar de Simple Icons.

| Orden | id | En la cuadrícula visible | CDN Simple Icons el 26-12-2026 | Tratamiento |
|---:|---|---|---|---|
| 1 | `html5` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 2 | `css` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 3 | `javascript` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 4 | `python` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 5 | `nodedotjs` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 6 | `gnubash` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 7 | `linux` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 8 | `archlinux` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 9 | `blackarch` | sí | 404 | No es Simple Icons. Marca trazada a partir del logotipo oficial de BlackArch. El color usado en el sitio es `#95ADED`. La marca sigue siendo de sus titulares. |
| 10 | `kalilinux` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 11 | `git` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 12 | `github` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 13 | `githubactions` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 14 | `githubpages` | no | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. Está en el sprite y no en la cuadrícula de 36. |
| 15 | `vercel` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 16 | `cloudflare` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 17 | `tailscale` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 18 | `burpsuite` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 19 | `wireshark` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 20 | `hackthebox` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 21 | `owasp` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 22 | `pytest` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 23 | `npm` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 24 | `threedotjs` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 25 | `sqlite` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 26 | `apple` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 27 | `openssl` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 28 | `svg` | no | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. Está en el sprite y no en la cuadrícula de 36. |
| 29 | `webgl` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 30 | `markdown` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 31 | `json` | no | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. Está en el sprite y no en la cuadrícula de 36. |
| 32 | `yaml` | no | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. Está en el sprite y no en la cuadrícula de 36. |
| 33 | `bspwm` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |
| 34 | `groq` | sí | 404 | No es Simple Icons. Marca de identificación dibujada en el sprite. El nombre y el logotipo oficial siguen siendo de su titular. |
| 35 | `nmap` | sí | 404 | No es Simple Icons. Marca de identificación dibujada en el sprite. El nombre y el logotipo oficial siguen siendo de su titular. |
| 36 | `vscode` | sí | 404 | No es Simple Icons. Marca de identificación dibujada en el sprite. El nombre y el logotipo oficial siguen siendo de su titular. |
| 37 | `scriptable` | sí | 404 | No es Simple Icons. Marca de identificación dibujada en el sprite. El nombre y el logotipo oficial siguen siendo de su titular. |
| 38 | `openpgp` | sí | 404 | No es Simple Icons. Marca de identificación dibujada en el sprite. El nombre y el logotipo oficial siguen siendo de su titular. No es la biblioteca OpenPGP.js de la sección 1. |
| 39 | `age` | sí | 404 | No es Simple Icons. Marca de identificación dibujada en el sprite. El nombre y el logotipo oficial siguen siendo de su titular. |
| 40 | `canvas` | sí | 200 | El slug existe en Simple Icons. Si el trazo local procede de esa colección, CC0-1.0 cubre el dibujo y no la marca. |

### 5.2 Nave (`assets/ship.js`)

La primera línea del archivo dice: «SpaceShip by JazOone, CC-BY-4.0, via BradPerbs/Helios.» Esa atribución coincide con el modelo Sketchfab «SpaceShip» de JazOone, https://sketchfab.com/3d-models/spaceship-6164a883f57f4f13938c3c5999bc0e1f, publicado como CC Attribution, y con `src/models/spaceship/license.txt` de https://github.com/BradPerbs/Helios, que lo identifica como CC-BY-4.0 y pide este crédito:

> This work is based on "SpaceShip" (https://sketchfab.com/3d-models/spaceship-6164a883f57f4f13938c3c5999bc0e1f) by JazOone (https://sketchfab.com/JazOone) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)

`assets/ship.js` no vende el glTF original: declara una malla dibujada en el contexto WebGL de la página. La reserva propietaria de xLFr4n no relicencia el modelo de JazOone. Hay que mantener la atribución. El texto CC-BY-4.0 completo no está copiado en el repositorio; la atribución que sí está es el comentario de `assets/ship.js` y esta entrada.

### 5.3 Texturas de la Tierra (`assets/planet/`)

Estos archivos están en el repositorio y **su procedencia no consta en el repositorio**. No se reclaman como originales de xLFr4n y no se les asigna una licencia de terceros que el árbol no documente:

- `assets/planet/2k_earth_color.jpeg`
- `assets/planet/2k_earth_night.jpeg`
- `assets/planet/2k_earth_clouds.jpeg`
- `assets/planet/2k_earth_specular.jpeg`
- `assets/planet/2k_earth_bump.jpg`

Los sombreadores `assets/planet/earth.frag.glsl` y `assets/planet/earth.vert.glsl` no traen un aviso de licencia de terceros. Hasta que la procedencia de las texturas quede anotada en el propio repositorio, no deben tratarse como material propio libre de cargas ajenas.

## 6. Mantenimiento

Al actualizar `openpgp`, Outfit, Wrangler, Playwright, acciones de GitHub, el sprite `assets/stack-icons.svg`, `assets/ship.js`, las texturas `assets/planet/2k_earth_*`, otras fuentes o servicios Cloudflare, actualiza este inventario y los textos de licencia correspondientes. No cambies la licencia upstream de OpenPGP.js, la OFL de Outfit ni la CC-BY-4.0 del modelo de JazOone. No des por propia una textura cuya procedencia no conste.

---

# ENGLISH

## 1. OpenPGP.js — Worker dependency

| Field | Value |
|---|---|
| npm package | `openpgp` |
| Declared version | `6.3.3` |
| Use | OpenPGP operations in the challenge Worker |
| Upstream | https://github.com/openpgpjs/openpgpjs |
| Upstream license declared for 6.3.3 | LGPL-3.0-or-later (`LGPL-3.0+`) |
| Preserved license text | [THIRD_PARTY_LICENSES/OPENPGPJS-LGPL-3.0.txt](THIRD_PARTY_LICENSES/OPENPGPJS-LGPL-3.0.txt) |

OpenPGP.js is not owned by xLFr4n. The dependency retains its LGPL-3.0-or-later license, copyright, notices and terms. If a copy or bundle including OpenPGP.js is redistributed, the LGPL obligations applicable to that form of distribution must be reviewed and met. xLFr4n's proprietary reservation does not apply to OpenPGP.js code.

## 2. Outfit typeface

The site contains:

- `assets/fonts/outfit-wordmark.woff2`
- `assets/fonts/Outfit-OFL.txt`

The Outfit typeface is attributed to The Outfit Project Authors and distributed under the SIL Open Font License 1.1 (OFL-1.1). The license and attribution text are preserved in `assets/fonts/Outfit-OFL.txt`.

The font and any modification of the Font Software remain under OFL-1.1 and are not relicensed by the site's proprietary license. The OFL requirements must be respected, including restrictions on selling the Font Software by itself and using Reserved Font Names in Modified Versions.

Upstream: https://github.com/Outfitio/Outfit-Fonts

## 3. Tools used by GitHub Actions

The Pages workflow contains the following external actions:

| Action | Reference used | Identified upstream license |
|---|---|---|
| `actions/checkout` | `v7` | MIT |
| `actions/setup-node` | `v4` | MIT |
| `actions/upload-artifact` | `v4` | MIT |
| `actions/configure-pages` | `v6` | MIT |
| `actions/upload-pages-artifact` | `v5` | MIT |
| `actions/deploy-pages` | `v5` | MIT |

CI also installs temporary tools:
- `wrangler@4.171.1`, declared license `MIT OR Apache-2.0`.
- `playwright`, installed without a pinned version in the workflow command; upstream declares Apache-2.0. Since it is not pinned, the exact version may vary between runs.

These development and deployment tools do not become xLFr4n property. Their notices must be retained when copies are redistributed.

## 4. Cloudflare platform

The Worker runs and is deployed through Cloudflare Workers services and APIs. The runtime, platform, deployment services and trademarks belong to Cloudflare and are subject to its terms. References to Cloudflare do not imply affiliation or transfer of rights.

## 5. Graphical assets, trademarks and models

Names, trademarks, APIs, models, images, fonts, services and external content used by the site or the challenge retain their own rights and licenses. Local xLFr4n identity assets are treated as rights-holder originals only to the extent their authorship and ownership belong to the rights holder. This section names three groups that the 24 December 2026 review did not.

### 5.1 Tool sprite (`assets/stack-icons.svg`)

The sprite contains 40 symbols (`<symbol id>`), in this order. The visible homepage grid uses 36 distinct icons. Still in the sprite, but not on that grid, are `githubpages`, `svg`, `json` and `yaml`. `playwright` is in neither the sprite nor the grid.

On 26 December 2026 `https://cdn.simpleicons.org/{slug}` was requested for each id. Thirty-three returned HTTP 200 and seven returned HTTP 404. Simple Icons publishes the icons in its collection under CC0-1.0 (https://github.com/simple-icons/simple-icons). CC0 does not grant trademark rights. This inventory does not compare the local SVG path with the upstream path byte for byte: it only records that the slug existed on the CDN. It does not claim that every local path is an unmodified Simple Icons file.

| Order | id | On the visible grid | Simple Icons CDN on 2026-12-26 | Treatment |
|---:|---|---|---|---|
| 1 | `html5` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 2 | `css` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 3 | `javascript` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 4 | `python` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 5 | `nodedotjs` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 6 | `gnubash` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 7 | `linux` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 8 | `archlinux` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 9 | `blackarch` | yes | 404 | Not a Simple Icons glyph. Mark traced from the official BlackArch logo. The color used on the site is `#95ADED`. The trademark stays with its owners. |
| 10 | `kalilinux` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 11 | `git` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 12 | `github` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 13 | `githubactions` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 14 | `githubpages` | no | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. It is in the sprite and not on the 36-icon grid. |
| 15 | `vercel` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 16 | `cloudflare` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 17 | `tailscale` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 18 | `burpsuite` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 19 | `wireshark` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 20 | `hackthebox` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 21 | `owasp` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 22 | `pytest` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 23 | `npm` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 24 | `threedotjs` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 25 | `sqlite` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 26 | `apple` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 27 | `openssl` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 28 | `svg` | no | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. It is in the sprite and not on the 36-icon grid. |
| 29 | `webgl` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 30 | `markdown` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 31 | `json` | no | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. It is in the sprite and not on the 36-icon grid. |
| 32 | `yaml` | no | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. It is in the sprite and not on the 36-icon grid. |
| 33 | `bspwm` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |
| 34 | `groq` | yes | 404 | Not a Simple Icons glyph. Identification mark drawn in the sprite. The name and official logo stay with their owner. |
| 35 | `nmap` | yes | 404 | Not a Simple Icons glyph. Identification mark drawn in the sprite. The name and official logo stay with their owner. |
| 36 | `vscode` | yes | 404 | Not a Simple Icons glyph. Identification mark drawn in the sprite. The name and official logo stay with their owner. |
| 37 | `scriptable` | yes | 404 | Not a Simple Icons glyph. Identification mark drawn in the sprite. The name and official logo stay with their owner. |
| 38 | `openpgp` | yes | 404 | Not a Simple Icons glyph. Identification mark drawn in the sprite. The name and official logo stay with their owner. This is not the OpenPGP.js library in section 1. |
| 39 | `age` | yes | 404 | Not a Simple Icons glyph. Identification mark drawn in the sprite. The name and official logo stay with their owner. |
| 40 | `canvas` | yes | 200 | The slug exists on Simple Icons. If the local path comes from that collection, CC0-1.0 covers the drawing and not the trademark. |

### 5.2 Ship (`assets/ship.js`)

The first line of the file says: "SpaceShip by JazOone, CC-BY-4.0, via BradPerbs/Helios." That attribution matches the Sketchfab model "SpaceShip" by JazOone, https://sketchfab.com/3d-models/spaceship-6164a883f57f4f13938c3c5999bc0e1f, published as CC Attribution, and `src/models/spaceship/license.txt` in https://github.com/BradPerbs/Helios, which identifies it as CC-BY-4.0 and asks for this credit:

> This work is based on "SpaceShip" (https://sketchfab.com/3d-models/spaceship-6164a883f57f4f13938c3c5999bc0e1f) by JazOone (https://sketchfab.com/JazOone) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)

`assets/ship.js` does not vendor the original glTF: it declares a mesh drawn in the page's WebGL context. xLFr4n's proprietary reservation does not relicense JazOone's model. The attribution has to stay. The full CC-BY-4.0 text is not copied into the repository; the attribution that is present is the comment in `assets/ship.js` and this entry.

### 5.3 Earth textures (`assets/planet/`)

These files are in the repository and **their provenance is not recorded in the repository**. They are not claimed as xLFr4n originals and they are not assigned a third-party license that the tree does not document:

- `assets/planet/2k_earth_color.jpeg`
- `assets/planet/2k_earth_night.jpeg`
- `assets/planet/2k_earth_clouds.jpeg`
- `assets/planet/2k_earth_specular.jpeg`
- `assets/planet/2k_earth_bump.jpg`

The shaders `assets/planet/earth.frag.glsl` and `assets/planet/earth.vert.glsl` carry no third-party license notice. Until the provenance of the textures is recorded in the repository itself, they must not be treated as original material free of someone else's rights.

## 6. Maintenance

When updating `openpgp`, Outfit, Wrangler, Playwright, GitHub Actions, the `assets/stack-icons.svg` sprite, `assets/ship.js`, the `assets/planet/2k_earth_*` textures, other fonts or Cloudflare services, update this inventory and the relevant license texts. Do not change the upstream license of OpenPGP.js, the OFL license of Outfit, or the CC-BY-4.0 license of JazOone's model. Do not treat a texture as original when its provenance is not recorded.
