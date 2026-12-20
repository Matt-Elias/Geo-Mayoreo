# Mayoreo CDMX — Mapa personal de proveedores y mayoristas

Herramienta personal (PWA) para localizar, guardar y clasificar tiendas, locales,
bodegas y mercados de mayoreo en la Ciudad de México, con funcionamiento offline-first.

---

## 1. Objetivo del proyecto

Una plataforma de un solo usuario (tú) con login propio, cuyo panel principal es un
mapa de CDMX donde vas agregando puntos de interés (tiendas, bodegas, locales de
mercado, papelerías, tlapalerías, etc.), clasificados por categoría, con filtros tipo
checklist (como Google Calendar) para no saturar el mapa.

Debe funcionar como PWA: puedes guardar un lugar sin internet (ej. dentro de un
mercado sin señal) y se sincroniza solo cuando vuelve la conexión.

---

## 2. Stack recomendado

| Capa | Tecnología | Por qué |
|---|---|---|
| Frontend + Backend | **Next.js 14+ (TypeScript, App Router)** | Un solo repo (monolito), API routes como backend, SSR, y despliega nativo en Vercel |
| Base de datos | **Supabase (Postgres + PostGIS)** | Free tier amplio, auth integrada, storage de imágenes, extensión geoespacial para "lugares cercanos a X" |
| Autenticación | **Supabase Auth** | Login con email/password o magic link, sin tener que programarlo tú |
| Mapa | **MapLibre GL JS** + tiles de **OpenStreetMap** (o MapTiler free tier) | Gratis, sin tarjeta de crédito, sin límites raros de Google Cloud |
| Geocodificación / búsqueda de direcciones | **Nominatim (OpenStreetMap)** | API pública gratuita (con límite de ~1 req/seg) para buscar direcciones o nombres de lugares |
| Offline cache | **IndexedDB** vía librería `idb` | Guarda lugares pendientes de sincronizar cuando no hay red |
| Service Worker / PWA | **`next-pwa`** (basado en Workbox) | Cache de assets, cache de tiles de mapa ya vistos, Background Sync |
| Estilos | **Tailwind CSS** | Rápido de prototipar para un proyecto personal |
| Hosting | **Vercel** (app) + **Supabase** (datos, ya hosteado aparte) | Exactamente tu combo deseado: deploy fácil + base de datos gestionada |

### Nota importante sobre "pegar la URL de Google Maps"

Google no ofrece una API gratuita para *leer* datos de un lugar a partir de su URL
pública (eso requiere su Places API, que es de pago pasado cierto volumen). La
solución (confirmada):

- El campo `google_maps_url` solo **guarda el link tal cual lo copias** de Google
  Maps. En la UI aparece como un botón/ícono junto al lugar que, al tocarlo, abre
  esa URL y te lleva directo a la ubicación en Google Maps (en la app o el navegador).
  No se extrae ni procesa nada automáticamente de esa URL — es simplemente un atajo
  de acceso directo. Nombre, categoría, etc. se llenan a mano.
- Si en el futuro quieres extracción automática de datos, existe la API de Google
  Places (capa gratuita limitada), pero no se contempla para la v1.

---

## 3. Modelo de datos (Postgres / Supabase)

```sql
-- Categorías (algunas por defecto, el usuario agrega más)
create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon text not null,        -- nombre de icono (ej. "shoe", "backpack", "store")
  color text not null,       -- color del pin en el mapa
  is_default boolean default false,
  created_at timestamptz default now()
);

-- Lugares guardados
create table places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) not null,
  category_id uuid references categories(id),
  name text,                           -- puede quedar vacío si se guardó "para después"
  type text check (type in ('tienda', 'local', 'bodega', 'mercado', 'otro')),
  market_name text,                    -- si pertenece a un mercado/bodega más grande
  google_maps_url text,
  photo_url text,                      -- referencia a Supabase Storage
  notes text,
  latitude double precision not null,
  longitude double precision not null,
  geom geography(Point, 4326),         -- columna PostGIS para queries espaciales
  status text check (status in ('completo', 'pendiente')) default 'pendiente',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index places_geom_idx on places using gist (geom);
```

`geom` se puede llenar con un trigger a partir de `latitude`/`longitude`, o calcularlo
en el cliente antes de insertar.

Categorías por defecto sugeridas: Ropa, Calzado, Mochilas/Maletas, Papelería,
Tlapalería, Electrónica, Mercería, Mercado/Bodega general.

---

## 4. Flujo offline-first (lo más importante de tu idea)

1. El usuario pulsa **"Guardar aquí"** → se pide permiso de geolocalización
   (`navigator.geolocation.getCurrentPosition`).
2. Se crea un registro **local** en IndexedDB con:
   - `latitude`, `longitude`
   - `created_at` (fecha/hora automática)
   - `status: 'pendiente'`
   - resto de campos vacíos
3. El usuario elige:
   - **Llenar ahora** → abre el modal/formulario (categoría, nombre, tipo, nota, foto).
   - **Llenar después** → se queda como "pendiente" en el panel.
4. Un **Service Worker con Background Sync** detecta cuando vuelve la conexión y
   sincroniza automáticamente los registros de IndexedDB hacia Supabase.
5. Una vez sincronizado con éxito, el registro se borra del cache local
   (purga) para no acumular basura en el dispositivo.
6. Si el Background Sync API no está disponible (Safari/iOS tiene soporte
   limitado), se agrega un fallback: al abrir la app y detectar `navigator.onLine`,
   se dispara la sincronización manualmente.

> **Nota (confirmado):** el teléfono principal de uso es Android, donde Chrome
> soporta bien Background Sync — la sincronización automática funcionará sin
> problema desde el día uno. El fallback de arriba solo se vuelve relevante si en
> el futuro se usa también un iPhone; se deja contemplado en el diseño pero no
> bloquea nada de la v1.

---

## 5. Panel principal (UI)

- Mapa a pantalla completa (MapLibre) con pines por categoría (icono + color).
- Barra lateral o flotante con **checkboxes por categoría** (mostrar/ocultar pines),
  igual que capas de Google Calendar.
- Botón flotante **"+"** para guardar ubicación actual.
- Modal/drawer para crear o editar un lugar (manual, con opción de pegar URL de
  Google Maps o usar el GPS).
- Indicador de estado de sincronización (ej. "3 lugares pendientes de subir").

---

## 6. Fases de implementación sugeridas

**Fase 0 — Setup**
- Crear proyecto Next.js + TypeScript + Tailwind.
- Crear proyecto en Supabase, activar extensión PostGIS, definir tablas.
- Configurar Supabase Auth (login simple).

**Fase 1 — Mapa básico**
- Integrar MapLibre con tiles OSM.
- Mostrar pines estáticos de prueba leídos desde Supabase.

**Fase 2 — CRUD de lugares**
- Formulario de alta/edición manual.
- Subida de fotos a Supabase Storage.
- Filtro por categorías (checkboxes).

**Fase 3 — Geolocalización**
- Botón "guardar aquí" con `navigator.geolocation`.
- Flujo de "llenar ahora / después".

**Fase 4 — PWA y offline**
- Manifest + Service Worker (`next-pwa`).
- IndexedDB con `idb` para cola de pendientes.
- Background Sync + fallback manual.
- Cache de tiles del mapa ya visitados.

**Fase 5 — Pulido**
- Buscador de direcciones (Nominatim).
- Exportar/respaldar datos (JSON).
- Ajustes de UI, iconos por categoría.

---

## 7. Resumen de servicios gratuitos usados

| Servicio | Límite gratuito aprox. |
|---|---|
| Vercel (hosting) | Generoso para proyectos personales |
| Supabase (DB + Auth + Storage) | 500MB DB, 1GB storage, 50k usuarios activos/mes |
| OpenStreetMap tiles | Gratis, uso razonable (no abusar del tileserver público) |
| Nominatim | Gratis, ~1 request/segundo, requiere User-Agent identificable |
| MapLibre GL JS | Librería open source, sin costo |

---

## 8. Siguiente paso

Si quieres, el siguiente paso práctico es crear el repo con `create-next-app`,
conectar Supabase, y levantar la Fase 0 + Fase 1 (mapa con pines de prueba) para que
puedas verlo corriendo cuanto antes.
