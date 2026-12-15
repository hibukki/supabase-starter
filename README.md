# supabase-starter

Goal: build an ideal, tidy Supabase starter.

## Dev env

Local dev ([Supabase local development guide](https://supabase.com/docs/guides/local-development)):

```sh
pnpm install
pnpm dev
```

Seeded user: `test@example.com` / `local-dev-password`.

Local URLs and keys (Studio, Mailpit, ...):

```sh
pnpm supabase status
```

### Schema changes

Edit the schema, then generate a migration and rebuild the local DB ([declarative schemas daily workflow](https://supabase.com/docs/guides/local-development/cli-workflows#making-schema-changes)):

```sh
pnpm supabase db schema declarative sync -f <change_name> --no-apply
pnpm db:reset
pnpm gen:types
```

To change a migration that isn't on `main` yet, delete it, then run the above:

```sh
rm supabase/migrations/<timestamp>_<change_name>.sql
```

Storage buckets are declared in `supabase/config.jsonc` (`storage.buckets`), `pnpm db:reset` creates them locally ([sync storage buckets](https://supabase.com/docs/guides/local-development/database-migrations#sync-storage-buckets)).

### Edge Functions

`pnpm dev` serves `supabase/functions/<name>/index.ts` and reloads it on save ([Edge Functions dev environment](https://supabase.com/docs/guides/functions/development-environment)). Pin each function's `deno.json` imports to exact versions ([npm security](https://supabase.com/docs/guides/security/npm-security#edge-functions-specifics)).

Tests ([Deno, fetch mocked](https://supabase.com/docs/guides/functions/unit-test)) and type checks:

```sh
pnpm check:functions
```

### Tests

RLS tests ([pgTAP](https://supabase.com/docs/guides/database/postgres/testing-row-level-security), with [test helpers](https://supabase.com/docs/guides/local-development/testing/pgtap-extended) fetched from database.dev, so it needs internet):

```sh
pnpm supabase test db
```

### Checks

Same as CI ([ci.yml](.github/workflows/ci.yml), [drift checks](https://supabase.com/docs/guides/deployment/managing-environments)):

```sh
pnpm check
```

## Deploy

Pushes to `main` run CI, then push `supabase/config.jsonc`, its Storage buckets, migrations and Edge Functions to prod, then deploy the frontend to Cloudflare Workers ([ci.yml](.github/workflows/ci.yml)). Keep migrations and Edge Functions backward-compatible: open tabs still run the previous frontend.

Setup: a GitHub environment `production`, limited to `main`, with secrets:

- `SUPABASE_ACCESS_TOKEN`, [scoped](https://supabase.com/docs/guides/platform/personal-access-tokens) to the project:
  - read-write: Project Settings (broad, it can delete the project, but updating auth config requires it), Auth Config, Edge Functions
  - read: API Keys, API Key Secrets, Database, Database Config, Connection Pooling, Storage Config, Realtime Config, Data API Config, Add-ons, Network Restrictions, SSL Enforcement
- `SUPABASE_DB_PASSWORD`
- `CLOUDFLARE_API_TOKEN` ("Edit Cloudflare Workers" template)
- `CLOUDFLARE_ACCOUNT_ID`

The Supabase GitHub integration's "Deploy to production" stays off, so only CI changes prod's config and schema.
