# Migración de GitHub Pages a la URL raíz

**Objetivo:** publicar el portfolio en `https://xlfr4n.github.io/` sin el segmento `/xLFr4n/`.

**Estado:** contenido migrado en `main` (`76753e8`); los workflows de Pages finalizaron correctamente el 28-11-2026. La comprobación visual HTTP independiente queda pendiente.

## Por qué aparece `/xLFr4n/`

El repositorio actual se llama `xLFr4n`. GitHub lo publica como un *project site*, cuya URL predeterminada incluye el nombre del repositorio:

- Actual: `https://xlfr4n.github.io/xLFr4n/`
- Deseada: `https://xlfr4n.github.io/`

Para obtener la segunda URL, GitHub exige un *user site* en un repositorio llamado exactamente `xlfr4n.github.io`. La documentación oficial lo establece como requisito del sitio de usuario.

## Comprobaciones realizadas el 28-11-2026

- `xlfr4n/xLFr4n` existe, es público y usa `main`.
- `xlfr4n/xlfr4n.github.io` existe, es público, usa `main` y la conexión tiene permisos de administración y escritura.
- El README inicial fue sustituido por el README del portfolio en el commit de migración.
- El árbol de origen contiene 51 archivos y su último commit validado es `aff1c009eaa914745bac5d99bae194bf12385893`.
- Los enlaces internos y recursos de casi todas las páginas son relativos; están preparados para funcionar en ambos tipos de URL.
- Se ha corregido un enlace de MICRODOOM que aún apuntaba a la antigua ruta `/status/`.

## Estrategia aplicada

El repositorio `xlfr4n.github.io` ya está creado y público. Se utilizará su rama `main` para la migración, manteniendo intacto `xLFr4n` como copia/versión anterior mientras se comprueba el nuevo sitio raíz.

No renombrar ni desactivar el repositorio actual hasta que la nueva versión esté publicada y verificada.

## Cambios aplicados en el repositorio de usuario

1. Copiados 50 archivos del `main` de origen, conservando páginas, `data/`, `assets/`, pruebas y documentación. Se omitió únicamente el workflow redundante de navegador de MICRODOOM; sus comprobaciones estáticas siguen ejecutándose en Pages.
2. Actualizadas las URLs canónicas, Open Graph y datos estructurados al dominio raíz `https://xlfr4n.github.io/...`.
3. Actualizadas las URLs absolutas de `sitemap.xml`, `robots.txt`, `feed.xml` y `.well-known/security.txt`.
4. Actualizada la base de `404.html` a `<base href="/">` para resolver recursos y enlaces desde rutas inexistentes.
5. Conservados los enlaces relativos entre páginas y recursos.
6. El workflow `Deploy xlfr4n lab` completó correctamente la validación y el despliegue de Pages en `main`.
7. Las pruebas estáticas pasaron: regresión del sitio, comprobación de archivos y rutas locales, pruebas estáticas de MICRODOOM y aserciones de dominio raíz para canonicals, 404, sitemap, feed y `security.txt`.

## Cierre y reversibilidad

- No retirar el sitio actual durante la migración.
- Confirmado el despliegue verde de GitHub Actions. La comprobación visual HTTP independiente no pudo ejecutarse desde el entorno de trabajo.
- Solo después, decidir si el sitio antiguo debe quedar como archivo o redirigir a la nueva URL.
- Mantener `main` como única rama de trabajo del nuevo sitio.
- No introducir dominios, DNS, proveedores ni servicios de pago: `xlfr4n.github.io` es el dominio gratuito de GitHub Pages.

## Estado operativo

El repositorio está publicado desde `main` y la conexión dispone de permisos de lectura, escritura y administración. La migración conserva el commit inicial como padre y no crea ramas. Se mantiene un único workflow principal de Pages, que ejecuta las pruebas estáticas de MICRODOOM antes del despliegue. El repositorio antiguo permanece intacto como respaldo hasta completar la revisión visual en navegador.
