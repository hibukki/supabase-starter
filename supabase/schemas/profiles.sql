create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_path text constraint avatar_path_in_own_folder check (starts_with(avatar_path, id::text || '/')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Allow everyone to read profiles"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "Allow users to update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- least-privilege grants, per https://supabase.com/docs/guides/api/securing-your-api
revoke all on table public.profiles from anon, authenticated, service_role;
grant select on table public.profiles to anon;
grant select on table public.profiles to authenticated;
grant update (display_name, avatar_path) on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;

-- profile row per signup via trigger, per https://supabase.com/docs/guides/auth/managing-user-data#accessing-user-data-via-api
create function private.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

revoke execute on function private.create_profile_for_new_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.create_profile_for_new_user();

-- each user's avatars under <user id>/, per https://supabase.com/docs/guides/storage/security/access-control
-- Why select is limited to the user's own folder: the public bucket serves downloads without it, removing needs it,
-- per https://supabase.com/docs/guides/storage/security/permissions
create policy "Allow users to upload avatars to their own folder"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub'));

create policy "Allow users to list their own avatars"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub'));

create policy "Allow users to delete their own avatars"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub'));
