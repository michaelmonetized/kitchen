# AGENTS.md — Kitchen

Instructions for autonomous agents (`gx`, `./loop.sh`, Cursor, Grok).

## Product location

**All web/cloud application code lives in `./web`.**

- Convex backend: `web/convex/`
- Next.js frontend: `web/src/`
- Collab packages (shared): `packages/collab-*`

## Before coding

1. Read `tasks/README.md` and the current task file (`tasks/00N-*.md`)
2. Read `docs/the-kitchen-way.md` for the mental model
3. Use terms from `GLOSSARY.md`

## Kitchen invariants (non-negotiable)

1. Files are rows — orgs/projects are `dir` files
2. Versions are insert-only — no upsert on content
3. Mirror is a view — web talks to Sync Store directly
4. Sync is live — Convex reactivity in `./web`; Lakebed `useQuery`/`useMutation` for capsule spikes
5. Merge is human — Pierre / line-pick UI
6. Collab → checkpoint — no `collab_sessions` table

## Fast verification commands

Prefer these fast-path commands (single-process `tsgo` + `oxlint`, <1s warm) over raw `npx tsc` or uncached `eslint`:

```bash
npm run check                          # incremental packages build + tsgo (web + convex) + oxlint (~0.6s)
npm run typecheck                      # tsgo across all packages, web, and convex (~1.5s)
npm run lint                           # oxlint across web/src and packages/*/src (~0.5s)
npm test                               # incremental collab build + spike:pair (~0.8s)
npm run verify:cli                     # fail-closed CLI auth verification (~1.4s)
SMOKE_BASE_URL=http://localhost:3000 npm run smoke:routes  # parallel route check with 10s timeout
NEXT_SKIP_BUILD_TYPECHECK=1 npm run build:web              # skip duplicate tsc in next build after `npm run check`
```

When starting Next.js dev in shells that export `NODE_ENV=production`, force `NODE_ENV=development npm run dev:web`. `.npmrc` sets `include=dev` so `npm install` always installs `devDependencies`.

## Build loop

```bash
./loop.sh                              # product tasks (001–014) — shipped
./loop-qa.sh                           # code QA tasks (tasks/qa/001–005)
node scripts/task-loop.mjs status      # product series (default)
KITCHEN_LOOP_SERIES=qa node scripts/task-loop.mjs status
KITCHEN_LOOP_MAX_ITER=3 ./loop-qa.sh   # capped QA run
```

`gx` profile matches `~/.config/zsh/aliases`:

```bash
grok --always-approve --effort max -m grok-composer-2.5-fast \
  --permission-mode bypassPermissions --reasoning-effort xhigh --todo-gate
```

## Task completion

Mark every `- [ ]` under **Done criteria** as `- [x]` in the task file. Run **Verify** commands before checking boxes.

## Stack (current — `./web`)

- Next.js 16 App Router, TypeScript, Tailwind
- Convex (Sync Store reference impl)
- Clerk (auth)
- Textarea editor (Monaco planned)

## Faster alternative: Lakebed

For **new greenfield spikes**, prefer [`npx lakebed`](https://docs.lakebed.dev/) when the goal is auth + live DB + WebSocket mutations without manual wiring:

```bash
npx lakebed new kitchen-spike --template todo
cd kitchen-spike && npx lakebed dev          # guest auth + useQuery/useMutation
npx lakebed auth as alice                    # dev identity
npx lakebed db list --port 3000              # inspect tables
npx lakebed deploy                           # ship capsule
```

Lakebed ships `ctx.auth`, typed `ctx.db`, and client hooks out of the box — maps directly to Kitchen's live sync invariant. Capsules are Preact + `server/index.ts`, not Next.js. Tasks 001–014 target `./web` (Convex path); do not rip out `./web` unless explicitly replanning.

See [learning-records/0002-lakebed-alternative.md](./learning-records/0002-lakebed-alternative.md).

## Environment (use authorized CLIs)

Local zsh has **Lakebed**, Convex, Clerk, Vercel, and Sentry CLIs. **Do not use placeholder keys** when CLIs are available.

```bash
npx lakebed auth login              # if deploying capsules
npx lakebed auth status
```

```bash
bash scripts/setup-env.sh          # pull Clerk + Convex + Vercel env
cd web && clerk env pull --file .env.local
cd web && npx convex dev --once
cd web && vercel env pull .env.vercel --yes
```

Kitchen Clerk app: `app_3FKGf5FjU0xo2auiacRVidD84r0`  
Convex: `hustle-testing/kitchen` (dev deployment in `.env.local`)  
Vercel: `hustle-launch/kitchen`

## Out of scope

- Git in the product UX
- Built-in voice/chat
- Required per-editor plugins for pairing