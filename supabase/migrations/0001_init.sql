-- Mayoreo CDMX - Fase 0
-- Ejecutar en Supabase SQL Editor (o con supabase db push).
-- App de un solo usuario: categories es global; places se protege por usuario con RLS.

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

-- Utilidad para updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Categorías (globales para este proyecto personal)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  icon text not null,
  color text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

-- Lugares guardados
create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text,
  type text check (type in ('tienda', 'local', 'bodega', 'mercado', 'otro')),
  market_name text,
  google_maps_url text,
  photo_url text,
  notes text,
  latitude double precision not null,
  longitude double precision not null,
  geom extensions.geography(Point, 4326),
  status text not null default 'pendiente' check (status in ('completo', 'pendiente')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists places_geom_idx on public.places using gist (geom);
create index if not exists places_user_id_idx on public.places (user_id);

-- Mantener geom sincronizado con latitude/longitude
create or replace function public.set_place_geom()
returns trigger
language plpgsql
as $$
begin
  new.geom := extensions.st_setsrid(
    extensions.st_makepoint(new.longitude, new.latitude),
    4326
  )::extensions.geography;
  return new;
end;
$$;

drop trigger if exists places_set_geom on public.places;
create trigger places_set_geom
before insert or update of latitude, longitude on public.places
for each row execute function public.set_place_geom();

drop trigger if exists places_set_updated_at on public.places;
create trigger places_set_updated_at
before update on public.places
for each row execute function public.set_updated_at();

-- Categorías por defecto (spec sección 3)
insert into public.categories (name, icon, color, is_default) values
  ('Ropa', 'shirt', '#3b82f6', true),
  ('Calzado', 'shoe', '#ef4444', true),
  ('Mochilas/Maletas', 'backpack', '#f59e0b', true),
  ('Papelería', 'pencil', '#10b981', true),
  ('Tlapalería', 'wrench', '#8b5cf6', true),
  ('Electrónica', 'cpu', '#06b6d4', true),
  ('Mercería', 'scissors', '#ec4899', true),
  ('Mercado/Bodega general', 'store', '#64748b', true)
on conflict (name) do nothing;

-- RLS: activar en todas las tablas expuestas
alter table public.categories enable row level security;
alter table public.places enable row level security;

revoke all on table public.categories from anon;
revoke all on table public.places from anon;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.places to authenticated;

-- Categorías: cualquier usuario autenticado (el admin) puede leer y administrarlas
drop policy if exists "categories_authenticated_all" on public.categories;
create policy "categories_authenticated_all"
on public.categories
for all
to authenticated
using (true)
with check (true);

-- Lugares: cada usuario solo ve y modifica los suyos
drop policy if exists "places_select_own" on public.places;
create policy "places_select_own"
on public.places
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "places_insert_own" on public.places;
create policy "places_insert_own"
on public.places
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "places_update_own" on public.places;
create policy "places_update_own"
on public.places
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "places_delete_own" on public.places;
create policy "places_delete_own"
on public.places
for delete
to authenticated
using (auth.uid() = user_id);
