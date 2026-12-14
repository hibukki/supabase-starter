-- https://supabase.com/docs/guides/database/postgres/testing-row-level-security
begin;
select plan(10);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'stranger@example.com');

select results_eq(
  $$select count(*) from profiles
    where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')$$,
  array[2::bigint],
  'signing up creates a profile'
);

set local role anon;
select results_eq(
  $$select id from profiles where id = '11111111-1111-1111-1111-111111111111'$$,
  array['11111111-1111-1111-1111-111111111111'::uuid],
  'anon reads profiles'
);
select throws_ok(
  $$update profiles set display_name = 'Hacked'$$,
  '42501',
  'permission denied for table profiles',
  'anon cannot update profiles'
);

set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select is_empty(
  $$update profiles set display_name = 'Hacked'
    where id = '11111111-1111-1111-1111-111111111111'
    returning 1$$,
  'a stranger updates none of the owner''s profile'
);
select throws_ok(
  $$delete from profiles where id = '11111111-1111-1111-1111-111111111111'$$,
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
select throws_ok(
  $$select private.create_profile_for_new_user()$$,
  '42501',
  'permission denied for schema private',
  'users cannot call the signup trigger function'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select display_name from profiles where id = '11111111-1111-1111-1111-111111111111'$$,
  array[''],
  'the stranger''s update left the owner''s profile intact'
);
select results_eq(
  $$update profiles set display_name = 'Owner'
    where id = '11111111-1111-1111-1111-111111111111'
    returning display_name$$,
  array['Owner'],
  'the owner updates their own display name'
);
select throws_ok(
  $$update profiles set created_at = '2000-01-01'
    where id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  'permission denied for table profiles',
  'the owner cannot change created_at'
);

select * from finish();
rollback;
