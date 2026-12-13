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
- Editor visual, con imágenes alojadas en Amazon S3.
- API REST de publicaciones en `/api/posts`.
- Migraciones PostgreSQL con RLS en `migrations/`.

Roles avanzados, páginas, etiquetas, tipos personalizados, temas y extensiones todavía no están implementados. Consulta [docs/architecture.md](docs/architecture.md) y [docs/development.md](docs/development.md) antes de añadirlos.

## Configuración del proyecto

- `astro.config.mjs`: configura Astro en modo `server` (SSR) con el adaptador `@aws-amplifygen3/adapter-astro` para Amplify Gen 3.
- `amplify.jsonc`: define la configuración de despliegue y backend (nombre de app, comandos de instalación/compilación, directorio de salida y Auth email+password).
- `migrations/`: migraciones SQL versionadas (esquema y políticas RLS). No edites migraciones ya aplicadas; añade una nueva.
- `src/services/storage/s3.ts`: cliente S3 y lectura de `BUCKET_NAME`/`BUCKET_REGION` (los inyecta la integración de Amplify Gen 3).

## Almacenamiento de imágenes en S3

Las imágenes del editor viven en un bucket **privado**. La base de datos guarda solo la referencia (`media_assets.s3_key`), y el HTML del artículo usa `/api/media/<uuid>`; al renderizar, el servidor lo sustituye por una URL prefirmada (`GetObjectCommand`, 1 hora).

1. **Crea el bucket** (una vez; nombre sugerido con tu account id):

   ```powershell
   aws s3 mb s3://amplify-cms-media-<account-id> --region us-east-1
   aws s3api put-public-access-block `
     --bucket amplify-cms-media-<account-id> `
     --public-access-block-configuration "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
   ```

2. **Conéctalo a Amplify** (inyecta `BUCKET_NAME` y `BUCKET_REGION` y autoriza al rol de la app):

   ```powershell
   aws amplifygen3 integration connect s3 --name media --id amplify-cms-media-<account-id> --env preview
   aws amplifygen3 integration connect s3 --name media --id amplify-cms-media-<account-id> --env production
   ```

3. **Desarrollo local:** puedes usar AWS (con tus credenciales y `BUCKET_NAME`/`BUCKET_REGION`) o un S3 compatible como LocalStack, sin tocar el código de producción:

   ```powershell
   # Opción AWS: variables del entorno conectado
   aws amplifygen3 var download --env preview

   # Opción local: S3 compatible en Docker
   docker run -d --name mi-cms-s3 -p 4566:4566 -e SERVICES=s3 localstack/localstack:3.8
   $env:AWS_ACCESS_KEY_ID='test'; $env:AWS_SECRET_ACCESS_KEY='test'
   aws --endpoint-url http://localhost:4566 s3 mb s3://amplify-cms-media-local
   ```

   Crea un `.env` (ignorado por Git) con:

   ```dotenv
   BUCKET_NAME=amplify-cms-media-local
   BUCKET_REGION=us-east-1
   S3_ENDPOINT=http://localhost:4566
   S3_FORCE_PATH_STYLE=true
   S3_ACCESS_KEY_ID=test
   S3_SECRET_ACCESS_KEY=test
   ```

   `astro.config.mjs` carga `.env` en `process.env` al arrancar; si el servidor ya estaba en marcha, reinícialo con `aws amplifygen3 local run`. En Amplify, `S3_ENDPOINT` y las claves `S3_*` no se usan: el SDK toma el rol de la app y las variables inyectadas por la integración.

   El SDK usa la cadena de credenciales por defecto de AWS (el rol de la app en Amplify o tus credenciales locales), así que no hay claves en el repositorio.

> **Migración destructiva:** `20261210231016_move_media_storage_to_s3.sql` elimina las filas antiguas de `media_assets` porque su contenido Base64 no se puede mover a S3 desde SQL. Si tienes imágenes antiguas que conservar, expórtalas y vuelve a subirlas después de desplegar.

## Formulario de contacto (SES)

La página pública **`/contacto`** muestra un formulario (nombre, email, asunto y mensaje) que envía un correo con **Amazon SES** a la dirección de destino configurada en el endpoint (`CONTACT_RECIPIENT` en `src/pages/api/contact.ts`). **No se guarda nada en base de datos**: la única salida del mensaje es el email, con `Reply-To` apuntando al correo del visitante para poder responderle desde el buzón. El endpoint es público (`POST /api/contact`), valida los campos (nombre ≤120, email con formato válido, asunto ≤160, mensaje de 10 a 3000 caracteres) e incluye un honeypot anti-spam (campo oculto `website`).

### Configuración en AWS (una sola vez)

1. **Verifica una identidad en SES** (en `us-east-1`): un dominio o una dirección de correo. Esta dirección será el remitente (`CONTACT_FROM_EMAIL`). Mientras la cuenta esté en el *sandbox* de SES, solo se puede enviar a destinatarios verificados (verifica también la dirección de destino, o solicita el paso a producción desde la consola de SES para poder enviar a cualquier destinatario).
2. **Da permiso de envío al rol de ejecución de la app** (Amplify → rol de servicio del compute), por ejemplo con una política inline:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": "ses:SendEmail",
         "Resource": "*"
       }
     ]
   }
   ```

   No hacen falta `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` en las variables: el SDK (`@aws-sdk/client-ses`) usa la cadena de credenciales por defecto del runtime. La clave de API publishable del backend no sirve para SES.
3. **Variables de entorno** (Amplify Gen 3 → `amplify-cms` → Variables de entorno, o por CLI):

   ```powershell
   aws amplifygen3 var set CONTACT_FROM_EMAIL noreply@tudominio.com --app amplify-cms --env production --region us-east-1
   aws amplifygen3 var set AWS_SES_REGION us-east-1 --app amplify-cms --env production --region us-east-1
   ```

   | Variable | Obligatoria | Efecto |
   |---|---|---|
   | `CONTACT_FROM_EMAIL` | Sí | Remitente verificado en SES. Sin ella, el endpoint responde `503 MAIL_NOT_CONFIGURED`. |
   | `AWS_SES_REGION` | No (defecto `us-east-1`) | Región del cliente SES. |

4. **Enlace en el menú del sitio** (opcional): en el panel, Apariencia → Menús → Enlaces personalizados con URL `/contacto` y texto `Contacto`, manteniendo marcada la ubicación «Menú del Header» y guardando. El menú público antepone siempre «Lecturas» y solo muestra «Escritorio» con sesión iniciada.

### Desarrollo local

- Añade a tu `.env` (ignorado por Git) `CONTACT_FROM_EMAIL=tu-direccion-verificada@ejemplo.com` y credenciales AWS con permiso `ses:SendEmail` (o asume el rol adecuado), y reinicia el servidor de desarrollo: `astro.config.mjs` carga `.env` en `process.env`.
- Sin `CONTACT_FROM_EMAIL`, `POST /api/contact` devuelve `503` con código `MAIL_NOT_CONFIGURED` (comportamiento esperado); el resto de validaciones y el honeypot funcionan igual.
- Si el envío falla en SES (identidad no verificada, sandbox, permisos), el endpoint responde error y el detalle queda en los logs del servidor (`astro dev logs` en local; Runtime Logs de Amplify en producción).

### Nota: piezas heredadas sin uso

La tabla `public.contact_messages`, la bandeja `/admin/messages` y el `PATCH /api/contact/[id]` se crearon cuando los mensajes se guardaban en BD; desde que el formulario solo envía email, ya no se escriben filas nuevas. Se conservan en el repo por si se quiere recuperar el archivo en BD; para eliminarlos habría que borrar la página admin, el endpoint PATCH, el enlace del sidebar y crear una migración `DROP TABLE` (y retirar el segmento «Mensajes» del menú de administración).

## Rendimiento y SEO

- `astro.config.mjs` activa `prefetch` para los enlaces.
- El índice y los artículos públicos envían `Cache-Control` con `s-maxage` para aprovechar la caché del CDN.
- `src/layouts/Layout.astro` genera canonical, Open Graph (con `og:image` cuando hay portada) y Twitter Card.
- Astro 7 ya no admite `output: 'hybrid'` (se eliminó en Astro 5). El proyecto sigue en `output: 'server'` y usa caché HTTP para las páginas públicas; no hay ISR en el adaptador.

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

3. **Conecta el bucket S3** (ver sección anterior) y **despliega la vista previa** desde la raíz del proyecto:

   ```powershell
   aws amplifygen3 deploy --env preview --logs
   ```

   El CLI mostrará la URL de la vista previa en una línea con `Visit:`. El despliegue aplica las migraciones pendientes del backend.

4. **Verifica migraciones y funcionamiento:**

   ```powershell
   aws amplifygen3 migration list --env preview
   ```

   Comprueba en la app que la subida de imágenes devuelve una URL, que los artículos públicos cargan sin error 500 y que las imágenes se ven (URL prefirmada de S3).

5. **Para actualizar**, vuelve a ejecutar el mismo comando después de hacer cambios y subirlos.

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
- **Variables de entorno**: en local, `aws amplifygen3 local run` inyecta `AMPLIFY_BACKEND_URL` y `AMPLIFY_BACKEND_PUBLISHABLE_KEY` (ver `astro.config.mjs`). La integración S3 añade `BUCKET_NAME` y `BUCKET_REGION`. No incluyas secretos en el repositorio; `.env*` y `.secrets/` están ignorados por Git.
- **Migraciones**: las migraciones SQL están en `migrations/`. `aws amplifygen3 deploy` aplica las pendientes; también puedes consultarlas con `aws amplifygen3 migration list --env preview`. La primera migración de S3 elimina las imágenes Base64 antiguas (ver aviso arriba).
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
