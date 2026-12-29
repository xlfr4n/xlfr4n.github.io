# Lanzamiento del reto — no autorizado

Este documento no abre el reto. `CHALLENGE_ENABLED`, `REGISTRATION_ENABLED` y `COMPLETION_ADMIN_ENABLED` siguen en `false`. No se rota ningún secreto. No se despliega.

## Distinción

| Pieza | Implementado | Probado en local | Desplegado | Pendiente de autorización |
|---|---|---|---|---|
| Página `/reto/` con compuertas cerradas | sí | sí | sí, GitHub Pages al fusionar | no abrir `data-enabled` |
| Reglas y privacidad | borrador | revisión de texto | al fusionar | confirmar base jurídica, plazo, forma del responsable y encargo |
| Clave pública `97DB EF58…A40B 18A1` | publicada | huella y cifrado de prueba | el archivo ya está en `main` | confirmar que la privada sigue en tu poder |
| Texto del primer sobre | no en el árbol; quedó en el historial de `5b2466a` | no con la frase real | no | copiarlo en local a `.secrets` y sellar |
| `edition-v1.envelope.json` | no | no con la frase real | no | sí, después del sellado |
| Registro OpenPGP | sí | openpgp y GnuPG en local | código no redeployado | abrir `REGISTRATION_ENABLED` y el formulario |
| Tarjetas HMAC | sí | lote efímero en memoria | secreto de firma ya presente, según tu captura | emitir el lote real y destruir el de ensayo |
| Administración | sí | el runtime local la cubre | `COMPLETION_ADMIN_TOKEN` no está | crearlo sin abrir el canje |
| PGPony en un iPhone | instrucciones | no hay terminal PGPony aquí | no | ensayo manual |
| Safari y los 600.000 de PBKDF2 | motor igual | tiempo medido en este entorno, no en un iPhone | no | medir en tu iPhone antes de abrir el sobre |

El despliegue `9707494b` lo mostraste tú. No se ha descargado el paquete ni se ha publicado otro desde esta revisión; no se puede afirmar que su código coincida con esta rama.

## Nombres, sin valores

Variables que ya están y no se tocan hasta la orden de apertura:

- `ALLOWED_ORIGIN` = `https://xlfr4n.github.io`
- `CHALLENGE_ENABLED` = `false`
- `REGISTRATION_ENABLED` = `false`
- `REQUIRE_REGISTERED_PARTICIPANT` = `true`
- `COMPLETION_ADMIN_ENABLED` = `false`

Secretos:

- `CHALLENGE_SIGNING_KEY`: presente, según tu captura. No regenerar.
- `RATE_LIMIT_SECRET`: presente, según tu captura. No regenerar.
- `COMPLETION_ADMIN_TOKEN`: no aparece. Se crea una sola vez, en local, con 43 caracteres URL-safe, permisos 600, y se sube con `wrangler secret put`. Ese comando publica una versión. No lo ejecutes todavía.

Binding:

- `CHALLENGE_STATE`, clase `ChallengeState`, SQLite. En tu captura: `xlfr4n-crypto-challenge_ChallengeState`.

Archivos que no se suben, todos bajo `cloudflare/crypto-challenge-worker/.secrets/`:

- `edition-v1-passphrase.txt`, la frase que ya existe. La escribes tú. No la pegues en el chat ni en git.
- `edition-v1-message.txt`, lo escribes tú. No lo subas. El script solo comprueba que el archivo privado es legible y no imprime el texto.
- `organizer-private.asc` y su contraseña, aparte.
- `completion-admin-token.txt`
- `cards/edition-v1-cards-*.txt` y el HTML imprimible derivado.

## Bloqueo

La frase de apertura no está en esta máquina. Sin ella no se genera el JSON real. No se inventa otra.

## Historial público del primer sobre

El commit `5b2466a` publicó el texto completo del primer sobre en `scripts/edition-v1-message.mjs`, incluidas las instrucciones operativas y la plantilla de entrega. No publicó la frase de apertura, el sello, la matriz, la ubicación física ni la respuesta final. El texto sigue siendo legible desde el historial público de GitHub aunque el commit `296429c` lo quitara del árbol actual. Por tanto, ese contenido no puede tratarse como secreto ni como recompensa exclusiva por abrir el sobre. Solo se puede reutilizar si se acepta que son instrucciones ya públicas; si el sobre debe revelar contenido reservado, hay que redactar un mensaje nuevo antes de sellarlo.

## Cuando autorices el sellado, y todavía sin abrir

Desde `cloudflare/crypto-challenge-worker/`:

```sh
install -m 700 -d .secrets
install -m 600 /dev/null .secrets/edition-v1-message.txt
# escribe ahí el texto del sobre, en local; no lo copies a git ni al chat
install -m 600 /dev/null .secrets/edition-v1-passphrase.txt
# edita ese archivo en local con la frase ya existente; no la copies a git
node scripts/edition-v1-message.mjs
node scripts/seal-challenge-envelope.mjs \
  --input-file .secrets/edition-v1-message.txt \
  --passphrase-file .secrets/edition-v1-passphrase.txt \
  > ../../reto/edition-v1.envelope.json
```

Comprueba en local que abre con la frase y que una frase distinta falla. Borra la frase del historial de shell. Revisa el JSON y confirma que no contiene el texto en claro. El formulario del sobre sigue en `data-enabled="false"` hasta el ensayo en el iPhone.

Mide el descifrado en Safari. 600.000 iteraciones de PBKDF2 pueden tardar unos segundos. Si el teléfono mata la pestaña, no abras el formulario.

## Cuando autorices el ensayo administrativo

Sigue con el canje y el registro en `false`.

1. Genera el token administrativo en local. No lo imprimas en un issue.
2. `npx wrangler secret put COMPLETION_ADMIN_TOKEN` publica versión. Confirma antes que `whoami` es tu cuenta y que no sustituyes los otros dos secretos.
3. Para usar `npm run admin` hay que poner `COMPLETION_ADMIN_ENABLED=true` en un despliegue. Eso también publica. El registro y el canje se quedan en `false`.
4. `npm run admin -- roster` debe responder sin mostrar el token.
5. Emite un lote pequeño de ensayo, imprímelo con `node scripts/render-cards.mjs`, canjea en un Worker de prueba local — no en producción — y borra `.secrets/cards/`.
6. No emitas el lote definitivo hasta decidir la cantidad.

`wrangler secret put` y `wrangler deploy` no se usan para investigar. Los logs siguen apagados.

## Ensayo PGPony

En el teléfono, con una clave de prueba que no sea la tuya de organizador:

1. Copia el desafío sin cambiar saltos de línea.
2. Firma separada, ASCII, bloque `-----BEGIN PGP SIGNATURE-----`.
3. No uses la firma en claro. El Worker la rechaza a propósito.
4. Cifra un mensaje de prueba para `reto/challenge-public-key.asc` y comprueba que puedes abrirlo con tu privada.

GnuPG y OpenPGP.js ya se cruzan en la prueba local. Eso no sustituye el ensayo en PGPony.

## Lo que este CI no ha probado

El workflow anterior pasó WebKit y Chromium de Playwright, y GnuPG con OpenPGP.js. En esta revisión se ha añadido Firefox de escritorio; el resultado del nuevo CI aún está pendiente. No se ha ejecutado, y esta rama no lo da por hecho:

- PGPony en un iPhone. Nadie ha firmado ni cifrado con esa aplicación.
- Safari en iOS. El WebKit de Playwright no es el Safari del iPhone. Falta medir PBKDF2 de 600.000 iteraciones en el teléfono.
- Firefox de escritorio: se ha añadido al workflow de Playwright en esta rama; falta confirmar el resultado del CI actual. No cubre Firefox móvil.
- El ensayo completo. Falta copiar el texto del sobre a `.secrets`, sellarlo con la frase que ya existe, abrirlo en el iPhone, crear `COMPLETION_ADMIN_TOKEN`, emitir un lote de prueba y destruirlo. Solo después, y con otra orden, se abrirían las compuertas. Siguen cerradas.

## Apertura, solo con una orden distinta de esta

1. Privacidad confirmada: responsable, base, plazo, encargados.
2. Sobre sellado, probado en el iPhone, formulario todavía cerrado hasta ese momento.
3. Canal de entrega decidido. Hoy no hay dirección publicada.
4. Lote real custodiado.
5. Entonces, y solo entonces: `data-enabled="true"` en las cuatro compuertas de la página (preludio, sobre, registro y canje) y `REGISTRATION_ENABLED` junto con `CHALLENGE_ENABLED` en el Worker. `COMPLETION_ADMIN_ENABLED` solo mientras operes, si no quieres dejarla abierta.
6. Despliegue consciente. No forma parte de esta rama.
