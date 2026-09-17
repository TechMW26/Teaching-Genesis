import {normalizeFaceFilterChoice} from './face-filters';
import type { KioskAgent } from "@/lib/types";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";

const DEFAULT_APPEARANCE: KioskAgent["appearance"] = {
  accentColor: "#c8ff45",
  welcomeTitle: "How can I help?",
  welcomeSubtitle: "Tap below and start speaking naturally.",
};

/** Keeps records created by earlier Genesis versions safe to render and edit. */
export function normalizeKiosk(kiosk: KioskAgent): KioskAgent {
  const visual = kiosk.visual || {
    provider: "tavus" as const,
    status: "not_requested" as const,
  };
  const normalizedVisual = visual.status === "ready" && (!visual.faceId || !visual.palId)
    ? {
        ...visual,
        status: visual.faceId ? "training" as const : "configuration_required" as const,
        error: visual.faceId
          ? "Genesis is finalizing the live visual connection. Check the visual status to continue."
          : "Configure the Genesis visual agent to enable live video.",
      }
    : visual;

  return {
    ...kiosk,
    elevenLabs: {
      ...kiosk.elevenLabs,
      knowledgeBase: Array.isArray(kiosk.elevenLabs?.knowledgeBase)
        ? kiosk.elevenLabs.knowledgeBase
        : [],
    },
    visual: normalizedVisual,
    appearance: {
      ...DEFAULT_APPEARANCE,
      ...kiosk.appearance,
    },
    calibration: {
      ...DEFAULT_KIOSK_CALIBRATION,
      ...kiosk.calibration,
      faceFilter:normalizeFaceFilterChoice(kiosk.calibration?.faceFilter),
    },
  };
}
