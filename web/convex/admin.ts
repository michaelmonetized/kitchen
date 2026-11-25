import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { ConvexError } from "convex/values";
import {
  defaultProjectProperties,
  ensureAccountForUser,
} from "./lib/account";
import {
  assertCanManageProject,
  assertCanWrite,
  canRead,
  canReadAnonymous,
  canWrite,
  hasAdmin,
} from "./lib/authz";
import { recordMetadataEvent } from "./lib/metadataAudit";
import { isOrg } from "./lib/invariants";
import { requireUser } from "./lib/session";
import {
  KIND_ORG,
  KIND_PROJECT,
  assertSiblingNameFree,
  isOrgFile,
  managerEmailOf,
  ownerEmailOf,
} from "./lib/tree";
import { isDeleted } from "./lib/deleted";

type ReadCtx = QueryCtx | MutationCtx;
type WriteCtx = MutationCtx;

const DEFAULT_PROJECT_PROPERTIES = {
  "role:editor": "write",
  "role:viewer": "read",
} as const;

const DEFAULT_ROLES = [
  { name: "admin", permissions: ["read", "write", "admin"] },
  { name: "editor", permissions: ["read", "write"] },
  { name: "viewer", permissions: ["read"] },
  { name: "manager", permissions: ["read", "write"] },
] as const;

async function userOrgRoles(ctx: ReadCtx, userId: Id<"users">) {
  const assignments = await ctx.db
    .query("user_roles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();

  const byOrg = new Map<
    Id<"files">,
    { roles: string[]; hasAdmin: boolean }
  >();

  for (const assignment of assignments) {
    const role = await ctx.db.get(assignment.roleId);
    if (!role) continue;

    const entry = byOrg.get(role.orgFileId) ?? { roles: [], hasAdmin: false };
    entry.roles.push(role.name);
    if (role.permissions.includes("admin")) entry.hasAdmin = true;
    byOrg.set(role.orgFileId, entry);
  }

  return byOrg;
}

async function assertOrgAdmin(ctx: ReadCtx, userId: Id<"users">, orgId: Id<"files">) {
  const org = await ctx.db.get(orgId);
  if (!org || !isOrg(org)) throw new ConvexError("ORG_NOT_FOUND");
  if (!(await hasAdmin(ctx, userId, orgId))) {
    throw new ConvexError("FORBIDDEN");
  }
  return org;
}

async function upsertUserByEmail(ctx: WriteCtx, email: string): Promise<Id<"users">> {
  const normalized = email.trim().toLowerCase();
  const existing = await ctx.db
    .query("users")
    .withIndex("by_email", (q) => q.eq("email", normalized))
    .unique();

  if (existing) return existing._id;

  return await ctx.db.insert("users", {
    clerkId: `pending:${normalized}`,
    email: normalized,
    createdAt: Date.now(),
  });
}

async function ensureDefaultRoles(ctx: WriteCtx, orgId: Id<"files">) {
  const roleIds: Record<string, Id<"roles">> = {};

  for (const spec of DEFAULT_ROLES) {
    const existing = await ctx.db
      .query("roles")
      .withIndex("by_org", (q) => q.eq("orgFileId", orgId).eq("name", spec.name))
      .unique();

    if (existing) {
      roleIds[spec.name] = existing._id;
      continue;
    }

    roleIds[spec.name] = await ctx.db.insert("roles", {
      orgFileId: orgId,
      name: spec.name,
      permissions: [...spec.permissions],
    });
  }

  return roleIds;
}

export const listOrgsForUser = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const orgMap = await userOrgRoles(ctx, user._id);
    const email = user.email.trim().toLowerCase();
    const seen = new Set<Id<"files">>();
    const orgs: {
      org: Doc<"files">;
      roles: string[];
      isAdmin: boolean;
    }[] = [];

    const pushOrg = async (org: Doc<"files">, roles: string[], isAdmin: boolean) => {
      if (seen.has(org._id)) return;
      seen.add(org._id);
      orgs.push({ org, roles, isAdmin });
    };

    for (const [orgId, meta] of orgMap) {
      const org = await ctx.db.get(orgId);
      if (!org || !isOrg(org)) continue;
      const owner = ownerEmailOf(org) === email;
      await pushOrg(org, meta.roles, meta.hasAdmin || owner);
    }

    if (user.accountFileId) {
      const children = await ctx.db
        .query("files")
        .withIndex("by_parent", (q) => q.eq("parentId", user.accountFileId))
        .collect();
      for (const child of children) {
        if (!isOrg(child) || isDeleted(child.properties)) continue;
        const owner = ownerEmailOf(child) === email;
        await pushOrg(child, owner ? ["admin"] : [], owner);
      }
    }

    return orgs.sort((a, b) => a.org.name.localeCompare(b.org.name));
  },
});

export const getOrgContext = query({
  args: { orgId: v.id("files") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const org = await ctx.db.get(args.orgId);
    if (!org || !isOrg(org)) return null;

    const orgMap = await userOrgRoles(ctx, user._id);
    const membership = orgMap.get(args.orgId);
    const isOwner = ownerEmailOf(org) === user.email.trim().toLowerCase();
    if (!membership && !isOwner) return null;

    const isAdmin = Boolean(membership?.hasAdmin) || isOwner;

    const projects = await ctx.db
      .query("files")
      .withIndex("by_parent", (q) => q.eq("parentId", args.orgId))
      .collect();

    const projectDirs = projects.filter((p) => p.type === "dir");

    const roles = await ctx.db
      .query("roles")
      .withIndex("by_org", (q) => q.eq("orgFileId", args.orgId))
      .collect();

    const assignments = [];
    for (const role of roles) {
      const roleAssignments = await ctx.db
        .query("user_roles")
        .withIndex("by_role", (q) => q.eq("roleId", role._id))
        .collect();

      for (const assignment of roleAssignments) {
        const member = await ctx.db.get(assignment.userId);
        if (!member) continue;

        let projectName: string | undefined;
        if (assignment.projectFileId) {
          const project = await ctx.db.get(assignment.projectFileId);
          projectName = project?.name;
        }

        assignments.push({
          assignmentId: assignment._id,
          userId: member._id,
          email: member.email,
          displayName: member.displayName,
          roleId: role._id,
          roleName: role.name,
          projectFileId: assignment.projectFileId,
          projectName,
        });
      }
    }

    return {
      org,
      isAdmin,
      roles: isAdmin
        ? roles
        : roles.map((r) => ({ _id: r._id, name: r.name, permissions: r.permissions })),
      projects: projectDirs.map((p) => ({
        _id: p._id,
        name: p.name,
        properties: isAdmin ? p.properties : undefined,
      })),
      members: isAdmin
        ? assignments
        : assignments.filter((a) => a.userId === user._id),
      userRoles: membership?.roles ?? (isOwner ? ["admin"] : []),
    };
  },
});

export const createOrg = mutation({
  args: {
    name: v.string(),
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const name = args.name.trim();
    const slug = args.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");

    if (!name || !slug) throw new ConvexError("INVALID_INPUT");

    const accountId = await ensureAccountForUser(ctx, user);
    await assertSiblingNameFree(ctx, accountId, slug);

    const now = Date.now();
    const orgId = await ctx.db.insert("files", {
      type: "dir",
      name: slug,
      parentId: accountId,
      properties: {
        kind: KIND_ORG,
        owner: user.email.trim().toLowerCase(),
        displayName: name,
        [`org:${slug}`]: user.email.trim().toLowerCase(),
      },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });

    const roleIds = await ensureDefaultRoles(ctx, orgId);

    await ctx.db.insert("user_roles", {
      userId: user._id,
      roleId: roleIds.admin,
    });

    return orgId;
  },
});

export const createProject = mutation({
  args: {
    orgId: v.optional(v.id("files")),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const name = args.name.trim();
    if (!name) throw new ConvexError("INVALID_INPUT");
    const email = user.email.trim().toLowerCase();

    if (!args.orgId) {
      const accountId = await ensureAccountForUser(ctx, user);
      await assertSiblingNameFree(ctx, accountId, name);
      const now = Date.now();
      return await ctx.db.insert("files", {
        type: "dir",
        name,
        parentId: accountId,
        properties: {
          ...defaultProjectProperties(email),
          kind: KIND_PROJECT,
        },
        forked: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    const org = await ctx.db.get(args.orgId);
    if (!org || !isOrgFile(org)) throw new ConvexError("ORG_NOT_FOUND");
    if (!(await canWrite(ctx, user._id, args.orgId))) {
      throw new ConvexError("FORBIDDEN");
    }

    await assertSiblingNameFree(ctx, args.orgId, name);
    const owner = ownerEmailOf(org) ?? email;
    const roleIds = await ensureDefaultRoles(ctx, args.orgId);

    const now = Date.now();
    const projectId = await ctx.db.insert("files", {
      type: "dir",
      name,
      parentId: args.orgId,
      properties: {
        ...DEFAULT_PROJECT_PROPERTIES,
        kind: KIND_PROJECT,
        owner,
        manager: email,
        "role:manager": "write",
      },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });

    const existing = await ctx.db
      .query("user_roles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();
    const alreadyManager = existing.some(
      (a) => a.roleId === roleIds.manager && a.projectFileId === projectId,
    );
    if (!alreadyManager) {
      await ctx.db.insert("user_roles", {
        userId: user._id,
        roleId: roleIds.manager,
        projectFileId: projectId,
      });
    }

    return projectId;
  },
});

export const createRole = mutation({
  args: {
    orgId: v.id("files"),
    name: v.string(),
    permissions: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await assertOrgAdmin(ctx, user._id, args.orgId);

    const name = args.name.trim().toLowerCase();
    if (!name) throw new ConvexError("INVALID_INPUT");

    const existing = await ctx.db
      .query("roles")
      .withIndex("by_org", (q) => q.eq("orgFileId", args.orgId).eq("name", name))
      .unique();
    if (existing) throw new ConvexError("ROLE_EXISTS");

    return await ctx.db.insert("roles", {
      orgFileId: args.orgId,
      name,
      permissions: args.permissions,
    });
  },
});

export const updateRole = mutation({
  args: {
    roleId: v.id("roles"),
    name: v.optional(v.string()),
    permissions: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const role = await ctx.db.get(args.roleId);
    if (!role) throw new ConvexError("ROLE_NOT_FOUND");

    await assertOrgAdmin(ctx, user._id, role.orgFileId);

    const patch: Partial<Pick<Doc<"roles">, "name" | "permissions">> = {};
    if (args.name !== undefined) {
      const name = args.name.trim().toLowerCase();
      if (!name) throw new ConvexError("INVALID_INPUT");
      patch.name = name;
    }
    if (args.permissions !== undefined) patch.permissions = args.permissions;

    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(args.roleId, patch);
    }

    return args.roleId;
  },
});

export const deleteRole = mutation({
  args: { roleId: v.id("roles") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const role = await ctx.db.get(args.roleId);
    if (!role) throw new ConvexError("ROLE_NOT_FOUND");

    await assertOrgAdmin(ctx, user._id, role.orgFileId);

    const assignments = await ctx.db
      .query("user_roles")
      .withIndex("by_role", (q) => q.eq("roleId", args.roleId))
      .collect();

    for (const assignment of assignments) {
      await ctx.db.delete(assignment._id);
    }

    await ctx.db.delete(args.roleId);
  },
});

export const inviteMember = mutation({
  args: {
    orgId: v.id("files"),
    email: v.string(),
    roleId: v.id("roles"),
    projectFileId: v.optional(v.id("files")),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (args.projectFileId) {
      await assertCanManageProject(ctx, user._id, args.projectFileId);
    } else {
      await assertOrgAdmin(ctx, user._id, args.orgId);
    }

    const role = await ctx.db.get(args.roleId);
    if (!role || role.orgFileId !== args.orgId) {
      throw new ConvexError("ROLE_NOT_FOUND");
    }

    if (args.projectFileId) {
      const project = await ctx.db.get(args.projectFileId);
      if (!project || project.parentId !== args.orgId) {
        throw new ConvexError("INVALID_PROJECT");
      }
    }

    const memberId = await upsertUserByEmail(ctx, args.email);

    const existing = await ctx.db
      .query("user_roles")
      .withIndex("by_user", (q) => q.eq("userId", memberId))
      .collect();

    const duplicate = existing.find(
      (a) =>
        a.roleId === args.roleId &&
        a.projectFileId === args.projectFileId,
    );
    if (duplicate) throw new ConvexError("ALREADY_ASSIGNED");

    return await ctx.db.insert("user_roles", {
      userId: memberId,
      roleId: args.roleId,
      projectFileId: args.projectFileId,
    });
  },
});

export const removeMember = mutation({
  args: { assignmentId: v.id("user_roles") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const assignment = await ctx.db.get(args.assignmentId);
    if (!assignment) throw new ConvexError("NOT_FOUND");

    const role = await ctx.db.get(assignment.roleId);
    if (!role) throw new ConvexError("ROLE_NOT_FOUND");

    await assertOrgAdmin(ctx, user._id, role.orgFileId);
    const memberId = assignment.userId;
    const orgId = role.orgFileId;
    await ctx.db.delete(args.assignmentId);

    const member = await ctx.db.get(memberId);
    if (member) {
      const remaining = await ctx.db
        .query("user_roles")
        .withIndex("by_user", (q) => q.eq("userId", memberId))
        .collect();
      let stillInOrg = false;
      for (const row of remaining) {
        const r = await ctx.db.get(row.roleId);
        if (r?.orgFileId === orgId) {
          stillInOrg = true;
          break;
        }
      }
      if (!stillInOrg) {
        const projects = await ctx.db
          .query("files")
          .withIndex("by_parent", (q) => q.eq("parentId", orgId))
          .collect();
        const email = member.email.trim().toLowerCase();
        for (const project of projects) {
          if (managerEmailOf(project) !== email) continue;
          const { manager: _drop, ...rest } = project.properties;
          await ctx.db.patch(project._id, {
            properties: rest,
            updatedAt: Date.now(),
          });
        }
      }
    }
  },
});

export const setProjectProperties = mutation({
  args: {
    projectId: v.id("files"),
    properties: v.record(v.string(), v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.type !== "dir" || !project.parentId) {
      throw new ConvexError("NOT_FOUND");
    }

    await assertCanWrite(ctx, user._id, args.projectId);

    const before = { ...project.properties };
    await ctx.db.patch(args.projectId, {
      properties: args.properties,
      updatedAt: Date.now(),
    });

    await recordMetadataEvent(ctx, {
      fileId: args.projectId,
      authorUserId: user._id,
      before,
      after: args.properties,
    });
  },
});

export const createAccountProject = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const accountId = await ensureAccountForUser(ctx, user);
    const name = args.name.trim();
    if (!name) throw new ConvexError("INVALID_INPUT");
    await assertSiblingNameFree(ctx, accountId, name);
    const now = Date.now();
    return await ctx.db.insert("files", {
      type: "dir",
      name,
      parentId: accountId,
      properties: {
        ...defaultProjectProperties(user.email),
        kind: KIND_PROJECT,
      },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const revokeManager = mutation({
  args: { projectId: v.id("files") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.type !== "dir" || !project.parentId) {
      throw new ConvexError("NOT_FOUND");
    }
    const org = await ctx.db.get(project.parentId);
    if (!org || !isOrgFile(org)) throw new ConvexError("NOT_AN_ORG_PROJECT");
    if (!(await hasAdmin(ctx, user._id, org._id))) {
      throw new ConvexError("FORBIDDEN");
    }
    const manager = managerEmailOf(project);
    const { manager: _drop, ...rest } = project.properties;
    await ctx.db.patch(args.projectId, {
      properties: rest,
      updatedAt: Date.now(),
    });
    if (manager) {
      const managerUser = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", manager))
        .unique();
      if (managerUser) {
        const assignments = await ctx.db
          .query("user_roles")
          .withIndex("by_user", (q) => q.eq("userId", managerUser._id))
          .collect();
        for (const assignment of assignments) {
          if (assignment.projectFileId !== args.projectId) continue;
          await ctx.db.delete(assignment._id);
        }
      }
    }
    return args.projectId;
  },
});

export const forkProject = mutation({
  args: { projectId: v.id("files") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const source = await ctx.db.get(args.projectId);
    if (!source || source.type !== "dir") throw new ConvexError("NOT_FOUND");

    const allowed =
      (await canRead(ctx, user._id, args.projectId)) ||
      (await canReadAnonymous(ctx, args.projectId));
    if (!allowed) throw new ConvexError("FORBIDDEN");
    if (!(await canReadAnonymous(ctx, args.projectId))) {
      throw new ConvexError("NOT_PUBLIC");
    }

    const accountId = await ensureAccountForUser(ctx, user);
    let name = source.name;
    const siblings = await ctx.db
      .query("files")
      .withIndex("by_parent", (q) => q.eq("parentId", accountId))
      .collect();
    const taken = new Set(siblings.map((s) => s.name));
    if (taken.has(name)) {
      let i = 2;
      while (taken.has(`${name}-${i}`)) i += 1;
      name = `${name}-${i}`;
    }

    const now = Date.now();
    const email = user.email.trim().toLowerCase();
    const destId = await ctx.db.insert("files", {
      type: "dir",
      name,
      parentId: accountId,
      properties: {
        ...defaultProjectProperties(email),
        kind: KIND_PROJECT,
      },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });

    async function copyNode(
      fromId: Id<"files">,
      toParentId: Id<"files">,
    ): Promise<void> {
      const rows = await ctx.db
        .query("files")
        .withIndex("by_parent", (q) => q.eq("parentId", fromId))
        .collect();
      for (const row of rows) {
        if (isDeleted(row.properties)) continue;
        if (!(await canReadAnonymous(ctx, row._id))) continue;
        const copyId = await ctx.db.insert("files", {
          type: row.type,
          name: row.name,
          parentId: toParentId,
          mime: row.mime,
          properties: {},
          forked: false,
          createdAt: now,
          updatedAt: now,
        });
        if (row.type === "file" && row.currentVersionId) {
          const version = await ctx.db.get(row.currentVersionId);
          if (version) {
            const versionId = await ctx.db.insert("versions", {
              fileId: copyId,
              content: version.content,
              authorUserId: user._id,
              parentVersionIds: undefined,
            });
            await ctx.db.patch(copyId, { currentVersionId: versionId });
          }
        }
        if (row.type === "dir") await copyNode(row._id, copyId);
      }
    }

    await copyNode(args.projectId, destId);
    return destId;
  },
});

export const transferProjectOwnership = mutation({
  args: {
    projectId: v.id("files"),
    newOwnerEmail: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.type !== "dir" || !project.parentId) {
      throw new ConvexError("NOT_FOUND");
    }

    const orgId = project.parentId;
    const org = await ctx.db.get(orgId);
    if (!org || !isOrgFile(org)) throw new ConvexError("ORG_NOT_FOUND");
    await assertOrgAdmin(ctx, user._id, orgId);

    const newOwnerId = await upsertUserByEmail(ctx, args.newOwnerEmail);
    const newOwner = await ctx.db.get(newOwnerId);
    if (!newOwner) throw new ConvexError("USER_NOT_FOUND");

    const roleIds = await ensureDefaultRoles(ctx, orgId);

    const newOwnerAssignments = await ctx.db
      .query("user_roles")
      .withIndex("by_user", (q) => q.eq("userId", newOwnerId))
      .collect();

    const hasAdminRole = newOwnerAssignments.some((a) => a.roleId === roleIds.admin);
    if (!hasAdminRole) {
      await ctx.db.insert("user_roles", {
        userId: newOwnerId,
        roleId: roleIds.admin,
      });
    }

    const newEmail = newOwner.email.trim().toLowerCase();
    await ctx.db.patch(orgId, {
      properties: {
        ...org.properties,
        owner: newEmail,
      },
      updatedAt: Date.now(),
    });

    const children = await ctx.db
      .query("files")
      .withIndex("by_parent", (q) => q.eq("parentId", orgId))
      .collect();
    for (const child of children) {
      if (child.type !== "dir") continue;
      await ctx.db.patch(child._id, {
        properties: { ...child.properties, owner: newEmail },
        updatedAt: Date.now(),
      });
    }

    return { projectId: args.projectId, newOwnerEmail: newEmail };
  },
});

export const ensurePersonalOrg = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const accountId = await ensureAccountForUser(ctx, user);

    const existing = await ctx.db
      .query("files")
      .withIndex("by_parent", (q) => q.eq("parentId", accountId))
      .collect();

    if (existing.some((f) => f.type === "dir")) {
      return { accountId, projectId: existing[0]!._id };
    }

    const now = Date.now();
    const projectId = await ctx.db.insert("files", {
      type: "dir",
      name: "sample-project",
      parentId: accountId,
      properties: {
        ...defaultProjectProperties(user.email),
        kind: KIND_PROJECT,
      },
      forked: false,
      createdAt: now,
      updatedAt: now,
    });

    return { accountId, projectId };
  },
});