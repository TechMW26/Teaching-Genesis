# Guruji API

All application endpoints use the `guruji_session` HTTP-only cookie created by `POST /api/auth/login`. Every data path is resolved from the current account, not an organisation ID supplied by the browser. JSON errors use a message in `error`; invalid schemas return 400, missing sessions 401, forbidden actions 403 and state conflicts 409.

## Authentication

- `POST /api/auth/login`: `{email,password}`. Establishes the session; 15 failed/total attempts per email per 15-minute window.
- `POST /api/auth/logout`: clears the cookie.
- `POST /api/auth/password`: `{currentPassword,newPassword}`; minimum 12 characters; revokes other sessions.
- `POST /api/auth/organisation`: `{orgId}`; superadmin only.

## Genesis-compatible teacher surface

- `GET /api/kiosks`: returns `{kiosks}`. Managers only.
- `POST /api/kiosks`: the existing `createKioskSchema` in `src/lib/schemas.ts` is authoritative. Identity, slug, model, voice, prompt, portrait and optional knowledge text are retained.
- `GET`, `PATCH`, `DELETE /api/kiosks/{id}`: manager operations scoped to the selected school. A foreign ID returns not found.
- `POST /api/kiosks/{id}/visual`: train or reconcile visual status.
- `PATCH /api/kiosks/{id}/calibration`: inherited calibration schema.
- Catalog and portrait upload endpoints retain their Genesis request shapes.

The compatibility URLs `/api/public/kiosks/{slug}/tavus-session` now **require authentication**. POST uses the account role and memory context and returns the Tavus conversation ID, URL and private meeting token. DELETE accepts `{conversationId}` and checks ownership. Students also require recorded consent. Only one active session is permitted per account. Never cache meeting tokens or expose them in public links.

Legacy account-wide imports and ElevenLabs conversation-token routes return 410, preventing a second unauthorised conversation path.

## Book library

- `GET /api/knowledge`: `{items}` metadata only; learners see approved books.
- `POST /api/knowledge`: multipart `file`, `subject`, `grade`, optional `teacherId`. Supported PDF/DOCX/TXT up to 4 MB. Teachers and managers may upload.
- `PATCH /api/knowledge`: `{id,action}` where action is `refresh`, `approve`, or `revoke`. Approval/revocation requires manager permission; processing must be `ready` before approval.
- `DELETE /api/knowledge`: `{id}`; managers only. Removes the provider document and stored source.
- `GET /api/knowledge/file/{id}`: authorised download, or short-lived provider retrieval token.

## Organisation records

`GET`, `POST`, `PATCH /api/platform/{collection}`. Field definitions and role policies are in `src/lib/platform/modules.ts` and `src/lib/platform/policy.ts`.

Collections: curriculum, periods, doubts, assessments, mastery, values, careers, parents, attendance, staff, resources and safety. POST fields are strings (including score); unknown fields are discarded. Authorship and organisation are server-derived. PATCH accepts record ID and review/resolution status and requires manager access.

Special collections:

- `organisations`: superadmin GET/POST/PATCH. POST `{name,board,mode}`; PATCH `{id,name?,active?}`.
- `accounts`: managers GET/POST; POST `{name,email,password,role,grade?,classIds?,childIds?,consent?}`. No endpoint permits creating another superadmin. Only superadmin assigns organisation-admin; coordinators can create teachers, parents and students. PATCH allows administrators to edit academic links/consent/name/active state, scoped to their organisation; superadmin and self-edit are excluded here.

## Provider references

The implementation was verified against the current [Tavus PAL contract](https://docs.tavus.io/api-reference/pals/create-pal), [conversation contract](https://docs.tavus.io/api-reference/conversations/create-conversation), and [document contract](https://docs.tavus.io/api-reference/documents/create-document). The new account accepted PAL creation, authenticated conversations with memory stores, document ingestion and session termination during verification.
