import { requireAdminApi } from "@/lib/auth";
import { getElevenLabsCatalog } from "@/lib/elevenlabs";
import { apiError } from "@/lib/http";

export async function GET() {
  try {
    await requireAdminApi();
    return Response.json(await getElevenLabsCatalog());
  } catch (error) {
    return apiError(error);
  }
}
