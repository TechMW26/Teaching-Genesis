/* eslint-disable @typescript-eslint/no-require-imports */
require("module")
  .createRequire(require.resolve("next/package.json"))("@next/env")
  .loadEnvConfig(process.cwd());
const fs = require("fs"),
  { initializeApp, cert } = require("firebase-admin/app"),
  { getDatabase } = require("firebase-admin/database");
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
  if (!fs.existsSync(".qa-access.json")) return;
  const qa = JSON.parse(fs.readFileSync(".qa-access.json")),
    root = db.ref("teachingGenesis"),
    u = (await root.child("accounts/" + qa.id).get()).val();
  if (!u) return;
  const changes = {
    ["accounts/" + qa.id]: null,
    ["emailIndex/" + qa.key]: null,
    ["loginLimits/" + qa.key]: null,
    ["orgData/" + u.orgId + "/memories/" + qa.id]: null,
    ["orgData/" + u.orgId + "/sessionLeases/" + qa.id]: null,
  };
  const records =
    (await root.child("orgData/" + u.orgId + "/records").get()).val() || {};
  for (const [collection, items] of Object.entries(records))
    for (const [id, item] of Object.entries(items))
      if (item.createdBy === qa.id)
        changes["orgData/" + u.orgId + "/records/" + collection + "/" + id] =
          null;
  const conversations =
    (await root.child("orgData/" + u.orgId + "/conversations").get()).val() ||
    {};
  for (const [id, s] of Object.entries(conversations))
    if (s.userId === qa.id) {
      changes["orgData/" + u.orgId + "/conversations/" + id] = null;
      changes["conversationIndex/" + id] = null;
    }
  if (fs.existsSync(".live-verification.json")) {
    const state = JSON.parse(fs.readFileSync(".live-verification.json"));
    const book = (
      await root.child("orgData/" + u.orgId + "/books/" + state.bookId).get()
    ).val();
    if (book && book.createdBy === qa.id) {
      if (book.documentId) {
        const r = await fetch(
          "https://tavusapi.com/v2/documents/" + book.documentId,
          {
            method: "DELETE",
            headers: { "x-api-key": process.env.TAVUS_API_KEY },
          },
        );
        if (!r.ok && r.status !== 404) throw Error("Test book cleanup failed");
      }
      changes["orgData/" + u.orgId + "/books/" + state.bookId] = null;
      changes["bookFiles/" + state.bookId] = null;
    }
    fs.unlinkSync(".live-verification.json");
  }
  await root.update(changes);
  fs.unlinkSync(".qa-access.json");
  console.log("Temporary QA account, books, sessions and records removed");
})()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
