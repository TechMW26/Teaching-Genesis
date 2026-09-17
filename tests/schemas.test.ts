import { describe, expect, it } from "vitest";

import { createKioskSchema, kioskCalibrationSchema, loginSchema, slugSchema, updateKioskSchema } from "@/lib/schemas";

const validKiosk = {
  name: "Lobby Guide",
  slug: "lobby-guide",
  description: "Main lobby concierge",
  language: "en",
  llm: "gemini-2.5-flash",
  voiceId: "voice_123",
  ttsModelId: "eleven_flash_v2_5",
  firstMessage: "Hello, how can I help?",
  systemPrompt: "You are a concise and helpful lobby concierge for our headquarters.",
  accentColor: "#c8ff45",
  welcomeTitle: "How can I help?",
  welcomeSubtitle: "Tap below to begin.",
  publish: true,
};

describe("slugSchema", () => {
  it("accepts URL-safe kiosk slugs", () => {
    expect(slugSchema.parse("mumbai-front-desk-2")).toBe("mumbai-front-desk-2");
  });

  it("rejects spaces, capitals and path separators", () => {
    expect(slugSchema.safeParse("Front Desk").success).toBe(false);
    expect(slugSchema.safeParse("front/desk").success).toBe(false);
  });
});

describe("createKioskSchema", () => {
  it("accepts the complete provider configuration", () => {
    expect(createKioskSchema.parse(validKiosk)).toMatchObject({ slug: "lobby-guide" });
  });

  it("rejects malformed portrait URLs and color values", () => {
    expect(createKioskSchema.safeParse({ ...validKiosk, imageUrl: "local-file.jpg" }).success).toBe(false);
    expect(createKioskSchema.safeParse({ ...validKiosk, accentColor: "lime" }).success).toBe(false);
  });
});

describe("updateKioskSchema", () => {
  it("accepts a complete edit with existing knowledge sources", () => {
    expect(updateKioskSchema.parse({
      ...validKiosk,
      knowledgeBase: [{ id: "kb_1", name: "Handbook", type: "file" }],
    }).knowledgeBase).toHaveLength(1);
  });
});

describe("loginSchema", () => {
  it("requires both a valid admin email and password", () => {
    expect(loginSchema.safeParse({ email: "admin@example.com", password: "secret" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "not-an-email", password: "secret" }).success).toBe(false);
    expect(loginSchema.safeParse({ password: "secret" }).success).toBe(false);
  });
});

describe("kioskCalibrationSchema", () => {
  const calibration = {
    faceFilter: "auto" as const,
    loadingOrb: "aurora" as const,
    orbScale: 100,
    orbOffsetX: 0,
    orbOffsetY: 0,
    orbOpacity: 100,
    modelHeight: 95,
    videoScale: 42,
    videoOffsetX: 0,
    videoOffsetY: 2,
    videoFadeHeight: 62,
    videoFadeSpread: 26,
    videoFadeIntensity: 100,
    pngFadeHeight: 27,
    pngFadeSpread: 17,
    pngFadeIntensity: 100,
    hairScaleX: 100,
    hairScaleY: 100,
    hairOffsetX: 0,
    hairOffsetY: 0,
    moustacheScaleX: 100,
    moustacheScaleY: 100,
    moustacheOffsetX: 0,
    moustacheOffsetY: 0,
    beardScaleX: 100,
    beardScaleY: 100,
    beardOffsetX: 0,
    beardOffsetY: 0,
  };

  it("accepts a complete portrait calibration", () => {
    expect(kioskCalibrationSchema.parse(calibration)).toEqual({...calibration,glassesScaleX:100,glassesScaleY:100,glassesOffsetX:0,glassesOffsetY:0,pngScale:100,pngOffsetX:0,pngOffsetY:0});
  });

  it("preserves decimal placement values for fine calibration", () => {
    expect(kioskCalibrationSchema.parse({
      ...calibration,
      videoOffsetX: 0.1,
      hairOffsetY: -1.4,
      moustacheOffsetX: 2.7,
      beardScaleY: 103.5,
      orbScale: 120.5,
      orbOffsetX: -2.4,
      orbOffsetY: 3.7,
      orbOpacity: 72.5,
    })).toMatchObject({
      videoOffsetX: 0.1,
      hairOffsetY: -1.4,
      moustacheOffsetX: 2.7,
      beardScaleY: 103.5,
      orbScale: 120.5,
      orbOffsetX: -2.4,
      orbOffsetY: 3.7,
      orbOpacity: 72.5,
    });
  });

  it("allows tracked facial features to scale through 250 percent", () => {
    expect(kioskCalibrationSchema.safeParse({
      ...calibration,
      hairScaleX: 250,
      hairScaleY: 250,
      moustacheScaleX: 250,
      moustacheScaleY: 250,
      beardScaleX: 250,
      beardScaleY: 250,
    }).success).toBe(true);
  });

  it("rejects values outside the safe kiosk geometry", () => {
    expect(kioskCalibrationSchema.safeParse({ ...calibration, modelHeight: 150 }).success).toBe(false);
    expect(kioskCalibrationSchema.safeParse({ ...calibration, videoOffsetX: -80 }).success).toBe(false);
    expect(kioskCalibrationSchema.safeParse({ ...calibration, beardScaleX: 250.1 }).success).toBe(false);
    expect(kioskCalibrationSchema.safeParse({ ...calibration, orbScale: 250.1 }).success).toBe(false);
    expect(kioskCalibrationSchema.safeParse({ ...calibration, orbOpacity: -0.1 }).success).toBe(false);
    expect(kioskCalibrationSchema.safeParse({ ...calibration, faceFilter: "unknown" }).success).toBe(false);
    expect(kioskCalibrationSchema.safeParse({ ...calibration, loadingOrb: "unknown" }).success).toBe(false);
  });
});
