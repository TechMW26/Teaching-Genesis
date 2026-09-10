#!/bin/zsh
set -euo pipefail

if ! command -v vercel >/dev/null 2>&1; then
  echo "Vercel CLI is required."
  exit 1
fi

read -r -s "genesis_voice_key?Genesis voice API key: "
echo

if [[ -z "$genesis_voice_key" ]]; then
  echo "A voice API key is required."
  exit 1
fi

printf '%s' "$genesis_voice_key" | vercel env add ELEVENLABS_API_KEY production,preview,development --sensitive --force --yes >/dev/null
unset genesis_voice_key
vercel env pull .env.local --yes >/dev/null
vercel deploy --prod --yes

echo "Genesis voice access is configured and deployed."
