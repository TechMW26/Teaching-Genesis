import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { rootRef } from "@/lib/platform/store";
import { managers, type Account, type Role } from "@/lib/platform/policy";
export const ADMIN_COOKIE = "guruji_session";
export const adminCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 43200,
};
function sign(payload: string) {
  if (!process.env.AUTH_SECRET)
    throw new Error("AUTH_SECRET is not configured");
  return createHmac("sha256", process.env.AUTH_SECRET)
    .update(payload)
    .digest("base64url");
}
export function createAdminSessionValue(user: Account) {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      version: user.version,
      exp: Date.now() + 43200000,
    }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}
export const getSession = cache(async (): Promise<Account | null> => {
  const raw = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!raw) return null;
  try {
    const [payload, sig, ...extra] = raw.split(".");
    const a = Buffer.from(sig || "");
    const b = Buffer.from(sign(payload));
    if (extra.length || a.length !== b.length || !timingSafeEqual(a, b))
      return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (parsed.exp < Date.now() || !/^[-\w]+$/.test(parsed.id)) return null;
    const snap = await rootRef(`accounts/${parsed.id}`).get();
    const u = snap.val();
    if (!u?.active || u.version !== parsed.version) return null;
    const org = await rootRef(`organisations/${u.orgId}/active`).get();
    if (!org.val() && u.role !== "superadmin") return null;
    const { passwordHash: _, ...account } = u;
    void _;
    return account;
  } catch {
    return null;
  }
});
export async function requireUser(allowed?: readonly Role[]) {
  const u = await getSession();
  if (!u) throw new Response("Unauthorized", { status: 401 });
  if (allowed && !allowed.includes(u.role))
    throw new Response("Forbidden", { status: 403 });
  return u;
}
export async function isAdminAuthenticated() {
  const u = await getSession();
  return !!u && managers.includes(u.role);
}
export async function requireAdminApi() {
  return requireUser(managers);
}
export async function tenantId() {
  return (await requireUser()).orgId;
}
