# Promptly — UX & presentation functional specification

**Version:** 1.0  
**Date:** 2026-04-05  
**Document type:** Functional specification (product / business analysis) — **user experience and presentation layer**  
**Primary audience:** Learners **10–25**; **non-dev stakeholders** approving UX scope; **engineering** implementing UI  

---

## 1. Purpose and relationship to other specs

This document defines **what the product must do** in the **experience, layout, accessibility, and visual-behavior** layers so that Promptly remains **clear, calm, trustworthy, and age-appropriate** for kids and young adults.

It **does not** replace script parsing, rehearsal logic, or API contracts. Those remain in **`docs/Base functional and technical docs/Promptly-base-functional-spec.md`** (and related technical docs).

**Normative design reference:** All presentation requirements below are **aligned with** and **traceable to**  
**[`promptly-experience-design-specification.md`](./promptly-experience-design-specification.md)** (hereinafter **F-SPEC / experience design spec**, current version **v1.1**). Where this document states a **must**, engineering and QA should verify against the cited **F-SPEC** sections.

**Visual reference:** Screen layouts and density are benchmarked against **`docs/Promptly Designs.pdf`** as described in F-SPEC §0.

---

## 2. Goals and success measures

| Goal | Success indicator |
|------|-------------------|
| **Reduce cognitive load** | Users complete primary tasks (upload → review → practice → rehearsal) without support; drop-off tracked per step. |
| **Support youth & young adults** | Copy and layouts pass **plain-language** review; error messages are **fixable**, not blaming (F-SPEC §1, §3). |
| **Trust** | Privacy, capture, and retention are **visible** where required by base functional spec; consistent with F-SPEC §3.4, §3.5. |
| **Accessible experience** | WCAG **2.2 AA** targeted for core flows; touch targets and contrast called out in F-SPEC §2.2, §5 P0. |
| **Consistent presentation** | **Light** default theme; **generous spacing** vs PDF benchmark (F-SPEC §2.3, §6.1–§6.2). |

---

## 3. Personas and constraints (summary)

| Persona | UX requirement |
|---------|----------------|
| **Student (younger teen)** | Short labels, one primary action, large tap targets (F-SPEC §2.2, §5). |
| **Young adult** | Same clarity; may tolerate slightly denser information **only** where F-SPEC spacing still holds. |
| **Educator / parent (indirect)** | Trust surfaces and policy links must be discoverable without blocking rehearsal (base spec + F-SPEC §3). |

**Product constraints:** English-first UI; PWA-oriented; mobile-first (F-SPEC §1).

---

## 4. Functional requirements — global presentation

### 4.1 Theme and color

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-001** | The **default** color theme for all users who have not chosen otherwise **must** be **light** (light background, dark text). | F-SPEC §6.1 |
| **UX-FR-002** | **Dark** theme **must** be available as an **explicit** user choice (e.g. settings) and/or via **“Use system setting”** after the user selects that option — the app **must not** silently default new users to dark based only on OS dark mode. | F-SPEC §6.1 |
| **UX-FR-003** | Design, QA, and acceptance testing **must** **lead with light**; dark is a required **secondary** variant for release. | F-SPEC §6.1, §5 P0 |

### 4.2 Spacing and layout vs design reference

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-010** | Page layout **must** use **ample vertical and horizontal spacing** so content does not appear compressed to the top-left; whitespace is a **first-class** layout requirement. | F-SPEC §0, §2.3 |
| **UX-FR-011** | **Minimum** gutters, section gaps, field spacing, card padding, and rehearsal margins **must** meet the numeric **minimums** in F-SPEC **§2.3** unless a written exception is approved by product. | F-SPEC §2.3 |
| **UX-FR-012** | If a shipped screen is **noticeably tighter** in padding/gap than the corresponding **`Promptly Designs.pdf`** reference, it **must** be treated as a **defect** unless product documents an intentional deviation. | F-SPEC §6.2 |
| **UX-FR-013** | Each major release **should** include a **PDF vs build pixel pass** (side-by-side) with discrepancies logged as work items referencing F-SPEC §2.3. | F-SPEC §6.2 |

### 4.3 Accessibility and input

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-020** | Interactive controls (primary/secondary actions) on touch devices **must** meet a **minimum 44×44px** touch target where F-SPEC applies (see engineering interpretation of padding + hit area). | F-SPEC §2.2, §5 P0 |
| **UX-FR-021** | Focus states **must** remain visible for keyboard users (baseline in current design system; no removal without replacement). | F-SPEC §2.1 |
| **UX-FR-022** | Information **must not** rely on **color alone** (e.g. “your line” distinction, warnings) — combine with text, icon, or pattern per F-SPEC §3.5. | F-SPEC §3.5, §4 |
| **UX-FR-023** | **Contrast** for rehearsal line and primary controls **must** meet **WCAG 2.2 AA** in the **light** theme first; **dark** theme **must** also meet AA before release. | F-SPEC §5 P0, §2.2 |
| **UX-FR-024** | **Reduced motion:** User OS preference for reduced motion **must** be respected for non-essential animation (existing global rule; do not regress). | F-SPEC §1, §4 |

### 4.4 Global behavior and content tone

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-030** | Each screen **must** present **one primary action** per viewport where F-SPEC applies (upload, practice, login); secondary actions **must** be visually subordinate. | F-SPEC §2.2, §3, §5 P0 |
| **UX-FR-031** | **Loading** and **empty** states **must** be explicit (skeleton, message, or illustration) — **no** silent blank areas where the user expects content. | F-SPEC §2.2, §5 P1 |
| **UX-FR-032** | User-facing error strings **must** be **actionable** and **non-judgmental** (especially for minors). | F-SPEC §3.1, §1 |
| **UX-FR-033** | **Iconography** for mic, camera, pause, skip, and “your line” **should** be introduced consistently when design assets are available (roadmap P1). | F-SPEC §2.2, §5 P1 |

---

## 5. Functional requirements — by screen (aligned to F-SPEC §3)

Requirements below **extend** global rules (§4) with **screen-specific** acceptance criteria. PDF mapping is from F-SPEC §0.

### 5.1 Upload script (PDF §1 of 6)

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-101** | User **must** be able to identify a **single** primary path to proceed (paste **or** upload strategy per product — see F-SPEC §3.1). | F-SPEC §3.1 |
| **UX-FR-102** | Estimated length / read time **must** be communicated per base functional spec; presentation **must** be calm (banner or summary), not alarming. | F-SPEC §3.1; base spec FR-007–008 |
| **UX-FR-103** | **Whitespace** between paste area, file control, and submit **must** follow F-SPEC §2.3 and §3.1 row “Whitespace”. | F-SPEC §3.1 |

### 5.2 Library (PDF §2 of 6)

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-110** | Library **must** support **scannable** rows/cards; **must not** rely on dense tables on small viewports. | F-SPEC §3.2 |
| **UX-FR-111** | **Empty state** **must** include guidance + CTA to add a script — **never** an empty white page. | F-SPEC §3.2 |
| **UX-FR-112** | At most **one** primary action per row for the main continuation action. | F-SPEC §3.2 |

### 5.3 Review & corrections (PDF §3 of 6)

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-120** | Long review views **must** use clear **section headings** and spacing between “Characters” and line-by-line blocks (≥40px vertical separation per F-SPEC). | F-SPEC §3.3 |
| **UX-FR-121** | Table/list rows **must** have **comfortable** row padding and horizontal breathing room (F-SPEC §2.3, §3.3). | F-SPEC §3.3 |
| **UX-FR-122** | Voice/play-title sections **should** support **progressive disclosure** if complexity is high. | F-SPEC §3.3 |

### 5.4 Practice setup (PDF §4 of 6)

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-130** | Role choice **must** be **easy to tap** (large targets/cards, not tiny radios). | F-SPEC §3.4 |
| **UX-FR-131** | Privacy summary + checkbox **must** be readable in plain language; policy link **must not** compete with **Start rehearsal**. | F-SPEC §3.4 |
| **UX-FR-132** | **Whitespace** between role block and privacy block **must** meet F-SPEC minimums. | F-SPEC §3.4 |

### 5.5 Rehearsal (PDF §5 of 6)

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-140** | Current line **must** remain the **visual hero**; speaker/meta secondary. | F-SPEC §3.5 |
| **UX-FR-141** | Controls (pause, again, skip, exit) **must** be grouped and discoverable; mobile **should** favor thumb reach. | F-SPEC §3.5 |
| **UX-FR-142** | While partner audio is loading, user **must** see a **non-blocking** status (“Reading…” or equivalent). | F-SPEC §3.5 |
| **UX-FR-143** | **Whitespace** around line block and controls **must** follow F-SPEC §3.5 (incl. min vertical padding). | F-SPEC §3.5 |

### 5.6 Authentication — email + code (PDF §6 of 6)

| ID | Requirement | Source |
|----|-------------|--------|
| **UX-FR-150** | Code entry **must** be **easy to read and enter** (digit field, spacing; optional step indicator). | F-SPEC §3.6 |
| **UX-FR-151** | **Resend** **must** respect rate limits with **visible** cooldown messaging. | F-SPEC §3.6 |
| **UX-FR-152** | Session duration (e.g. 48h) **must** be stated in **plain language** near the flow as specified. | F-SPEC §3.6 |
| **UX-FR-153** | **Whitespace** for centered narrow form column **must** follow F-SPEC §3.6 on large screens. | F-SPEC §3.6 |

---

## 6. Out of scope (this document)

- **Algorithmic** feedback content, ML quality, or coaching copy beyond presentation.  
- **Legal** final text for policies (must align with legal review; UX spec requires **presence** and **plain language** only).  
- **Brand illustration** commission (optional per F-SPEC §5 P2).  

---

## 7. Acceptance criteria (release gate — UX layer)

A release **may** be approved for UX when:

1. **UX-FR-001–003** (light default, dark optional) are satisfied in production build.  
2. **UX-FR-010–013** (spacing + PDF benchmark) are verified on a **sample** of core screens (upload, library, review, practice, rehearsal, login) against F-SPEC §2.3.  
3. **UX-FR-020–024** (accessibility) are verified **light-first**, **dark** second.  
4. **UX-FR-030–033** and **§5** screen IDs relevant to the release are **met** or have **explicit** waivers from product with plan/date.  

---

## 8. Traceability matrix (quick reference)

| This document | Experience design spec (F-SPEC) |
|---------------|----------------------------------|
| §4.1 Theme | §6.1, §4 checklist |
| §4.2 Spacing | §0, §2.3, §6.2 |
| §4.3 A11y | §2.1–§2.2, §4–§5 |
| §4.4 Behavior | §2.2, §3–§4 |
| §5 Screens | §3.1–§3.6 |
| Release priorities | §5 roadmap |

---

## 9. Open dependencies

| Topic | Owner | Notes |
|-------|--------|------|
| Post-session **feedback** visual system | Product + Design | F-SPEC §6.3 — when feedback feature ships. |
| **Minors** consent flows | Product + Legal + Design | Base functional spec FR-052+; F-SPEC §6.3. |

---

## 10. Document history

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | 2026-04-05 | Initial UX functional spec; references `promptly-experience-design-specification.md` v1.1 |
