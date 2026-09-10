import { z } from "zod";

import { requireAdminApi } from "@/lib/auth";
import { searchElevenVoices } from "@/lib/elevenlabs";
import { apiError } from "@/lib/http";

const querySchema = z.object({
  search: z.string().trim().max(100).default(""),
  nextPageToken: z.string().trim().max(1_000).optional(),
});

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const url = new URL(request.url);
    const query = querySchema.parse({
      search: url.searchParams.get("search") || "",
      nextPageToken: url.searchParams.get("nextPageToken") || undefined,
    });
    const page = await searchElevenVoices(query);
    return Response.json({
      voices: page.voices,
      hasMore: Boolean(page.has_more),
      nextPageToken: page.next_page_token || undefined,
    });
  } catch (error) {
    return apiError(error);
  }
}
