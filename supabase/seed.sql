-- Placeholder user with no password (can't sign in), so seeded rows have an owner.
-- https://supabase.com/docs/guides/local-development/cli-workflows
-- on_auth_user_created (schemas/profiles.sql) creates the matching profile.
insert into auth.users (id, email, raw_user_meta_data)
values ('d0e3c8f0-1234-5678-9abc-def012345678', 'test@example.com', '{}');

insert into public.posts (author_id, title, body, published)
values
  ('d0e3c8f0-1234-5678-9abc-def012345678', 'Hello', 'First seeded post.', true),
  ('d0e3c8f0-1234-5678-9abc-def012345678', 'Draft', 'Only the author sees this.', false);
