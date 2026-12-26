#!/usr/bin/env node
/**
 * Fast parallel monorepo verification:
 *   1. Incremental workspace package build (tsgo -b tsconfig.packages.json)
 *   2. Parallel web typecheck + convex typecheck (+ oxlint unless --typecheck-only)
 */
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const binDir = join(root, "node_modules", ".bin");
const tsgoBin = join(binDir, "tsgo");
const oxlintBin = join(binDir, "oxlint");
const typecheckOnly = process.argv.includes("--typecheck-only");

function runStep(label, command, args) {
  const start = performance.now();
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    child.on("close", (code) => {
      const ms = Math.round(performance.now() - start);
      resolve({ label, code: code ?? 1, ms, output });
    });
    child.on("error", (err) => {
      const ms = Math.round(performance.now() - start);
      resolve({ label, code: 1, ms, output: String(err) });
    });
  });
}

const totalStart = performance.now();

// Ensure workspace package dist + declarations are fresh before web typecheck.
const pkgBuild = await runStep("packages (tsgo -b)", tsgoBin, [
  "-b",
  "tsconfig.packages.json",
]);
if (pkgBuild.code !== 0) {
  console.error(`✗ ${pkgBuild.label} (${pkgBuild.ms}ms)\n${pkgBuild.output}`);
  process.exit(pkgBuild.code);
}
console.log(`✓ ${pkgBuild.label} (${pkgBuild.ms}ms)`);

const parallelSteps = [
  runStep("web typecheck (tsgo)", tsgoBin, [
    "--noEmit",
    "-p",
    "web/tsconfig.json",
  ]),
  runStep("convex typecheck (tsgo)", tsgoBin, [
    "--noEmit",
    "-p",
    "web/convex/tsconfig.json",
  ]),
];

if (!typecheckOnly) {
  parallelSteps.push(
    runStep("lint (oxlint)", oxlintBin, [
      "web/src",
      "packages/collab-protocol/src",
      "packages/collab-relay/src",
      "packages/collab-agent/src",
      "packages/mirror-client/src",
      "packages/kitchen-cli/src",
    ]),
  );
}

const results = await Promise.all(parallelSteps);
let failed = false;
for (const r of results) {
  if (r.code !== 0) {
    failed = true;
    console.error(`✗ ${r.label} (${r.ms}ms)\n${r.output}`);
  } else {
    console.log(`✓ ${r.label} (${r.ms}ms)`);
  }
}

const totalMs = Math.round(performance.now() - totalStart);
if (failed) {
  console.error(`\nFailed in ${totalMs}ms`);
  process.exit(1);
}
console.log(`\nAll checks passed in ${totalMs}ms`);
