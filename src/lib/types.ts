export type KnowledgeSource = {
  id: string;
  name: string;
  type: "text" | "url" | "file";
  blobUrl?: string;
};

export type VisualStatus =
  | "not_requested"
  | "configuration_required"
  | "training"
  | "ready"
  | "failed";

export type FaceFilterChoice = "auto" | "off" | "glasses";
export type LoadingOrbPreset = "off" | "aurora" | "ember" | "toxic" | "ice" | "plasma" | "ghost" | "daylight";

export type KioskCalibration = {
  faceFilter: FaceFilterChoice;
  glassesScaleX: number;
  glassesScaleY: number;
  glassesOffsetX: number;
  glassesOffsetY: number;
  loadingOrb: LoadingOrbPreset;
  orbScale: number;
  orbOffsetX: number;
  orbOffsetY: number;
  orbOpacity: number;
  modelHeight: number;
  pngScale: number;
  pngOffsetX: number;
  pngOffsetY: number;
  videoScale: number;
  videoOffsetX: number;
  videoOffsetY: number;
  videoFadeHeight: number;
  videoFadeSpread: number;
  videoFadeIntensity: number;
  pngFadeHeight: number;
  pngFadeSpread: number;
  pngFadeIntensity: number;
  hairScaleX: number;
  hairScaleY: number;
  hairOffsetX: number;
  hairOffsetY: number;
  moustacheScaleX: number;
  moustacheScaleY: number;
  moustacheOffsetX: number;
  moustacheOffsetY: number;
  beardScaleX: number;
  beardScaleY: number;
  beardOffsetX: number;
  beardOffsetY: number;
};

export type KioskAgent = {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: "draft" | "active" | "disabled";
  createdAt: string;
  updatedAt: string;
  elevenLabs: {
    agentId: string;
    source?: "genesis" | "imported";
    importedAt?: string;
    originalCreatedAt?: string;
    tags?: string[];
    llm: string;
    voiceId: string;
    voiceName?: string;
    ttsModelId: string;
    language: string;
    firstMessage: string;
    systemPrompt: string;
    knowledgeBase: KnowledgeSource[];
    configurationSnapshotJson?: string;
  };
  visual: {
    provider: "tavus";
    sharedFace?: boolean;
    pipelineMode?: "echo" | "full";
    status: VisualStatus;
    imageUrl?: string;
    faceId?: string;
    palId?: string;
    llmModel?: string;
    ttsEngine?: string;
    tavusVoiceId?: string;
    sttEngine?: string;
    knowledgeDocumentIds?: string[];
    error?: string;
  };
  appearance: {
    accentColor: string;
    welcomeTitle: string;
    welcomeSubtitle: string;
  };
  calibration?: KioskCalibration;
};

export type PublicKioskAgent = Pick<
  KioskAgent,
  "id" | "slug" | "name" | "description" | "appearance" | "visual"
> & { calibration: KioskCalibration };
