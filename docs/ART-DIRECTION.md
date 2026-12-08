# Dirección visual — Portfolio xLFr4n

**Versión:** 2.0  
**Estado:** prototipo revisado con capturas WebKit y Chromium; aceptación manual pendiente  
**Paleta:** negro azulado, grafito, acero frío, cian luminoso y blanco  
**Carácter:** cinematográfico, arquitectónico, preciso y sobrio

## Idea central

La portada representa un atrio tecnológico monumental, no una esfera gigante sobre un fondo oscuro. El escenario se construye con pórticos, pilares, vigas, galerías, luz cenital y un suelo de perspectiva. Un núcleo de energía suspendido sirve como punto focal secundario; su escala y luminosidad no deben competir con la arquitectura ni con la identidad.

No se usarán calaveras, capuchas, código verde, lluvia de caracteres ni clichés visuales de «hacker». Tampoco se inventarán certificaciones, rangos, métricas o afirmaciones profesionales para llenar la composición.

## Secuencia de entrada

1. **Despertar:** la arquitectura aparece desde negro y se hacen visibles los marcos y la luz del atrio.
2. **Recorrido:** la cámara se aproxima lentamente; el núcleo gira con una velocidad distinta a los haces y señales.
3. **Identidad:** aparece Portfolio xLFr4n, con la línea «Seguridad · Desarrollo · Investigación».
4. **Llegada:** la capa de entrada se disuelve y deja ver la misma escena integrada en el hero. No debe parecer que se cambia de una pantalla a otra sin relación.

Duración objetivo de la versión completa: aproximadamente 5–6 segundos. Siempre habrá un control para saltar la entrada y otro para reproducirla de nuevo desde la portada.

## Portada

- La arquitectura debe leerse primero en escritorio y seguir siendo reconocible en móvil.
- La identidad y el mensaje se mantienen a la izquierda en escritorio; en móvil se prioriza legibilidad y se recoloca el núcleo fuera del área de texto.
- El núcleo cian se limita a un detalle del atrio, reducido y desplazado fuera del área de texto en móvil; la malla Canvas queda tenue. Los anillos superpuestos de la entrada se mantienen pequeños y secundarios; no se dibuja un segundo orbe gigante sobre la escena.
- El título es grande, pero no se convierte en el único elemento de la experiencia.
- Las llamadas a la acción conservan acceso directo a proyectos y terminal.

## Movimiento e interacción

- Cámara virtual con desplazamiento y escala animados, acompasada a los 5,45 segundos de la entrada, anillo central lento, barrido de luz y partículas discretas.
- Microinteracciones en filtros, tarjetas, navegación y enlaces.
- Aparición progresiva de secciones al desplazarse, sin ocultar el contenido si JavaScript no está disponible.
- El movimiento reducido simplifica la animación, pero no elimina la entrada ni esconde contenido.
- Sin audio automático, vídeo pesado, rastreadores, fuentes remotas ni dependencias de pago.

## Conservación de la identidad y el contenido

Se conserva Portfolio xLFr4n, el tono oscuro/cian, las cinco tarjetas de proyectos, los enlaces existentes, el perfil de investigación, los filtros por categoría/tecnología, publicaciones, herramientas documentadas y la acción de copiar el correo. Los destinos detallados siguen en sus páginas dedicadas.

## Criterio de aceptación visual

No se considera aprobada por existir CSS o JavaScript. Debe apreciarse el movimiento al abrir la página, debe verse la transición completa y la portada debe mantener la misma identidad visual. Se exige comprobación automatizada en WebKit/Chromium y comprobación manual final en Safari/iPhone antes de integrar a `main`.
