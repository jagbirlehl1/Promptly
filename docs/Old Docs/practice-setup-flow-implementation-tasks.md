# Promptly — Practice setup flow: implementation tasks

**Audience:** Junior developers (with senior-architect guidance baked in)  
**Companion document:** [practice-setup-flow-functional-spec.md](./practice-setup-flow-functional-spec.md) (v1.1)  
**Version:** 1.0 · **Date:** 2026-04-04  
**Status:** Ready for backlog refinement  

---

## How to use this document

1. Read the **functional spec** end-to-end first — especially **§0** (no screens between role setup and rehearsal) and **§6** (single-page layout).  
2. Work tasks **in order** within each phase unless a task explicitly says “parallel.”  
3. After each **task group**, run **`npm run build -w @promptly/web`** (and tests if present). Do not accumulate a large diff without compiling.  
4. Check off **Verification** items before marking a task done.

**Primary code target:** `apps/web/src/pages/PracticePage.tsx` (today: multi-step wizard via `step` state: `scope` → `character` → `summary` → `privacy`).

---

## Executive summary (for the implementer)

| Today | Target |
|-------|--------|
| Four logical steps / screens driven by `step` | **One** scrollable **Practice** view on `/scripts/:id/practice` |
| User often starts on **Scope** | **Role** is the main focus; **Scope** appears **on the same page** only when `needsTrim` is true |
| Summary + Privacy are separate steps | **Removed** — content merged into the single page |
| `readStageDirections` defaults to `false` | Defaults to **`true`** (spec §7 Option A) |
| `getPermissionSnapshot` only when `step === "privacy"` | Run when the page is ready (so hints show **before** “Start rehearsal”) |

**API contract:** Unchanged — still `postSession({ scriptId, userCharacterId, modality, scope })` and `sessionStorage` key `promptly:readStageDirections:{sessionId}`.

---

## Phase 0 — Baseline and guardrails

### Task 0.1 — Confirm current behavior

- [ ] From **Library** and **Review**, open **Practice** and record the current step order (screenshots optional).  
- [ ] Confirm `POST /v1/sessions` succeeds in dev (Vite proxy / API running).  
- [ ] Skim `PracticePage.tsx` and note every `setStep` call — these are **removal candidates**.

**Verification:** You can describe the as-is flow in one sentence matching functional spec **§4**.

---

### Task 0.2 — Branch and scope control

- [ ] Create a feature branch (team convention, e.g. `feature/practice-single-screen-setup`).  
- [ ] Do **not** add new routes under `/scripts/:id/...` for Practice sub-steps — spec **§0** forbids it.

---

## Phase 1 — Refactor `PracticePage` to a single-screen flow

### Task 1.1 — Remove the multi-step `Step` state machine

**Goal:** Delete the wizard pattern (`type Step = "scope" | "character" | "summary" | "privacy"` and `useState<Step>`).

**Actions:**

- [ ] Remove `step` state and all `setStep(...)` usage.  
- [ ] Remove conditional rendering blocks `{step === "scope" && ...}`, `{step === "character" && ...}`, etc.  
- [ ] Replace with **one** main fragment (or `<div>`) that renders **all sections** for the loaded script, in the order required by functional spec **§6.2** (see Task 1.2).

**Dependencies:** Task 0.1 complete.

**Verification:** The page still loads the script; no TypeScript errors; **no** intermediate routes appear in the address bar when using Practice (URL stays `/scripts/:id/practice` until rehearsal).

---

### Task 1.2 — Layout: section order and visibility

Implement **vertical order** on a **single** page (functional spec **§6.2**):

| Order | Section | Visibility |
|------:|---------|------------|
| 1 | Optional: `needsVoiceCast` alert + link to review `#voices` | If `needsVoiceCast` |
| 2 | **Scope** | If `needsTrim` — show start/end element inputs and validation. If **not** `needsTrim`, show a **single muted line** (e.g. “Using the full script (~N pages)”) per spec |
| 3 | **Your role** — fieldset + radio list | Always (when `model` loaded) |
| 4 | **Read stage directions** — checkbox, **default checked** | Always (Option A) |
| 5 | **Privacy** — copy + required checkbox | Always |
| 6 | **Device** — short copy that browser may prompt; optional `permHint` | Always (see Task 1.4) |

**Actions:**

- [ ] Move **Scope** UI out of a “first step only” gate — it is **either** inline when `needsTrim` **or** one line when not.  
- [ ] Ensure **role** is visible **without** scrolling past an empty first step — if `needsTrim` is false, the first substantive block should be **Your role** (after optional voice banner).  
- [ ] Remove the **Summary / Ready** screen entirely. If product wants a recap, add **optional** one-line muted text (e.g. script title + scope range) **on this same page** — not a separate step.

**Verification:** Manual walkthrough: Practice → fill fields → **Start rehearsal** → rehearsal. **Zero** extra Promptly pages in between.

---

### Task 1.3 — Default `readStageDirections` to `true`

**Actions:**

- [ ] Change `useState(false)` to `useState(true)` for `readStageDirections`.  
- [ ] Ensure `startSession` / `sessionStorage.setItem(..., readStageDirections ? "1" : "0")` still runs — new sessions should default to `"1"` when the user leaves the checkbox checked.

**Verification:** Create a new session without touching the checkbox — in DevTools → Application → Session Storage, key `promptly:readStageDirections:<sessionId>` is `"1"`.

---

### Task 1.4 — Permission hint (`permHint`) on the main screen

**Today:** `useEffect` runs `getPermissionSnapshot()` only when `step === "privacy"`.

**Actions:**

- [ ] Run the same logic when the practice page has finished loading the script (e.g. depend on `!loading && model` instead of `step`).  
- [ ] Keep messages user-friendly for kids (short sentences).

**Verification:** Open Practice — hint can appear **before** clicking Start rehearsal (if permissions API returns useful state).

---

### Task 1.5 — Primary action: single “Start rehearsal” button

**Goal:** One button that performs the former **`onPrivacyContinue`** pipeline: consent check → `getUserMedia` (with audio-only fallback) → `startSession(modality)` → `navigate` to `/rehearsal/:sessionId`.

**Actions:**

- [ ] Remove buttons: **Next: your role**, **Next: summary**, **Continue to permissions**.  
- [ ] Keep **one** primary button labeled per spec (**“Start rehearsal”** recommended).  
- [ ] Disable it until:  
  - `userCharacterId` selected  
  - `privacyOk` true  
  - if `needsTrim`: scope valid (`scopePages <= MAX_PAGES_SESSION`)  
  - if `REQUIRE_CONSENT` blocks — keep existing consent block behavior (no session create)  
- [ ] Wire the button to the existing async flow (refactor `onPrivacyContinue` name if misleading — e.g. `onStartRehearsal`).

**Edge cases (functional spec §9):**

- [ ] Camera denied → audio-only + `devPracticePermissionRecovery("camera_denied")` — unchanged intent.  
- [ ] Mic denied → inline error; **no** navigation.  
- [ ] Clear **inline** error state when user retries (do not navigate away).

**Verification:** Button never navigates to another **Promptly** route except rehearsal on success.

---

### Task 1.6 — Secondary navigation

**Actions:**

- [ ] Keep **Back to review** (`Link` to `/scripts/:id/review`) and **Library** as appropriate.  
- [ ] Remove **Back** buttons that only moved between wizard steps (`scope` ↔ `character` ↔ `summary` ↔ `privacy`).  
- [ ] If scope is on the same page as role, **no** “Back” is needed for scope alone — user adjusts inputs inline.

---

### Task 1.7 — Accessibility

**Actions:**

- [ ] Preserve **one `h1`** (page title) and logical heading order (`h2` for major sections: e.g. Scope, Your role, Privacy).  
- [ ] Associate checkbox labels correctly (`<label>` wrapping or `htmlFor`).  
- [ ] Primary button is focusable and disabled state is announced (avoid relying only on color).  
- [ ] Error messages use `role="alert"` where appropriate (existing pattern).

**Verification:** Tab through the page — focus order matches visual order.

---

### Task 1.8 — Copy and placeholders

**Actions:**

- [ ] Privacy policy remains placeholder until legal provides URL — align with functional spec **§10**.  
- [ ] Shorten dense paragraphs if needed for younger users (coordinate with design/product if unsure).

---

## Phase 2 — `RehearsalPage` alignment (optional but recommended)

Functional spec **§7** and **§8**: avoid **two sources of truth** for “read stage directions.”

### Task 2.1 — Reconcile rehearsal toggle

**Pick one (get product confirmation if unclear):**

| Option | Work |
|--------|------|
| **A** | Keep rehearsal checkbox; it updates `sessionStorage` (already does) — **document** that Practice sets default and rehearsal can override. |
| **B** | Remove rehearsal checkbox; read-aloud only from Practice — simpler mental model. |

- [ ] Implement chosen option.  
- [ ] If removing UI, ensure `readStageDirections` state still initializes from `sessionStorage` on load.

**Verification:** Toggling (if kept) does not desync storage and TTS behavior.

---

## Phase 3 — Analytics and observability

### Task 3.1 — Preserve or update dev analytics

**Actions:**

- [ ] Confirm `devPracticePermissionRecovery` still fires for `camera_denied` / `mic_denied` on the same code paths.  
- [ ] If event names or funnel steps change, add a one-line comment in `rehearsalAnalyticsDev.ts` or team analytics doc.

**Verification:** Simulate camera deny in browser settings — event still logged in dev.

---

## Phase 4 — Testing and quality gates

### Task 4.1 — Automated checks

- [ ] `npm run build -w @promptly/web` passes.  
- [ ] If the repo has ESLint for `apps/web`, run it — fix new issues in touched files.  
- [ ] Add or update **unit/integration tests** only if the project already tests pages (search for `PracticePage` / React Testing Library). If none, skip and rely on manual QA.

---

### Task 4.2 — Manual QA checklist (junior-friendly)

Use a **short** script and a **long** script (over `MAX_PAGES_SESSION` pages) if available.

| # | Case | Expected |
|---|------|----------|
| 1 | Short script, Practice | Scope is one line or minimal; **role** visible early; **Start rehearsal** works |
| 2 | Long script | Scope inputs visible **above** role; **Start rehearsal** disabled when range invalid |
| 3 | New session | Stage directions default **on** in UI and storage |
| 4 | Privacy unchecked | **Start rehearsal** disabled |
| 5 | Camera blocked, mic allowed | Audio-only session; user sees appropriate feedback |
| 6 | Mic blocked | Error on same page; **no** rehearsal navigation |
| 7 | `VITE_REQUIRE_PARENT_CONSENT=true` (if used) | Consent block; no session |

---

## Phase 5 — Documentation handoff

### Task 5.1 — Update internal docs (only if your team requires)

- [ ] If [dev-server-restart-after-changes.md](./dev-server-restart-after-changes.md) or implementation-tasks index exists, add a pointer to this flow — **do not** duplicate the functional spec.

---

## Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Large `PracticePage.tsx` after merge | Extract presentational subcomponents (`PracticeScopeSection`, `PracticeRoleSection`, …) **only if** readability suffers — avoid premature abstraction. |
| Permission APIs differ by browser | Keep existing fallback chain; test Chrome + Safari at minimum. |
| Users miss long scripts’ scope | When `needsTrim`, consider a brief inline warning if range exceeds max — reuse existing copy. |

---

## Definition of done

- [ ] Functional spec **§0**, **§6**, **§11** acceptance criteria satisfied.  
- [ ] No new routes between Practice and rehearsal.  
- [ ] Build green; manual QA checklist completed.  
- [ ] Code reviewed (focus: state removal, no dead `setStep`, a11y).  

---

## Appendix A — Files likely touched

| File | Change |
|------|--------|
| `apps/web/src/pages/PracticePage.tsx` | Main refactor |
| `apps/web/src/pages/RehearsalPage.tsx` | Optional: stage-directions toggle per Phase 2 |
| `apps/web/src/lib/rehearsalAnalyticsDev.ts` | Only if analytics signatures change |

**Out of scope:** `openapi.yaml`, API session schema — unless you discover a bug (spec says unchanged).

---

## Appendix B — Key functions to preserve (behavior)

- `startSession(modality)` — must still call `postSession` with correct `scope`.  
- `getUserMedia` sequence — video+audio → stop tracks → on failure audio-only → on failure show mic error.  
- `sessionStorage` keys: `promptly:lastSessionId`, `promptly:readStageDirections:{sessionId}`.

---

## Appendix C — Suggested implementation order (summary)

1. Phase 0  
2. Task 1.1 → 1.2 → 1.3 → 1.4 → 1.5 → 1.6 → 1.7 → 1.8  
3. Phase 2 (optional)  
4. Phase 3–4  
5. Phase 5  

---

## Document history

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | 2026-04-04 | Initial implementation backlog from functional spec v1.1 |
