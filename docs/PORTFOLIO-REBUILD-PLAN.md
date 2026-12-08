# Rebuild del Portfolio xLFr4n — plan e inventario

**Estado:** prototipo cinematográfico validado automáticamente; revisión y aceptación manual pendientes.  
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
- [x] Validar 13 páginas HTML y 190 rutas locales.
- [x] Renderizar la rama en móvil y escritorio con WebKit y Chromium mediante Playwright; se han guardado capturas de secuencia, portada, repetición y movimiento reducido.
- [ ] Revisar el resultado final en Safari nativo de iPhone; la automatización WebKit no sustituye esa comprobación en el dispositivo.
- [ ] Cerrar la repetición de entrada en ambos motores y revisar foco, teclado, tema, movimiento reducido, enlaces y recursos.
- [ ] Publicar solo tras evidencia visual y funcional; integrar a `main` de forma separada y trazable.

## Estado de publicación

Esta rama es de trabajo. No cambia `main` ni la web pública. Cada fase tendrá su propio commit y validación. Las imágenes conceptuales generadas durante el trabajo sirven como referencias de dirección artística; no se insertarán en el sitio como capturas planas de una web ni como sustituto del HTML/CSS/JavaScript funcional.


## Evidencia más reciente — 8 de diciembre de 2026

- **GitHub Actions run #66:** terminado con éxito sobre el commit `efa7a00b59552559c78158163f5986c3d9a788de`. [Consultar ejecución](https://github.com/xlfr4n/xlfr4n.github.io/actions/runs/47979327314).
- Pasaron las pruebas `site-smoke`, portada y MICRODOOM, así como el recorrido automatizado de WebKit y Chromium: entrada en tres etapas, cierre, repetición, salto, movimiento reducido, menú móvil, tema, filtros por tecnología/categoría y búsqueda.
- El validador recorrió **13 páginas HTML y 190 rutas locales** sin encontrar enlaces rotos.
- Se generaron capturas de escritorio, móvil, secuencia, repetición y movimiento reducido en el artefacto `portfolio-responsive-previews` del run #66.
- Esta evidencia corresponde a navegadores WebKit y Chromium automatizados. **No equivale a una comprobación en Safari real de un iPhone**; esa revisión visual y de fluidez sigue pendiente.
- El PR #1 permanece abierto y en borrador. El despliegue fue omitido; `main` conserva la base `c9c9c6d662e6563db36a88776e3c767c614fbb87`.


## Recuperación de contenido y equilibrio visual

- Se restaura en la portada el perfil personal: Linux, automatización, OSINT, seguridad aplicada, trabajo en laboratorios/programas autorizados y divulgación responsable.
- Las cinco tarjetas mantienen identidad, categoría, estado y etiquetas; las descripciones se sincronizan con `data/projects.json` y con la copia histórica.
- Los accesos de Burp Suite, Nmap, Wireshark y Python apuntan a sus apartados de evidencia específicos.
- Se rebaja la dominancia visual de la esfera de conexiones y se refuerzan marcos, pilares, haces y perspectiva del atrio, ajustando el encuadre móvil para recuperar estructura arquitectónica.


## Estado de las fases — 8 de diciembre de 2026

- **Fase 0 — Auditoría y protección:** completada. La portada anterior se conserva en `docs/archive/`; el trabajo permanece aislado en `redesign/cinematic-portfolio`, sin cambios en `main`.
- **Fase 1 — Dirección visual:** prototipo de atrio arquitectónico implementado en SVG local. Pórticos, columnas, galerías, haces cenitales y suelo en perspectiva son la estructura principal; el núcleo cian queda reducido y la malla Canvas se atenúa en móvil. Las capturas WebKit/Chromium muestran una composición coherente; la aceptación visual manual sigue pendiente.
- **Fase 2 — Entrada y portada:** secuencia de tres etapas, salto y repetición implementados. El run #66 validó WebKit/Chromium, incluida una repetición con clic real que permanece activa al cruzar el antiguo límite de 9,5 segundos.
- **Fase 3 — Conservación del contenido:** las cinco tarjetas se verifican contra `data/projects.json` (identidad, categoría, estado, etiqueta y enlace); se conservan perfil, evidencias, HTB/HackerOne/Bugcrowd, publicaciones, terminal, filtros, búsqueda y navegación histórica.
- **Fase 4 — QA y publicación:** el run #66 pasó regresión estática, Playwright WebKit/Chromium y validador de enlaces (13 páginas, 190 rutas). La revisión manual en Safari/iPhone real y la aprobación visual del propietario siguen siendo condiciones previas a integrar en `main`.

### Protección de la entrada

- El watchdog fail-open de 9 segundos solo protege la primera carga si el controlador diferido no llega a inicializarse.
- `cinema-boot.js` conserva el temporizador y espera al evento `cinema:controller-ready`.
- `cinema.js` emite ese evento después de registrar skip, teclado y replay; entonces el script de arranque cancela explícitamente el temporizador.
- Si el controlador falla antes de registrar los controles, el fail-open permanece disponible. Después de la señal, ninguna repetición manual puede ser interrumpida por el temporizador inicial.
- La suite automatizada cruza el límite temporal con el replay activo y comprueba la cobertura del overlay, el bloqueo del shell y la restauración de interacción.

### Evidencia

- **GitHub Actions run #66:** [pruebas completas y capturas](https://github.com/xlfr4n/xlfr4n.github.io/actions/runs/47979327314).
- El artefacto `portfolio-responsive-previews` contiene capturas WebKit/Chromium de escritorio y móvil, secuencia, replay y movimiento reducido.
- WebKit automatizado no equivale a Safari nativo/iOS; esa comprobación queda pendiente.


## Ajuste de lectura arquitectónica en móvil — 8 de diciembre de 2026

- Las capturas del run #66 mostraron que el encuadre móvil a 43% dejaba los pilares monumentales fuera del área visible.
- Se mueve el fondo móvil hacia 94%, para mostrar el portal derecho, columnas y galerías; el núcleo queda fuera de la zona de lectura principal.
- Se aclara la imagen de fondo sólo en móvil y se suaviza el gradiente en el tercio derecho, manteniendo una sombra fuerte bajo el texto.
- El nuevo encuadre requiere nuevas capturas WebKit/Chromium antes de considerar cerrada la dirección visual.
