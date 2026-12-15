-- password sign-in user, per Supabase's ui-library seed: https://github.com/supabase/supabase/blob/master/apps/ui-library/supabase/seed.sql
-- Why '' token columns: Supabase Auth fails to read NULLs there (500 on sign-in)
with seeded_user as (
  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change,
    email_change_token_new,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    'test@example.com',
    extensions.crypt('local-dev-password', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now()
  )
  returning id
)
insert into public.posts (author_id, title, body, published)
select seeded_user.id, post.title, post.body, post.published
from seeded_user
cross join (
  values
    ('Hello', 'First seeded post.', true),
    ('Draft', 'Only the author sees this.', false)
) as post (title, body, published);
