import { describe, expect, it } from "vitest";

import { normalizeKiosk } from "@/lib/normalize-kiosk";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";
import type { KioskAgent } from "@/lib/types";

describe("normalizeKiosk", () => {
  it("supplies an empty knowledge list for older imported records", () => {
    const legacy = {
      id: "kiosk_1",
      slug: "legacy-agent",
      name: "Legacy agent",
      description: "",
      status: "active",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      elevenLabs: {
        agentId: "agent_1",
        llm: "gemini-2.5-flash",
        voiceId: "voice_1",
        ttsModelId: "eleven_flash_v2_5",
        language: "en",
        firstMessage: "Hello",
        systemPrompt: "You are a helpful agent.",
      },
      visual: { provider: "tavus", status: "not_requested" },
      appearance: { accentColor: "#c8ff45", welcomeTitle: "Hello", welcomeSubtitle: "Speak" },
    } as unknown as KioskAgent;

    expect(normalizeKiosk(legacy).elevenLabs.knowledgeBase).toEqual([]);
    expect(normalizeKiosk(legacy).calibration).toEqual(DEFAULT_KIOSK_CALIBRATION);
  });

  it("does not expose an incomplete visual record as ready", () => {
    const incomplete = {
      id: "kiosk_2",
      slug: "training-agent",
      name: "Training agent",
      description: "",
      status: "active",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      elevenLabs: {
        agentId: "agent_2",
        llm: "gemini-2.5-flash",
        voiceId: "voice_2",
        ttsModelId: "eleven_flash_v2_5",
        language: "en",
        firstMessage: "Hello",
        systemPrompt: "You are a helpful agent.",
        knowledgeBase: [],
      },
      visual: { provider: "tavus", status: "ready", faceId: "face_2" },
      appearance: { accentColor: "#c8ff45", welcomeTitle: "Hello", welcomeSubtitle: "Speak" },
    } as KioskAgent;

    const normalized = normalizeKiosk(incomplete);
    expect(normalized.visual.status).toBe("training");
    expect(normalized.visual.error).toContain("finalizing");
  });
});
