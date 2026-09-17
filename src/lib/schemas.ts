import { z } from "zod";

export const slugSchema = z
  .string()
  .min(3)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens");

export const createKioskSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema,
  description: z.string().trim().max(240).default(""),
  language: z.string().trim().min(2).max(20),
  llm: z.string().trim().min(2).max(100),
  voiceId: z.string().trim().min(2).max(120),
  voiceName: z.string().trim().max(120).optional(),
  ttsModelId: z.string().trim().min(2).max(120),
  firstMessage: z.string().trim().min(2).max(500),
  systemPrompt: z.string().trim().min(20).max(20_000),
  knowledgeName: z.string().trim().max(120).optional(),
  knowledgeText: z.string().trim().max(200_000).optional(),
  imageUrl: z.string().url().optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#c9ff47"),
  welcomeTitle: z.string().trim().min(2).max(100),
  welcomeSubtitle: z.string().trim().max(240).default(""),
  publish: z.boolean().default(true),
});

export type CreateKioskInput = z.infer<typeof createKioskSchema>;

export const updateKioskSchema = createKioskSchema.omit({ publish: true }).extend({
  knowledgeBase: z.array(z.object({
    id: z.string().trim().min(1).max(300),
    name: z.string().trim().min(1).max(300),
    type: z.enum(["text", "url", "file"]),
    blobUrl: z.string().url().optional(),
  })).max(500).optional(),
  imageUrl: z.string().url().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(500),
});

export const kioskCalibrationSchema = z.object({
  pngScale:z.number().min(50).max(200).default(100),
  pngOffsetX:z.number().min(-50).max(50).default(0),
  pngOffsetY:z.number().min(-50).max(50).default(0),
  glassesScaleX:z.number().min(50).max(200).default(100),
  glassesScaleY:z.number().min(50).max(200).default(100),
  glassesOffsetX:z.number().min(-50).max(50).default(0),
  glassesOffsetY:z.number().min(-50).max(50).default(0),
  faceFilter: z.enum(["auto", "off", "glasses"]),
  loadingOrb: z.enum(["off", "aurora", "ember", "toxic", "ice", "plasma", "ghost", "daylight"]),
  orbScale: z.number().min(40).max(250),
  orbOffsetX: z.number().min(-50).max(50),
  orbOffsetY: z.number().min(-50).max(50),
  orbOpacity: z.number().min(0).max(100),
  modelHeight: z.number().min(60).max(110),
  videoScale: z.number().min(15).max(100),
  videoOffsetX: z.number().min(-50).max(50),
  videoOffsetY: z.number().min(-30).max(50),
  videoFadeHeight: z.number().min(0).max(100),
  videoFadeSpread: z.number().min(1).max(60),
  videoFadeIntensity: z.number().min(0).max(100),
  pngFadeHeight: z.number().min(0).max(70),
  pngFadeSpread: z.number().min(1).max(50),
  pngFadeIntensity: z.number().min(0).max(100),
  hairScaleX: z.number().min(50).max(250),
  hairScaleY: z.number().min(50).max(250),
  hairOffsetX: z.number().min(-50).max(50),
  hairOffsetY: z.number().min(-50).max(50),
  moustacheScaleX: z.number().min(50).max(250),
  moustacheScaleY: z.number().min(50).max(250),
  moustacheOffsetX: z.number().min(-50).max(50),
  moustacheOffsetY: z.number().min(-50).max(50),
  beardScaleX: z.number().min(50).max(250),
  beardScaleY: z.number().min(50).max(250),
  beardOffsetX: z.number().min(-50).max(50),
  beardOffsetY: z.number().min(-50).max(50),
});
