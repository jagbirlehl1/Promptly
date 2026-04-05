# Promptly — Experience design specification

**Version:** 1.1  
**Date:** 2026-04-05  
**Role:** Experience / product design (kids & young adults, interactive learning)  
**Sources:**  
- Visual reference: **`docs/Promptly Designs.pdf`** (annotated screens; see §0)  
- Functional context: **`docs/Base functional and technical docs/Promptly-base-functional-spec.md`**  

---

## 0. How this document uses the PDF

The file **`Promptly Designs.pdf`** is treated as the **primary visual reference** for the current UI direction. Extracted captions indicate **six logical screen groups** (upload, library, review ×2, practice setup, rehearsal, authentication ×2).  

**Limitation:** This specification was written with access to **text/caption layers** from the PDF, not high-resolution pixel inspection. Designers should **validate** every recommendation against the actual screenshots in the PDF and adjust spacing, color, and type to match brand decisions.

**PDF vs build — spacing intent:** The PDF layouts imply **generous use of canvas** (lots of unused area). The implementation should **not** compress content to the top-left. Treat whitespace as a **first-class requirement**: use **ample vertical and horizontal spacing** so screens feel calm and readable for younger users (see **§2.3**).

**PDF screen map (for traceability)**

| PDF ref | Described content |
|--------|-------------------|
| §1 of 6 | Upload a new script |
| §2 of 6 | View uploaded scripts (library) |
| §3 of 6 | Review script + parsing adjustments (full + bottom continuation) |
| §4 of 6 | Choose character + privacy before rehearsal |
| §5 of 6 | Rehearse lines |
| §6 of 6 | Sign in + 6-digit code entry |

---

## 1. Audience and design goals

| Audience | Design implication |
|----------|-------------------|
| **Ages ~10–25** | Large tap targets, short sentences, low cognitive load, no shame language in errors. |
| **Mixed devices** | Mobile-first; rehearsal must work one-handed where possible. |
| **Trust** | Privacy, camera/mic, and deletion are **visible** and **plain** (aligned with base functional spec §10, §6). |

**North-star qualities (from functional spec + best practice):**

- **Clarity first** — one obvious primary action per step.  
- **Calm density** — breathing room; rehearsal is distraction-free.  
- **Accessible by default** — contrast, focus, labels; don’t rely on color alone.  
- **Purposeful motion** — respect `prefers-reduced-motion` (already partially tokenized in code).  
- **Warm, coach-like voice** — supportive, specific, never judgmental.

---

## 2. Evaluation of the current design system (implementation audit)

The live app uses **`design-tokens.css`** + **`styles.css`** (DM Sans; historically dark-first with a light `prefers-color-scheme` override). **Product decision (v1.1):** **Default theme = light** for all first-time and returning users unless they explicitly choose dark or system (see **§6.1**). Implementation should align tokens so **light is the baseline**, with dark as optional.

### 2.1 Strengths

| Area | Observation |
|------|--------------|
| **Typography** | DM Sans is readable and modern; suitable for UI + body. |
| **Color** | Semantic tokens (`--color-primary`, `--color-surface`, `--color-focus`) support consistency and theming. |
| **Focus** | `.input:focus-visible` uses outline + accent — good baseline for keyboard users. |
| **Reduced motion** | Global `prefers-reduced-motion` rule exists — aligns with functional spec. |
| **Rehearsal hierarchy** | `.rehearsal-line` scaled above meta text — supports “current line is the hero” (functional journey §9.2). |
| **Components** | Cards, alerts, stack layout — predictable structure for iterative polish. |

### 2.2 Gaps (system-wide)

| Gap | Risk | Recommendation |
|-----|------|----------------|
| **Primary vs secondary** | Several screens compete for attention (multiple full-width actions). | Establish **one** primary CTA per viewport; demote others to `btn-secondary` or text links. |
| **Touch targets** | Default `btn` padding may be below **44×44px** on some breakpoints. | Enforce **min height 44px** for primary/secondary actions on touch; increase spacing between stacked buttons. |
| **Light mode** | **Light is the default** (§6.1); dark is secondary. | Design and QA **light first**; then verify dark for WCAG **AA** on rehearsal text vs background. |
| **Iconography** | Functional spec calls for simple stroke icons; UI is text-heavy. | Add **consistent** icon set for mic, camera, skip, pause, “your line” (see §6). |
| **Empty & loading** | Spec asks for skeletons and honesty (FR-071 spirit). | Replace silent waits with **skeletons** or explicit “Loading script…” patterns everywhere. |
| **Brand** | Wordmark is text-only “Promptly” in header. | Optional: introduce **wordmark + mark** per spec §1 for install surface and header. |

### 2.3 Spacing & layout density (PDF vs build)

The PDF references show **substantial empty space** around content blocks. The build must **match that generosity**, not tighten layouts to save pixels.

| Token / area | Specification |
|--------------|----------------|
| **Page gutter (horizontal)** | Minimum **24px** on narrow phones; **32px** on larger phones; **40–48px** on tablet/desktop. Content should never touch the viewport edge. |
| **Main content max width** | Keep a readable measure (e.g. **960px** max) but **do not** shrink outer margins—use the side real estate as **padding**, not unused flex gap by accident. |
| **Vertical rhythm — between major sections** | Minimum **32px** between distinct sections (e.g. title block → card); prefer **40–48px** on desktop. |
| **Vertical rhythm — within forms** | Minimum **20–24px** between labeled fields; **16px** minimum between related lines (helper + input). |
| **Card / panel padding** | Minimum **24px** all sides; prefer **28–32px** on tablet/desktop for primary cards (upload, practice, login). |
| **Stacked buttons** | Minimum **12px** gap; prefer **16px** when full-width on mobile. |
| **Lists & tables (review)** | **Extra row padding** (e.g. **12–16px** vertical per cell) vs dense data tables; maintain **horizontal breathing room** in first/last columns. |
| **Rehearsal** | Preserve **large vertical margin** above and below the hero line; controls sit in a **clear band** with padding from screen edges (thumb zone + whitespace). |

**Build QA:** During the PDF-to-build pixel pass, compare **padding and gap** side-by-side; file defects when the live UI is **noticeably tighter** than the PDF without a documented exception.

---

## 3. Screen-by-screen recommendations

Recommendations are **pointed** and **actionable** for design and front-end. They assume alignment with **`Promptly Designs.pdf`** for layout; where the PDF and the live app differ, **prioritize the functional spec** for behavior and **the PDF** for visual intent until a single source of truth is merged. Apply **§2.3** spacing minimums on every screen.

---

### 3.1 Screen: Upload new script (PDF §1 of 6)

**Functional intent:** Script-first workflow; 5–10 page scope; clarity on paste vs file (FR-001, FR-007).

| Evaluate | Recommendation |
|----------|------------------|
| **Primary action** | Make **one** path the hero (e.g. “Paste script” *or* “Upload file”) with the other secondary; if both are equal, use **segmented control** or tabs with equal visual weight but **one** default for first-time users. |
| **Length anxiety** | Surface **estimated pages / read time** *before* parse completes where possible, or immediately after with a calm banner (FR-007, FR-008). |
| **Errors** | Parsing errors should sound **fixable** (“We couldn’t read this PDF — try .txt or paste”) — avoid blame. |
| **Youth UX** | Add a **single line** of reassurance: “English works best” (FR-061) without scary legal tone. |
| **Whitespace** | Separate **paste area**, **file control**, and **primary submit** with **§2.3** vertical gaps so the screen never feels cramped. |

---

### 3.2 Screen: Library — my scripts (PDF §2 of 6)

**Functional intent:** Library items for reuse; clear titles and entry points to practice/review.

| Evaluate | Recommendation |
|----------|------------------|
| **Scannability** | Use **card layout** or **list with clear title + date**; avoid dense tables on mobile. |
| **Actions** | Limit to **one** primary per row (e.g. **Continue** or **Practice**); move delete/rename to overflow menu if needed. |
| **Empty state** | Friendly illustration or short message + **Upload script** CTA — never a blank screen. |
| **Badges** | e.g. “Set voices” — use **pill** pattern with sufficient contrast; don’t rely on pink/red alone (see WCAG). |
| **Whitespace** | **Card spacing** between script rows at least **16px** margin bottom; page **horizontal gutter** per §2.3 so list doesn’t feel edge-to-edge. |

---

### 3.3 Screen: Review script — parsing & corrections (PDF §3 of 6, two parts)

**Functional intent:** Manual correction of character tags; trust in parsing (FR-005, FR-006).

| Evaluate | Recommendation |
|----------|------------------|
| **Table density** | Review tables are cognitively heavy for younger users. **Zebra striping**, **sticky header**, and **row tap targets** for edit affordances. |
| **Hierarchy** | Split “top” and “bottom” sections in the PDF suggest **long scroll** — add **section subheads** (“Characters”, “Line-by-line”) and optional **jump links** on desktop. |
| **Correction feedback** | Success: subtle toast “Saved” — not modal. Failure: inline, not alert wall. |
| **Play title / voices** | If voice casting is present, use **progressive disclosure**: collapsed “Advanced: voices” vs always expanded. |
| **Whitespace** | Between **Characters** block and **Line-by-line** block, use **≥40px** vertical separation; table **cell padding** per §2.3. |

---

### 3.4 Screen: Practice setup — role + privacy + device (PDF §4 of 6)

**Functional intent:** Character selection (FR-010–FR-013); privacy + permissions (spec §6, §10); calm before rehearsal.

| Evaluate | Recommendation |
|----------|------------------|
| **Role selection** | Radios should read as **large selectable cards** (thumb-friendly), not tiny bullets — especially on phones. |
| **Privacy** | Short **3–4 bullet** trust summary + single checkbox; link to full policy as **text link**, not competing button. |
| **Mic/camera** | Pair **plain-language** line (“We’ll ask once…”) with **status** when denied (functional spec UX note). |
| **Primary CTA** | Single **Start rehearsal** — full width on mobile; avoid stacking with equal-weight buttons above the fold. |
| **Whitespace** | **Role cards** need internal padding (**≥16px**) and **gap ≥12px** between cards; separate privacy block from role block with **≥32px**. |

*Note:* The live app may have merged steps vs the PDF; keep **one screen = one mental model** regardless.

---

### 3.5 Screen: Rehearsal (PDF §5 of 6)

**Functional intent:** Immersive read-through (§9.2); user line vs AI line; pause, skip, again (FR-020–FR-025).

| Evaluate | Recommendation |
|----------|------------------|
| **Line as hero** | Current CSS elevates line size — **good**. Increase **line-height** slightly for dyslexia-friendly reading on long lines. |
| **Speaker label** | Keep **muted** but ensure **4.5:1** vs background in both themes. |
| **Controls** | **Pause / Again / Skip / Exit** — group by frequency; **Pause** largest or **thumb-zone** bottom on mobile. |
| **“Your line”** | If not visually distinct enough, add **left border** or **badge** “Your line” — not only color (accessibility). |
| **Stage directions** | Toggle “Read stage directions aloud” — **on** should be the clear default; label should fit on one line on small screens. |
| **TTS / loading** | When partner audio is loading, show **non-blocking** indicator (“Reading…”) — functional spec “honesty”. |
| **Whitespace** | **Center column** with comfortable side margins; line block **min 48px** vertical padding from bar and from controls (§2.3). |

---

### 3.6 Screens: Authentication — email + 6-digit code (PDF §6 of 6)

**Functional intent:** Passwordless login; low friction; clear errors (email OTP spec).

| Evaluate | Recommendation |
|----------|------------------|
| **Step clarity** | “Step 1 of 2” optional — helps anxious users; keep **non-technical** language. |
| **Code field** | Large **digit spacing** (already partially in app) — **centered** field reads as “code entry” like banking apps. |
| **Resend** | **Cooldown** visible (“Resend in 0:45”) to prevent spam-tapping and confusion. |
| **48h session** | One-line **under** primary CTA: “You stay signed in for 48 hours on this device.” |
| **Whitespace** | Form **narrow column** (max ~420–480px) **centered** with **large** side margins on desktop; vertical space between email step and code step **≥32px**. |

---

## 4. Cross-cutting visual design principles (checklist)

| Principle | Promptly application |
|-----------|------------------------|
| **Visual hierarchy** | H1 page title → H2 sections → body; rehearsal inverts: line > speaker > chrome. |
| **Consistency** | Same radius (`--radius`), spacing scale (`--space`), button classes across flows; **default to light theme** (§6.1). |
| **Whitespace** | Follow **§2.3** minimums; PDF layouts are the benchmark for **generous** vertical and horizontal spacing. |
| **Feedback** | Loading, success, error — always **visible**; never silent failure on submit. |
| **Affordance** | Links look like links; buttons like buttons; disabled state **not** only gray text (add icon or “(disabled)”). |
| **Inclusivity** | Font scaling: avoid `max-height` traps on modals; test **200% zoom**. |
| **Delight (restrained)** | Subtle transition on line change — only if motion not reduced. |

---

## 5. Priority roadmap (suggested)

| Priority | Item |
|----------|------|
| **P0** | Touch targets ≥44px; WCAG AA on rehearsal + buttons (**light first**, then dark variant). |
| **P0** | One primary CTA per step on upload, practice, login. |
| **P1** | Empty states (library, scripts list); skeletons for parse/load. |
| **P1** | Icon set for mic/camera/pause/skip; rehearsal control grouping. |
| **P2** | Illustrations for empty states; optional wordmark/mark in header. |
| **P2** | Micro-animations for line advance (respect reduced motion). |

---

## 6. Decisions and remaining open items

### 6.1 Resolved — theme default

| Decision | Choice | Notes |
|----------|--------|--------|
| **Default color theme** | **Light** | First paint and all “unset” states should use **light** backgrounds and dark text. Offer **dark mode** as an explicit choice (e.g. settings toggle) and/or respect **system** preference **after** the user opts in to “System” — do **not** default new users to dark based on OS alone unless product later revisits this. |
| **Design files & QA** | Light-first | Specs, Figma frames, and accessibility reviews should **lead with light**; dark is a required variant, not the primary sketch path. |

### 6.2 Resolved — PDF vs build (spacing)

| Decision | Choice | Notes |
|----------|--------|--------|
| **Layout vs PDF** | **Match PDF generosity** | When the build looks denser than **`Promptly Designs.pdf`**, treat it as a **defect** unless intentionally documented. |
| **Spacing rules** | **§2.3** | All screens use the **minimum** vertical and horizontal spacing in §2.3; screen sections §3.1–§3.6 add per-screen whitespace notes. |
| **Process** | **Pixel pass** | Still schedule a **side-by-side** review (PDF vs staging) per release milestone; log gaps in tickets with reference to §2.3. |

### 6.3 Remaining open items (for later)

1. **Feedback screen:** Base spec promises rich post-session feedback — define a **visual system** for scores/dimensions when that feature ships (charts, tiers, copy blocks).  
2. **Minors:** Parental consent flows (FR-052+) require **dedicated** layout and copy review with legal.  

---

## 7. Document history

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | 2026-04-05 | Initial experience design spec from PDF captions + functional spec + CSS audit |
| 1.1 | 2026-04-05 | §2.3 spacing spec; light default (§6.1); PDF vs build resolved (§6.2); per-screen whitespace notes; open items narrowed |
