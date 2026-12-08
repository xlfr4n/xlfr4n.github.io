# Validador privado del reto criptográfico

**Estado:** código preparado; despliegue y conexión con la página todavía pendientes. No hay secretos ni códigos reales en el repositorio.

## Qué hace

- Acepta únicamente `POST /api/verify` desde `https://xlfr4n.github.io`.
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

Desde este directorio, con Node.js y npm disponibles:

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

La URL pública `workers.dev` se conoce después del primer despliegue. Antes de activar el formulario del reto habrá que:

1. Añadir esa URL exacta a `connect-src` de la CSP de `reto/index.html`.
2. Configurar el endpoint en el cliente y añadir el formulario de entrega.
3. Definir el cifrado real y la instrucción que conduce a la observación física.
4. Colocar los códigos individuales en los soportes físicos previstos.

Hasta completar esos pasos, `/reto/` debe seguir mostrando **EN PREPARACIÓN** y no debe simular que existe una validación activa.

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
