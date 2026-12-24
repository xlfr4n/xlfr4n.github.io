# Portfolio xLFr4n

Portfolio personal de proyectos de seguridad, desarrollo e investigación técnica.

## Secciones

| Ruta | Contenido |
| --- | --- |
| / | Inicio, áreas de trabajo y proyectos seleccionados. |
| /proyectos/ | Registro de proyectos y enlaces. |
| /writeups/ | Notas técnicas y documentación. |
| /feed/ | Publicaciones y guía de suscripción RSS / Atom. |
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
    node --check assets/cinema-boot.js
    node --check assets/cinema.js
    node --check terminal/terminal.js
    node tests/site-smoke.mjs
    node tests/home-cinema-static.mjs
    node tests/microdoom-static.mjs

## Portada

La entrada usa recursos locales y comparte la misma escena con el hero. La secuencia consta de tres momentos (despertar, recorrido y llegada), dura aproximadamente 5,45 segundos y se puede saltar o volver a reproducir desde el pie de página. El movimiento de cámara completa el recorrido al mismo tiempo que termina la entrada. No simula un porcentaje de carga.

La escena combina un atrio SVG arquitectónico, un núcleo secundario con órbitas discretas y una capa Canvas tenue de partículas y conexiones. Con `prefers-reduced-motion` se mantiene una apertura estática legible. El watchdog de seguridad protege la primera carga solo hasta que el controlador registra la entrada y el replay; entonces se cancela explícitamente para no interrumpir futuras repeticiones. No se cargan bibliotecas, fuentes ni servicios externos para esta experiencia.

## Criterios de publicación

- Publicar solo proyectos, experiencias y resultados que puedan describirse con precisión.
- Identificar el estado público, privado o experimental de cada proyecto.
- Mantener las investigaciones de seguridad dentro de entornos propios o programas autorizados.
- No publicar credenciales, secretos, datos privados ni información de terceros.
- Respetar navegación por teclado y `prefers-reduced-motion`.

**Portfolio xLFr4n — Seguridad · Desarrollo · Investigación**

---

## Licencia y propiedad intelectual / License & intellectual property

**ES:** Los materiales originales de este proyecto creados por xLFr4n son propietarios. Todos los derechos reservados. No se concede una licencia general de uso, modificación, redistribución o explotación comercial. Para solicitar autorización, visita https://xlfr4n.github.io y utiliza el apartado **Contacto**. Consulta [LICENSE](LICENSE) y [NOTICE](NOTICE.md); los componentes de terceros conservan sus propias licencias.

**EN:** Original project materials created by xLFr4n are proprietary. All rights reserved. No general license is granted for use, modification, redistribution or commercial exploitation. To request permission, visit https://xlfr4n.github.io and use the **Contact** section. See [LICENSE](LICENSE) and [NOTICE](NOTICE.md); third-party components remain under their own licenses.
