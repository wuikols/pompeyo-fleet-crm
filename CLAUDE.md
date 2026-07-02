# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## ⚠️ Next.js version warning

This project uses **Next.js 16** (App Router, React 19). APIs, conventions, and file structure may differ from training data. Before writing any code, check `node_modules/next/dist/docs/` for the current API. Heed deprecation notices.

---

## Commands (run from `fleet-crm/`)

```bash
npm run dev          # Start dev server on localhost:3000
npm run build        # prisma db push + prisma generate + next build
npm run lint         # ESLint
npm test             # Playwright E2E tests (headless)
npm run test:ui      # Playwright with interactive UI
npm run seed         # Seed users, clients, portfolios, dropdowns
npm run seed:vehicles  # Seed 81K SII vehicles (takes 5–10 min vs Neon)
npm run db:push      # Push schema changes without migrations
npm run db:dump      # Dump dev.db → prisma/seed-data/*.json snapshots
```

---

## Architecture overview

### Stack
- **Next.js 16** (App Router) · **React 19** · **TypeScript** · **Tailwind CSS v4**
- **Prisma** ORM · **PostgreSQL** (Neon in prod, `prisma/dev.db` SQLite locally)
- **Playwright** for E2E tests · **Pusher** for real-time (optional, falls back to polling)

### Directory layout

```
src/
  app/              # Next.js App Router — pages + API routes
    api/            # ~30 REST endpoints (activities, clients, quotes, users…)
    [module]/       # Page routes: clientes, cotizaciones, negocios, etc.
    layout.tsx      # Root layout (wraps AuthContext + PermissionsContext)
  components/       # Shared React components (modals, tables, PDF renderer…)
  context/          # AuthContext.tsx, PermissionsContext.tsx
  hooks/            # useOnClickOutside (only hook so far)
  lib/              # Server-only utilities
    auth.ts         # Session helpers
    jwt.ts          # Token sign/verify (jose library)
    permissions.ts  # getEffectivePermissions(), checkPermission()
    server-auth.ts  # Read x-user-* headers injected by middleware
    prisma.ts       # Singleton Prisma client
    schemas.ts      # Zod validation schemas
    formatters.ts   # RUT, phone, currency formatters (Chile)
    rate-limit.ts   # In-memory rate limiter
prisma/
  schema.prisma     # Full DB schema
  seed.ts           # Idempotent seed (reads snapshot.json)
  seed-data/        # JSON snapshots (vehicles-snapshot.json NOT in Git — 28 MB)
scripts/            # One-off DB scripts (dump, seed-vehicles, uppercase-names…)
tests/              # Playwright E2E test files
```

### Authentication & authorization

- **JWT in cookie** (`pompeyo_token`), NOT NextAuth sessions.
- The middleware (`src/middleware.ts`) intercepts all `/api/*` requests:
  - Validates the JWT and injects `x-user-id`, `x-user-role`, `x-user-email` as request headers.
  - Enforces rate limiting (10 login attempts/15 min per IP; 200 API calls/min per IP).
  - Public routes: `/api/auth/login`, `/api/auth/logout`, `/api/quotes/public/*`.
- API route handlers read user identity via `src/lib/server-auth.ts` (reads those headers) — **no DB query needed for auth**.

### Permissions system

Roles: **Administrador**, **Jefatura**, **Vendedor**. Each role has per-module permissions (view/create/edit/delete/export/approve + ownOnly flag). Users can have individual overrides on top of their role.

- `getEffectivePermissions(userId)` → full map of all modules
- `checkPermission(userId, moduleKey, action)` → `{ allowed, ownOnly }`
- Front-end reads permissions from `PermissionsContext` (loaded once at login).

### Database

- Schema is the single source of truth: `prisma/schema.prisma`.
- Local dev uses SQLite (`prisma/dev.db`). Production uses Neon Postgres.
- `DATABASE_URL` (pooled, with `pgbouncer=true`) for runtime; `DIRECT_URL` (direct) for migrations.
- Schema changes in dev: `npm run db:push`. For production migrations: `npx prisma migrate dev --name "desc"` then deploy.

### Key environment variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Pooled Postgres connection string |
| `DIRECT_URL` | Direct Postgres (for migrations) |
| `NEXTAUTH_SECRET` | JWT signing secret |
| `OPENROUTER_API_KEY` | AI ChatBot responses |
| `PUSHER_*` / `NEXT_PUBLIC_PUSHER_*` | Real-time (optional) |
| `RESEND_API_KEY` | Email sending |

### Known Vercel limitations

- **PDF generation via Playwright** (`/api/minutas/[id]/pdf`) does not work in Vercel serverless — falls back to browser print dialog automatically.
- **WhatsApp integration** (`whatsapp-web.js`) requires a persistent Node process; incompatible with Vercel. Only works locally or on a VPS/Railway/Fly.io host.
- **Importing `liv2026.xlsx`** (81K rows) may exceed the 60s timeout on Vercel Hobby — use `npm run seed:vehicles` from local instead.

### Production

- URL: `https://pompeyo.vercel.app`
- Deployment: push to `main` → Vercel auto-builds with `prisma db push --accept-data-loss && prisma generate && next build`.
