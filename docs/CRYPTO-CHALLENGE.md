# Reto criptográfico — diseño y validación

**Estado (10 de diciembre de 2026):** formato de cifrado v1, registro PGP, validación de tarjetas, consulta/completado administrativos y apertura local del sobre están implementados en `main`. La validación automatizada incluye pruebas de cifrado, interfaz local, registro PGP, validación de tarjetas, administración y verificación PGP de entregas. El Worker actualizado todavía debe desplegarse en Cloudflare. Registro, canje y administración siguen desactivados. La matriz real debe generarse en `.secrets/`, instalarse en un lugar autorizado y validarse físicamente antes de redactar y publicar el sobre definitivo.

## Objetivo

Publicar un reto en tres capas. Resolver la parte digital no debe revelar por sí sola el código final: debe conducir a una observación humana externa, cuya prueba se valide en un servicio separado.

## Tres capas

1. **Capa digital:** cifrado real y verificable. El texto descifrado contendrá una instrucción sobre qué observar, no la respuesta de validación.
2. **Capa externa:** el dato decisivo estará en un soporte físico o privado fuera de la web y de GitHub. Cada tarjeta o participante tendrá un código largo, aleatorio, individual y de un solo uso.
3. **Validación:** la web enviará el código a un Cloudflare Worker. El navegador recibirá únicamente un resultado de aceptación o rechazo; no habrá comparación local ni hash público de la respuesta.

El formato técnico de cifrado v1 ya está definido e implementado en `reto/crypto-envelope.js`. La utilidad para generar el panel y derivar la frase se entrega por separado en un kit privado del organizador; no se incluye en el repositorio público. La estación física ya tiene un diseño técnico, pero el artefacto definitivo todavía debe generarse en `.secrets/`, colocarse en un punto autorizado del vehículo y comprobarse desde fuera. El texto definitivo del sobre y las tarjetas se prepararán después de validar la estación. Consulta [CRYPTO-CHALLENGE-ENCRYPTION.md](./CRYPTO-CHALLENGE-ENCRYPTION.md).

El Worker está desplegado en [`https://xlfr4n-crypto-challenge.xlfr4n.workers.dev`](https://xlfr4n-crypto-challenge.xlfr4n.workers.dev) y los secretos `CHALLENGE_SIGNING_KEY` y `RATE_LIMIT_SECRET` están configurados directamente en Cloudflare. La autorización se completó desde GitHub Codespaces. Se incorpora ahora `CHALLENGE_ENABLED=false` como bloqueo de servidor; habrá que desplegar esta última configuración desde Codespaces. La guía operativa permanece en [`cloudflare/crypto-challenge-worker/README.md`](../cloudflare/crypto-challenge-worker/README.md#despliegue-desde-github-codespaces-tambi%C3%A9n-desde-iphone).

## Seguridad del validador

La validación de respuestas se realiza en servidor, nunca con una comparación local en JavaScript. El endpoint no publica la respuesta esperada ni un hash de ella.

El código está preparado en `cloudflare/crypto-challenge-worker/`:

- `src/index.js`: punto de entrada Cloudflare y export de Durable Object.
- `src/handler.js`: endpoint `POST /api/verify`, CORS limitado a `https://xlfr4n.github.io`, tamaño restringido, respuestas sin caché y compuerta de activación en servidor.
- `src/security.js`: verificación HMAC-SHA-256 y derivación de claves de límite por IP.
- `src/challenge-state.js`: Durable Object SQLite con límite estricto de 10 intentos por IP cada 15 minutos y consumo atómico de cada tarjeta.
- `scripts/generate-codes.mjs`: genera tarjetas con un identificador aleatorio de 128 bits, un nonce aleatorio de 256 bits y una firma HMAC, sin guardar la salida en el repositorio.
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

El workflow de `main` ejecuta la compilación real con Wrangler 4.171.1, pruebas HTTP/CORS, generación y rechazo de firmas alteradas, y un test local con `workerd` y SQLite. La integración local comprueba canje único, replay rechazado, dos canjes simultáneos de una tarjeta y límite de 10 intentos por IP. Última ejecución satisfactoria: [GitHub Actions #48108078134](https://github.com/xlfr4n/xlfr4n.github.io/actions/runs/48108078134). GitHub Pages terminó correctamente para el mismo commit: [build y deployment #48108077106](https://github.com/xlfr4n/xlfr4n.github.io/actions/runs/48108077106).

## Estado de publicación

- Página pública: `/reto/`, muestra `EN PREPARACIÓN` y un formulario desactivado con `data-enabled="false"`.
- Worker: desplegado en `https://xlfr4n-crypto-challenge.xlfr4n.workers.dev`; Durable Object SQLite enlazado.
- Secretos: ambos configurados como secretos de Cloudflare; ninguno está en GitHub ni en el JavaScript público.
- Bloqueos del servidor: configuración versionada con `CHALLENGE_ENABLED=false`, `REGISTRATION_ENABLED=false` y `COMPLETION_ADMIN_ENABLED=false`; queda pendiente desplegar esta versión del Worker.
- Cliente web: `reto/challenge.js` integrado; CSP permite únicamente el endpoint exacto del Worker. El cliente falla cerrado mientras `data-enabled` no sea `true`.
- Preflight CORS: comprobado con respuesta `204` y origen oficial permitido.
- Prueba POST sin código: respondió `400`, sin consumir ninguna tarjeta.
- Tarjetas individuales definitivas: no generadas.
- Estación física: diseño definido; el generador se conserva fuera del repositorio público. El SVG y la frase reales siguen pendientes de generación, instalación y comprobación en un lugar privado o autorizado.
- Lugar exacto de instalación: debe ser privado o autorizado y no se publicará en el repositorio.
- Formato de cifrado v1: implementado y probado con texto ficticio; el sobre real se preparará después de comprobar el soporte físico.
- Activación del canje: pendiente; no activar hasta elegir la prueba humana, publicar reglas y generar tarjetas definitivas.

No se debe anunciar el reto como «imposible para IA». La formulación correcta es que una parte de la resolución requiere una observación o intervención humana externa, verificada por separado.


## Registro privado y contadores

El registro PGP, las estadísticas agregadas, la consulta administrativa de clave pública y la transición privada a `completed` están implementados en `main` y probados en CI. Su versión actual del Worker aún no está desplegada en Cloudflare. Consulta [CRYPTO-CHALLENGE-REGISTRATION.md](./CRYPTO-CHALLENGE-REGISTRATION.md) para el flujo, las tablas, las rutas, el tratamiento de credenciales y los límites de privacidad. El registro, el canje y la operación administrativa siguen cerrados por defecto.
