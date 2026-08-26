# CareerOS — CV / Resume ATS Enhancer

Upload your existing CV, get an ATS score with a plain-language breakdown, enhance the wording with AI (which never invents facts), pick a professional template, edit it yourself, and download a polished PDF or DOCX.

**Upload → Analyze → Enhance → Template → Edit → Download.**

## Stack

Next.js 16 (App Router, TypeScript) · Tailwind 4 + Radix primitives · Prisma 7 (SQLite dev / PostgreSQL prod) · Auth.js v5 · Zod · Anthropic SDK · Vitest · Playwright

## Setup

```bash
npm install
cp .env.example .env      # set AUTH_SECRET (openssl rand -base64 32)
npx prisma migrate dev
npm run dev
```

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server on http://localhost:4000 (fixed port so it never clashes with other local apps on 3000) |
| `npm run check` | typecheck + lint + unit tests + build |
| `npm run test` | Unit/component tests (Vitest) |
| `npm run test:e2e` | E2E (Playwright; builds prod server on :3100 with `prisma/e2e.db`) |
| `npm run db:migrate` | Create/apply migrations |
| `npm run db:studio` | Browse the DB |

## Architecture

```
src/app            routes: (auth)/ (app)/ api/
src/components/ui  design system primitives
src/features/*     schemas · service · repository · UI per feature (business logic lives here)
src/lib            db · auth · env · errors · logger · rate-limit · api-client
src/server/api.ts  withAuth() wrapper: auth + rate limit + JSON envelope { data, error }
prisma/            schema + migrations
tests/unit, tests/e2e
```

Rules: every data query is scoped by `userId`; API responses always use the envelope; user-facing errors are friendly, technical details are logged (with redaction); AI never fabricates facts and never auto-applies changes.

## Environment

See `.env.example`. Never commit `.env`. Leave `AUTH_URL` unset in dev; set it in production.

## Phases

1. ✅ Audit  2. ✅ Scaffold, design system, auth, shell  3. ✅ Master Profile  4. ✅ Resume Builder + PDF  5. ✅ ATS  6. ✅ Job Matcher  7. ✅ AI Assistant  8. ✅ LinkedIn  9. ✅ GitHub  10. ✅ Portfolio  11. ✅ Cover Letters  12. ✅ Career Growth  13. ✅ Applications  14–17. ✅ Testing, security, performance, deployment (see DEPLOYMENT.md)
