import { randomUUID, randomBytes, createHash } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { orgRef, rootRef } from "@/lib/platform/store";
import { educators, managers } from "@/lib/platform/policy";
import { tavusRequest } from "@/lib/platform/tavus-client";
import { apiError } from "@/lib/http";
import { z } from "zod";
export const maxDuration = 60;
export async function GET() {
  try {
    const u = await requireUser();
    const s = await orgRef(u.orgId, "books")
      .orderByKey()
      .limitToLast(200)
      .get();
    const items = Object.values(s.val() || {}) as Record<string, unknown>[];
    return Response.json({
      items: items
        .filter(
          (i) => educators.includes(u.role) || i.reviewStatus === "approved",
        )
        .map(({ fileBase64, downloadHash, ...i }) => {
          void fileBase64;
          void downloadHash;
          return i;
        }),
    });
  } catch (e) {
    return apiError(e);
  }
}
export async function POST(r: Request) {
  try {
    const u = await requireUser(educators);
    const form = await r.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024)
      return Response.json(
        { error: "Upload a PDF, DOCX or TXT file up to 4 MB." },
        { status: 400 },
      );
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "docx", "txt"].includes(ext || ""))
      throw new Response("Unsupported book format", { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    if (
      (ext === "pdf" && !bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) ||
      (ext === "docx" && bytes.subarray(0, 2).toString() !== "PK")
    )
      throw new Response("File contents do not match format", { status: 400 });
    const id = randomUUID(),
      token = randomBytes(32).toString("hex");
    const teacherId = String(form.get("teacherId") || "");
    if (teacherId && !/^[\w-]{1,100}$/.test(teacherId))
      throw new Response("Invalid teacher", { status: 400 });
    if (
      teacherId &&
      !(await orgRef(u.orgId, `kiosks/${teacherId}`).get()).exists()
    )
      throw new Response("Teacher not found", { status: 404 });
    const item = {
      teacherId,
      id,
      name: file.name.slice(0, 160),
      subject: String(form.get("subject") || "General").slice(0, 80),
      grade: String(form.get("grade") || "All classes").slice(0, 40),
      size: file.size,
      contentType:
        ext === "pdf"
          ? "application/pdf"
          : ext === "docx"
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : "text/plain",
      status: "uploading",
      reviewStatus: "draft",
      createdAt: new Date().toISOString(),
      createdBy: u.id,
    };
    await rootRef().update({
      [`orgData/${u.orgId}/books/${id}`]: item,
      [`bookFiles/${id}`]: {
        orgId: u.orgId,
        fileBase64: bytes.toString("base64"),
        contentType: item.contentType,
        downloadHash: createHash("sha256").update(token).digest("hex"),
        expiresAt: Date.now() + 3600000,
      },
    });
    try {
      const d = await tavusRequest<{ document_id: string; status: string }>(
        "documents",
        {
          document_name: item.name,
          document_url: `${process.env.APP_URL}/api/knowledge/file/${id}?token=${token}`,
          tags: [`guruji-${u.orgId}`],
        },
      );
      await orgRef(u.orgId, `books/${id}`).update({
        documentId: d.document_id,
        status: d.status,
      });
      return Response.json(
        { item: { ...item, documentId: d.document_id, status: d.status } },
        { status: 201 },
      );
    } catch (e) {
      await orgRef(u.orgId, `books/${id}`).update({ status: "error" });
      throw e;
    }
  } catch (e) {
    return apiError(e);
  }
}
export async function PATCH(r: Request) {
  try {
    const u = await requireUser(educators);
    const { id, action } = z
      .object({
        id: z.string().uuid(),
        action: z.enum(["refresh", "approve", "revoke"]),
      })
      .parse(await r.json());
    const ref = orgRef(u.orgId, `books/${id}`);
    const item = (await ref.get()).val();
    if (!item) throw new Response("Not found", { status: 404 });
    if (action === "refresh") {
      if (!item.documentId)
        throw new Response("Upload failed. Remove and upload again.", {
          status: 409,
        });
      const d = await tavusRequest<{ status: string }>(
        `documents/${item.documentId}`,
      );
      await ref.update({ status: d.status });
    } else {
      if (!managers.includes(u.role))
        throw new Response("Coordinator approval required", { status: 403 });
      if (action === "approve" && item.status !== "ready")
        throw new Response("Document is still processing", { status: 409 });
      await ref.update({
        reviewStatus: action === "approve" ? "approved" : "draft",
        reviewedBy: u.id,
        reviewedAt: new Date().toISOString(),
      });
    }
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
export async function DELETE(r: Request) {
  try {
    const u = await requireUser(managers);
    const { id } = z.object({ id: z.string().uuid() }).parse(await r.json());
    const ref = orgRef(u.orgId, `books/${id}`);
    const item = (await ref.get()).val();
    if (!item) throw new Response("Not found", { status: 404 });
    if (item.documentId)
      await tavusRequest(`documents/${item.documentId}`, undefined, "DELETE");
    await rootRef().update({
      [`orgData/${u.orgId}/books/${id}`]: null,
      [`bookFiles/${id}`]: null,
    });
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
