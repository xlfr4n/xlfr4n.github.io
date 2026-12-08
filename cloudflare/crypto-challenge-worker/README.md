# Validador privado del reto criptográfico

**Estado:** Worker desplegado, secretos configurados y cliente web enlazado con el canje desactivado. La configuración añade un bloqueo de servidor `CHALLENGE_ENABLED=false`; hay que desplegar esta actualización desde Codespaces para aplicarlo. No hay secretos ni códigos reales en el repositorio.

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

## Configuración privada

Ejecuta estos comandos desde este directorio cuando tengas acceso a tu cuenta de Cloudflare:

```sh
mkdir -p .secrets
openssl rand -base64 32 | tr -d '\n' > .secrets/challenge-signing-key.txt
openssl rand -base64 32 | tr -d '\n' > .secrets/rate-limit-secret.txt
chmod 600 .secrets/*.txt
```

No compartas estos ficheros, no los subas a GitHub y conserva una copia privada segura de la clave de firma. Si pierdes o rotas `CHALLENGE_SIGNING_KEY`, todas las tarjetas todavía no canjeadas dejarán de ser válidas.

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

### Cargar secretos de producción

Usa los mismos ficheros privados, sin imprimir sus valores en pantalla:

```sh
tr -d '\n' < .secrets/challenge-signing-key.txt | npx wrangler secret put CHALLENGE_SIGNING_KEY
tr -d '\n' < .secrets/rate-limit-secret.txt | npx wrangler secret put RATE_LIMIT_SECRET
```

Cada `secret put` crea una nueva versión del Worker y la despliega inmediatamente. Después de cargar ambos, el endpoint queda configurado. Wrangler mostrará la URL pública `workers.dev`; conserva esa URL para conectar el formulario web en la siguiente fase.

Las claves son texto aleatorio Base64 de 32 bytes de entropía. Se elimina el salto de línea al crearlas y al transferirlas para que el valor almacenado en Cloudflare coincida exactamente con el usado por el generador.

## Despliegue desde GitHub Codespaces (también desde iPhone)

Esta es la ruta recomendada si no tienes el PC disponible. Abre el repositorio `xlfr4n/xlfr4n.github.io` en GitHub, pulsa **Code → Codespaces → Create codespace on main** y espera a que aparezca el terminal. No hace falta modificar ni subir ficheros locales para completar este procedimiento.

En el terminal de Codespaces ejecuta:

```sh
cd /workspaces/xlfr4n.github.io/cloudflare/crypto-challenge-worker
```

Comprueba que estás en la carpeta correcta:

```sh
pwd
```

Debe terminar en `/cloudflare/crypto-challenge-worker`.

### 1. Crear las claves privadas

Genera dos claves independientes de 256 bits. Se guardarán solo dentro del Codespace, en una carpeta ignorada por Git:

```sh
umask 077
mkdir -p .secrets
openssl rand -base64 32 | tr -d '\n' > .secrets/challenge-signing-key.txt
openssl rand -base64 32 | tr -d '\n' > .secrets/rate-limit-secret.txt
chmod 600 .secrets/*.txt
git status --short
```

El comando `git status` no debe mostrar los ficheros de `.secrets/`. No uses `cat`, `echo`, capturas de pantalla ni mensajes para mostrar los valores. Guarda una copia privada y segura de `challenge-signing-key.txt` antes de eliminar el Codespace. No cambies esa clave después de generar tarjetas: las tarjetas pendientes quedarían invalidadas.

### 2. Autorizar Cloudflare

```sh
npx wrangler login
npx wrangler whoami
```

Wrangler mostrará un enlace para completar la autorización en el navegador. Ábrelo en Safari, inicia sesión directamente en Cloudflare y autoriza el acceso. Vuelve al terminal y ejecuta `npx wrangler whoami`: debe identificar tu cuenta. No pegues aquí el enlace de autorización, tokens ni credenciales.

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

Guarda la dirección `workers.dev` que Wrangler muestra al terminar. Esa dirección no contiene secretos y será necesaria para conectar el formulario de la web. En este punto todavía faltan los secretos: el endpoint debe responder `503` y no aceptar canjes.

### 4. Cargar los secretos sin imprimirlos

```sh
tr -d '\n' < .secrets/challenge-signing-key.txt | npx wrangler secret put CHALLENGE_SIGNING_KEY
tr -d '\n' < .secrets/rate-limit-secret.txt | npx wrangler secret put RATE_LIMIT_SECRET
```

Cada comando debe terminar sin error. Cloudflare despliega automáticamente la nueva versión al cambiar un secreto. No ejecutes estos comandos desde el directorio raíz del repositorio: hazlo desde `cloudflare/crypto-challenge-worker`.

### 5. Comprobar el endpoint sin gastar intentos

Sustituye `<WORKER_URL>` por la dirección `workers.dev` obtenida en el despliegue:

```sh
curl -i -X OPTIONS '<WORKER_URL>/api/verify' \
  -H 'Origin: https://xlfr4n.github.io'
```

Debe devolver `204` y `Access-Control-Allow-Origin: https://xlfr4n.github.io`. Esta comprobación no envía ningún código ni consume una oportunidad. No pruebes todavía tarjetas reales.

**No generes los códigos físicos todavía.** Primero conecta y prueba el formulario web con un código de prueba controlado; después se generarán las tarjetas definitivas y se conservarán fuera de GitHub.

## Generar códigos físicos

Usa la misma clave de firma guardada en el fichero local privado:

```sh
node scripts/generate-codes.mjs --count 20
```

También puedes indicar un fichero de clave distinto:

```sh
node scripts/generate-codes.mjs --count 20 --key-file .secrets/challenge-signing-key.txt
```

Cada línea `CARD-nnn` contiene un código distinto. Imprime o copia cada uno a una tarjeta física y conserva el listado en un lugar privado fuera de GitHub. No introduzcas códigos reales en issues, commits, capturas ni conversaciones. El generador no escribe los códigos en ficheros.

Si rotas `CHALLENGE_SIGNING_KEY`, todos los códigos aún no utilizados dejan de ser válidos. Los identificadores ya consumidos permanecen registrados.

## Integración con la página

La URL pública ya está añadida a `connect-src` de la CSP de `reto/index.html`, y el cliente `reto/challenge.js` está enlazado con el formulario. La compuerta de la página conserva `data-enabled="false"` y la compuerta autoritativa del servidor conserva `CHALLENGE_ENABLED="false"`. Tras desplegar esta configuración, el endpoint responderá `503` a cualquier intento de canje hasta que se active expresamente.

Antes de abrir la participación todavía habrá que:

1. Definir y probar el cifrado real y la instrucción que conduce a la observación humana externa.
2. Elegir el objeto, la ubicación o el soporte físico y documentar las reglas de participación.
3. Generar códigos individuales de prueba en un entorno controlado y comprobar aceptación, rechazo y replay.
4. Preparar e imprimir los códigos definitivos, conservando el listado fuera de GitHub.
5. Cuando todo lo anterior esté verificado, cambiar `CHALLENGE_ENABLED` a `true` en `wrangler.jsonc` y desplegar el Worker; después cambiar `data-enabled="false"` a `true` en la página y habilitar los controles.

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
