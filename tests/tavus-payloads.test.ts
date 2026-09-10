import { describe, expect, it } from "vitest";

import {
  buildConversationPayload,
  buildEchoPalPayload,
  buildFacePayload,
  buildFullPalPayload,
} from "../src/lib/tavus-payloads";

describe("Genesis visual provider payloads", () => {
  it("uses an image-training voice slug rather than an ElevenLabs voice ID", () => {
    const payload = buildFacePayload({
      name: "Guide",
      imageUrl: "https://example.com/guide.png",
      callbackUrl: "https://example.com/webhook",
    });

    expect(payload).toMatchObject({
      face_name: "Guide",
      train_image_url: "https://example.com/guide.png",
      model_name: "phoenix-4",
      auto_fix_training_image: true,
      voice_name: "anna",
    });
    expect(payload).not.toHaveProperty("default_voice_id");
  });

  it("binds the echo persona to its trained face and existing ElevenLabs voice", () => {
    const payload = buildEchoPalPayload({
      name: "Guide Echo",
      faceId: "face_123",
      voiceId: "eleven_voice_123",
      elevenLabsApiKey: "secret",
    });
    expect(payload).toMatchObject({
      pipeline_mode: "echo",
      default_face_id: "face_123",
      disclosure_type: "off",
      layers: {
        tts: {
          tts_engine: "elevenlabs",
          external_voice_id: "eleven_voice_123",
        },
      },
    });
    expect(payload).not.toHaveProperty("system_prompt");
  });

  it("creates a three-participant green-screen room for front and rear displays", () => {
    expect(
      buildConversationPayload({
        name: "Guide",
        faceId: "face_123",
        palId: "pal_123",
      }),
    ).toMatchObject({
      face_id: "face_123",
      pal_id: "pal_123",
      require_auth: true,
      max_participants: 3,
      properties: {
        apply_greenscreen: true,
        max_call_duration: 3600,
        participant_left_timeout: 10,
        participant_absent_timeout: 45,
      },
    });
  });

  it("configures a Hindi full-pipeline PAL with the selected ElevenLabs voice", () => {
    const payload = buildFullPalPayload({
      name: "Rani Laxmi Bai",
      faceId: "face_123",
      systemPrompt: "You are Rani Laxmi Bai.",
      language: "hi",
      voiceId: "voice_123",
      elevenLabsApiKey: "secret",
    });

    expect(payload).toMatchObject({
      pipeline_mode: "full",
      system_prompt: expect.stringContaining("You are Rani Laxmi Bai."),
      default_face_id: "face_123",
      languages: ["hi", "en"],
      layers: {
        llm: { model: "tavus-gemma-4" },
        tts: {
          tts_engine: "elevenlabs",
          api_key: "secret",
          external_voice_id: "voice_123",
          tts_model_name: "eleven_v3_conversational",
        },
        stt: { stt_engine: "tavus-soniox" },
        conversational_flow: { turn_detection_model: "sparrow-2" },
        perception: { perception_model: "raven-1" },
      },
    });
    expect(payload.layers.tts).not.toHaveProperty("voice_id");
    expect(payload.system_prompt).toContain(
      "Never output or narrate stage directions",
    );
    expect(payload.system_prompt).toContain("[exhales]");
  });

  it("adds the stored greeting and language to full-pipeline conversations", () => {
    expect(
      buildConversationPayload({
        name: "Rani Laxmi Bai",
        faceId: "face_123",
        palId: "pal_123",
        pipelineMode: "full",
        firstMessage: "Namaste",
        language: "hi",
      }),
    ).toMatchObject({
      custom_greeting: "Namaste",
      properties: {
        apply_greenscreen: true,
        languages: ["hi", "en"],
      },
    });
  });
});

import { buildTtsLayer } from "@/lib/tavus-payloads";
it("keeps native Tavus voices out of the ElevenLabs TTS configuration", () => {
  expect(buildTtsLayer("v650ca13b1237", "configured-key")).toEqual({
    tts_engine: "tavus-auto",
    voice_id: "v650ca13b1237",
  });
});
