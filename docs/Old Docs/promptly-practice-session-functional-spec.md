# Functional Specification: Practice Role-Play Session (from Saved Script)

**Product:** **Promptly**  
**Capability:** Users **start a practice role-play session** using a **script already saved** in their library (or equivalent stored **ScriptModel**), then proceed through **character selection** and **rehearsal** per the base product definition.  
**Document type:** Functional specification (product & business analysis)  
**Primary audience:** Learners aged **10–25**; flows and copy must support younger teens and **parental-consent** paths where applicable.

**Canonical references (must follow):**

| Document | Path |
|----------|------|
| **F-SPEC** (base functional) | [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) |
| **BASE-SPEC** (base technical) | [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md) |

**Related capability specs:**

| Document | Relationship |
|----------|----------------|
| [Script ingestion & parsing](./promptly-script-ingestion-functional-spec.md) | Produces **ScriptModel** and **library** items this capability **consumes** to start practice. |

**Precedence:** If this document conflicts with **F-SPEC**, **F-SPEC** governs until governance updates this file.

---

## 1. Executive summary

Promptly’s core promise is a **solo read-through**: the learner **plays one role**, and **AI plays the other roles** in script order (F-SPEC §2, §4.1, §9.2). This specification covers the **product behavior** for **initiating** that experience **from a saved script**—i.e. after the user has already added, parsed, and stored a script (F-SPEC FR-006; script ingestion spec).

**In scope here:** Entry points from **My scripts** (or equivalent), **session intent** (practice this script), **validation** that the stored script is usable, **character choice**, **session scope** within F-SPEC limits (§7), **pre-rehearsal** checks (permissions, consent gating), and **handoff** to the **active rehearsal** state (F-SPEC §9.2, FR-020–FR-026).  

**Out of scope here (covered by F-SPEC elsewhere):** Detailed **feedback report** content (§11.4); **raw media lifecycle** mechanics (§10, FR-045–FR-049)—referenced only as constraints on what the session must support.

**Success looks like:** A user with at least one saved script can tap **Practice** (or equivalent), pick **their role**, confirm scope, and **start** rehearsal in **one coherent flow** without re-uploading the file, with **clear** states and **minor-friendly** errors.

---

## 2. Problem and outcome

### 2.1 Problem

Re-uploading or re-pasting a script every time adds friction and undermines **repeat practice** on the same material. Learners need a **fast path** from “I already saved this scene” to “I’m on book with my cast.”

### 2.2 Outcome

| Stakeholder | Outcome |
|-------------|---------|
| **Learner** | Starts practice from a **trusted, saved script** in minimal steps. |
| **Product** | **Session** entity links to **script_id** and **user character** (F-SPEC §13), enabling analytics (F-SPEC §16) and downstream feedback. |
| **Trust** | User understands **mic/camera** use and **recording deletion** before capture starts (F-SPEC §6 UX note, §10). |

---

## 3. Definitions

| Term | Definition |
|------|------------|
| **Saved script** | A **Script** record (or library item) owned by the user, containing a **parsed ScriptModel** (script ingestion spec §7). |
| **Practice session (intent)** | User action: “I want to rehearse **this** saved script now.” |
| **Rehearsal session** | Runtime instance: line-by-line progression, AI + user turns (F-SPEC §9.2), bounded by **session scope** (F-SPEC §7). |
| **Session scope** | The **contiguous subset** of script elements used for **this** run (full script if within page limit; else user-selected range). |
| **User role** | Exactly **one** character the human performs (F-SPEC §12 business rule 1; FR-011). |
| **AI roles** | All **other** characters in scope for this run (FR-021). |

---

## 4. Goals and non-goals

### 4.1 Goals

| ID | Goal |
|----|------|
| **P-01** | User can **start practice** from a **saved script** without re-importing raw file/paste (unless user explicitly chooses **re-import**). |
| **P-02** | System loads **stored ScriptModel** (and user corrections) as the **source of truth** for the run (F-SPEC §12 rule 2). |
| **P-03** | User **selects exactly one character** to play (FR-010–FR-013). |
| **P-04** | Session **respects 5–10 page** (or equivalent) **scope** policy (FR-007, FR-008; F-SPEC §7). |
| **P-05** | User can **change role** or **scope** **before** rehearsal starts; not mid-session without reset (FR-013). |
| **P-06** | **Pre-session** experience sets expectations for **English**, **mic/camera**, and **privacy** (FR-042, FR-048, FR-060–FR-061). |
| **P-07** | **Handoff** to active rehearsal satisfies **FR-020–FR-022** entry conditions (line order, AI vs user turns). |
| **P-08** | **Brand:** Rehearsal-oriented UI uses **focused layout** and **Promptly** identity (FR-074, FR-070). |

### 4.2 Non-goals (this capability document)

| ID | Non-goal |
|----|----------|
| **NG-01** | Defining **TTS/STT vendor** or **API schemas** — see **BASE-SPEC** §5.2, §8. |
| **NG-02** | Full **feedback report** specification — F-SPEC §11.4. |
| **NG-03** | **Collaborative** or **multi-human** sessions. |
| **NG-04** | **Editing** the parsed script **during** rehearsal (corrections remain pre-session or post-session per product). |

---

## 5. Personas and design principles

Base personas: **F-SPEC §5**. Capability-specific implications:

| Persona | Implication |
|---------|-------------|
| **Student (teen)** | Large tap targets; **plain** labels (“Who are you playing?”, “Start rehearsal”); no guilt copy on **pause** or **exit**. |
| **Young adult** | Optional **density**: line counts, estimated time remaining (FR-008 alignment). |
| **Minors / school** | **Consent** and **permission** prompts align with F-SPEC §6; **no** surprise capture. |

**F-SPEC §1 (brand):** **Clarity first** on entry (one primary path: pick script → role → start). **Calm density** in any pre-session summary. **Skeletons and honesty** if script load or session creation is slow.

---

## 6. Preconditions and eligibility

| Rule | Source |
|------|--------|
| User is **authenticated** (and meets **age/consent** rules for **mic/camera** when applicable). | F-SPEC §6; BASE-SPEC §6.3 |
| **Saved script** exists, is **owned** by the user, and contains a **valid ScriptModel** with at least **one dialogue line** in scope. | FR-006; script ingestion §7 |
| **Session scope** fits **F-SPEC §7** (5–10 pages equivalent); if the **whole** saved script exceeds limit, user must **choose a range** before starting (same conceptual behavior as ingestion **S-050**). | FR-007 |
| **English** assumed for rehearsal/STT/TTS; warn if script **languageHint** suggests non-English (FR-061). | F-SPEC §8 |

---

## 7. Functional requirements

Requirements **PR-xxx** map to parent **FR-xxx** in F-SPEC §11.2–§11.3 where noted.

### 7.1 Entry: start practice from saved script

| ID | Requirement | Parent |
|----|-------------|--------|
| **PR-001** | From **My scripts** (or library list), user can open a **saved script** and choose **Practice** / **Rehearse** (or equivalent primary CTA). | FR-006 (enables reuse) |
| **PR-002** | System loads **stored** parsed structure; user does **not** need to re-upload unless they invoke **Replace script** (optional future). | — |
| **PR-003** | If stored script is **missing**, **corrupt**, or **incompatible** with current app version, show **actionable error** (re-import, contact support) per FR-073 tone. | FR-073 |

### 7.2 Session scope selection

| ID | Requirement | Parent |
|----|-------------|--------|
| **PR-010** | If entire script **fits** session length policy, user may rehearse **full script** by default. | FR-007 |
| **PR-011** | If saved script **exceeds** allowed length for **one** session, user **must** select a **contiguous range** (line indices, scene headings if detected, or scroll-select) **before** character selection completes. | FR-007, FR-008 |
| **PR-012** | UI shows **estimated** read time and, where product defines it, **session duration** hint (FR-008). | FR-008 |

### 7.3 Character selection (before start)

| ID | Requirement | Parent |
|----|-------------|--------|
| **PR-020** | User sees **all characters** available **within session scope** with **line counts** or **speaking share** (FR-012). | FR-010–FR-012 |
| **PR-021** | User **selects exactly one** character as **My role** (FR-011). | FR-011 |
| **PR-022** | User can **go back** to change scope or pick a **different saved script** before starting. | FR-013 |
| **PR-023** | **Start rehearsal** is disabled until role + valid scope are satisfied. | FR-010–FR-013 |

### 7.4 Pre-rehearsal: permissions, modality, consent

| ID | Requirement | Parent |
|----|-------------|--------|
| **PR-030** | Before **first capture**, show **why** mic (and camera if used) are needed and that **recordings are not kept** after analysis (F-SPEC §10, §6 UX). | FR-042, FR-048 |
| **PR-031** | If **camera denied**, user may continue **audio-only** with **clear** limitation on feedback (FR-049); session records `modality` for downstream feedback (F-SPEC §11.4 modality notes). | FR-049 |
| **PR-032** | **Minors:** **Mic/camera** blocked until **consent** state allows (F-SPEC §6; BASE-SPEC §6.3 account states). | FR-052–FR-054 |

### 7.5 Start session and handoff to active rehearsal

| ID | Requirement | Parent |
|----|-------------|--------|
| **PR-040** | On **Start**, system creates a **rehearsal session** associated with `script_id`, **user character**, **scope**, **modality**, **started_at** (F-SPEC §13 **Session**). | BASE-SPEC §6.2 |
| **PR-041** | Client enters **rehearsal mode** with **focused layout** (FR-074): current line, speaker, stage direction as applicable; **minimal chrome**. | FR-074 |
| **PR-042** | Rehearsal advances **line-by-line** in order (FR-020); AI lines use TTS and/or on-screen text (FR-021, FR-024); user lines await capture per FR-022. | FR-020–FR-022 |
| **PR-043** | User can **pause**, **resume**, **exit** with confirmation (FR-023). | FR-023 |
| **PR-044** | Session end conditions match F-SPEC: end of scope, **Finish**, or fatal error (§11.3). | §11.3 |

### 7.6 Optional pre-session enhancements

| ID | Requirement | Parent |
|----|-------------|--------|
| **PR-050** | Optional: **TTS preview** or **voice settings** before start (FR-024). | Should |
| **PR-051** | Optional: **Replay last AI line** once rehearsal has begun (FR-025). | Should |

---

## 8. User journeys (detailed)

### 8.1 Happy path — practice from library

1. User opens **My scripts** and selects a script.  
2. User taps **Practice** / **Rehearse**.  
3. System loads script; if **over length**, user **selects range** (PR-011).  
4. User picks **My role** from character list (PR-020–PR-021).  
5. User reviews **summary** (title, role, scope, estimates) — optional step.  
6. System requests **mic/camera** as needed; user accepts or **audio-only** (PR-030–PR-031).  
7. User taps **Start** → **rehearsal** begins (§9.2 F-SPEC).  

### 8.2 Change mind before start

1. From character or scope screen, user taps **Back** to library or **Change script**.  
2. No **session** record is created until **Start** (PR-040), or **draft** session is discarded—**product choice**, must be consistent in analytics.

### 8.3 Blocked: consent or permissions

1. **Minor** without mic consent: explain **parent** step (F-SPEC §6); **Practice** cannot proceed to capture.  
2. **Mic denied** with no path to feedback: show **recovery** (settings, help)—FR-073.

---

## 9. UX and content requirements

| ID | Requirement |
|----|-------------|
| **UX-01** | **Accessible:** Character selection and scope controls work with **keyboard** and **screen readers** (F-SPEC §14). |
| **UX-02** | **Minor-friendly** errors (“We couldn’t load this script”) — F-SPEC §1 voice. |
| **UX-03** | **Rehearsal** screen meets **FR-074** (focus, legibility, obvious “your line”). |
| **UX-04** | **prefers-reduced-motion:** No decorative motion on **Start**; essential transitions only (FR-072). |

---

## 10. Analytics (privacy-conscious)

| Event | Use |
|-------|-----|
| `practice_started_from_library` | Funnel from saved script |
| `session_scope_trimmed` | Policy friction (length) |
| `character_selected` | Role distribution |
| `session_start_failed` | Reliability |

Do **not** log full script text (BASE-SPEC §7.2, F-SPEC §16 principles).

---

## 11. Acceptance criteria (representative)

1. **AC-01** — Given a **saved** script with ≥2 characters, user can reach **Start** with **one role** selected and **no** re-upload.  
2. **AC-02** — Given a **long** saved script, user **cannot** start until **scope** is within **F-SPEC §7** limits.  
3. **AC-03** — Given **camera denied**, user can still **start** in **audio-only** with **disclosed** limits (FR-049).  
4. **AC-04** — **Start** creates a session with correct **script**, **role**, and **scope** for downstream **turns** and **feedback** (F-SPEC §13).  
5. **AC-05** — **WCAG 2.2 AA** for pre-rehearsal screens (character + scope).

---

## 12. Dependencies

**See also:** [Implementation tasks: Practice role-play session](./promptly-practice-session-implementation-tasks.md).

| Dependency | Reference |
|------------|-----------|
| **ScriptModel** & library | [Script ingestion functional spec](./promptly-script-ingestion-functional-spec.md) §7, §6.4 |
| **Session / Turn** persistence | F-SPEC §13; **BASE-SPEC** §6.2, §9.1 |
| **Rehearsal runtime** | F-SPEC §9.2; **BASE-SPEC** §5.2 |
| **Media pipeline** (post-start) | F-SPEC §10; **BASE-SPEC** §5.3, §7 |

---

## 13. Traceability matrix

| This spec (PR / UX) | F-SPEC FR / § |
|---------------------|----------------|
| PR-001–PR-003 | FR-006, §9.1 |
| PR-010–PR-012 | FR-007, FR-008, §7 |
| PR-020–PR-023 | FR-010–FR-013 |
| PR-030–PR-032 | FR-042, FR-048, FR-049, §6 |
| PR-040–PR-044 | FR-020–FR-023, §13 |
| PR-050–PR-051 | FR-024–FR-026 |
| UX-01–UX-04 | §1, §14, FR-072, FR-074 |

---

## 14. Open questions

1. **Draft session:** Persist incomplete “about to start” state for **resume** if app backgrounded?  
2. **Default scope:** If script fits limits, default to **full script** vs last-used range?  
3. **Same script, new session:** Always **new session id** vs “continue last” — feedback product only?

---

## 15. Document control

| Version | Date | Summary |
|---------|------|---------|
| 1.0 | 2026-04-04 | Initial capability spec: practice from saved script, aligned with F-SPEC & BASE-SPEC. |

---

*End of document.*
