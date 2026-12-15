-- https://supabase.com/docs/guides/database/postgres/testing-row-level-security
begin;
create extension "basejump-supabase_test_helpers";
select plan(19);

select tests.create_supabase_user('author');
select tests.create_supabase_user('stranger');

insert into public.posts (author_id, title, published)
values
  (tests.get_supabase_uid('author'), 'Author published', true),
  (tests.get_supabase_uid('author'), 'Author draft', false);

select tests.clear_authentication();
select results_eq(
  $$select title from posts where author_id = tests.get_supabase_uid('author')$$,
  array['Author published'],
  'anon reads published posts but not drafts'
);
select throws_ok(
  $$insert into posts (author_id, title) values (tests.get_supabase_uid('author'), 'anon post')$$,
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

select tests.authenticate_as('stranger');
select results_eq(
  $$select title from posts where author_id = tests.get_supabase_uid('author')$$,
  array['Author published'],
  'a stranger reads published posts but not drafts'
);
select throws_ok(
  $$insert into posts (author_id, title) values (tests.get_supabase_uid('author'), 'impersonated')$$,
  '42501',
  'new row violates row-level security policy for table "posts"',
  'a stranger cannot create posts as the author'
);
select is_empty(
  $$update posts set title = 'Hacked' where author_id = tests.get_supabase_uid('author') returning 1$$,
  'a stranger updates none of the author''s posts'
);
select is_empty(
  $$delete from posts where author_id = tests.get_supabase_uid('author') returning 1$$,
  'a stranger deletes none of the author''s posts'
);

select tests.authenticate_as_service_role();
select results_eq(
  $$select title from posts where author_id = tests.get_supabase_uid('author') order by title$$,
  array['Author draft', 'Author published'],
  'the stranger''s update and delete left both posts intact'
);

select tests.authenticate_as('author');
select results_eq(
  $$select title from posts where author_id = tests.get_supabase_uid('author') and not published$$,
  array['Author draft'],
  'the author reads their own drafts'
);
select results_eq(
  $$insert into posts (title) values ('New post') returning author_id$$,
  array[tests.get_supabase_uid('author')],
  'the author creates a post, author_id defaults to them'
);
select throws_ok(
  $$insert into posts (title, created_at) values ('Backdated', '2000-01-01')$$,
  '42501',
  'permission denied for table posts',
  'the author cannot set created_at on a new post'
);
select results_eq(
  $$update posts set published = true where title = 'Author draft' returning title$$,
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
  $$update posts set author_id = tests.get_supabase_uid('stranger') where title = 'Author draft'$$,
  '42501',
  'permission denied for table posts',
  'the author cannot hand a post to someone else'
);
select results_eq(
  $$delete from posts where title = 'New post' returning title$$,
  array['New post'],
  'the author deletes their own post'
);

select tests.authenticate_as('stranger');
select results_eq(
  $$select title from posts where author_id = tests.get_supabase_uid('author') order by title$$,
  array['Author draft', 'Author published'],
  'a published draft becomes visible to strangers'
);
select throws_ok(
  $$truncate posts$$,
  '42501',
  'permission denied for table posts',
  'users cannot truncate posts'
);

select tests.authenticate_as_service_role();
select results_eq(
  $$select count(*) from posts where author_id = tests.get_supabase_uid('stranger')$$,
  array[0::bigint],
  'no post was handed to the stranger'
);

select * from finish();
rollback;
