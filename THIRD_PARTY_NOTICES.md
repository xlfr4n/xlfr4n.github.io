# THIRD-PARTY NOTICES
## Inventario de componentes externos — xLFr4n / Portfolio

**Fecha de revisión:** 24 de diciembre de 2026  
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

## 5. Recursos y marcas externas

Los nombres, marcas, APIs, modelos, imágenes, fuentes, servicios y contenidos externos utilizados en el sitio o en el reto conservan sus propios derechos y licencias. Los elementos locales de identidad xLFr4n solo se consideran originales del titular en la medida en que su autoría y titularidad le correspondan.

## 6. Mantenimiento

Al actualizar `openpgp`, Outfit, Wrangler, Playwright, acciones de GitHub, recursos de fuentes o servicios Cloudflare, actualiza este inventario y los textos de licencia correspondientes. No cambies la licencia upstream de OpenPGP.js ni la OFL de Outfit.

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

## 5. External assets and trademarks

Names, trademarks, APIs, models, images, fonts, services and external content used by the site or challenge retain their own rights and licenses. Local xLFr4n identity assets are treated as rights-holder originals only to the extent their authorship and ownership belong to the rights holder.

## 6. Maintenance

When updating `openpgp`, Outfit, Wrangler, Playwright, GitHub Actions, font assets or Cloudflare services, update this inventory and the relevant license texts. Do not change the upstream license of OpenPGP.js or the OFL license of Outfit.
