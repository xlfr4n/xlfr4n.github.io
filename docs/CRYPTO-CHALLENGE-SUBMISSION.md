# Protocolo de entrega final PGP — xLFr4n

**Fase:** 1 — diseño del protocolo  
**Estado:** especificación y verificador local implementados; aún no está activado ni desplegado en Cloudflare.  
**Objetivo:** cerrar el recorrido criptográfico del participante sin enviar claves privadas ni soluciones en claro al navegador o al Worker.

## 1. Decisión de arquitectura

La entrega final será un mensaje OpenPGP **firmado por la clave privada registrada del participante y cifrado para una clave pública específica del reto**.

La clave privada correspondiente a la clave pública del reto no se subirá al repositorio ni a Cloudflare. Si se genera desde GitHub Codespaces, el archivo cifrado reside temporalmente en una VM alojada por GitHub; antes del lanzamiento deberá exportarse una copia cifrada a un almacenamiento privado bajo control del organizador, conservando la contraseña por separado. El Worker no descifra entregas ni almacena esa clave.

El mensaje se recibirá por el canal privado de entrega previsto para el reto (la documentación existente reserva Proton Mail para esta finalidad). La dirección definitiva todavía no se incorpora al repositorio ni se publica en la página.

Este diseño permite que:
- El participante demuestre que controla la misma clave con la que se registró.
- Solo el organizador, que conserva la clave privada de descifrado, pueda leer la solución.
- El Worker no reciba ni almacene respuestas en claro.
- La finalización sea una acción posterior a una comprobación criptográfica y de contenido.

## 2. Identidad del participante

El registro existente ya conserva:
- Alias del participante.
- Huella de su clave pública OpenPGP.
- Clave pública registrada.
- Hash de la credencial aleatoria de participante.
- Estado `in_progress` o `completed`.
- Fecha de validación de tarjeta, cuando corresponda.

La entrega final debe estar firmada por la clave que coincide con la huella registrada para ese alias. No se debe confiar en una clave pública adjunta al mensaje final si no coincide con la ya registrada.

La clave privada del participante:
- Se utiliza localmente en su aplicación OpenPGP.
- Nunca se pega en la web.
- Nunca se envía al Worker.
- Nunca se solicita al organizador.

## 3. Formato lógico del mensaje final

El contenido que se firma y cifra será texto UTF-8 normalizado, con un formato versionado y campos explícitos. Estructura propuesta:

```text
xLFr4n CRYPTO CHALLENGE — FINAL SUBMISSION
Protocol: 1
Challenge-ID: <identificador público de esta edición>
Alias: <alias registrado>
Fingerprint: <huella de la clave pública registrada>
Final-answer: <respuesta final>
Reasoning: <explicación breve de cómo se obtuvo>
```

El identificador de edición implementado es `XLFR4N-CRYPTO-001`. La respuesta propuesta para esta edición es la frase de 24 letras obtenida en la estación física; su valor real y el razonamiento no se incluyen en el repositorio.

No se exigirá que el participante revele nombre real, domicilio ni correo personal dentro del mensaje. La explicación debe aportar contexto suficiente para revisar la solución, pero no incluir datos personales innecesarios.

## 4. Operación OpenPGP

El paquete que se entrega debe ser un mensaje OpenPGP que combine firma y cifrado:

1. El participante construye el contenido con el formato anterior.
2. Lo firma con la clave privada que controla y que ya utilizó en el registro.
3. Cifra el mensaje firmado para la clave pública oficial del reto.
4. Envía el bloque OpenPGP cifrado por el canal privado anunciado en las instrucciones.

La implementación deberá comprobar compatibilidad real entre la aplicación PGP del participante y OpenPGP.js 6.3.3, que ya utiliza el Worker para el registro. No se fijará un algoritmo o formato adicional hasta probarlo con las herramientas que se vayan a admitir.

El asunto del mensaje de correo, si se utiliza correo, será genérico; el alias y la respuesta viajarán dentro del paquete cifrado, no en el asunto.

## 5. Verificación y decisión de completado

La verificación propuesta tiene dos pasos separados:

### A. Revisión privada del contenido

El organizador:
1. Recibe el paquete cifrado.
2. Lo descifra localmente con la clave privada específica del reto.
3. Verifica la firma contra la clave pública ya registrada para el alias.
4. Comprueba que la huella del firmante coincide exactamente con la guardada en el registro.
5. Comprueba que el identificador de edición y el alias corresponden a la participación.
6. Revisa la respuesta y la explicación frente a los criterios oficiales del enigma.
7. Comprueba que el participante ya validó su tarjeta individual.

La firma válida demuestra control de la clave registrada; no demuestra por sí sola que la respuesta del enigma sea correcta. La revisión de contenido sigue siendo necesaria.

### B. Actualización del estado

Solo tras completar todas las comprobaciones se autorizará el cambio de `in_progress` a `completed`.

La actualización deberá:
- Ser atómica en SQLite.
- Exigir que el participante exista y siga en `in_progress`.
- Exigir que `card_validated_at` no sea nulo.
- Guardar `completed_at`.
- Ser idempotente: una segunda solicitud no debe duplicar el cambio ni alterar el registro.
- No guardar la solución en claro, el contenido del correo ni el paquete cifrado en la base de datos.
- No devolver alias, huellas ni datos personales a las estadísticas públicas.

La vía administrativa de actualización es privada y autenticada, no un botón público ni una función disponible para los visitantes. El Worker incorpora `GET /api/admin/participant?alias=...`, `GET /api/admin/participants` (roster privado solo para el organizador), `POST /api/admin/issue-cards`, `POST /api/admin/delete-participant` y `POST /api/admin/complete`. Todas requieren el token independiente `COMPLETION_ADMIN_TOKEN`; no se reutilizarán `CHALLENGE_SIGNING_KEY` ni `RATE_LIMIT_SECRET`. El roster nunca se expone en estadísticas públicas. La interfaz pública no contendrá esa credencial.

El verificador local `cloudflare/crypto-challenge-worker/scripts/verify-submission.mjs` comprueba la firma y los campos de la entrega con OpenPGP.js 6.3.3; sus pruebas usan claves generadas únicamente para CI. El script `cloudflare/crypto-challenge-worker/scripts/admin.mjs` automatiza la consulta privada y la solicitud de completado con confirmación explícita. El aprovisionamiento de `COMPLETION_ADMIN_TOKEN`, la activación del interruptor administrativo y el despliegue de esta versión del Worker quedan para la fase de preparación de producción. El comando `npm run admin -- issue N` guarda el lote de tarjetas en `.secrets/cards/` con permisos 600.

## 6. Estados y estadísticas

Los estados públicos seguirán siendo únicamente:
- `in_progress`: registro PGP verificado; todavía no se ha aprobado la entrega final.
- `completed`: tarjeta validada y entrega final descifrada, firma comprobada y solución aprobada.

Validar una tarjeta no cambia el estado a completado. Recibir un correo tampoco. Un mensaje sin firma válida, firmado con otra clave, cifrado para otra clave o con una respuesta incorrecta no debe producir el cambio.

El endpoint público de estadísticas continuará exponiendo solo los contadores agregados `inProgress` y `completed`.

## 7. Datos, privacidad y custodia

- No guardar claves privadas en GitHub, GitHub Pages, el Worker, SQLite ni el navegador.
- No introducir respuestas, códigos de tarjeta reales ni secretos en commits, incidencias o capturas.
- Mantener la clave privada del organizador fuera de Cloudflare y de la web pública.
- Mantener alias, huellas y claves públicas fuera de las estadísticas públicas.
- No almacenar el texto descifrado ni el paquete entregado en SQLite.
- Aplicar el plazo propuesto: alias, huellas, claves públicas, hash de credencial y estado durante el reto y hasta 90 días tras su cierre; informes y entregas locales hasta 30 días después de la decisión final; identificadores HMAC de límite de intentos se limpian como máximo cada hora al procesar nuevas solicitudes una vez vencidas las 24 horas.
- Tramitar solicitudes de supresión con el roster privado y `npm run admin -- delete ALIAS`; borrar también el mensaje y adjuntos del buzón de correo.
- Conservar los códigos físicos definitivos fuera del repositorio.

La clave pública del reto podrá publicarse para que los participantes cifren sus entregas. Su clave privada nunca se publica ni se envía al servicio de validación.

## 8. Dependencias que aún requieren intervención del organizador

Antes de abrir la participación habrá que confirmar:
1. Una clave OpenPGP específica del reto, generada con `npm run generate-organizer-key`; conservar la clave privada cifrada fuera del repositorio y publicar solo `reto/challenge-public-key.asc`.
2. El canal y la dirección privada definitiva para recibir las entregas.
3. La credencial administrativa independiente para autorizar el cambio de estado en producción.
4. Los criterios exactos de aceptación: respuesta igual a la frase de 24 letras y razonamiento que demuestre la extracción.

La clave oficial y el canal de entrega son decisiones de preparación que todavía debe ejecutar el organizador. El código local ya está preparado para generar la clave sin revelar la contraseña.

## 9. Verificación local de la entrega

El verificador fuera del Worker vive en cloudflare/crypto-challenge-worker/scripts/verify-submission.mjs. Descifra localmente el mensaje recibido, exige una única firma OpenPGP válida de la clave pública ya registrada y comprueba alias, huella, identificador de edición y campos requeridos. El texto descifrado se guarda en un archivo privado de revisión `ALIAS-...-verified.txt` con permisos 600; no se imprime en el terminal ni se envía al Worker. El prefijo permite asociar y eliminar los ficheros locales al tramitar una solicitud de supresión.

El comando `admin.mjs lookup ALIAS` descarga la clave pública y guarda también la huella devuelta por el registro en `.secrets/participants/`. Guarda el mensaje cifrado en `.secrets/incoming/` usando un nombre que comience por `ALIAS-`, por ejemplo `SOMBRA-027-entrega.asc`, y ejecuta:

```sh
npm run verify-submission -- ALIAS ALIAS-entrega.asc
```

La clave privada oficial cifrada se usa temporalmente desde `.secrets/organizer-private.asc`. Si el verificador se ejecuta en Codespaces, el archivo se encuentra dentro de la VM de GitHub; mantén además una copia cifrada independiente en almacenamiento privado bajo tu control. El verificador solicita la contraseña en una entrada de terminal oculta y no guarda una copia de texto claro. Los archivos de clave, entrega y huella deben tener permisos 600; las carpetas privadas, permisos 700.

La comprobación criptográfica confirma que la entrega estaba cifrada para el organizador y firmada por la clave registrada. No decide si la respuesta es correcta: esa comparación sigue siendo humana. Tras comprobar la solución y la validación previa de tarjeta, el organizador puede ejecutar `npm run admin -- complete ALIAS`; el CLI exige que exista primero un informe local de verificación con el alias, la huella y una respuesta de 24 letras. Esa acción pide una confirmación explícita y cambia el contador agregado; no se ejecuta automáticamente al verificar la firma.

## 10. Relación con el sistema ya implementado


Esta especificación reutiliza el registro y las tablas existentes descritas en:
- `docs/CRYPTO-CHALLENGE-REGISTRATION.md`
- `cloudflare/crypto-challenge-worker/src/pgp-registration.js`
- `cloudflare/crypto-challenge-worker/src/handler.js`
- `cloudflare/crypto-challenge-worker/src/challenge-state.js`

No existe una ruta automática que reciba y descifre la entrega final. La consulta privada de clave pública, emisión protegida de tarjetas y operación administrativa de completado están implementadas y probadas en CI; el descifrado y la revisión del contenido se realizan fuera del Worker. El token administrativo y el despliegue de producción siguen pendientes.

Las compuertas `REGISTRATION_ENABLED=false` y `CHALLENGE_ENABLED=false` deben permanecer cerradas hasta completar las pruebas de las fases posteriores.
