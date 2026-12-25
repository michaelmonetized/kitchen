import { query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { isLegacyOrgFile } from "./lib/account";
import { canRead, canWrite } from "./lib/authz";
import { computeBlame } from "./lib/blame";
import { isDeleted } from "./lib/deleted";
import { requireUser } from "./lib/session";
import { getVersionHeads } from "./lib/versionHeads";

const textDecoder = new TextDecoder();

function decodeVersionContent(content: ArrayBuffer) {
  return textDecoder.decode(new Uint8Array(content));
}

function createAuthorLabelResolver(ctx: QueryCtx) {
  const cache = new Map<Id<"users">, Promise<string>>();
  return (authorUserId: Id<"users">): Promise<string> => {
    let pending = cache.get(authorUserId);
    if (!pending) {
      pending = ctx.db
        .get(authorUserId)
        .then(
          (author) => author?.displayName ?? author?.email ?? String(authorUserId),
        );
      cache.set(authorUserId, pending);
    }
    return pending;
  };
}

export const projectsForUser = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const projects: {
      org: { _id: Id<"files">; name: string } | null;
      account: { _id: Id<"files">; name: string } | null;
      project: Doc<"files">;
      mirrorName: string;
    }[] = [];
    const seenProjectIds = new Set<Id<"files">>();

    if (user.accountFileId) {
      const account = await ctx.db.get(user.accountFileId);
      if (account) {
        const children = await ctx.db
          .query("files")
          .withIndex("by_parent_type", (q) =>
            q.eq("parentId", account._id).eq("type", "dir"),
          )
          .collect();
        for (const child of children) {
          if (isDeleted(child.properties)) continue;
          if (!(await canRead(ctx, user._id, child._id))) continue;
          seenProjectIds.add(child._id);
          projects.push({
            org: null,
            account: { _id: account._id, name: account.name },
            project: child,
            mirrorName: child.name,
          });
        }
      }
    }

    const assignments = await ctx.db
      .query("user_roles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    const orgIds = new Set<Id<"files">>();
    for (const assignment of assignments) {
      const role = await ctx.db.get(assignment.roleId);
      if (role) orgIds.add(role.orgFileId);
    }

    for (const orgId of orgIds) {
      const org = await ctx.db.get(orgId);
      if (!org || !isLegacyOrgFile(org)) continue;

      const children = await ctx.db
        .query("files")
        .withIndex("by_parent_type", (q) =>
          q.eq("parentId", org._id).eq("type", "dir"),
        )
        .collect();
      for (const child of children) {
        if (isDeleted(child.properties)) continue;
        if (seenProjectIds.has(child._id)) continue;
        if (!(await canRead(ctx, user._id, child._id))) continue;
        seenProjectIds.add(child._id);
        projects.push({
          org: { _id: org._id, name: org.name },
          account: null,
          project: child,
          mirrorName: child.name,
        });
      }
    }

    return projects.sort((a, b) => a.mirrorName.localeCompare(b.mirrorName));
  },
});

export const children = query({
  args: { parentId: v.id("files") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (!(await canRead(ctx, user._id, args.parentId))) return [];

    const rows = await ctx.db
      .query("files")
      .withIndex("by_parent", (q) => q.eq("parentId", args.parentId))
      .collect();

    const visible = [];
    for (const row of rows) {
      if (isDeleted(row.properties)) continue;
      if (await canRead(ctx, user._id, row._id)) visible.push(row);
    }
    return visible;
  },
});

export const listProjectTree = query({
  args: { projectId: v.id("files") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (!(await canRead(ctx, user._id, args.projectId))) return [];

    const project = await ctx.db.get(args.projectId);
    if (!project || project.type !== "dir") return [];

    const nodes: {
      _id: Id<"files">;
      parentId: Id<"files">;
      name: string;
      type: "dir" | "file";
      forked: boolean;
    }[] = [];

    async function walk(parentId: Id<"files">) {
      const rows = await ctx.db
        .query("files")
        .withIndex("by_parent", (q) => q.eq("parentId", parentId))
        .collect();

      for (const row of rows) {
        if (isDeleted(row.properties)) continue;
        if (!(await canRead(ctx, user._id, row._id))) continue;
        nodes.push({
          _id: row._id,
          parentId,
          name: row.name,
          type: row.type,
          forked: row.forked,
        });
        if (row.type === "dir") await walk(row._id);
      }
    }

    await walk(args.projectId);
    return nodes;
  },
});

export const getFile = query({
  args: { fileId: v.id("files") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const file = await ctx.db.get(args.fileId);
    if (!file) return null;
    if (!(await canRead(ctx, user._id, file._id))) return null;
    return file;
  },
});

export const getFileWithContent = query({
  args: { fileId: v.id("files") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const file = await ctx.db.get(args.fileId);
    if (!file || file.type !== "file") return null;
    if (!(await canRead(ctx, user._id, file._id))) return null;

    const writable = await canWrite(ctx, user._id, file._id);

    if (!file.currentVersionId) {
      return { file, content: null, version: null, canWrite: writable };
    }

    const version = await ctx.db.get(file.currentVersionId);
    if (!version) return { file, content: null, version: null, canWrite: writable };

    const content = decodeVersionContent(version.content);
    return { file, content, version, canWrite: writable };
  },
});

/** Mirror client sync payload — fork policy A: author's head only when forked. */
export const mirrorFileSync = query({
  args: { fileId: v.id("files") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const file = await ctx.db.get(args.fileId);
    if (!file || file.type !== "file") return null;
    if (!(await canRead(ctx, user._id, file._id))) return null;

    if (!file.forked) {
      if (!file.currentVersionId) {
        return { file, content: null, version: null };
      }
      const version = await ctx.db.get(file.currentVersionId);
      if (!version) return { file, content: null, version: null };
      return { file, content: decodeVersionContent(version.content), version };
    }

    const heads = await getVersionHeads(ctx, args.fileId);
    const userHead = heads
      .filter((head) => head.authorUserId === user._id)
      .sort((a, b) => b._creationTime - a._creationTime)[0];

    if (!userHead) {
      return { file, content: null, version: null };
    }

    return {
      file,
      content: decodeVersionContent(userHead.content),
      version: userHead,
    };
  },
});

export const getForkMergeContext = query({
  args: {
    fileId: v.id("files"),
    leftVersionId: v.optional(v.id("versions")),
    rightVersionId: v.optional(v.id("versions")),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const file = await ctx.db.get(args.fileId);
    if (!file || file.type !== "file") return null;
    if (!(await canRead(ctx, user._id, file._id))) return null;

    const heads = await getVersionHeads(ctx, args.fileId);

    const headPayload = heads
      .map((head) => ({
        _id: head._id,
        _creationTime: head._creationTime,
        content: decodeVersionContent(head.content),
      }))
      .sort((a, b) => a._creationTime - b._creationTime);

    let left = headPayload[0] ?? null;
    let right = headPayload[1] ?? null;

    if (args.leftVersionId && args.rightVersionId) {
      left =
        headPayload.find((h) => h._id === args.leftVersionId) ?? left;
      right =
        headPayload.find((h) => h._id === args.rightVersionId) ?? right;
    }

    return { file, heads: headPayload, left, right };
  },
});

export const listVersions = query({
  args: {
    fileId: v.id("files"),
    limit: v.optional(v.number()),
    cursor: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const file = await ctx.db.get(args.fileId);
    if (!file || !(await canRead(ctx, user._id, args.fileId))) return [];

    const offset = Math.max(0, args.cursor ?? 0);
    const limit = Math.max(0, args.limit ?? 50);
    if (limit === 0) return [];

    const taken = await ctx.db
      .query("versions")
      .withIndex("by_file", (q) => q.eq("fileId", args.fileId))
      .order("desc")
      .take(offset + limit);

    const slice = offset > 0 ? taken.slice(offset) : taken;
    const resolveAuthorLabel = createAuthorLabelResolver(ctx);

    return Promise.all(
      slice.map(async (ver) => ({
        _id: ver._id,
        _creationTime: ver._creationTime,
        authorUserId: ver.authorUserId,
        authorLabel: await resolveAuthorLabel(ver.authorUserId),
        parentVersionIds: ver.parentVersionIds,
        isCurrent: ver._id === file.currentVersionId,
      })),
    );
  },
});

export const getFileCompareContext = query({
  args: {
    fileId: v.id("files"),
    leftVersionId: v.optional(v.id("versions")),
    rightVersionId: v.optional(v.id("versions")),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const file = await ctx.db.get(args.fileId);
    if (!file || file.type !== "file") return null;
    if (!(await canRead(ctx, user._id, file._id))) return null;

    const rows = await ctx.db
      .query("versions")
      .withIndex("by_file", (q) => q.eq("fileId", args.fileId))
      .collect();

    const sortedRows = [...rows].sort(
      (a, b) => a._creationTime - b._creationTime,
    );

    const resolveAuthorLabel = createAuthorLabelResolver(ctx);

    let leftRow = sortedRows[sortedRows.length - 2] ?? sortedRows[0] ?? null;
    let rightRow = sortedRows[sortedRows.length - 1] ?? null;

    if (args.leftVersionId) {
      leftRow = sortedRows.find((ver) => ver._id === args.leftVersionId) ?? leftRow;
    }
    if (args.rightVersionId) {
      rightRow = sortedRows.find((ver) => ver._id === args.rightVersionId) ?? rightRow;
    }

    const versions = await Promise.all(
      sortedRows.map(async (ver) => ({
        _id: ver._id,
        _creationTime: ver._creationTime,
        authorUserId: ver.authorUserId,
        authorLabel: await resolveAuthorLabel(ver.authorUserId),
        isCurrent: ver._id === file.currentVersionId,
      })),
    );

    const leftContent = leftRow ? decodeVersionContent(leftRow.content) : null;
    const rightContent =
      rightRow === null
        ? null
        : leftRow && rightRow._id === leftRow._id
          ? leftContent!
          : decodeVersionContent(rightRow.content);

    const left = leftRow
      ? {
          _id: leftRow._id,
          _creationTime: leftRow._creationTime,
          authorUserId: leftRow.authorUserId,
          authorLabel: await resolveAuthorLabel(leftRow.authorUserId),
          content: leftContent!,
          isCurrent: leftRow._id === file.currentVersionId,
        }
      : null;

    const right = rightRow
      ? {
          _id: rightRow._id,
          _creationTime: rightRow._creationTime,
          authorUserId: rightRow.authorUserId,
          authorLabel: await resolveAuthorLabel(rightRow.authorUserId),
          content: rightContent!,
          isCurrent: rightRow._id === file.currentVersionId,
        }
      : null;

    return {
      file,
      versions,
      left,
      right,
      canWrite: await canWrite(ctx, user._id, file._id),
    };
  },
});

export const getFileBlame = query({
  args: {
    fileId: v.id("files"),
    versionId: v.optional(v.id("versions")),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const file = await ctx.db.get(args.fileId);
    if (!file || file.type !== "file") return null;
    if (!(await canRead(ctx, user._id, file._id))) return null;

    const rows = await ctx.db
      .query("versions")
      .withIndex("by_file", (q) => q.eq("fileId", args.fileId))
      .collect();

    const targetId = args.versionId ?? file.currentVersionId;
    const writable = await canWrite(ctx, user._id, file._id);
    if (!targetId) {
      return { file, lines: [] as ReturnType<typeof computeBlame>, canWrite: writable };
    }

    const target = rows.find((row) => row._id === targetId);
    if (!target) {
      return { file, lines: [] as ReturnType<typeof computeBlame>, canWrite: writable };
    }

    const chronology = rows
      .filter((row) => row._creationTime <= target._creationTime)
      .sort((a, b) => a._creationTime - b._creationTime);

    const resolveAuthorLabel = createAuthorLabelResolver(ctx);

    const snapshots = await Promise.all(
      chronology.map(async (ver) => ({
        _id: String(ver._id),
        _creationTime: ver._creationTime,
        authorUserId: String(ver.authorUserId),
        authorLabel: await resolveAuthorLabel(ver.authorUserId),
        content: decodeVersionContent(ver.content),
      })),
    );

    return { file, lines: computeBlame(snapshots), canWrite: writable };
  },
});