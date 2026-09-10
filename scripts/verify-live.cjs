/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const qa = JSON.parse(fs.readFileSync(".qa-access.json"));
const base = "https://teaching-genesis.vercel.app";
(async () => {
  const login = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: qa.email, password: qa.password }),
  });
  if (!login.ok)
    throw Error("Login " + login.status + " " + (await login.text()));
  const cookie = login.headers.get("set-cookie").split(";")[0];
  console.log("Production login: OK");
  const catalog = await fetch(base + "/api/kiosks", { headers: { cookie } });
  const teacher = (await catalog.json()).kiosks.find(
    (t) => t.status === "active" && t.visual.status === "ready",
  );
  if (!teacher) throw Error("No ready teacher available");
  const slug = teacher.slug;
  for (const path of [
    "/dashboard",
    "/dashboard/accounts",
    "/dashboard/organisations",
    "/dashboard/teachers",
    "/dashboard/knowledge",
    "/dashboard/conversations",
    "/kiosk/" + slug,
  ]) {
    const r = await fetch(base + path, { headers: { cookie } });
    console.log(path, r.status);
    if (!r.ok) throw Error(path + " failed");
  }
  const form = new FormData();
  form.append(
    "file",
    new Blob(
      [
        "Guruji verification document. A fraction represents a part of a whole. The numerator counts selected parts and the denominator counts equal parts in the whole. For example, one half is one of two equal parts.",
      ],
      { type: "text/plain" },
    ),
    "Verification - Fractions.txt",
  );
  form.append("subject", "Maths");
  form.append("grade", "Class 5");
  const upload = await fetch(base + "/api/knowledge", {
    method: "POST",
    headers: { cookie },
    body: form,
  });
  if (!upload.ok)
    throw Error("Book upload " + upload.status + " " + (await upload.text()));
  const book = (await upload.json()).item;
  console.log("Book upload accepted:", book.status);
  fs.writeFileSync(
    ".live-verification.json",
    JSON.stringify({ bookId: book.id }),
    { mode: 0o600 },
  );
  const session = await fetch(
    base + "/api/public/kiosks/" + slug + "/tavus-session",
    { method: "POST", headers: { cookie } },
  );
  if (!session.ok)
    throw Error("Session " + session.status + " " + (await session.text()));
  const data = await session.json();
  console.log(
    "Authenticated Tavus conversation created; private meeting token:",
    !!data.meeting_token,
  );
  const end = await fetch(
    base + "/api/public/kiosks/" + slug + "/tavus-session",
    {
      method: "DELETE",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: data.conversation_id }),
    },
  );
  console.log("Session ended:", end.status);
  if (!end.ok) throw Error("End failed");
})();
