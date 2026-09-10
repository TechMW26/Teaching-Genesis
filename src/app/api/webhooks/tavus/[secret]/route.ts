import { reconcileVisualAvatar } from "@/lib/tavus";
import { clean } from "@/lib/platform/store";
import { timingSafeEqual } from "node:crypto";
import { rootRef, orgRef } from "@/lib/platform/store";
import { tavusRequest } from "@/lib/platform/tavus-client";
import { apiError } from "@/lib/http";
export async function POST(
  r: Request,
  { params }: { params: Promise<{ secret: string }> },
) {
  try {
    const secret = (await params).secret;
    const expected = process.env.TAVUS_WEBHOOK_SECRET;
    if (
      !expected ||
      secret.length !== expected.length ||
      !timingSafeEqual(Buffer.from(secret), Buffer.from(expected))
    )
      return new Response("Not found", { status: 404 });
    const e = await r.json();
    const faceId = e.face_id || e.replica_id;
    if (typeof faceId === "string" && /^[\w-]{1,100}$/.test(faceId)) {
      const idx = (await rootRef(`faceIndex/${faceId}`).get()).val();
      if (idx) {
        const ref = orgRef(idx.orgId, `kiosks/${idx.kioskId}`);
        const k = (await ref.get()).val();
        if (k && k.visual.faceId === faceId) {
          const visual = await reconcileVisualAvatar({
            visual: k.visual,
            name: k.name,
            systemPrompt: k.elevenLabs.systemPrompt,
            language: k.elevenLabs.language,
          });
          await ref.child("visual").set(clean(visual));
        }
      }
      return Response.json({ ok: true });
    }
    const id = e.conversation_id;
    if (typeof id !== "string" || !/^[\w-]{1,100}$/.test(id))
      return Response.json({ ok: true });
    const index = (await rootRef(`conversationIndex/${id}`).get()).val();
    if (!index) return Response.json({ ok: true });
    const live = await tavusRequest<Record<string, unknown>>(
      `conversations/${id}?verbose=true`,
    );
    const summary = JSON.stringify(
      live.transcript || live.events || live.analysis || "",
    ).slice(0, 16000);
    const updates: Record<string, unknown> = {
      [`conversations/${id}/status`]: live.status || "ended",
    };
    if (summary.length > 2) {
      updates[`conversations/${id}/summary`] = summary;
      updates[`memories/${index.userId}`] = {
        summary,
        conversationId: id,
        updatedAt: new Date().toISOString(),
      };
    }
    if (live.status === "ended")
      updates[`sessionLeases/${index.userId}`] = null;
    await orgRef(index.orgId).update(updates);
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
