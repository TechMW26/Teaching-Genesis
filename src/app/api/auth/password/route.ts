import { rotatePasswordRecord } from "@/lib/platform/account-updates";
import { NextResponse } from "next/server";
import {
  requireUser,
  createAdminSessionValue,
  ADMIN_COOKIE,
  adminCookieOptions,
} from "@/lib/auth";
import { rootRef } from "@/lib/platform/store";
import { checkPassword, hashPassword } from "@/lib/platform/password";
import { z } from "zod";
import { apiError } from "@/lib/http";
export async function POST(r: Request) {
  try {
    const u = await requireUser();
    const { currentPassword, newPassword } = z
      .object({
        currentPassword: z.string().max(256),
        newPassword: z.string().min(12).max(128),
      })
      .parse(await r.json());
    const ref = rootRef(`accounts/${u.id}`);
    const current = (await ref.get()).val();
    if (!checkPassword(currentPassword, current.passwordHash))
      return Response.json(
        { error: "Current password is incorrect" },
        { status: 400 },
      );
    const passwordHash = hashPassword(newPassword);
    const result = await ref.transaction((v) =>
      rotatePasswordRecord(v, current.passwordHash, passwordHash),
    );
    if (!result.committed || !result.snapshot.exists())
      return Response.json(
        { error: "Account changed. Please try again." },
        { status: 409 },
      );
    const response = NextResponse.json({ ok: true });
    response.cookies.set(
      ADMIN_COOKIE,
      createAdminSessionValue(result.snapshot.val()),
      adminCookieOptions,
    );
    return response;
  } catch (e) {
    return apiError(e);
  }
}
