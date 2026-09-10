# Genesis final implementation plan

## Product outcome

An authenticated admin creates a kiosk agent in one workflow, controls its ElevenLabs LLM, speech model, voice, language, first message, personality and knowledge, uploads a portrait for Tavus visual training, and publishes a unique URL. A visitor opens that URL and starts a low-latency voice conversation with a lip-synced visual avatar.

## Final provider decision

Genesis uses ElevenLabs Agents as the intelligence and voice authority and Tavus as the visual rendering authority. This directly satisfies the requirement that every backend-created agent remains editable and visible on the ElevenLabs Agent platform.

Tavus runs in Echo mode. The browser receives the completed ElevenLabs agent response and sends that text into the active Tavus Daily session. Tavus synthesizes the configured ElevenLabs voice and renders Phoenix lip sync and gesture motion. When Tavus is unavailable or the Face is still training, the kiosk keeps the ElevenLabs session audible and displays the uploaded portrait as a graceful fallback.

This is the Vercel-only architecture: no durable WebSocket relay, container server, or second database is required.

## Runtime flow

```text
Admin form
  -> Vercel Function -> ElevenLabs knowledge document + agent
  -> Vercel Blob     -> public portrait URL
  -> Vercel Function -> Tavus Phoenix Face + Echo PAL
  -> Firebase RTDB   -> kiosk config + unique slug index

Visitor /kiosk/{slug}
  -> Vercel Function -> short-lived ElevenLabs WebRTC token
  -> ElevenLabs      -> microphone, STT, LLM, tools, turn-taking
  -> browser bridge  -> final agent text as conversation.echo
  -> Tavus/Daily     -> ElevenLabs TTS, Phoenix render, lip sync, gestures
```

## Security boundary

- ElevenLabs, Tavus and Firebase credentials exist only in Vercel environment variables.
- Public kiosks receive ephemeral conversation credentials, never provider API keys.
- Admin sessions use a signed, HTTP-only, same-site cookie for the single-admin MVP.
- RTDB direct reads and writes are denied; Firebase Admin performs all database work.
- Portrait uploads are content-type and size limited before Vercel issues an upload token.
- Public routes expose only active kiosks.
- RTDB-backed per-visitor limits protect billable session-start endpoints.

## Delivered phases

1. React/Next.js application shell and premium responsive interface.
2. Password-protected admin dashboard.
3. Live ElevenLabs voices and speech-model catalog.
4. ElevenLabs knowledge and agent creation.
5. RTDB repository with atomic unique-slug reservation.
6. Vercel Blob portrait uploads.
7. Tavus Face and Echo PAL provisioning with webhook reconciliation.
8. Public kiosk WebRTC experience with visual Echo bridge and fallback.
9. Vercel, Firebase rules and environment documentation.
10. Automated schema tests plus lint, type and production-build validation.

## Production acceptance

- A valid admin can log in; invalid credentials are rejected.
- Two agents cannot claim the same slug.
- Provider API keys are absent from client bundles and git history.
- An admin-selected LLM, voice ID and TTS model ID are reflected in the ElevenLabs agent.
- A knowledge document is attached to the agent prompt.
- An uploaded portrait starts Tavus Face training and later moves to ready by callback.
- An active kiosk returns a short-lived ElevenLabs token; disabled kiosks do not.
- A ready visual session joins Daily, renders the remote avatar, and receives Echo text.
- If Tavus fails, ElevenLabs voice remains usable with the portrait fallback.
- Tests, type checking, lint and `next build` pass before deployment.
