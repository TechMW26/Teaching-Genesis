/* eslint-disable @typescript-eslint/no-require-imports -- Node maintenance script. */
require("module")
  .createRequire(require.resolve("next/package.json"))("@next/env")
  .loadEnvConfig(process.cwd());
const { spawnSync } = require("child_process");
const keys = [
  "AUTH_SECRET",
  "TAVUS_WEBHOOK_SECRET",
  "TAVUS_API_KEY",
  "FIREBASE_SERVICE_ACCOUNT_BASE64",
  "FIREBASE_DATABASE_URL",
  "ELEVENLABS_API_KEY",
  "BLOB_READ_WRITE_TOKEN",
  "SUPERADMIN_EMAIL",
];
for (const key of keys) {
  if (!process.env[key]) {
    console.log(key + ": missing");
    continue;
  }
  const r = spawnSync("vercel", ["env", "add", key, "production", "--force"], {
    input: process.env[key],
    encoding: "utf8",
  });
  console.log(key + ": " + (r.status === 0 ? "configured" : "failed"));
}
const r = spawnSync(
  "vercel",
  ["env", "add", "APP_URL", "production", "--force"],
  { input: "https://teaching-genesis.vercel.app", encoding: "utf8" },
);
console.log("Application URL: " + (r.status === 0 ? "configured" : "failed"));
