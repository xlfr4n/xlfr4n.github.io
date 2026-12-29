# Reto criptográfico — diseño y validación

**Estado (29 de diciembre de 2026):** el código de registro, sobre, tarjetas y revisión local está en la rama de preparación. Las compuertas siguen cerradas. El propietario mostró un Worker ya desplegado, versión `9707494b`, sin `COMPLETION_ADMIN_TOKEN` y sin logs. No se despliega ni se abre nada desde este cambio. La estación física no se regenera. Falta sellar el sobre con la frase existente, que no está en el repositorio.

## Objetivo

Publicar un reto por fases sin dependencia circular: un preludio inicial conduce a la estación física; la observación permite derivar la frase que abre el sobre AES local; después se registra el participante, se valida una tarjeta individual y se presenta una entrega PGP que el organizador revisa fuera del Worker.

## Tres capas

1. **Descubrimiento y estación física:** el preludio cerrado conduce a la estación que el organizador confirma ya instalada; la observación permite derivar la frase de apertura. No se publica el sello, la matriz, la frase ni la ubicación.
2. **Capa digital:** el participante abre localmente el sobre AES-256-GCM. El texto descifrado explica registro, tarjeta y entrega final; no incluye códigos individuales ni secretos administrativos.
3. **Prueba y validación:** registro PGP, tarjeta firmada de un solo uso y entrega final cifrada y firmada, revisada fuera del Worker.

El formato AES v1 está implementado en `reto/crypto-envelope.js`. El kit de estación permanece privado. La estación ya está instalada según el organizador; no ejecutar de nuevo el generador físico. La página contiene el preludio propuesto bajo una compuerta cerrada. La frase de la estación abre un sobre que todavía falta redactar y sellar. El orden evita la dependencia circular «sobre necesario para llegar a la estación / estación necesaria para abrir el sobre». Consulta [CRYPTO-CHALLENGE-ENCRYPTION.md](./CRYPTO-CHALLENGE-ENCRYPTION.md).

Existe una versión anterior del Worker en [`https://xlfr4n-crypto-challenge.xlfr4n.workers.dev`](https://xlfr4n-crypto-challenge.xlfr4n.workers.dev), y los secretos `CHALLENGE_SIGNING_KEY` y `RATE_LIMIT_SECRET` ya están configurados en Cloudflare. La versión actual de `main`, incluida la emisión administrativa de tarjetas, todavía debe desplegarse. El despliegue actual debe conservar los secretos sin volver a cargarlos. La guía operativa permanece en [`cloudflare/crypto-challenge-worker/README.md`](../cloudflare/crypto-challenge-worker/README.md#despliegue-desde-github-codespaces-tambi%C3%A9n-desde-iphone).

## Seguridad del validador

La validación de respuestas se realiza en servidor, nunca con una comparación local en JavaScript. El endpoint no publica la respuesta esperada ni un hash de ella.

El código está preparado en `cloudflare/crypto-challenge-worker/`:

- `src/index.js`: punto de entrada Cloudflare y export de Durable Object.
- `src/handler.js`: endpoint `POST /api/verify`, CORS limitado a `https://xlfr4n.github.io`, tamaño restringido, respuestas sin caché y compuerta de activación en servidor.
- `src/security.js`: generación y verificación HMAC-SHA-256, creación de tarjetas con el secreto del Worker y derivación de claves de límite por IP.
- `src/challenge-state.js`: Durable Object SQLite con límite estricto de 10 intentos por IP cada 15 minutos y consumo atómico de cada tarjeta.
- `POST /api/admin/issue-cards` y `scripts/admin.mjs issue N`: emiten un lote autenticado con el secreto que ya conserva el Worker y guardan la salida únicamente en `.secrets/cards/` con permisos 600.
- `GET /api/admin/participants` y `POST /api/admin/delete-participant`: roster privado del organizador y borrado de un alias/huella; nunca se muestran alias en la web pública.
- `scripts/verify-submission.mjs` y `src/submission-verifier.js`: verifican fuera del Worker la firma PGP, la huella registrada y los campos de la entrega, sin enviar el texto en claro a Cloudflare.
- `reto/open-envelope.js`: abre el sobre JSON en el dispositivo; la interfaz permanece oculta y desactivada hasta la publicación de la edición.
- `wrangler.jsonc`: configuración del Worker y almacenamiento SQLite.
- `README.md`: instrucciones privadas de despliegue y provisión.

La clave de firma (`CHALLENGE_SIGNING_KEY`) y la sal para las claves pseudónimas de IP (`RATE_LIMIT_SECRET`) se configuran como secretos del Worker. No están en el código fuente ni en la configuración versionada. Cada código contiene un identificador, un nonce aleatorio de 256 bits y una firma HMAC. El verificador consulta la firma con la clave secreta y guarda solo el identificador consumido, no el código completo ni un hash de la respuesta.

El límite se aplica a todos los intentos, incluidos los códigos incorrectos. La IP original no se almacena: se deriva una clave HMAC con una segunda sal secreta. Los códigos incorrectos y los ya utilizados tienen la misma respuesta. El consumo se hace en una transacción SQLite para que dos peticiones concurrentes no canjeen la misma tarjeta.

CORS restringe el uso normal desde navegadores a `https://xlfr4n.github.io`, pero no autentica peticiones no-browser: un cliente puede falsificar `Origin`. El endpoint se considera público y se apoya en el HMAC secreto, los límites por IP y el canje atómico. El límite por IP no es una defensa contra una botnet o una rotación amplia de IP.

En Workers Free, las cuotas documentadas para Durable Objects SQLite son 100.000 peticiones/día, 5 millones de filas leídas/día, 100.000 filas escritas/día y 5 GB de almacenamiento total; en Workers Free, las operaciones que superan una cuota fallan hasta el siguiente reinicio diario. El límite general de Workers Free es 100.000 peticiones/día. Fuentes: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) y [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

Se eligió SQLite en Durable Objects en lugar de KV o de un limitador aproximado: la condición de un solo uso requiere consistencia. Cloudflare documenta el backend SQLite como disponible en Workers Free, con cuotas diarias para peticiones, operaciones y almacenamiento. Los excesos del plan gratuito pueden hacer que las operaciones fallen; no se debe asumir capacidad ilimitada.

## Límite del modelo de amenaza

Un código único reduce el reuso después de su primer canje, pero no evita que el participante lo comparta antes de utilizarlo. Tampoco puede demostrarse por completo que una persona no haya retransmitido una observación física a una IA. La propiedad que se busca es que completar el reto requiera una acción u observación externa, no que la asistencia de IA sea imposible.

## Pruebas automáticas

El workflow de `main` ejecuta la compilación real con Wrangler 4.171.1, pruebas HTTP/CORS, generación y rechazo de firmas alteradas, y un test local con `workerd` y SQLite. La integración local comprueba canje único, replay rechazado, dos canjes simultáneos de una tarjeta y límite de 10 intentos por IP. Última ejecución satisfactoria comprobada para el commit `0da9b812ac7ceca44a96b749863677ad6f6383f0`: [GitHub Actions #48605826075](https://github.com/xlfr4n/xlfr4n.github.io/actions/runs/48605826075). GitHub Pages terminó correctamente para el mismo commit: [build y deployment #48605823347](https://github.com/xlfr4n/xlfr4n.github.io/actions/runs/48605823347).

## Estado de publicación

Comprobado en el repositorio el 29 de diciembre de 2026. Las compuertas no se han abierto.

- Página pública: `/reto/`, muestra `EN PREPARACIÓN`. Sobre, registro y canje siguen con `data-enabled="false"`.
- Reglas y privacidad: borradores públicos en `/reto/reglas/` y `/reto/privacidad/`. No están en vigor. Faltan la base jurídica, el plazo adoptado, la forma jurídica del responsable y el encargo con Cloudflare.
- Clave pública: publicada en `reto/challenge-public-key.asc`. Huella `97DB EF58 B57F 3ECE A132 DB52 F843 18E6 A40B 18A1`, UID `xLFr4n Crypto Challenge`. La clave privada no está en el repositorio. El propietario tiene que confirmar que conserva el archivo cifrado.
- Sobre: el texto no está en el repositorio. Vive solo en `.secrets/edition-v1-message.txt`, que no se sube. `reto/edition-v1.envelope.json` no se publica hasta sellarlo con la frase existente. No regenerar la estación.
- Worker en producción, según la configuración que mostró el propietario: script `xlfr4n-crypto-challenge`, despliegue `9707494b`, compuertas en `false`, `CHALLENGE_SIGNING_KEY` y `RATE_LIMIT_SECRET` presentes, `COMPLETION_ADMIN_TOKEN` ausente, Durable Object `xlfr4n-crypto-challenge_ChallengeState`, logs apagados. No está demostrado que ese paquete sea el blob actual de `main`. GitHub Actions solo ejecuta `wrangler deploy --dry-run`.
- No rotar `CHALLENGE_SIGNING_KEY` ni `RATE_LIMIT_SECRET`.
- Tarjetas definitivas: no emitidas. El espécimen de `/reto/tarjeta/` no es canjeable.
- Activación: pendiente de autorización expresa. El procedimiento está en [RETO-LANZAMIENTO.md](./RETO-LANZAMIENTO.md).

No se debe anunciar el reto como «imposible para IA». La formulación correcta es que una parte de la resolución requiere una observación o intervención humana externa, verificada por separado.


## Registro privado y contadores

El registro PGP, las estadísticas agregadas, la consulta privada, el roster, el borrado autenticado, la emisión de tarjetas y la transición a `completed` condicionada a la revisión están en `main` y se prueban en local. El despliegue de producción que mostró el propietario mantiene las compuertas cerradas. No se ha vuelto a desplegar desde este trabajo. Consulta [CRYPTO-CHALLENGE-REGISTRATION.md](./CRYPTO-CHALLENGE-REGISTRATION.md) y [RETO-LANZAMIENTO.md](./RETO-LANZAMIENTO.md).
