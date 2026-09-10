import type { ElevenAgentDetail } from "@/lib/elevenlabs";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";
import type { KnowledgeSource, KioskAgent } from "@/lib/types";

function asObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export function slugifyImportedAgent(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 52) || "imported-agent";
}

export function collectKnowledgeSources(value: unknown): KnowledgeSource[] {
  const sources = new Map<string, KnowledgeSource>();

  function visit(current: unknown, key = "") {
    if (Array.isArray(current)) {
      if (key === "knowledge_base" || key === "additional_knowledge_base") {
        for (const item of current) {
          const record = asObject(item);
          const id = typeof record?.id === "string" ? record.id : "";
          if (!id) continue;
          const rawType = typeof record?.type === "string" ? record.type : "file";
          sources.set(id, {
            id,
            name: typeof record?.name === "string" && record.name ? record.name : "Knowledge source",
            type: rawType === "url" ? "url" : rawType === "text" ? "text" : "file",
          });
        }
      }
      for (const item of current) visit(item);
      return;
    }

    const record = asObject(current);
    if (!record) return;
    for (const [childKey, child] of Object.entries(record)) visit(child, childKey);
  }

  visit(value);
  return [...sources.values()];
}

export function importedAgentRecord(
  agent: ElevenAgentDetail,
  voiceName?: string,
): Omit<KioskAgent, "id" | "createdAt" | "updatedAt"> {
  const config = agent.conversation_config;
  const prompt = config?.agent?.prompt;
  const tts = config?.tts;
  const importedAt = new Date().toISOString();

  return {
    slug: slugifyImportedAgent(agent.name),
    name: agent.name,
    description: "Imported existing voice agent",
    status: "active",
    elevenLabs: {
      agentId: agent.agent_id,
      source: "imported",
      importedAt,
      tags: agent.tags || [],
      llm: prompt?.llm || "configured-in-workflow",
      voiceId: tts?.voice_id || "configured-in-workflow",
      voiceName,
      ttsModelId: tts?.model_id || "configured-in-workflow",
      language: config?.agent?.language || "en",
      firstMessage: config?.agent?.first_message || "",
      systemPrompt: prompt?.prompt || "Configuration is managed by the imported agent workflow.",
      knowledgeBase: collectKnowledgeSources(agent),
      configurationSnapshotJson: JSON.stringify(agent),
    },
    visual: { provider: "tavus", status: "not_requested" },
    appearance: {
      accentColor: "#c8ff45",
      welcomeTitle: `Talk to ${agent.name}`,
      welcomeSubtitle: "Tap below and start speaking naturally.",
    },
    calibration: DEFAULT_KIOSK_CALIBRATION,
  };
}
