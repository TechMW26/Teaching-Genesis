# Public preview and signed-in learning context

Public URL: `/preview`. Ananya is the selected public teacher. The server-only `publicPreview.sourceOrgId` and `sourceKioskId` identify her saved avatar; the public PAL remains separate from school knowledge. While her avatar is training, the page shows its preparation state and rechecks every 20 seconds. Calls remain blocked until the provider reports ready. Student, teacher and parent choices lead to `/preview?role=student` (or `teacher`, `parent`). The teacher asks class first, then subject and learning/teaching goals, one question at a time. Each preview uses a dedicated PAL without school documents or persistent user memory. Microphone access is required; the teacher kiosk does not request or display a camera feed.

`POST /api/preview/session` accepts JSON `{ "role": "student" }`, with the same other two role values. Returns the normal private Tavus conversation response and an HTTP-only anonymous ownership cookie. `DELETE` on the same endpoint accepts `{ "conversationId": "..." }` and requires that cookie. Calls last at most five minutes, one active call per anonymous visitor, and eight start attempts per IP per ten minutes. Cross-origin browser requests are rejected. Session metadata contains only an expiry and conversation ID; no preview transcript is stored in the app. Provider conversation processing still applies.

Run `node scripts/seed-preview.cjs` once to provision the dedicated PAL in the existing Tavus account. Its server-only configuration lives at `teachingGenesis/publicPreview`. Set `enabled=false` there to disable new sessions. This does not change any school teacher.

Signed-in kiosk sessions retain the authenticated endpoint and account-scoped memory. They preload saved name, role, grade, classes, subjects, preferred language, organisation name/board, authorised learner profiles and recent relevant mastery, attendance, periods and approved curriculum. Parents see linked active children only; teachers see assigned classes; students see themselves. Academic queries are bounded to the latest 200 records per category, with up to 30 relevant records included. This is a recent snapshot, not a complete historical report. Missing data is never fabricated; the teacher asks only what is missing. Managers can set subjects and preferred language in Members.

Verification: `pnpm test`, `pnpm lint`, `pnpm build`, then `TEST_BASE_URL=https://teaching-genesis.vercel.app node scripts/verify-preview.cjs`. The integration script creates and ends three real billable provider sessions. It verifies invalid-role rejection, guest protection on the authenticated kiosk endpoint, ownership checks and duplicate-call rejection. It does not test spoken audio quality.

## Avatar configuration and calibration

Preview session creation validates the dedicated public PAL. An invalid/deleted PAL is replaced under a short global provisioning lease using Ananya's current face and voice, without school documents or account memory. Authentication, credit and other provider failures do not trigger replacement.

Sign in as an organisation manager (in the preview teacher's organisation), open `/preview?role=student`, and choose **Calibrate**. Genesis's video placement, model, loading orb and fade controls preview immediately; **Save globally** persists to the source teacher. The public preview and signed-in kiosk both load these values. Anonymous visitors cannot change the saved calibration.

Ananya uses the ElevenLabs voice **Alisha - Soft and Engaging** (`ftDdhfYtmfGP0tFlBYA1`) with the multilingual conversational speech model. Hindi and English are enabled together. The public greeting starts in Hindi/Hinglish; subsequent replies follow the speaker's substantive utterances. Short acknowledgements, technical terms and retrieved English content must not trigger language changes. The continuity policy is appended to provider prompts and per-session context. Preview configuration recovery must preserve the external ElevenLabs voice and credentials, rather than passing its ID to native Tavus speech.

## Digital blackboard

The public and signed-in teacher kiosks expose a `show_blackboard` provider tool for notes, LaTeX equations, labelled schematics, media search and clearing the board. Opening it smoothly moves the avatar left; closing it restores the centred layout. Small screens stack the board below the teacher. Reduced-motion preferences disable the transition. The board is session-local and does not alter account learning records.

Run `node scripts/configure-blackboard.cjs` to register and attach the tool to the current school and public Ananya PALs. Future PAL creation attaches the saved tool automatically. Daily messages are accepted only from the remote meeting owner with the active conversation ID, validated against a bounded schema and acknowledged with a tool result.

Images and playable WebM/MP4 videos are fetched from Wikimedia Commons, with source/licence attribution and alternate results. Search availability and relevance vary; the teacher receives a result summary or error and must not fabricate success. Videos have native controls; browsers may require pressing Play. During playback the teacher audio and learner microphone are muted to prevent feedback, and restored when paused, ended or closed. Media discovery is same-origin and rate limited. This is not arbitrary web or YouTube playback.

## Teacher glasses filter

Face filter options are Auto (glasses for Ananya), Off, and Tracked glasses. Beard, hair and moustache attachments are no longer rendered or offered. Historical numeric calibration fields remain readable for compatibility; invalid historical filter choices fall back to Off. Ananya's existing Auto setting enables glasses in both public and signed-in kiosks.

The overlay tracks the teacher video only, using both eye contours and temples. Each lens follows its eye position, projected width and roll. Time-based smoothing follows scale changes and reacquires after large movement; loss of landmarks, stalled frames or a disabled filter clears the overlay without hiding the teacher. Inference uses a downscaled frame at up to 25 Hz. Managers can adjust frame width, height and horizontal/vertical offsets through Calibrate, then Save globally. The idle portrait is unchanged.

Validation includes the actual Ananya preview video with visible tracked glasses, calibration UI inspection, synthetic landmark tests for roll/perspective/scale/reacquisition, and schema limits. A live call under varied lighting or extreme head turns was not exercised.
