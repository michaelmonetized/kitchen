# Kitchen

> **Codename.** Working title. The name changes before public launch.

**Your projects live in the cloud. Your editor sees them on disk. There is no git.**

Files are rows. Every save inserts a **Version**. Disk at `$HOME/Projects` is a **Mirror**, not the truth.

| Layer | What you get |
|-------|----------------|
| **Storage** | Files and folders are database rows; saves append history |
| **Sync** | WebSockets in seconds — no push/pull |
| **Work** | Personal: `$HOME/Projects/<project>/`. Org: `$HOME/Projects/<org>/<project>/` |
| **Collaboration** | Solo sync and Pierre merge now. Live pair later |

Web is tree, diff, blame, history, rollback, and ACL. You write code in your editor.

Language: [CONTEXT.md](./CONTEXT.md). Code is the source of truth. Do not grow a second docs site.

## Try it

**[kitchen-gilt-nine.vercel.app](https://kitchen-gilt-nine.vercel.app)** — web beta (Clerk dev, Convex production).

```bash
npm install && npm run build -w @kitchen/mirror-client
npx kitchen auth
npm run mirror
```

```bash
npm run build:cli
npx kitchen changes src/index.ts --limit 10
```

```bash
cd web && npm run ship
SMOKE_BASE_URL=https://kitchen-gilt-nine.vercel.app node web/scripts/smoke.mjs
node scripts/mirror-smoke.mjs
```

Vision and mission live on the site: `/vision`, `/mission`.

## Status

### Finished

- Clerk sign-in; username onboarding (`/app/onboarding`, `/app/account`); 301s on rename
- File tree; Pierre diff / blame / ACL / history / rollback (not a textarea editor)
- Fork merge UI; Convex live sync; landing + Vercel
- Mirror client: cloud ↔ disk, tree moves, offline queue
- `npx kitchen auth` / `npx kitchen changes`
- Public browse `/discover` and `/[username]/[project]`
- `.kitchen/docs` agent kit in mirrored projects
- Collab relay packages (spike only — not v0)

### Done in code (push Convex + Vercel to ship)

1. **Parent tree** — Org parents to the User root. `createProject` with no orgId is personal; with orgId is under the Org.
2. **Owner / Manager** — Org Project owner is the Org creator. Creator of the Project is Manager until they leave the Org or Owner revokes Manager. Access does not follow a leftover `owner` email on the Project after firing.
3. **FOSS fork** — `forkProject` copies a public Project into the current User. Button on `/[username]/[project]`.
4. **Public ACL on core queries** — tree/content/history allow anonymous `role:public: read`.
5. **Nested Mirror** — disk path `org/project` or `project`. mkdir at the right level creates a Project.
6. **Web new project** — personal create on the Projects page; org create in Settings.
7. **Tree-move rules** — reparent out of an Org is Owner/admin only.
8. **Username reclaim** — taking a slug drops redirects from that slug.
9. **Seed** — `internal.seed.demo`: Alice personal `notes`, Org `acme`/`billing` (Bob manager), public `flakebed` with hidden `.env`.

### Launch (do not skip)

Folded from the old GTM grill. Public launch is **not** item 3.

10. **No Product Hunt / Show HN / Indie Hackers / paid push** until this 60-second demo is true: Mirror running; save in a local editor on the nested path; web shows a new Version in history/blame — not a textarea. Hero copy matches that demo.
11. **Hero stays honest.** Never claim browser editing as the primary path. "No git" means no add/commit/push/pull/rebase — history and merge stay.

Live pair (Collab agent + checkpoint) is after this list.

## For agents

Read [CONTEXT.md](./CONTEXT.md) first. Use those words. Do not resurrect deleted docs, ADRs, plans, or `tasks/`.

Invariants:

1. Files are rows — User root, Org, and Project are `dir` files
2. Versions are insert-only — no upsert on content
3. Mirror is a view — web talks to the Sync Store directly
4. Sync is live
5. Merge is human — Pierre line-pick
6. Collab is protocol, not a fourth table

Product code: `./web` (Convex + Next). Mirror: `packages/mirror-client`. CLI: `packages/kitchen-cli`.

## Develop

```bash
npm install
npm run setup:env
cd web && npx convex dev          # terminal 1
cd web && npm run dev             # terminal 2 — http://localhost:3000
```
