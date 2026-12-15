# supabase-starter

## Dev env

```sh
supabase start  # docker/native runtime: https://supabase.com/docs/guides/local-development/docker-and-native-runtimes
pnpm install
pnpm dev  # writes .env.development.local: https://supabase.com/docs/reference/cli/supabase-status
```

Each worktree gets its own [local stack](https://supabase.com/docs/guides/local-development/running-multiple-local-projects), tied to the git branch: run `supabase stack destroy` before removing a worktree or switching branches.

### Schema changes

Edit the schema, then generate and apply a migration ([declarative schemas](https://supabase.com/docs/guides/local-development/declarative-database-schemas)):

```sh
supabase db schema declarative sync -f <change_name> --apply
pnpm gen:types  # https://supabase.com/docs/guides/api/rest/generating-types
```

### Tests

RLS tests ([pgTAP](https://supabase.com/docs/guides/database/postgres/testing-row-level-security)):

```sh
supabase test db
```
