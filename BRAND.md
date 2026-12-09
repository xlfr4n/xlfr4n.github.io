# Identidad visual — Portfolio xLFr4n

## Nombre

**xLFr4n** — Seguridad · Desarrollo · Investigación.

## Mascota oficial

La mascota es un pequeño robot ayudante y explorador, silencioso y expresivo. Su lenguaje se basa en los ojos, la inclinación de la cabeza, los brazos y la postura. La identidad combina una cabeza independiente y articulada (Pivote), proporciones compactas y redondeadas (Dúo) y un visor limpio con dos ojos (Mínimo).

El rayo ámbar del pecho es el distintivo principal; el número 4 actúa como firma secundaria. Las vistas frontal, lateral y de expresiones deben conservar el mismo diseño y proporciones.

## Dirección visual

- Fondo grafito y negro azulado; superficies de acero y plata.
- Blanco cálido para el texto de marca y ámbar/dorado para el distintivo y los acentos principales.
- Cian y azul quedan como acentos técnicos secundarios, por ejemplo para escaneo o visualización de datos.
- Tipografía de sistema y detalles monoespaciados.
- Escenas arquitectónicas, luz volumétrica y profundidad sin saturar la interfaz.
- Movimiento breve, expresivo y con opción de reducción mediante `prefers-reduced-motion`.
- SVG autocontenidos para identidad y animación; PNG transparentes para usos que requieran rasterización.
- Diseño adaptable a móvil y escritorio, incluida la navegación compacta con reloj local.

## Criterios de contenido

- Lenguaje directo, neutral e inclusivo.
- Descripciones breves y concretas.
- Diferenciar proyectos públicos, privados y experimentales.
- No presentar métricas, resultados, certificaciones o actividad que no estén verificados.
- No mostrar perfiles pendientes de configurar como si fueran contenido.
- Documentar el alcance y las limitaciones de cada demostración.

## Criterios de interfaz

- Una navegación compartida en todas las páginas públicas.
- Una hoja de estilos común para las rutas públicas.
- Componentes y patrones reutilizables.
- Accesibilidad por teclado y foco visible.
- Compatibilidad con `prefers-reduced-motion`.
- Hora local en el encabezado, sin controles redundantes de menú o tema.
- Evitar servicios externos para el contenido principal.

**Investigar → construir → comprobar → documentar.**

## Sistema oficial de doble identidad

La marca se presenta mediante dos piezas complementarias:

1. **Mascota robot**: emblema reconocible y compañero del laboratorio. Conserva el cuerpo de acero, visor oscuro, ojos ámbar y rayo del pecho.
2. **Wordmark xLFr4n**: firma tipográfica vectorial trazada en paths propios. Las letras son de acero/plata y el número **4** es ámbar/dorado, como vínculo visual con el rayo del robot.

La cabecera combina el robot animado con el wordmark compacto. La entrada cinematográfica presenta la construcción animada del wordmark; la portada mantiene la versión vectorial estática junto a la mascota animada. Los pies usan la composición combinada ya corregida.

### Recursos del wordmark

- `assets/mascot/xlfr4n-wordmark.svg`: firma vectorial estática.
- `assets/mascot/xlfr4n-wordmark-animated.svg`: revelado cinético, brillos y activación ámbar del 4.
- `assets/mascot/xlfr4n-wordmark-small.svg`: versión compacta para cabeceras y espacios reducidos.
- `assets/mascot/xlfr4n-wordmark.png` y `assets/mascot/xlfr4n-logo.png`: exportaciones raster originales del paquete.
- `assets/mascot/xlfr4n-logo-animated.svg`: composición robot + letras para usos de firma conjunta.
- `design/xlfr4n-wordmark-preview.svg` y `design/xlfr4n-mascot-exploracion.svg`: láminas de referencia de diseño, no recursos de interfaz.

Las animaciones se resuelven con SVG/CSS local, sin JavaScript, fuentes remotas ni servicios externos. La variante animada incluye el tratamiento de movimiento reducido. En componentes pequeños se prioriza el SVG compacto o el estático para evitar reinicios visuales demasiado frecuentes.

### Criterio de aplicación

- Cabeceras: robot + wordmark compacto + descriptor.
- Entrada: wordmark animado como firma protagonista.
- Portada: wordmark estático junto a la mascota animada.
- Pies y firmas: composición combinada robot + wordmark.
- Favicon/PWA: se mantiene el emblema del robot, legible a tamaños mínimos.

No se sustituyen los SVG corregidos de la mascota por las copias anteriores del ZIP.

 
### Ajuste de movimiento y emblema del pecho

- Se retira el trazo gris con forma de numeral 4 del pecho en las variantes SVG del robot y de la firma combinada; se conserva el rayo ámbar como único emblema del torso.
- La mascota tiene movimiento idle continuo y legible (flotación, giro de cabeza, parpadeo, saludo y pulso del rayo).
- El wordmark tiene entrada secuencial, barridos de luz y respiración luminosa. En la portada se aplica además movimiento CSS al propio elemento de imagen para que la animación sea perceptible en Safari/WebKit.
- La preferencia del sistema prefers-reduced-motion se respeta y detiene las animaciones.
