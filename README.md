# Portfolio xLFr4n

Portfolio personal de proyectos de seguridad, desarrollo e investigación técnica.

## Secciones

| Ruta | Contenido |
| --- | --- |
| / | Inicio, áreas de trabajo y proyectos seleccionados. |
| /proyectos/ | Registro de proyectos y enlaces. |
| /writeups/ | Notas técnicas y documentación. |
| /evidencia/ | Fuentes y trazabilidad. |
| /timeline/ | Actividad pública con fechas verificables. |
| /reto/ | Espacio para el reto criptográfico. |
| /terminal/ | Terminal de navegación; no ejecuta comandos del sistema. |
| /play/ | MICRODOOM, experimento jugable para navegador. |

## Tecnología

Sitio estático en HTML, CSS y JavaScript, publicado mediante GitHub Pages. No requiere compilación ni servicios externos para mostrar el contenido principal.

Para ejecutarlo localmente:

    python -m http.server 8000

Pruebas:

    node --check assets/xlfr4n.js
    node --check assets/cinema.js
    node tests/site-smoke.mjs
    node tests/home-cinema-static.mjs
    node tests/microdoom-static.mjs

## Criterios de publicación

- Publicar solo proyectos, experiencias y resultados que puedan describirse con precisión.
- Identificar el estado público, privado o experimental de cada proyecto.
- Mantener las investigaciones de seguridad dentro de entornos propios o programas autorizados.
- No publicar credenciales, secretos, datos privados ni información de terceros.
- Respetar navegación por teclado y prefers-reduced-motion.

**Portfolio xLFr4n — Seguridad · Desarrollo · Investigación**


## Portada

La entrada cinematográfica se prepara con recursos locales: `assets/cinema-boot.js` activa la capa antes del primer pintado y `assets/cinema.js` espera a los recursos reales. Los estilos específicos de la portada están en `assets/css/home-cinema.css`.

La entrada se reproduce al acceder a la portada, se puede omitir y volver a reproducir desde el pie de página. Con `prefers-reduced-motion` conserva una presentación estática legible. La escena usa SVG y Canvas locales, sin bibliotecas externas ni servicios de terceros.
