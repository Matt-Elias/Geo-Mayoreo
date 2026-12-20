# Estado del proyecto — punto de reanudación

Última actualización: 20 de diciembre de 2026.

Este documento resume dónde nos quedamos para retomar sin perder contexto. No contiene llaves ni contraseñas: esas viven en `.env.local` (ignorado por Git) y en Supabase.

## Resumen rápido

- **Repo:** `https://github.com/Matt-Elias/Geo-Mayoreo` (cuenta GitHub `Matt-Elias`).
- **Fases completadas:** Fase 0 (auth + Supabase + esquema) y Fase 1 (mapa MapLibre con pines).
- **Integración:** Fase 1 mergeada en `develop` mediante PR #1 (merge commit `9d2d553`). `test`, `prod` y `main` siguen en el commit inicial `352d537` hasta que promovamos.
- **Estado local:** rama `develop`; `.env.local` configurado; app probada localmente con login y 3 pines de ejemplo visibles.
- **Siguiente fase:** Fase 2 — CRUD de lugares, fotos en Supabase Storage y filtros por categoría.

## Configuración ya hecha (no repetir)

### Supabase

- Proyecto creado (organización personal, región Americas), base de datos con extensión PostGIS.
- Migración `supabase/migrations/0001_init.sql` ejecutada: tablas `categories` (8 categorías por defecto) y `places`, triggers de `geom`/`updated_at`, RLS activado y políticas por `user_id`.
- Usuario admin creado en **Authentication → Users** (con correo confirmado).
- **Allow new users to sign up** desactivado en **Authentication → Sign In / Providers**.
- **URL Configuration**: Site URL `http://localhost:3000`; Redirect URL `http://localhost:3000/auth/confirm`.
- Seed `supabase/seed/phase1_test_places.sql` ejecutado con **Run without RLS**: 3 lugares de prueba insertados.
- Llaves usadas: `Project URL` (sin `/rest/v1/`) y `Publishable key` en `.env.local`.

### Pendiente opcional de Supabase

- Plantilla **Reset Password** con `{{ .TokenHash }}` para que la recuperación funcione abriendo el correo en otro dispositivo (ver README).
- SMTP propio (Resend/Brevo) para correos de recuperación fiables; el SMTP integrado de Supabase tiene límites de prueba.
- Bucket de Storage para fotos (se crea en la Fase 2).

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

Ramas pendientes de limpiar: `feature/fase-1-mapa` (ya mergeada; se puede borrar local y remota).

## Arquitectura y archivos clave

- `src/app/login`, `forgot-password`, `reset-password`, `auth/confirm`: flujo de auth con Supabase SSR.
- `src/lib/supabase/`: clientes browser/server y refresco de sesión; `src/proxy.ts`: protección de rutas (Next 16 usa `proxy.ts`, no `middleware.ts`).
- `src/components/places-map.tsx`: mapa MapLibre v6 con tiles OSM, marcadores HTML por color de categoría, popups seguros (`textContent`), geolocalización y zoom.
- `scripts/copy-maplibre-worker.mjs`: copia `maplibre-gl-worker.mjs` y `maplibre-gl-shared.mjs` a `public/vendor/maplibre-gl/` (ignorado por Git). Necesario por bug de worker de MapLibre v6 con Turbopack; `setWorkerUrl()` está en `places-map.tsx`.
- `src/proxy.ts` excluye `vendor/` del auth para servir el worker.
- `AGENTS.md` y `README.md` tienen convenciones y pasos detallados.

## Cosas aprendidas / trampas a recordar

- `NEXT_PUBLIC_SUPABASE_URL` debe ser solo `https://<proyecto>.supabase.co`, **sin** `/rest/v1/`.
- El SQL Editor de Supabase pregunta por RLS al ejecutar ciertos scripts: para seeds usar **Run without RLS** (no desactiva RLS; solo ejecuta como `postgres`).
- Los pines del mapa salen solo de la tabla `places`; no hay pines automáticos de monumentos.
- MapLibre v6 con Next 16 Turbopack falla con `Worker failed to load` si se quita la copia del worker o el `setWorkerUrl()`.
- `next.config.ts` usa `cacheComponents: true`; evitar leer cookies en Server Components de página sin Suspense/`connection()` (por eso el home carga datos en cliente).

## Próximos pasos

### Fase 2 (siguiente a implementar) — rama `feature/fase-2-crud`

- Formulario para crear/editar/eliminar lugares (nombre, categoría, tipo, mercado, notas, URL Google Maps, coordenadas).
- Selección de ubicación en el mapa (click o GPS) para el formulario.
- Bucket de fotos en Supabase Storage + políticas RLS por usuario; subir foto y guardar `photo_url`.
- Filtros por categoría con checkboxes (mostrar/ocultar pines).
- CRUD de categorías si se necesita.

### Fase 3

- Botón flotante "Guardar aquí" con `navigator.geolocation`.
- Flujo "llenar ahora / llenar después" con estado `pendiente`.

### Fase 4

- PWA con **Serwist** (no `next-pwa`), manifest e iconos.
- IndexedDB con `idb` para cola de pendientes, Background Sync y fallback `navigator.onLine` para iOS.
- Cache de tiles del mapa visitados (con moderación según política de OSM).

### Fase 5

- Búsqueda de direcciones con Nominatim (máx. ~1 req/s, búsqueda al enviar, cachear, User-Agent identificable).
- Exportar/importar respaldo JSON.
- Pulido visual: estilo de mapa más limpio (posible MapTiler free), pines con iconos, ajustes de UI.

### DevOps pendiente

- Configurar **GitHub Actions** (CI: lint + typecheck + build en PRs).
- Protecciones de ramas / revisión de PRs.
- Desplegar en **Vercel** con `prod` como Production Branch y `test` para previews; configurar variables de entorno en Vercel.
- Promover Fase 1 de `develop` a `test` cuando se quiera probar en el celular (HTTPS) y luego a `prod`.

## Notas de diseño confirmadas

- `google_maps_url` se guarda y abre tal cual; no se scrapea ni se usa Google Places API en v1.
- App de un solo usuario: categorías globales; sin registro público.
- Dispositivo principal Android Chrome; fallback manual de sync para iOS.
