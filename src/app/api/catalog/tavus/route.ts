import { requireAdminApi } from "@/lib/auth";
import { getElevenLabsCatalog } from "@/lib/elevenlabs";
import { apiError } from "@/lib/http";

const LLM_MODELS = [
  { model_id: "tavus-gemma-4", name: "Gemma 4" },
  { model_id: "tavus-gpt-5.6-sol", name: "GPT-5.6 Sol" },
  { model_id: "tavus-gpt-5.6-terra", name: "GPT-5.6 Terra" },
  { model_id: "tavus-gemini-2.5-flash", name: "Gemini 2.5 Flash" },
];

export async function GET() {
  try {
    await requireAdminApi();
    const catalog = await getElevenLabsCatalog();
    return Response.json({
      voices: catalog.voices,
      voiceHasMore: catalog.voiceHasMore,
      voiceNextPageToken: catalog.voiceNextPageToken,
      llms: LLM_MODELS,
      speechModels: [{ model_id: "eleven_v3_conversational", name: "Eleven v3 Conversational through Genesis" }],
      fetchedAt: catalog.fetchedAt,
    });
  } catch (error) {
    return apiError(error);
  }
}
