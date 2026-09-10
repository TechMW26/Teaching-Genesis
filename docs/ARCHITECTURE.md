# Architecture and data boundaries

## Runtime

The browser renders role-specific navigation and forms. Next.js route handlers validate every mutation with Zod, verify the signed session, reload the current account and organisation status, then select a tenant database path. UI visibility is not treated as an access control.

```mermaid
flowchart LR
  Browser[Role dashboards / kiosk] --> Next[Next.js server]
  Next --> Auth[Signed session + current account]
  Auth --> Tenant[Organisation-scoped repository]
  Tenant --> Firebase[Genesis Firebase / teachingGenesis]
  Next --> Tavus[Tavus PALs / documents / conversations]
  Tavus --> Callback[Secret callback + provider re-fetch]
  Callback --> Firebase
```

## Data structures

| Path under teachingGenesis | Purpose |
| --- | --- |
| accounts/{id} | Scrypt password hash, role, orgId, active flag, revocation version and academic links |
| emailIndex/{sha256(email)} | Direct email-to-account lookup, transactionally reserved |
| organisations/{id} | Organisation name, board, mode, active flag |
| orgData/{org}/kiosks/{id} | Genesis-compatible teacher configuration |
| orgData/{org}/kioskSlugs/{slug} | Transactionally reserved slug-to-teacher map |
| orgData/{org}/books/{id} | Book metadata, provider processing and review state, optional teacher assignment |
| bookFiles/{id} | File bytes kept separately from list metadata, tenant owner and expiring retrieval capability |
| orgData/{org}/records/{module}/{pushId} | Academic records ordered by Firebase push key |
| orgData/{org}/conversations/{id} | Session ownership, status and available provider context |
| orgData/{org}/memories/{userId} | Last provider conversation context |
| orgData/{org}/sessionLeases/{userId} | Transactional duplicate-session lease |
| conversationIndex/{providerId} | Direct callback routing to tenant and owner |
| faceIndex/{faceId} | Direct training callback routing for custom faces |
| orgData/{org}/audit | Academic record creation events |

## Algorithms and performance

- Direct hash/index lookups avoid scanning accounts during authentication or kiosks during slug resolution.
- `orgId` and conversation `userId` Firebase indexes support constrained queries. Firebase server queries are roughly O(log N + K); list rendering is O(K).
- Academic lists are bounded at 200 records; member lists at 500; personal conversation history at 100. These are current UI windows, not full historical exports. Pagination and aggregate analytics are a follow-on for larger deployments.
- Linked student lookups are deduplicated with a Map and fetched concurrently rather than repeated sequentially per record.
- Session context is bounded; document bytes are never returned by metadata lists. Document ingestion runs asynchronously inside Tavus.
- Next.js caches the account lookup for the current server render only. Account suspension and password changes revoke subsequent requests through the account version/active checks.
- Critical slug/email reservations and session leases use transactions. Multi-path database writes keep provider indexes with their session records. Provider sessions are ended if persistence fails.
- The UI holds form state locally and reloads the relevant list after a write; no interval-driven global refresh resets unsaved forms.

## Identity and memory

Authentication is application-managed with scrypt password hashes stored in Firebase; it does not change existing Genesis Firebase Auth users. Session cookies are HTTP-only, SameSite=Lax, Secure in production and valid for 12 hours. Password changes increment the revocation version. No default production password or unauthenticated administrator exists.

Students read their own progress; parents read explicitly linked children; teachers need overlapping class IDs for individual student records; managers operate within the active organisation. Only superadmin may create organisations and switch workspace. Account-wide ElevenLabs imports are disabled to avoid exposing the source account across tenants.

Tavus receives `guruji_{organisationId}_{accountId}` as its native memory-store key. The server also supplies permitted academic context and stores callback context when available. Callback bodies are not accepted as authoritative transcripts: the server fetches the conversation from Tavus before persistence. No spoken claim changes dashboard permissions. Native provider memory retention/deletion policies still require an institution-approved operational policy before real student rollout.

## Documents and media

Book uploads accept PDF, DOCX and TXT up to 4 MB, with size and basic signature validation. Bytes are private in Firebase; Tavus gets a random one-hour fetch capability. Signed-in downloads verify the tenant and approval state. New conversations receive only approved, ready books, optionally scoped to the selected teacher. Revocation stops attachment to new sessions; an already-running provider session may retain previously supplied knowledge.

Portrait uploads retain Genesis's Vercel Blob flow. The new Tavus account owns new PALs and custom faces. Stock faces are marked shared and excluded from destructive cleanup.

## Operational boundaries

This is a connected cloud platform, not a certified school deployment. No offline inference engine, physical device firmware, WhatsApp/IVR sender, handwritten grading, facial identification, UDISE+/DIKSHA adapter, complete audit export, or automated retention scheduler is included. Camera presence is opt-in; face detection is not used as identity. Human review, verified consent and responsible-adult escalation procedures remain required institutional inputs.
