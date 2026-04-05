# Implementation tasks: Script parse & review enhancement

**Audience:** Junior developers (with review from a senior engineer)  
**Version:** 1.0  
**Last aligned with:** [promptly-script-parse-review-enhancement-functional-spec.md](./promptly-script-parse-review-enhancement-functional-spec.md)

**Canonical base documents (must follow):**

| Doc | Path |
|-----|------|
| **F-SPEC** (product) | [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) |
| **BASE-SPEC** (technical) | [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md) |

**Capability spec (this feature):** [promptly-script-parse-review-enhancement-functional-spec.md](./promptly-script-parse-review-enhancement-functional-spec.md) — **subordinate** to F-SPEC and to [script ingestion functional spec](./promptly-script-ingestion-functional-spec.md); on conflict, F-SPEC wins.

**Depends on:** Script ingestion milestone complete ([implementation tasks](./promptly-script-ingestion-implementation-tasks.md)): **`ScriptModel`**, **`POST/PATCH /v1/scripts`**, **`applyCorrections`**, **Review page** shell.

**Architecture guide:** **BASE-SPEC** §6.4 (parse pipeline), §9.1 (`scripts` entity), §7 (logging). Parser remains **pure**; merge pass is **deterministic** and runs **server-side** after initial parse. Record deviations in the **log** at the end.

**Companion:** [Manual setup & operations](./promptly-manual-setup-and-operations.md) — auth, env.

---

## Milestone definition

| In scope for this milestone | Deferred (per enhancement spec §3.2, §11) |
|-----------------------------|-------------------------------------------|
| **Merge pass** for consecutive same-`characterId` dialogue (strict adjacency) | Merge **across** stage directions (**NG-01**, Phase P3) |
| **`edit_text`** in **PATCH** + **applyCorrections** (or equivalent pure function) | **Split line** tool, collaborative editing |
| **Review UI** for editing line **text** | **Re-merge** button (optional **Should** in spec) |
| **Audit** `edit_text`; **analytics** privacy-safe counters | Undo stack beyond `userEdits` list |

**Definition of done:** **AC-01–AC-04** in enhancement spec §8; **PR-01–PR-06**, **RV-01–RV-04**, **API-01–API-02** satisfied; **no** raw script text in logs (BASE-SPEC §7.2).

---

## How to use this document

1. Complete tasks **in phase order** unless marked **optional**.  
2. Each task lists **Acceptance criteria** and **spec refs** (**PR-xxx**, **RV-xxx**, **G-xxx** from the enhancement spec).  
3. Extend **OpenAPI** and **shared types** as you add fields (BASE-SPEC §6.1).  
4. Run **`npm run build`**, **`npm test`** (parser), and workspace **typecheck** before opening a PR.

---

## Phase 1 — Types and constants

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **SR-001** | `UserEditAudit` extension | Add **`edit_text`** to `UserEditAudit.kind` union in `packages/types`. Optional `detail` holds a short note or hash—not full line body in DB audit if policy prefers length only. | RV-04, G-04 | Typecheck; existing scripts without `edit_text` still deserialize. |
| **SR-002** | Edit payload type | Define **`EditTextEdit`** (or inline) `{ kind: "edit_text"; elementId: string; text: string }` for API + parser; export from `packages/types` or colocate with `CorrectionEdit` in parser—**single source of truth** for PATCH body mapping. | API-01 | Used by API + `applyCorrections` extension. |
| **SR-003** | Merge separator constant | Export `MERGE_DIALOGUE_SEPARATOR` (default **`"\n\n"`**) from `packages/parser` (e.g. `mergeDialogue.ts` or `constants.ts`). Add **ADR** in `docs/adr/` or a **short comment** in code pointing to enhancement spec **PR-02** and open question §12.1. | PR-02 | Constant referenced by merge function; unit test documents behavior. |

---

## Phase 2 — Merge pass (pure, testable)

**Principle:** **O(n)** single scan over `elements[]`; **no** network; **idempotent** (PR-06).

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **SR-010** | `mergeConsecutiveSameSpeakerDialogue` | Pure function `(model: ScriptModel): ScriptModel` that collapses **merge runs** of adjacent `dialogue` with same `characterId`. **Do not** merge across `stage_direction` or different speakers (PR-05). Join with **SR-003** separator; **trim** segments before join (PR-03). | PR-01–PR-06 | Golden tests (SR-012). |
| **SR-011** | Element ids and confidence | For merged element: **new** `id` (e.g. `e` + seq as existing parser); **lowest** `parseConfidence` among merged parts (PR-07); **sourceLineRange** merged or widened per product rule—**document** choice (min start / max end if both present). | PR-04, PR-07 | Unit tests cover 2- and 3-line runs; idempotence: `f(f(m))` equals `f(m)`. |
| **SR-012** | Golden fixtures | Add `packages/parser/fixtures/` (or extend existing) with **before/after** JSON for: (a) three consecutive same-speaker dialogue lines; (b) dialogue–stage–dialogue same speaker **unchanged** count; (c) single line unchanged. | AC-01, AC-02 | `npm test` green; regression snapshot. |
| **SR-013** | Export from parser package | Export merge function + constant from `packages/parser` `index.ts`. | — | Web does **not** need merge for display if server always merges—optional client reuse for preview only. |

---

## Phase 3 — Wire merge into ingest pipeline

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **SR-020** | POST parse path | After **`parseScriptText`** (or equivalent) and **before** persist in **`POST /v1/scripts`**, apply **`mergeConsecutiveSameSpeakerDialogue`**. **Do not** re-merge on **`PATCH`** unless product adds explicit action (API-03 **Recommendation**). | API-03, DH-01 | Integration test: multipart/json create returns merged elements when fixture expects merge. |
| **SR-021** | Metrics (optional **Should**) | Counter **`script_dialogue_merge_collapsed_total`** or structured log with **hashes only**—`elements_before`, `elements_after`, `merge_count` (enhancement spec §9). | §9 | Exposed on `/metrics` or logged once per request; **no** script body. |

---

## Phase 4 — Corrections: `edit_text`

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **SR-030** | Extend `applyCorrections` | In `packages/parser/src/corrections.ts`, handle **`edit_text`**: find element by `elementId`, set `text`, append **`UserEditAudit`** with `kind: "edit_text"` and `elementId`. Validate **max length** (e.g. 32k) in function or caller (RV-03). | RV-02, RV-04, API-02 | Unit tests: typo fix; reject unknown `elementId` (no-op or explicit error—**document**). |
| **SR-031** | Type union | Extend **`CorrectionEdit`** (or rename to **`ScriptEdit`**) to include **`EditTextEdit`**; keep backward compatibility with existing **`change_speaker`** / **`rename_character`**. | SR-002 | All existing correction tests still pass. |

---

## Phase 5 — API

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **SR-040** | PATCH body schema | Accept **`edits`** array items with **`kind: "edit_text"`**, **`elementId`**, **`text`**. Reuse validation as **SR-030**. Bump **`version`**; return full **`ScriptModel`**. | API-01, API-02 | Integration test: PATCH then GET matches saved text. |
| **SR-041** | Authz | Same as existing script routes: **owner** only (BASE-SPEC §11). | — | 403 for non-owner. |
| **SR-042** | OpenAPI | Update `openapi/openapi.yaml` **PATCH /v1/scripts/{id}** request schema for new edit kind. | BASE-SPEC §6.1 | YAML validates in IDE / Spectral if used. |

---

## Phase 6 — Web (Review page)

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **SR-050** | Edit text UI | On **`ReviewPage`**, per **dialogue** row (and **stage direction** if product chooses—else **dialogue-only** per open question §12.2): **Edit text** control opens **textarea** (inline or modal), **Save** / **Cancel**. | RV-01, RV-06 | AC-03, AC-04: keyboard path works; focus visible. |
| **SR-051** | PATCH client | **`patchScript`** in `apps/web/src/api.ts` sends **`edit_text`** edits; handle errors with accessible **`role="alert"`**. | RV-03 | User sees validation error without losing entire page. |
| **SR-052** | Unsaved changes (**optional**) | **Should**: `beforeunload` or in-app prompt when navigating away with dirty editor (RV-05). | RV-05 | Document if deferred. |

---

## Phase 7 — Analytics and docs

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **SR-060** | Product events | Emit **`parse_merge_applied`** (post-parse) and **`review_text_edit_saved`** with **hashed ids** and **counts only**—never full line text (§9, BASE-SPEC §7.2). | §9 | PR checklist verifies no PII/script content in payloads. |
| **SR-061** | README / manual | Short **“Script review”** subsection: merge behavior + how to edit text; link enhancement spec. | — | New developers can find SR tasks from README. |

---

## Phase 8 — Testing and hardening

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **SR-070** | Regression suite | Full **`npm run build`**, **`npm test`**, **`npm run typecheck -ws --if-present`** on CI. | — | Green. |
| **SR-071** | Rehearsal smoke | Manual or light automated check: **practice session** line iterator still advances over merged model (DH-01). | DH-01 | Document result in PR. |
| **SR-072** | Session scope note | Document in enhancement spec appendix or README: **element indices** change after merge for **new** parses; **in-flight** sessions may reference **stale** `elementId`s (DH-02). | DH-02 | No code change required if already acceptable; else backlog ticket. |

---

## Phase 9 — Optional / future (P3)

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **SR-080** | Split line | User splits one dialogue element into two (future spec). | Enh. §11 P3 | Separate backlog. |
| **SR-081** | Merge across stage direction | Policy + parser change for NG-01 follow-up. | NG-01 | Separate backlog. |
| **SR-082** | Re-merge button | After manual edits, optional **normalize** action (API-03). | API-03 **Should** | Product decision. |

---

## Traceability matrix (task → enhancement spec)

| Tasks | Enhancement spec (PR / RV / API) |
|-------|----------------------------------|
| SR-001–SR-003, SR-010–SR-013 | PR-01–PR-07, G-01–G-02 |
| SR-020–SR-021 | API-03, §9 |
| SR-030–SR-031 | RV-02, RV-04, G-04 |
| SR-040–SR-042 | API-01–API-02, RV-03 |
| SR-050–SR-052 | RV-01, RV-05–RV-06 |
| SR-060 | §9 |
| SR-071–SR-072 | DH-01–DH-02 |

---

## Deviations / learnings log

| Date | Topic | Decision | Rationale |
|------|-------|----------|-----------|
| *Example* | `sourceLineRange` merge | Min/max of merged parts | Preserves bounding box for debugging |

---

## Document history

| Version | Date | Summary |
|---------|------|---------|
| 1.0 | 2026-04-04 | Initial implementation tasks for parse/review enhancement spec |

---

*End of implementation tasks.*
