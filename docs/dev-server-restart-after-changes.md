# Dev server restart after new functionality

Use this after you finish implementing a feature and want a **clean run** of the local stack. Exact steps depend on **what** changed.

## Typical case (TypeScript/React/API route changes only)

`tsx watch` and Vite **hot-reload** most edits. If something looks stale or ports are stuck:

1. Stop the running dev process (**Ctrl+C** in the terminal where `npm run dev` is running).
2. From the **repo root**:

```bash
node scripts/free-port.mjs 3333
node scripts/free-port.mjs 5173
npm run dev
```

- **3333** — API (`apps/api`).
- **5173** — Vite web (`apps/web`).

`npm run dev` already runs `free-port` for **3333** before starting; freeing **5173** is optional but helps when an old Vite process did not exit cleanly.

**One service only:**

```bash
npm run dev:api
```

```bash
npm run dev:web
```

## After changing shared packages (`packages/types`, `packages/parser`)

Rebuild so `dist/` and dependents stay in sync, then restart dev:

```bash
npm run build
npm run dev
```

If you only touched **types** or **parser** and the dev server is running, a full **`npm run build`** is still the safest check before you rely on behavior in **apps/api** or **apps/web**.

## After changing the database schema (`apps/api/prisma/schema.prisma`)

Apply the schema, then restart the API (or full `npm run dev`):

```bash
npm run db:push
```

If you use seed data and need it refreshed:

```bash
npm run db:seed
```

## After implementation — verification (not a “server restart”, but run before PR)

```bash
npm run build
npm test
npm run typecheck -ws --if-present
```

## Replit and other cloud shells

This repo is an **npm workspace**. Install dependencies **from the repository root** (`~/workspace` on Replit), not only inside `apps/api`:

```bash
cd ~/workspace
npm install
```

If you see `Cannot find package 'resend'` (or other API deps), a root install was skipped or incomplete. `free-port` falls back to Linux `ss` when `lsof` is missing; no extra package is required for that.

## Quick reference

| Situation | What to run |
|-----------|-------------|
| Stuck / old process on API port | `node scripts/free-port.mjs 3333` then `npm run dev` (or `dev:api`) |
| Stuck on web port | `node scripts/free-port.mjs 5173` then `npm run dev` (or `dev:web`) |
| Edits under `packages/*` | `npm run build` then restart `npm run dev` |
| Prisma schema changed | `npm run db:push` then restart API |
| Production-like check | `npm run build` (root script builds types → parser → api → web) |

**Auth (dev):** API and web expect the same bearer token (see `README.md` / `apps/api/.env` and `VITE_DEV_TOKEN`).
