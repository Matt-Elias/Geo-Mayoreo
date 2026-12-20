-- Datos de prueba opcionales para la Fase 1 (mapa con pines).
-- Ejecutar en Supabase SQL Editor después de 0001_init.sql.
-- Usa el primer usuario creado en auth.users (la app es de un solo admin)
-- e inserta lugares solo si aún no existen por nombre.

with admin as (
  select id
  from auth.users
  order by created_at asc
  limit 1
),
data(name, type, market_name, notes, latitude, longitude, category_name) as (
  values
    (
      'Tianguis de la Merced',
      'mercado',
      'La Merced',
      'Zona de mayoreo general; llegar temprano.',
      19.4245,
      -99.1235,
      'Mercado/Bodega general'
    ),
    (
      'Bodega de Ropa Izazaga',
      'bodega',
      'Izazaga',
      'Ropa por mayoreo y menudeo.',
      19.4288,
      -99.1385,
      'Ropa'
    ),
    (
      'Papelería Mayorista Centro',
      'tienda',
      null,
      'Cotizar por volumen.',
      19.4326,
      -99.1370,
      'Papelería'
    )
)
insert into public.places (
  user_id,
  category_id,
  name,
  type,
  market_name,
  notes,
  latitude,
  longitude,
  status
)
select
  admin.id,
  c.id,
  d.name,
  d.type,
  d.market_name,
  d.notes,
  d.latitude,
  d.longitude,
  'completo'
from admin
cross join data d
left join public.categories c on c.name = d.category_name
where not exists (
  select 1
  from public.places p
  where p.user_id = admin.id and p.name = d.name
);
