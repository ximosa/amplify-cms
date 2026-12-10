# Cuaderno — base para un CMS modular

Proyecto Astro SSR con identidad visual editorial y una primera función de contenido: publicaciones, categorías, autenticación, editor enriquecido y API REST. Esta base conserva esas piezas existentes y separa sus responsabilidades para que el CMS pueda crecer por módulos.

## Requisitos

- Node.js 22.23.4 o posterior
- AWS CLI v2 con soporte para `amplifygen3`
- Docker Desktop o Finch (solo para ejecutar el backend local)
- Una cuenta de AWS con permisos para desplegar Amplify Gen 3
- Git y acceso al repositorio: `https://github.com/ximosa/amplify-cms`

## Empezar en local

```powershell
npm ci
aws amplifygen3 local run
```

Abre la dirección que muestra el CLI. El panel actual está en `/admin`.

`local run` inicia el backend local (PostgreSQL/Auth/Data API) y Astro con las variables de entorno necesarias. Para detener el backend local:

```powershell
aws amplifygen3 local stop
```

Para desarrollo solo de interfaz (sin backend local):

```powershell
npx astro dev --background
npx astro dev status
npx astro dev logs
npx astro dev stop
```

## Qué incluye hoy

- Listado público y detalle de artículos publicados.
- Panel de acceso y gestión de los artículos propios.
- Categorías de lectura.
- Editor visual, con imágenes incorporadas al contenido.
- API REST de publicaciones en `/api/posts`.
- Migraciones PostgreSQL con RLS en `migrations/`.

Roles avanzados, páginas, etiquetas, biblioteca S3, tipos personalizados, temas y extensiones todavía no están implementados. Consulta [docs/architecture.md](docs/architecture.md) y [docs/development.md](docs/development.md) antes de añadirlos.

## Configuración del proyecto

- `astro.config.mjs`: configura Astro en modo `server` (SSR) con el adaptador `@aws-amplifygen3/adapter-astro` para Amplify Gen 3.
- `amplify.jsonc`: define la configuración de despliegue y backend (nombre de app, comandos de instalación/compilación, directorio de salida y Auth email+password).
- `migrations/`: migraciones SQL versionadas (esquema y políticas RLS). No edites migraciones ya aplicadas; añade una nueva.

## Alojar en AWS Amplify (Gen 3)

Este proyecto ya está preparado para Amplify Gen 3:

- Adaptador SSR: `@aws-amplifygen3/adapter-astro` en `astro.config.mjs`.
- Configuración de deploy/backend: `amplify.jsonc`.
- Salida de build: `.amplify` (definida en `amplify.jsonc`).

### Opción A: Desplegar una vista previa desde la CLI

1. **Inicia sesión en AWS** y verifica tu identidad:

   ```powershell
   aws configure
   aws sts get-caller-identity
   ```

2. **Instala dependencias y compila (opcional, para validar localmente):**

   ```powershell
   npm ci
   npm run build
   ```

3. **Despliega la vista previa** desde la raíz del proyecto:

   ```powershell
   aws amplifygen3 deploy --logs
   ```

   El CLI mostrará la URL de la vista previa en una línea con `Visit:`.

4. **Para actualizar**, vuelve a ejecutar el mismo comando después de hacer cambios y subirlos.

### Opción B: Conectar el repositorio de GitHub a AWS Amplify Hosting

1. **Sube el código a GitHub** (este repositorio):

   ```powershell
   git push origin master
   ```

2. **En la consola de AWS Amplify** (https://console.aws.amazon.com/amplify/):
   - Crea una nueva app / elige "Host web app".
   - Conecta el proveedor **GitHub** y autoriza a AWS Amplify.
   - Selecciona el repositorio `ximosa/amplify-cms` y la rama `master`.

3. **Configura la compilación**. Amplify puede detectar el proyecto; asegúrate de que coincida con `amplify.jsonc`:
   - Comando de instalación: `npm ci`
   - Comando de compilación: `npm run build`
   - Directorio de salida: `.amplify`

   (Estos valores ya están definidos en `amplify.jsonc` del proyecto.)

4. **Revisa permisos/rol de servicio**. La app necesita un rol con permisos para crear/actualizar los recursos de Amplify Gen 3 (backend, Auth, Data/API, hosting) en tu cuenta.

5. **Guarda y despliega**. Amplify ejecutará la build y publicará la URL de la app. Los siguientes `git push` a la rama conectada dispararán nuevos despliegues (según la configuración de la app).

### Notas importantes

- **Backend/Auth/Data**: la configuración de Auth está en `amplify.jsonc` (`emailAndPassword` habilitado). El backend local y el despliegue usan la CLI `amplifygen3`.
- **Variables de entorno**: en local, `aws amplifygen3 local run` inyecta `AMPLIFY_BACKEND_URL` y `AMPLIFY_BACKEND_PUBLISHABLE_KEY` (ver `astro.config.mjs`). No incluyas secretos en el repositorio; `.env*` y `.secrets/` están ignorados por Git.
- **Migraciones**: las migraciones SQL están en `migrations/`. Aplícalas/gestiónalas según el flujo de tu entorno Amplify Gen 3 antes de usar el panel en un entorno nuevo.
- **SSR**: el proyecto usa salida `server`; requiere el adaptador de Amplify configurado (ya incluido).

## Comandos útiles

```powershell
npm ci                         # Instalar dependencias
aws amplifygen3 local run      # Backend local + Astro
aws amplifygen3 local stop     # Detener backend local
npm run build                  # Compilar SSR
npm run preview                # Previsualizar build
aws amplifygen3 deploy --logs  # Desplegar vista previa en AWS
```

## Documentación

- [Arquitectura](docs/architecture.md)
- [Guía de desarrollo](docs/development.md)
- [Documentación de Astro](https://docs.astro.build)
