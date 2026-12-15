# supabase-starter

## Dev env

```sh
pnpm install
pnpm supabase start  # docker/native runtime: https://supabase.com/docs/guides/local-development/docker-and-native-runtimes
pnpm dev
```

Each worktree gets its own [local stack](https://supabase.com/docs/guides/local-development/running-multiple-local-projects), tied to the git branch: run `pnpm supabase stack destroy` before removing a worktree or switching branches.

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
