import { requireAdminApi } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { createKiosk, listKiosks } from "@/lib/repositories/kiosks";
import { createKioskSchema } from "@/lib/schemas";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";
import {
  deleteFace,
  deletePal,
  isTavusConfigured,
  provisionVisualAvatar,
} from "@/lib/tavus";
import type { KnowledgeSource, KioskAgent } from "@/lib/types";
import { visualSetupFailure } from "@/lib/visual-errors";
import { createTavusKnowledgeText, deleteTavusKnowledge } from "@/lib/tavus-knowledge";

export const maxDuration = 60;

export async function GET() {
  try {
    await requireAdminApi();
    return Response.json({ kiosks: await listKiosks() });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  let faceId: string | undefined;
  let palId: string | undefined;
  let newKnowledge: Awaited<ReturnType<typeof createTavusKnowledgeText>> | undefined;

  try {
    await requireAdminApi();
    const input = createKioskSchema.parse(await request.json());
    const knowledgeBase: KnowledgeSource[] = [];

    if (input.knowledgeText) {
      newKnowledge = await createTavusKnowledgeText(
        input.knowledgeName || `${input.name} knowledge`,
        input.knowledgeText,
      );
      knowledgeBase.push({ ...newKnowledge.source, blobUrl: newKnowledge.blobUrl });
    }

    let visual: KioskAgent["visual"] = input.imageUrl
      ? {
          provider: "tavus",
          status: "configuration_required",
          imageUrl: input.imageUrl,
          error: "Complete the Genesis visual service setup to start training.",
        }
      : { provider: "tavus", status: "not_requested" };

    if (input.imageUrl && isTavusConfigured()) {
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
        faceId = visual.faceId;
        palId = visual.palId;
      } catch (error) {
        const failure = visualSetupFailure(error);
        visual = {
          provider: "tavus",
          ...failure,
          imageUrl: input.imageUrl,
          faceId,
          palId,
        };
      }
    }

    const kiosk = await createKiosk({
      slug: input.slug,
      name: input.name,
      description: input.description,
      status: input.publish ? "active" : "draft",
      elevenLabs: {
        agentId: palId || faceId || `genesis-${crypto.randomUUID()}`,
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
      calibration: DEFAULT_KIOSK_CALIBRATION,
    });

    return Response.json({ kiosk }, { status: 201 });
  } catch (error) {
    if (faceId) await deleteFace(faceId).catch(() => undefined);
    if (palId) await deletePal(palId).catch(() => undefined);
    if (newKnowledge) await deleteTavusKnowledge({ documentId: newKnowledge.source.id, blobUrl: newKnowledge.blobUrl });
    return apiError(error);
  }
}
