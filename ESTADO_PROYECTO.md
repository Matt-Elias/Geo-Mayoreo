# Estado del proyecto — punto de reanudación

Última actualización: 22 de diciembre de 2026.

Este documento resume dónde nos quedamos para retomar sin perder contexto. No contiene llaves ni contraseñas: esas viven en `.env.local` (ignorado por Git) y en Supabase.

## Resumen rápido

- **Repo:** `https://github.com/Matt-Elias/Geo-Mayoreo` (cuenta GitHub `Matt-Elias`).
- **Fases completadas:** Fase 0 (auth + Supabase + esquema), Fase 1 (mapa MapLibre con pines), Fase 2 (CRUD de lugares, fotos privadas en Storage y filtros por categoría), Fase 3 (Guardar aquí, llenar ahora/después y pendientes) y rediseño visual del mapa Nivel A (OpenFreeMap personalizado, pines con iconos, controles/chips/popups).
- **Integración:** Fase 1 mergeada en `develop` mediante PR #1 (merge commit `9d2d553`). Fase 2 mergeada en `develop` mediante PR #2 (merge commit `113d3e0`). Fase 3 mergeada en `develop` mediante PR #3 (merge commit `6713dd9`). Rediseño visual Nivel A mergeado en `develop` mediante PR #4 (merge commit `e8fd97e`). `test`, `prod` y `main` siguen en el commit inicial `352d537` hasta que promovamos.
- **Estado local:** rama `develop`, limpia y sincronizada con `origin/develop`; `.env.local` configurado; Fases 2 y 3 y rediseño visual Nivel A probados por el usuario en local.
- **Siguiente fase:** Fase 4 — PWA offline con Serwist, IndexedDB (`idb`), Background Sync y cache de tiles.

## Configuración ya hecha (no repetir)

### Supabase

- Proyecto creado (organización personal, región Americas), base de datos con extensión PostGIS.
- Migración `supabase/migrations/0001_init.sql` ejecutada: tablas `categories` (8 categorías por defecto) y `places`, triggers de `geom`/`updated_at`, RLS activado y políticas por `user_id`.
- Usuario admin creado en **Authentication → Users** (con correo confirmado).
- **Allow new users to sign up** desactivado en **Authentication → Sign In / Providers**.
- **URL Configuration**: Site URL `http://localhost:3000`; Redirect URL `http://localhost:3000/auth/confirm`.
- Seed `supabase/seed/phase1_test_places.sql` ejecutado con **Run without RLS**: 3 lugares de prueba insertados.
- Llaves usadas: `Project URL` (sin `/rest/v1/`) y `Publishable key` en `.env.local`.
- Migración `supabase/migrations/0002_storage.sql` ejecutada: bucket privado `place-photos` (límite 10 MB, JPG/PNG/WebP/GIF) y políticas RLS en `storage.objects` por carpeta `<user_id>/`. Subida, cambio y borrado de fotos probados en la app.

### Pendiente opcional de Supabase

- Plantilla **Reset Password** con `{{ .TokenHash }}` para que la recuperación funcione abriendo el correo en otro dispositivo (ver README).
- SMTP propio (Resend/Brevo) para correos de recuperación fiables; el SMTP integrado de Supabase tiene límites de prueba.

### Local

- `.env.local` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Autor Git local del repo configurado como `Matt-Elias <170282243+Matt-Elias@users.noreply.github.com>` (config local, no global).
- `gh` CLI con cuenta activa `Matt-Elias`.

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

## Flujo Git / DevOps acordado

- Ramas: `main` (por defecto/estable), `develop` (integración), `test` (QA/staging), `prod` (producción).
- Desarrollo en `feature/...` desde `develop` → PR a `develop`.
- Promoción: PR `develop` → `test` (pruebas), luego PR `test` → `prod`; sincronizar `main` con `prod`.
- Commits con Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `docs: ...`, `chore: ...`), imperativo y un cambio lógico por commit.
- Nunca commitear `.env.local` ni llaves `secret`/`service_role`.

- `feature/fase-1-mapa` y `feature/fase-2-crud` se limpian al mergear su PR. La limpieza de ramas `feature/*` se hace al mergear cada PR; el repo tiene activado **Delete head branch on merge** en GitHub.

## Arquitectura y archivos clave

- `src/app/login`, `forgot-password`, `reset-password`, `auth/confirm`: flujo de auth con Supabase SSR.
- `src/lib/supabase/`: clientes browser/server y refresco de sesión; `src/proxy.ts`: protección de rutas (Next 16 usa `proxy.ts`, no `middleware.ts`).
- `src/components/places-map.tsx`: mapa MapLibre v6 con basemap vectorial de **OpenFreeMap** (estilo Positron personalizado), pines circulares con icono y color de categoría (área táctil de 44 px; pendientes en ámbar punteado con reloj; agrupación con contador y borde de color cuando los pines quedan a ≤ 56 px en pantalla; al tocar un grupo hace zoom), popups seguros (`textContent`) en tarjeta redondeada con foto firmada y botones Editar / Agregar o Cambiar foto / Quitar foto / Eliminar, geolocalización, modo de selección de ubicación y marcador de borrador.
- `src/lib/map-style.ts`: descarga el estilo Positron de OpenFreeMap (`https://tiles.openfreemap.org/styles/positron`) y aplica overrides de color (fondo crema, calles blancas, autopistas arena, agua/parques pastel, etiquetas suaves); si falla la descarga usa el estilo base. Sin API key.
- `src/lib/category-icons.tsx`: paths SVG estáticos tipo Lucide para los iconos de categoría (`shirt`, `shoe`→footprints, `backpack`, `pencil`, `wrench`, `cpu`, `scissors`, `store`, `clock`) y componente `CategoryIcon` para React; se usan también en los marcadores DOM del mapa.
- `src/components/place-form-modal.tsx`: modal Tailwind adaptable a móvil para crear/editar/completar lugares (nombre, categoría, tipo, mercado, URL de Google Maps, notas, coordenadas, GPS y foto).
- `src/components/location-choice-modal.tsx`: mini modal tras "Guardar aquí" con coordenadas capturadas y opciones "Llenar ahora" / "Llenar después".
- `src/app/page.tsx`: carga de lugares/categorías, URLs firmadas de fotos, filtros por categoría, CRUD contra Supabase, manejo de fotos (subir/reemplazar/quitar tanto desde el modal como directo desde el popup del pin con un `<input type="file">` oculto), geolocalización "Guardar aquí", lugares pendientes y contador de pendientes.
- `src/lib/storage.ts`: constantes del bucket privado `place-photos` (límite 10 MB, tipos permitidos, vigencia de URL firmada 24 h).
- `supabase/migrations/0002_storage.sql`: bucket privado `place-photos` y políticas RLS en `storage.objects` por carpeta de usuario. `places.photo_url` guarda la **ruta** del objeto (no una URL pública).
- `scripts/copy-maplibre-worker.mjs`: copia `maplibre-gl-worker.mjs` y `maplibre-gl-shared.mjs` a `public/vendor/maplibre-gl/` (ignorado por Git). Necesario por bug de worker de MapLibre v6 con Turbopack; `setWorkerUrl()` está en `places-map.tsx`.
- `src/proxy.ts` excluye `vendor/` del auth para servir el worker.
- `src/app/globals.css`: overrides de MapLibre para controles circulares flotantes, popup tipo tarjeta redondeada, atribución compacta discreta y utilidad `.no-scrollbar` para la barra de chips.
- `AGENTS.md` y `README.md` tienen convenciones y pasos detallados.

## Cosas aprendidas / trampas a recordar

- `NEXT_PUBLIC_SUPABASE_URL` debe ser solo `https://<proyecto>.supabase.co`, **sin** `/rest/v1/`.
- El SQL Editor de Supabase pregunta por RLS al ejecutar ciertos scripts: para seeds usar **Run without RLS** (no desactiva RLS; solo ejecuta como `postgres`).
- Los pines del mapa salen solo de la tabla `places`; no hay pines automáticos de monumentos.
- MapLibre v6 con Next 16 Turbopack falla con `Worker failed to load` si se quita la copia del worker o el `setWorkerUrl()`.
- `next.config.ts` usa `cacheComponents: true`; evitar leer cookies en Server Components de página sin Suspense/`connection()` (por eso el home carga datos en cliente).
- Las fotos viven en el bucket **privado** `place-photos`; `photo_url` guarda la ruta `<user_id>/<uuid>.<ext>` y la app genera URLs firmadas temporales con `createSignedUrls` para mostrarlas.
- Las rutas de fotos deben empezar con el `user_id` porque las políticas RLS de Storage usan `(storage.foldername(name))[1] = auth.uid()::text`.
- Consultar `GET /storage/v1/bucket/place-photos` con la llave `anon` devuelve `404 NoSuchBucket` aunque el bucket privado exista (las políticas solo aplican al usuario autenticado). Para verificar el bucket, usar **Storage → Buckets** en el dashboard o la app con sesión iniciada.
- El mapa usa OpenFreeMap sin API key (`https://tiles.openfreemap.org`): el estilo se descarga en el cliente y se le sobreescriben colores de capas existentes (sin POIs); servidor envía CORS `*`. El mapa se crea de forma asíncrona tras cargar el estilo: `mapGeneration` (estado) vuelve a ejecutar los efectos de marcadores/controles cuando la instancia está lista. Los iconos de pin usan `categories.icon` (por eso el select de `places` incluye `categories(id, name, color, icon)`).

## Próximos pasos

### Fase 2 (completada y mergeada en `develop`)
- Mergeada con PR #2 (merge commit `113d3e0`); rama `feature/fase-2-crud` eliminada en local y remoto.
- Formulario crear/editar/eliminar lugares (nombre, categoría, tipo, mercado, notas, URL Google Maps, coordenadas, foto).
- Selección de ubicación con clic en el mapa o GPS del navegador.
- Bucket privado de fotos con RLS y URLs firmadas.
- Filtros por categoría con checkboxes.
- Pines con área táctil de 44 px y agrupación por cercanía en pantalla (círculo con contador; al tocarlo hace zoom) para facilitar el clic al alejar el mapa.
- Cambiar/agregar foto y quitar foto directo desde el popup del pin, además del modal de editar.
- CRUD de categorías queda pendiente para después.

### Fase 3 (completada y mergeada en `develop`)
- Mergeada con PR #3 (merge commit `6713dd9`); rama `feature/fase-3-geolocalizacion` eliminada en local y remoto. Probada por el usuario.
- Botón flotante "Guardar aquí" junto a "+ Nuevo lugar", con `navigator.geolocation.getCurrentPosition`. Muestra "Obteniendo ubicación..." y errores claros (permiso denegado, GPS no disponible, timeout).
- Mini modal/bottom sheet "Ubicación capturada" (`src/components/location-choice-modal.tsx`) con coordenadas y opciones **Llenar ahora** (abre el modal de lugar con lat/long prellenadas) y **Llenar después** (inserta en Supabase con solo coordenadas y `status: 'pendiente'`).
- Pines pendientes diferenciados: punto ámbar con borde punteado en el mapa, popup con etiqueta "Pendiente de completar" y botón "Completar"; los clústeres con pendientes llevan anillo ámbar.
- Contador de pendientes en el header ("N pendientes por completar" / "N pend." en móvil).
- Edición de pendientes (`src/components/place-form-modal.tsx`): permite guardar sin nombre (sigue `pendiente`); al agregar nombre y guardar pasa a `completo` (botón "Guardar y completar" / "Guardar pendiente"). Los lugares completos siguen exigiendo nombre.
- Sin migración SQL nueva: `places.status`, `name` y `category_id` ya lo soportaban desde `0001_init.sql`.
- La cola offline en IndexedDB (cuando no hay red) queda para Fase 4.

### Rediseño visual del mapa — Nivel A (completado y mergeado en `develop`)
- Mergeado con PR #4 (merge commit `e8fd97e`); rama `feature/mapa-visual` eliminada en local y remoto. Probado y aprobado por el usuario.
- Basemap vectorial OpenFreeMap Positron con paleta personalizada (fondo crema, calles blancas, autopistas arena, parques/agua pastel, etiquetas suaves, sin POIs ni API key).
- Pines circulares con icono blanco sobre el color de la categoría; pendientes en círculo ámbar con borde punteado e icono de reloj; borrador en zinc; clústeres blancos con borde de color (ámbar si hay pendientes).
- Controles circulares flotantes, chips de categoría con iconos y estado activo neutro oscuro, popup tipo tarjeta redondeada con botones píldora y atribución compacta abajo a la izquierda.
- Acento neutro (zinc/negro) elegido por el usuario; sin dependencias nuevas. Nivel B (bottom sheet y animaciones) queda como siguiente iteración opcional.

### Fase 4

- PWA con **Serwist** (no `next-pwa`), manifest e iconos.
- IndexedDB con `idb` para cola de pendientes, Background Sync y fallback `navigator.onLine` para iOS.
- Cache de tiles del mapa visitados (con moderación según política de OSM).

### Fase 5

- Búsqueda de direcciones con Nominatim (máx. ~1 req/s, búsqueda al enviar, cachear, User-Agent identificable).
- Exportar/importar respaldo JSON.
- Pulido visual: ajustes finos de UI y animaciones (Nivel B del rediseño visual si se aprueba; el basemap y los pines con iconos ya se hicieron en Nivel A).

### DevOps pendiente

- Configurar **GitHub Actions** (CI: lint + typecheck + build en PRs).
- Protecciones de ramas / revisión de PRs.
- Desplegar en **Vercel** con `prod` como Production Branch y `test` para previews; configurar variables de entorno en Vercel.
- Promover Fase 1, Fase 2 y Fase 3 de `develop` a `test` cuando se quiera probar en el celular (HTTPS) y luego a `prod`.

## Notas de diseño confirmadas

- `google_maps_url` se guarda y abre tal cual; no se scrapea ni se usa Google Places API en v1.
- App de un solo usuario: categorías globales; sin registro público.
- Dispositivo principal Android Chrome; fallback manual de sync para iOS.
