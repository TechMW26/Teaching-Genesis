import "server-only";

import { formatModelName } from "@/lib/model-names";
import { requireEnv, serverEnv } from "@/lib/server-env";

const BASE_URL = "https://api.elevenlabs.io";

async function elevenFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "xi-api-key": requireEnv(serverEnv.elevenLabsApiKey, "ELEVENLABS_API_KEY"),
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`ElevenLabs ${response.status}: ${details.slice(0, 500)}`);
  }

  return (await response.json()) as T;
}

export type ElevenModel = {
  model_id: string;
  name?: string;
  description?: string;
  can_do_text_to_speech?: boolean;
  languages?: Array<{ language_id: string; name: string }>;
};

export type ElevenLlm = {
  llm: string;
  is_checkpoint?: boolean;
  max_tokens_limit?: number;
  max_context_limit?: number;
  supports_image_input?: boolean;
  supports_document_input?: boolean;
  supports_parallel_tool_calls?: boolean;
  available_reasoning_efforts?: string[];
  deprecation_info?: {
    is_deprecated?: boolean;
    is_in_warning_period?: boolean;
    replacement_model?: string | null;
  } | null;
};

export type ElevenVoice = {
  voice_id: string;
  name: string;
  category?: string;
  preview_url?: string;
  labels?: Record<string, string>;
};

export type ElevenAgentSummary = {
  agent_id: string;
  name: string;
  tags?: string[];
  created_at_unix_secs?: number;
  archived?: boolean;
};

export type ElevenAgentDetail = {
  agent_id: string;
  name: string;
  version_id?: string | null;
  branch_id?: string | null;
  main_branch_id?: string | null;
  tags?: string[];
  conversation_config?: {
    agent?: {
      first_message?: string | null;
      language?: string;
      prompt?: {
        prompt?: string;
        llm?: string;
        knowledge_base?: Array<{
          id?: string;
          name?: string;
          type?: string;
          usage_mode?: string;
        }>;
      };
    };
    tts?: {
      voice_id?: string;
      model_id?: string;
    };
    [key: string]: unknown;
  };
  platform_settings?: Record<string, unknown>;
  workflow?: Record<string, unknown>;
  [key: string]: unknown;
};

type VoicePage = {
  voices: ElevenVoice[];
  has_more?: boolean;
  next_page_token?: string | null;
};

export async function searchElevenVoices(input: {
  search?: string;
  nextPageToken?: string;
  pageSize?: number;
} = {}) {
  const query = new URLSearchParams({
    page_size: String(Math.min(Math.max(input.pageSize || 50, 1), 100)),
    include_total_count: "false",
    sort: "name",
    sort_direction: "asc",
  });
  if (input.search?.trim()) query.set("search", input.search.trim());
  if (input.nextPageToken) query.set("next_page_token", input.nextPageToken);
  return elevenFetch<VoicePage>(`/v2/voices?${query.toString()}`);
}

export async function listElevenAgents() {
  const agents: ElevenAgentSummary[] = [];
  let cursor: string | undefined;

  do {
    const query = new URLSearchParams({
      page_size: "100",
      sort_by: "name",
      sort_direction: "asc",
    });
    if (cursor) query.set("cursor", cursor);
    const page = await elevenFetch<{
      agents: ElevenAgentSummary[];
      has_more?: boolean;
      next_cursor?: string | null;
    }>(`/v1/convai/agents?${query.toString()}`);
    agents.push(...page.agents);
    cursor = page.has_more && page.next_cursor ? page.next_cursor : undefined;
  } while (cursor);

  return agents;
}

export async function getElevenAgent(agentId: string) {
  return elevenFetch<ElevenAgentDetail>(
    `/v1/convai/agents/${encodeURIComponent(agentId)}`,
  );
}

export async function getElevenVoice(voiceId: string) {
  return elevenFetch<ElevenVoice>(`/v1/voices/${encodeURIComponent(voiceId)}`);
}

export async function getElevenLabsCatalog() {
  const [llmResult, models, voicePage] = await Promise.all([
    elevenFetch<{ llms: ElevenLlm[] }>("/v1/convai/llm/list"),
    elevenFetch<ElevenModel[]>("/v1/models"),
    searchElevenVoices(),
  ]);

  return {
    llms: llmResult.llms
      .map((model) => ({
        model_id: model.llm,
        name: formatModelName(model.llm),
        deprecated: Boolean(model.deprecation_info?.is_deprecated),
        warning: Boolean(model.deprecation_info?.is_in_warning_period),
        replacement_model_id: model.deprecation_info?.replacement_model || undefined,
        supports_image_input: model.supports_image_input,
        supports_document_input: model.supports_document_input,
        max_context_limit: model.max_context_limit,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    speechModels: models
      .filter((model) => model.can_do_text_to_speech)
      .map((model) => ({
        ...model,
        name: model.name || formatModelName(model.model_id),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    voices: voicePage.voices.sort((a, b) => a.name.localeCompare(b.name)),
    voiceHasMore: Boolean(voicePage.has_more),
    voiceNextPageToken: voicePage.next_page_token || undefined,
    fetchedAt: new Date().toISOString(),
  };
}

export async function createKnowledgeText(name: string, text: string) {
  return elevenFetch<{ id: string; name: string }>("/v1/convai/knowledge-base/text", {
    method: "POST",
    body: JSON.stringify({ name, text }),
  });
}

export async function deleteKnowledgeDocument(documentId: string) {
  return elevenFetch<unknown>(
    `/v1/convai/knowledge-base/${encodeURIComponent(documentId)}`,
    { method: "DELETE" },
  );
}

export type CreateElevenAgentInput = {
  name: string;
  llm: string;
  language: string;
  voiceId: string;
  ttsModelId: string;
  firstMessage: string;
  systemPrompt: string;
  knowledgeBase: Array<{ id: string; name: string; type: "text" | "url" | "file" }>;
};

function knowledgePayload(knowledgeBase: CreateElevenAgentInput["knowledgeBase"]) {
  return knowledgeBase.map((source) => ({
    id: source.id,
    name: source.name,
    // The agent API represents text, URL and uploaded knowledge documents as files.
    type: "file",
    usage_mode: "auto",
  }));
}

export async function createElevenAgent(input: CreateElevenAgentInput) {
  return elevenFetch<{ agent_id: string }>("/v1/convai/agents/create", {
    method: "POST",
    body: JSON.stringify({
      name: input.name,
      conversation_config: {
        agent: {
          first_message: input.firstMessage,
          language: input.language,
          prompt: {
            prompt: input.systemPrompt,
            llm: input.llm,
            temperature: 0.35,
            knowledge_base: knowledgePayload(input.knowledgeBase),
          },
        },
        tts: {
          voice_id: input.voiceId,
          model_id: input.ttsModelId,
        },
      },
      tags: ["genesis", "kiosk"],
    }),
  });
}

export async function updateElevenAgent(
  agentId: string,
  input: CreateElevenAgentInput,
) {
  const current = await getElevenAgent(agentId);
  const conversationConfig = current.conversation_config || {};
  const agentConfig = conversationConfig.agent || {};
  const promptConfig = agentConfig.prompt || {};
  const ttsConfig = conversationConfig.tts || {};
  const branchId = current.main_branch_id || current.branch_id;
  const query = branchId ? `?branch_id=${encodeURIComponent(branchId)}` : "";

  return elevenFetch<ElevenAgentDetail>(
    `/v1/convai/agents/${encodeURIComponent(agentId)}${query}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        name: input.name,
        conversation_config: {
          ...conversationConfig,
          agent: {
            ...agentConfig,
            first_message: input.firstMessage,
            language: input.language,
            prompt: {
              ...promptConfig,
              prompt: input.systemPrompt,
              llm: input.llm,
              knowledge_base: knowledgePayload(input.knowledgeBase),
            },
          },
          tts: {
            ...ttsConfig,
            voice_id: input.voiceId,
            model_id: input.ttsModelId,
          },
        },
        version_description: "Updated from Genesis",
      }),
    },
  );
}

export async function deleteElevenAgent(agentId: string) {
  return elevenFetch<unknown>(`/v1/convai/agents/${encodeURIComponent(agentId)}`, {
    method: "DELETE",
  });
}

export async function getConversationToken(agentId: string) {
  return elevenFetch<{ token: string; conversation_id?: string }>(
    `/v1/convai/conversation/token?agent_id=${encodeURIComponent(agentId)}`,
  );
}
