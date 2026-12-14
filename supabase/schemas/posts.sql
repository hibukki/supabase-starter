-- Owner writes, everyone reads.

create table public.posts (
  id bigint generated always as identity primary key,
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);

create index posts_author_id_idx on public.posts (author_id);

alter table public.posts enable row level security;

create policy "Posts are readable by everyone"
  on public.posts for select
  to anon, authenticated
  using (true);

create policy "Users create their own posts"
  on public.posts for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

create policy "Users update their own posts"
  on public.posts for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

create policy "Users delete their own posts"
  on public.posts for delete
  to authenticated
  using ((select auth.uid()) = author_id);
