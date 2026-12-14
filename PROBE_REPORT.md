# Probe: Supabase local dev loop in a Claude Code cloud session

Date: 2026-12-14 · Supabase CLI 3.6.0 · Docker 29.9.3

## Verdict

**The whole loop works**: `supabase start`, declarative sync, `db reset` and RLS all behave correctly. It needs **two non-default things**, though:

1. **`dockerd` is not running and the documented service script fails**, so the daemon has to be started by hand (`dockerd &`). This is a workaround, and it's needed in **every** session, including ones restored from the setup-script snapshot.
2. **The default network allowlist can't pull Supabase's images.** `ghcr.io` and `public.ecr.aws` are allowed, but their blob CDNs aren't. I created a personal environment `supabase-starter` that adds one host, `pkg-containers.githubusercontent.com`. You approved it with a card during the session.

Everything else uses the documented default path.

## Confirmed cloud

```
Linux vm 6.18.44-fc-v1607 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux
CLAUDE_CODE_REMOTE=true
```
4 vCPU, 16 GB RAM, no swap. Firecracker VM, PID 1 is `/process_api` (no systemd), cgroup v1.

## 1. Docker

The `docker`/`dockerd` binaries are installed, but the daemon isn't running:

```
failed to connect to the docker API at unix:///var/run/docker.sock; ... connect: no such file or directory
```

The stock init script fails:

```
$ service docker start
/etc/init.d/docker: 62: ulimit: error setting limit (Operation not permitted)
```
(It runs `ulimit -Hn 524288`, but the hard limit is 20000 and can't be raised in this VM.)

**Workaround:** run `dockerd` directly. It's ready in about 1 s (storage driver overlayfs with the containerd snapshotter). It logs harmless nftables warnings. `docker run hello-world` works (1.8 s, pulled from Docker Hub). Docker inherits the agent proxy and CA with no extra config.

The docs ([cloud-environments](https://code.claude.com/docs/en/cloud-environments)) say:
> "Docker is available for running containerized services. Ask Claude to run `docker compose up` to start your project's services."

They never say the daemon has to be started, or how. So [anthropics/claude-code#53430](https://github.com/anthropics/claude-code/issues/53430) is still accurate.

### Registry access on the default allowlist

| Registry | Result |
|---|---|
| `public.ecr.aws` | manifest OK, blobs **blocked**: `d2glxqk2uabbnd.cloudfront.net ... Forbidden (agent proxy: no rule or network setting allows this host)` |
| `ghcr.io` | manifest OK, blobs **blocked**: `pkg-containers.githubusercontent.com ... Forbidden` |
| Docker Hub | worked for `hello-world`, then `429 Too Many Requests` on `registry-1.docker.io` a few minutes later (anonymous rate limit, presumably a shared egress IP) |

So on the default allowlist, `public.ecr.aws` and `ghcr.io` are listed but can't actually pull anything. Docker Hub is unreliable.

## 2. Supabase CLI + `supabase start`

**Install:** the official Linux method is the `.deb` from GitHub Releases. Download took 2.9 s, `dpkg -i` took 0.9 s. (`gh api repos/supabase/cli/...` is refused because that repo is outside this session's GitHub scope. Plain `curl` to github.com release downloads works.)

**First `supabase start` (default allowlist)** failed after 6 s:
```
ExperimentalStackStartError ... Get "https://pkg-containers.githubusercontent.com/ghcrblobs15/blobs/sha256:11c2..." :
Forbidden (agent proxy: no rule or network setting allows this host)
```
The CLI tries the `public.ecr.aws/supabase/cli/*` mirror first (blocked CDN), then `ghcr.io/supabase/cli/*` (blocked CDN). These are the images pinned in `supabase/supabase.lock`.

**After allowing `pkg-containers.githubusercontent.com`:**

| Step | Time |
|---|---|
| `supabase stack install` (cold pull, 12 images, 2.6 GB) | 19 s |
| `supabase start` (default: DB up, other services lazy/"sleeping") | 15–18 s |
| `supabase start --eager` (all 11 containers up, images cached) | 15 s |
| `supabase start --eager -x realtime,storage,functions,studio,mail,analytics,pooler` | **4 s** |
| `supabase db reset` (2 migrations) | 4 s |

Memory (`free -m` used / `docker stats`):
- Full stack: about 2.5 GB used system-wide. Biggest containers: analytics 494 MiB, studio 241, realtime 197, storage 182, db 139, pgmeta 104, functions 84. Auth, rest and mail are under 10 MiB each.
- Slim (db + rest + auth): about 860 MB system-wide, containers about 100 MiB total.

REST (`/rest/v1/`), auth (`/auth/v1/health`) and Studio all answer over HTTP on 127.0.0.1. Ports are random per stack, as CLAUDE.md expects, so read them from `supabase status --env` (which outputs JSON; `-o env` is rejected in v3).

Telemetry noise: every command tries `eu.i.posthog.com`, which is blocked and prints `[PostHog] ... not delivered`. Setting `DO_NOT_TRACK=1` or `SUPABASE_TELEMETRY_DISABLED=1` silences it (verified).

## 3. Declarative-schema round trip

`supabase/schemas/notes.sql`: table + `enable row level security` + a select policy. `schema_paths` is left at its default (`./schemas` via `[experimental.pgdelta]`, which is enabled by default in v3 config).

- `supabase db schema declarative sync -f add_notes --apply` → wrote `migrations/<ts>_add_notes.sql` and applied it (8 s). Quirks in the generated SQL:
  - Columns get reordered: the FK column `owner_id` ends up after the `CONSTRAINT notes_pkey` line (valid SQL, but it differs from the source file).
  - The migration includes explicit `REVOKE`/`GRANT` noise for every role on both the table and the sequence, including `GRANT ... ON TABLE notes TO anon, authenticated` (the default privileges, made explicit).
- Edit: add a `title` column, and replace the policy with a `for all ... with check` one. Sync again → a clean diff: `DROP POLICY` / `ADD COLUMN` / `CREATE POLICY` (6 s).
- `sync --exit-code` afterwards → `No schema changes found`.
- `supabase db reset` → replays both migrations, OK (4 s).
- RLS smoke test via psql: as `authenticated` with `sub` = user B → 0 rows; user A → 1 row. ✅

I didn't commit the schema or migration files from this test; the deliverable is only this report.

## 4. Environment setup script

This is saved on the new personal environment **`supabase-starter`** (allowlist: defaults + `pkg-containers.githubusercontent.com`). I tested it end to end in this VM from a clean state (CLI uninstalled, images wiped, daemon stopped): **23 s**, exit 0, 2.6 GB in `/var/lib/docker`. It hasn't run in a fresh session yet.

```bash
#!/bin/bash
set -euxo pipefail
# 1. Supabase CLI, pinned (official Linux method: .deb from GitHub Releases)
SUPABASE_VERSION=3.6.0
curl -fsSL -o /tmp/supabase.deb "https://github.com/supabase/cli/releases/download/v${SUPABASE_VERSION}/supabase_${SUPABASE_VERSION}_linux_amd64.deb"
dpkg -i /tmp/supabase.deb && rm /tmp/supabase.deb
# 2. dockerd is installed but not running; /etc/init.d/docker fails (ulimit -Hn not permitted)
dockerd >/var/log/dockerd.log 2>&1 &
timeout 30 sh -c 'until docker info >/dev/null 2>&1; do sleep 1; done'
# 3. Pre-pull exactly the images supabase/supabase.lock pins
if [ -d supabase-starter ]; then (cd supabase-starter && supabase stack install --frozen); fi
# 4. Stop dockerd cleanly so the snapshot of /var/lib/docker is consistent
kill "$(cat /var/run/docker.pid)"
timeout 30 sh -c 'while [ -e /var/run/docker.pid ]; do sleep 1; done'
```

**What the setup script can't do: start the daemon for each session.** The docs say:
> "The cache is a filesystem snapshot, so it keeps what the setup script writes to disk and loses anything that was only running."

So every session still has to run `dockerd >/var/log/dockerd.log 2>&1 &` before `supabase start`. With the cached images, starting the daemon and then `supabase start --eager` took about 15 s here. The one place to put this is a `SessionStart` hook in `.claude/settings.json`, or a line in CLAUDE.md telling agents to run it. I'd go with the hook, so agents don't have to remember.

Also, during this probe the session's worker process restarted, and **the hand-started `dockerd` died with it** (containers gone; the stack record was left behind). From another branch, `supabase stack destroy --stack default` answered `No managed stack named "default" was found`, but destroying it by ID (`--stack 8d98833e`) worked. Any hook should start `dockerd` only if `docker info` fails, so it's safe to rerun.

Two caveats:
- **Lockfile changes:** if `supabase.lock` changes (CLI or service upgrade), the snapshot's images go stale and `supabase start` pulls the new ones at session time. The cache also expires after roughly two days. Bumping `SUPABASE_VERSION` in the script triggers a rebuild.
- **Fork protection:** the script skips step 3 silently if the repo directory isn't named `supabase-starter`.

## Opinions

- **For agents, the loop is good.** Starts take 4–15 s, `db reset` 4 s, and the declarative sync behaves. The 16 GB VM has plenty of headroom even for the full stack. I'd still default agents to the slim `-x realtime,storage,functions,studio,mail,analytics,pooler` set for schema work, and bring up the full stack only when a feature needs it.
- **"One way" breaks in two places, both outside this repo:** the hand-started `dockerd`, and the extra allowlist host. Both look like Anthropic-side gaps: the docs claim Docker support and list `ghcr.io`/`public.ecr.aws` as allowed. They seem worth reporting upstream: reopen #53430, and add the blob CDN hosts to the default list.
- **The generated migrations are noisier than hand-written ones** (explicit grants, column reorder). That's fine as long as `schemas/` stays the source of truth, but reviewers should expect it.
- **Don't use Docker Hub as the fallback:** its anonymous rate limit hits fast from this egress.
