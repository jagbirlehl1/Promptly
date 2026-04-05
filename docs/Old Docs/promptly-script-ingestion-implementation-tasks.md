# Implementation tasks: Script ingestion & parsing (Promptly)

**Audience:** Junior developers (with review from a senior engineer)  
**Version:** 1.1  
**Last aligned with:** [promptly-script-ingestion-functional-spec.md](./promptly-script-ingestion-functional-spec.md) (v1.1 — first-build sequencing, canonical base references)

**Canonical base documents (must follow):**

| Doc | Path |
|-----|------|
| **F-SPEC** (product) | [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) |
| **BASE-SPEC** (technical) | [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md) |

**Capability spec (this feature):** [promptly-script-ingestion-functional-spec.md](./promptly-script-ingestion-functional-spec.md) — **subordinate** to F-SPEC; on conflict, F-SPEC wins (see capability spec §0).

**Architecture guide:** All implementation constraints reference **BASE-SPEC** unless a task records an explicit **deviation** in the log at the end of this document.

---

## First-build milestone (program sequencing)

Per **capability spec §2.3** and **§1**:

| In scope for “script ingestion v1” | Out of scope until later milestones (full F-SPEC MVP §18) |
|--------------------------------------|------------------------------------------------------------|
| Ingest → extract → parse → **review** → **corrections** → **library** | Linear rehearsal, STT/TTS, media capture, feedback jobs |
| Stable **ScriptModel** (`packages/types`, API JSON) | Character selection **UI** may ship same train or next—**stub/placeholder OK** |
| Parser **golden tests** (BASE-SPEC §6.4) | Full age gate / parental consent **before production** minors (F-SPEC §6); **minimal auth** OK for internal/trusted beta |

**Definition of done (first milestone):** End-to-end: add script (upload or paste) → honest loading states (F-SPEC §1) → review → PATCH corrections → save → list/reopen from library — **AC-01–AC-05** in capability spec §12, with **AC-02** blocking only **downstream** flows that require resolved session scope (not “rehearsal” if not built).

**Identity:** **T-036** may use **minimal OIDC** (single provider, no parental flow) for dev/staging; production checklist in [manual setup](./promptly-manual-setup-and-operations.md) must satisfy F-SPEC §6 before minors.

---

## How to use this document

1. Complete **Phase 0** before feature work (or execute manual steps in the companion doc in parallel).  
2. Tasks are **ordered**; later tasks depend on earlier ones unless marked optional.  
3. Each task has **Acceptance criteria** you can self-verify before marking done.  
4. **Spec refs** use **S-xxx** (capability spec §6), **FR-xxx** (F-SPEC §11.1), and **BASE-SPEC §x**.

**Companion document:** [Manual setup & operations](./promptly-manual-setup-and-operations.md) — accounts, IdP, secrets, CI, legal gates.

---

## Phase 0 — Repository and standards (first feature bootstrap)

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **T-000** | Monorepo layout | Create repository structure aligned with BASE-SPEC §4.2: e.g. `apps/web` (PWA), `apps/api` (or `packages/api`), `packages/parser` (pure TypeScript parser + tests), `packages/types` (shared `ScriptModel` types). Document structure in `README.md`. | BASE-SPEC §4.2, §5.1, §6.2 | `pnpm` or `npm` workspaces install clean; TypeScript strict mode in shared packages. |
| **T-001** | Shared types | Define `ScriptModel`, `ScriptElement`, `Character`, `ParseConfidence`, `SourceType` in `packages/types` (match [capability spec §7](./promptly-script-ingestion-functional-spec.md)). Export JSON-serializable types for API. | Capability §7 | Types consumed by `packages/parser` and API without circular deps. |
| **T-002** | OpenAPI stub | OpenAPI 3.x (or code-first) for `/v1/scripts` **only** (BASE-SPEC §6.1). Include `POST /v1/scripts`, `GET /v1/scripts`, `GET /v1/scripts/{id}`, `PATCH /v1/scripts/{id}`. | BASE-SPEC §6.1, §10 | Spec validates; stub returns 501 or mock until implemented. |
| **T-003** | Lint, format, test runner | ESLint + Prettier (or Biome), Vitest/Jest, `test` at root. | — | `npm test` runs parser package (empty suite OK initially). |
| **T-004** | CI pipeline (minimal) | On PR: install, lint, typecheck, unit tests. Secrets per manual doc. | BASE-SPEC §16 | Green CI (e.g. GitHub Actions). |

---

## Phase 1 — Parser core (boring core, testable boundaries)

**Principle (BASE-SPEC §2):** Parser is **deterministic** and **pure**: extracted plain text → `ScriptModel`. No network inside parser.

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **T-010** | Text normalization | `normalizeExtractedText(input: string): string` — CRLF/LF, trim outer whitespace (S-010). | S-010 | Unit tests for mixed line endings. |
| **T-011** | Page/length estimation | `estimatePages(text: string): number` with documented heuristic (e.g. words/250). Constants align with F-SPEC §7 **5–10 pages** (S-013, S-014). | FR-007, S-013, S-014 | Configurable threshold; unit tests short/long. |
| **T-012** | Language hint | `languageHint(text): 'en' \| 'unknown' \| 'likely_non_en'` — e.g. `franc` or heuristic; avoid blocking remote call in hot path if possible. | S-040, S-041 | Test: obvious non-English sample → `likely_non_en`. |
| **T-013** | Speaker detection v1 | Rules: `NAME:`, ALL CAPS name + dialogue, optional centered-name pass. Emit `elements[]` with `dialogue` vs `stage_direction` (S-022). | S-020–S-024, cap. §8 | Golden tests (T-014). |
| **T-014** | Golden file test suite | `packages/parser/fixtures/*.txt` + `*.expected.json` snapshots; CI fails on regression. | BASE-SPEC §6.4, AC-01 | ≥3 fixtures including two-character `NAME:` scene. |
| **T-015** | Ambiguity flags | `parseConfidence` / ambiguous when speaker unknown (S-023). | S-023 | Fixture proves flag surfaces in API payload for review UI. |
| **T-016** | Apply user corrections | Pure `applyCorrections(model, edits): ScriptModel` for PATCH (rename character, change speaker per line id). | S-031, S-032 | Tests: rename propagates; single-line change isolated. |

---

## Phase 2 — Extraction (server-side)

**Principle:** PDF/DOCX extraction on server only; no macro execution (BASE-SPEC §6.4).

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **T-020** | TXT extraction | Pass-through after normalization. | S-010 | Integration test. |
| **T-021** | PDF text extraction | Library e.g. `pdf-parse` / `pdfjs` server-side. Empty extraction → `PDF_NO_TEXT` ([capability spec §11 error catalog](./promptly-script-ingestion-functional-spec.md)). | S-011 | Fixtures: text-layer PDF + empty PDF. |
| **T-022** | DOCX extraction | e.g. `mammoth`; plain text only. | S-012 | Minimal `.docx` fixture test. |
| **T-023** | Extraction error mapping | Map to `{ code, message, recoveryHint }`: `UNSUPPORTED_FORMAT`, `FILE_TOO_LARGE`, `PDF_NO_TEXT`, `PARSE_EMPTY`. | Cap. §11 | Consistent JSON error shape. |
| **T-024** | Multipart + JSON body | `POST /v1/scripts`: multipart `file` **or** JSON `{ text, title? }`. Max body size per BASE-SPEC §11. | S-001, S-002, S-004 | `FILE_TOO_LARGE` when over limit; mime/extension validated. |

---

## Phase 3 — API and persistence

**Principle (BASE-SPEC §6.2):** Script bounded context owns scripts; **resource owner** on every access (§11 Authz).

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **T-030** | Database and migrations | `scripts`: `id`, `owner_id` (FK `users` — stub OK until users exist), `title`, `source_type`, `source_hash` (optional), `parsed_json` (JSONB), `version`, timestamps. | BASE-SPEC §9.1 | Migrations apply on clean DB. |
| **T-031** | `POST /v1/scripts` | Auth → extract → length check (T-011) → if over limit `LENGTH_EXCEEDED` + metadata for range (S-050) → parse → persist → `{ scriptId, script, languageHint, pageEstimate }`. | S-013, S-014, S-050 | Integration test with mock user. |
| **T-032** | Range selection (over-length) | Contiguous range on follow-up: e.g. `selectedLineRange: { start, end }` on extracted text before parse. Document in OpenAPI. | S-050 | **AC-02:** Client cannot mark script “ready for **downstream session-scoped features**” until within limit (capability §12). If only script ingestion ships, “ready” = valid parse + optional save. |
| **T-033** | `PATCH /v1/scripts/{id}` | Apply T-016; bump `version`; return `ScriptModel`. | S-031, S-032 | **AC-03:** Persisted model reflects speaker edits; authz: owner only. |
| **T-034** | `GET /v1/scripts` | Library list with pagination. | S-033 | Titles, ids, `updated_at`. |
| **T-035** | `GET /v1/scripts/{id}` | Load for review; `parsed_json`; optional `?reparse=true`. | S-034 | **AC-04:** Round-trip saved script. |
| **T-036** | Authentication middleware | JWT / OIDC (BASE-SPEC §6.3, §11). Subject → `user_id`. Dev token documented **only** in manual doc. | BASE-SPEC §6.3, F-SPEC §6 | 401 unauthenticated; 403 wrong owner. **Note:** full parental consent not required to complete T-036 in dev; prod for minors per manual checklist. |

---

## Phase 4 — PWA (client)

**Principle (BASE-SPEC §5.1):** TypeScript SPA, **design tokens** (FR-071), **accessible** components (F-SPEC §1, §14).

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **T-040** | App shell and routing | Routes: `/` or `/scripts/new`, `/scripts/:id/review`, `/scripts` (library). Promptly title/manifest placeholder (FR-070). Optional: placeholder route e.g. `/scripts/:id/next` → “Character selection coming soon” if no rehearsal yet (capability §2.3). | BASE-SPEC §5.1, §5.4, F-SPEC §1 | Navigable; no console errors. |
| **T-041** | Design tokens | CSS variables; `prefers-color-scheme` (FR-071). | FR-071 | Tokens on new screens. |
| **T-042** | Add script — upload | File input; client size/type check; show limits (S-004); `POST` multipart; **loading copy** “Extracting…” / “Parsing…” (F-SPEC §1 skeletons and honesty — not spinners faking completion). | S-001, S-003 | Errors: `PDF_NO_TEXT`, `FILE_TOO_LARGE`. |
| **T-043** | Add script — paste | Large textarea; JSON `POST` with text body. | S-002 | Same review flow as upload. |
| **T-044** | Replace input warning | Unsaved review edits + new file/paste → confirm (S-003). | S-003 | Test hook or E2E. |
| **T-045** | Over-length flow | `LENGTH_EXCEEDED` → range UI (S-050); resubmit with range. | S-050 | Matches **AC-02** (session scope resolved before downstream). |
| **T-046** | Non-English warning | `likely_non_en` → warning; proceed or cancel (S-041). | S-041 | — |
| **T-047** | Review screen | Table/list: character, line text, ambiguity flags; **a11y** (UX-01); keyboard + SR labels (F-SPEC §14, AC-05). | S-030, UX-01 | axe in CI or checklist. |
| **T-047a** | Primary CTA (milestone) | Per **capability §2.3:** if character selection **not** shipped, primary actions are **Save to library** and/or **Done**; avoid implying rehearsal exists. When later features ship, **Continue** to character selection. Feature flag or config documented. | Cap. §2.3, §9.1 | Product-approved copy; no dead-end “Continue” to 404. |
| **T-048** | Edit speaker / rename character | Wire to `PATCH`; refetch or optimistic. | S-031, S-032 | **AC-03:** UI + API show updated speaker; rehearsal consumption is future but model must be correct. |
| **T-049** | Save to library | Title + Save; list on `/scripts`. | S-033 | — |
| **T-050** | Privacy microcopy | Near upload (UX-03); align F-SPEC §1 **trust surfaces** with eventual policy links (placeholder OK). | UX-03, F-SPEC §1 | Visible on add-script. |
| **T-051** | English-only note | Banner/helper (UX-04). | UX-04 | — |

---

## Phase 5 — Observability, analytics, hardening

**Do not** log or emit analytics containing full script body (BASE-SPEC §7.2, §9.3; capability §13).

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **T-060** | Structured logging | `script_id`, hashed `user_id`, `parse_succeeded` — **never** raw script (BASE-SPEC §7.2). | Cap. §13, BASE-SPEC §14 | PR review for redaction. |
| **T-061** | Metrics | `script_parse_succeeded`, `script_parse_failed`, `script_length_trimmed` (labels only). | Cap. §13 | `/metrics` or cloud equivalent. |
| **T-062** | Rate limits | Per-IP and per-user on `POST /v1/scripts` (BASE-SPEC §13). | BASE-SPEC §13 | 429 when exceeded. |
| **T-063** | OpenAPI + contract tests | Client types from OpenAPI; optional Pact for `POST /v1/scripts`. | BASE-SPEC §15 | CI green. |

---

## Phase 6 — PWA installability (minimal)

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **T-070** | Web App Manifest | `name` / `short_name`: **Promptly**; icons placeholder; theme color. | BASE-SPEC §5.4, FR-070 | Lighthouse PWA partial. |
| **T-071** | Service worker | Workbox: cache static shell only (BASE-SPEC §5.1). | FR-040, FR-041 | Offline: cached shell; API fails gracefully. |

---

## Explicitly out of scope (this milestone)

Aligned with **capability spec §2.3** and **§3.2 NG-xxx**:

- Rehearsal line state, TTS, `MediaRecorder` (BASE-SPEC §5.2) — optional **placeholder route** only (T-040).  
- Feedback workers, queues, ephemeral media (BASE-SPEC §6.5, §7).  
- OCR / scanned PDFs (NG-01).  
- **Production** minor traffic without F-SPEC §6 consent — process in [manual doc](./promptly-manual-setup-and-operations.md), not code-only.

---

## Traceability matrix (task → specs)

| Tasks | Capability (S / UX / AC) | F-SPEC | BASE-SPEC |
|-------|---------------------------|--------|-----------|
| T-010–T-016, T-020–T-023 | S-010–S-024 | FR-001–FR-004 | §6.4 |
| T-011, T-031–T-032 | S-013, S-014, S-050, AC-02 | FR-007 | §6.4 |
| T-012, T-046 | S-040, S-041 | FR-060, FR-061 | — |
| T-030–T-035 | S-033, S-034, AC-03, AC-04 | FR-006 | §9.1, §10, §11 |
| T-036 | — | FR-050–FR-054 (prod) | §6.3 |
| T-040–T-047a, T-048–T-051 | S-001–S-004, UX-01–UX-04, AC-05 | §1, FR-070–FR-071 | §5.1 |
| T-060–T-063 | §13 | §16 (principles) | §7.2, §14–15 |

---

## Deviations / learnings log

Record intentional changes to BASE-SPEC or F-SPEC interpretation:

| Date | Topic | Decision | Rationale |
|------|-------|----------|-----------|
| *Example* | Auth | Auth0 dev tenant + mock e2e user | Unblocks Phase 4 before prod IdP |

---

## Document history

| Version | Date | Summary |
|---------|------|---------|
| 1.1 | 2026-04-04 | Aligned with capability spec v1.1: canonical paths to `Base functional and technical docs/`, first-build milestone §2.3, AC-02/AC-03, T-047a CTA, F-SPEC/BASE-SPEC traceability, logging/analytics guardrails. |
| 1.0 | *prior* | Initial task list. |

---

*End of implementation tasks.*
