#!/bin/zsh
set -euo pipefail

echo "Genesis provider setup"
echo "Keys are entered silently and sent directly to the linked deployment."

read -r -s "genesis_voice_key?Genesis voice key: "
echo
read -r -s "genesis_visual_key?Genesis visual key: "
echo

if [[ -z "$genesis_voice_key" || -z "$genesis_visual_key" ]]; then
  echo "Both keys are required. Nothing was changed."
  exit 1
fi

printf '%s' "$genesis_voice_key" | vercel env add ELEVENLABS_API_KEY production,preview,development --sensitive --force --yes >/dev/null
printf '%s' "$genesis_visual_key" | vercel env add TAVUS_API_KEY production,preview,development --sensitive --force --yes >/dev/null

unset genesis_voice_key genesis_visual_key
vercel env pull .env.local --yes >/dev/null
vercel deploy --prod --yes

echo "Genesis voice and visual providers are configured and deployed."
