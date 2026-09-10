import { requireAdminApi } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { getKiosk, updateKiosk } from "@/lib/repositories/kiosks";
import {
  deleteFace,
  deletePal,
  isTavusConfigured,
  provisionVisualAvatar,
  reconcileVisualAvatar,
} from "@/lib/tavus";
import { visualSetupFailure } from "@/lib/visual-errors";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: RouteContext) {
  try {
    await requireAdminApi();
    const kiosk = await getKiosk((await params).id);
    if (!kiosk) return Response.json({ error: "Not found" }, { status: 404 });
    if (!kiosk.visual.imageUrl) {
      return Response.json({ error: "Upload a portrait before configuring the visual agent" }, { status: 400 });
    }
    if (kiosk.visual.status === "ready" && kiosk.visual.faceId && kiosk.visual.palId) {
      return Response.json({ kiosk });
    }
    if (!isTavusConfigured()) throw new Error("TAVUS_API_KEY is not configured");

    if (kiosk.visual.faceId) {
      const reconciled = await reconcileVisualAvatar({
        visual: kiosk.visual,
        name: kiosk.name,
        systemPrompt: kiosk.elevenLabs.systemPrompt,
        language: kiosk.elevenLabs.language,
      });
      const updated = await updateKiosk(kiosk.id, { visual: reconciled });
      if (reconciled.status !== "failed" || kiosk.visual.status === "training") {
        return Response.json({ kiosk: updated });
      }
    }

    let visual;
    try {
      visual = await provisionVisualAvatar({
        name: kiosk.name,
        imageUrl: kiosk.visual.imageUrl,
        systemPrompt: kiosk.elevenLabs.systemPrompt,
        language: kiosk.elevenLabs.language,
        voiceId: kiosk.visual.tavusVoiceId || kiosk.elevenLabs.voiceId,
        llmModel: kiosk.visual.llmModel || kiosk.elevenLabs.llm,
        documentIds: kiosk.visual.knowledgeDocumentIds,
      });
    } catch (error) {
      const failure = visualSetupFailure(error);
      const failed = await updateKiosk(kiosk.id, {
        visual: {
          ...kiosk.visual,
          ...failure,
        },
      });
      return Response.json({ kiosk: failed, error: failure.error }, { status: 400 });
    }

    const updated = await updateKiosk(kiosk.id, { visual });
    const cleanup: Array<Promise<unknown>> = [];
    if (kiosk.visual.faceId && !kiosk.visual.sharedFace && kiosk.visual.faceId !== visual.faceId) {
      cleanup.push(deleteFace(kiosk.visual.faceId));
    }
    if (kiosk.visual.palId && kiosk.visual.palId !== visual.palId) {
      cleanup.push(deletePal(kiosk.visual.palId));
    }
    await Promise.allSettled(cleanup);
    return Response.json({ kiosk: updated });
  } catch (error) {
    return apiError(error);
  }
}
