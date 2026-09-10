import { createHash, timingSafeEqual } from "node:crypto";
import { rootRef } from "@/lib/platform/store";
import { getSession } from "@/lib/auth";
export async function GET(
  r: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[\w-]{36}$/.test(id))
    return new Response("Not found", { status: 404 });
  const file = (await rootRef(`bookFiles/${id}`).get()).val();
  if (!file) return new Response("Not found", { status: 404 });
  const token = new URL(r.url).searchParams.get("token");
  let allowed = false;
  if (token && token.length === 64 && file.expiresAt > Date.now()) {
    const a = Buffer.from(createHash("sha256").update(token).digest("hex"));
    const b = Buffer.from(file.downloadHash);
    allowed = a.length === b.length && timingSafeEqual(a, b);
  }
  if (!allowed) {
    const u = await getSession();
    const book = (
      await rootRef(`orgData/${file.orgId}/books/${id}`).get()
    ).val();
    allowed =
      !!u &&
      u.orgId === file.orgId &&
      (["superadmin", "org_admin", "coordinator", "teacher"].includes(u.role) ||
        book?.reviewStatus === "approved");
  }
  if (!allowed) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(file.fileBase64, "base64"), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "attachment",
    },
  });
}
