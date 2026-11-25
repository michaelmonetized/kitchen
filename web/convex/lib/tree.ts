import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type Ctx = QueryCtx | MutationCtx;

export const KIND_USER = "account";
export const KIND_ORG = "org";
export const KIND_PROJECT = "project";

export type FileLike = Pick<Doc<"files">, "type" | "parentId" | "properties">;

export function isUserRoot(file: FileLike): boolean {
  if (file.type !== "dir" || file.parentId !== undefined) return false;
  const kind = file.properties.kind;
  return kind === KIND_USER || kind === "user";
}

export function isOrgFile(file: FileLike): boolean {
  if (file.type !== "dir") return false;
  if (file.properties.kind === KIND_ORG) return true;
  return file.parentId === undefined && !isUserRoot(file);
}

export function isProjectFile(
  file: FileLike,
  parent: FileLike | null,
): boolean {
  if (file.type !== "dir") return false;
  if (isOrgFile(file) || isUserRoot(file)) return false;
  if (file.properties.kind === KIND_PROJECT) return true;
  if (!parent) return false;
  return isOrgFile(parent) || isUserRoot(parent);
}

export function ownerEmailOf(file: FileLike): string | undefined {
  const raw = file.properties.owner?.trim().toLowerCase();
  return raw || undefined;
}

export function managerEmailOf(file: FileLike): string | undefined {
  const raw = file.properties.manager?.trim().toLowerCase();
  return raw || undefined;
}

export async function getAncestorChain(
  ctx: Ctx,
  fileId: Id<"files">,
): Promise<Doc<"files">[]> {
  const chain: Doc<"files">[] = [];
  let current = await ctx.db.get(fileId);
  while (current) {
    chain.push(current);
    if (current.parentId === undefined) break;
    current = await ctx.db.get(current.parentId);
  }
  return chain;
}

export type Tenancy = {
  chain: Doc<"files">[];
  userRoot: Doc<"files"> | undefined;
  org: Doc<"files"> | undefined;
  project: Doc<"files"> | undefined;
};

export async function resolveTenancy(
  ctx: Ctx,
  fileId: Id<"files">,
): Promise<Tenancy> {
  const chain = await getAncestorChain(ctx, fileId);
  const userRoot = chain.find((f) => isUserRoot(f));
  const org = chain.find((f) => isOrgFile(f));
  let project: Doc<"files"> | undefined;
  for (let i = 0; i < chain.length; i++) {
    const node = chain[i]!;
    const parent = chain[i + 1] ?? null;
    if (isProjectFile(node, parent)) {
      project = node;
      break;
    }
  }
  return { chain, userRoot, org, project };
}

export function mergeProperties(chain: Doc<"files">[]): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const file of [...chain].reverse()) {
    Object.assign(merged, file.properties);
  }
  return merged;
}

export async function assertSiblingNameFree(
  ctx: Ctx,
  parentId: Id<"files">,
  name: string,
  exceptId?: Id<"files">,
): Promise<void> {
  const siblings = await ctx.db
    .query("files")
    .withIndex("by_parent", (q) => q.eq("parentId", parentId))
    .collect();
  if (siblings.some((s) => s.name === name && s._id !== exceptId)) {
    throw new Error("SIBLING_NAME_CONFLICT");
  }
}
