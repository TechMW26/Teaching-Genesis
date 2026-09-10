import { z } from "zod";

import { requireAdminApi } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { listTavusVoices } from "@/lib/tavus";

const querySchema = z.object({ search: z.string().trim().max(100).default("") });

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const search = querySchema.parse({ search: new URL(request.url).searchParams.get("search") || "" }).search.toLowerCase();
    const catalog = await listTavusVoices();
    const voices = catalog.data
      .filter((voice) => voice.status === "completed")
      .filter((voice) => !search || [voice.voice_name, voice.description, ...(voice.tags || [])].join(" ").toLowerCase().includes(search))
      .map((voice) => ({
        voice_id: voice.voice_id,
        name: voice.voice_name,
        category: voice.voice_type,
        labels: Object.fromEntries((voice.tags || []).map((tag, index) => [`tag_${index}`, tag])),
      }));
    return Response.json({ voices, hasMore: false });
  } catch (error) {
    return apiError(error);
  }
}
