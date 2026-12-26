-- F3 · Storage: bucket product-images con políticas por carpeta {business_id}/.
-- Idempotente: on conflict + drop policy if exists. Lectura pública; escritura/borrado solo miembros.

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

-- La carpeta raíz del objeto debe ser un uuid de negocio del que el usuario es miembro.
-- El guard regex evita errores de cast en paths que no empiezan por uuid.
drop policy if exists product_images_lectura_publica on storage.objects;
create policy product_images_lectura_publica on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists product_images_alta_miembros on storage.objects;
create policy product_images_alta_miembros on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and public.is_member((storage.foldername(name))[1]::uuid)
  );

drop policy if exists product_images_edicion_miembros on storage.objects;
create policy product_images_edicion_miembros on storage.objects
  for update to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and public.is_member((storage.foldername(name))[1]::uuid)
  )
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and public.is_member((storage.foldername(name))[1]::uuid)
  );

drop policy if exists product_images_borrado_miembros on storage.objects;
create policy product_images_borrado_miembros on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and public.is_member((storage.foldername(name))[1]::uuid)
  );
