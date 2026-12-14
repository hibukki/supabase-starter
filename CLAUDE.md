# supabase-starter

## Conventions

- **Schema SSOT**: `supabase/schemas/` ([declarative schemas](https://supabase.com/docs/guides/local-development/declarative-database-schemas)) is the source of truth. One file per table/domain, with its RLS policies, indexes and functions in the same file. Migrations are generated (`supabase db schema declarative sync`), never hand-written for schema changes.
  - Change loop: edit `supabase/schemas/*.sql` → `supabase db schema declarative sync --name <change> --no-apply` → read the migration → `supabase migration up` → commit both.
  - Plain file names, no `schema_paths`: pg-delta orders statements by dependency.
  - Data (DML) isn't allowed in schema files: seed data goes in `supabase/seed.sql`.
- **Files, not the dashboard**: no schema changes through Studio / the SQL editor.
- **One way to do each thing**: no fallbacks. If something can't be done the one way, say so explicitly (commit message / PR / report) instead of adding an alternative path.
- **Boring defaults**: prefer the Supabase CLI's documented default over custom mechanisms; link the docs.
- **Prod deploys only from CI.**

## Commits

Tiny. The title says what changed and what it's inspired by, so divergence from references is visible. Examples:

- `+schemas/ layout, one file per domain (ONEARMY)`
- `+CI: generated types up to date (reciprocalapp)`
- `+seed.sql (supabase docs default)`
- `diverge from ONEARMY: numbered schema files, because <reason>`

## Local stack

Experimental per-worktree stack ([docs](https://supabase.com/docs/guides/local-development/running-multiple-local-projects)): each worktree+branch gets its own DB on random ports. A stack is tied to the branch: `supabase stack destroy` before removing a worktree or switching branches, else it keeps running.
