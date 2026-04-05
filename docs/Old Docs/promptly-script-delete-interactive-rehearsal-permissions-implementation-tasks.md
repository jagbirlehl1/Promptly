# Implementation tasks: Script deletion, interactive vocalized rehearsal & permission UX

**Audience:** Junior developers (with review from a senior engineer)  
**Version:** 1.0  
**Last aligned with:** [promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md](./promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md)

**Canonical base documents (must follow):**

| Doc | Path |
|-----|------|
| **F-SPEC** (product) | [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) |
| **BASE-SPEC** (technical) | [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md) |

**Capability spec (this feature):** [promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md](./promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md) — subordinate to F-SPEC and to [practice session functional spec](./promptly-practice-session-functional-spec.md); on conflict, F-SPEC wins.

**Depends on:** Script ingestion + library (`GET /v1/scripts`, `GET /v1/scripts/:id`), **sessions** (`POST /v1/sessions`, `GET/PATCH /v1/sessions/:id`, turns), **Rehearsal** and **Practice** pages in `apps/web`.

**Architecture notes:**

- **Prisma** today: `Session` references `Script` with **`onDelete: Cascade`**; `Turn` cascades with `Session`. Deleting a **Script** removes dependent **Sessions** and **Turns** at DB level unless you add an application-level **block** rule.
- **Rehearsal** already uses **`SpeechSynthesis`** for non-user lines (`RehearsalPage.tsx`); **Practice** currently probes **`getUserMedia`** once before navigation; **Rehearsal** currently calls **`getUserMedia` on every user line** — treat as **tech debt** to fix per **§7** of the capability spec.
- **No raw script text** in logs or analytics payloads (BASE-SPEC §7.2).

**Companion:** [Manual setup & operations](./promptly-manual-setup-and-operations.md) — auth, env.

---

## Milestone definition

| In scope for this milestone | Deferred (per capability spec §4.2, §10) |
|-----------------------------|-------------------------------------------|
| **DELETE** script (API + library UI + confirmation) | **Soft-delete / trash** folder (**NG-06**) |
| **Cascade** delete sessions/turns **or** documented **block** if active session | Final **T&C** copy; **parental consent** UI beyond existing `VITE_REQUIRE_PARENT_CONSENT` |
| **Interactive TTS** sequencing, **manual EoT**, **stage direction** policy, **replay**, **TTS failure** fallback | **STT match** to script for EoT (**Could**) |
| **Permission UX**: no nagging modal when **granted**; **recovery** when blocked; **single** mic stream reuse in rehearsal | **Per-character TTS voices** (**Q-03**); **Skip to my next line** for long AI blocks (**Could**) |
| **Analytics** (hashed ids / counts only) | Full **vendor** selection for cloud TTS (**NG-03**) |

**Definition of done:** Capability spec **§8 PR-01–PR-11** and **§9 AC-01–AC-06** satisfied where applicable; **OpenAPI** updated; **`npm run build`** and **`npm run typecheck -ws --if-present`** green; **no** script dialogue in structured logs.

---

## How to use this document

1. Complete tasks **in phase order** unless marked **optional**.  
2. Record **product decisions** (especially **cascade vs block delete**) in the **deviations log** at the end before merge.  
3. Extend **OpenAPI** and **`apps/web/src/api.ts`** for any new routes.  
4. Prefer **unit tests** for pure helpers; **manual smoke** on Safari + Chrome for permissions.  
5. Run **`npm run build`**, **`npm test`** (parser if touched), workspace **typecheck** before opening a PR.

---

## Phase 0 — Product / data decision (blocking)

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **IP-000** | Deletion vs sessions | **Decide** with PM: (A) **Allow DELETE** and rely on **DB cascade** (sessions + turns removed with script), with **confirmation copy** listing that practice history for that script will disappear; or (B) **Block DELETE** if any session exists with `status` in `draft`/`active`, return **409** with message. Current schema supports **A** without migration. | §6.1, Q-01 | Decision recorded in **deviations log** and reflected in API + confirmation modal copy. |

---

## Phase 1 — API: delete script

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **IP-010** | `DELETE /v1/scripts/{id}` | Implement in `apps/api` (e.g. `scriptsRoutes.ts`): **owner-only** (`ownerId` match); **404** if not found; **204** or **200** with `{ deleted: true }` per house style; **idempotent** second delete → **404**. If **IP-000 = B**, query sessions by `scriptId` and return **409** when blocking. | PR-01–PR-03, §6.3 | Manual or automated test: owner deletes; non-owner **403**. |
| **IP-011** | Prisma behavior | If **IP-000 = A**: verify **cascade** removes `Session` and `Turn` rows (integration test or documented manual steps). If **B**: no schema change required—application check only. | PR-04 | DB state matches policy after delete. |
| **IP-012** | Structured log | On successful delete: `event: script_deleted`, `scriptId` (opaque id acceptable per existing patterns), `userIdHash` (hash only—reuse existing `hashScript` pattern from scripts routes). **No** parsed script payload. | PR-11, §7.2 | Log line appears once per successful DELETE. |
| **IP-013** | Metrics (optional) | Counter `script_deleted_total` on success (labels minimal—avoid PII). | Optional | Exposed on `/metrics` if API already exports Prometheus. |

---

## Phase 2 — OpenAPI & client

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **IP-020** | OpenAPI | Add **`DELETE /v1/scripts/{id}`** to `openapi/openapi.yaml` with **401/403/404/409** as applicable. | BASE-SPEC §6.1 | YAML valid. |
| **IP-021** | Web API helper | `deleteScript(id: string)` in `apps/web/src/api.ts` calling DELETE; throw with **body** on error for **409** messaging. | PR-03 | Typed return; Review/Library can await it. |

---

## Phase 3 — Web: delete UX

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **IP-030** | Library list | On **`LibraryPage`**, per row: **Delete** control (destructive style), opens **modal** with irreversible warning; **Cancel** default focus; **Confirm** calls **`deleteScript`** and **refetches** list or optimistic remove. | §6.2, AC-01, AC-06 | Keyboard: Esc closes; focus trap reasonable. |
| **IP-031** | Review page (optional) | Same pattern on **`ReviewPage`** (or script header menu) so user need not return to library. | PR-01 | Delete from review returns user to **`/scripts`** or library with success feedback. |
| **IP-032** | Error surfacing | **409/403** show **`role="alert"`** plain-language message (no stack traces). | AC-05 spirit | User understands next step. |

---

## Phase 4 — Interactive rehearsal: TTS & EoT (web)

**Context:** `RehearsalPage.tsx` already advances **`lineIndex`**, uses **`buildRehearsalLines`**, and triggers **`speechSynthesis`** when the current line is not user dialogue. Refine to match **§5** of the capability spec.

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **IP-040** | Stage directions | **Default:** do **not** speak stage directions (spec §5.1 item 5). Implement **`readStageDirections: boolean`** (sessionStorage or React state, default **false**) and **“Read stage directions aloud”** toggle in rehearsal UI or practice summary. When **false**, still **show** text on screen; **Again** button respects same rule. | §5.1, Q-02 | Toggle works without reload; screen reader users can still read text. |
| **IP-041** | Opening lines | If the **first** line(s) in scope are **AI** lines, **TTS plays** without a prior user EoT (no dead air). Document in code comment (spec: after *preceding* user turn—none at start). | §5.1 | First scene AI lines audible when user starts rehearsal. |
| **IP-042** | TTS failure path | Wrap **`SpeechSynthesisUtterance`** flow: on **error** / **no voices** / **cancel**, show prominent **text** + **Retry audio**; log **`rehearsal_tts_failed`** (or similar) with **line index** + **session id hash only**—**no** line body. | §5.3 | User never stuck silent with blank UI. |
| **IP-043** | Replay | **Again** already exists—ensure it only replays **current** AI/stage line and does **not** advance **`lineIndex`**. Verify **pause** stops TTS (`speechSynthesis.cancel` already on some paths—audit). | PR-08, FR-025 | Paused rehearsal does not speak. |
| **IP-044** | Manual EoT | **“Next line”** on user turn remains **mandatory** path (spec §5.2). If **VAD** is added later, keep manual override—**optional** task: feature flag **VAD** off by default for youth. | PR-07 | No auto-advance without explicit control in v1 unless PM approves. |

---

## Phase 5 — Permission UX (Practice + Rehearsal)

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **IP-050** | Permissions API probe | Add small utility **`getPermissionSnapshot()`** (`navigator.permissions.query` for **`microphone`** / **`camera`** where supported). Document **Safari** gaps in `docs/` snippet or code comment—return **"unknown"** when API missing. | §7.3 | No throw on unsupported browsers. |
| **IP-051** | Practice flow | Refactor **`PracticePage`** `onPrivacyContinue`: if snapshot says **granted**, **skip** redundant “Allow mic & camera” anxiety copy **or** replace with **“Continue”** (still require privacy **checkbox** if legal requires acknowledgment). Only use **blocking** recovery UI when **`prompt`**, **`denied`**, or **`getUserMedia`** fails. Avoid **duplicate** custom modal **on top of** the browser’s first native prompt. | PR-09, PR-10, §7.1 | Returning user with granted perms does not see the same scary **blocking** permission **wizard** every time. |
| **IP-052** | Rehearsal mic stream | **Critical:** acquire **one** **`MediaStream`** (audio; video if modality requires) **once** when entering rehearsal (or on first **user** line) and **reuse** until **exit/finish**. Remove per-line **`getUserMedia`** in `useEffect` on `lineIndex` for user lines—**stop** tracks only on session end. Handle **track ended** / **permission revoked** mid-session with **recovery** panel (link to settings + **Retry**). | PR-09, PR-10, FR-042 | **One** permission prompt per session in common browsers (unless revoked). |
| **IP-053** | Audio-only path | If **video** denied but **audio** ok, set modality **`audio_only`** and show **copy** that feedback may be audio-weighted (**FR-049**). Align with **`postSession`** modality already on server. | PR-10 | Session still starts when product allows. |
| **IP-054** | Consent hook placeholder | Optional **`consentVersion`** field reserved on **`POST /v1/sessions`** body (nullable) for future legal audit—**no** UI copy change until legal ships. | §7.2 | OpenAPI + types extended only if backend agrees; else **skip** and document backlog. |

---

## Phase 6 — Analytics & observability

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **IP-060** | Client events | Emit **privacy-safe** events to `console` behind **`import.meta.env.DEV`** or integrate existing analytics stub: `rehearsal_tts_played` (count), `rehearsal_permission_recovery_shown` (reason enum). **Never** log dialogue text. | PR-11 | PR checklist verifies payloads. |
| **IP-061** | Server alignment | Ensure **IP-012** and any new counters follow **hashes-only** user id pattern already used in API. | BASE-SPEC §7.2 | Spot-check `/metrics` + logs. |

---

## Phase 7 — Docs & QA

| ID | Task | Description | Spec refs | Acceptance criteria |
|----|------|-------------|-----------|---------------------|
| **IP-070** | README | Short subsection: **Delete script** (cascade behavior), **rehearsal permissions** (one stream), link capability spec. | — | New developers find behavior in **README**. |
| **IP-071** | Manual test matrix | **Chrome** + **Safari** (or iOS Safari): delete script; rehearsal TTS + toggle; permissions granted path (no repeated blocking); denied path; audio-only. | AC-03–AC-06 | Result noted in PR description. |
| **IP-072** | Regression | **`npm run build`**, **`npm test`** (parser unchanged expected), **`npm run typecheck -ws --if-present`**. | — | CI green. |

---

## Traceability matrix (task → capability spec)

| Tasks | Spec (PR / §) |
|-------|----------------|
| IP-000, IP-010–IP-013, IP-020–IP-032 | PR-01–PR-04, §6 |
| IP-040–IP-044 | PR-05–PR-08, §5 |
| IP-050–IP-054 | PR-09–PR-10, §7 |
| IP-060–IP-061 | PR-11, §5.3 |
| IP-070–IP-072 | AC-01–AC-06 |

---

## Deviations / learnings log

| Date | Topic | Decision | Rationale |
|------|-------|----------|-----------|
| 2026-04-04 | IP-000 | **Cascade (A)** | Prisma `onDelete: Cascade` on `Session` → `Script`; delete removes linked sessions/turns. Confirmation copy in **DeleteScriptDialog** + README. |

---

## Document history

| Version | Date | Summary |
|---------|------|---------|
| 1.0 | 2026-04-04 | Initial implementation tasks for delete + interactive rehearsal + permission UX |

---

*End of implementation tasks.*
