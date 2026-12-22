# Mayoreo CDMX

PWA personal para guardar, clasificar y encontrar proveedores y mayoristas en la Ciudad de México. Stack: Next.js 16 (App Router, TypeScript, Tailwind v4), Supabase (Postgres + PostGIS, Auth, Storage), MapLibre GL JS con tiles vectoriales de OpenFreeMap (sin API key), y Serwist + IndexedDB para offline (pendiente de Fase 4).

El documento de producto está en [`PROYECTO_MAYOREO_CDMX.md`](./PROYECTO_MAYOREO_CDMX.md).

## Estado actual (pausa al 22 de diciembre de 2026)

- **Fase actual:** Fases 0, 1, 2 y 3 completadas y mergeadas en `develop` (PR #1 a PR #3), más el **rediseño visual del mapa Nivel A** (PR #4). Todo probado en local por el usuario.
- **Rama local actual:** `develop`, limpia y sincronizada con `origin/develop`; sin ramas `feature/*` abiertas.
- **Siguiente fase al retomar:** **Fase 4 — PWA offline** (Serwist, manifest/iconos, IndexedDB con `idb`, Background Sync, fallback `navigator.onLine`, cache de tiles visitados).
- **Pendiente de promoción:** `test`, `prod` y `main` siguen en el commit inicial `352d537`; hay que promover `develop` → `test` → `prod` cuando se quiera QA/producción.
- **Punto de reanudación detallado:** ver [`ESTADO_PROYECTO.md`](./ESTADO_PROYECTO.md).

## Comandos

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm run build
```

## Configuración inicial (Fase 0)

1. Crea un proyecto en [Supabase](https://supabase.com/dashboard) (región cercana, ej. `us-east-1`).
2. En **SQL Editor**, ejecuta el contenido de [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql). Esto crea `categories`, `places`, triggers de `geom`/`updated_at`, RLS y las categorías por defecto. Después ejecuta [`supabase/migrations/0002_storage.sql`](./supabase/migrations/0002_storage.sql) para crear el bucket privado `place-photos` y sus políticas RLS por usuario (necesario para las fotos de la Fase 2).
3. En **Project Settings → API**, copia `Project URL` y la llave `anon public`.
4. Copia `.env.example` a `.env.local` y colócalos:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

   Nunca uses la llave `service_role` en variables `NEXT_PUBLIC_*` ni la subas al repo.

5. En **Authentication → Users**, crea tu usuario administrador manualmente (correo + contraseña). No hay pantalla de registro.
6. En **Authentication → Providers → Email**, desactiva **Allow new users to sign up** para que nadie más pueda registrarse (la recuperación de contraseña sigue funcionando).
7. En **Authentication → URL Configuration**:
   - `Site URL`: `http://localhost:3000` (luego cámbialo por tu URL de Vercel).
   - `Redirect URLs`: agrega `http://localhost:3000/auth/confirm` y, cuando despliegues, `https://tu-dominio.vercel.app/auth/confirm`.

### Recuperación de contraseña

El flujo es `/forgot-password` → correo con enlace → `/auth/confirm` → `/reset-password`.

Por defecto Supabase manda el enlace con `{{ .ConfirmationURL }}`, que funciona en el mismo navegador donde pediste el cambio. Para que funcione aunque abras el correo en otro dispositivo, edita la plantilla **Reset Password** en Supabase (**Authentication → Email Templates**) y usa:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password">
  Restablecer contraseña
</a>
```

El correo integrado de Supabase tiene límites estrictos de envío (apto para pruebas). Para uso diario fiable, configura un SMTP propio gratis (por ejemplo Resend o Brevo) en **Authentication → SMTP Settings**.

## Flujo de trabajo Git / DevOps

Ramas:

- `main`: rama por defecto del repositorio; siempre estable y sincronizada con lo último liberado.
- `develop`: integración diaria; aquí se integran features y fases nuevas.
- `test`: QA/staging; se promueve desde `develop` cuando está listo para probar.
- `prod`: producción; solo recibe cambios desde `test` ya verificado. En Vercel, configurar `prod` como Production Branch.

Flujo recomendado: `feature/*` desde `develop` → PR a `develop` → promoción `develop` → `test` → `prod` → sincronizar `main` con `prod`. No trabajar directo sobre `main`, `test` ni `prod`.

Commits con [Conventional Commits](https://www.conventionalcommits.org/) en imperativo y con alcance cuando ayude:

```text
feat(mapa): agregar pines de proveedores desde Supabase
fix(auth): corregir redirección tras recuperar contraseña
docs: documentar flujo de ramas
chore: actualizar dependencias
test: agregar pruebas de filtros por categoría
```

Un cambio lógico por commit. Antes de commitear: `npm run lint && npm run typecheck && npm run build`. Nunca subir `.env.local` ni llaves secretas.

## Datos de prueba (Fase 1)

Para ver pines en el mapa sin esperar al CRUD, ejecuta [`supabase/seed/phase1_test_places.sql`](./supabase/seed/phase1_test_places.sql) en el **SQL Editor** después de la migración. Inserta 3 lugares de ejemplo para tu usuario admin (no duplica si ya existen por nombre). Para borrarlos luego: `delete from public.places where name in (...)` o desde Table Editor.

## Estado por fases

- [x] **Fase 0** — Scaffold Next.js, esquema SQL con RLS, auth con recuperación de contraseña.
- [x] **Fase 1** — Mapa MapLibre centrado en CDMX, pines por categoría desde `places`, popup con datos y enlace a Google Maps, geolocalización y zoom (luego migrado a OpenFreeMap vectorial en el rediseño Nivel A).
- [x] **Fase 2** — CRUD de lugares (modal adaptable a móvil, selección de ubicación en mapa o GPS), fotos en bucket privado de Supabase Storage con URLs firmadas (cambiar/quitar directo desde el popup del pin), filtros por categoría con checkboxes y pines con área táctil ampliada/agrupados al alejar el mapa.
- [x] **Fase 3** — "Guardar aquí" con geolocalización y flujo "llenar ahora / llenar después" con lugares pendientes (mergeada en `develop` con PR #3, merge commit `6713dd9`).
- [x] **Rediseño visual del mapa (Nivel A)** — basemap OpenFreeMap personalizado (fondo crema, calles blancas, sin POIs), pines circulares con iconos por categoría, controles circulares flotantes, chips con iconos, popup tipo tarjeta y atribución compacta (mergeado en `develop` con PR #4, merge commit `e8fd97e`).
- [ ] **Fase 4 (siguiente)** — PWA offline con Serwist + IndexedDB + Background Sync + cache de tiles.
- [ ] **Fase 5** — Búsqueda con Nominatim y exportación/importación JSON.

## Pendientes al retomar

- **Fase 4:** PWA con Serwist (`@serwist/next` o `@serwist/turbopack`, no `next-pwa`), manifest e iconos; cola local en IndexedDB con `idb` para “Guardar aquí / Llenar después” sin red; Background Sync en Android Chrome y fallback con `navigator.onLine` para iOS; purga local tras sincronizar; cache de tiles/estilo visitados de OpenFreeMap con moderación.
- **Fase 5:** búsqueda de direcciones con Nominatim (máx. ~1 req/s, buscar al enviar, cachear, User-Agent identificable); exportar/importar respaldo JSON; ajustes finos de UI.
- **Opcionales:** CRUD de categorías (quedó pendiente desde Fase 2); Nivel B visual (bottom sheet del lugar y animaciones); limpiar los 3 lugares de prueba del seed; plantilla de Reset Password con `{{ .TokenHash }}` y SMTP propio en Supabase.
- **DevOps:** GitHub Actions (lint + typecheck + build en PRs), protecciones de ramas, deploy en Vercel (`prod` producción, `test` previews) con variables de entorno y URL Configuration de Supabase, y promover `develop` → `test` → `prod` (para probar geolocalización real en el celular con HTTPS).
