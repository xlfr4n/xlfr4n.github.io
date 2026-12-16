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

La cabecera y el pie utilizan ahora un único encuadre del modelo 3D maestro (robot + wordmark), sin SVG superpuestos ni un segundo renderizador animado. La entrada cinematográfica reutiliza ese mismo GLB en su modo de presentación; la portada también dispone de un modo de solo wordmark.

### Recursos del wordmark

- `assets/archive/identity-past/xlfr4n-wordmark.svg`: firma vectorial estática.
- `assets/archive/identity-past/xlfr4n-wordmark-animated.svg`: revelado cinético, brillos y activación ámbar del 4.
- `assets/archive/identity-past/xlfr4n-wordmark-small.svg`: versión compacta para cabeceras y espacios reducidos.
- `assets/archive/identity-past/xlfr4n-wordmark.png` y `assets/archive/identity-past/xlfr4n-logo.png`: exportaciones raster originales del paquete.
- `assets/archive/identity-past/xlfr4n-logo-animated.svg`: composición robot + letras para usos de firma conjunta.
- `design/xlfr4n-wordmark-preview.svg` y `design/xlfr4n-mascot-exploracion.svg`: láminas de referencia de diseño, no recursos de interfaz.

El movimiento principal se resuelve con el GLB local y el reproductor WebGL2 de `assets/3d/`, con respaldo tipográfico cuando WebGL no está disponible. Se respeta `prefers-reduced-motion` y se limita el movimiento de cámara y del cuerpo en cabecera/pie para mantener el conjunto estable.

### Criterio de aplicación

- Cabeceras y pies: un único canvas GLB con robot + wordmark y descriptor.
- Entrada: modo de presentación del mismo GLB.
- Portada: modo de solo wordmark del mismo modelo maestro.
- Favicon/PWA: icono vectorial nuevo en `assets/icon.svg`.
- Recursos históricos de la identidad anterior: `assets/archive/identity-past/` (conservados, fuera de uso activo).

 
### Notas de la identidad anterior (archivo histórico)

- Se retira el trazo gris con forma de numeral 4 del pecho en las variantes SVG del robot y de la firma combinada; se conserva el rayo ámbar como único emblema del torso.
- La mascota tiene movimiento idle continuo y legible (flotación, giro de cabeza, parpadeo, saludo y pulso del rayo).
- El wordmark tiene entrada secuencial, barridos de luz y respiración luminosa. En la portada se aplica además movimiento CSS al propio elemento de imagen para que la animación sea perceptible en Safari/WebKit.
- La preferencia del sistema prefers-reduced-motion se respeta y detiene las animaciones.
