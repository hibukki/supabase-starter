-- https://supabase.com/docs/guides/database/postgres/testing-row-level-security
begin;
create extension "basejump-supabase_test_helpers";
select plan(11);

-- Why insert the bucket: `supabase db start` (CI) runs no Storage service to create it from config.jsonc
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict do nothing;

-- Why set storage.allow_delete_query: the Storage API sets it on every request, per
-- https://github.com/supabase/storage/blob/63203232b346635d3bf1385c8e952de5666be8bf/src/internal/database/postgres/scope.ts#L24
select set_config('storage.allow_delete_query', 'true', true);

select tests.create_supabase_user('owner');
select tests.create_supabase_user('stranger');

select tests.clear_authentication();
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', tests.get_supabase_uid('owner') || '/anon.png')$$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'anon cannot upload avatars'
);

select tests.authenticate_as('owner');
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', tests.get_supabase_uid('owner') || '/owner.png')$$,
  'the owner uploads to their own folder'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', tests.get_supabase_uid('stranger') || '/planted.png')$$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'the owner cannot upload to someone else''s folder'
);
select results_eq(
  $$select name from storage.objects where bucket_id = 'avatars'$$,
  array[tests.get_supabase_uid('owner') || '/owner.png'],
  'the owner lists their own avatars'
);
select results_eq(
  $$update profiles set avatar_path = tests.get_supabase_uid('owner') || '/owner.png' returning avatar_path$$,
  array[tests.get_supabase_uid('owner') || '/owner.png'],
  'the owner points their profile at their avatar'
);
select throws_ok(
  $$update profiles set avatar_path = tests.get_supabase_uid('stranger') || '/x.png' where id = tests.get_supabase_uid('owner')$$,
  '23514',
  'new row for relation "profiles" violates check constraint "avatar_path_in_own_folder"',
  'a profile cannot point at someone else''s folder'
);

select tests.authenticate_as('stranger');
select is_empty(
  $$select name from storage.objects where bucket_id = 'avatars'$$,
  'a stranger lists none of the owner''s avatars'
);
select is_empty(
  $$delete from storage.objects where bucket_id = 'avatars' returning 1$$,
  'a stranger deletes none of the owner''s avatars'
);
select is_empty(
  $$update storage.objects set name = tests.get_supabase_uid('stranger') || '/stolen.png' returning 1$$,
  'a stranger renames none of the owner''s avatars'
);

select tests.authenticate_as('owner');
select results_eq(
  $$delete from storage.objects where bucket_id = 'avatars' returning name$$,
  array[tests.get_supabase_uid('owner') || '/owner.png'],
  'the owner deletes their own avatar, the stranger''s delete left it intact'
);

select tests.authenticate_as_service_role();
select is_empty(
  $$select name from storage.objects where bucket_id = 'avatars'$$,
  'no avatar is left'
);

select * from finish();
rollback;
