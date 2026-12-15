# supabase-starter

## Dev env

Local dev ([Supabase local development guide](https://supabase.com/docs/guides/local-development)):

```sh
pnpm install
pnpm supabase start
pnpm dev
```

### Schema changes

Edit the schema, then generate and apply a migration ([declarative schemas](https://supabase.com/docs/guides/local-development/declarative-database-schemas)):

```sh
pnpm supabase db schema declarative sync -f <change_name> --apply
pnpm gen:types
```

### Tests

RLS tests ([pgTAP](https://supabase.com/docs/guides/database/postgres/testing-row-level-security)):

```sh
pnpm supabase test db
```
