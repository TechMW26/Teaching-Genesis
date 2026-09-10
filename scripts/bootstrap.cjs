/* eslint-disable @typescript-eslint/no-require-imports -- Node maintenance script. */
require("module")
  .createRequire(require.resolve("next/package.json"))("@next/env")
  .loadEnvConfig(process.cwd());
const { initializeApp, cert } = require("firebase-admin/app");
const { getDatabase } = require("firebase-admin/database");
const {
  randomUUID,
  randomBytes,
  scryptSync,
  createHash,
} = require("node:crypto");
const fs = require("fs");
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
  if ((await db.ref("teachingGenesis/emailIndex/" + key).get()).exists()) {
    console.log("Superadmin already provisioned");
    process.exit(0);
  }
  const id = randomUUID(),
    orgId = randomUUID(),
    password = randomBytes(18).toString("base64url"),
    salt = randomBytes(16).toString("hex");
  await db
    .ref("teachingGenesis")
    .update({
      ["accounts/" + id]: {
        id,
        orgId,
        email,
        name: "Aviraj",
        role: "superadmin",
        active: true,
        version: 1,
        passwordHash:
          salt + ":" + scryptSync(password, salt, 64).toString("hex"),
      },
      ["emailIndex/" + key]: id,
      ["organisations/" + orgId]: {
        id: orgId,
        name: "Genesis",
        board: "CBSE",
        mode: "co-teach",
        active: true,
        createdAt: new Date().toISOString(),
      },
    });
  fs.writeFileSync(
    ".superadmin-access.txt",
    "Email: " + email + "\nPassword: " + password + "\n",
    { mode: 0o600 },
  );
  console.log("Superadmin provisioned in teachingGenesis namespace");
  process.exit(0);
})();
