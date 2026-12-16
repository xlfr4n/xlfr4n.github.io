# xLFr4n · Robot Motion Patch

Documento histórico del parche del robot. Los recursos enumerados aquí ya no se sirven desde la interfaz activa: se conservaron íntegros en `assets/archive/identity-past/` al sustituirse la identidad visible por el modelo 3D maestro. No extraigas estos archivos sobre las rutas activas.

## Lista exacta de archivos (13 + este README)

SVG (8), en `assets/archive/identity-past/`:
- `xlfr4n-mascot-animated.svg`: reescrito (ciclo de 14 s, 6 expresiones, cuerpo completo, 8 estados independientes)
- `xlfr4n-mascot.svg`, `xlfr4n-mascot-front.svg`, `xlfr4n-mascot-side.svg`: robot estático actualizado
- `xlfr4n-mascot-expressions.svg`: ahora 6 expresiones (Normal, Afecto, Hacker >_, Foco, Sorpresa, Sueño)
- `xlfr4n-logo.svg`, `xlfr4n-logo-animated.svg`: solo se sustituye el robot; composición y lettering sin cambios
- `xlfr4n-wordmark-preview.svg`: solo se sustituye el robot de la lámina; el wordmark no se toca

PNG transparentes (5) regenerados desde los SVG: `xlfr4n-mascot.png`, `-front.png`, `-side.png`, `-expressions.png` y `xlfr4n-logo.png`.

No incluidos por no necesitar cambios: `xlfr4n-favicon.svg/.png`, wordmark principal, banner y el resto del paquete.

## Cambios

- **Identidad conservada:** silueta, cabeza metálica, visor oscuro, dos ojos, brazos articulados, cuerpo, piernas y rayo ámbar del pecho.
- **Eliminado:** la línea/rectángulo azul de escaneo del visor y la marca "4" del torso (frontal y lateral). El azul eléctrico ya no aparece en el robot.
- **Ojos:** Normal (parpadeo y mirada que cambia), Afecto (dos corazones ámbar con acento rojizo), Hacker (`>_` centrado en cian-verde con cursor que se atenúa suavemente), Foco (pupilas pequeñas con retícula), Sorpresa (ojos más abiertos y cabeza que retrocede) y Sueño (ojos entrecerrados, parpadeo lento, cabeza inclinada). Las transiciones son secuenciales: un grupo se apaga antes de que entre el siguiente.
- **Cuerpo:** cada brazo tiene hombro, codo y muñeca independientes; la cabeza gira, se inclina y asiente; el robot flota con sombra sincronizada y respira de forma muy sutil.
- **Ciclo automático de 14 s** (sin cortes al repetir): reposo, mirada lateral con inclinación, saludo con el brazo derecho y acompañamiento del izquierdo, bienvenida con ambos brazos, corazones con gesto de celebración, modo hacker, vuelta a normal con asentimiento.
- **Variación:** los parpadeos van en un reloj de 7 s distinto del de 14 s, así que no coinciden siempre; no hay más aleatoriedad.
- **Estados independientes** en `xlfr4n-mascot-animated.svg`: `normal`, `heart`, `hacker`, `focus`, `surprise`, `sleep`, `greeting`, `welcome`. Se activan con la clase en el SVG incrustado (`<svg class="hacker">`) o con fragmento de URL (`...animated.svg#hacker`).

## Correspondencia antiguo → nuevo

Mismos nombres. Cambios que pueden afectar a tu CSS o HTML:
- Las clases `armR`/`armL` pasan a `aR`/`aL`; la clase `scan` desaparece. Si algún CSS externo las usaba, hay que actualizarlo.
- `xlfr4n-mascot-animated.svg` tiene `viewBox="-100 -112 200 216"` (antes más estrecho) para que los brazos abiertos no se recorten. Ajusta `width`/`height` del `<img>` si lo usabas con la proporción anterior.

## Sustitución

1. Consulta los recursos preservados en `assets/archive/identity-past/` solo como referencia histórica.
2. No restaures estos recursos sobre las rutas activas.
3. La identidad vigente está en `assets/3d/` y `assets/css/xlfr4n-identity.css`.

## Pruebas ejecutadas (Chromium en un entorno de pruebas)

- Los 8 SVG son XML bien formado.
- Todas las referencias `url(#...)` del SVG animado tienen su `id`.
- Ningún SVG del robot contiene el rectángulo de escaneo; el único `#4da3ff` que queda está en las guías y la paleta del preview del wordmark, no en el robot.
- Ningún SVG contiene el trazado del antiguo "4" del torso; el rayo ámbar está en todas las vistas con torso.
- Fotogramas del ciclo en 7 instantes y de los estados hacker, focus, surprise, sleep, greeting, welcome y heart, revisados a ojo: brazos, cabeza y ojos sin solapes ni atravesar el cuerpo.
- Con `prefers-reduced-motion: reduce` emulado hay 0 animaciones y se ve el estado normal; sin esa preferencia hay 21.
- PNG regenerados con Chromium con fondo transparente.

## Limitaciones conocidas

- **No probado en Safari real, ni en iPhone ni en Firefox.** Solo se usó Chromium. Se usan `transform` y `opacity`, y `:is()` (Safari 14+).
- No he verificado la animación dentro de una etiqueta `<img>`, ni el estado por fragmento (`#hacker`) en `<img>`; en Safari puede no aplicarse. La vía fiable es incrustar el SVG y poner la clase.
- El ciclo se ha revisado por fotogramas, no a velocidad real en un móvil.
- Los PNG son fotogramas estáticos en estado normal.
