import { requireAdminApi } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { deleteKiosk, getKiosk, updateKiosk } from "@/lib/repositories/kiosks";
import { updateKioskSchema } from "@/lib/schemas";
import {
  deleteFace,
  deletePal,
  isTavusConfigured,
  provisionVisualAvatar,
  createFullPal,
  updateFullPal,
} from "@/lib/tavus";
import type { KioskAgent, KnowledgeSource } from "@/lib/types";
import { visualSetupFailure } from "@/lib/visual-errors";
import { createTavusKnowledgeText, deleteTavusKnowledge } from "@/lib/tavus-knowledge";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    await requireAdminApi();
    const kiosk = await getKiosk((await params).id);
    if (!kiosk) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ kiosk });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  let newKnowledge: Awaited<ReturnType<typeof createTavusKnowledgeText>> | undefined;
  let newFaceId: string | undefined;
  let newPalId: string | undefined;
  let existing: KioskAgent | null = null;

  try {
    await requireAdminApi();
    const { id } = await params;
    const body = await request.json() as Record<string, unknown>;

    if (Object.keys(body).every((key) => key === "status")) {
      const status = body.status;
      if (!status || !["active", "disabled", "draft"].includes(String(status))) {
        return Response.json({ error: "A valid status is required" }, { status: 400 });
      }
      return Response.json({ kiosk: await updateKiosk(id, { status: status as KioskAgent["status"] }) });
    }

    const input = updateKioskSchema.parse(body);
    existing = await getKiosk(id);
    if (!existing) return Response.json({ error: "Not found" }, { status: 404 });

    const knownSources = new Map(existing.elevenLabs.knowledgeBase.map((source) => [source.id, source]));
    const knowledgeBase: KnowledgeSource[] = (input.knowledgeBase || existing.elevenLabs.knowledgeBase)
      .map((source) => knownSources.get(source.id))
      .filter((source): source is KnowledgeSource => Boolean(source));

    if (input.knowledgeText) {
      newKnowledge = await createTavusKnowledgeText(
        input.knowledgeName || `${input.name} knowledge`,
        input.knowledgeText,
      );
      knowledgeBase.push({ ...newKnowledge.source, blobUrl: newKnowledge.blobUrl });
    }

    let visual = existing.visual;
    const portraitChanged = Boolean(input.imageUrl && input.imageUrl !== existing.visual.imageUrl);
    if (portraitChanged && input.imageUrl) {
      visual = {
        provider: "tavus",
        status: "configuration_required",
        imageUrl: input.imageUrl,
        error: "Complete the Genesis visual service setup to start training.",
      };
      if (isTavusConfigured()) {
        try {
          visual = await provisionVisualAvatar({
            name: input.name,
            imageUrl: input.imageUrl,
          systemPrompt: input.systemPrompt,
          language: input.language,
          voiceId: input.voiceId,
          llmModel: input.llm,
          documentIds: knowledgeBase.map((source) => source.id),
          });
          newFaceId = visual.faceId;
          newPalId = visual.palId;
        } catch (error) {
          if (newFaceId) await deleteFace(newFaceId).catch(() => undefined);
          if (newPalId) await deletePal(newPalId).catch(() => undefined);
          newFaceId = undefined;
          newPalId = undefined;
          visual = {
            provider: "tavus",
            ...visualSetupFailure(error),
            imageUrl: input.imageUrl,
          };
        }
      }
    } else if (visual.faceId && ["ready", "completed"].includes(visual.status)) {
      if (visual.pipelineMode === "full" && visual.palId) {
        await updateFullPal({
          palId: visual.palId,
          name: input.name,
          systemPrompt: input.systemPrompt,
          language: input.language,
          voiceId: input.voiceId,
          llmModel: input.llm,
          documentIds: [...new Set([...(visual.knowledgeDocumentIds || []), ...(newKnowledge ? [newKnowledge.source.id] : [])])],
        });
      } else {
        const pal = await createFullPal({
          name: input.name,
          faceId: visual.faceId,
          systemPrompt: input.systemPrompt,
          language: input.language,
          voiceId: input.voiceId,
          llmModel: input.llm,
          documentIds: newKnowledge ? [newKnowledge.source.id] : [],
        });
        newPalId = pal.pal_id;
        visual = { ...visual, palId: pal.pal_id };
      }
      visual = {
        ...visual,
        pipelineMode: "full",
        llmModel: input.llm,
        ttsEngine: "elevenlabs",
        tavusVoiceId: input.voiceId,
        sttEngine: input.language === "hi" ? "tavus-soniox" : "tavus-auto",
        knowledgeDocumentIds: [...new Set([...(visual.knowledgeDocumentIds || []), ...(newKnowledge ? [newKnowledge.source.id] : [])])],
      };
    }

    const kiosk = await updateKiosk(id, {
      slug: input.slug,
      name: input.name,
      description: input.description,
      elevenLabs: {
        ...existing.elevenLabs,
        llm: input.llm,
        voiceId: input.voiceId,
        voiceName: input.voiceName,
        ttsModelId: input.ttsModelId,
        language: input.language,
        firstMessage: input.firstMessage,
        systemPrompt: input.systemPrompt,
        knowledgeBase,
      },
      visual,
      appearance: {
        accentColor: input.accentColor,
        welcomeTitle: input.welcomeTitle,
        welcomeSubtitle: input.welcomeSubtitle,
      },
    });

    if (portraitChanged || (newPalId && newPalId !== existing.visual.palId)) {
      const cleanup: Array<Promise<unknown>> = [];
      if (portraitChanged && existing.visual.faceId && !existing.visual.sharedFace) cleanup.push(deleteFace(existing.visual.faceId));
      if (existing.visual.palId) cleanup.push(deletePal(existing.visual.palId));
      await Promise.allSettled(cleanup);
    }

    return Response.json({ kiosk });
  } catch (error) {
    if (newFaceId) await deleteFace(newFaceId).catch(() => undefined);
    if (newPalId) await deletePal(newPalId).catch(() => undefined);
    if (newKnowledge) await deleteTavusKnowledge({ documentId: newKnowledge.source.id, blobUrl: newKnowledge.blobUrl });
    return apiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    await requireAdminApi();
    const existing = await getKiosk((await params).id);
    if (!existing) return Response.json({ error: "Not found" }, { status: 404 });

    const cleanup: Array<Promise<unknown>> = [];
    cleanup.push(...(existing.visual.knowledgeDocumentIds || []).map((documentId) =>
      deleteTavusKnowledge({
        documentId,
        blobUrl: existing.elevenLabs.knowledgeBase.find((source) => source.id === documentId)?.blobUrl,
      }),
    ));
    if (existing.visual.faceId && !existing.visual.sharedFace) cleanup.push(deleteFace(existing.visual.faceId));
    if (existing.visual.palId) cleanup.push(deletePal(existing.visual.palId));
    await Promise.allSettled(cleanup);
    await deleteKiosk(existing.id);
    return Response.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
