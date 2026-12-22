-- Mayoreo CDMX - Fase 2
-- Bucket privado para fotos de lugares y políticas RLS por usuario.
-- Ejecutar en Supabase SQL Editor (o supabase db push) después de 0001_init.sql.

-- Bucket privado: las fotos se muestran con URLs firmadas (createSignedUrls).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'place-photos',
  'place-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Cada usuario solo puede leer/escribir sus propios archivos:
-- la primera carpeta de la ruta debe ser su auth.uid().
drop policy if exists "place_photos_select_own" on storage.objects;
create policy "place_photos_select_own"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'place-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "place_photos_insert_own" on storage.objects;
create policy "place_photos_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'place-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "place_photos_update_own" on storage.objects;
create policy "place_photos_update_own"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'place-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'place-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "place_photos_delete_own" on storage.objects;
create policy "place_photos_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'place-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

comment on column public.places.photo_url is
  'Ruta del objeto en el bucket privado place-photos (<user_id>/<uuid>.<ext>)';
