import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { ConvexError } from "convex/values";
import { isAccountFile, isLegacyOrgFile } from "./account";
import {
  getAncestorChain,
  isOrgFile,
  isUserRoot,
  managerEmailOf,
  mergeProperties,
  ownerEmailOf,
  resolveTenancy,
} from "./tree";

type Ctx = QueryCtx | MutationCtx;

async function userRoleNames(
  ctx: Ctx,
  userId: Id<"users">,
  orgId: Id<"files">,
  projectFileId?: Id<"files">,
) {
  const assignments = await ctx.db
    .query("user_roles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();

  const names = new Set<string>();
  for (const assignment of assignments) {
    const role = await ctx.db.get(assignment.roleId);
    if (!role || role.orgFileId !== orgId) continue;
    if (assignment.projectFileId === undefined) {
      names.add(role.name);
      continue;
    }
    if (projectFileId !== undefined && assignment.projectFileId === projectFileId) {
      names.add(role.name);
    }
  }
  return names;
}

function hasGrant(
  props: Record<string, string>,
  roleNames: Set<string>,
  level: "read" | "write",
): boolean {
  for (const [key, value] of Object.entries(props)) {
    if (!key.startsWith("role:")) continue;
    const roleName = key.slice("role:".length);
    if (!roleNames.has(roleName)) continue;
    if (level === "write" && value === "write") return true;
    if (level === "read" && (value === "read" || value === "write")) return true;
  }
  return false;
}

export async function getOrgId(ctx: Ctx, fileId: Id<"files">): Promise<Id<"files">> {
  const { org } = await resolveTenancy(ctx, fileId);
  if (!org) throw new ConvexError("ORG_NOT_FOUND");
  return org._id;
}

/** Anonymous read when merged properties grant `role:public: read` (not `deny`). */
export async function canReadAnonymous(
  ctx: Ctx,
  fileId: Id<"files">,
): Promise<boolean> {
  const chain = await getAncestorChain(ctx, fileId);
  if (chain.length === 0) return false;
  const props = mergeProperties(chain);
  if (props["role:public"] === "deny") return false;
  return props["role:public"] === "read";
}

export async function isOrgOwner(
  ctx: Ctx,
  userId: Id<"users">,
  orgId: Id<"files">,
): Promise<boolean> {
  const [user, org] = await Promise.all([ctx.db.get(userId), ctx.db.get(orgId)]);
  if (!user || !org || !isOrgFile(org)) return false;
  return ownerEmailOf(org) === user.email.trim().toLowerCase();
}

export async function hasAdmin(
  ctx: Ctx,
  userId: Id<"users">,
  orgId: Id<"files">,
): Promise<boolean> {
  if (await isOrgOwner(ctx, userId, orgId)) return true;

  const assignments = await ctx.db
    .query("user_roles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();

  for (const assignment of assignments) {
    const role = await ctx.db.get(assignment.roleId);
    if (!role || role.orgFileId !== orgId) continue;
    if (role.permissions.includes("admin")) return true;
  }
  return false;
}

function emailOf(
  user: { email: string } | null,
): string | null {
  return user ? user.email.trim().toLowerCase() : null;
}

export async function canRead(
  ctx: Ctx,
  userId: Id<"users">,
  fileId: Id<"files">,
): Promise<boolean> {
  const user = await ctx.db.get(userId);
  if (!user) return false;
  const email = emailOf(user)!;
  const { chain, org, project, userRoot } = await resolveTenancy(ctx, fileId);
  if (chain.length === 0) return false;

  if (org && ownerEmailOf(org) === email) return true;
  if (project && managerEmailOf(project) === email) return true;
  if (!org && project && ownerEmailOf(project) === email) return true;
  if (userRoot && isUserRoot(userRoot) && ownerEmailOf(userRoot) === email) {
    if (!org) return true;
  }

  const props = mergeProperties(chain);

  if (org) {
    if (await hasAdmin(ctx, userId, org._id)) return true;
    const roles = await userRoleNames(ctx, userId, org._id, project?._id);
    if (hasGrant(props, roles, "read")) return true;
  }

  if (await canReadAnonymous(ctx, fileId)) return true;
  return false;
}

export async function canWrite(
  ctx: Ctx,
  userId: Id<"users">,
  fileId: Id<"files">,
): Promise<boolean> {
  const user = await ctx.db.get(userId);
  if (!user) return false;
  const email = emailOf(user)!;
  const { chain, org, project, userRoot } = await resolveTenancy(ctx, fileId);
  if (chain.length === 0) return false;

  if (org && ownerEmailOf(org) === email) return true;
  if (project && managerEmailOf(project) === email) return true;
  if (!org && project && ownerEmailOf(project) === email) return true;
  if (!org && userRoot && ownerEmailOf(userRoot) === email) return true;

  const props = mergeProperties(chain);
  if (!org) return false;

  if (await hasAdmin(ctx, userId, org._id)) return true;
  const roles = await userRoleNames(ctx, userId, org._id, project?._id);
  return hasGrant(props, roles, "write");
}

export async function assertCanRead(
  ctx: Ctx,
  userId: Id<"users">,
  fileId: Id<"files">,
) {
  if (!(await canRead(ctx, userId, fileId))) {
    throw new ConvexError("FORBIDDEN");
  }
}

export async function assertCanWrite(
  ctx: Ctx,
  userId: Id<"users">,
  fileId: Id<"files">,
) {
  if (!(await canWrite(ctx, userId, fileId))) {
    throw new ConvexError("FORBIDDEN");
  }
}

export async function assertCanManageProject(
  ctx: Ctx,
  userId: Id<"users">,
  projectId: Id<"files">,
) {
  const user = await ctx.db.get(userId);
  if (!user) throw new ConvexError("FORBIDDEN");
  const { org, project } = await resolveTenancy(ctx, projectId);
  if (!project) throw new ConvexError("NOT_FOUND");
  const email = user.email.trim().toLowerCase();
  if (org && ownerEmailOf(org) === email) return;
  if (managerEmailOf(project) === email) return;
  if (org && (await hasAdmin(ctx, userId, org._id))) return;
  throw new ConvexError("FORBIDDEN");
}

export { isAccountFile, isLegacyOrgFile };
