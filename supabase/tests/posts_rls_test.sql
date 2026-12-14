-- https://supabase.com/docs/guides/database/postgres/testing-row-level-security
begin;
select plan(19);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'author@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'stranger@example.com');

insert into public.posts (author_id, title, published)
values
  ('11111111-1111-1111-1111-111111111111', 'Author published', true),
  ('11111111-1111-1111-1111-111111111111', 'Author draft', false);

set local role anon;
select results_eq(
  $$select title from posts where author_id = '11111111-1111-1111-1111-111111111111'$$,
  array['Author published'],
  'anon reads published posts but not drafts'
);
select throws_ok(
  $$insert into posts (author_id, title)
    values ('11111111-1111-1111-1111-111111111111', 'anon post')$$,
  '42501',
  'permission denied for table posts',
  'anon cannot create posts'
);
select throws_ok(
  $$update posts set title = 'Hacked'$$,
  '42501',
  'permission denied for table posts',
  'anon cannot update posts'
);
select throws_ok(
  $$delete from posts$$,
  '42501',
  'permission denied for table posts',
  'anon cannot delete posts'
);

set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select results_eq(
  $$select title from posts where author_id = '11111111-1111-1111-1111-111111111111'$$,
  array['Author published'],
  'a stranger reads published posts but not drafts'
);
select throws_ok(
  $$insert into posts (author_id, title)
    values ('11111111-1111-1111-1111-111111111111', 'impersonated')$$,
  '42501',
  'new row violates row-level security policy for table "posts"',
  'a stranger cannot create posts as the author'
);
select is_empty(
  $$update posts set title = 'Hacked'
    where author_id = '11111111-1111-1111-1111-111111111111'
    returning 1$$,
  'a stranger updates none of the author''s posts'
);
select is_empty(
  $$delete from posts
    where author_id = '11111111-1111-1111-1111-111111111111'
    returning 1$$,
  'a stranger deletes none of the author''s posts'
);

reset role;
select results_eq(
  $$select title from posts
    where author_id = '11111111-1111-1111-1111-111111111111'
    order by title$$,
  array['Author draft', 'Author published'],
  'the stranger''s update and delete left both posts intact'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select title from posts
    where author_id = '11111111-1111-1111-1111-111111111111' and not published$$,
  array['Author draft'],
  'the author reads their own drafts'
);
select results_eq(
  $$insert into posts (title) values ('New post') returning author_id$$,
  array['11111111-1111-1111-1111-111111111111'::uuid],
  'the author creates a post, author_id defaults to them'
);
select throws_ok(
  $$insert into posts (title, created_at) values ('Backdated', '2000-01-01')$$,
  '42501',
  'permission denied for table posts',
  'the author cannot set created_at on a new post'
);
select results_eq(
  $$update posts set published = true
    where title = 'Author draft'
    returning title$$,
  array['Author draft'],
  'the author updates their own post'
);
select throws_ok(
  $$update posts set created_at = '2000-01-01' where title = 'Author draft'$$,
  '42501',
  'permission denied for table posts',
  'the author cannot change created_at'
);
select throws_ok(
  $$update posts set author_id = '22222222-2222-2222-2222-222222222222'
    where title = 'Author draft'$$,
  '42501',
  'permission denied for table posts',
  'the author cannot hand a post to someone else'
);
select results_eq(
  $$delete from posts where title = 'New post' returning title$$,
  array['New post'],
  'the author deletes their own post'
);

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select results_eq(
  $$select title from posts
    where author_id = '11111111-1111-1111-1111-111111111111'
    order by title$$,
  array['Author draft', 'Author published'],
  'a published draft becomes visible to strangers'
);
select throws_ok(
  $$truncate posts$$,
  '42501',
  'permission denied for table posts',
  'users cannot truncate posts'
);

reset role;
select results_eq(
  $$select count(*) from posts where author_id = '22222222-2222-2222-2222-222222222222'$$,
  array[0::bigint],
  'no post was handed to the stranger'
);

select * from finish();
rollback;
