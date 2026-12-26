#!/usr/bin/env node
/**
 * Kitchen production smoke test (fetch + Convex HTTP client).
 *
 * Usage:
 *   SMOKE_BASE_URL=https://kitchen.vercel.app node scripts/smoke.mjs
 *
 * Requires CLERK_SECRET_KEY and NEXT_PUBLIC_CONVEX_URL for the authenticated flow.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const webDir = join(dirname(fileURLToPath(import.meta.url)), "..");

function parseEnvFile(path) {
  if (!existsSync(path)) return {};
  const vars = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    let value = trimmed.slice(eq + 1);
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    vars[trimmed.slice(0, eq)] = value;
  }
  return vars;
}

const baseUrl = (process.env.SMOKE_BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const smokeEmail =
  process.env.SMOKE_TEST_EMAIL ?? "kitchen-smoke@hustlestack.dev";
const smokePassword =
  process.env.SMOKE_TEST_PASSWORD ?? "KitchenSmokeTest1!";

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function pass(message) {
  console.log(`✓ ${message}`);
}

const routesOnly = process.argv.includes("--routes-only");
const requestTimeoutMs = Number(process.env.SMOKE_TIMEOUT_MS ?? 10_000);

async function fetchCheck(path, { contains, status = 200 } = {}) {
  const url = `${baseUrl}${path}`;
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(requestTimeoutMs),
  });
  if (res.status !== status) {
    fail(`${path} returned ${res.status}, expected ${status}`);
  }
  const text = await res.text();
  if (contains && !text.includes(contains)) {
    fail(`${path} missing expected content: ${contains}`);
  }
  pass(`${path} (${status})`);
  return text;
}

async function getClerkConvexToken(createClerkClient) {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) {
    fail("CLERK_SECRET_KEY required for authenticated smoke flow");
  }

  const clerk = createClerkClient({ secretKey });
  const listed = await clerk.users.getUserList({
    emailAddress: [smokeEmail],
    limit: 1,
  });

  let userId;
  if (listed.data.length > 0) {
    userId = listed.data[0].id;
  } else {
    const created = await clerk.users.createUser({
      emailAddress: [smokeEmail],
      password: smokePassword,
      skipPasswordChecks: true,
      skipPasswordRequirement: true,
    });
    userId = created.id;
    pass(`created smoke user ${smokeEmail}`);
  }

  const sessions = await clerk.sessions.getSessionList({
    userId,
    status: "active",
    limit: 1,
  });

  const session =
    sessions.data[0] ??
    (await clerk.sessions.createSession({ userId }));

  const token = await clerk.sessions.getToken(session.id, "convex");
  if (!token?.jwt) {
    fail("failed to obtain Convex JWT from Clerk session");
  }

  pass("Clerk session → Convex JWT");
  return token.jwt;
}

function resolveConvexUrl() {
  let convexUrl = process.env.SMOKE_CONVEX_URL ?? process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!convexUrl) {
    fail(
      "NEXT_PUBLIC_CONVEX_URL or SMOKE_CONVEX_URL required for authenticated smoke flow",
    );
  }

  const isRemote = baseUrl.startsWith("http") && !baseUrl.includes("localhost");
  const devMarker = "canny-perch-896";
  if (isRemote && convexUrl.includes(devMarker)) {
    const vercelProd = parseEnvFile(join(webDir, ".env.vercel.production"));
    const prodUrl = vercelProd.NEXT_PUBLIC_CONVEX_URL;
    if (prodUrl && !prodUrl.includes(devMarker)) {
      convexUrl = prodUrl;
      pass(`remote smoke → production Convex (${prodUrl})`);
    } else {
      fail(
        `remote smoke must not use dev Convex (${devMarker}); set SMOKE_CONVEX_URL or pull web/.env.vercel.production`,
      );
    }
  }

  return convexUrl;
}

async function runConvexFlow() {
  const convexUrl = resolveConvexUrl();
  const [{ createClerkClient }, { ConvexHttpClient }, { api }] =
    await Promise.all([
      import("@clerk/backend"),
      import("convex/browser"),
      import("../convex/_generated/api.js"),
    ]);

  const jwt = await getClerkConvexToken(createClerkClient);
  const client = new ConvexHttpClient(convexUrl);
  client.setAuth(jwt);

  await client.mutation(api.users.ensureCurrent, {});
  pass("users.ensureCurrent (sign-in provisioning)");

  const personal = await client.mutation(api.admin.ensurePersonalOrg, {});
  let projectId = personal?.projectId;

  if (!projectId) {
    const projects = await client.query(api.queries.projectsForUser, {});
    if (!projects?.length) {
      fail("no project available after ensurePersonalOrg");
    }
    projectId = projects[0].project._id;
    pass("reused existing project");
  } else {
    pass("ensurePersonalOrg created sample project");
  }

  const fileId = await client.mutation(api.files.insert, {
    parentId: projectId,
    type: "file",
    name: `smoke-${Date.now()}.txt`,
    mime: "text/plain",
  });
  pass(`files.insert (${fileId})`);

  const content = new TextEncoder().encode(
    `kitchen smoke ${new Date().toISOString()}\n`,
  );
  const { forked } = await client.mutation(api.versions.insert, {
    fileId,
    content: content.buffer,
  });
  pass(`versions.insert (forked=${forked})`);
}

console.log(`Smoke test → ${baseUrl}${routesOnly ? " (routes-only)" : ""}\n`);

async function runRouteChecks() {
  const checks = [
    fetchCheck("/api/health").then((body) => {
      let health;
      try {
        health = JSON.parse(body);
      } catch {
        fail("/api/health returned invalid JSON");
      }
      if (!health?.ok) fail("/api/health body missing ok:true");
    }),
    fetchCheck("/", { contains: "Kitchen" }),
    fetchCheck("/sign-in", { contains: "sign" }),
  ];
  if (routesOnly) {
    checks.push(
      fetchCheck("/vision", { contains: "Vision" }),
      fetchCheck("/mission", { contains: "Mission" }),
      fetchCheck("/docs"),
    );
  }
  await Promise.all(checks);
}

if (routesOnly) {
  await runRouteChecks();
} else {
  await Promise.all([runRouteChecks(), runConvexFlow()]);
}

console.log("\nAll smoke checks passed.");