# Promptly — UX & presentation: implementation tasks

**Audience:** Junior developers (with architect-level guidance embedded)  
**Companion documents:**  
- **[`promptly-ux-functional-specification.md`](./promptly-ux-functional-specification.md)** (UX-FR requirements)  
- **[`promptly-experience-design-specification.md`](./promptly-experience-design-specification.md)** (F-SPEC — spacing, screens, roadmap)  

**Version:** 1.0 · **Date:** 2026-04-05  
**Scope:** **`apps/web`** presentation layer unless noted  

---

## How to use this document

1. Read **UX-FR** IDs in [`promptly-ux-functional-specification.md`](./promptly-ux-functional-specification.md) §4–§5.  
2. Use **F-SPEC** [`promptly-experience-design-specification.md`](./promptly-experience-design-specification.md) §2.3 for numeric spacing and §3 for screen notes.  
3. Work phases **in order** where dependencies exist (theme before contrast QA on both themes).  
4. After each phase: **`npm run build -w @promptly/web`** and manual smoke on **mobile width** in browser DevTools.  
5. Check **Verification** before marking a task done.

**Current baseline:** `apps/web/src/design-tokens.css` defaults to **dark** `:root` and flips to **light** via `@media (prefers-color-scheme: light)`. Product requires **light as default** (UX-FR-001–003) — implementation must **invert** this model.

---

## Phase 0 — Baseline and traceability

### Task 0.1 — Create a UX-FR checklist

- [ ] Spreadsheet or markdown table: column A = **UX-FR-###**, column B = **Status** (todo / done / waived).  
- [ ] Include all IDs from UX functional spec §4–§5 that are in scope for your milestone.

**Verification:** Every **P0** item from F-SPEC §5 (touch targets, one primary CTA, light first) is listed.

---

### Task 0.2 — Screenshot reference

- [ ] Open **`docs/Promptly Designs.pdf`** and export or keep side-by-side during Phase 4–5 for **UX-FR-012** pixel comparison.

---

## Phase 1 — Theme: light default (UX-FR-001, UX-FR-002, UX-FR-003)

### Task 1.1 — Refactor CSS variables to light-first

**Files:** `apps/web/src/design-tokens.css`

**Actions:**

- [ ] Set **`:root`** to **light** palette (background, surface, text, muted, primary, focus) — match current values inside the existing `prefers-color-scheme: light` block as the new default.  
- [ ] Move **dark** colors into **`[data-theme="dark"]`** **or** `@media (prefers-color-scheme: dark)` only **after** user opts into “system” — per UX-FR-002, **do not** make OS dark mode alone switch the app to dark without user consent.  
- [ ] Recommended pattern:  
  - Default `:root` = light.  
  - `[data-theme="dark"]` = dark tokens.  
  - Optional `[data-theme="system"]` + small script: if `window.matchMedia('(prefers-color-scheme: dark)').matches` then apply dark class to `<html>`.  
- [ ] Ensure **`theme-color`** in `index.html` meta matches **light** default (UX polish).

**Verification:** First load with **no** saved preference shows **light** UI on both light and dark OS settings until user changes theme.

---

### Task 1.2 — Theme preference persistence

**Files:** `apps/web/src/main.tsx` or new `apps/web/src/theme.ts` + `App.tsx`

**Actions:**

- [ ] Read/write `localStorage` key e.g. `promptly:theme` with values `light` | `dark` | `system`.  
- [ ] On boot, apply `data-theme` on `<html>` or `<body>` before paint if possible (avoid flash: optional inline script in `index.html` — advanced).  
- [ ] Add **Settings** UI **or** minimal **theme control** in header/footer (product call): **Light** / **Dark** / **System**.  
  - If product defers Settings page, a **temporary** theme toggle in the header is acceptable to satisfy UX-FR-002.

**Verification:** UX-FR-001–002 satisfied; QA can test all three modes.

---

## Phase 2 — Spacing system (UX-FR-010, UX-FR-011)

### Task 2.1 — Tokenize F-SPEC §2.3 minimums

**Files:** `design-tokens.css`, optionally `styles.css`

**Actions:**

- [ ] Add semantic tokens, e.g.:  
  - `--page-gutter-mobile: 24px`  
  - `--page-gutter-tablet: 32px`  
  - `--page-gutter-desktop: 48px`  
  - `--section-gap-y: 32px` (use `clamp` or media queries for 40–48px desktop).  
  - `--field-gap-y: 20px`  
  - `--card-padding: 24px` (28–32px at `min-width` breakpoint).  
- [ ] Apply **`--page-gutter-*`** to `.main` horizontal padding (replace single `calc(var(--space) * 1.5)` if needed).  
- [ ] Apply **`--card-padding`** to `.card` with responsive increase.

**Verification:** Measure in DevTools: gutters ≥24px phone; section gaps meet F-SPEC §2.3 table.

---

### Task 2.2 — Per-route layout pass

**Files:** page components under `apps/web/src/pages/*.tsx`

**Actions:**

- [ ] **NewScriptPage** — UX-FR-103: vertical `gap` / `margin` between paste, file upload, submit (F-SPEC §3.1).  
- [ ] **LibraryPage** — UX-FR-110–112: card/list spacing, row gap ≥16px (F-SPEC §3.2).  
- [ ] **ReviewPage** — UX-FR-120–121: ≥40px between major blocks; table `th`/`td` padding (F-SPEC §3.3).  
- [ ] **PracticePage** — UX-FR-132: ≥32px between role block and privacy (F-SPEC §3.4).  
- [ ] **RehearsalPage** — UX-FR-143: padding around line + control band (F-SPEC §3.5).  
- [ ] **LoginPage** — UX-FR-153: `max-width` ~420–480px centered + side margins on large screens (F-SPEC §3.6).

**Verification:** Cross-check with PDF; log gaps for UX-FR-013 pixel pass.

---

## Phase 3 — Accessibility (UX-FR-020–024)

### Task 3.1 — Touch targets

**Files:** `styles.css`, component classes

**Actions:**

- [ ] `.btn`, `.btn-secondary`, nav links used as primary actions: **`min-height: 44px`**, **`min-width: 44px`** where appropriate; adjust padding without breaking layout.  
- [ ] **Practice** role options: ensure entire **label** row is tappable and ≥44px tall (UX-FR-130).

**Verification:** iOS/Android simulator or Chrome device toolbar — tap areas feel comfortable.

---

### Task 3.2 — Contrast (light first, then dark)

**Actions:**

- [ ] Use browser extension or **axe DevTools** on: Login, Library, Rehearsal, Practice — **light** theme.  
- [ ] Fix failing **AA** pairs (text vs background, buttons).  
- [ ] Repeat for **dark** theme after Phase 1.

**Verification:** UX-FR-023 — document residual issues if any, with product waiver.

---

### Task 3.3 — Non-color cues

**Files:** `RehearsalPage.tsx`, `styles.css`

**Actions:**

- [ ] **Your line:** add **text** “Your line” or **border-left** on user line container (UX-FR-022) — not only `.rehearsal-line-user` color.  
- [ ] **Alerts:** ensure warning icon or heading, not yellow-only (review `.alert.warn`).

**Verification:** Grayscale screenshot still distinguishes states.

---

### Task 3.4 — Reduced motion regression

**Actions:**

- [ ] Confirm `prefers-reduced-motion` block in `design-tokens.css` remains; any **new** animations respect it.

---

## Phase 4 — Primary action hierarchy (UX-FR-030)

### Task 4.1 — Audit each screen

**Actions:**

- [ ] **NewScriptPage** — one primary (e.g. **Continue** / **Parse**); demote secondary actions to `btn-secondary` or links (UX-FR-101).  
- [ ] **PracticePage** — single **Start rehearsal** primary; **Back to review** secondary (already close — verify).  
- [ ] **LoginPage** — **Send code** / **Sign in** primary; other actions secondary.  
- [ ] **Library** — one primary per row (UX-FR-112).

**Verification:** Visual scan: only one **filled** primary button per viewport section.

---

## Phase 5 — Loading and empty states (UX-FR-031)

### Task 5.1 — Loading

**Files:** pages that fetch data (`LibraryPage`, `ReviewPage`, `NewScriptPage`, `RehearsalPage`, `PracticePage`, `LoginPage` if needed)

**Actions:**

- [ ] Replace bare “Loading…” with **skeleton** blocks **or** consistent **spinner + message** in the content area where layout would appear.  
- [ ] Ensure **no** empty white main area during load.

---

### Task 5.2 — Library empty state

**Files:** `LibraryPage.tsx`

**Actions:**

- [ ] When `items.length === 0` and not error: show **illustration placeholder** **or** friendly text + **Link** to `/scripts/new` (UX-FR-111).

---

## Phase 6 — Rehearsal-specific (UX-FR-140–142)

### Task 6.1 — Hero line and controls

**Files:** `RehearsalPage.tsx`, `styles.css`

**Actions:**

- [ ] Confirm line `font-size` / `line-height` per F-SPEC §3.5 (slightly increased line-height for readability).  
- [ ] **TTS busy:** ensure `ttsBusy` shows visible **“Reading…”** (or similar) in `rehearsal-meta` or beside line — UX-FR-142.  
- [ ] Control group: consider **sticky** bottom bar on mobile for Pause / Skip (thumb zone) — optional P1.

---

## Phase 7 — Authentication polish (UX-FR-150–152)

### Task 7.1 — LoginPage

**Files:** `LoginPage.tsx`

**Actions:**

- [ ] Optional **“Step 1 of 2”** / **“Step 2 of 2”** text (UX-FR-150).  
- [ ] **Resend cooldown:** client-side timer after resend (60s) + disabled button + **“Resend in 0:45”** (UX-FR-151) — align with API rate limits.  
- [ ] **48h copy** already present — verify visible on both steps if required (UX-FR-152).

---

## Phase 8 — Icons (should — UX-FR-033)

### Task 8.1 — Icon set (P1)

**Actions:**

- [ ] Add lightweight icon approach (e.g. **inline SVGs** or small icon library agreed by team).  
- [ ] Apply to rehearsal bar: mic, pause, skip (as applicable).  
- [ ] **Do not** block P0 on this task.

---

## Phase 9 — Copy pass (UX-FR-032)

### Task 9.1 — Error strings

**Files:** grep `role="alert"`, `setErr`, `throw new Error` user-facing strings in `apps/web/src`

**Actions:**

- [ ] Rewrite harsh messages to **fixable**, calm tone for teens (UX-FR-032).  
- [ ] Run past product or teacher advisor if available.

---

## Phase 10 — QA gate (UX functional spec §7)

### Task 10.1 — Release checklist

- [ ] **§7 item 1:** Light default + dark optional — **pass**.  
- [ ] **§7 item 2:** Spacing sample on 6 flows — **pass** vs F-SPEC §2.3.  
- [ ] **§7 item 3:** A11y — **pass** light-first.  
- [ ] **§7 item 4:** Screen-specific UX-FR for milestone — **pass** or **waived** in writing.

---

## Risks and mitigations

| Risk | Mitigation |
|------|------------|
| **Theme flash** on load | Inline critical theme script or default light in HTML before React. |
| **Breaking contrast** when flipping defaults | Run automated contrast check in CI (optional `pa11y` / axe). |
| **Scope creep** | Ship Phase 1–3 + 4.1 before icons/illustrations. |

---

## Definition of done (UX layer)

- [ ] **UX-FR-001–003**, **010–012**, **020–024**, **030–031** implemented or explicitly waived.  
- [ ] **§5** screen requirements for in-scope routes implemented.  
- [ ] `npm run build -w @promptly/web` green.  
- [ ] PDF vs build notes captured for UX-FR-013 (can be a short `docs/` note or ticket links).  

---

## Appendix A — File map

| Area | Primary files |
|------|----------------|
| Tokens / global CSS | `apps/web/src/design-tokens.css`, `apps/web/src/styles.css` |
| Shell | `apps/web/src/App.tsx`, `apps/web/index.html` |
| Pages | `apps/web/src/pages/*.tsx` |
| Rehearsal | `apps/web/src/pages/RehearsalPage.tsx`, `apps/web/src/lib/rehearsalTts.ts` (loading UX only) |

---

## Appendix B — Suggested implementation order

1. Phase 0  
2. Phase 1 (theme)  
3. Phase 2 (spacing)  
4. Phase 3 (a11y)  
5. Phase 4 + 5 + 6 + 7 (pages and states)  
6. Phase 9 (copy)  
7. Phase 8 (icons) — optional  
8. Phase 10  

---

## Document history

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | 2026-04-05 | Initial backlog from `promptly-ux-functional-specification.md` v1.0 |
