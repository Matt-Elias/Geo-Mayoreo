# Estado del proyecto — punto de reanudación

Última actualización: 22 de diciembre de 2026. **Proyecto en pausa voluntaria aquí**; se retoma con la **Fase 4**.

Este documento resume dónde nos quedamos para retomar sin perder contexto. No contiene llaves ni contraseñas: esas viven en `.env.local` (ignorado por Git) y en Supabase.

## Estado actual (resumen rápido)

- **Repo:** `https://github.com/Matt-Elias/Geo-Mayoreo` (cuenta GitHub `Matt-Elias`).
- **Fase actual:** Fases 0, 1, 2, 3 y rediseño visual del mapa **Nivel A** completados, probados por el usuario y mergeados en `develop`. **No hay trabajo en curso ni ramas `feature/*` abiertas.**
- **Rama local:** `develop`, limpia y sincronizada con `origin/develop`.
- **Integraciones en `develop`:**
  - PR #1 — Fase 1 (mapa MapLibre con pines): merge commit `9d2d553`.
  - PR #2 — Fase 2 (CRUD, fotos privadas, filtros, clustering): merge commit `113d3e0`.
  - PR #3 — Fase 3 (Guardar aquí, llenar ahora/después, pendientes): merge commit `6713dd9`.
  - PR #4 — Rediseño visual del mapa Nivel A (OpenFreeMap, pines con iconos, controles/chips/popups): merge commit `e8fd97e`.
- **Otras ramas:** `test`, `prod` y `main` siguen en el commit inicial `352d537` (Fase 0); **pendiente promoverlas** cuando se quiera QA/producción.
- **Siguiente fase al retomar:** **Fase 4 — PWA offline** (Serwist, manifest/iconos, IndexedDB con `idb`, Background Sync, fallback `navigator.onLine`, cache de tiles visitados).
- **Ramas feature:** se crean desde `develop` (`feature/fase-4-...`), se integran con PR a `develop` y GitHub borra la rama automáticamente al mergear (**Delete head branch on merge** activado).

## Qué se completó y probó (no repetir)

### Fase 0 — Base
- Next.js 16 (App Router, TypeScript, Tailwind v4, Turbopack) con `cacheComponents: true`.
- Auth email/password con Supabase SSR y recuperación de contraseña (`/forgot-password` → `/auth/confirm` → `/reset-password`).
- Esquema Postgres + PostGIS en `supabase/migrations/0001_init.sql`: `categories` (8 por defecto) y `places` (RLS por `user_id`, triggers `geom`/`updated_at`, `status` `'completo' | 'pendiente'`).

### Fase 1 — Mapa y pines
- Mapa MapLibre v6 centrado en CDMX, pines desde `places`, popup con datos y enlace a Google Maps, geolocalización/zoom.
- Worker de MapLibre v6 servido desde `public/vendor/maplibre-gl/` con `setWorkerUrl()` por el bug con Next 16 Turbopack.

### Fase 2 — CRUD, fotos y filtros
- Crear/editar/eliminar lugares desde modal adaptable a móvil (nombre, categoría, tipo, mercado, notas, URL Google Maps, coordenadas, foto).
- Selección de ubicación con clic en el mapa o GPS; marcador de borrador.
- Fotos en bucket **privado** `place-photos` con RLS por carpeta `<user_id>/` y URLs firmadas (`createSignedUrls`, 24 h); `places.photo_url` guarda la ruta del objeto. Subir, cambiar y quitar foto desde el modal y directo desde el popup del pin; la foto anterior se elimina de Storage.
- Filtros por categoría con checkboxes tipo chips.
- Pines con área táctil de 44 px y agrupación por cercanía en pantalla (≤ 56 px): clúster con contador que hace zoom al tocarlo.
- Detalle de errores de subida de fotos en el modal (bucket faltante, RLS, tamaño, formato).
- **Pendiente de Fase 2:** CRUD de categorías (queda como opcional para después).

### Fase 3 — Geolocalización y pendientes
- Botón flotante **Guardar aquí** con `navigator.geolocation.getCurrentPosition`; estados de carga y errores claros (permiso denegado, GPS no disponible, timeout).
- Mini modal/bottom sheet **Ubicación capturada** con **Llenar ahora** (abre el modal con lat/long prellenadas) y **Llenar después** (inserta en Supabase con solo coordenadas y `status: 'pendiente'`).
- Pines pendientes en ámbar con borde punteado e icono de reloj; popup con etiqueta “Pendiente de completar” y botón **Completar**; clústeres con borde ámbar si incluyen pendientes.
- Contador de pendientes en el header (“N pendientes por completar” / “N pend.” en móvil).
- Edición de pendientes: guardar sin nombre lo mantiene `pendiente`; al agregar nombre y guardar pasa a `completo` (botones “Guardar y completar” / “Guardar pendiente”).
- Sin migración SQL nueva: `status`, `name` y `category_id` ya se soportaban desde `0001_init.sql`.

### Rediseño visual del mapa — Nivel A
- Basemap vectorial **OpenFreeMap** (estilo Positron) sin API key, recoloreado en `src/lib/map-style.ts`: fondo crema, calles blancas, autopistas arena, parques/agua pastel, etiquetas suaves y sin POIs. Si falla la carga del estilo, usa el estilo base.
- Pines circulares con icono por categoría (`src/lib/category-icons.tsx`, SVG estáticos tipo Lucide) sobre el color de la categoría; borrador en zinc; clústeres blancos con borde de color.
- Controles circulares flotantes de zoom/ubicación, chips de categoría con iconos y estado activo neutro oscuro, popup tipo tarjeta redondeada con botones píldora y atribución compacta abajo a la izquierda.
- Acento neutro (zinc/negro) elegido por el usuario; sin dependencias nuevas.

## Lo que falta (pendiente por hacer)

### Fase 4 (siguiente al retomar) — PWA offline
- PWA con **Serwist** (`@serwist/next` o `@serwist/turbopack`; **no** `next-pwa`), manifest e iconos.
- IndexedDB con `idb` para cola local de pendientes cuando no hay red; estado local `status: 'pendiente'`, sincronización al volver online, purga del registro local tras sincronizar.
- **Background Sync** para Android Chrome y fallback manual con `navigator.onLine` al abrir la app (iOS/Safari).
- Cache de tiles/estilo visitados del mapa (OpenFreeMap vectorial y/o recursos del mapa) con moderación; revisar políticas de uso de OpenFreeMap/OSM.
- Integrar la cola offline con el flujo actual de **Guardar aquí → Llenar después** (hoy escribe directo en Supabase y requiere conexión; F4 debe permitir guardar pendiente sin red y subir después).
- Si se guardan fotos offline, contemplar blobs en IndexedDB hasta subirlas.

### Fase 5 — Búsqueda y respaldo
- Búsqueda de direcciones con **Nominatim** (máx. ~1 req/s, buscar al enviar, cachear resultados, User-Agent identificable).
- Exportar/importar respaldo JSON de lugares (y fotos si aplica).
- Ajustes finos de UI; opcional **Nivel B** visual (bottom sheet del lugar, animaciones) si el usuario lo pide.

### Opcionales / mejoras pendientes
- **CRUD de categorías** (quedó pendiente desde Fase 2): crear/editar/eliminar categorías y su icono/color.
- **Nivel B visual** (opcional): tarjeta inferior tipo bottom sheet al tocar un pin, animaciones y más pulido inspirado en apps de delivery.
- Limpiar los 3 lugares de prueba del seed (`supabase/seed/phase1_test_places.sql`) si ya no se quieren en la base.
- Plantilla **Reset Password** con `{{ .TokenHash }}` en Supabase para recuperación desde otro dispositivo (ver README).
- SMTP propio (Resend/Brevo) para correos de recuperación fiables; el SMTP integrado de Supabase tiene límites de prueba.

### DevOps pendiente
- Configurar **GitHub Actions** (CI: `npm run lint`, `npm run typecheck`, `npm run build` en PRs).
- Protecciones de ramas / revisión de PRs.
- Desplegar en **Vercel** con `prod` como Production Branch y `test` para previews; configurar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en Vercel.
- Actualizar en Supabase **URL Configuration** con el dominio de Vercel (`Site URL` y `Redirect URL .../auth/confirm`).
- Promover `develop` → `test` cuando se quiera probar en el celular con HTTPS (geolocalización real) y luego `test` → `prod`; sincronizar `main` con `prod`.

## Configuración ya hecha (no repetir)

### Supabase
- Proyecto con PostGIS; migraciones `0001_init.sql` y `0002_storage.sql` ejecutadas; seed de 3 lugares de prueba ejecutado con **Run without RLS**.
- Usuario admin creado en **Authentication → Users**; **Allow new users to sign up** desactivado; URL Configuration local `http://localhost:3000` y redirect `http://localhost:3000/auth/confirm`.
- Bucket privado `place-photos` (límite 10 MB, JPG/PNG/WebP/GIF) con políticas RLS en `storage.objects` por carpeta `<user_id>/`; fotos probadas en la app.
- Llaves usadas: `Project URL` (sin `/rest/v1/`) y `Publishable key` en `.env.local`.

### Local
- `.env.local` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Autor Git local: `Matt-Elias <170282243+Matt-Elias@users.noreply.github.com>` (config local, no global).
- `gh` CLI autenticado como `Matt-Elias`.

## Cómo correr el proyecto al retomar

```powershell
git checkout develop
git pull
npm install        # postinstall copia el worker de MapLibre a public/vendor/
npm run dev        # http://localhost:3000
```

Verificación antes de commitear:

```powershell
npm run lint
npm run typecheck
npm run build
```

Para retomar Fase 4: crear `feature/fase-4-pwa` (o similar) desde `develop` actualizado, implementar, verificar y abrir PR a `develop`.

## Flujo Git / DevOps acordado

- Ramas permanentes: `main` (por defecto/estable), `develop` (integración), `test` (QA/staging), `prod` (producción).
- Desarrollo en `feature/...` desde `develop` → PR a `develop`; al mergear, borrar rama (automático en remoto con **Delete head branch on merge**).
- Promoción: PR `develop` → `test` (pruebas), luego PR `test` → `prod`; sincronizar `main` con `prod`.
- Commits con Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `docs: ...`, `chore: ...`), imperativo y un cambio lógico por commit.
- Nunca commitear `.env.local` ni llaves `secret`/`service_role`.
- Log de merges: PR #1 `9d2d553` (F1), PR #2 `113d3e0` (F2), PR #3 `6713dd9` (F3), PR #4 `e8fd97e` (visual Nivel A).

## Arquitectura y archivos clave

- `src/app/login`, `forgot-password`, `reset-password`, `auth/confirm`: flujo de auth con Supabase SSR.
- `src/lib/supabase/`: clientes browser/server y refresco de sesión; `src/proxy.ts`: protección de rutas (Next 16 usa `proxy.ts`, no `middleware.ts`).
- `src/components/places-map.tsx`: mapa MapLibre v6 con basemap OpenFreeMap, pines circulares con icono/color de categoría (área táctil 44 px), pendientes ámbar punteados, agrupación por cercanía con zoom, popups en tarjeta redondeada con foto firmada y acciones (Editar/Completar, foto, Quitar foto, Eliminar), geolocalización, selección de ubicación y marcador de borrador.
- `src/lib/map-style.ts`: descarga y recolorea el estilo Positron de OpenFreeMap (`https://tiles.openfreemap.org/styles/positron`); fallback al estilo base. Sin API key.
- `src/lib/category-icons.tsx`: SVG estáticos (Lucide ISC) para iconos de categoría y `CategoryIcon` para React.
- `src/components/place-form-modal.tsx`: modal Tailwind adaptable a móvil para crear/editar/completar lugares.
- `src/components/location-choice-modal.tsx`: mini modal tras “Guardar aquí” con “Llenar ahora” / “Llenar después”.
- `src/app/page.tsx`: carga de lugares/categorías, URLs firmadas de fotos, filtros, CRUD, manejo de fotos (modal + directo desde popup), geolocalización “Guardar aquí”, pendientes y contador.
- `src/lib/storage.ts`: constantes del bucket privado `place-photos` (10 MB, tipos, vigencia URL firmada 24 h).
- `supabase/migrations/0001_init.sql`, `supabase/migrations/0002_storage.sql`: esquema inicial y bucket/políticas de fotos.
- `scripts/copy-maplibre-worker.mjs`: copia el worker de MapLibre a `public/vendor/maplibre-gl/` (ignorado por Git).
- `src/proxy.ts` excluye `vendor/` del auth para servir el worker.
- `src/app/globals.css`: overrides de MapLibre (controles circulares, popup tarjeta, atribución compacta) y `.no-scrollbar`.
- `AGENTS.md`, `README.md`, `PROYECTO_MAYOREO_CDMX.md`: convenciones, operación y spec de producto.

## Cosas aprendidas / trampas a recordar

- `NEXT_PUBLIC_SUPABASE_URL` debe ser solo `https://<proyecto>.supabase.co`, **sin** `/rest/v1/`.
- SQL Editor: para seeds usar **Run without RLS** (no desactiva RLS; ejecuta como `postgres`).
- MapLibre v6 con Next 16 Turbopack falla con `Worker failed to load` si se quita la copia del worker o `setWorkerUrl()`.
- `next.config.ts` usa `cacheComponents: true`; evitar leer cookies en Server Components de página sin Suspense/`connection()` (el home carga datos en cliente).
- Fotos: bucket **privado** `place-photos`; `photo_url` guarda `<user_id>/<uuid>.<ext>`; las URLs firmadas se generan con `createSignedUrls`; las rutas deben empezar con `user_id` por las políticas RLS `(storage.foldername(name))[1] = auth.uid()::text`.
- Consultar `GET /storage/v1/bucket/place-photos` con llave `anon` devuelve `404 NoSuchBucket` aunque el bucket privado exista; verificar en **Storage → Buckets** o en la app con sesión.
- Si falla una subida de foto, la app no guarda el lugar/cambios de esa operación (la subida va antes del insert/update).
- El mapa usa OpenFreeMap sin llave: el estilo se descarga en el cliente, se le sobreescriben colores de capas existentes (sin POIs) y se crea el mapa de forma asíncrona; `mapGeneration` vuelve a ejecutar los efectos de marcadores/controles al estar lista la instancia. El select de `places` debe incluir `categories(id, name, color, icon)` para los iconos de pin.
- Los pines del mapa salen solo de la tabla `places`; no hay pines automáticos de monumentos.
- La geolocalización (`navigator.geolocation`) requiere `localhost` o HTTPS (en el celular funcionará con el deploy en Vercel/preview).

## Notas de diseño confirmadas

- `google_maps_url` se guarda y abre tal cual; no se scrapea ni se usa Google Places API en v1.
- App de un solo usuario: categorías globales; sin registro público.
- Dispositivo principal Android Chrome; fallback manual de sync para iOS.
- Acento visual neutro (zinc/negro); el mapa puede tener paleta cálida/crema. Rediseño Nivel A aprobado; Nivel B solo si se pide después.
