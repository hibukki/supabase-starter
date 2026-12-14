# supabase-starter

A tidy Supabase starter, built in tiny steps.

## Goals

- **Schema SSOT**: `supabase/schemas/` ([declarative schemas](https://supabase.com/docs/guides/local-development/declarative-database-schemas)) is the source of truth. One file per table/domain, with its RLS policies, indexes and functions in the same file. Migrations are generated (`supabase db schema declarative sync`), never hand-written for schema changes.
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

## Reference projects

Compare against these (and do your own research, there may be better ones):

- [ONEARMY/community-platform](https://github.com/ONEARMY/community-platform/tree/master/supabase): `supabase/schemas/` one file per domain, RLS next to tables. Production app, active.
- [reciprocalreviews/reciprocalapp](https://github.com/reciprocalreviews/reciprocalapp): careful CI: schema drift check (note: uses pre-`declarative sync` `db diff --use-migra` workaround), generated-types check, pgTAP RLS tests (`supabase test db`).
- [colibri-hq/colibri](https://github.com/colibri-hq/colibri/tree/main/supabase): numbered schema files for ordering.
- Official: [declarative schemas](https://supabase.com/docs/guides/local-development/declarative-database-schemas), [CLI v3 migration notes](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3).
