import assert from "node:assert/strict";
import path from "node:path";
import { parseMirrorPath, projectSlug } from "../dist/paths.js";

const root = path.resolve("/tmp/Projects");
const notes = { projectId: "p1", slug: "notes", name: "notes" };
const billing = {
  projectId: "p2",
  slug: "acme/billing",
  name: "billing",
  orgSlug: "acme",
};
const index = new Map([
  ["notes", notes],
  ["acme/billing", billing],
]);

assert.equal(projectSlug("billing", "acme"), "acme/billing");
assert.equal(projectSlug("notes"), "notes");

const nested = parseMirrorPath(root, path.join(root, "acme/billing/src/index.ts"), index);
assert.equal(nested?.project.projectId, "p2");
assert.equal(nested?.relativePath, path.join("src", "index.ts"));

const personal = parseMirrorPath(root, path.join(root, "notes/hello.ts"), index);
assert.equal(personal?.project.projectId, "p1");
assert.equal(personal?.relativePath, "hello.ts");

const miss = parseMirrorPath(root, path.join(root, "unknown/a.ts"), index);
assert.equal(miss, null);

console.log("paths-verify ok");
