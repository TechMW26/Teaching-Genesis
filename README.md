# Guruji — Teaching Genesis

A multi-organisation teaching workspace built from the Genesis kiosk platform. Uses Next.js 16, React 19, TypeScript, Tailwind CSS 4, minimal HeroUI, Firebase Realtime Database, Tavus and Vercel.

- Production: https://teaching-genesis.vercel.app
- Repository: https://github.com/TechMW26/Teaching-Genesis
- First organisation: Genesis
- Teachers: Ananya and a ready-to-use Learning Guide with a stock Tavus face

## Start

```sh
pnpm install --frozen-lockfile
# Populate .env.local from .env.example; never commit credentials.
pnpm dev --port 3100
```

`APP_URL` must be the externally reachable production URL for document ingestion and callbacks. Localhost uploads cannot be fetched by Tavus. `scripts/bootstrap.cjs` creates the first organisation and superadmin only when the configured email does not already exist. It writes initial access details to `.superadmin-access.txt`, which is gitignored and mode 0600. Change the initial password through Account settings.

## Verification

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
node scripts/verify-api.cjs
```

The API integration script uses temporary test accounts and organisations against the configured Firebase database and `TEST_BASE_URL` (default localhost:3100). It removes its academic test fixtures, but intentionally leaves a temporary browser QA account in `.qa-access.json`; run `node scripts/cleanup-qa.cjs` after browser checks. Never use real student records as test fixtures.

## Product flow

1. Superadmin creates an organisation and opens its workspace.
2. Add an organisation administrator, coordinator, teachers, students and parents through People & access. Link parents using the child's account ID; give teachers and students matching class IDs.
3. Record verified parental consent for student AI sessions. Accounts without it cannot start a conversation.
4. Create a teacher using the inherited Genesis portrait, prompt, model and voice flow, or use the provisioned Ananya teacher.
5. Upload PDF, DOCX or TXT books (4 MB maximum). Refresh processing status, review, and approve. Choose all teachers or one teacher. Only ready, approved documents are attached to new sessions.
6. Start a private kiosk conversation. Role, permitted progress records and prior context come from the server; spoken role claims do not grant data access.
7. Plan lessons and periods, open the classroom board, record attendance and mastery, prepare assessments, and resolve doubts or safety concerns.

## Deployment

The GitHub repository is connected to Vercel; `main` is the production branch. Functions run in Singapore (`sin1`), near the existing Firebase database. Configure secrets through Vercel environment variables, then run `vercel --prod` or push to `main`.

The database uses the **existing Genesis Firebase project**, but all new data is under `teachingGenesis`. Never deploy the example rules wholesale over another application's rules. `scripts/configure-indexes.cjs` reads the existing rules and adds only this namespace's required indexes.

See [Architecture](docs/ARCHITECTURE.md), [API reference](docs/API.md), and [Briefing implementation map](docs/BRIEFING-STATUS.md). The hardware, offline AI and third-party communication capabilities in the briefing are not all implemented; the status map is the authoritative scope description.
