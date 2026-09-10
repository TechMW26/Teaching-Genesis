import { requireUser } from "@/lib/auth";
import { rootRef } from "@/lib/platform/store";
import { z } from "zod";
import { apiError } from "@/lib/http";
export async function POST(r: Request) {
  try {
    const u = await requireUser(["superadmin"]);
    const { orgId } = z
      .object({ orgId: z.string().uuid() })
      .parse(await r.json());
    if (!(await rootRef(`organisations/${orgId}`).get()).exists())
      return new Response("Not found", { status: 404 });
    await rootRef(`accounts/${u.id}/orgId`).set(orgId);
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
