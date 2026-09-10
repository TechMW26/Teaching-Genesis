import "server-only";

import { randomUUID } from "node:crypto";

import { validKey } from "@/lib/platform/policy";
import { tenantId } from "@/lib/auth";
import { rootRef, orgRef } from "@/lib/platform/store";
async function scopedDatabase() { const root=orgRef(await tenantId()); return { ref:(path="") => path ? root.child(path) : root }; }
import { normalizeKiosk } from "@/lib/normalize-kiosk";
import type { KioskAgent } from "@/lib/types";

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function listKiosks(): Promise<KioskAgent[]> {
  const snapshot = await (await scopedDatabase()).ref("kiosks").get();
  if (!snapshot.exists()) return [];
  return Object.values(snapshot.val() as Record<string, KioskAgent>).map(normalizeKiosk).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export async function getKiosk(id: string): Promise<KioskAgent | null> {
  if (!validKey(id)) return null;
  const snapshot = await (await scopedDatabase()).ref(`kiosks/${id}`).get();
  return snapshot.exists() ? normalizeKiosk(snapshot.val() as KioskAgent) : null;
}

export async function getKioskBySlug(slug: string): Promise<KioskAgent | null> {
  if (!validKey(slug)) return null;
  const idSnapshot = await (await scopedDatabase()).ref(`kioskSlugs/${slug}`).get();
  if (!idSnapshot.exists()) return null;
  return getKiosk(idSnapshot.val() as string);
}

export async function getKioskByElevenAgentId(agentId: string): Promise<KioskAgent | null> {
  const kiosks = await listKiosks();
  return kiosks.find((kiosk) => kiosk.elevenLabs.agentId === agentId) || null;
}

export async function createImportedKiosk(
  kiosk: Omit<KioskAgent, "id" | "createdAt" | "updatedAt">,
): Promise<KioskAgent> {
  const existing = await getKioskByElevenAgentId(kiosk.elevenLabs.agentId);
  if (existing) return existing;

  const baseSlug = kiosk.slug;
  for (let suffix = 1; suffix <= 100; suffix += 1) {
    try {
      return await createKiosk({
        ...kiosk,
        slug: suffix === 1 ? baseSlug : `${baseSlug}-${suffix}`.slice(0, 60),
      });
    } catch (error) {
      if (!(error instanceof Error) || !error.message.includes("already in use")) throw error;
    }
  }
  throw new Error("Could not allocate a public URL for the imported agent");
}

export async function createKiosk(
  kiosk: Omit<KioskAgent, "id" | "createdAt" | "updatedAt">,
): Promise<KioskAgent> {
  const database = (await scopedDatabase());
  const id = randomUUID();
  const slugRef = database.ref(`kioskSlugs/${kiosk.slug}`);
  const reservation = await slugRef.transaction(
    (current) => current ?? id,
    undefined,
    false,
  );

  if (!reservation.committed || reservation.snapshot.val() !== id) {
    throw new Error("That public URL is already in use");
  }

  const now = new Date().toISOString();
  const record = stripUndefined({ ...kiosk, id, createdAt: now, updatedAt: now });
  try {
    await database.ref(`kiosks/${id}`).set(record);
    if (record.visual.faceId && !record.visual.sharedFace) await rootRef(`faceIndex/${record.visual.faceId}`).set({orgId:await tenantId(),kioskId:id});
    return record;
  } catch (error) {
    await slugRef.remove();
    throw error;
  }
}

export async function updateKiosk(id: string, patch: Partial<KioskAgent>) {
  const existing = await getKiosk(id);
  if (!existing) throw new Error("Kiosk agent not found");
  const database = (await scopedDatabase());
  const nextSlug = patch.slug || existing.slug;

  if (nextSlug !== existing.slug) {
    const reservation = await database.ref(`kioskSlugs/${nextSlug}`).transaction(
      (current) => current ?? id,
      undefined,
      false,
    );
    if (!reservation.committed || reservation.snapshot.val() !== id) {
      throw new Error("That public URL is already in use");
    }
  }

  const next = stripUndefined({
    ...existing,
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  });
  try {
    await database.ref().update({
      [`kiosks/${id}`]: next,
      ...(nextSlug !== existing.slug
        ? {
            [`kioskSlugs/${existing.slug}`]: null,
            [`kioskSlugs/${nextSlug}`]: id,
          }
        : {}),
    });
  } catch (error) {
    if (nextSlug !== existing.slug) {
      await database.ref(`kioskSlugs/${nextSlug}`).transaction(
        (current) => current === id ? null : current,
        undefined,
        false,
      ).catch(() => undefined);
    }
    throw error;
  }
  if (next.visual.faceId && !next.visual.sharedFace) await rootRef(`faceIndex/${next.visual.faceId}`).set({orgId:await tenantId(),kioskId:id});
  return getKiosk(id);
}

export async function deleteKiosk(id: string) {
  const existing = await getKiosk(id);
  if (!existing) return null;
  await (await scopedDatabase()).ref().update({
    [`kiosks/${id}`]: null,
    [`kioskSlugs/${existing.slug}`]: null,
  });
  return existing;
}
