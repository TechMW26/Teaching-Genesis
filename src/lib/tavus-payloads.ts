import {BOARD_GUIDANCE} from "./blackboard/protocol";
import {LANGUAGE_CONTINUITY,teachingLanguages} from "./platform/language-policy";
type FacePayloadInput = {
  name: string;
  imageUrl: string;
  callbackUrl?: string;
};

type PalPayloadInput = {
  name: string;
  faceId: string;
  voiceId: string;
  elevenLabsApiKey: string;
};

type FullPalPayloadInput = {
  name: string;
  faceId: string;
  systemPrompt: string;
  language: string;
  voiceId?: string;
  llmModel?: string;
  documentIds?: string[];
  elevenLabsApiKey?: string;
};

type ConversationPayloadInput = {
  faceId: string;
  palId: string;
  name: string;
  pipelineMode?: "echo" | "full";
  firstMessage?: string;
  language?: string;
};

export const TAVUS_ELEVENLABS_MODEL = "eleven_v3_conversational";

const SPOKEN_OUTPUT_GUARDRAIL = `

SPOKEN OUTPUT RULES
Output only the words that should be spoken aloud. Never output or narrate stage directions, performance cues, sound-effect labels, bracketed text such as [exhales], parenthetical actions, or markup. Convey emotion through natural wording and punctuation instead.`;

export function withSpokenOutputGuardrail(systemPrompt: string) {
  const spoken = systemPrompt.includes("SPOKEN OUTPUT RULES") ? systemPrompt : `${systemPrompt.trim()}${SPOKEN_OUTPUT_GUARDRAIL}`;
  const language=spoken.includes(LANGUAGE_CONTINUITY) ? spoken : `${spoken}\n\n${LANGUAGE_CONTINUITY}`;
  return language.includes(BOARD_GUIDANCE) ? language : `${language}\n\n${BOARD_GUIDANCE}`;
}

export function buildFacePayload(input: FacePayloadInput) {
  return {
    face_name: input.name,
    train_image_url: input.imageUrl,
    model_name: "phoenix-4",
    auto_fix_training_image: true,
    voice_name: "anna",
    callback_url: input.callbackUrl,
  };
}

export function buildEchoPalPayload(input: PalPayloadInput) {
  return {
    pal_name: input.name,
    pipeline_mode: "echo",
    default_face_id: input.faceId,
    disclosure_type: "off",
    layers: {
      tts: {
        tts_engine: "elevenlabs",
        api_key: input.elevenLabsApiKey,
        external_voice_id: input.voiceId,
      },
    },
  };
}

export function buildFullPalPayload(input: FullPalPayloadInput) {
  return {
    pal_name: input.name,
    pipeline_mode: "full",
    system_prompt: withSpokenOutputGuardrail(input.systemPrompt),
    default_face_id: input.faceId,
    languages: teachingLanguages(input.language),
    disclosure_type: "off",
    layers: {
      llm: {
        model: input.llmModel || "tavus-gemma-4",
        speculative_inference: true,
      },
      tts: buildTtsLayer(input.voiceId, input.elevenLabsApiKey),
      stt: {
        stt_engine: input.language === "hi" ? "tavus-soniox" : "tavus-auto",
      },
      conversational_flow: {
        turn_detection_model: "sparrow-2",
        turn_taking_patience: "medium",
        pal_interruptibility: "high",
        idle_engagement: "patient",
      },
      perception: {
        perception_model: "raven-1",
        emotion_recognition: "limited",
      },
    },
    ...(input.documentIds?.length ? { document_ids: input.documentIds } : {}),
  };
}

export function buildConversationPayload(input: ConversationPayloadInput) {
  return {
    conversation_name: `${input.name} kiosk session`,
    face_id: input.faceId,
    pal_id: input.palId,
    ...(input.pipelineMode === "full" && input.firstMessage
      ? { custom_greeting: input.firstMessage }
      : {}),
    require_auth: true,
    max_participants: 3,
    properties: {
      max_call_duration: 3600,
      participant_left_timeout: 10,
      participant_absent_timeout: 45,
      apply_greenscreen: true,
      ...(input.pipelineMode === "full" && input.language
        ? { languages: teachingLanguages(input.language) }
        : {}),
    },
  };
}

export function isNativeTavusVoice(voiceId?: string) {
  return !!voiceId && /^v[a-f0-9]{12}$/i.test(voiceId);
}
export function buildTtsLayer(voiceId?: string, elevenLabsApiKey?: string) {
  if (voiceId && elevenLabsApiKey && !isNativeTavusVoice(voiceId))
    return {
      tts_engine: "elevenlabs",
      api_key: elevenLabsApiKey,
      external_voice_id: voiceId,
      tts_model_name: TAVUS_ELEVENLABS_MODEL,
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.85,
        use_speaker_boost: true,
      },
    };
  return {
    tts_engine: "tavus-auto",
    ...(voiceId ? { voice_id: voiceId } : {}),
  };
}
