import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import {
  ADMIN_COOKIE,
  adminCookieOptions,
  createAdminSessionValue,
} from "@/lib/auth";
import { rootRef } from "@/lib/platform/store";
import { checkPassword, hashPassword } from "@/lib/platform/password";
import { z } from "zod";
import { apiError } from "@/lib/http";
const dummy = hashPassword("nonexistent-account-timing");
export async function POST(request: Request) {
  try {
    const { email, password } = z
      .object({ email: z.email(), password: z.string().min(1).max(256) })
      .parse(await request.json());
    const key = createHash("sha256")
      .update(email.toLowerCase().trim())
      .digest("hex");
    const bucket = rootRef(`loginLimits/${key}`);
    const now = Date.now();
    const result = await bucket.transaction((v) =>
      !v || v.until < now
        ? { count: 1, until: now + 900000 }
        : v.count >= 15
          ? undefined
          : { ...v, count: v.count + 1 },
    );
    if (!result.committed)
      return Response.json(
        { error: "Too many attempts. Try again in 15 minutes." },
        { status: 429 },
      );
    const id = (await rootRef(`emailIndex/${key}`).get()).val();
    const u = id ? (await rootRef(`accounts/${id}`).get()).val() : null;
    if (!checkPassword(password, u?.passwordHash || dummy) || !u?.active)
      return Response.json(
        { error: "Incorrect email or password" },
        { status: 401 },
      );
    const org = (await rootRef(`organisations/${u.orgId}/active`).get()).val();
    if (!org && u.role !== "superadmin")
      return Response.json(
        { error: "Organisation access is suspended" },
        { status: 403 },
      );
    const response = NextResponse.json({ ok: true });
    response.cookies.set(
      ADMIN_COOKIE,
      createAdminSessionValue(u),
      adminCookieOptions,
    );
    return response;
  } catch (e) {
    return apiError(e);
  }
}
