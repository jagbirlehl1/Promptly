# Promptly (script ingestion milestone)

Monorepo for **Promptly**: first vertical slice is **script upload/paste → parse → review → library** per [promptly-script-ingestion-functional-spec.md](./docs/promptly-script-ingestion-functional-spec.md).

## Structure

| Path | Purpose |
|------|---------|
| `packages/types` | Shared `ScriptModel` types |
| `packages/parser` | Deterministic text → `ScriptModel` + unit/golden tests |
| `apps/api` | Fastify + Prisma (SQLite dev) + `/v1/scripts` |
| `apps/web` | Vite + React PWA (proxy to API in dev) |

## Prerequisites

- Node 18+ and npm

## Setup

```bash
npm install
cd apps/api && npx prisma db push && npx tsx prisma/seed.ts
```

Optional: copy `apps/api/.env` — defaults use `DATABASE_URL=file:./dev.db` and `PROMPTLY_DEV_TOKEN=dev-token`.

## Dev

Terminal 1 — API (port **3333**):

```bash
npm run dev:api
```

Terminal 2 — Web (port **5173**, proxies `/v1` to API):

```bash
npm run dev:web
```

Or: `npm run dev` (runs both via `concurrently`).

Open http://localhost:5173 — use **Add script** with sample lines:

```text
ALICE: Good morning.
BOB: Good morning, Alice.
```

**Auth (dev):** the API expects `Authorization: Bearer dev-token` (see `apps/web` — default). Change `PROMPTLY_DEV_TOKEN` / `VITE_DEV_TOKEN` together if needed.

## Test

```bash
npm test
```

## Build

```bash
npm run build
```

## Script review (parse & merge)

After upload or paste, the API runs a **merge pass** on the parsed script: consecutive **dialogue** lines with the **same speaker** are combined into one element (joined with a paragraph break—see [docs/adr/001-merge-dialogue-separator.md](./docs/adr/001-merge-dialogue-separator.md)). Stage directions **break** the run, so dialogue is not merged across them.

On the **Review** screen you can fix **speaker** labels and **line text**; edits are saved with `PATCH /v1/scripts/:id` and recorded in the script audit trail. Full behavior: [docs/promptly-script-parse-review-enhancement-functional-spec.md](./docs/promptly-script-parse-review-enhancement-functional-spec.md).

**Note:** For **new** parses after this milestone, merge may change **element ids** compared to older parses of the same script. In-flight rehearsal sessions that referenced old `elementId` values may need a new session if ids drift (see enhancement spec DH-02).

## Script deletion, rehearsal audio & permissions

- **Delete:** `DELETE /v1/scripts/:id` removes the script for the signed-in owner. The database **cascades** to rehearsal **sessions** and **turns** for that script—confirmation copy in the UI explains this. See [promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md](./docs/promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md).
- **Rehearsal:** Partner lines use the browser **speech synthesizer**; stage directions are **silent by default** with an optional **Read stage directions aloud** toggle. **One microphone stream** is acquired for the session and reused across your lines (no per-line permission spam).
- **Practice permissions:** The privacy step uses **Start rehearsal** copy and checks **Permissions API** where available; the browser only shows its native prompt when access is not already granted.

## Docs

- Capability spec: [docs/promptly-script-ingestion-functional-spec.md](./docs/promptly-script-ingestion-functional-spec.md)
- Parse & review enhancement: [docs/promptly-script-parse-review-enhancement-functional-spec.md](./docs/promptly-script-parse-review-enhancement-functional-spec.md)
- Delete / interactive rehearsal / permissions: [docs/promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md](./docs/promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md)
- Base program tasks (phased): [docs/promptly-base-implementation-tasks.md](./docs/promptly-base-implementation-tasks.md)
- Base product/tech: [docs/Base functional and technical docs/](./docs/Base%20functional%20and%20technical%20docs/)
- OpenAPI: [openapi/openapi.yaml](./openapi/openapi.yaml)
- ADRs: [docs/adr/001-merge-dialogue-separator.md](./docs/adr/001-merge-dialogue-separator.md), [002](./docs/adr/002-rehearsal-orchestration-client-vs-server.md), [003](./docs/adr/003-ephemeral-media-storage.md), [004](./docs/adr/004-tts-strategy.md)
- Runbooks (ops stubs): [docs/runbooks/](./docs/runbooks/)

## Production notes

- Replace dev bearer auth with OIDC (see base technical spec §6.3).
- Use PostgreSQL + managed secrets; enable TLS and rate limits already partially in API.
