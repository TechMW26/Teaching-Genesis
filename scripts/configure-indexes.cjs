/* eslint-disable @typescript-eslint/no-require-imports */
require("module")
  .createRequire(require.resolve("next/package.json"))("@next/env")
  .loadEnvConfig(process.cwd());
const { cert } = require("firebase-admin/app");
(async () => {
  const credential = cert(
    JSON.parse(
      Buffer.from(
        process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,
        "base64",
      ).toString(),
    ),
  );
  const { access_token } = await credential.getAccessToken();
  const url =
    process.env.FIREBASE_DATABASE_URL.replace(/\/$/, "") +
    "/.settings/rules.json";
  const headers = { Authorization: "Bearer " + access_token };
  const r = await fetch(url, { headers });
  if (!r.ok) throw Error("Read rules: " + r.status);
  const existing = await r.json();
  const rules = existing.rules;
  rules.teachingGenesis = {
    ...rules.teachingGenesis,
    accounts: { ".indexOn": ["orgId"] },
    orgData: { $org: { conversations: { ".indexOn": ["userId"] } } },
  };
  const put = await fetch(url, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ rules }),
  });
  if (!put.ok) throw Error("Index deployment: " + put.status);
  console.log(
    "Added teaching namespace indexes; existing database rules preserved",
  );
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
