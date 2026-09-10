/* eslint-disable @typescript-eslint/no-require-imports */
require("module")
  .createRequire(require.resolve("next/package.json"))("@next/env")
  .loadEnvConfig(process.cwd());
const { initializeApp, cert } = require("firebase-admin/app"),
  { getDatabase } = require("firebase-admin/database"),
  { randomUUID, randomBytes, scryptSync, createHash } = require("crypto"),
  assert = require("node:assert/strict"),
  fs = require("fs");
initializeApp({
  credential: cert(
    JSON.parse(
      Buffer.from(
        process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,
        "base64",
      ).toString(),
    ),
  ),
  databaseURL: process.env.FIREBASE_DATABASE_URL,
});
const db = getDatabase(),
  root = db.ref("teachingGenesis"),
  base = process.env.TEST_BASE_URL || "http://localhost:3100",
  orgA = randomUUID(),
  orgB = randomUUID(),
  users = [],
  password = "Temporary-QA-Only-4762!";
let checks = 0;
async function add(role, orgId, extra = {}) {
  const id = randomUUID(),
    email = `qa-${id}@example.invalid`,
    salt = randomBytes(16).toString("hex"),
    u = {
      id,
      email,
      name: "QA " + role,
      role,
      orgId,
      active: true,
      version: 1,
      ...extra,
    };
  const key = createHash("sha256").update(email).digest("hex");
  await root.update({
    ["accounts/" + id]: {
      ...u,
      passwordHash: salt + ":" + scryptSync(password, salt, 64).toString("hex"),
    },
    ["emailIndex/" + key]: id,
  });
  users.push({ ...u, key });
  return u;
}
async function req(path, method = "GET", body, cookie) {
  const r = await fetch(base + path, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return r;
}
async function login(u) {
  const r = await req("/api/auth/login", "POST", { email: u.email, password });
  assert.equal(r.status, 200);
  return r.headers.get("set-cookie").split(";")[0];
}
async function expect(r, status, label) {
  assert.equal(r.status, status, label + ": " + (await r.clone().text()));
  checks++;
  console.log("PASS " + label);
  return r;
}
(async () => {
  await root.update({
    ["organisations/" + orgA]: { id: orgA, name: "QA School A", active: true },
    ["organisations/" + orgB]: { id: orgB, name: "QA School B", active: true },
  });
  const admin = await add("org_admin", orgA),
    student = await add("student", orgA, { classIds: ["8A"], consent: false }),
    other = await add("student", orgB),
    parent = await add("parent", orgA, { childIds: [student.id] }),
    stranger = await add("parent", orgA),
    teacher = await add("teacher", orgA, { classIds: ["8A"] });
  const [ac, sc, oc, pc, xc, tc] = await Promise.all(
    [admin, student, other, parent, stranger, teacher].map(login),
  );
  await expect(await req("/api/kiosks"), 401, "anonymous teacher API denied");
  await expect(
    await req("/api/platform/accounts", "GET", undefined, sc),
    403,
    "student cannot list accounts",
  );
  await expect(
    await req("/api/platform/organisations", "GET", undefined, ac),
    403,
    "organisation admin cannot list tenants",
  );
  await expect(
    await req(
      "/api/platform/accounts",
      "POST",
      {
        name: "Escalation",
        email: "bad@example.invalid",
        password,
        role: "superadmin",
      },
      ac,
    ),
    403,
    "superadmin privilege escalation denied",
  );
  await expect(
    await req("/api/public/kiosks/ananya/tavus-session", "POST", undefined, sc),
    403,
    "student consent required",
  );
  const r = await expect(
    await req(
      "/api/platform/mastery",
      "POST",
      {
        title: "Fractions",
        studentId: student.id,
        score: "72",
        content: "Practice equivalent fractions",
      },
      tc,
    ),
    201,
    "assigned teacher writes mastery",
  );
  await r.json();
  for (const [cookie, n, label] of [
    [pc, 1, "linked parent sees own child"],
    [xc, 0, "unlinked parent cannot see child"],
    [oc, 0, "other tenant cannot see child"],
  ]) {
    const r = await req("/api/platform/mastery", "GET", undefined, cookie);
    assert.equal((await r.json()).items.length, n, label);
    checks++;
    console.log("PASS " + label);
  }
  await expect(
    await req(
      "/api/platform/mastery",
      "POST",
      { title: "Invalid", studentId: other.id, score: "1", content: "Denied" },
      ac,
    ),
    403,
    "cross-tenant write denied",
  );
  await expect(
    await req(
      "/api/platform/curriculum",
      "POST",
      {
        title: "Lesson",
        grade: "8",
        subject: "Maths",
        chapter: "Fractions",
        objective: "Compare",
        content: "Work",
        status: "approved",
      },
      tc,
    ),
    403,
    "teacher cannot self-approve content",
  );
  await expect(
    await req(
      "/api/platform/mastery",
      "POST",
      { title: "Invalid", studentId: student.id, score: "101", content: "bad" },
      tc,
    ),
    400,
    "score validation enforced",
  );
  await root.child("accounts/" + student.id + "/active").set(false);
  await expect(
    await req("/api/platform/doubts", "GET", undefined, sc),
    401,
    "revoked account session denied",
  );
  const realKey = createHash("sha256")
      .update(process.env.SUPERADMIN_EMAIL)
      .digest("hex"),
    realId = (await root.child("emailIndex/" + realKey).get()).val(),
    real = (await root.child("accounts/" + realId).get()).val();
  const qa = await add("superadmin", real.orgId);
  fs.writeFileSync(
    ".qa-access.json",
    JSON.stringify({ email: qa.email, password, id: qa.id, key: qa.key }),
    { mode: 0o600 },
  );
  users.pop();
  console.log(
    "API checks passed: " + checks + "; temporary browser QA account ready",
  );
})()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    const updates = {
      ["organisations/" + orgA]: null,
      ["organisations/" + orgB]: null,
      ["orgData/" + orgA]: null,
      ["orgData/" + orgB]: null,
    };
    for (const u of users) {
      updates["accounts/" + u.id] = null;
      updates["emailIndex/" + u.key] = null;
      updates["loginLimits/" + u.key] = null;
    }
    await root.update(updates);
    process.exit(process.exitCode || 0);
  });
