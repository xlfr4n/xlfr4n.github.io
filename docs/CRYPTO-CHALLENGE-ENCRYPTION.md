# Capa digital — formato del sobre criptográfico

**Estado (10 de diciembre de 2026):** base técnica implementada y probada con datos ficticios. El organizador confirma que la estación física ya está instalada; no se debe regenerar. El preludio está integrado y cerrado por defecto. Faltan redactar el mensaje real del sobre, sellarlo con la frase ya existente, probar el rendimiento en Safari/iPhone y publicar el ciphertext.

## Objetivo

Publicar un sobre cifrado que pueda abrirse localmente en la web oficial, sin enviar la frase de apertura a un servidor ni depender de servicios externos. El participante primero llega a la estación mediante un preludio inicial, deriva allí la frase y después abre el sobre. El texto descifrado explica registro, tarjeta y entrega final; no contiene códigos individuales ni secretos administrativos.

## Formato v1

El módulo `reto/crypto-envelope.js` implementa un sobre JSON con estos parámetros fijos:

- Derivación: PBKDF2-HMAC-SHA-256.
- Iteraciones: 600.000.
- Sal aleatoria: 16 bytes por sobre.
- Cifrado: AES-256-GCM.
- IV aleatorio: 12 bytes por sobre.
- Etiqueta de autenticación: 128 bits.
- Contexto autenticado adicional (AAD): `xLFr4n:reto-criptografico:envelope:v1`.

El sobre publica los nombres de algoritmos, versión, iteraciones, sal, IV y texto cifrado. No publica la frase de apertura ni contiene el texto en claro. La AAD vincula el ciphertext al protocolo v1: un cambio de contexto/versionado invalida la autenticación.

AES-GCM se elige porque proporciona cifrado autenticado. MDN recomienda preferir modos autenticados y documenta AES-GCM y sus parámetros de IV/AAD/tag; NIST SP 800-38D especifica GCM como modo de cifrado autenticado con datos asociados. Fuentes: [MDN — SubtleCrypto.encrypt](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt), [MDN — AesGcmParams](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams), [NIST SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final).

PBKDF2 es adecuado aquí por compatibilidad nativa con Web Crypto y por evitar dependencias adicionales. NIST SP 800-132 describe derivación de claves desde contraseñas/frases para proteger datos almacenados. OWASP recomienda 600.000 iteraciones para PBKDF2-HMAC-SHA-256 cuando se requiere PBKDF2/FIPS; ese valor es una referencia operativa, no una garantía independiente de seguridad para cualquier frase. Fuentes: [NIST SP 800-132](https://csrc.nist.gov/pubs/sp/800/132/final), [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Frase de apertura y entropía

La sal es pública y única; no es la clave. La frase de apertura es el secreto que aporta entropía. PBKDF2 encarece los intentos, pero no convierte una frase predecible en una contraseña fuerte. La edición usará una frase de 24 letras mayúsculas derivada de una matriz física aleatoria mediante una regla de posiciones que se conserva en la herramienta privada del organizador. Bajo el supuesto de selección uniforme e independiente, 24 letras del alfabeto de 26 símbolos representan aproximadamente 112,8 bits de entropía. La frase no debe aparecer en HTML, JavaScript, JSON, commits, issues ni logs.

Para evitar errores de escritura, el diseño final debería utilizar una frase normalizada en NFC, sin espacios iniciales/finales; la implementación elimina esos espacios exteriores y aplica NFC. La longitud admitida por el módulo es de 24 a 512 bytes UTF-8.

## Compatibilidad y límites

- El módulo usa Web Crypto API, disponible en contextos seguros HTTPS y ampliamente implementada según MDN: [Web Crypto API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API).
- No usa CDN, API, backend, librería externa ni base de datos.
- La derivación se realiza en el dispositivo del participante.
- El sobre v1 fija las iteraciones y tamaños permitidos, evitando que un sobre manipulado fuerce parámetros de coste arbitrarios.
- El código rechaza errores de autenticación con un mensaje genérico, tanto para frase incorrecta como para ciphertext alterado.
- No se ha medido todavía el tiempo de derivación en Safari real de iPhone. Antes de publicar el reto habrá que probar la apertura en iOS y ajustar el diseño si la espera resulta excesiva, sin rebajar parámetros a ciegas.
- El módulo limita el texto claro a 32 KiB y la frase a 512 bytes.

## Pruebas

`tests/crypto-envelope.mjs` usa solo Web Crypto de Node para comprobar:
- Cifrado y descifrado con una frase ficticia.
- Error con frase incorrecta.
- Rechazo de ciphertext manipulado.
- Rechazo de parámetros/versiones no admitidos.
- Sal e IV diferentes en cada cifrado.
- Ausencia del texto de prueba en el sobre.

Estas pruebas no sustituyen una comprobación real en Safari/iPhone ni una revisión del texto definitivo.

## Interfaz de apertura local

La página incorpora `reto/open-envelope.js` y una interfaz oculta por defecto. El formulario solo se muestra si su compuerta local se cambia expresamente a `data-enabled="true"`; además, exige HTTPS, descarga el JSON cifrado desde la misma ruta oficial y realiza el descifrado en el dispositivo mediante `openChallengeEnvelope`. La frase se borra del campo al terminar y no se almacena en `localStorage`, `sessionStorage` ni se envía al Worker.

El archivo `reto/edition-v1.envelope.json` sigue sin publicarse. El texto del sobre no está en el repositorio: el propietario lo guarda en `.secrets/edition-v1-message.txt` y `scripts/edition-v1-message.mjs` solo comprueba ese archivo, sin imprimirlo. La estación ya está instalada; no ejecutar de nuevo el generador físico. No habilites el formulario ni publiques el ciphertext hasta sellarlo con la frase existente, fuera de este chat y fuera de git. La prueba en un iPhone con Safari queda pendiente: no se ha ejecutado aquí.

## Pendiente antes de publicar

1. Redactar el preludio inicial que conduce a la estación sin publicar la solución ni la ubicación.
2. Redactar el mensaje que se cifrará y que explica registro PGP, tarjeta individual y entrega final.
3. Utilizar la frase de la estación ya instalada; no volver a ejecutar el generador físico.
4. Sellar el texto con `scripts/seal-challenge-envelope.mjs` desde `.secrets/` usando la frase ya guardada por el organizador; no crear una frase nueva. Revisar que texto claro y frase no entran en el árbol público.
5. Probar el descifrado y el tiempo de PBKDF2 en Safari de iPhone y en escritorio.
6. Publicar el ciphertext únicamente cuando la edición completa esté lista.


No hay frase, solución, ubicación ni ciphertext real en esta implementación.


## Herramienta local de preparación

`cloudflare/crypto-challenge-worker/scripts/seal-challenge-envelope.mjs` prepara el JSON cifrado desde dos archivos separados. Ambos archivos de entrada deben estar dentro de `cloudflare/crypto-challenge-worker/.secrets/`; el programa resuelve también sus rutas reales para rechazar enlaces simbólicos que salgan de esa carpeta. La herramienta solo escribe el sobre cifrado por stdout: no imprime el texto ni la frase.

Ejemplo de uso futuro desde la raíz del repositorio:

```sh
node cloudflare/crypto-challenge-worker/scripts/seal-challenge-envelope.mjs \
  --input-file cloudflare/crypto-challenge-worker/.secrets/edition-v1-message.txt \
  --passphrase-file cloudflare/crypto-challenge-worker/.secrets/edition-v1-passphrase.txt \
  > reto/edition-v1.envelope.json
```

La ruta de salida se creará como fichero público solo después de comprobar el resultado. Los dos archivos de entrada permanecerán en `.secrets/`, que está excluido por `.gitignore`. Nunca se debe redirigir texto descifrado ni copiar la frase a argumentos del comando.
