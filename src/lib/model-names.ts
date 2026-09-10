const EXACT_MODEL_NAMES: Record<string, string> = {
  "qwen36-35b-a3b": "Qwen3.6 35B A3B",
  "qwen35-397b-a17b": "Qwen3.5 397B A17B",
};

const TOKEN_NAMES: Record<string, string> = {
  ai: "AI",
  gpt: "GPT",
  llm: "LLM",
  mini: "Mini",
  nano: "Nano",
  flash: "Flash",
  lite: "Lite",
  pro: "Pro",
  preview: "Preview",
  realtime: "Realtime",
  turbo: "Turbo",
  multilingual: "Multilingual",
  monolingual: "Monolingual",
  sonnet: "Sonnet",
  opus: "Opus",
  haiku: "Haiku",
  claude: "Claude",
  gemini: "Gemini",
  qwen: "Qwen",
  eleven: "Eleven",
};

function formatToken(token: string): string {
  const lower = token.toLowerCase();
  if (TOKEN_NAMES[lower]) return TOKEN_NAMES[lower];
  if (/^v\d+(?:\.\d+)?$/.test(lower)) return lower;
  if (/^\d+(?:\.\d+)?$/.test(token)) return token;
  if (/^\d+[ba]\d*[ba]?$/i.test(token)) return token.toUpperCase();
  return token.charAt(0).toUpperCase() + token.slice(1);
}

/** Converts provider API identifiers into readable labels without hiding the source ID. */
export function formatModelName(modelId: string): string {
  if (EXACT_MODEL_NAMES[modelId]) return EXACT_MODEL_NAMES[modelId];

  const tokens = modelId.replace(/_/g, "-").split("-").filter(Boolean);

  if (tokens[0]?.toLowerCase() === "gpt" && tokens[1]) {
    return `GPT-${tokens[1]}${tokens.length > 2 ? ` ${tokens.slice(2).map(formatToken).join(" ")}` : ""}`;
  }

  if (tokens[0]?.toLowerCase() === "claude" && tokens.length >= 4) {
    const version = /^\d+$/.test(tokens[2]) && /^\d+$/.test(tokens[3])
      ? `${tokens[2]}.${tokens[3]}`
      : tokens[2];
    return `Claude ${formatToken(tokens[1])} ${version}${tokens.length > 4 ? ` ${tokens.slice(4).map(formatToken).join(" ")}` : ""}`;
  }

  return tokens
    .map((token, index) => {
      const lower = token.toLowerCase();
      if (/^v\d+$/.test(lower) && /^\d+$/.test(tokens[index + 1] || "")) {
        return `${lower}.${tokens[index + 1]}`;
      }
      if (index > 0 && /^\d+$/.test(lower) && /^v\d+$/.test(tokens[index - 1] || "")) {
        return "";
      }
      return formatToken(token);
    })
    .filter(Boolean)
    .join(" ");
}
