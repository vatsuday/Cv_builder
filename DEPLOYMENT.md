# Deploying CareerOS

## Environments

| | Database | AI | Notes |
|---|---|---|---|
| Development | SQLite (`file:./prisma/dev.db`) | Mock unless `ANTHROPIC_API_KEY` set | `npm run dev` |
| Test / E2E | SQLite (`prisma/e2e.db`, isolated) | Mock, `GITHUB_MOCK=1` | `npm run test:e2e` |
| Staging / Production | PostgreSQL | Anthropic | Docker image below |

## Required environment variables (production)

```
DATABASE_URL=postgresql://user:pass@host:5432/careeros
AUTH_SECRET=<openssl rand -base64 32>
AUTH_URL=https://app.example.com
ANTHROPIC_API_KEY=sk-ant-...
AI_MODEL_DEFAULT=claude-sonnet-5
AI_MODEL_FAST=claude-haiku-4-5-20251001
# optional
GITHUB_TOKEN=            # raises GitHub API limits for the GitHub optimizer
GITHUB_CLIENT_ID= / GITHUB_CLIENT_SECRET=   # enables "Sign in with GitHub"
GOOGLE_CLIENT_ID= / GOOGLE_CLIENT_SECRET=   # enables "Sign in with Google"
LOG_LEVEL=info
```

Never commit `.env`. The app fails fast at boot if required variables are missing or malformed.

## Switching to PostgreSQL

Prisma generates a provider-specific client, so the switch is a one-line schema change plus a fresh migration history for Postgres:

1. `prisma/schema.prisma` → `datasource db { provider = "postgresql" }`
2. Move `prisma/migrations` to `prisma/migrations-sqlite` (keep for dev) and run `DATABASE_URL=postgresql://… npx prisma migrate dev --name init` once against a dev Postgres to create the Postgres migration set.
3. `npx prisma generate`
4. The runtime adapter (`src/lib/db.ts`) picks `@prisma/adapter-pg` automatically from the URL scheme.

The schema uses only portable types (String/Int/Float/Boolean/DateTime), so no model changes are needed. `String` JSON columns stay as text.

## Docker

```bash
docker build -t careeros .
docker run -p 3000:3000 --env-file .env.production careeros
```

The image runs `prisma migrate deploy` on start, then the standalone Next.js server. `/api/health` returns `{status:"ok"}` when the DB is reachable (used by the container HEALTHCHECK).

## Scaling notes

- **Rate limiting** is in-memory (`src/lib/rate-limit.ts`). Behind more than one instance, back it with Redis (same interface) before relying on it.
- **AI quotas** are enforced from the `AiUsage` table, so they are already multi-instance safe.
- **PDF rendering** is CPU-bound (~100–300 ms per resume). Fine on a single instance; consider a queue if you expect bursts.
- Put the app behind HTTPS. Auth cookies switch to `__Secure-` automatically when `x-forwarded-proto` is `https`.

## Pre-release checklist

`npm run check` (typecheck + lint + unit + build) and `npm run test:e2e` must be green. Run `npm audit --omit=dev` and review. Confirm `.env` is not tracked (`git ls-files | grep .env` should print only `.env.example`).

## Known dependency advisories

- `nodemailer`: upgraded to 9.x (fixes the raw-message SSRF/file-read advisory). The app never uses the `raw` option or file/URL attachments — it sends a fixed plaintext reset link to the user’s own address — so it was not exploitable even on 8.x.

- `deepmerge-ts` (via `prisma` → `@prisma/config`): stack exhaustion on recursive object graphs. Reachable only by the Prisma CLI when loading `prisma.config.ts` (build/migration time), not by the running application. Fix requires Prisma 8 (currently RC). Re-check with `npm audit` when Prisma 8 is stable.
