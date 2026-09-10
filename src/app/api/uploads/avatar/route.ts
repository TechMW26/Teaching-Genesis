import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

import { requireAdminApi } from "@/lib/auth";
import { apiError } from "@/lib/http";

export async function POST(request: Request) {
  try {
    await requireAdminApi();
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
        maximumSizeInBytes: 10 * 1024 * 1024,
        addRandomSuffix: true,
      }),
      onUploadCompleted: async () => {
        // The resulting public URL is persisted only when the agent form is submitted.
      },
    });
    return Response.json(result);
  } catch (error) {
    return apiError(error);
  }
}
