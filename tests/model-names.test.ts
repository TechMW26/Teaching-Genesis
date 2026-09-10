import { describe, expect, it } from "vitest";

import { formatModelName } from "@/lib/model-names";

describe("formatModelName", () => {
  it("formats LLM API identifiers for the admin catalog", () => {
    expect(formatModelName("gemini-2.5-flash")).toBe("Gemini 2.5 Flash");
    expect(formatModelName("gpt-4o-mini")).toBe("GPT-4o Mini");
    expect(formatModelName("gpt-5.6-sol")).toBe("GPT-5.6 Sol");
    expect(formatModelName("claude-sonnet-4-5")).toBe("Claude Sonnet 4.5");
    expect(formatModelName("claude-opus-4-8")).toBe("Claude Opus 4.8");
  });

  it("formats Eleven speech model versions", () => {
    expect(formatModelName("eleven_flash_v2_5")).toBe("Eleven Flash v2.5");
    expect(formatModelName("eleven_multilingual_v2")).toBe("Eleven Multilingual v2");
  });

  it("uses exact names for compact Qwen API identifiers", () => {
    expect(formatModelName("qwen36-35b-a3b")).toBe("Qwen3.6 35B A3B");
  });
});
