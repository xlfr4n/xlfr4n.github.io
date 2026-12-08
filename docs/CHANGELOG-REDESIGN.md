# Rediseño xLFr4n — registro de cambios

**Última actualización:** 2026-12-08  
**Rama de trabajo:** `redesign/cinematic-portfolio` (PR #1, borrador)  
**Base pública:** `main` · `c9c9c6d`  
**Sitio:** https://xlfr4n.github.io/

## Implementado

- Auditoría inicial documentada en `docs/audit-baseline.md`.
- Paleta principal oscura con cian y verde; fuentes externas eliminadas.
- Hero estático y breve, con enlaces a repo OSINT, nota técnica y perfil HTB.
- Retirados typewriter, rotador, canvas animado, consola de estado ficticio y secciones repetidas de metodología/OSINT.
- Bildu8 retirado de la home y conservado como easter egg en terminal.
- HTB enlazado al perfil público facilitado; nivel y rango ocultos hasta verificación.
- Rutas `/proyectos/` y `/evidencia/`; `/status/` conserva compatibilidad mediante redirección HTML.
- Datos iniciales estructurados en `data/` para proyectos, evidencias, Writeups, timeline, contacto y HTB.
- Feed Atom inicial en `feed.xml` y plantilla editorial en `docs/writeup-template.html`.
- `.well-known/security.txt` publicado.
- Búsqueda de proyectos y Writeups; filtros por categoría/tag y hash de URL.
- Paleta de comandos con Ctrl/Cmd+K y /, accesible mediante diálogo nativo.
- Tema claro/oscuro con persistencia en localStorage y script local previo al CSS.
- Terminal y estilos del artículo OSINT externalizados.
- Metadatos Open Graph y datos estructurados ProfilePage/Person y Article en las páginas principales.
- FMCP unificado a `https://www.fmcplabs.com/`.
- Workflow Pages ejecuta sintaxis JS y pruebas de regresión; workflow MICRODOOM filtra ejecuciones por rutas relevantes e incluye el runtime compartido en sus triggers.

## Validación observada

- `node --check assets/xlfr4n.js`: correcto en la ejecución de GitHub Actions.
- `node --check terminal/terminal.js`: correcto.
- `node tests/site-smoke.mjs`: correcto.
- `node tests/microdoom-static.mjs`: correcto.
- Validador de archivos y enlaces locales de Pages: correcto.
- MICRODOOM Browser smoke: debe considerarse según la ejecución más reciente; no se modificó `play/microdoom.js`.

## Fase de URL raíz\n\n- Confirmado que `/xLFr4n/` aparece porque el repositorio actual es un sitio de proyecto.\n- Confirmada la disponibilidad del nombre especial `xlfr4n.github.io`.\n- Auditoría de rutas terminada: enlaces internos mayoritariamente relativos; canonicals, sitemap, feed, robots, security.txt y base de 404 requieren cambio en el nuevo repositorio.\n- Estrategia seleccionada: crear un nuevo repositorio público `xlfr4n.github.io` y conservar el actual hasta validar el sitio raíz. Detalles en `docs/MIGRACION-GITHUB-PAGES-ROOT.md`.\n\n## Pendiente antes de considerar el rediseño completo

1. Terminar CSP: retirar estilos inline restantes de páginas, 404 y MICRODOOM; documentar excepciones y probar en navegador.
2. Añadir imagen OG real de 1200×630 y completar Twitter Cards.
3. Completar metadatos de todas las rutas secundarias.
4. Completar la terminal para consumir el resto de JSON y validar comandos y estados de carga.
5. Mostrar las herramientas sin evidencia como pendientes de documentación; vincular solo Python al repositorio verificable.
6. Añadir una capa de datos de GitHub con fecha de snapshot solo si se puede mantener sin Actions innecesarias.
7. Añadir pruebas Playwright/axe y mediciones Lighthouse en anchos 320–1440 px; no se han medido todavía LCP/CLS/INP ni puntuaciones Lighthouse.
8. Confirmar URL de perfiles HackerOne/Bugcrowd si el propietario facilita sus enlaces.
9. Añadir clave PGP solo cuando el propietario proporcione la clave pública.
10. Completar el generador de Writeups y el índice RSS a partir de una fuente de datos única.

## Límites de veracidad

No se han añadido cifras HTB, certificaciones, hallazgos, recompensas, CVE ni estadísticas de reputación. La única nota técnica publicada sigue siendo la de procedencia OSINT. Las herramientas Burp Suite, Nmap y Wireshark se muestran sin atribuirles casos publicados; Python enlaza al repositorio xLFr4n-OSINT.


## 28-11-2026 — Preparación de la migración a dominio raíz

- Creado el repositorio público `xlfr4n.github.io` para servir el portfolio como sitio de usuario en `https://xlfr4n.github.io/`.
- Preparada la copia del contenido de `main`, actualizando canonicals, Open Graph, sitemap, robots, feed y `security.txt` al dominio raíz.
- Corregida la base de recursos de `404.html` para funcionar desde `/`.
- Se conserva el repositorio `xLFr4n` sin cambios como respaldo hasta verificar el nuevo despliegue.
- El nuevo repositorio utiliza un único workflow de Pages con validación estática previa; MICRODOOM mantiene sus pruebas estáticas dentro de ese flujo.


## 28-11-2026 — Despliegue completado en el dominio raíz

- Migrado el portfolio a `xlfr4n/xlfr4n.github.io` mediante el commit `76753e87f0f498270637e4c42e98de65df217755`, conservando `main` y el historial inicial del nuevo repositorio.
- GitHub Actions completó correctamente las pruebas de regresión, las comprobaciones de enlaces locales y el despliegue de GitHub Pages.
- Verificados en los archivos publicados el canonical de portada, la base de `404.html`, el sitemap y `security.txt` en el dominio raíz.
- La inspección visual directa del sitio desde el entorno de trabajo no ha sido posible; queda como comprobación final en navegador.
- El repositorio antiguo `xlfr4n/xLFr4n` se mantiene intacto como respaldo.


## 08-12-2026 — Refactorización del portfolio

- Nueva portada cinematográfica con escena SVG propia y entrada breve.
- El indicador espera a que se preparen los recursos locales reales; la entrada se puede omitir y se desactiva con prefers-reduced-motion.
- Unificada la hoja de estilos activa en assets/css/portfolio.css.
- Unificadas la navegación y la identidad de las páginas públicas.
- Reescritos los textos de portada con descripciones breves y lenguaje neutral.
- Añadido /reto/ como espacio de publicación del reto criptográfico; todavía no contiene enunciado ni respuesta.
- Documentadas las condiciones necesarias para custodiar la respuesta y validarla fuera del navegador.
- Se mantienen proyectos, publicaciones, terminal, MICRODOOM, filtros, tema y búsqueda global.
- Las hojas anteriores quedan sin referencias desde las rutas públicas; se conservan temporalmente para compatibilidad con los snapshots archivados.

## Alcance no implementado

El endpoint de validación del reto no forma parte de este cambio. GitHub Pages es estático y no puede custodiar una respuesta secreta. Se añadirá una función de servidor cuando estén definidas las reglas y el mecanismo de prueba humana.


## 08-12-2026 — Reconstrucción cinematográfica en rama de revisión

- Se documentan el inventario, las reglas de conservación y las fases en `docs/PORTFOLIO-REBUILD-PLAN.md`; la dirección artística queda en `docs/ART-DIRECTION.md`.
- Se redibuja `assets/scene/hero-atrium.svg` como atrio arquitectónico con núcleo esférico, conexiones, anillos y suelo en perspectiva.
- La entrada vuelve a reproducirse en cada visita nueva a la portada; también se puede repetir desde el pie de página.
- La secuencia tiene tres momentos temporizados (despertar, recorrido y llegada); se elimina el porcentaje de carga que no representaba una medición real.
- Se añade una atmósfera de partículas y conexiones en Canvas, sin bibliotecas ni peticiones externas.
- `prefers-reduced-motion` mantiene una apertura estática legible en vez de eliminar la entrada.
- Se recuperan los filtros por tecnología, el acceso a Writeups, el bloque de herramientas documentadas y la acción de copiar el correo.
- Se recuperan accesos al perfil público y al registro de evidencias sin publicar rangos ni logros no verificados.
- La rama se valida con las pruebas de sitio, portada y MICRODOOM, además de 13 páginas y 190 rutas locales.
- La validación no despliega: el cambio permanece en `redesign/cinematic-portfolio`, dentro del PR de borrador #1. Se han generado capturas WebKit/Chromium; falta la comprobación manual en Safari/iPhone.


## 08-12-2026 — Equilibrio de la escena cinematográfica

- Reequilibrada la composición: el atrio arquitectónico vuelve a ser el sujeto principal y el núcleo de conexiones queda en segundo plano.
- Reducidos el halo radial y la escala del núcleo; menor densidad de partículas y conexiones en escritorio y móvil.
- Unificado el encuadre móvil para evitar que la red de conexiones invada el área de lectura.
- Sincronizada la cámara con la duración real de la secuencia (5,45 s) para una transición más continua al hero.
- Mantener la revisión manual en Safari/iPhone como condición previa a la integración en main.


## 08-12-2026 — QA de replay y primera previsualización visual

- Se aísla el watchdog fail-open de 9 segundos a la primera carga. El controlador retira `cinema-booting` al asumir la secuencia; una reproducción manual posterior ya no puede ser interrumpida por el temporizador inicial.
- La prueba Playwright inicia un replay antes del segundo 9, cruza el segundo 9,5 con el overlay activo y comprueba su cobertura del viewport, el bloqueo del shell y la recuperación posterior con el control de salto.
- GitHub Actions #66 (`47979327314`) finalizó en `SUCCESS` sobre el commit `efa7a00`: pruebas de sitio, portada y MICRODOOM; WebKit y Chromium para secuencia, portada, menú móvil, tema, filtros, búsqueda, replay/skip y movimiento reducido.
- Se validaron 13 páginas HTML y 190 rutas locales. Se generaron 13 capturas responsive en el artefacto `portfolio-responsive-previews` del run #66.
- La escena v2 mantiene el atrio como protagonista, con pórticos, columnas, galerías, haces cenitales y suelo en perspectiva; el núcleo de energía es secundario.
- El PR #1 permanece en borrador y sin fusionar. El despliegue fue omitido; `main` y la web pública no se han modificado.
- Pendiente antes de integrar: aprobación visual del propietario y comprobación manual en Safari nativo/iPhone. WebKit automatizado no sustituye esa prueba.


## 08-12-2026 — QA automatizado de la reconstrucción cinematográfica

- El run #66 de GitHub Actions terminó correctamente sobre `efa7a00b59552559c78158163f5986c3d9a788de`.
- Pasaron las pruebas estáticas del sitio, portada y MICRODOOM.
- Playwright validó en WebKit y Chromium la entrada de tres etapas, el hero, la repetición iniciada antes del límite de 9 segundos y mantenida después del segundo 9,5, salto, movimiento reducido, menú móvil, tema, filtros y búsqueda.
- El validador comprobó 13 páginas HTML y 190 rutas locales.
- Se guardaron capturas de escritorio, móvil, secuencia, replay y movimiento reducido en el artefacto `portfolio-responsive-previews` del run #66.
- Esta automatización no sustituye Safari en un iPhone físico. La aceptación visual del propietario y la integración en `main` permanecen pendientes.


## 08-12-2026 — Entrega explícita del watchdog de primera carga

- El fail-open de 9 segundos pasa a ser cancelable.
- El controlador emite `cinema:controller-ready` después de registrar skip, teclado y replay.
- El script de arranque escucha esa señal, cancela el timeout y retira `cinema-booting`.
- Si el controlador no inicializa, el fail-open continúa disponible; las repeticiones posteriores ya no quedan expuestas al timeout inicial.
- Las pruebas estáticas verifican la existencia y el orden del hand-off; el recorrido de navegador comprueba replay a través del umbral original.


## 08-12-2026 — Ajuste de encuadre móvil

- Se desplaza el fondo móvil de 43% a 94% para recuperar el portal, los pilares y las galerías del lado derecho.
- Se aclara la imagen de fondo sólo en móvil y se ajusta el gradiente para conservar contraste detrás del texto.
- Se añaden aserciones estáticas para que no vuelva el recorte centrado anterior.
- El run #70 validó el hand-off explícito del watchdog y la repetición posterior al límite temporal. El nuevo encuadre necesita su propio smoke visual.
