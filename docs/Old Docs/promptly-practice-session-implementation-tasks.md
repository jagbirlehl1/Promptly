# Implementation tasks: Practice role-play session (from saved script)

**Audience:** Junior developers (with review from a senior engineer)  
**Version:** 1.0  
**Last aligned with:** [promptly-practice-session-functional-spec.md](./promptly-practice-session-functional-spec.md)

**Canonical base documents (must follow):**

| Doc | Path |
|-----|------|
| **F-SPEC** (product) | [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) |
| **BASE-SPEC** (technical) | [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md) |

**Capability spec (this feature):** [promptly-practice-session-functional-spec.md](./promptly-practice-session-functional-spec.md) — **subordinate** to F-SPEC; **PR-xxx** requirements are traceable in §7 of that document.

**Depends on:** Script ingestion milestone ([implementation tasks](./promptly-script-ingestion-implementation-tasks.md), [functional spec](./promptly-script-ingestion-functional-spec.md)) — **saved scripts**, **`GET /v1/scripts`**, **`ScriptModel`** in `parsed_json`.

**Architecture guide:** **BASE-SPEC** §4.1 (Rehearsal orchestration, Session context), §5.2 (rehearsal runtime), §6.2 (bounded contexts), §9.1 (data model), §10 (session API illustration), §7 (media lifecycle when capture is enabled). Record deviations in the **log** at the end.

**Companion:** [Manual setup & operations](./promptly-manual-setup-and-operations.md) — IdP, consent before **production** minors (PR-032).

---

## Prerequisites (engineering)

| Prerequisite | Notes |
|--------------|--------|
| **Scripts API** | User can list and load `Script` by id with `parsed_json` **ScriptModel**. |
| **Auth** | Bearer or OIDC; `user_id` for resource checks (BASE-SPEC §6.3, §11). |
| **Parser helpers** | Reuse `estimatePages` / max pages constant from `@promptly/parser` for **scope validation** server-side (F-SPEC §7). |

---

## Milestone definition

| In scope for this milestone | Deferred (still per F-SPEC roadmap) |
|-----------------------------|-------------------------------------|
| **Practice** from library → **scope** (if needed) → **character** → **permissions** → **create session** → **rehearsal shell** (line loop, AI line playback, user capture, pause/exit) | Full **feedback job** pipeline (BASE-SPEC §6.5), **STT/LLM** analysis, **ephemeral storage** production hardening |
| **`POST /v1/sessions`** with persisted **Session** row | **`POST .../complete`** enqueue feedback — stub OK behind feature flag |
| **Client** deterministic **line iterator** over scoped elements (BASE-SPEC §5.2) | **Cloud TTS** — may ship **Web Speech API** first with ADR (BASE-SPEC §5.2) |
| **MediaRecorder** + **upload** per turn or batch (BASE-SPEC §5.3) | **Worker** processing — minimal stub that accepts upload metadata |

**Definition of done:** User opens **My scripts** → **Practice** → selects **role** and **scope** when required → passes **mic** (and **camera** or audio-only) → **Start** persists a **session** and enters **rehearsal UI** that advances **line-by-line** per **PR-040–PR-044**, meeting **AC-01–AC-05** in practice spec §11.

---

## How to use this document

1. Complete tasks **in phase order** unless marked **optional**.  
2. Each task lists **Acceptance criteria** and **spec refs** (**PR-xxx**, **FR-xxx**, **BASE-SPEC §x**).  
3. Extend **OpenAPI** and **types** as you add endpoints (BASE-SPEC §6.1).

---

## Phase 1 — Types and domain helpers

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **PS-001** | Session types | In `packages/types` (or API shared module): `SessionStatus`, `SessionModality` (`audio_video` \| `audio_only`), `SessionScope` (e.g. `{ elementStartIndex, elementEndIndex }` or line-based — **document** chosen mapping to `ScriptModel.elements`). | PR-040, F-SPEC §13 | Types used by API + web; JSON-serializable. |
| **PS-002** | Scope helpers | Pure functions: `filterElementsByScope(model, scope)`, `countDialogueLinesByCharacter(scopedElements)`, `estimatePagesFromElements(scoped)` reusing parser **words-per-page** constant. | PR-010–PR-012, FR-007 | Unit tests: over-length scope rejected or flagged. |
| **PS-003** | Version gate | Optional: `scriptSchemaVersion` on Script — reject **start session** if stored JSON incompatible (PR-003). | PR-003 | Clear 409/422 with recovery hint. |

---

## Phase 2 — Persistence and API (sessions)

**Principle (BASE-SPEC §6.2):** **Session** bounded context owns rehearsal session metadata; **authorization** — only script **owner** may create session for that `script_id`.

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **PS-010** | `sessions` table | Prisma (or ORM) migration: `id`, `owner_id` (FK user), `script_id` (FK), `user_character_id` (string, matches `ScriptModel.characters[].id`), `status` (`draft` \| `active` \| `completed` \| `abandoned`), `modality`, `scope_json` (JSON: indices/range), `started_at`, `ended_at`, `created_at`. Align **BASE-SPEC §9.1**; add `user_id` on session if F-SPEC §13 implies direct user reference — **either** `owner_id` **or** derive from script ownership (choose one, document). | BASE-SPEC §9.1, PR-040 | Migrations apply; FK to `scripts`. |
| **PS-011** | `POST /v1/sessions` | Body: `scriptId`, `userCharacterId`, `scope` (optional = full script within limits). Server: load script **by id** + **owner** check → validate **scope** with PS-002 → if pages &gt; **MAX** return `400` + `LENGTH_EXCEEDED` details (PR-011) → create row `status: active` (or `draft` until first capture — **product choice**, document) → return `{ sessionId, session }`. | PR-040, PR-023, BASE-SPEC §10 | Integration test with mock user; **AC-04**. |
| **PS-012** | `GET /v1/sessions/{id}` | Return session + embedded **script snapshot** or script id + client reloads script (prefer **script id** + client `GET /v1/scripts/{id}` to avoid duplication). | PR-002 | 403 if not owner. |
| **PS-013** | `PATCH /v1/sessions/{id}` | Update `status` (`paused` optional — **or** client-only pause without PATCH — prefer **client state** for pause; server `abandoned` on explicit exit). Minimal: `PATCH` to set `ended_at` + `completed` \| `abandoned`. | PR-043, PR-044 | Document semantics. |
| **PS-014** | Rate limit | Apply per-user limit on `POST /v1/sessions` (BASE-SPEC §13). | BASE-SPEC §13 | 429 when exceeded. |
| **PS-015** | OpenAPI | Document `POST/GET/PATCH /v1/sessions` in `openapi/` (BASE-SPEC §6.1). | BASE-SPEC §6.1 | Valid OpenAPI 3.x. |

---

## Phase 3 — Client: library → practice wizard

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **PS-020** | **Practice** CTA | On library list and script detail/review, primary **Practice** / **Rehearse** navigates to `/scripts/:id/practice` (or wizard route). | PR-001 | Visible, accessible label. |
| **PS-021** | Load script | Fetch `GET /v1/scripts/:id`; parse `parsed_json` to **ScriptModel**; on failure show **actionable** error (PR-003, UX-02). | PR-002, PR-003 | **AC-01** path reachable. |
| **PS-022** | Scope step | If `estimatePages` for **full** elements &gt; policy max, show **range picker** (element index or line range — match PS-002); else default **full scope** (PR-010). | PR-010, PR-011 | **AC-02** enforced before next step. |
| **PS-023** | Character step | Radio / list: **one** character; show **line counts** per character within scope (PR-020). Disable **Next** until selected (PR-023). | PR-020–PR-023 | **AC-05** keyboard + SR. |
| **PS-024** | Summary step | Optional card: title, role, scope, **estimated read time** (PR-012). | PR-012, FR-008 | Matches capability §8.1. |
| **PS-025** | Back navigation | User can return to library or change script without creating session — **no** `POST /v1/sessions` until **Start** (PR-022). | PR-022 | No orphan sessions in DB (or `draft` deleted — document). |

---

## Phase 4 — Permissions, privacy, consent (pre-capture)

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **PS-030** | Privacy sheet | Modal or screen **before** `getUserMedia`: copy per **PR-030** (recordings not kept after analysis); link placeholder for policy (F-SPEC §1 trust). | PR-030, FR-048 | User must acknowledge to proceed. |
| **PS-031** | Request media | `navigator.mediaDevices.getUserMedia({ audio: true, video: true })`; on **camera** denial, set modality **audio_only** and show limitation copy (PR-031, FR-049). | PR-031, FR-049 | **AC-03**. |
| **PS-032** | Consent gate (prod) | Integrate **account state** from API: if `active_limited` and policy requires parent consent for capture, **block** Start with explanation (BASE-SPEC §6.3, PR-032). **Dev** may skip with env flag. | PR-032, FR-052–FR-054 | Documented in README / manual doc. |
| **PS-033** | Mic denied | If **audio** denied, cannot rehearse with capture — show recovery (settings, help) per FR-073 tone (practice §8.3). | PR-030, FR-073 | Clear path, no dead end. |

---

## Phase 5 — Start session + rehearsal runtime (client-heavy)

**Principle (BASE-SPEC §2):** **Boring core** — line index and element list are **deterministic** on the client; no randomness in order.

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **PS-040** | **Start** | On confirm, `POST /v1/sessions` with `scriptId`, `userCharacterId`, `scope`; store `sessionId` in memory + optional `sessionStorage` for refresh recovery. | PR-040 | Session row exists; **AC-04**. |
| **PS-041** | Line iterator | Build ordered list of **scoped** `elements` (dialogue + stage direction); maintain **index**; expose `current`, `next()`, `isUserTurn(characterId)`. | PR-041, PR-042, BASE-SPEC §5.2 | Unit tests for mixed AI/user/stage blocks. |
| **PS-042** | Rehearsal layout | Full-screen or **focused** layout: current speaker label, line text, **Your line** prominence for user turns (FR-074). | PR-041, UX-03 | Minimal chrome; Promptly branding (FR-070). |
| **PS-043** | AI line playback | Use **Web Speech API** `SpeechSynthesisUtterance` for prototype **or** cloud TTS API — **ADR** in repo (BASE-SPEC §5.2). Map **characterId** → voice params (FR-024). | PR-042, FR-021 | AI lines audible and/or text shown. |
| **PS-044** | User line capture | `MediaRecorder` on user turns; **Next** button to end turn (BASE-SPEC §5.2); optional VAD later. | PR-042, FR-022 | Blob created per turn; clear buffers after upload ack (BASE-SPEC §5.3). |
| **PS-045** | Upload turn media | `POST /v1/sessions/{id}/media/upload-url` (pre-signed) **or** multipart — implement per BASE-SPEC §10; store `turn` row with `media_object_id` placeholder. | BASE-SPEC §5.3, §10 | At least one E2E path; **no** raw URLs in logs (§7.2). |
| **PS-046** | Pause / exit | Pause = client state (freeze iterator); **Exit** confirms then `PATCH` session `abandoned` + navigate away (PR-043). | PR-043 | No data loss of **session id** for analytics. |
| **PS-047** | End of script | On last line, **Finish** → `PATCH` session `completed` + navigate to placeholder feedback or “coming soon” (out of scope for feedback content). | PR-044 | Matches F-SPEC end conditions. |
| **PS-048** | Replay AI line | Optional **Again** button re-triggers TTS for last AI line (PR-051, FR-025). | PR-051 | — |

---

## Phase 6 — Observability and analytics

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **PS-060** | Structured logs | Log `session_id`, `script_id` hash, `event` — **never** raw script text (BASE-SPEC §7.2). | Practice spec §10 | PR review checklist. |
| **PS-061** | Product events | Emit `practice_started_from_library`, `session_scope_trimmed`, `character_selected`, `session_start_failed` (privacy-safe payloads only). | Practice spec §10, BASE-SPEC §9.3 | No script body in payloads. |
| **PS-062** | Metrics | Counters: `sessions_started_total`, `sessions_abandoned_total` (labels: `modality`). | BASE-SPEC §14 | Exposed on `/metrics` or provider. |

---

## Phase 7 — Testing and hardening

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **PS-070** | Unit tests | PS-002 helpers; line iterator (PS-041); character resolution. | — | CI green. |
| **PS-071** | Integration tests | API: create session happy path, 403 wrong owner, length exceeded. | PR-011 | — |
| **PS-072** | E2E (optional) | Playwright: library → practice → select role → start → one AI line + one user line (mock media). | — | Flaky tests quarantined. |
| **PS-073** | Security | Verify **CORS**, **auth** on all session routes; **CSP** for rehearsal page if inline scripts (BASE-SPEC §11). | BASE-SPEC §11 | Spot check. |

---

## Explicitly out of scope (this backlog item)

- **Feedback report** UI and **LLM** content (F-SPEC §11.4; BASE-SPEC §6.5) — separate backlog.  
- **OCR** or **script editing** mid-rehearsal (practice spec **NG-04**).  
- **Multi-user** sessions.

---

## Traceability matrix (task → specs)

| Tasks | Practice spec (PR) | F-SPEC / BASE-SPEC |
|-------|--------------------|--------------------|
| PS-001–PS-003 | PR-003, PR-010–PR-012 | §13, §6.4 |
| PS-010–PS-015 | PR-040, PR-023 | §9.1, §10, §6.2 |
| PS-020–PS-025 | PR-001–PR-012, PR-022 | FR-006–FR-008, FR-010–FR-013 |
| PS-030–PS-033 | PR-030–PR-032 | FR-042–FR-049, §6.3 |
| PS-040–PS-048 | PR-040–PR-044, PR-051 | FR-020–FR-026, §5.2–§5.3 |
| PS-060–PS-062 | §10 analytics | §7.2, §14 |
| PS-070–PS-073 | AC-01–AC-05 | §11 security |

---

## Deviations / learnings log

| Date | Topic | Decision | Rationale |
|------|-------|----------|-----------|
| *Example* | TTS | Web Speech API for v1 | BASE-SPEC allows prototype path; cloud TTS in v1.1 |

---

## Document history

| Version | Date | Summary |
|---------|------|---------|
| 1.0 | 2026-04-04 | Initial implementation tasks for practice session from saved script. |

---

*End of implementation tasks.*
