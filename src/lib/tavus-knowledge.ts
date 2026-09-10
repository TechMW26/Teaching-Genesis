import "server-only";

import { del, put } from "@vercel/blob";

import { createTavusDocument, deleteTavusDocument } from "@/lib/tavus";
import type { KnowledgeSource } from "@/lib/types";

function safeFileName(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "knowledge";
}

export async function createTavusKnowledgeText(name: string, text: string) {
  const blob = await put(`knowledge/${safeFileName(name)}.txt`, text, {
    access: "public",
    addRandomSuffix: true,
    contentType: "text/plain; charset=utf-8",
  });
  try {
    const document = await createTavusDocument({ name, url: blob.url });
    return {
      source: { id: document.document_id, name: document.document_name || name, type: "text" } satisfies KnowledgeSource,
      blobUrl: blob.url,
    };
  } catch (error) {
    await del(blob.url).catch(() => undefined);
    throw error;
  }
}

export async function deleteTavusKnowledge(input: { documentId?: string; blobUrl?: string }) {
  await Promise.allSettled([
    ...(input.documentId ? [deleteTavusDocument(input.documentId)] : []),
    ...(input.blobUrl ? [del(input.blobUrl)] : []),
  ]);
}
