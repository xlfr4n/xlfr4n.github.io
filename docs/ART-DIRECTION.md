# Dirección visual — Portfolio xLFr4n

**Versión:** 1.0  
**Estado:** dirección de trabajo para prototipo; comprobación visual pendiente  
**Paleta:** negro azulado, grafito, cian luminoso y blanco frío  
**Carácter:** cinematográfico, arquitectónico, preciso y sobrio

## Idea central

La web se concibe como un espacio al que se entra, no como una tarjeta de presentación con efectos. La imagen principal es un atrio tecnológico monumental: arquitectura oscura, un núcleo esférico de conexiones, anillos orbitales, luz volumétrica y suelo reflectante. La identidad cian actual se conserva, pero el escenario gana escala, profundidad y capas.

No se usarán calaveras, capuchas, código verde, lluvia de caracteres ni clichés visuales de «hacker». Tampoco se inventarán certificaciones, rangos, métricas o afirmaciones profesionales para llenar la composición.

## Secuencia de entrada

1. **Despertar:** la escena aparece desde negro. Se encienden líneas arquitectónicas y el núcleo.
2. **Recorrido:** la cámara virtual se aproxima al núcleo; los anillos y la luz se mueven en capas distintas.
3. **Identidad:** aparece Portfolio xLFr4n, con la línea «Seguridad · Desarrollo · Investigación».
4. **Llegada:** la capa de entrada se disuelve y deja ver la misma escena ya integrada en el hero. No debe parecer que se cambia de una pantalla a otra sin relación.

Duración objetivo de la versión completa: aproximadamente 5–6 segundos. Siempre habrá un control para saltar la entrada y otro para reproducirla de nuevo desde la portada.

## Portada

- La escena es el elemento dominante y debe seguir siendo visible en móvil.
- La identidad y el mensaje se mantienen a la izquierda en escritorio; en móvil se prioriza legibilidad y se recoloca el núcleo para no competir con el texto.
- El título es grande, pero no se convierte en el único elemento de la experiencia.
- Las llamadas a la acción conservan acceso directo a proyectos y terminal.
- Una capa de partículas/conexiones aporta movimiento perceptible y ligero, sin depender de un servicio o biblioteca externa.

## Movimiento e interacción

- Cámara virtual con desplazamiento y escala animados, anillos con velocidades diferentes, barrido de luz y partículas en movimiento.
- Microinteracciones en filtros, tarjetas, navegación y enlaces.
- Aparición progresiva de secciones al desplazarse, sin ocultar el contenido si JavaScript no está disponible.
- El movimiento reducido simplifica la animación, pero no elimina la entrada ni esconde contenido.
- Sin audio automático, vídeo pesado, rastreadores, fuentes remotas ni dependencias de pago.

## Conservación de la identidad y el contenido

Se conserva el nombre Portfolio xLFr4n, el tono oscuro/cian de la captura, las cinco tarjetas de proyectos y los enlaces existentes. Se recuperarán los filtros por tecnología, el bloque de publicaciones, el acceso a herramientas documentadas y la acción de copiar el correo que estaban en la portada archivada. Los destinos detallados seguirán en sus páginas dedicadas.

## Criterio de aceptación visual

No se considera aprobada por existir CSS o JavaScript. Debe apreciarse el movimiento al abrir la página, debe verse la transición completa y la portada debe mantener la misma identidad visual. Se exige comprobación en Safari móvil y en escritorio antes de integrar a `main`.
