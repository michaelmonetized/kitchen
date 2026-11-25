# Kitchen

Kitchen is a cloud project store: **File**s are rows, **Version**s are insert-only, the local disk is a **Mirror**. There is no git ceremony.

## Language

### Core

**Kitchen**:
The codename for this project store. Not the final product name.
_Avoid_: The app, the platform, cloud IDE

**No git**:
Kitchen tracks mutations as insert-only **Version** rows on every save. History and merge remain; `add` / `commit` / `push` / `pull` / `rebase` do not.
_Avoid_: No version control, no history, git killer

**Sync Store**:
The authoritative cloud backend that persists users, roles, files, and versions and broadcasts changes over WebSockets.
_Avoid_: Database, backend, Convex (unless naming the reference implementation)

**File**:
A Sync Store row: a directory (`type: dir`) or leaf content (`type: file`). A User root, an Org, and a Project are `dir` files. When talking about the OS, say **local file** or **mirrored path**.
_Avoid_: Blob, document, node

**Version**:
An append-only row of a File's bytes at one instant. Saving inserts. Concurrent edits produce parallel versions.
_Avoid_: Commit, snapshot, revision

**Insert-only versioning**:
File content changes always insert a new Version. Upsert of version content is forbidden.
_Avoid_: Save, update (say "insert a version")

**Version author**:
The `authorUserId` on a Version — who inserted those bytes. Pierre blame maps lines to version authors.
_Avoid_: Commit author, file owner (as the blame source)

### Tree

**User**:
An authenticated person. Their root File is a parentless `dir` that holds their Orgs and personal Projects. One word for the person and that root.
_Avoid_: Account, member (as the entity name)

**Org**:
A `dir` File under a User. Optional. Contains only Projects. On disk it is a real folder: `$HOME/Projects/<org>/`.
_Avoid_: Team, workspace, account

**Project**:
A `dir` File under a User (personal) or under an Org. The codebase. Names are unique among siblings — two Orgs may both contain `billing`; a User cannot have a personal Project and an Org with the same name.
_Avoid_: Repo, repository, codebase

**Owner**:
The User who holds a Project. A personal Project is owned by the User who parents it. An Org Project is owned by the User who created the Org — not by the User who created the Project. If Bob creates `billing` in Alice's Org `acme`, Alice is the Owner of `billing`.
_Avoid_: Super-owner (same person as the Org creator), first admin

**Manager**:
The User who created an Org Project. They write and do day-to-day admin on that Project (files, ACL, invites) until they leave the Org or the Owner revokes Manager. They cannot change Owner, reparent the Project out of the Org, or delete the Org. Bob is Manager of `billing` until he leaves `acme` or Alice pulls him off it; then he has nothing on it.
_Avoid_: Owner, admin (a Role you can grant to anyone)

**Mirror**:
The local filesystem projection at `$HOME/Projects`. Personal Project: `$HOME/Projects/<project>/`. Org Project: `$HOME/Projects/<org>/<project>/`.
_Avoid_: Clone, checkout, working copy, sync folder

**Mirror client**:
The desktop process that keeps the Mirror and the Sync Store in sync both ways.
_Avoid_: Sync daemon, desktop app (when meaning an IDE)

**Tree move**:
A change to a File's `parentId` and/or `name` — not a Version insert. Moving a Project into an Org is a tree move on disk and in the Sync Store.
_Avoid_: Move commit, git mv, rename version

**Soft delete**:
`properties.deleted = "true"` on a File. The row and its Versions remain. Tree walks skip it. Retention is infinite.
_Avoid_: Hard delete, purge, trash (as an entity)

### Access

**Role**:
A named permission bundle on an Org. Files grant `read` or `write` via `role:{name}` properties. Roles do not outrank the Owner.
_Avoid_: Group, ACL entry, policy

**Public ACL**:
`role:public: read` lets anyone read that File's tree, content, and version history. A child `role:public: deny` hides that node from the public tree.
_Avoid_: Public write, redacted-but-listed secrets

**FOSS fork**:
A copy of a public Project's visible files into the forking User as a personal Project. The forker owns inserts from that snapshot forward. There is no pull request.
_Avoid_: Pull request, git fork

**Web client**:
Browser surface for tree, Pierre diff/blame, version history, rollback, merge, and ACL. Not a code editor.
_Avoid_: Web IDE, cloud editor, textarea editor (as the product)

**Kitchen CLI**:
`npx kitchen auth` (interactive login) and `npx kitchen changes <path>` (version history). Agents on private paths fail closed until a human has authed.
_Avoid_: Kitchen MCP, paste-token auth, in-app summarize

**Agent discovery kit**:
`.kitchen/docs/` inside a mirrored Project — enough for a coding harness to notice Kitchen and call the CLI. Not a product LLM.
_Avoid_: Kitchen AI, summarize feature, copilot (as a Kitchen feature)

### Sync and merge

**Live sync**:
Realtime propagation of durable File and Version changes to connected clients over WebSockets.
_Avoid_: Polling, pull, fetch latest

**Offline queue**:
Local saves while disconnected, flushed on reconnect. Divergence becomes a fork, then Pierre Merge.
_Avoid_: Fail-closed offline, auto-merge on reconnect

**Pierre Merge**:
A human line-pick between two Versions that inserts a new Version.
_Avoid_: Auto-merge, conflict resolution (unless naming the UX step)

**Live collab**:
Simultaneous editing of one File in an ephemeral session until a Checkpoint inserts a Version. Not v0. Distinct from live sync.
_Avoid_: Realtime sync (when you mean durable propagation)

**Collab session**:
Ephemeral room on one File. Not a Sync Store table.
_Avoid_: Room table, chat channel, fourth entity

**Checkpoint**:
The collab session inserts a Version. Ephemeral ops become durable.
_Avoid_: Autosave (when you mean a solo Mirror save), commit

**Collab agent**:
Per-machine bridge between the Mirror file and the collab relay. Editor-agnostic. Not v0.
_Avoid_: Sync daemon (solo), IDE plugin (required)
