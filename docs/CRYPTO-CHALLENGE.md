# Reto criptográfico — diseño y validación

**Estado:** estructura preparada; reglas y enunciado pendientes.

## Objetivo

Publicar una adivinanza criptográfica con una condición final que requiera participación humana. El reto no debe depender únicamente de ocultar una respuesta dentro del código del sitio.

## Límite importante

No existe una forma general de garantizar que una IA no pueda ayudar a resolver un acertijo publicado. Un modelo puede analizar pistas, imágenes y texto que una persona le facilite. El objetivo realista es exigir una observación o acción externa que no pueda obtenerse leyendo esta web y verificarla por un canal separado.

## Reglas de implementación

1. No guardar la respuesta esperada, claves privadas, semillas ni secretos de validación en HTML, CSS, JavaScript, JSON público, mapas de origen ni assets.
2. El cliente solo presenta el enunciado, las pistas y las normas públicas.
3. La validación de respuestas se realiza en servidor, nunca con una comparación local en JavaScript.
4. Si el reto requiere una prueba humana, definir qué acción u observación la demuestra y cómo se valida sin depender solo de un CAPTCHA.
5. Aplicar límite de intentos, protección contra automatización abusiva y registros mínimos.
6. No solicitar datos personales que no sean necesarios.
7. Definir alcance, materiales permitidos, formato de entrega, fechas, límites de intentos y política de publicación antes de activar el reto.
8. Probar el reto con participantes antes de publicarlo y documentar las ambigüedades.

## Arquitectura

GitHub Pages es hosting estático: puede servir el enunciado y las pistas, pero no puede custodiar secretos ni validar respuestas de forma segura. Cuando se definan las reglas se añadirá un endpoint de servidor para recibir el intento, aplicar límites y comprobar el resultado. La solución permanecerá en una variable de entorno o almacén privado del servicio.

## Estado actual

- Página pública: /reto/.
- Enunciado: pendiente.
- Reglas finales: pendientes.
- Endpoint de validación: no implementado.
- Solución: no creada ni publicada.

No debe anunciarse el reto como «imposible para IA». La formulación correcta es que una parte de la resolución requerirá una condición humana externa, sujeta a un mecanismo de verificación.
