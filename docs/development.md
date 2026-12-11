# Desarrollo

## Instalación y comandos

```powershell
npm ci
aws amplifygen3 local run
```

El backend local necesita Docker Desktop en marcha o Finch. `local run` inicia Astro con sus variables de backend y el origen local confiable. Al terminar el trabajo, para el backend con `aws amplifygen3 local stop`.

Las imágenes se guardan en S3: la integración de Amplify inyecta `BUCKET_NAME` y `BUCKET_REGION`. En la nube el SDK usa el rol de la app; no hay claves en el repositorio.

Para desarrollo local sin AWS puedes usar un S3 compatible (LocalStack) y un `.env` (ignorado por Git). `astro.config.mjs` copia esas variables a `process.env` al arrancar; si el servidor ya estaba en marcha, reinicia `aws amplifygen3 local run` para que las lea.

```powershell
docker run -d --name mi-cms-s3 -p 4566:4566 -e SERVICES=s3 localstack/localstack:3.8
$env:AWS_ACCESS_KEY_ID='test'; $env:AWS_SECRET_ACCESS_KEY='test'
aws --endpoint-url http://localhost:4566 s3 mb s3://amplify-cms-media-local
```

Contenido de `.env`:

```dotenv
BUCKET_NAME=amplify-cms-media-local
BUCKET_REGION=us-east-1
S3_ENDPOINT=http://localhost:4566
S3_FORCE_PATH_STYLE=true
S3_ACCESS_KEY_ID=test
S3_SECRET_ACCESS_KEY=test
```

`S3_ENDPOINT` y las claves `S3_*` solo se usan en local; en Amplify el cliente usa el rol de la app. Si falta `BUCKET_NAME`, la API responde 503 con un mensaje que indica cómo configurarlo (antes devolvía un 500 genérico).

Para trabajar sin backend, inicia Astro en segundo plano:

```powershell
npx astro dev --background
npx astro dev status
npx astro dev logs
npx astro dev stop
```

Compila para SSR con `npm run build`; para inspeccionar la salida usa `npm run preview`. La CLI AWS debe estar autenticada para desplegar:

```powershell
aws amplifygen3 deploy --logs
```

Ejecuta las pruebas unitarias con `npm test` (usa `node --test` y cubre validación, saneamiento HTML, servicio de publicaciones y mapeo de errores). Si añades nuevas pruebas de integración o de extremo a extremo, ubícalas en `tests/` junto a la suite actual.

El workflow de GitHub Actions en `.github/workflows/ci.yml` instala el lockfile, ejecuta `npm test` y compila SSR. La comprobación de codificación también forma parte de la suite.

## Convenciones

- Mantén nombres de rutas Astro que expresen la URL; mueve sus consultas y reglas a `features/`.
- Nombra acciones de servicio con verbos (`listPublished`, `create`, `update`, `delete`).
- Valida en la frontera HTTP y también en el servicio de dominio para que las rutas de navegador y servidor compartan reglas.
- Traduce los errores del proveedor en el adaptador o en `core/errors.ts`; evita respuestas HTTP duplicadas por endpoint.
- No devuelvas mensajes internos del proveedor a usuarios anónimos.
- No uses credenciales IAM de servicio en código cliente. La API actúa con el token del usuario y PostgreSQL/RLS decide el acceso.
- No edites migraciones aplicadas; añade una nueva migración monotónica.
- Conserva el contenido como texto/HTML sanitizado. Trata siempre el HTML persistido como entrada no confiable al renderizarlo.
- Prefiere dependencias pequeñas y justificadas; ejecuta `npm ci` para reproducir el lockfile.

## Conectar otra fuente de datos

Implementa la interfaz del repositorio de la función con el nuevo proveedor. Mantén en el servicio las validaciones y reglas. Añade una nueva función de composición para seleccionar el proveedor y sus credenciales en el runtime correcto. Las páginas no deberían cambiar mientras el contrato del repositorio siga siendo suficiente.

## Ampliar API

Añade una ruta Astro bajo `src/pages/api/` que convierta la solicitud HTTP a una entrada validada, invoque un servicio y convierta el resultado a respuesta. Si una operación requiere autenticación, usa el contexto de identidad de la solicitud y mantén la autorización a nivel de repositorio/RLS. Actualiza la documentación de rutas y el esquema/migración cuando cambie la estructura de datos.
