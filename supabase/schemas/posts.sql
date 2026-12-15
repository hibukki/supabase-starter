create table public.posts (
  id bigint generated always as identity primary key,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now(),
  published boolean not null default false
);

create index posts_author_id_idx on public.posts (author_id);

alter table public.posts enable row level security;

-- one combined select policy, not two, per https://supabase.com/docs/guides/database/database-advisors?lint=0006_multiple_permissive_policies
create policy "Allow reading published posts, and authors their own drafts"
  on public.posts for select
  to anon, authenticated
  using (published or (select auth.uid()) = author_id);

create policy "Allow users to create their own posts"
  on public.posts for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

create policy "Allow users to update their own posts"
  on public.posts for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

create policy "Allow users to delete their own posts"
  on public.posts for delete
  to authenticated
  using ((select auth.uid()) = author_id);

-- least-privilege grants, per https://supabase.com/docs/guides/api/securing-your-api
revoke all on table public.posts from anon, authenticated, service_role;
grant select on table public.posts to anon;
grant select, delete on table public.posts to authenticated;
grant insert (author_id, title, body, published) on table public.posts to authenticated;
grant update (title, body, published) on table public.posts to authenticated;
grant select, insert, update, delete on table public.posts to service_role;
revoke all on sequence public.posts_id_seq from anon, authenticated, service_role;
