import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { KIND_ORG, KIND_PROJECT, KIND_USER } from "./lib/tree";

export const demo = internalMutation({
  args: { force: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", "alice@example.com"))
      .unique();
    if (existing?.accountFileId && !args.force) {
      return { skipped: true, accountFileId: existing.accountFileId };
    }

    const now = Date.now();

    async function upsertUser(
      email: string,
      displayName: string,
      clerkId: string,
      username: string,
    ): Promise<Id<"users">> {
      const found = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", email))
        .unique();
      if (found) return found._id;
      return await ctx.db.insert("users", {
        clerkId,
        email,
        displayName,
        username,
        onboardingComplete: true,
        createdAt: now,
      });
    }

    const aliceId = await upsertUser(
      "alice@example.com",
      "Alice",
      "demo:alice",
      "alice",
    );
    const bobId = await upsertUser(
      "bob@example.com",
      "Bob",
      "demo:bob",
      "bob",
    );

    const aliceRoot = await ctx.db.insert("files", {
      type: "dir",
      name: "alice",
      parentId: undefined,
      properties: { kind: KIND_USER, owner: "alice@example.com" },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(aliceId, { accountFileId: aliceRoot });

    const notesId = await ctx.db.insert("files", {
      type: "dir",
      name: "notes",
      parentId: aliceRoot,
      properties: {
        kind: KIND_PROJECT,
        owner: "alice@example.com",
        "role:user": "write",
      },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });

    const orgId = await ctx.db.insert("files", {
      type: "dir",
      name: "acme",
      parentId: aliceRoot,
      properties: {
        kind: KIND_ORG,
        owner: "alice@example.com",
        displayName: "Acme",
        "org:acme": "alice@example.com",
      },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });

    const roleIds: Record<string, Id<"roles">> = {};
    for (const spec of [
      { name: "admin", permissions: ["read", "write", "admin"] },
      { name: "editor", permissions: ["read", "write"] },
      { name: "viewer", permissions: ["read"] },
      { name: "manager", permissions: ["read", "write"] },
    ] as const) {
      roleIds[spec.name] = await ctx.db.insert("roles", {
        orgFileId: orgId,
        name: spec.name,
        permissions: [...spec.permissions],
      });
    }

    await ctx.db.insert("user_roles", {
      userId: aliceId,
      roleId: roleIds.admin,
    });
    await ctx.db.insert("user_roles", {
      userId: bobId,
      roleId: roleIds.editor,
    });

    const billingId = await ctx.db.insert("files", {
      type: "dir",
      name: "billing",
      parentId: orgId,
      properties: {
        kind: KIND_PROJECT,
        owner: "alice@example.com",
        manager: "bob@example.com",
        "role:editor": "write",
        "role:viewer": "read",
        "role:manager": "write",
      },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("user_roles", {
      userId: bobId,
      roleId: roleIds.manager,
      projectFileId: billingId,
    });

    const flakebedId = await ctx.db.insert("files", {
      type: "dir",
      name: "flakebed",
      parentId: aliceRoot,
      properties: {
        kind: KIND_PROJECT,
        owner: "alice@example.com",
        "role:user": "write",
        "role:public": "read",
      },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });

    const readmeId = await ctx.db.insert("files", {
      type: "file",
      name: "README.md",
      parentId: flakebedId,
      mime: "text/markdown",
      properties: { "role:public": "read" },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });
    const versionId = await ctx.db.insert("versions", {
      fileId: readmeId,
      content: new TextEncoder().encode("# flakebed\nPublic Kitchen project.\n").buffer,
      authorUserId: aliceId,
    });
    await ctx.db.patch(readmeId, { currentVersionId: versionId });

    const envId = await ctx.db.insert("files", {
      type: "file",
      name: ".env",
      parentId: flakebedId,
      mime: "text/plain",
      properties: { "role:public": "deny" },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });
    const envVersion = await ctx.db.insert("versions", {
      fileId: envId,
      content: new TextEncoder().encode("SECRET=nope\n").buffer,
      authorUserId: aliceId,
    });
    await ctx.db.patch(envId, { currentVersionId: envVersion });

    return {
      skipped: false,
      aliceId,
      bobId,
      notesId,
      orgId,
      billingId,
      flakebedId,
    };
  },
});
