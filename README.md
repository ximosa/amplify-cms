# Cuaderno — CMS en Astro SSR + Amplify Gen 3

CMS editorial: artículos (blog) y páginas estáticas con constructor de secciones, panel de administración estilo WordPress, roles y ajustes editables. SSR sobre AWS Amplify Gen 3 (compute), PostgreSQL gestionado, imágenes en S3 privado y correo por SES.

## Tecnologías

| Pieza | Tecnología |
|---|---|
| Framework | Astro 7 (`output: 'server'`, adaptador `@aws-amplifygen3/adapter-astro`) |
| UI | Tailwind CSS 4 (`src/styles/app.css`, utilidades `@utility` + clases `wp-*` del admin) |
| Datos | PostgreSQL vía `@aws-amplifygen3/backend-client-js` (migraciones SQL en `migrations/` con RLS) |
| Auth | Email+password del backend Amplify (cliente en `src/services/backend/browser.ts`) |
| Medios | S3 privado; la BD guarda `s3_key` y el HTML usa `/api/media/<uuid>` (redirect autenticado) o URL prefirmada (SSR) |
| Editor | TipTap (rich text) + sanitizador propio (`src/features/content/editor/content-sanitizer.ts`) |
| Contacto | Amazon SES (`@aws-sdk/client-ses`), sin persistencia en BD |

## Estructura

```text
src/
  pages/            Rutas Astro (público, /admin, /api)
    index.astro     Home (hero + sobre + características + artículos + CTA final, textos de Ajustes)
    blog/           /blog paginado (independiente de la home)
    posts/[slug]    Artículo individual
    pages/[slug]    Página estática (layout sections o HTML antiguo)
    contacto.astro  Formulario de contacto (SES)
    admin/          Panel: index, posts, pages, media, roles, categories, tags,
                    content-types, menus, messages, settings
    api/            Endpoints REST (posts, media, settings, contact, navigation…)
  layouts/          Layout.astro (público) · AdminLayout.astro (panel WordPress)
  components/       ui/ (EmptyState, Notice) · admin/ (widgets, FeaturedImagePicker)
  features/         auth · content/{posts,pages…} · editor · media · roles · settings · navigation
  services/backend/ server.ts (service_role SigV4 / usuario) · browser.ts (cliente público)
  services/storage/ s3.ts (cliente S3 + normalización de errores)
  core/             Errores, permisos por rol, respuestas API, tokens
  config/site.ts    Valores por defecto del sitio (título, descripción, navegación SSR)
  styles/app.css    Única hoja global: tema Tailwind + utilidades públicas y wp-*
migrations/         SQL versionado (aplicado en deploy; nunca editar migraciones aplicadas)
tests/              Suite node:test (sanitizador, posts, permisos, media, navigation…)
```

Patrón de datos: `src/pages` conecta rutas con servicios; la lógica vive en `src/features/<módulo>` (tipos → validación → servicio → repositorio Amplify). Hay servicios de navegador (`compose.ts`) y de servidor (`compose.server.ts`) separados para que el código de servidor no entre en el bundle del navegador.

## Requisitos

- Node.js ≥ 22.23.4
- AWS CLI v2 con el plugin `amplifygen3`
- Docker (solo para el backend local)
- Cuenta AWS con permisos sobre la app `amplify-cms` (región `us-east-1`)

## Desarrollo local

```powershell
npm ci
aws amplifygen3 local run   # backend local (Postgres/Auth/Data API) + Astro; deja la URL del panel en /admin
aws amplifygen3 local stop  # al terminar
```

Solo frontend (con el backend local ya en marcha):

```powershell
npx astro dev --background
npx astro dev status / logs / stop
```

> El dev server congela las variables al arrancar: si cambias `.env`, reinícialo — si no, navegador y servidor pueden acabar apuntando a backends distintos.

## Variables de entorno

En producción las inyecta Amplify; en local, `local run` o tu `.env`. **Nunca se commitean secretos.**

| Variable | Necesaria | Notas |
|---|---|---|
| `AMPLIFY_BACKEND_URL` | Sí | URL del backend (servidor). La inyecta Amplify/local. |
| `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Sí | Clave pública `anon` del backend (servidor). |
| `PUBLIC_AMPLIFY_BACKEND_URL` | Sí (build) | Misma URL, expuesta al navegador en build (`browser.ts`). Debe existir **en el entorno de Amplify** con scope de build o el admin dará «backend no configurado». |
| `PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Sí (build) | Equivalente público de la publishable key. Solo la clave *publishable* llega al navegador; los accesos `service_role` son SigV4 y solo ocurren en servidor. |
| `BUCKET_NAME`, `BUCKET_REGION` | Sí (medios) | Las inyecta la integración S3 conectada a la app. |
| `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Solo local | Para S3 compatible (LocalStack). En la nube manda el rol de la app. |
| `CONTACT_FROM_EMAIL` | Sí (contacto) | Remitente verificado en SES. Sin ella, `POST /api/contact` responde 503. |
| `AWS_SES_REGION` | No (`us-east-1`) | Región del cliente SES. |

Las credenciales AWS en servidor salen de la cadena por defecto (rol de ejecución en Amplify; tu perfil local en desarrollo). Para SES hace falta además el permiso `ses:SendEmail` en ese rol y la identidad verificada; ver la sección «Contacto».

## Comandos

```powershell
npm run dev          # Astro dev
npm run build        # Build SSR (salida .amplify)
npm run typecheck    # astro check
npm run lint         # eslint
npm test             # node --test (tests/)

aws amplifygen3 deploy --app amplify-cms --env production --region us-east-1   # desplegar producción
aws amplifygen3 migration list --app amplify-cms --env production --region us-east-1
aws amplifygen3 var list --all --app amplify-cms --env production --region us-east-1
aws amplifygen3 db query --app amplify-cms --env production --region us-east-1 "SELECT …"
```

> **Deploy on push está activado en `production` para `master`**: cada push a `master` redespliega producción (con auto-promote). Revisa qué commiteas antes de pushear.

## Áreas funcionales

- **Público**: home editable desde Ajustes (hero/imagen, Sobre, Características, artículos, CTA final), `/blog` paginado (`?pagina=N`, 9 págs.), `/posts/<slug>`, `/pages/<slug>` (layout `sections` o HTML antiguo de `data.content`), `/contacto`, 404 del sitio.
- **Admin** (`AdminLayout` estilo WordPress, sesión obligatoria): Escritorio (widgets), Artículos (prévisualización en borrador), Páginas (constructor de secciones: hero/cuerpo/CTA en `content_entries.data`), Medios (subir/copiar referencia/eliminar), Usuarios y roles, Categorías, Etiquetas, Herramientas (Tipos de contenido, Mensajes), Apariencia → Menús (gestor con ubicación Header), Ajustes.
- **Roles**: `super_admin > editor > author > reader` (`src/core/permissions.ts`); la escritura sensible exige `super_admin` también por RLS en BD.
- **Ajustes**: cada campo es una fila `site_settings(key, value)`; se leen con `getSiteSettings()` (fallback a `src/config/site.ts` si falta la tabla) y se escriben con `PUT /api/settings` (Bearer + super_admin). Para añadir un campo: migración nueva `INSERT … ON CONFLICT DO NOTHING` + clave en el helper/API + input en la página de Ajustes.
- **Menú del header**: «Inicio» siempre primero; después, los elementos del menú asignado a Header en Apariencia → Menús (páginas, artículos, categorías, blog, enlaces personalizados); «Escritorio» solo con sesión iniciada.
- **Medios**: subida a S3 (bucket privado `imagen-cms`), referencia estable `/api/media/<uuid>` en el HTML guardado; el SSR sustituye por URL prefirmada de 1 h y el endpoint autenticado redirige (302).
- **Contacto**: `POST /api/contact` valida y envía por SES al buzón configurado en el endpoint (sin guardar en BD). Requiere identidad verificada SES + `ses:SendEmail` en el rol. La tabla `contact_messages` y la bandeja admin son heredadas de cuando se guardaban mensajes.

## Migraciones

- Viven en `migrations/` con timestamp creciente; `deploy` aplica las pendientes y valida checksum de las aplicadas: **nunca edites una aplicada** (si un cambio es necesario, crea una nueva). Ojo con los finales de línea al editar en Windows: los ficheros deben quedar en **LF** o el checksum no coincidirá en el deploy.
- Una migración de tabla incluye grants + RLS + políticas; sin `GRANT` la tabla devuelve `42501` aunque exista política, y sin política las lecturas devuelven `[]`.

## Ampliar el proyecto

1. **Nuevo campo de Ajustes**: migración `INSERT` + clave en `site-settings.server.ts` (interface/defaults/`.in`/mapeo) + campo en el `PUT` de `src/pages/api/settings.ts` + input en `src/pages/admin/settings.astro` siguiendo el patrón existente.
2. **Nueva entidad/columna**: migración nueva + tipos/validación/servicio/repositorio en `src/features/...` + API en `src/pages/api/` + vista admin con `AdminLayout`.
3. **Nueva sección en la home/página**: reusar el patrón key/value de ajustes o `data(layout:'sections')` de páginas; estilos nuevos en `<style>` del componente o utilidades `@utility` en `app.css` solo si son compartidas.
4. Antes de desplegar: `npm run typecheck && npm run lint && npm test && npm run build`.
