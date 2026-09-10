import { requireAdminApi } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { getKiosk, updateKiosk } from "@/lib/repositories/kiosks";
import { kioskCalibrationSchema } from "@/lib/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    await requireAdminApi();
    const { id } = await params;
    if (!(await getKiosk(id))) return Response.json({ error: "Not found" }, { status: 404 });
    const calibration = kioskCalibrationSchema.parse(await request.json());
    const kiosk = await updateKiosk(id, { calibration });
    return Response.json({ calibration: kiosk?.calibration });
  } catch (error) {
    return apiError(error);
  }
}
