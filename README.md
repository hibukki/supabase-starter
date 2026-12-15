# supabase-starter

## Dev env

```sh
supabase start  # docker/native runtime: https://supabase.com/docs/guides/local-development/docker-and-native-runtimes
```

Each worktree gets its own [local stack](https://supabase.com/docs/guides/local-development/running-multiple-local-projects), tied to the git branch: run `supabase stack destroy` before removing a worktree or switching branches.

### Frontend

[React + Vite quickstart](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs). The stack's ports are random per worktree, so write `.env.local` from it:

```sh
supabase status --env --output-format text --override-name API_URL=VITE_SUPABASE_URL --override-name PUBLISHABLE_KEY=VITE_SUPABASE_PUBLISHABLE_KEY > .env.local
npm install
npm run dev
```

### Schema changes

Edit the schema, generate and apply a migration ([declarative schemas](https://supabase.com/docs/guides/local-development/declarative-database-schemas)), then regenerate the [types](https://supabase.com/docs/guides/api/rest/generating-types):

```sh
supabase db schema declarative sync -f <change_name> --apply
npm run gen:types
```

### Tests

RLS tests ([pgTAP](https://supabase.com/docs/guides/database/postgres/testing-row-level-security)):

```sh
supabase test db
```
