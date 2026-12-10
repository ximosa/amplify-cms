# Arquitectura

## Principios

- `src/pages` conecta rutas Astro con casos de uso; no contiene consultas SQL/Data API.
- Las reglas y validación de publicaciones pertenecen a `features/content/posts`.
- Las interfaces de repositorio describen qué datos necesita la función editorial. Los adaptadores de Amplify contienen la consulta concreta.
- Los servicios de navegador y servidor se componen por separado para no incluir código de servidor en los bundles del navegador.
- Los componentes compartidos viven en `src/components/ui`; los componentes propios de una función permanecen dentro de su módulo.
- Los módulos futuros se crean cuando se implementa una función real. No se agregan carpetas vacías, plugins ni abstracciones especulativas.

## Estructura

```text
src/
  components/ui/                 Componentes visuales compartidos
  config/site.ts                  Nombre, descripción, idioma y navegación
  core/                           Errores de aplicación y formato compartido
  features/
    auth/                         Casos de uso de sesión y credenciales
    admin/styles/                 Estilos de las vistas administrativas actuales
    content/
      categories/                 Categorías y su fuente de datos
      editor/                     Editor visual, barra de formato y saneamiento HTML
      posts/                      Tipos, validación, casos de uso y repositorio
  layouts/                        Estructura visual compartida de Astro
  pages/                          Rutas públicas, administración y API
  services/backend/               Conexión Amplify, separada para cliente y servidor
  styles/                         Tokens, estilos globales y estilos compartidos
migrations/                       Esquema PostgreSQL y políticas RLS
docs/                             Arquitectura y guía de desarrollo
```

## Responsabilidades y flujo de datos

Una página o endpoint valida la entrada y llama al servicio de la función. El servicio aplica reglas y validaciones, y opera mediante un repositorio. El repositorio de Amplify traduce esa interfaz a llamadas de Data API. La autorización efectiva sigue en PostgreSQL mediante RLS; las comprobaciones de interfaz son solo experiencia de usuario.

```text
Ruta Astro → servicio de función → interfaz de repositorio → adaptador Amplify → PostgreSQL/RLS
Componente Astro → servicio de función del navegador → adaptador Amplify de navegador
```

`src/services/backend/browser.ts` es el único punto que crea el cliente de navegador. `server.ts` crea clientes SSR y clientes que propagan el token de una solicitud autenticada. `auth.service.ts` evita que los componentes dependan de los métodos concretos del SDK.

Las tablas y la seguridad permanecen como migraciones SQL versionadas. Al cambiar una tabla, añade una migración nueva; no edites una migración que ya se aplicó.

## Añadir un módulo

1. Crea `src/features/<nombre>/` solo cuando exista una función concreta.
2. Define tipos del dominio y validación de entradas en el módulo.
3. Si la función necesita persistencia, define la interfaz de repositorio y un adaptador en un archivo nombrado por proveedor, por ejemplo `amplify-*.repository.ts`.
4. Implementa el servicio/caso de uso sobre la interfaz, sin importar Astro ni el SDK de almacenamiento.
5. Añade un punto de composición de servidor o navegador cuando la función necesite una implementación concreta.
6. Conecta una página o endpoint delgado al servicio y añade estilos propios al módulo. Reutiliza `components/ui` solo para patrones visuales compartidos.
7. Añade la migración correspondiente y documenta cualquier permiso/RLS requerido.

No crees de antemano módulos de roles, biblioteca multimedia, temas o extensiones. Cuando se soliciten, seguirán el mismo patrón y podrán depender de contratos nuevos explícitos.

## Componentes y estilos

- Usa componentes Astro en `components/ui` para estados vacíos, avisos y controles usados en más de una función.
- Los componentes de una sola función permanecen junto a esa función.
- Los valores visuales compartidos se definen en `styles/tokens.css`; el reset, navegación y pie de página están en `styles/global.css`.
- Los estilos de editor reutilizables están en `styles/editor.css`; los estilos de una pantalla se mantienen junto a la función que los usa.
- Conserva semántica HTML, etiquetas asociadas a controles, estados accesibles y `:focus-visible`.

Las imágenes se guardan en Amazon S3 (bucket privado) y la tabla `media_assets` conserva la referencia `s3_key`, el tipo y el tamaño, separada de `posts.content`. El contenido HTML referencia cada imagen como `/api/media/<uuid>`; las páginas públicas sustituyen esa referencia por URLs prefirmadas de corta duración (`GetObjectCommand`, 1 hora) al renderizar en servidor. El endpoint `GET /api/media/<uuid>` devuelve una URL prefirmada solo al dueño del archivo (RLS sobre `media_assets`). La subida exige autenticación, valida firma real del archivo y limita el tamaño a 5 MB.

## API y errores

`src/pages/api/posts.ts` es el adaptador HTTP para la función de publicaciones. Los métodos delegan en servicios, validan datos y normalizan los errores con `core/api-response.ts`. Al añadir un endpoint, conserva la autorización del servicio/RLS, valida la entrada antes de persistirla y usa respuestas con códigos HTTP y errores consistentes.

El listado `GET /api/posts?page=1&limit=20` devuelve metadatos de publicaciones, paginación (`page`, `pageSize`, `hasMore`) y nunca incluye el campo `content`. Los detalles se consultan con `GET /api/posts?id=<id>` o `GET /api/posts?slug=<slug>` y responden `{ post }`; si no existe o no es visible, responden 404. Las peticiones anónimas consultan publicaciones publicadas; las autenticadas quedan limitadas por RLS.

Actualmente la API REST es la interfaz implementada. GraphQL no está configurado; si se necesita en el futuro, puede añadirse como otro adaptador sobre los mismos servicios, sin mover reglas de negocio a los resolvers.
