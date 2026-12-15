-- https://supabase.com/docs/guides/database/postgres/testing-row-level-security
begin;
create extension "basejump-supabase_test_helpers";
select plan(11);

select tests.create_supabase_user('owner');
select tests.create_supabase_user('stranger');

select results_eq(
  $$select count(*) from profiles
    where id in (tests.get_supabase_uid('owner'), tests.get_supabase_uid('stranger'))$$,
  array[2::bigint],
  'signing up creates a profile'
);

select tests.clear_authentication();
select results_eq(
  $$select id from profiles where id = tests.get_supabase_uid('owner')$$,
  array[tests.get_supabase_uid('owner')],
  'anon reads profiles'
);
select throws_ok(
  $$update profiles set display_name = 'Hacked'$$,
  '42501',
  'permission denied for table profiles',
  'anon cannot update profiles'
);

select tests.authenticate_as('stranger');
select is_empty(
  $$update profiles set display_name = 'Hacked' where id = tests.get_supabase_uid('owner') returning 1$$,
  'a stranger updates none of the owner''s profile'
);
select throws_ok(
  $$delete from profiles where id = tests.get_supabase_uid('owner')$$,
  '42501',
  'permission denied for table profiles',
  'users cannot delete profiles'
);
select throws_ok(
  $$insert into profiles (id) values (gen_random_uuid())$$,
  '42501',
  'permission denied for table profiles',
  'users cannot create profiles directly'
);

select tests.authenticate_as('owner');
select results_eq(
  $$select display_name from profiles where id = tests.get_supabase_uid('owner')$$,
  array[''],
  'the stranger''s update left the owner''s profile intact'
);
select results_eq(
  $$update profiles set display_name = 'Owner' where id = tests.get_supabase_uid('owner') returning display_name$$,
  array['Owner'],
  'the owner updates their own display name'
);
select throws_ok(
  $$update profiles set created_at = '2000-01-01' where id = tests.get_supabase_uid('owner')$$,
  '42501',
  'permission denied for table profiles',
  'the owner cannot change created_at'
);
select results_eq(
  $$update profiles set avatar_path = tests.get_supabase_uid('owner') || '/a.png' returning avatar_path$$,
  array[tests.get_supabase_uid('owner') || '/a.png'],
  'the owner sets an avatar from their own folder'
);
select throws_ok(
  $$update profiles set avatar_path = tests.get_supabase_uid('stranger') || '/a.png' where id = tests.get_supabase_uid('owner')$$,
  '23514',
  'new row for relation "profiles" violates check constraint "avatar_path_in_own_folder"',
  'the owner cannot set an avatar from someone else''s folder'
);

select * from finish();
rollback;
