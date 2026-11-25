import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { assertCanWrite, hasAdmin } from "./lib/authz";
import { assertValidParent } from "./lib/invariants";
import { requireUser } from "./lib/session";
import {
  KIND_PROJECT,
  assertSiblingNameFree,
  isOrgFile,
  isProjectFile,
  isUserRoot,
  ownerEmailOf,
  resolveTenancy,
} from "./lib/tree";

export const insert = mutation({
  args: {
    parentId: v.optional(v.id("files")),
    type: v.union(v.literal("dir"), v.literal("file")),
    name: v.string(),
    mime: v.optional(v.string()),
    properties: v.optional(v.record(v.string(), v.string())),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const now = Date.now();

    const parent = args.parentId ? await ctx.db.get(args.parentId) : null;
    assertValidParent(args.type, args.parentId, parent);

    if (args.parentId) {
      await assertCanWrite(ctx, user._id, args.parentId);
    }

    if (args.parentId) {
      const siblings = await ctx.db
        .query("files")
        .withIndex("by_parent", (q) => q.eq("parentId", args.parentId))
        .collect();
      if (siblings.some((s) => s.name === args.name)) {
        throw new Error("SIBLING_NAME_CONFLICT");
      }
    }

    return await ctx.db.insert("files", {
      type: args.type,
      name: args.name,
      parentId: args.parentId,
      mime: args.mime,
      properties: args.properties ?? {},
      forked: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateMetadata = mutation({
  args: {
    fileId: v.id("files"),
    name: v.optional(v.string()),
    parentId: v.optional(v.id("files")),
    properties: v.optional(v.record(v.string(), v.string())),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const file = await ctx.db.get(args.fileId);
    if (!file) throw new Error("NOT_FOUND");

    await assertCanWrite(ctx, user._id, args.fileId);

    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    if (args.name !== undefined) patch.name = args.name;
    if (args.properties !== undefined) patch.properties = args.properties;
    if (args.parentId !== undefined) {
      const parent = await ctx.db.get(args.parentId);
      assertValidParent(file.type, args.parentId, parent);
      if (!parent) throw new ConvexError("NOT_FOUND");

      const currentParent = file.parentId ? await ctx.db.get(file.parentId) : null;
      const movingProject = isProjectFile(file, currentParent);
      const destIsOrg = isOrgFile(parent);
      const destIsUser = isUserRoot(parent);

      if (movingProject && (destIsOrg || destIsUser)) {
        const from = await resolveTenancy(ctx, args.fileId);
        if (from.org) {
          if (!(await hasAdmin(ctx, user._id, from.org._id))) {
            throw new ConvexError("FORBIDDEN");
          }
        }
        if (destIsOrg && !(await hasAdmin(ctx, user._id, parent._id))) {
          throw new ConvexError("FORBIDDEN");
        }
        await assertSiblingNameFree(ctx, args.parentId, args.name ?? file.name, args.fileId);
        const nextProps: Record<string, string> = {
          ...(args.properties ?? file.properties),
          kind: KIND_PROJECT,
        };
        if (destIsOrg) {
          const orgOwner = ownerEmailOf(parent);
          if (orgOwner) nextProps.owner = orgOwner;
        } else {
          const userOwner = ownerEmailOf(parent);
          if (userOwner) nextProps.owner = userOwner;
          delete nextProps.manager;
        }
        patch.properties = nextProps;
      } else {
        await assertCanWrite(ctx, user._id, args.parentId);
      }

      patch.parentId = args.parentId;
    }

    await ctx.db.patch(args.fileId, patch);
    return args.fileId;
  },
});

export const markDeleted = mutation({
  args: { fileId: v.id("files") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const file = await ctx.db.get(args.fileId);
    if (!file) throw new Error("NOT_FOUND");

    await assertCanWrite(ctx, user._id, args.fileId);

    await ctx.db.patch(args.fileId, {
      properties: { ...file.properties, deleted: "true" },
      updatedAt: Date.now(),
    });
    return args.fileId;
  },
});

export const setCurrentVersion = mutation({
  args: {
    fileId: v.id("files"),
    versionId: v.id("versions"),
    forked: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await assertCanWrite(ctx, user._id, args.fileId);

    const version = await ctx.db.get(args.versionId);
    if (!version || version.fileId !== args.fileId) {
      throw new Error("INVALID_VERSION");
    }

    await ctx.db.patch(args.fileId, {
      currentVersionId: args.versionId,
      forked: args.forked,
      updatedAt: Date.now(),
    });
  },
});