# Registro PGP privado y estadísticas anónimas

**Estado de esta fase (10 de diciembre de 2026):** registro PGP, estadísticas agregadas, consulta administrativa y completado manual están implementados en `main` y validados por CI. La versión actual del Worker aún debe desplegarse en Cloudflare. Registro, canje y administración permanecen cerrados.

## Decisiones de producto

- El registro se realiza exclusivamente en la página oficial.
- Cada participante elige un alias privado (3–24 caracteres ASCII: letras, números, guion o guion bajo).
- No se solicita nombre real ni correo electrónico.
- La clave privada nunca se envía al sitio ni se almacena en el servidor.
- Se almacena la clave pública, su huella, el alias y un hash de una credencial aleatoria de participante.
- La web pública muestra únicamente dos contadores agregados: participantes en progreso y participantes completados.
- No se publica un directorio de alias, claves ni huellas.
- El correo de Proton Mail queda reservado para las entregas cifradas, no para el registro.

## Flujo de registro

1. El navegador solicita un desafío para el alias elegido.
2. El Worker genera un identificador y un nonce aleatorio de 256 bits. El desafío incluye el alias, identificador y hora de emisión, y caduca a los 10 minutos.
3. El participante copia el texto exacto del desafío y lo firma como firma OpenPGP separada en su aplicación PGP.
4. El participante pega en la web su clave pública y la firma separada. Nunca pega la clave privada.
5. El Worker verifica la firma criptográficamente con OpenPGP.js 6.3.3 y calcula la huella de la clave pública.
6. Durable Objects SQLite registra alias, huella y clave pública. Alias y huella deben ser únicos.
7. El Worker genera una credencial aleatoria de 256 bits. El navegador la conserva en sessionStorage; el servidor almacena únicamente su SHA-256.

La misma persona puede repetir el desafío con el mismo alias y la misma clave para recuperar una credencial nueva. No puede tomar un alias registrado con otra clave ni registrar una misma clave bajo otro alias.

## Estados y estadísticas

La base de datos mantiene los estados `in_progress` y `completed`, además de la fecha `card_validated_at`. El estado inicial es `in_progress`. Una tarjeta válida, presentada junto con la credencial del participante, solo registra `card_validated_at` y consume la tarjeta en una transacción SQLite; **no marca al participante como completado**. El estado `completed` queda reservado para cuando el organizador haya verificado fuera del Worker la entrega PGP cifrada y firmada, haya revisado la solución y ejecute la transición administrativa privada. No existe recepción ni descifrado automático de la entrega en Cloudflare. El contador `completed` solo aumentará después de esa revisión manual.

El endpoint público `GET /api/stats` devuelve exclusivamente:

- `inProgress`
- `completed`

No devuelve alias, huellas, claves públicas, credenciales ni datos de contacto.

## Endpoints

- `POST /api/register/challenge`: crea un desafío temporal para un alias.
- `POST /api/register/complete`: verifica la firma OpenPGP y registra la clave pública.
- `GET /api/stats`: devuelve contadores agregados.
- `POST /api/verify`: valida una tarjeta de un solo uso y, en producción, requiere la credencial del participante registrado.

Todos los endpoints requieren el origen web permitido, usan respuestas `no-store` y no escriben cuerpos de petición ni claves en logs de aplicación. CORS no se considera autenticación; la seguridad real procede de la verificación de firma, la credencial aleatoria, los límites de intentos y las transacciones de SQLite.

## Almacenamiento y privacidad

Durable Objects SQLite mantiene las tablas `participants`, `registration_challenges`, `used_codes` e `ip_limits`. Una limpieza ejecutada como máximo cada hora en el siguiente acceso elimina desafíos de registro caducados y filas de límite de intentos cuyo período de retención ha vencido. Las IP se pseudonimizan mediante HMAC y no se guardan en claro.

Los alias y las huellas son seudónimos, no anonimato absoluto. La clave pública y la huella pueden revelar metadatos incluidos en el certificado OpenPGP; el participante debe revisar qué identidad y direcciones incluye su certificado antes de registrarse. La base de datos conserva las claves públicas y alias para operar el reto; se propone conservarlos durante el reto y hasta 90 días tras su cierre. El organizador dispone de un roster administrativo privado (`npm run admin -- roster`) y un borrado autenticado por alias/huella (`npm run admin -- delete ALIAS`); el borrado elimina la fila del participante, sus desafíos pendientes y los ficheros locales conocidos con prefijo de alias, pero conserva los identificadores aleatorios de tarjetas ya consumidas para impedir su reutilización. El correo y sus metadatos deben borrarse también del buzón privado.

El Worker incluye rutas administrativas privadas para consultar un alias, consultar el roster del organizador, eliminar un registro por alias/huella y cambiar su estado a `completed`. El script `scripts/admin.mjs` permite operar estas funciones desde el entorno local del organizador; `scripts/verify-submission.mjs` y `src/submission-verifier.js` verifican localmente la entrega PGP antes de que el organizador revise el contenido y autorice el completado. Permanecen cerradas hasta aprovisionar el secreto administrativo y desplegar la versión actual. La recepción, descifrado y revisión de la entrega PGP final se realiza fuera del Worker; no existe un buzón ni un endpoint público que descifre las entregas. Por tanto, el contador `completed` solo se incrementará después de la revisión manual y de la operación administrativa. La credencial de participante es un secreto bearer: cualquiera que la robe podría intentar canjear en nombre del participante. Se mantiene en sessionStorage y no se comparte con el servidor salvo en el canje. Si se pierde, el participante puede demostrar de nuevo la posesión de la misma clave para recibir una nueva. La protección frente a XSS y la seguridad del propio dispositivo siguen siendo importantes.

## Configuración cerrada

En `wrangler.jsonc`:

- `CHALLENGE_ENABLED=false`
- `REGISTRATION_ENABLED=false`
- `REQUIRE_REGISTERED_PARTICIPANT=true`

La interfaz también conserva `data-enabled="false"` para el registro y el canje. No activar ninguna compuerta ni emitir tarjetas definitivas hasta que el runtime local, las pruebas de integración, el aviso de privacidad y el flujo de entrega estén verificados.

## Coste previsto

La implementación utiliza GitHub Pages para archivos estáticos y Cloudflare Workers + Durable Objects SQLite para el backend. No se añade Supabase ni un servicio de base de datos externo. El coste previsto es 0 € mientras el uso permanezca dentro de las cuotas gratuitas aplicables; los límites y condiciones del plan deben revisarse antes del lanzamiento. No se promete capacidad ilimitada ni disponibilidad garantizada.
