import fs from "node:fs/promises";
import path from "node:path";
import type { ConvexClient } from "convex/browser";
import { api } from "./convex-api.js";
import type { Id } from "./types.js";
import type { ProjectInfo, TreeNode } from "./paths.js";
import type { EchoSuppressor } from "./echo-suppressor.js";
import type { TrayStatus } from "./tray-status.js";

function nodeLookupKey(parentId: Id<"files">, name: string): string {
  return `${parentId}\0${name}`;
}

export async function reconcileTree(
  client: ConvexClient,
  mirrorRoot: string,
  slugIndex: Map<string, ProjectInfo>,
  treeNodes: TreeNode[],
  echo: EchoSuppressor,
  tray: TrayStatus,
): Promise<void> {
  await tray.setSyncing(0); // Reconciling state

  const nodeByParentAndName = new Map<string, TreeNode>();
  for (const node of treeNodes) {
    nodeByParentAndName.set(nodeLookupKey(node.parentId, node.name), node);
  }

  try {
    for (const [slug, project] of slugIndex.entries()) {
      const projectDir = path.join(mirrorRoot, slug);
      await reconcileDir(
        client,
        projectDir,
        project.projectId,
        project.projectId,
        nodeByParentAndName,
        echo,
      );
    }
  } catch (err) {
    console.error("Tree reconcile failed:", err);
  }

  await tray.setSynced();
}

async function reconcileDir(
  client: ConvexClient,
  absoluteDir: string,
  projectId: Id<"files">,
  parentId: Id<"files">,
  nodeByParentAndName: Map<string, TreeNode>,
  echo: EchoSuppressor,
): Promise<void> {
  let entries: import("node:fs").Dirent[];
  try {
    entries = await fs.readdir(absoluteDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const dirent of entries) {
    const entry = dirent.name;
    if (entry.startsWith(".")) continue;
    if (entry === "node_modules") continue;
    if (!dirent.isDirectory()) continue;

    const entryPath = path.join(absoluteDir, entry);
    const existingNode = nodeByParentAndName.get(
      nodeLookupKey(parentId, entry),
    );

    let dirId = existingNode?._id;
    if (!dirId) {
      echo.mark(entryPath);
      dirId = (await client.mutation(api.files.insert, {
        parentId,
        type: "dir",
        name: entry,
      })) as Id<"files"> | undefined;
      if (!dirId) continue;
      console.log(`reconcile: created dir ${entryPath} in cloud`);
    }
    await reconcileDir(
      client,
      entryPath,
      projectId,
      dirId,
      nodeByParentAndName,
      echo,
    );
  }
}
