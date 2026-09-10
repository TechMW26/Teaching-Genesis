/* eslint-disable @typescript-eslint/no-require-imports -- Node maintenance script. */
require("module")
  .createRequire(require.resolve("next/package.json"))("@next/env")
  .loadEnvConfig(process.cwd());
const { initializeApp, cert } = require("firebase-admin/app");
const { getDatabase } = require("firebase-admin/database");
const { createHash, randomBytes, scryptSync } = require("node:crypto");

const password = process.argv[2];
if (!password) {
  console.error("Usage: node scripts/set-superadmin-password.cjs <password>");
  process.exit(1);
}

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
const db = getDatabase();

(async () => {
  const email = process.env.SUPERADMIN_EMAIL;
  const key = createHash("sha256").update(email).digest("hex");
  const id = (await db.ref("teachingGenesis/emailIndex/" + key).get()).val();
  if (!id) {
    console.error("No account found for " + email);
    process.exit(1);
  }
  const salt = randomBytes(16).toString("hex");
  const passwordHash = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
  const ref = db.ref("teachingGenesis/accounts/" + id);
  const current = (await ref.get()).val();
  await ref.update({ passwordHash, version: (current.version || 0) + 1 });
  console.log("Updated superadmin password for " + email);
  process.exit(0);
})();
