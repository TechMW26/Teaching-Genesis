# Public preview and signed-in learning context

Public URL: `/preview`. Ananya is the selected public teacher. The server-only `publicPreview.sourceOrgId` and `sourceKioskId` identify her saved avatar; the public PAL remains separate from school knowledge. While her avatar is training, the page shows its preparation state and rechecks every 20 seconds. Calls remain blocked until the provider reports ready. Student, teacher and parent choices lead to `/preview?role=student` (or `teacher`, `parent`). The teacher asks class first, then subject and learning/teaching goals, one question at a time. Each preview uses a dedicated PAL without school documents or persistent user memory. Microphone access is required; the teacher kiosk does not request or display a camera feed.

`POST /api/preview/session` accepts JSON `{ "role": "student" }`, with the same other two role values. Returns the normal private Tavus conversation response and an HTTP-only anonymous ownership cookie. `DELETE` on the same endpoint accepts `{ "conversationId": "..." }` and requires that cookie. Calls last at most five minutes, one active call per anonymous visitor, and eight start attempts per IP per ten minutes. Cross-origin browser requests are rejected. Session metadata contains only an expiry and conversation ID; no preview transcript is stored in the app. Provider conversation processing still applies.

Run `node scripts/seed-preview.cjs` once to provision the dedicated PAL in the existing Tavus account. Its server-only configuration lives at `teachingGenesis/publicPreview`. Set `enabled=false` there to disable new sessions. This does not change any school teacher.

Signed-in kiosk sessions retain the authenticated endpoint and account-scoped memory. They preload saved name, role, grade, classes, subjects, preferred language, organisation name/board, authorised learner profiles and recent relevant mastery, attendance, periods and approved curriculum. Parents see linked active children only; teachers see assigned classes; students see themselves. Academic queries are bounded to the latest 200 records per category, with up to 30 relevant records included. This is a recent snapshot, not a complete historical report. Missing data is never fabricated; the teacher asks only what is missing. Managers can set subjects and preferred language in Members.

Verification: `pnpm test`, `pnpm lint`, `pnpm build`, then `TEST_BASE_URL=https://teaching-genesis.vercel.app node scripts/verify-preview.cjs`. The integration script creates and ends three real billable provider sessions. It verifies invalid-role rejection, guest protection on the authenticated kiosk endpoint, ownership checks and duplicate-call rejection. It does not test spoken audio quality.

## Avatar configuration and calibration

Preview session creation validates the dedicated public PAL. An invalid/deleted PAL is replaced under a short global provisioning lease using Ananya's current face and voice, without school documents or account memory. Authentication, credit and other provider failures do not trigger replacement.

Open `/preview?role=student` and choose **Adjust appearance**. Video placement, independent background portrait size/position, fades, glasses and loading orb controls update the preview immediately. **Save on this device** stores anonymous preview adjustments locally and restores them on refresh. Closing without saving discards pending changes. Sign in as a manager in the source organisation to use **Save globally**; this persists shared teacher defaults for both preview and signed-in kiosks. Anonymous changes never call the calibration write API.

Ananya uses the ElevenLabs voice **Alisha - Soft and Engaging** (`ftDdhfYtmfGP0tFlBYA1`) with the multilingual conversational speech model. Hindi and English are enabled together. The public greeting starts in Hindi/Hinglish; subsequent replies follow the speaker's substantive utterances. Short acknowledgements, technical terms and retrieved English content must not trigger language changes. The continuity policy is appended to provider prompts and per-session context. Preview configuration recovery must preserve the external ElevenLabs voice and credentials, rather than passing its ID to native Tavus speech.

## Automated background teaching and annotations

The public and signed-in teacher kiosks accept the `show_blackboard` Tavus tool JSON for notes, LaTeX equations, labelled schematics, images and clearing. Ananya uses it automatically during explanations. There are no board panels, search fields, result cards or decorative headings. Chalk-style lesson content is drawn directly on the stage; opening it moves Ananya left. Layout is measured and scaled into the available viewport, including on mobile, without scrollable lesson content. Keep tool updates concise for readability.

Schematics are rasterized to transparent PNG with wrapped labels. Retrieved images are also converted to PNG; sources retain licence attribution. Media discovery uses Wikimedia Commons, so result relevance and label language vary. Videos require `userRequestedVideo=true` and an explicit learner request in the model instructions; otherwise the command is rejected. Videos never autoplay and have Play controls. Playback mutes the teacher and microphone to avoid feedback.

The Annotate button opens a blank writing area even outside a call. Pen, pencil and eraser operate on manual ink only, with undo and clear controls. Selecting a drawing tool holds the current lesson visual and pauses any playing video; teacher updates continue to arrive in the background. Resume teacher clears the temporary annotations and displays the latest update. Ink stays aligned through viewport resizing and is session-local. Close/end clears it. These annotations do not edit saved learning records.

Run `node scripts/configure-blackboard.cjs` after changing the tool schema or prompt to update both current Ananya PALs. New PALs attach the stored tool automatically. Daily messages are restricted to the active conversation and remote meeting owner, schema-validated and acknowledged. Tests cover malformed payloads, unrequested-video rejection and rendering; browser checks cover chalk layout, PNG diagrams, pen/eraser, held updates and mobile overflow.

## Teacher glasses filter

Face filter options are Auto (glasses for Ananya), Off, and Tracked glasses. Beard, hair and moustache attachments are no longer rendered or offered. Historical numeric calibration fields remain readable for compatibility; invalid historical filter choices fall back to Off. Ananya's existing Auto setting enables glasses in both public and signed-in kiosks.

The overlay tracks the teacher video only, using both eye contours and temples. Each lens follows its eye position, projected width and roll. Time-based smoothing follows scale changes and reacquires after large movement; loss of landmarks, stalled frames or a disabled filter clears the overlay without hiding the teacher. Inference uses a downscaled frame at up to 25 Hz. Managers can adjust frame width, height and horizontal/vertical offsets through Calibrate, then Save globally. The idle portrait is unchanged.

Validation includes the actual Ananya preview video with visible tracked glasses, calibration UI inspection, synthetic landmark tests for roll/perspective/scale/reacquisition, and schema limits. A live call under varied lighting or extreme head turns was not exercised.

## On-screen teacher questions

Every spoken question is instructed to use `show_blackboard` with `mode: question` before speech. The question object includes a unique id, type (`mcq`, `fill_blank`, `short_verbal`, `long_verbal`, `true_false`), prompt and optional choices. MCQs require 2–6 distinct options; no answer keys are accepted. The public greeting's class question is displayed locally as well. Authenticated sessions use account context and ask only for missing details.

MCQ and true/false choices and fill-blank submissions send a bounded `learner_answer` JSON message back through the active Tavus conversation. Spoken answers remain supported for all types; short and long verbal formats use the microphone. Questions remain on the teaching background with viewport fitting and manual annotations. While annotations hold a page, answer buttons are disabled; resume the teacher to answer. Submission is disabled after sending, but feedback is generated by Ananya, not client-side grading. This does not add saved assessments or score records. Interactive answers require the Tavus full conversation pipeline.

Run tests with Node 22 (`pnpm test`); the DOM test environment requires a recent Node runtime.

A transcript fallback mirrors question-mark-terminated spoken follow-ups when the model omits the tool. It accepts only the verified teacher's current-conversation PAL/replica events, ignores stale/interrupted turns and duplicate transcripts, and preserves structured choices within the original question's turn. Unstructured questions appear as verbal questions; typed choices still require structured tool output. This fallback depends on Tavus delivering the transcript and does not infer unpunctuated questions.
