# Promptly — Practice setup flow (functional specification)

**Version:** 1.1  
**Date:** 2026-04-04  
**Status:** Draft for implementation  
**Audience:** Product, design, engineering, compliance  

---

## 0. Non-negotiable: no screens between role selection and rehearsal

**Requirement:** There must be **no** full-screen steps, **no** additional routes under Practice, and **no** modal “wizard” steps **between** the screen where the user **selects their role** and **rehearsal** (`/rehearsal/:sessionId`).

- **Single practice surface before rehearsal:** Scope (when needed), role, stage directions, privacy, and device readiness are **sections on one Practice page** (`/scripts/:id/practice`), not separate navigable screens. Completing that page and succeeding on **Start rehearsal** goes **directly** to rehearsal.
- **Allowed:** Loading states, **inline** validation messages, **inline** permission errors, and browser **system** prompts (mic/camera) on the **same** page — these are not “screens” in the product flow.
- **Not allowed:** Summary, privacy-only, permissions-only, or “confirm” pages after role selection; any **Next** that only advances to another setup screen before rehearsal; multi-step Practice wizards.

---

## 1. Purpose

This document specifies **user-facing and behavioral changes** to the **Practice** journey so that learners (especially **kids and young adults**) reach **rehearsal** with fewer steps, clearer consent and device readiness, and **predictable defaults** for stage directions — with **zero** intermediate product screens after role setup.

It aligns with the existing app routes (`/scripts/:id/practice` → `POST /v1/sessions` → `/rehearsal/:sessionId`) and current session fields (`userCharacterId`, `modality`, `scope`, `readStageDirections` via session storage).

---

## 2. Goals

| Goal | Rationale |
|------|------------|
| **Reduce unnecessary taps** | Each extra screen increases drop-off; young users in particular benefit from shorter paths. |
| **Lead with identity (“your role”)** | Choosing who you play is emotionally central; it should feel like the “start” of practice. |
| **Bundle trust + device readiness** | Privacy acknowledgment and mic/camera checks belong with **commitment to start**, not on a disconnected later step. |
| **Sensible default for stage directions** | Most users want directions read; default **on** avoids confusion and an extra decision. |
| **One primary action to rehearsal** | After the user finishes the **role-selection screen** (same page as privacy, scope if needed, etc.), **Start rehearsal** must **create the session and open rehearsal** with **no** intervening screens or routes. |

### 2.1 Success metrics (suggested)

- **Funnel:** Practice page → session created (conversion).
- **Time to first line:** Practice entry → first rehearsal line visible/playable.
- **Support burden:** Fewer questions about “where is my role?” or “why didn’t mic work?”
- **Qualitative:** Moderated tests with 10–14 and 15–22 age bands on comprehension of privacy text and permission prompts.

---

## 3. Personas & design principles

- **Young learner (approx. 10–14):** Needs **short copy**, clear **visual hierarchy**, and **forgiving** errors (permissions denied → plain-language recovery).
- **Older teen / young adult (approx. 15–22):** Expects **speed** and **control**; still benefits from **transparent** data use.
- **Cross-cutting:** **Progressive disclosure** — show script **scope trimming** only when the script **requires** it (see §6).

**Principles:** one primary button per screen, **no duplicate “confirm what you already chose”** unless legally required, and **accessibility** (labels, focus order, checkbox/radio semantics).

---

## 4. Current state (as-is) — reference

Implemented in `PracticePage` (conceptual flow):

1. **Scope** — If the script is over the per-session page limit, user sets element range; otherwise a light message that the full script is used.
2. **Your role** — Radio list of characters; **Next** goes to summary.
3. **Ready (summary)** — Recap of script title, role, scope; **optional** checkbox “Read stage directions aloud…” (currently **off** by default); **Continue to permissions**.
4. **Privacy** — Checkbox “I understand”; **Start rehearsal** triggers `getUserMedia` (camera preferred, fallback audio-only) and `POST` session, then navigates to rehearsal.

**Pain points addressed by this spec:** too many steps; privacy/permissions disconnected from role choice; stage directions default off; extra summary screen.

---

## 5. Target state (to-be) — summary

| Area | Change |
|------|--------|
| **Entry from “Practice”** | Landing content **prioritizes “Your role”** (see §6 for scope placement). |
| **Privacy** | Shown **on the same screen** as role selection (same step), not a separate step after summary. |
| **Camera & microphone** | **Checked in the same step** as role + privacy (request or verify permissions before starting rehearsal). |
| **Stage directions** | **Default: read aloud = on**; control **lives on the role/setup screen**; treat as **selected unless product explicitly adds an opt-out** (see §7). |
| **Navigation** | From the **role-selection / practice setup** surface, **one** successful primary action **creates the session and navigates directly to rehearsal**. **No** Summary, Privacy, or permissions **screens** in between — those concerns are **on the same page** as role selection. |

---

## 6. Screen: Practice setup (single screen before rehearsal)

### 6.1 Screen identity

- **Route:** `/scripts/:id/practice` (unchanged). This is the **only** app screen between **Practice entry** and **rehearsal**; there are **no** other Practice sub-routes or step-based URLs.
- **Working title:** “Practice” with a subheading **“Your role”** (or a single H1 that combines intent, e.g. “Who are you playing?” — **copy is a design decision**).

### 6.2 Order of blocks (top → bottom)

1. **Optional alert** (existing): voice casting / review link when `needsVoiceCast` — keep if still product-relevant.
2. **Scope (conditional)**  
   - **If** the script fits within `MAX_PAGES_SESSION` without trimming: **omit** the scope block or show a single line: “Using the full script (~N pages).”  
   - **If** trimming **is** required: show **Scope** controls **above** role selection on **this same page** (not a separate step). User cannot proceed if selected range is invalid (same rules as today).
3. **Your role** (required): radio list — unchanged logic: exactly one character must be selected.
4. **Read stage directions aloud during rehearsal**  
   - **Default:** **checked (on)**.  
   - **Placement:** same screen as role (below role list, above or beside privacy — design choice).  
   - **Product decision captured in this spec:** This option is **on by default** and **presented on setup**; if the product owner wants it **always on with no toggle**, hide the control and **always** persist `"1"` for `promptly:readStageDirections:{sessionId}` (see §8).
5. **Privacy**  
   - Short explanation of how practice recordings are used (existing intent; replace placeholder policy link when available).  
   - **Required** checkbox: user must acknowledge before starting.
6. **Device access (camera & microphone)**  
   - **Intent:** User understands the browser may prompt; show **status** after check: e.g. mic OK / camera OK / audio-only fallback (mirror current `onPrivacyContinue` behavior).  
   - **Behavior:** On primary **Next**, the app **requests** `getUserMedia` per existing rules (video+audio → fallback audio-only → error if mic unavailable). This may occur **before** or **as part of** `POST` session; **order must preserve** current modality selection (`audio_video` vs `audio_only`).  
   - **Optional enhancement:** Lightweight “Test mic” or permission snapshot copy (`permHint`) on this screen — **reuse** existing permission snapshot when useful.

### 6.3 Primary actions

- **Primary button** (label e.g. **“Start rehearsal”** or **“Next”** — recommend **“Start rehearsal”** for clarity):  
  - Disabled until: role selected, privacy checked, scope valid (if shown), and any gating for parent consent (`VITE_REQUIRE_PARENT_CONSENT`) satisfied.  
  - On success: **create session**, **persist read-stage-directions flag**, **navigate to** `/rehearsal/:sessionId`.  
- **Secondary:** Back to **script review** (existing link), Library — unchanged where still needed.

### 6.4 Removed or merged steps (mandatory)

The following **must not** exist as **separate screens** after the user has selected their role or at any point **between** role selection and rehearsal:

- **Summary / Ready** — removed as a navigable step; optional one-line recap **on the practice page only** if needed.
- **Privacy** — removed as a separate step; merged into §6.2 **on the same screen** as role.
- **Permissions / camera-mic** — removed as a separate step; merged into §6.2; browser prompts may still appear **without** changing app routes.

**Resulting rule:** The user never taps **Next** or **Continue** to land on **another Promptly screen** before rehearsal — only **Start rehearsal** (or equivalent) transitions to `/rehearsal/:sessionId` after successful session creation.

---

## 7. Stage directions — default and product options

| Option | UX | Engineering note |
|--------|----|------------------|
| **A — Default on, user can turn off** | Checkbox on setup screen, **default checked**. Rehearsal page may keep or drop duplicate toggle (avoid two sources of truth; prefer **one**). | Session storage key unchanged; initial value `true`. |
| **B — Always on (no toggle)** | No checkbox; copy: “Stage directions are read aloud during rehearsal.” | Always write `"1"`; remove or hide rehearsal UI toggle. |

**This spec assumes Option A** unless product explicitly chooses B; **default is always on** in both cases.

---

## 8. Data & session behavior

- **Session create payload:** Unchanged fields: `scriptId`, `userCharacterId`, `modality`, `scope` (`elementStartIndex`, `elementEndIndex`).
- **Read stage directions:** Continue storing `promptly:readStageDirections:{sessionId}` in `sessionStorage` as today; **default to `"1"`** when the session is created from the new flow.
- **Rehearsal page:** Must read the same key; if rehearsal UI still allows toggling, ensure it **syncs** with session storage (current pattern in `RehearsalPage`).

---

## 9. Edge cases & errors

| Scenario | Expected behavior |
|----------|-------------------|
| Mic denied | Clear message; block rehearsal if capture is required (current behavior). |
| Camera denied, mic OK | **Audio-only** session; user informed on setup screen. |
| Parent consent required | Block with existing message; no session create. |
| Script load failure | Error state; no partial session. |
| Single-character script | Still show role selection **or** auto-select that character with clear label — **open**: auto-select reduces taps but may reduce explicit commitment; product to decide. |

---

## 10. Non-goals (this release)

- Changing **rehearsal line-by-line** UX beyond what’s needed for the moved/hidden stage-directions control.
- Replacing **server-side** session or script models (unless implementation discovers a required API tweak — none anticipated).
- Full **privacy policy** legal review — **content** may remain placeholder until legal supplies URL/text.

---

## 11. Acceptance criteria (high level)

1. Tapping **Practice** from library/review opens `/scripts/:id/practice` where **role selection is visible without** completing a prior **scope-only** step **unless** scope is required for over-limit scripts (then scope appears **on the same page** above role).  
2. **Privacy** acknowledgment and **camera/microphone** readiness (including browser prompt path) occur **on the practice setup screen**; the user **never** navigates to a separate **Privacy**, **Summary**, or **Permissions** screen after choosing their role.  
3. **Read stage directions aloud** defaults to **on** at setup; persisted for the new session.  
4. From the practice setup screen, **one** successful **Start rehearsal** (or equivalent) **creates the session and navigates to rehearsal** — **no** intermediate Promptly screens or routes. **Count of routes between `/scripts/:id/practice` and `/rehearsal/:sessionId`:** **one** navigation (into rehearsal), not a chain of setup pages.  
5. Existing **analytics** hooks (`devPracticePermissionRecovery`, etc.) remain or are **intentionally** updated with migration notes if event names change.

---

## 12. Flow diagram (target)

```mermaid
flowchart TD
  A[User taps Practice] --> B["/scripts/:id/practice — single setup screen"]
  B --> C{Script over page limit?}
  C -->|Yes| D[Scope section on same screen]
  C -->|No| E[Full script implied — same screen]
  D --> F[Role + stage directions + privacy + device — same screen]
  E --> F
  F --> G[Start rehearsal]
  G --> H{Permissions + consent OK?}
  H -->|No| I[Stay on same screen — inline error]
  H -->|Yes| J[POST session]
  J --> K["/rehearsal/:sessionId — no screens in between"]
```

**Note:** There is **no** node between **G → J → K** that represents another **Promptly page**; failure loops back to **B** with **I** inline only.

---

## 13. Open questions for product / legal

1. **Scope-first vs role-first when both matter:** This spec places **scope above role on one page** when trimming is required. Any requirement to **always** pick role first regardless of script length? (Either way, **no** extra **screens** before rehearsal — only section order on the **same** page.)  
2. **Duplicate “stage directions” toggle on rehearsal:** Keep for power users or remove to match “set once at setup”?  
3. **Kids’ privacy:** Confirm checkbox copy and **parent consent** flow still meet policy when merged with role screen.

---

## 14. Document history

| Version | Date | Author | Notes |
|---------|------|--------|-------|
| 1.0 | 2026-04-04 | PM/BA draft | Initial functional spec from UX requirements |
| 1.1 | 2026-04-04 | PM/BA draft | Explicit rule: no screens between role-selection setup and rehearsal |
