# TeleStore Cloud

[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore%20%2B%20Auth-orange)](https://firebase.google.com)
[![Telegram Bot API](https://img.shields.io/badge/Telegram-Bot%20API-26A5E4)](https://core.telegram.org/bots/api)

**Telegram cloud storage API** — store, upload, download and stream files through your own Telegram bot and private channel. Multi-user cloud storage platform where every account connects **its own Telegram bot and private channel**, manages files through a premium dashboard, and issues scoped storage APIs. A separate Super Admin area controls users, storage, API access and platform settings.

Built for **Vercel** with Next.js App Router, Firebase (Firestore + Authentication) and the Telegram Bot API. Includes a chunked upload pipeline (400 KB browser chunks → Firestore staging → 4 MB Telegram parts), an admin-only streaming preview API, and a recruitment documents API.

**Tags:** telegram storage, telegram cloud storage, telegram bot api, cloud storage, file storage, file upload, chunked upload, nextjs, nextjs 14, react, typescript, tailwind css, firebase, firestore, firebase auth, vercel, rest api, storage api, telegram api, self-hosted storage.

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 14 (App Router), TypeScript |
| UI | Tailwind CSS, shadcn-style components, Radix primitives, Lucide icons |
| Data | Firebase Firestore (accessed only through the server-side Admin SDK) |
| Auth | Firebase Authentication (email + password, Google sign-in, email verification, password reset) |
| Storage | Telegram Bot API via a pluggable `StorageAdapter` interface |
| Deployment | Vercel (Node runtime for API routes) |

## Security model

- **Bot tokens** are encrypted with AES-256-GCM (`TELEGRAM_ENCRYPTION_KEY`) before insert, stored in `telegram_secrets`, a table with RLS enabled and no policies for `anon`/`authenticated`. They are decrypted only inside server routes that call Telegram.
- **API keys** are generated with 36 bytes of entropy, shown once, and stored only as SHA-256 hashes in `api_key_secrets` (service-role only). The `api_keys` table keeps just a display prefix.
- **RLS on every table**, with `is_admin()` for platform admins. Users can only read/write their own rows.
- **IDOR protection**: every route and API endpoint re-derives ownership server-side; a key bound to project A cannot touch project B.
- **Rate limiting** per API key, implemented in Postgres (`bump_api_rate`), plus `429` responses with `Retry-After`.
- **Audit logging** in `admin_logs` for every privileged action; suspending a user also bans their auth user (revokes sessions).

## Telegram limits (honest numbers)

- Cloud Bot API: **50 MB per document upload**, **20 MB per `getFile` download**.
- The app splits files into **4 MB parts**, which also keeps each request below Vercel's ~4.5 MB body limit. Downloads stream the parts back in order.
- Telegram's own per-file ceiling is **2 GB**; set `TELEGRAM_API_BASE` to a self-hosted local Bot API server to reach it.
- There is **no unlimited capacity** claim anywhere in the product. Capacity is bounded by Telegram plus the quota the admin assigns.

---

## 1. Create the Firebase project

1. Create a project at <https://console.firebase.google.com>.
2. Add a **Web app** and copy its config (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId, measurementId).
3. **Authentication → Sign-in method**: enable **Email/Password** and **Google**.
4. **Authentication → Settings → Authorized domains**: add `localhost` and your Vercel domain.
5. **Project settings → Service accounts → Generate new private key**. This JSON is server-only.

No schema migration is needed: Firestore collections are created on first write (`profiles`, `user_settings`, `telegram_connections`, `telegram_secrets`, `storage_projects`, `folders`, `files`, `file_parts`, `api_keys`, `api_key_secrets`, `api_logs`, `shared_links`, `admin_logs`, `platform_settings`, `api_rate_buckets`).

The first account that signs in becomes the Super Admin automatically (`ensureProfile` reads the profiles collection before creating a new one). Recommended: create it with email/password so Firebase can send the verification mail.

## 2. Environment variables

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=1:...:web:...
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-...

# Server-only. Either the whole service-account JSON on one line …
FIREBASE_SERVICE_ACCOUNT={"type":"service_account",...}
# … or these three split values
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n..."

TELEGRAM_ENCRYPTION_KEY=<32+ random chars>
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Without the service account the app shows the setup screen: accounts, profiles, files and sessions all need the Admin SDK. The browser only receives the public web config, and the signed-in session is an httpOnly `ts_session` cookie created by `/api/auth/session` — no Firebase token is kept in local storage.

Generate the encryption key with:

```bash
openssl rand -base64 48
```

Changing `TELEGRAM_ENCRYPTION_KEY` invalidates existing tokens — users must reconnect.

## 3. Run locally

```bash
bun install     # or npm install
bun run dev     # http://localhost:3000
```

1. Register the first account — it becomes admin.
2. Open **Telegram** → connect a bot + private channel.
3. Open **Storage projects** → create a project bound to that connection.
4. Upload from **My files** (chunked, with progress).
5. Open **API management** → create a key, then call `/api/v1/...`.

## 4. Telegram setup

1. Message [@BotFather](https://t.me/BotFather) → `/newbot` → copy the HTTP API token.
2. Create a **private channel** and add the bot as an administrator with "Post Messages".
3. Get the numeric channel ID (starts with `-100`): press Start on [@GetYourIdBot](https://t.me/GetYourIdBot) and forward any channel post to it — the reply contains the ID. Public channels can use `@username` instead. The in-app walkthrough lives at `/guide`.
4. Paste both into **Telegram → Connect storage**. We call `getMe`, `getChat` and (where allowed) `getChatMember` before saving.

## 5. Deploy to Vercel

```bash
vercel            # or import the repo in the Vercel dashboard
```

- Set the five environment variables in **Project → Settings → Environment Variables** (same names as above; `NEXT_PUBLIC_APP_URL` = your production URL).
- Build command: `next build` (default). Output: Next.js (default).
- Add `https://<your-domain>` (and `localhost`) to Firebase Authentication → Settings → Authorized domains so Google sign-in and email links work.
- API routes run on the Node runtime; each upload part is ≤ 4 MB so the 4.5 MB serverless body limit is respected.

## API v1

```bash
curl "$APP_URL/api/v1/files?limit=20" -H "Authorization: Bearer $TELESTORE_KEY"

curl -X POST "$APP_URL/api/v1/files/upload" \
  -H "Authorization: Bearer $TELESTORE_KEY" \
  -F "file=@report.pdf"

curl "$APP_URL/api/v1/storage/usage"  -H "Authorization: Bearer $TELESTORE_KEY"
curl "$APP_URL/api/v1/storage/status" -H "Authorization: Bearer $TELESTORE_KEY"
curl -X DELETE "$APP_URL/api/v1/files/<id>" -H "Authorization: Bearer $TELESTORE_KEY"
```

Scopes: `files:read`, `files:write`. Every call is written to `api_logs` with latency and status.

## Recruitment documents API

Applicants upload documents through the app; admins preview them. Both use the
session cookie (`ts_session`), not API keys.

```
POST   /api/recruitment/documents                     { name, mime_type, size_bytes } -> upload session
POST   /api/recruitment/documents/:id/chunks?index=N raw 400 KB chunk (application/octet-stream)
POST   /api/recruitment/documents/:id/finalize       verifies chunks, writes 4 MB Telestore parts
GET    /api/recruitment/documents                    own documents (admins: all)
GET    /api/recruitment/documents/:id                metadata, no storage identifiers
GET    /api/recruitment/documents/:id/content        admin stream (inline PDF/images, else attachment)
DELETE /api/recruitment/documents/:id                admin, or applicant cancelling an unfinished upload
```

- Browser helper: `uploadRecruitmentDocument()` from `src/lib/recruitment-client.ts` (400 KB slices, progress, finalize).
- Documents land in one platform project: set `RECRUITMENT_PROJECT_ID`, or the first active project owned by an active admin is used.
- Chunks are staged in `recruitment_upload_chunks` and always deleted after finalize, on cancel, or after 24 h.
- Limits: 20 MB per document (also bounded by `max_upload_bytes`), 400 KB chunks, 52 chunks, MIME allowlist (PDF, images, Office, text, CSV, ZIP).
- Applicants never receive Telegram file ids or a download URL they can share; `/content` is admin-only and every access is audited.

## Project structure

```
src/
  app/
    (app)/            dashboard, files, folders, telegram, projects,
                      api-management, api-docs, logs, analytics,
                      settings, profile, admin/*
    api/
      v1/             public REST API (Bearer keys)
      files/          chunked upload, download, rename/move, delete, share
      keys/           key lifecycle
      telegram/       connect / verify / delete connections
      projects/       project lifecycle
    api/auth/          Firebase ID token -> httpOnly session cookie
  components/         UI kit, file manager, uploader, admin tables, charts
  lib/                firebase admin/web config, db adapter + analytics,
                      crypto, telegram, storage adapters, api auth, formatters
  actions/            admin server actions
```

## Scripts

| Command | Purpose |
| --- | --- |
| `bun run dev` | Development server |
| `bun run build` | Production build |
| `bun run start` | Serve the production build |
| `bun run typecheck` | TypeScript check |

## Operational notes

- Rotating `TELEGRAM_ENCRYPTION_KEY` requires users to reconnect their bots.
- Deleting a file removes its Telegram messages (best effort) and its index rows; share links die with the file.
- Deleting an account does **not** delete files already posted in the user's Telegram channel — remove them first if needed.
- Admin limits (`max_upload_bytes`, `max_parts_per_file`, `api_rate_limit_per_minute`, default quota) live in `platform_settings` and are editable in the admin panel.
