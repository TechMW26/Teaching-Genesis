import {TEACHER_CONVERSATIONAL_FLOW} from "./platform/response-speed";
import {attachBlackboard} from "./blackboard/provider";
import {teachingLanguages} from "./platform/language-policy";
import "server-only";

import { requireEnv, serverEnv } from "@/lib/server-env";
import {
  buildConversationPayload,
  buildEchoPalPayload,
  buildFacePayload,
  buildFullPalPayload,
  buildTtsLayer,
  isNativeTavusVoice,
  withSpokenOutputGuardrail,
} from "@/lib/tavus-payloads";
import type { KioskAgent } from "@/lib/types";
import { visualTrainingFailure } from "@/lib/visual-errors";

const BASE_URL = "https://tavusapi.com";

async function tavusFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-api-key": requireEnv(serverEnv.tavusApiKey, "TAVUS_API_KEY"),
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Tavus ${response.status}: ${details.slice(0, 500)}`);
  }
  const body = await response.text();
  return (body ? JSON.parse(body) : undefined) as T;
}

export function isTavusConfigured() {
  return Boolean(serverEnv.tavusApiKey);
}

export type TavusFace = {
  face_id: string;
  status: string;
  error_message?: string | null;
};

export async function createFace(input: { name: string; imageUrl: string }) {
  return tavusFetch<TavusFace>("/v2/faces", {
    method: "POST",
    body: JSON.stringify(
      buildFacePayload({
        ...input,
        callbackUrl: serverEnv.tavusWebhookSecret
          ? `${serverEnv.appUrl}/api/webhooks/tavus/${serverEnv.tavusWebhookSecret}`
          : undefined,
      }),
    ),
  });
}

export async function getFace(faceId: string) {
  return tavusFetch<TavusFace>(`/v2/faces/${encodeURIComponent(faceId)}`);
}

export async function createEchoPal(input: {
  name: string;
  faceId: string;
  voiceId: string;
}) {
  return tavusFetch<{ pal_id: string }>("/v2/pals", {
    method: "POST",
    body: JSON.stringify(
      buildEchoPalPayload({
        ...input,
        elevenLabsApiKey: requireEnv(
          serverEnv.elevenLabsApiKey,
          "ELEVENLABS_API_KEY",
        ),
      }),
    ),
  });
}

export async function createFullPal(input: {
  name: string;
  faceId: string;
  systemPrompt: string;
  language: string;
  voiceId?: string;
  llmModel?: string;
  documentIds?: string[];
}) {
  const pal=await tavusFetch<{ pal_id: string }>("/v2/pals", {
    method: "POST",
    body: JSON.stringify(
      buildFullPalPayload({
        ...input,
        elevenLabsApiKey: serverEnv.elevenLabsApiKey,
      }),
    ),
  });
  try {await attachBlackboard(pal.pal_id)} catch(e) {await deletePal(pal.pal_id).catch(()=>{});throw e}
  return pal;
}

export async function updateFullPal(input: {
  palId: string;
  name: string;
  systemPrompt: string;
  language: string;
  voiceId: string;
  llmModel: string;
  documentIds?: string[];
}) {
  const sttEngine = input.language === "hi" ? "tavus-soniox" : "tavus-auto";
  const operations = [
    { op: "add", path: "/pal_name", value: input.name },
    {
      op: "add",
      path: "/system_prompt",
      value: withSpokenOutputGuardrail(input.systemPrompt),
    },
    { op: "add", path: "/languages", value: teachingLanguages(input.language) },
    {
      op: "add",
      path: "/layers/llm",
      value: { model: input.llmModel, speculative_inference: true },
    },
    {
      op: "add",
      path: "/layers/tts",
      value: buildTtsLayer(input.voiceId, serverEnv.elevenLabsApiKey),
    },
    { op: "add", path: "/layers/stt", value: { stt_engine: sttEngine } },
    { op: "add", path: "/layers/conversational_flow", value: {...TEACHER_CONVERSATIONAL_FLOW} },
    { op: "add", path: "/document_ids", value: input.documentIds || [] },
  ];
  return tavusFetch<{ pal_id: string }>(
    `/v2/pals/${encodeURIComponent(input.palId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(operations),
    },
  );
}

export type TavusVoice = {
  voice_id: string;
  voice_name: string;
  description?: string;
  voice_type?: string;
  status?: string;
  tags?: string[];
};

export async function listTavusVoices() {
  return tavusFetch<{ data: TavusVoice[]; total_count: number }>(
    "/v2/voices?source=all&limit=100&sort=asc",
  );
}

export async function createTavusDocument(input: {
  name: string;
  url: string;
}) {
  return tavusFetch<{
    document_id: string;
    document_name: string;
    status: string;
  }>("/v2/documents", {
    method: "POST",
    body: JSON.stringify({
      document_name: input.name,
      document_url: input.url,
    }),
  });
}

export async function deleteTavusDocument(documentId: string) {
  return tavusFetch<unknown>(
    `/v2/documents/${encodeURIComponent(documentId)}`,
    { method: "DELETE" },
  );
}

export async function provisionVisualAvatar(input: {
  name: string;
  imageUrl: string;
  systemPrompt: string;
  language: string;
  voiceId: string;
  llmModel: string;
  documentIds?: string[];
}): Promise<KioskAgent["visual"]> {
  const face = await createFace({ name: input.name, imageUrl: input.imageUrl });
  const faceReady = ["ready", "completed"].includes(face.status.toLowerCase());
  let palId: string | undefined;
  if (faceReady) {
    try {
      const pal = await createFullPal({
        name: input.name,
        faceId: face.face_id,
        systemPrompt: input.systemPrompt,
        language: input.language,
        voiceId: input.voiceId,
        llmModel: input.llmModel,
        documentIds: input.documentIds,
      });
      palId = pal.pal_id;
    } catch (error) {
      await deleteFace(face.face_id).catch(() => undefined);
      throw error;
    }
  }
  return {
    provider: "tavus",
    pipelineMode: "full",
    status: faceReady ? "ready" : "training",
    imageUrl: input.imageUrl,
    faceId: face.face_id,
    palId,
    llmModel: input.llmModel,
    ttsEngine: isNativeTavusVoice(input.voiceId) ? "tavus-auto" : "elevenlabs",
    tavusVoiceId: input.voiceId,
    sttEngine: input.language === "hi" ? "tavus-soniox" : "tavus-auto",
    knowledgeDocumentIds: input.documentIds,
  };
}

export async function reconcileVisualAvatar(input: {
  visual: KioskAgent["visual"];
  name: string;
  systemPrompt: string;
  language: string;
}): Promise<KioskAgent["visual"]> {
  if (!input.visual.faceId) return input.visual;

  const face = await getFace(input.visual.faceId);
  const normalizedStatus = face.status.toLowerCase();
  if (normalizedStatus === "error" || normalizedStatus === "failed") {
    return {
      ...input.visual,
      ...visualTrainingFailure(face.error_message),
    };
  }
  if (normalizedStatus !== "ready" && normalizedStatus !== "completed") {
    return { ...input.visual, status: "training", error: undefined };
  }

  let palId = input.visual.palId;
  if (!palId) {
    const pal = await createFullPal({
      name: input.name,
      faceId: input.visual.faceId,
      systemPrompt: input.systemPrompt,
      language: input.language,
      voiceId: input.visual.tavusVoiceId,
      llmModel: input.visual.llmModel,
      documentIds: input.visual.knowledgeDocumentIds,
    });
    palId = pal.pal_id;
  }
  return {
    ...input.visual,
    pipelineMode: "full",
    status: "ready",
    palId,
    llmModel: input.visual.llmModel || "tavus-gemma-4",
    ttsEngine: isNativeTavusVoice(input.visual.tavusVoiceId)
      ? "tavus-auto"
      : input.visual.ttsEngine || "elevenlabs",
    sttEngine:
      input.visual.sttEngine ||
      (input.language === "hi" ? "tavus-soniox" : "tavus-auto"),
    error: undefined,
  };
}

export async function createTavusConversation(input: {
  faceId: string;
  palId: string;
  name: string;
  pipelineMode?: "echo" | "full";
  firstMessage?: string;
  language?: string;
}) {
  return tavusFetch<{
    conversation_id: string;
    conversation_url: string;
    meeting_token?: string;
  }>("/v2/conversations", {
    method: "POST",
    body: JSON.stringify(buildConversationPayload(input)),
  });
}

export async function getTavusConversation(conversationId: string) {
  return tavusFetch<{
    conversation_id: string;
    pal_id: string;
    status: string;
  }>(`/v2/conversations/${encodeURIComponent(conversationId)}`);
}

export async function endTavusConversation(conversationId: string) {
  return tavusFetch<unknown>(
    `/v2/conversations/${encodeURIComponent(conversationId)}/end`,
    {
      method: "POST",
    },
  );
}

export async function deleteFace(faceId: string) {
  return tavusFetch<unknown>(`/v2/faces/${encodeURIComponent(faceId)}`, {
    method: "DELETE",
  });
}

export async function deletePal(palId: string) {
  return tavusFetch<unknown>(`/v2/pals/${encodeURIComponent(palId)}`, {
    method: "DELETE",
  });
}
