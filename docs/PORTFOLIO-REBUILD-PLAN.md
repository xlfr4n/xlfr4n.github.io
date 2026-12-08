# Rebuild del Portfolio xLFr4n — plan e inventario

**Estado:** auditoría de fase 0  
**Rama de trabajo:** `redesign/cinematic-portfolio`  
**Rama pública protegida:** `main`  
**Base auditada:** `c9c9c6d662e6563db36a88776e3c767c614fbb87`  
**Referencia visual:** captura real de Safari móvil aportada el 8 de diciembre de 2026.

## Objetivo

Reconstruir la experiencia visual de la portada con una entrada cinematográfica real y una página de inicio interactiva, manteniendo el contenido y las capacidades existentes. La dirección parte de la identidad ya reconocible: negro/grafito, cian, tipografía contundente y el nombre Portfolio xLFr4n. Se busca profundidad arquitectónica, iluminación, movimiento de cámara y transición entre escenas; no una plantilla genérica de ciberseguridad.

## Diagnóstico confirmado de la experiencia actual

- La captura muestra la portada ya abierta: encabezado, escena abstracta de líneas, título, dos CTA y pista de desplazamiento. No muestra la capa de entrada.
- `assets/cinema-boot.js` marca la sesión como vista mediante `sessionStorage`; por eso una recarga en la misma pestaña puede omitir la entrada. La lógica actual no ofrece una forma visible de volver a reproducirla.
- La capa de entrada solo se activa cuando existe `cinema-pending`. Si la sesión ya está marcada o el sistema indica `prefers-reduced-motion`, se muestra la página sin la secuencia.
- El fondo principal se desplaza mediante una animación de 28 segundos. Es tan lenta y sutil que no comunica movimiento de cámara. Además, la hoja específica de la portada desactiva las animaciones cuando se solicita movimiento reducido.
- La primera versión publicada tenía `hidden` en la capa de entrada. Esa condición se corrigió en commits posteriores; queda registrada como regresión pasada.
- Las pruebas actuales validan estructura y presencia de reglas, no el resultado visual de Safari ni la calidad perceptible de las animaciones.
- El indicador de carga mezcla tareas comprobables con etiquetas que no representan una medición independiente. Se revisará el lenguaje y la lógica para no simular precisión.

## Inventario funcional a preservar

### Rutas públicas

| Ruta | Función actual |
| --- | --- |
| `/` | Portada, áreas, proyectos seleccionados, investigación, reto y contacto |
| `/proyectos/` | Catálogo de proyectos y consulta de actividad pública del repositorio |
| `/evidencia/` | Registro de fuentes, herramientas y trazabilidad |
| `/timeline/` | Cronología de actividad documentada |
| `/writeups/` | Índice de notas técnicas, búsqueda y feed enlazado |
| `/writeups/osint-provenance/` | Nota técnica de procedencia OSINT |
| `/writeups/template/` | Plantilla de informe técnico |
| `/terminal/` | Terminal de navegación; no ejecuta comandos del sistema |
| `/play/` | MICRODOOM, juego de navegador |
| `/reto/` | Espacio para el reto criptográfico y sus reglas |
| `/status/` | Redirección histórica hacia `/proyectos/` |
| `/404.html` | Página de ruta no encontrada |

### Interacciones y capacidades compartidas

- Navegación móvil y enlaces entre las páginas principales.
- Selector de tema claro/oscuro con preferencia persistida.
- Búsqueda global y paleta de comandos.
- Búsqueda y filtros de proyectos; el filtro por tecnología existía en el índice archivado y debe volver a integrarse.
- Búsqueda de publicaciones técnicas.
- Copia del correo con fallback y aviso accesible; el índice archivado ofrecía un botón directo y debe recuperarse.
- Consulta bajo demanda de actividad pública de GitHub en la página de proyectos.
- Terminal interactiva, comandos de navegación y easter egg Bildu8.
- MICRODOOM: controles, sensibilidad, volumen, mira, flashes reducidos, audio, pausa, niveles y estado del juego. Su lógica no debe alterarse durante el rediseño visual de la portada.
- Reto criptográfico con intervención humana: no publicar una solución, secreto o verificador cliente que permita eludir las reglas.

### Contenido de la portada archivada que debe seguir representado

La copia `docs/archive/index-before-portfolio-zip-2026-11-29.html` conserva apartados que la portada actual reorganizó o simplificó:

- Presentación personal con motivación y límites del trabajo.
- Enlaces destacados al repositorio xLFr4n-OSINT, la nota técnica, el perfil público de Hack The Box y el registro de evidencias.
- Proyectos con descripciones largas y enlaces de demostración o repositorio.
- Filtros por categoría y por tecnología, además de búsqueda.
- Bloque de Writeups y nota técnica destacada.
- Stack de Burp Suite, Nmap, Wireshark y Python, enlazado a su trazabilidad.
- Contacto con acción de copiar correo.

No todo ese contenido tiene que duplicarse exactamente en la portada: el rediseño debe mantener su acceso claro y no eliminarlo. La información de stack y evidencias también está desarrollada en `/evidencia/`; los writeups continúan en su sección propia.

## Inventario de datos y recursos

- Datos: `data/contact.json`, `data/projects.json`, `data/writeups.json`, `data/evidence.json`, `data/security-platforms.json`, `data/timeline.json`, `data/htb.json`.
- JavaScript activo: `assets/theme-init.js`, `assets/xlfr4n.js`, `assets/cinema-boot.js`, `assets/cinema.js`, `assets/github-public.js`, `terminal/terminal.js`, `play/microdoom.js`.
- Recursos/hojas existentes que no se deben borrar por limpieza estética: `assets/xlfr4n.css`, `assets/css/portfolio.css`, `assets/css/home-cinema.css`, `assets/css/site.css`, `assets/article.css`, `assets/js/init.js`, `assets/js/site.js`, SVG de marca e iconos.
- Copia histórica de la portada: `docs/archive/index-before-portfolio-zip-2026-11-29.html`.
- Pruebas existentes: `tests/site-smoke.mjs`, `tests/microdoom-static.mjs`, `tests/microdoom-browser.mjs`, `tests/home-cinema-static.mjs`.

## Reglas de conservación

1. No borrar ni renombrar rutas, archivos, scripts, datos o funciones existentes por motivos estéticos.
2. No modificar la lógica interna de MICRODOOM.
3. No reemplazar funcionalidades por texto explicativo ni añadir secciones de relleno.
4. No afirmar niveles, certificaciones, logros, resultados, estadísticas o experiencia que no estén verificados.
5. No añadir proveedores de pago, Supabase, telemetría o servicios externos innecesarios.
6. Los datos se mantienen en los ficheros existentes y se consumen como fuente única cuando sea razonable; no se copian a mano en varios lugares.
7. Todo cambio funcional debe tener prueba de regresión; todo cambio visual debe tener evidencia visual.
8. Respetar `prefers-reduced-motion` sin hacer desaparecer información ni dejar la entrada en un estado incoherente.
9. La portada debe incluir una forma clara de volver a ver la secuencia de entrada.
10. No fusionar la rama ni publicar cambios hasta completar las comprobaciones y la revisión visual.

## Fases

### Fase 0 — Auditoría y protección
- [x] Confirmar estado de `main` y crear rama paralela.
- [x] Leer el inventario de rutas, datos, scripts y hojas de estilo.
- [x] Contrastar la portada actual con la copia archivada.
- [x] Documentar las capacidades a preservar y los puntos débiles de la entrada actual.

### Fase 1 — Dirección visual
- [x] Definir paleta, concepto de atrio y secuencia visual.
- [x] Crear una primera escena SVG arquitectónica como base compartida.
- [ ] Revisar el encuadre final en Safari móvil y escritorio.
- [ ] Ajustar la composición móvil después de comprobar el render real.

### Fase 2 — Entrada cinematográfica y portada
- [x] Implementar una secuencia de tres momentos y control para saltar o volver a reproducir.
- [x] Añadir movimiento orbital, barrido de luz, cámara CSS y partículas ligeras en Canvas.
- [x] Mantener una entrada estática legible con movimiento reducido.
- [x] Mantener navegación, CTA, búsqueda y filtros de proyectos.
- [ ] Comprobar la animación real en Safari móvil y ajustar su duración/encuadre.
- [ ] Revisar consumo, suavidad y comportamiento al volver desde el fondo.

### Fase 3 — Integración de contenido
- [x] Recuperar el acceso a filtros de tecnología, stack, proyectos, publicaciones y contacto.
- [x] Reorganizar Investigación para evitar repetir la nota técnica que ya aparece en Writeups.
- [x] Recuperar los enlaces al perfil público y al registro de evidencias.
- [ ] Revisar el uso de los JSON existentes como fuente única; las tarjetas de portada aún se mantienen en el HTML.
- [ ] Completar la revisión de enlaces, navegación y microinteracciones en Safari móvil y escritorio.

### Fase 4 — QA y publicación
- [x] Ejecutar pruebas de regresión del sitio, portada y MICRODOOM.
- [x] Validar 13 páginas HTML y 192 rutas locales.
- [x] Renderizar la rama en móvil y escritorio con WebKit y Chromium mediante Playwright; se han guardado capturas de secuencia, portada, repetición y movimiento reducido.
- [ ] Revisar el resultado final en Safari nativo de iPhone; la automatización WebKit no sustituye esa comprobación en el dispositivo.
- [ ] Cerrar la repetición de entrada en ambos motores y revisar foco, teclado, tema, movimiento reducido, enlaces y recursos.
- [ ] Publicar solo tras evidencia visual y funcional; integrar a `main` de forma separada y trazable.

## Estado de publicación

Esta rama es de trabajo. No cambia `main` ni la web pública. Cada fase tendrá su propio commit y validación. Las imágenes conceptuales generadas durante el trabajo sirven como referencias de dirección artística; no se insertarán en el sitio como capturas planas de una web ni como sustituto del HTML/CSS/JavaScript funcional.


## Evidencia más reciente

- La validación de GitHub Actions de la rama `redesign/cinematic-portfolio` concluyó correctamente: pruebas de sitio, pruebas de portada, pruebas estáticas de MICRODOOM y 13 páginas con 192 rutas locales.
- En el PR #1 el trabajo continúa en borrador y no está fusionado. El job de despliegue fue omitido deliberadamente.
- No se ha podido generar una captura del render de la rama en este entorno. La captura del propietario es la referencia de la versión publicada anterior; no se presenta como prueba visual de la versión nueva.


## Recuperación de contenido y equilibrio visual

- Se restaura en la portada el perfil personal: Linux, automatización, OSINT, seguridad aplicada, trabajo en laboratorios/programas autorizados y divulgación responsable.
- Las cinco tarjetas mantienen identidad, categoría, estado y etiquetas; las descripciones se sincronizan con `data/projects.json` y con la copia histórica.
- Los accesos de Burp Suite, Nmap, Wireshark y Python apuntan a sus apartados de evidencia específicos.
- Se rebaja la dominancia visual de la esfera de conexiones y se refuerzan marcos, pilares, haces y perspectiva del atrio, ajustando el encuadre móvil para recuperar estructura arquitectónica.


## Estado de las fases — 8 de diciembre de 2026

- **Fase 0 — Auditoría y protección:** completada. La portada anterior queda conservada en `docs/archive/`; el trabajo se mantiene en `redesign/cinematic-portfolio`, sin cambios en `main`.
- **Fase 1 — Dirección visual:** el SVG usa pórticos, columnas, galerías, haces cenitales y un núcleo secundario. Las capturas del run #50 confirmaron que la órbita CSS superpuesta seguía dominando; este commit la reduce y cambia el encuadre móvil. La nueva captura deberá confirmar la mejora.
- **Fase 2 — Entrada y portada:** secuencia de tres etapas, salto y repetición implementados. El run #63 superó las pruebas estáticas, WebKit/Chromium, entrada, replay con clic real, movimiento reducido y validación de enlaces. El run #64 detectó que el test intentaba iniciar el replay fuera de su ventana de 9 s; se reorganiza el test para comenzar la repetición antes del límite y cruzarlo con el overlay activo.
- **Fase 3 — Conservación del contenido:** las cinco tarjetas se cotejan con `data/projects.json`; se recuperaron estados público/privado/demo, descripciones completas, etiquetas interactivas, perfil de investigación y estados de Hack The Box, HackerOne y Bugcrowd. Se conservan el alias `#proyectos` y la categoría histórica `software`.
- **Fase 4 — QA y publicación:** el validador de enlaces locales también pasó en el run #50. Queda repetir QA tras el ajuste visual/compatibilidad y comprobar Safari en un iPhone real. No se publica ni se fusiona hasta esa revisión.

La prueba de navegador confirma comportamiento en WebKit y Chromium automatizados; no sustituye la comprobación manual final en Safari/iOS.


## Ajuste de encuadre y compatibilidad — 8 de diciembre de 2026

- Se reduce la órbita CSS duplicada para no competir con los pórticos y galerías del SVG.
- En móvil, el fondo se desplaza hacia la estructura arquitectónica y deja el núcleo parcialmente fuera del centro de lectura.
- Se recupera el alias de navegación `#proyectos`.
- Se normaliza el antiguo filtro `software` a la categoría actual `engineering` únicamente en la portada.


### Iteración visual — equilibrio de la escena (08-12-2026)

- Se reduce el halo ambiental y la escala del núcleo a un 64%, conservando su centro en el atrio.
- Se baja la densidad de la malla Canvas a 42% en escritorio y 14% en móvil para proteger legibilidad.
- Se estrecha el anillo decorativo del intro y se unifican los encuadres móviles en 43%, alejando la red del texto.
- La cámara del intro termina en 5,45 s para coincidir con la transición al hero y evitar un corte de movimiento.
- Se refuerzan los pórticos estructurales para que la arquitectura domine antes que el núcleo.
- Pendiente: revisar las nuevas capturas WebKit/Chromium y aprobar el encuadre en Safari iPhone real.


## Protección del replay — 8 de diciembre de 2026

- Se identificó que el temporizador fail-open de la primera carga podía retirar las clases de la entrada durante una repetición manual posterior.
- El controlador retira la marca `cinema-booting` al asumir el control de la secuencia; el watchdog de `cinema-boot.js` sólo actúa si esa marca sigue presente.
- El smoke automatizado se reorganiza para iniciar un replay antes del segundo 9 y cruzar el segundo 9,5 con el overlay activo, antes de continuar con pruebas de menú, tema, filtros y búsqueda.
- La revisión de Safari nativo/iPhone y la aprobación visual del propietario siguen siendo condiciones previas a integrar en `main`.
