import { describe, expect, it } from "vitest";

import { collectKnowledgeSources, importedAgentRecord } from "@/lib/import-elevenlabs";

const agent = {
  agent_id: "agent_existing_123",
  name: "Lobby Concierge",
  tags: ["lobby"],
  conversation_config: {
    agent: {
      first_message: "Welcome to our lobby.",
      language: "en",
      prompt: {
        prompt: "Answer from the supplied handbook.",
        llm: "gemini-2.5-flash",
        knowledge_base: [{ id: "kb_main", name: "Handbook", type: "file" }],
      },
    },
    tts: { voice_id: "voice_123", model_id: "eleven_flash_v2_5" },
  },
};

describe("existing agent import", () => {
  it("copies the provider configuration without changing identifiers", () => {
    const kiosk = importedAgentRecord(agent, "Ava");
    expect(kiosk.elevenLabs).toMatchObject({
      agentId: "agent_existing_123",
      source: "imported",
      llm: "gemini-2.5-flash",
      voiceId: "voice_123",
      voiceName: "Ava",
      ttsModelId: "eleven_flash_v2_5",
      language: "en",
      firstMessage: "Welcome to our lobby.",
    });
    expect(JSON.parse(kiosk.elevenLabs.configurationSnapshotJson || "{}")).toEqual(agent);
  });

  it("collects and deduplicates knowledge references throughout workflows", () => {
    expect(collectKnowledgeSources({
      knowledge_base: [{ id: "kb_1", name: "FAQ", type: "file" }],
      nodes: { entry: { additional_knowledge_base: [{ id: "kb_1", name: "FAQ", type: "file" }, { id: "kb_2", name: "Website", type: "url" }] } },
    })).toEqual([
      { id: "kb_1", name: "FAQ", type: "file" },
      { id: "kb_2", name: "Website", type: "url" },
    ]);
  });
});
