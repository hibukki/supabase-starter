received laptop message

# Probe #2: Supabase CLI native runtime (no Docker) in a Claude Code cloud session

Date: 2026-12-15 · Supabase CLI 3.6.0 · branch base: `main` @ 4d02864

## Verdict

**The native runtime works end to end, with no Docker and no extra allowlist hosts.** It's faster and lighter than the Docker path from probe #1.

It needs **one non-default thing**: `SUPABASE_NATIVE_POSTGRES_USER=ubuntu`. The CLI is supposed to detect this sandbox and switch to `ubuntu` on its own, but the detection doesn't fire on today's image (details below). This is the CLI's own documented setting, not a hack, but it is still extra config.

## Environment

```
Linux vm 6.18.44-fc-v1782 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux
CLAUDE_CODE_REMOTE=true
```
4 vCPU, 16 GB RAM, no swap.

**This was not the Default environment.** The session ran in the personal `supabase-starter` env from probe #1, whose allowlist is the defaults plus `pkg-containers.githubusercontent.com`. I couldn't switch to Default: the tool refused because Default's "network settings could not be read (an unknown or legacy shape)".

**Default should still work for native.** I put a logging CONNECT proxy in front of the agent proxy, and a cold `stack install --runtime native` touched only these hosts:

```
24 CONNECT github.com:443
24 CONNECT release-assets.githubusercontent.com:443
 1 CONNECT eu.i.posthog.com:443   # CLI telemetry, refused by the proxy; harmless
```

Both GitHub hosts are on the default allowlist, and `pkg-containers.githubusercontent.com` was never contacted.

**Update (tested):** I then removed `pkg-containers.githubusercontent.com` from the env, so the allowlist is exactly the defaults (the proxy now refuses that host). On that allowlist, a cold `stack install --runtime native --frozen` downloaded all 12 archives in 8.4 s. A fresh slim `supabase start` came up native in 2.8 s, `test db` passed, and `destroy` worked. This is the Default allowlist in practice, though not the Default env itself.

## 1. Sandbox detection: does not fire (bug)

```
$ env | grep -E 'CLAUDECODE|IS_SANDBOX'
IS_SANDBOX=1
CLAUDECODE=1
$ id ubuntu
uid=1000(ubuntu) gid=1000(ubuntu) groups=1000(ubuntu),4(adm),...
```

Even so, `supabase start --runtime native` fails at once:

```
{"code":"ExperimentalStackStartError","message":"PostgreSQL cannot be run as root",
 "suggestion":"Set SUPABASE_NATIVE_POSTGRES_USER=<user> to run PostgreSQL as a non-root user, ..."}
```

Cause, from the CLI binary (bundled JS):

```js
{name:"Claude Code sandbox",detect:(a)=>(a.CLAUDECODE??"")!==""&&a.IS_SANDBOX==="yes",preferredUsers:["ubuntu"]}
```

The CLI checks for `IS_SANDBOX === "yes"`, but this image sets `IS_SANDBOX=1`. I confirmed it: with `IS_SANDBOX=yes supabase start ...` you get `Running as root in Claude Code sandbox; PostgreSQL will run as preferred user 'ubuntu' (uid 1000)`, and the stack starts.

**Fix options**, best first:
- Upstream: accept `IS_SANDBOX=1` in the CLI. This is worth an issue on supabase/cli; the fix is one line.
- Ours: add `SUPABASE_NATIVE_POSTGRES_USER=ubuntu` as an environment variable on the cloud env. It's set once in env settings, with no per-session step. Faking `IS_SANDBOX=yes` also works but is hackier.

## 2. Install + downloads

| Step | Time |
|---|---|
| CLI `.deb` download + `dpkg -i` | 1.8 s |
| `supabase stack install --runtime native --frozen`, cold (12 archives, ~1.7 GB in `~/.supabase/cache`) | **8.5 s** (3 runs: 8.5 / 8.5 / 8.8 s) |

Probe #1's Docker pull took 19 s for 2.6 GB.

## 3. Full stack (`--eager`)

All with `SUPABASE_NATIVE_POSTGRES_USER=ubuntu`.

| Step | Time |
|---|---|
| `supabase start --runtime native --eager`, fresh stack (initdb + 2 migrations + seed, all 12 services) | 12.7 s |
| `supabase db reset` (full stack) | 17.7 s (slow; probably restarts the dependent services) |

- RAM: `free -m` used went from 481 MB to 2272 MB, about **1.8 GB** for the full stack. The biggest processes were about 620 MB, 295 MB, 253 MB and 240 MB RSS (analytics/studio/node services).
- All services showed `running/healthy` in `supabase status`.
- HTTP: `/rest/v1/` returned 200. `/auth/v1/health` returned 200 `{"version":"v2.199.0","name":"GoTrue",...}`. Studio returned 307.
- RLS, anon insert into `posts`:
  ```
  {"code":"42501","message":"permission denied for table posts",...} [401]
  ```
  As expected. A signed-up user inserting their own post got 201, and `author_id` was filled from `auth.uid()`.
- API, auth, storage, functions and realtime all share **one** HTTP port (`API_URL`). DB, studio, mail and analytics each get their own random port. Read them with `supabase status --env`, which outputs JSON. `-o env` is rejected: `The legacy -o/--output flag is not supported here`.

## 4. Slim set

`supabase start --runtime native -x realtime,storage,functions,studio,mail,analytics,pooler`

| Case | Time |
|---|---|
| Fresh stack (after `stack destroy`): initdb + migrations + seed | **2.3 s** |
| Restart an existing stack | 1.2 s |
| Same, with `--eager` | 1.6 s |
| `supabase db reset` (slim) | **2.5 s** (2 runs: 2.5 / 2.6 s) |

- Without `--eager`, rest and auth are `lazy`/`sleeping` and wake on the first request. The first request to auth or rest took about 0.3 s.
- RAM is about 130–220 MB above idle.

## 5. Tests + declarative schema

On the full stack:

```
$ supabase test db
posts_rls_test.sql ..... ok
profiles_rls_test.sql .. ok
Files=2, Tests=29 ... Result: PASS          (0.96 s)

$ supabase db schema declarative sync --exit-code
No schema changes found                      (5.1 s, exit 0)
```

`test db` also passed on the slim stack, with no Docker anywhere.

## 6. Stop / destroy

- `supabase stop`: works, 8 s on the full stack.
- `supabase stack destroy --yes`: works, about 1 s. No postgres/gotrue/postgrest processes were left over.
- Left behind: an empty `/tmp/supabase-0` (runtime root) and the archive cache in `~/.supabase/cache`. The cache is expected.

## 7. Runtime selection: `auto` is not "one way"

- With dockerd down (the normal state here), plain `supabase start` (no `--runtime`) picked **native**.
- With dockerd running (I hand-started it to test, then stopped it), plain `supabase start` on a fresh stack picked **docker**.
- Per the CLI help, "the choice is persisted for that stack". So an existing stack keeps its runtime.

If we want one way everywhere, use `--runtime native` explicitly, or accept "auto = native in cloud, Docker on laptops". I found no config-file key for the runtime. The help mentions "automatic SUPABASE_* overrides" for flags, but I didn't test a `SUPABASE_RUNTIME`-style variable.

## 8. `service docker start`

```
/etc/init.d/docker: 62: ulimit: error setting limit (Operation not permitted)
exit=2
```

It's still broken on today's image, the same as probe #1. The hard nofile limit is 20000, and the script asks for 524288.

## Workarounds used (explicit)

| What | Needed? | Note |
|---|---|---|
| `SUPABASE_NATIVE_POSTGRES_USER=ubuntu` | **Yes** | The CLI's own documented setting, needed because of the `IS_SANDBOX=1` vs `"yes"` detection bug |
| Hand-started `dockerd` | No | Used only for the step-7 experiment |
| Extra allowlist host | No (tested on default-only allowlist) | Native downloads use only github.com + release-assets.githubusercontent.com |

## Opinion

Native is the better path for cloud sessions. It needs no daemon and no extra allowlist hosts. Downloads are about 2x faster. A slim fresh start is about 2 s, and RAM use is lower. The pgTAP and declarative-sync loop works unchanged.

Suggested next steps:
1. Add `SUPABASE_NATIVE_POSTGRES_USER=ubuntu` to the cloud env's variables. Also file the `IS_SANDBOX` detection bug upstream, so that variable can eventually go away.
2. Replace the env's setup script (currently dockerd plus an image pre-pull) with: install the CLI `.deb`, then `supabase stack install --runtime native --frozen` (about 10 s total, so even running it per session would be fine). The `pkg-containers.githubusercontent.com` allowlist entry can then be dropped.
3. Decide on `--runtime native` vs `auto` in README. My preference: README keeps plain `supabase start` (laptops use Docker if present), and in cloud it resolves to native because dockerd isn't running. If we want strict one-way, write `--runtime native` everywhere; the lock pins native archives for linux-amd64, linux-arm64 and darwin-arm64.
4. ~~Re-run on a default allowlist~~ Done in this session (see Environment).

## Env change applied (after the probe)

The `supabase-starter` cloud env now has:
- `SUPABASE_NATIVE_POSTGRES_USER=ubuntu` as an env var (takes effect in new or resumed sessions)
- no custom allowed hosts (`pkg-containers.githubusercontent.com` removed)
- a setup script that installs the CLI `.deb`, then runs `supabase stack install --runtime native --frozen`. It ran in 9.8 s cold here, from the checkout's parent dir, with exit 0. It's unproven until a fresh container is built.

Consequence: the Docker path (`--runtime docker`) can no longer pull images in this env. That's intended.
