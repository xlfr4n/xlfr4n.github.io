# Validador privado del reto criptográfico

**Estado (10 de diciembre de 2026):** `main` contiene registro PGP, estadísticas agregadas, verificación final fuera del Worker, emisión administrativa de tarjetas y creación local de la clave PGP oficial. El último commit revisado y GitHub Pages han superado CI. El Worker actualizado todavía debe desplegarse en Cloudflare. Los secretos de producción existentes se conservan; no deben regenerarse. `CHALLENGE_ENABLED=false`, `REGISTRATION_ENABLED=false` y `COMPLETION_ADMIN_ENABLED=false`: el registro, el canje y la administración permanecen cerrados. El organizador confirma que la estación física ya está instalada y visible. El kit y los archivos con sello/frase reales permanecen privados; **no vuelvas a ejecutar el generador de estación ni regeneres el panel de esta edición**.

Endpoint actual: [`https://xlfr4n-crypto-challenge.xlfr4n.workers.dev`](https://xlfr4n-crypto-challenge.xlfr4n.workers.dev).

## Qué hace

- Acepta únicamente `POST /api/verify` desde `https://xlfr4n.github.io` y solo cuando `CHALLENGE_ENABLED` vale exactamente `true`. Con el valor predeterminado `false`, el servidor devuelve `503` antes de procesar el código o llegar al Durable Object.
- Verifica un código firmado con HMAC-SHA-256. Cada tarjeta lleva un identificador aleatorio de 128 bits, un nonce aleatorio de 256 bits y una firma; no se publica un hash de la respuesta.
- Consume cada identificador una sola vez. El identificador usado y la hora se guardan en SQLite dentro de un Durable Object; el texto completo del código no se almacena.
- Limita a 10 intentos por IP cada 15 minutos. El Worker deriva un identificador HMAC de la IP y solo almacena ese valor, no la IP original.
- Devuelve un resultado de sí/no. Los códigos incorrectos y los ya consumidos comparten el mismo mensaje.
- No registra códigos, claves, IPs ni cuerpos de petición en logs de aplicación.

Se utiliza un Durable Object SQLite porque las comprobaciones y consumos deben ser consistentes y atómicos. No se usa un contador KV eventual ni el Rate Limiting API aproximado para la condición de un solo uso.

**Límite de CORS:** aceptar el encabezado `Origin` del portfolio solo restringe el acceso desde navegadores normales; no autentica al cliente, porque un script externo puede enviar ese encabezado manualmente. El Worker asume que el endpoint es público y protege el canje mediante firma HMAC, límite por IP y consumo atómico. El límite por IP tampoco impide una distribución de intentos entre muchas direcciones IP.

**Cuotas Workers Free documentadas actualmente:** hasta 100.000 peticiones Worker/día; para Durable Objects SQLite, 100.000 peticiones/día, 5 millones de filas leídas/día, 100.000 filas escritas/día y 5 GB de almacenamiento total. Si se alcanza una cuota del plan gratuito, las operaciones correspondientes fallan hasta el siguiente reinicio diario; no se convierten en consumo facturable del plan Free. El reto debe mantenerse de bajo volumen y no anunciarse como un servicio de alta disponibilidad. Consulta [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) y [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

## Secretos de producción: conservar los existentes

Los secretos `CHALLENGE_SIGNING_KEY` y `RATE_LIMIT_SECRET` ya están configurados en Cloudflare. **No regeneres, sustituyas ni vuelvas a cargar estos dos secretos.** Rotar `CHALLENGE_SIGNING_KEY` invalidaría todas las tarjetas todavía no canjeadas; rotar cualquiera de los dos secretos sin un plan de migración podría romper la validación o los límites de intentos. Más adelante se creará un tercer secreto independiente, `COMPLETION_ADMIN_TOKEN`, siguiendo el procedimiento específico de este README.

Los valores de los secretos no se pueden recuperar desde el repositorio y no deben copiarse a GitHub, capturas, terminales compartidos ni conversaciones. Un despliegue normal del Worker conserva los secretos existentes de Cloudflare.

La administración privada utiliza `COMPLETION_ADMIN_TOKEN`: `GET /api/admin/participant?alias=...` consulta un alias; `GET /api/admin/participants` devuelve el roster solo al organizador; `POST /api/admin/issue-cards` emite tarjetas; `POST /api/admin/delete-participant` borra un registro por alias y huella; y `POST /api/admin/complete` marca la participación como completada después de la revisión. Ninguna ruta administrativa es pública ni devuelve credenciales de sesión o claves privadas.

El secreto todavía no debe configurarse ni activarse: se aprovisionará en una fase posterior, una vez superadas las pruebas locales. Nunca reutilices `CHALLENGE_SIGNING_KEY` ni `RATE_LIMIT_SECRET` para esta finalidad.

### Autenticar y desplegar

Desde este directorio, con Node.js y npm disponibles, instala primero OpenPGP.js, necesario para verificar las firmas de los participantes:

```sh
npm install --ignore-scripts --no-audit --no-fund
```

Después autentica y valida la configuración:

```sh
npx wrangler login
npx wrangler whoami
npx wrangler deploy --dry-run --outdir /tmp/xlfr4n-challenge-worker-dist
npx wrangler deploy
```

El primer comando abre la autorización de Cloudflare en el navegador; el segundo permite comprobar qué cuenta se ha autenticado. El `dry-run` compila y valida la configuración sin publicar nada. El último comando crea el Worker y el namespace SQLite. En el primer despliegue, el endpoint responde `503` hasta que estén cargados los dos secretos.

### Generar la clave PGP oficial

Una vez que se vaya a preparar la edición, genera el par oficial con:

```sh
npm run generate-organizer-key
```

El programa solicita dos veces una contraseña (entrada oculta, mínimo 16 bytes), genera una clave de cifrado OpenPGP, comprueba que la privada puede abrirse con esa contraseña y guarda:

- Privada cifrada: `.secrets/organizer-private.asc`, permisos `600`. **Nunca subir al repositorio ni a Cloudflare.**
- Pública: `reto/challenge-public-key.asc`, permisos `644`. Esta sí se publicará para que los participantes cifren sus entregas.

**Custodia importante:** si ejecutas el generador desde GitHub Codespaces, el archivo privado cifrado queda temporalmente en una VM alojada por GitHub, aunque esté excluido de Git. Descarga una copia cifrada a un almacenamiento privado bajo tu control y conserva la contraseña por separado; no dependas solo de la persistencia del Codespace. No compartas la clave ni la contraseña. Si se pierde la contraseña, la clave privada no se podrá recuperar.

### Administración privada de participantes

Una vez que la operación administrativa esté activada en producción y exista el token local, puedes consultar el roster privado, revisar un alias, completar una participación o tramitar un borrado:

```sh
node scripts/admin.mjs roster
node scripts/admin.mjs lookup ALIAS
node scripts/admin.mjs complete ALIAS
node scripts/admin.mjs delete ALIAS
```

La clave pública se guarda en `.secrets/participants/ALIAS.public.asc`; el script no la imprime completa. `roster` solo muestra alias, estado y validación de tarjeta en el terminal privado del organizador. `delete` exige escribir `BORRAR ALIAS`, elimina el registro de SQLite y los ficheros locales conocidos del alias. Para poder limpiar los adjuntos locales, el mensaje recibido se debe guardar como `ALIAS-nombre.asc` o `.pgp`. El correo original y sus metadatos deben borrarse aparte del buzón privado cuando proceda. El token se lee desde `.secrets/completion-admin-token.txt` y el archivo debe tener permisos `600`.

El comando `complete` exige un informe local `ALIAS-...-verified.txt` creado por `verify-submission`, comprueba que la tarjeta está validada y que el informe contiene alias, huella y respuesta de 24 letras; después muestra la lista de revisiones y exige escribir `APROBAR ALIAS`. La decisión final sigue siendo humana. El comando `delete` exige `BORRAR ALIAS`, elimina el registro de SQLite y los ficheros locales conocidos; el correo del buzón privado se elimina manualmente.

No crees ni cargues el token todavía. Se aprovisionará cuando se realice el despliegue del Worker actualizado.

### Emisión privada de tarjetas

La vía recomendada de producción no necesita recuperar ni copiar `CHALLENGE_SIGNING_KEY`. Una vez desplegada la versión actual del Worker, cargado el token administrativo y habilitado `COMPLETION_ADMIN_ENABLED=true` (manteniendo el registro y el canje cerrados), emite el lote:

```sh
npm run admin -- issue 20
```

El Worker firma los códigos con su secreto existente y devuelve el lote una sola vez a la CLI autenticada. La CLI valida el formato y lo guarda en `.secrets/cards/` con permisos `600`; no imprime los códigos. Cambia la cantidad según el número de tarjetas que se entregará, entre 1 y 50. Entrega una tarjeta por participante y conserva el listado privado. No incluyas el archivo en commits, capturas ni mensajes.

El endpoint `POST /api/admin/issue-cards` exige el mismo token independiente `COMPLETION_ADMIN_TOKEN` que las demás operaciones administrativas. No devuelve la clave HMAC ni permite emitir tarjetas desde el navegador. El generador offline `scripts/generate-codes.mjs` se mantiene para pruebas/uso local controlado y requiere una copia local de la clave HMAC; no es la ruta recomendada para la edición de producción.

### Crear el token administrativo (solo preparación de producción)

No lo crees hasta que se vaya a desplegar la versión actual del Worker. Genera un valor independiente de 32 bytes, guárdalo localmente con permisos 600 y súbelo por stdin para que no aparezca en pantalla:

```sh
umask 077
mkdir -p .secrets
chmod 700 .secrets
openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n' > .secrets/completion-admin-token.txt
chmod 600 .secrets/completion-admin-token.txt
cat .secrets/completion-admin-token.txt | npx wrangler secret put COMPLETION_ADMIN_TOKEN
```

`wrangler secret put` crea una nueva versión del Worker y la despliega inmediatamente; en ese momento `COMPLETION_ADMIN_ENABLED` debe seguir en `false`. Después, para las operaciones privadas de administración, se habilitará esa compuerta manteniendo todavía `CHALLENGE_ENABLED=false` y `REGISTRATION_ENABLED=false`. El valor local y el de Cloudflare deben ser el mismo. No imprimas, pegues ni envíes el contenido del archivo.

### No volver a cargar secretos

No vuelvas a cargar `CHALLENGE_SIGNING_KEY` ni `RATE_LIMIT_SECRET`: los valores ya existen y el despliegue normal los conserva. El único `secret put` planificado es el del nuevo `COMPLETION_ADMIN_TOKEN`, siguiendo la sección anterior. Si Wrangler indica que falta uno de los dos secretos existentes, detente; no lo regeneres ni lo sustituyas.

## Estación física de esta edición

El organizador confirma que la estación física ya está instalada y visible. **No vuelvas a ejecutar `.secrets/physical-station.mjs` ni regeneres el panel** para esta edición: crearías una matriz y una frase distintas de las que ya están colocadas. El kit privado del organizador sigue siendo la referencia técnica; la matriz, la frase y la ubicación no se guardan en este repositorio.

La frase existente se utilizará más adelante para preparar el sobre real con `scripts/seal-challenge-envelope.mjs`. No copies la frase a argumentos, terminales compartidos, commits, issues o conversaciones.

## Despliegue desde GitHub Codespaces (también desde iPhone)

Esta es la ruta recomendada si no tienes el PC disponible. **Primero reutiliza el Codespace que ya abriste para este repositorio.** Solo si ya no existe o no puedes acceder a él, abre `xlfr4n/xlfr4n.github.io` en GitHub y crea uno desde **Code → Codespaces → Create codespace on main**. No hace falta modificar ni subir ficheros locales para completar este procedimiento.

En el terminal de Codespaces ejecuta:

```sh
cd /workspaces/xlfr4n.github.io/cloudflare/crypto-challenge-worker
```

Comprueba que estás en la carpeta correcta:

```sh
pwd
```

Debe terminar en `/cloudflare/crypto-challenge-worker`.

### 1. Reutilizar el entorno existente

No crees otro Codespace si ya tienes uno abierto para este repositorio. Si el entorno anterior sigue disponible, reutilízalo y comprueba la carpeta actual:

```sh
cd /workspaces/xlfr4n.github.io/cloudflare/crypto-challenge-worker
pwd
git status --short
```

No regeneres los secretos de producción ni el panel físico de esta edición. La carpeta `.secrets` solo se utilizará en las fases descritas para crear el token administrativo y la clave PGP oficial; no guardes esos archivos en el repositorio.

### 2. Comprobar la autorización de Cloudflare

Primero ejecuta:

```sh
npx wrangler whoami
```

Si identifica correctamente tu cuenta de Cloudflare, no necesitas volver a iniciar sesión. Solo si indica que no hay sesión válida, ejecuta `npx wrangler login`, completa la autorización en Safari y vuelve a comprobar con `npx wrangler whoami`. No pegues aquí enlaces de autorización, tokens ni credenciales.

### 3. Instalar dependencias, validar y desplegar

Instala OpenPGP.js, necesario para la verificación de firmas:

```sh
npm install --ignore-scripts --no-audit --no-fund
```

Primero realiza una compilación sin publicar:

```sh
npx wrangler deploy --dry-run --outdir /tmp/xlfr4n-challenge-worker-dist
```

Solo si termina correctamente, crea el Worker y el almacenamiento SQLite:

```sh
npx wrangler deploy
```

El `dry-run` solo compila y valida: no publica cambios. El despliegue real se hará únicamente después de comprobar que `whoami` identifica la cuenta correcta y que el `dry-run` termina sin errores. La dirección `workers.dev` ya está definida y no debe cambiarse.

### 4. No modificar secretos

En este paso no ejecutes `wrangler secret put`: el despliegue normal conserva `CHALLENGE_SIGNING_KEY` y `RATE_LIMIT_SECRET`. El único alta de secreto prevista es `COMPLETION_ADMIN_TOKEN`, y se realiza una sola vez en la sección «Crear el token administrativo». Si Wrangler informa de que falta alguno de los dos secretos existentes, detente; nunca los regeneres ni los sustituyas.

### 5. Comprobar el endpoint sin gastar intentos

Sustituye `<WORKER_URL>` por la dirección `workers.dev` obtenida en el despliegue:

```sh
curl -i -X OPTIONS '<WORKER_URL>/api/verify' \
  -H 'Origin: https://xlfr4n.github.io'
```

Debe devolver `204` y `Access-Control-Allow-Origin: https://xlfr4n.github.io`. Esta comprobación no envía ningún código ni consume una oportunidad. No pruebes todavía tarjetas reales.

**No emitas el lote definitivo todavía.** La ruta de producción será `npm run admin -- issue N` después de que el Worker actualizado esté desplegado, el token administrativo esté aprovisionado y `COMPLETION_ADMIN_ENABLED=true`. El registro y el canje permanecerán cerrados durante esa preparación.

## Generar códigos físicos

Usa la misma clave de firma guardada en el fichero local privado:

```sh
node scripts/generate-codes.mjs --count 20
```

También puedes indicar un fichero de clave distinto:

```sh
node scripts/generate-codes.mjs --count 20 --key-file .secrets/challenge-signing-key.txt
```

Este generador offline requiere una copia local de la clave HMAC original y no es la ruta recomendada para la edición de producción. Para emitir el lote definitivo, usa `npm run admin -- issue N`, que genera los códigos en el Worker y guarda el resultado local en `.secrets/cards/`.

Si rotas `CHALLENGE_SIGNING_KEY`, todos los códigos aún no utilizados dejan de ser válidos. Los identificadores ya consumidos permanecen registrados.

## Integración con la página

La URL pública ya está añadida a `connect-src` de la CSP de `reto/index.html`, y el cliente `reto/challenge.js` está enlazado con el formulario. La compuerta de la página conserva `data-enabled="false"` y la compuerta autoritativa del servidor conserva `CHALLENGE_ENABLED="false"`. Tras desplegar esta configuración, el endpoint responderá `503` a cualquier intento de canje hasta que se active expresamente.

Antes de abrir la participación todavía habrá que:

1. Redactar el preludio público y el texto final del sobre; la estación física ya está instalada y no debe regenerarse.
2. Generar la clave PGP oficial con `npm run generate-organizer-key`; publicar únicamente `reto/challenge-public-key.asc`.
3. Confirmar el canal de recepción privada y el aviso de privacidad.
4. Desplegar la versión actual del Worker, provisionar el token administrativo y emitir las tarjetas definitivas con `npm run admin -- issue N`.
5. Ensayar registro, apertura del sobre, canje único y entrega final desde Safari/iPhone y escritorio.
6. Solo tras superar el ensayo, habilitar `REGISTRATION_ENABLED`, `CHALLENGE_ENABLED` y las tres compuertas `data-enabled` de la interfaz.

Hasta completar esos pasos, `/reto/` debe seguir mostrando **EN PREPARACIÓN** y el canje debe permanecer cerrado.

## Prueba básica del endpoint

El endpoint requiere un encabezado Origin permitido y JSON. No pruebes con un código real de tarjeta: un envío correcto lo consume de forma irreversible.

```sh
curl -i https://<worker>.workers.dev/api/verify \
  -H 'Origin: https://xlfr4n.github.io' \
  -H 'Content-Type: application/json' \
  --data '{"code":"codigo-de-prueba-no-valido"}'
```

Un código incorrecto devuelve `ok: false`; un código correcto y no utilizado devuelve `ok: true`. El intento de prueba consume una de las 10 oportunidades de esa IP durante la ventana actual.

## Límites conocidos

Un código individual y de un solo uso reduce la reutilización después de canjearlo, pero no impide que alguien lo comparta antes de utilizarlo. Una persona también puede retransmitir una observación física a una IA. El diseño exige el paso humano externo; no demuestra que nadie haya usado asistencia de IA.

El límite por IP puede afectar a participantes que comparten una red. Se ha escogido un límite conservador de 10 intentos en 15 minutos, que se podrá ajustar antes de abrir el reto.


## Registro privado PGP y estadísticas

La implementación de registro PGP y contadores agregados está descrita en [docs/CRYPTO-CHALLENGE-REGISTRATION.md](../../docs/CRYPTO-CHALLENGE-REGISTRATION.md). Usa OpenPGP.js para verificar en el Worker una firma separada sobre un desafío aleatorio. Los alias y claves públicas se almacenan en Durable Objects SQLite; el endpoint público de estadísticas devuelve únicamente los contadores de participantes en progreso y completados.

La configuración mantiene `REGISTRATION_ENABLED=false`, `CHALLENGE_ENABLED=false` y `REQUIRE_REGISTERED_PARTICIPANT=true`. No abras el registro ni el canje antes de completar las pruebas locales y la revisión de privacidad. La credencial de participante se conserva en sessionStorage y puede renovarse demostrando de nuevo la posesión de la misma clave.


**Importante sobre los contadores:** canjear la tarjeta solo registra que la tarjeta fue validada. No cambia el participante a `completed`. El estado de completado se reservará para la fase posterior en la que se reciba y verifique la entrega final PGP cifrada y firmada. Hasta entonces, los participantes registrados permanecen en progreso.


## Preparación local del sobre cifrado

El sobre de la capa digital se prepara localmente, sin enviar la frase ni el texto claro al Worker. La herramienta `scripts/seal-challenge-envelope.mjs` exige que ambos archivos de entrada estén dentro de `.secrets/` (también comprueba las rutas reales para impedir salidas mediante enlaces simbólicos) y devuelve solo el JSON cifrado por stdout.

No crees todavía los archivos de contenido reales ni generes el ciphertext definitivo: primero se cerrarán el enigma y la prueba física. Cuando llegue esa fase, el texto y la frase se guardarán en dos archivos privados separados dentro de `.secrets/`; el JSON cifrado resultante podrá incorporarse a `reto/` después de su revisión.
