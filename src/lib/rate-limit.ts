import "server-only";

import { createHash } from "node:crypto";

import { getAdminDatabase } from "@/lib/firebase/admin";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_STARTS_PER_WINDOW = 8;

export async function enforceSessionRateLimit(request: Request, namespace: string, options?: {limit:number;message:string}) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown";
  const visitor = createHash("sha256").update(ip).digest("hex").slice(0, 24);
  const windowId = Math.floor(Date.now() / WINDOW_MS);
  const key = namespace.replace(/[^a-zA-Z0-9_-]/g, "-");
  const ref = getAdminDatabase().ref(`teachingGenesis/rateLimits/${key}/${visitor}/${windowId}`);
  const result = await ref.transaction((current: { count?: number } | null) => ({
    count: (current?.count ?? 0) + 1,
    expiresAt: Date.now() + WINDOW_MS * 2,
  }));
  const count = Number(result.snapshot.val()?.count ?? 0);
  if (count > (options?.limit ?? MAX_STARTS_PER_WINDOW)) {
    throw Response.json(
      { error: options?.message ?? "Too many session starts. Please wait a few minutes." },
      { status: 429 },
    );
  }
}
