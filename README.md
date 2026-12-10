# Cuaderno · base para un CMS modular

Proyecto Astro SSR con identidad visual editorial y una primera función de contenido: publicaciones, categorías, autenticación, editor enriquecido y API REST. Esta base conserva esas piezas existentes y separa sus responsabilidades para que el CMS pueda crecer por módulos.

## Empezar

Requisitos: Node.js 22.23.4 o posterior, AWS CLI v2 con `amplifygen3` y Docker Desktop o Finch para el backend local.

```powershell
npm ci
aws amplifygen3 local run
```

Abre la dirección que muestra el CLI. El panel actual está en `/admin`. `local run` inicia el backend PostgreSQL/Auth/Data API y Astro. Para desarrollo solo de interfaz, ejecuta `npx astro dev --background`; usa `npx astro dev status`, `npx astro dev logs` y `npx astro dev stop` para gestionar ese servidor.

## Qué incluye hoy

- Listado público y detalle de artículos publicados.
- Panel de acceso y gestión de los artículos propios.
- Categorías de lectura.
- Editor visual, con imágenes incorporadas al contenido.
- API REST de publicaciones en `/api/posts`.
- Migraciones PostgreSQL con RLS en `migrations/`.

Roles avanzados, páginas, etiquetas, biblioteca S3, tipos personalizados, temas y extensiones todavía no están implementados. Consulta [docs/architecture.md](docs/architecture.md) y [docs/development.md](docs/development.md) antes de añadirlos.

## Configuración y despliegue

El adaptador Astro para Amplify Gen 3 se configura en `astro.config.mjs`; el backend, Auth y el comando de compilación viven en `amplify.jsonc`. Para desplegar una vista previa con credenciales AWS configuradas:

```powershell
aws amplifygen3 deploy --logs
```

El CLI imprime la URL de preview en `Visit:`.
