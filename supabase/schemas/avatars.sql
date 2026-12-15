-- own-folder policies, per https://supabase.com/docs/guides/storage/security/access-control
-- Why select is limited to the user's own folder: the public bucket serves downloads without it, removing needs it,
-- per https://supabase.com/docs/guides/storage/security/permissions
create policy "Allow users to upload avatars to their own folder"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "Allow users to list their own avatars"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "Allow users to delete their own avatars"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
