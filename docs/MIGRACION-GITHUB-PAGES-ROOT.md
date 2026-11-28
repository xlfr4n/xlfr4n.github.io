# Migración de GitHub Pages a la URL raíz

**Objetivo:** publicar el portfolio en `https://xlfr4n.github.io/` sin el segmento `/xLFr4n/`.

**Estado:** repositorio de usuario creado; migración de contenido preparada para validación y despliegue.

## Por qué aparece `/xLFr4n/`

El repositorio actual se llama `xLFr4n`. GitHub lo publica como un *project site*, cuya URL predeterminada incluye el nombre del repositorio:

- Actual: `https://xlfr4n.github.io/xLFr4n/`
- Deseada: `https://xlfr4n.github.io/`

Para obtener la segunda URL, GitHub exige un *user site* en un repositorio llamado exactamente `xlfr4n.github.io`. La documentación oficial lo establece como requisito del sitio de usuario.

## Comprobaciones realizadas el 28-11-2026

- `xlfr4n/xLFr4n` existe, es público y usa `main`.
- `xlfr4n/xlfr4n.github.io` existe, es público, usa `main` y la conexión tiene permisos de administración y escritura.
- El nuevo repositorio conserva inicialmente el README de bienvenida, que se sustituirá por el README del portfolio en el commit de migración.
- El árbol de origen contiene 51 archivos y su último commit validado es `aff1c009eaa914745bac5d99bae194bf12385893`.
- Los enlaces internos y recursos de casi todas las páginas son relativos; están preparados para funcionar en ambos tipos de URL.
- Se ha corregido un enlace de MICRODOOM que aún apuntaba a la antigua ruta `/status/`.

## Estrategia recomendada

El repositorio `xlfr4n.github.io` ya está creado y público. Se utilizará su rama `main` para la migración, manteniendo intacto `xLFr4n` como copia/versión anterior mientras se comprueba el nuevo sitio raíz.

No renombrar ni desactivar el repositorio actual hasta que la nueva versión esté publicada y verificada.

## Cambios que se aplicarán al repositorio de usuario

1. Copiar el contenido de `main` al nuevo repositorio, conservando el árbol de páginas, `data/`, `assets/`, `tests/` y workflows.
2. Cambiar las URLs canónicas y Open Graph de `https://xlfr4n.github.io/xLFr4n/...` a `https://xlfr4n.github.io/...`.
3. Cambiar las URLs absolutas de `sitemap.xml`, `robots.txt`, `feed.xml` y `.well-known/security.txt`.
4. Cambiar el `<base href="/xLFr4n/">` de `404.html` a `<base href="/">` para que sus recursos y enlaces sigan funcionando en rutas inexistentes.
5. Conservar enlaces relativos entre páginas y assets.
6. Comprobar que el workflow `Deploy xlfr4n lab` publica el artefacto desde `main` usando GitHub Actions.
7. Validar home, proyectos, evidencias, timeline, writeups, plantilla, terminal, MICRODOOM, feed, security.txt y página 404 en el dominio raíz.

## Cierre y reversibilidad

- No retirar el sitio actual durante la migración.
- Confirmar primero el despliegue verde y las rutas del nuevo dominio.
- Solo después, decidir si el sitio antiguo debe quedar como archivo o redirigir a la nueva URL.
- Mantener `main` como única rama de trabajo del nuevo sitio.
- No introducir dominios, DNS, proveedores ni servicios de pago: `xlfr4n.github.io` es el dominio gratuito de GitHub Pages.

## Estado operativo

El repositorio ya está creado y la conexión dispone de permisos de lectura, escritura y administración. La migración se ejecuta en `main`, conservando el commit inicial como padre y sin crear ramas. Para reducir ejecuciones redundantes, se mantiene el workflow único de Pages, que ejecuta las pruebas estáticas de MICRODOOM antes del despliegue; el workflow adicional de navegador no se copia al repositorio de usuario. La versión antigua permanece intacta hasta validar el dominio raíz.
