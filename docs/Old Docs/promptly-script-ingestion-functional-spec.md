# Functional Specification: Script Ingestion & Parsing (Promptly)

**Product:** **Promptly**  
**Capability:** Users **provide a script** and the **system parses** it into a structured rehearsal model.  
**Document type:** Functional specification (product & business analysis)  
**Primary audience:** Learners practicing dramatics aged **10–25**; copy and flows must remain clear for younger teens and minors under parental-consent paths described in the **base** functional specification.

**Build order:** This is the **first capability** scheduled for implementation in the Promptly program. It establishes the **script foundation** (ingestion, parsing, review, corrections, and library) on which **character selection**, **rehearsal**, and **feedback** depend—see [F-SPEC §18 (roadmap)](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) and §2.3 below.

---

## 0. Canonical references (must follow)

Requirements here are **subordinate** to the base Promptly specifications in **`docs/Base functional and technical docs/`**. **Precedence:** If this capability spec conflicts with those base documents, **[Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md)** (F-SPEC) governs until governance updates this file.

| Document | Role | Use when |
|----------|------|----------|
| **[Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md)** (F-SPEC) | Product vision, personas (**§5**), branding (**§1**), age/consent (**§6**), **FR-001–FR-008**, roadmap (**§18**) | Scope, youth-appropriate UX, trust surfaces |
| **[Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md)** (BASE-SPEC) | **Script services** subsystem (**§4.1**), ingest/parse pipeline (**§6.4**), `scripts` data (**§9.1**), REST/OpenAPI (**§10**), security (**§11**), observability (**§14**) | Implementation alignment, “boring core” parser boundaries |

**Traceability:** This spec **refines** F-SPEC **§7** (script length), **§8** (language), and **§11.1** (script ingestion FRs). Technical delivery follows BASE-SPEC **§6.4** (validate → extract → parse → persist corrections) and **§9.1** (scripts entity).

---

## 1. Executive summary

Promptly’s rehearsal and coaching flows depend on a **machine-readable script**: **characters**, **ordered dialogue**, and optionally **stage directions** (F-SPEC §2, §4.1). This capability lets users **bring their own script** via **file upload** or **paste**, enforces **session scope** (5–10 pages per F-SPEC §7), **English-only** assumptions (F-SPEC §8), and produces a **parsed script** the user can **review**, **fix if needed**, and **optionally save** to **My scripts** (F-SPEC FR-006)—supporting the **script-first workflow** (F-SPEC §4.1).

**Success looks like:** A user completes “add script” in a few minutes, sees **who speaks what** in order, trusts the result for **subsequent** role choice and rehearsal, and is not blocked by avoidable format friction for a typical school or community-theatre document. For the **first implementation milestone**, “done” means ingestion → parse → review → correction → library works **end-to-end**; **character selection** and **rehearsal** (F-SPEC §9.1) may follow in the same release train or the next, per program planning—not a downgrade of this spec, but an explicit **sequencing** choice for engineering.

**Brand and UX (F-SPEC §1):** Parse and extract states use **skeletons and honesty**; add-script flows use **clarity first** (one primary action per step). **Privacy microcopy** (§10 UX-03) must stay consistent with eventual legal/policy pages referenced in F-SPEC §1 trust surfaces.

**Data handling:** Parsed script content may be **persisted** per FR-006 and BASE-SPEC **§9.1**; this capability does **not** introduce **audio/video** retention—that remains governed by F-SPEC **§10** and BASE-SPEC **§7** when those features ship.

---

## 2. Problem and outcome

### 2.1 Problem

Raw scripts arrive as **PDFs, Word files, pasted text**, or **photos of pages** (out of scope unless later approved)—layout and naming conventions vary. Without reliable parsing, rehearsal **line order** and **role assignment** break, which destroys trust and downstream AI behavior.

### 2.2 Desired outcome

| Stakeholder | Outcome |
|-------------|---------|
| **Learner** | Clear path from “I have a script” to “Promptly knows my lines and characters.” |
| **Product** | Parsed output is **stable input** to character selection and the rehearsal engine (parent F-SPEC). |
| **Trust & safety** | User understands **what is uploaded**, **length limits**, and **language** expectations (especially minors). |

### 2.3 First-build scope boundary (sequencing)

This capability is **first in the build order** so that:

1. **ScriptModel** (§7) is stable before **rehearsal orchestration** consumes it (BASE-SPEC §4.1, §5.2).  
2. **Parser and golden tests** (BASE-SPEC §6.4) ship early, reducing rework when TTS and line state attach.  
3. **Identity and consent** (F-SPEC §6, BASE-SPEC §6.3) may be **minimal viable** for an internal or trusted beta (e.g. single sign-on only); full age gate and parental consent remain **mandatory before production** exposure to minors per F-SPEC—product and legal define “production” vs “dev.”  
4. **Review UI** (S-030) that previews characters and lines is still valuable **before** rehearsal exists: it validates parsing and supports **manual correction** (FR-005); the primary CTA may read **Continue** toward character selection when that feature exists, or **Save to library** / **Done** for a script-only milestone.

**Explicitly not required to ship “script ingestion v1”** (but required for full F-SPEC MVP in §18): linear rehearsal, STT/TTS, media capture, feedback jobs. Those features **depend on** this capability and must consume the same **ScriptModel** contract (§7).

---

## 3. Goals and non-goals

### 3.1 Goals

| ID | Goal |
|----|------|
| **G-01** | Support **multiple input modes**: at minimum **file upload** and **plain-text paste** (FR-001). |
| **G-02** | Produce a **structured script model** with **characters**, **dialogue lines in order**, and **line-to-character mapping** (FR-002, FR-003). |
| **G-03** | Preserve **authoritative ordering** of spoken content for rehearsal. |
| **G-04** | Where possible, capture **stage directions** separately from spoken dialogue (FR-004). |
| **G-05** | Respect **5–10 page** per-session limits and communicate **estimates** (FR-007, FR-008). |
| **G-06** | Align with **English-only** MVP and surface **warnings** when the text likely isn’t English (FR-060, FR-061). |
| **G-07** | Enable **manual correction** when automation is wrong (FR-005). |
| **G-08** | Allow **naming and saving** scripts to a personal **library** for reuse (FR-006). |

### 3.2 Non-goals (this capability, initial release)

| ID | Non-goal |
|----|----------|
| **NG-01** | OCR of **scanned scripts** or **handwriting** (optional future). |
| **NG-02** | **Copyright detection** or licensing enforcement beyond user attestation in parent terms. |
| **NG-03** | **Collaborative script editing** (Google Docs–style). |
| **NG-04** | **Automatic translation** of non-English scripts. |
| **NG-05** | Parsing **music/song** notation or **lyrics-only** sheets as first-class (may degrade gracefully). |

---

## 4. Definitions

| Term | Definition |
|------|------------|
| **Raw script** | User-provided content before or during extraction (file bytes or pasted string). |
| **Extracted text** | Plain text produced from TXT paste, PDF text layer, or DOCX—**no** layout fidelity guarantee. |
| **Parsed script (ScriptModel)** | Structured representation: metadata, **ordered list of script elements**, characters list. |
| **Line** | A single unit of **spoken dialogue** attributed to exactly one **character** (or system-handled special types—see §8). |
| **Stage direction** | Non-spoken blocking or narrative text; stored so it can be **shown** during rehearsal and optionally influence AI tone (parent F-SPEC **Should**). |
| **Parse confidence** | Internal or user-visible signal that a line’s **speaker assignment** may be wrong. |
| **Session scope** | The **subset** of the ScriptModel used for one practice session (full script if ≤ limit, else user-selected range). |

---

## 5. Personas and design principles (capability-specific)

Base personas and constraints are defined in **F-SPEC §5** (student, young adult, educator, minors). Implications **specific to script ingestion**:

| Persona | Implication for this capability |
|---------|-----------------------------------|
| **Student (teen)** | Short labels, **progress** during upload/parse, **forgiving** errors (“Try pasting as text instead”). |
| **Young adult** | **Bulk paste**, clear **character list** and **line counts** preparing for role choice. |
| **Educator** | Future: assign scripts (out of scope); **export** of parsed structure not required for this capability unless product adds it. |

**Promptly brand (F-SPEC §1):** **Skeletons and honesty**—show real **parsing** state, not fake instant success. **Clarity first**—one primary action per step (choose file *or* paste, then review). **Accessible by default** (F-SPEC §1 table, §14 NFR): review surfaces meet **WCAG 2.2 AA** targets (see **UX-01**, **AC-05**).

---

## 6. Functional requirements (traceability)

Requirements **S-xxx** below map to parent **FR-xxx** as noted.

### 6.1 Input channels

| ID | Requirement | Parent |
|----|-------------|--------|
| **S-001** | User can **upload** a script file from the device; MVP formats: **PDF**, **TXT**, **DOCX** (FR-001). | FR-001 |
| **S-002** | User can **paste** plain text into a dedicated field without uploading a file (FR-001). | FR-001 |
| **S-003** | User can **replace** the current raw input (new file or new paste) before confirming parse; system warns if replacement **discards** unsaved edits in the review step. | — |
| **S-004** | Display **maximum file size** and **supported formats** before upload fails (exact limits set by engineering; user-facing copy required). | — |

### 6.2 Extraction and normalization

| ID | Requirement | Parent |
|----|-------------|--------|
| **S-010** | For **TXT**, use text as-is after **normalizing** line endings and trimming outer whitespace. | — |
| **S-011** | For **PDF**, extract text from the **text layer**; if no text layer or extraction yields empty/very short output, show **actionable error** (e.g. suggest paste or export from source). | FR-001 |
| **S-012** | For **DOCX**, extract body text; ignore macros; do not execute embedded scripts. | FR-001 |
| **S-013** | After extraction, apply **length validation** against **5–10 page** session policy (FR-007); block continuation until user **reduces scope** (trim, select range) or cancels. | FR-007 |
| **S-014** | Show **estimated read length** and, where product defines it, **estimated rehearsal time** or **analysis time** context (FR-008). | FR-008 |

### 6.3 Parsing output

| ID | Requirement | Parent |
|----|-------------|--------|
| **S-020** | System identifies **distinct character names** appearing in the script and associates **dialogue** to those names (FR-002). | FR-002 |
| **S-021** | **Order** of lines matches **order of appearance** in the extracted text after parsing rules are applied (FR-003). | FR-003 |
| **S-022** | Stage directions are **segmented** into elements that are **not** user-spoken lines by default, tagged as **direction** (FR-004). | FR-004 |
| **S-023** | If a line cannot be assigned a character with minimum confidence, mark **ambiguous** and surface in **review** (feeds FR-005). | FR-005 |
| **S-024** | Support at least these **common conventions** in v1 parsing (examples non-exhaustive): **Name in ALL CAPS** followed by line; **Name:** at line start; **centered character name** on its own line before dialogue. | FR-002 |

### 6.4 Review, correction, and library

| ID | Requirement | Parent |
|----|-------------|--------|
| **S-030** | Present a **review screen** listing **characters** (with **line counts** or estimated speaking share) and a **preview** of ordered lines before starting rehearsal. | FR-010–FR-012 |
| **S-031** | User can **edit speaker** for a specific line or **merge/split** lines if product allows split (minimum: **change speaker** per line). | FR-005 |
| **S-032** | User can **rename** a character label (updates all lines with that label in session scope). | FR-005 |
| **S-033** | User can **save** the script with a **user-defined title** to **My scripts** (library) for later sessions (FR-006). | FR-006 |
| **S-034** | Saved library items store **parsed structure** and **user corrections**; re-opening loads review state without re-parsing from raw unless user **re-imports**. | FR-006 |

### 6.5 Language

| ID | Requirement | Parent |
|----|-------------|--------|
| **S-040** | Parsing and downstream rehearsal assume **English** UI and content (FR-060). | FR-060 |
| **S-041** | If heuristic suggests **non-English** content, show **warning** and allow proceed or cancel (FR-061). | FR-061 |

### 6.6 Session scope selection (when over limit)

| ID | Requirement | Parent |
|----|-------------|--------|
| **S-050** | When extracted text exceeds **5–10 page** equivalent, user must **select a contiguous range** (e.g. by line numbers, scene headings if detected, or scroll-select) **or** edit text down—**cannot** start rehearsal until resolved (FR-007). | FR-007 |

---

## 7. Conceptual ScriptModel (product view)

*Engineering may refine schema; this is the **functional contract** for downstream features.*

| Field | Description |
|-------|-------------|
| `title` | Best-effort title from filename, first heading, or user-entered. |
| `sourceType` | `upload_pdf` \| `upload_docx` \| `upload_txt` \| `paste` |
| `languageHint` | e.g. `en` \| `unknown` \| `likely_non_en` |
| `characters[]` | `{ id, displayName, sortOrder }` |
| `elements[]` | Ordered list: each item `{ type: 'dialogue' \| 'stage_direction', characterId?, text, sourceLineRange?, parseConfidence? }` |
| `userEdits` | Optional audit of manual speaker fixes for support/debug (privacy-minimized). |

**Rehearsal engine** consumes **session-scoped** `elements` filtered to the chosen range and **user character**.

---

## 8. Line types and special cases

| Case | Expected behavior |
|------|-------------------|
| **Narrator / Voice** | Map to a single character label; user can rename to “Narrator.” |
| **Continued dialogue** | Line breaks inside same speaker without new name → **one** dialogue block or **merge** suggestion. |
| **Parentheticals inside line** | Keep inside spoken text or strip to direction—**product choice**; must be **consistent** and documented in UI help. |
| **Multiple speakers one line** (“A and B”) | Prefer **split** into two elements or **flag** for user fix. |
| **Prologues, song lyrics** | Parse as dialogue if attributed; else **direction** or **low confidence**. |

---

## 9. User journeys (detailed)

### 9.1 Happy path — upload PDF

1. User taps **Add script** → **Upload file**.
2. User picks PDF; client validates **type/size**.
3. System shows **extracting…** then **parsing…** (honest states).
4. If length OK: **Review script** with characters and lines.
5. User optionally **fixes** speakers → **Continue** (to character selection when that feature exists) or **Save to library** / exit for a script-only milestone (§2.3).

### 9.2 Happy path — paste

1. User chooses **Paste text** → types or pastes from email/Docs.
2. Same validation, parse, review.

### 9.3 Over-length script

1. After extraction, **Length over limit** message with **page/character estimate** (FR-007).
2. User **selects range** (S-050) or **cancels** to paste a shorter excerpt.
3. Re-parse or trim **only within selection** before review.

### 9.4 Low-quality PDF

1. Extraction yields garbage or empty → **We couldn’t read this PDF** with steps: try **Word export**, **paste text**, or **different PDF**.

### 9.5 Ambiguous parse

1. Review shows **flags** on uncertain lines.
2. User **assigns speaker** or **marks as stage direction** if applicable.
3. **Continue** enabled when **blocking ambiguities** resolved (policy: all flagged vs only high-severity—recommend **block** until speaker assigned for dialogue-looking text).

---

## 10. UX and content requirements

| ID | Requirement |
|----|-------------|
| **UX-01** | **Accessible** review: keyboard navigation, screen reader announces **character** and **line text** for each row. |
| **UX-02** | **Minor-friendly** copy for errors; no blame (“**We** couldn’t read…” not “**You** uploaded wrong”). |
| **UX-03** | **Privacy microcopy** near upload: script is **yours**; used to run rehearsal per privacy policy (align parent trust surfaces). |
| **UX-04** | **English-only** note visible in first-time script flow (S-040, S-041). |

---

## 11. Error catalog (minimum)

| Code / situation | User message (intent) | Recovery |
|------------------|----------------------|----------|
| `FILE_TOO_LARGE` | Explain limit; suggest paste excerpt | Reduce size |
| `UNSUPPORTED_FORMAT` | List allowed types | Pick another |
| `PDF_NO_TEXT` | Explain scanned PDF limitation | Paste or export |
| `PARSE_EMPTY` | No dialogue detected | Edit text or format help |
| `LENGTH_EXCEEDED` | Session limit | Range select / trim |
| `NON_ENGLISH_WARNING` | STT/feedback quality risk | Proceed anyway or edit |

---

## 12. Acceptance criteria (representative)

1. **AC-01** — Given a **two-character** excerpt with clear `NAME:` lines, **both** characters appear in review and **lines** are in order **without** manual fix (align F-SPEC §11.1 acceptance: **≥90%** internal test corpus).
2. **AC-02** — Given **over-limit** text, user **cannot** proceed to **downstream steps that require session scope** (e.g. character selection or rehearsal) until **within limit** (S-050).
3. **AC-03** — Given user **changes speaker** on line 3, the **persisted ScriptModel** and on-screen review show line 3 under the **new** character; when **rehearsal** exists, the same line must follow that speaker (F-SPEC §11.3).
4. **AC-04** — Given **saved script**, reopening shows **same** structure and corrections (S-034).
5. **AC-05** — **WCAG 2.2 AA** for review table/list components (F-SPEC §14 NFR, F-SPEC §1).

---

## 13. Analytics (privacy-conscious)

| Event | Use |
|-------|-----|
| `script_upload_started` | Funnel |
| `script_parse_succeeded` / `failed` | Reliability |
| `script_parse_manual_edit` | Parser quality signal (no raw text) |
| `script_length_trimmed` | Policy friction |

**Do not** log full script body in analytics.

---

## 14. Dependencies

| Dependency | Reference |
|------------|-----------|
| **Downstream product features** | **Character selection** and **rehearsal** (F-SPEC §9.1, §11.2–§11.3) **consume** `ScriptModel` (§7); they are **not** part of this capability but must not contradict the contract. |
| **Technical architecture** | BASE-SPEC **§6.4** (ingest, validate length, extract PDF/DOCX/TXT, parse, persist user overrides); **§9.1** (`scripts` table / `parsed_json`); **§10** (`POST/PATCH/GET` scripts API shape); **§11** (file validation, authz by resource owner). |
| **Observability** | BASE-SPEC **§14**: metrics such as parse success/failure—**never** log full script body (BASE-SPEC **§7.2**). |
| **Analytics** | F-SPEC §16 principles; §13 of this doc—events **without** raw script text (align BASE-SPEC **§9.3**). |

---

## 15. Open questions (capability)

1. **Scene headings** — Auto-detect “ACT I / SCENE 2” for navigation vs plain text only?
2. **Library limits** — Max saved scripts per user on free tier?
3. **Split line** — MVP **rename speaker only**, or allow **split/merge** dialogue blocks?

---

## 16. Traceability matrix

**Parent FR IDs** refer to **[Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md)** (§11.1 and related sections).

| This spec (S / UX) | Parent FR (F-SPEC) |
|--------------------|--------------------|
| S-001–S-004 | FR-001 |
| S-010–S-014 | FR-001, FR-007, FR-008 |
| S-020–S-024 | FR-002–FR-004 |
| S-030–S-034 | FR-005, FR-006; aligns FR-010–FR-012 |
| S-040–S-041 | FR-060, FR-061 |
| S-050 | FR-007 |

---

## 17. Document control

| Version | Date | Summary |
|---------|------|---------|
| 1.1 | 2026-04-04 | First-build sequencing; canonical references to `docs/Base functional and technical docs/`; dependencies aligned with BASE-SPEC; AC-02/AC-03 clarified for phased delivery. |
| 1.0 | *prior* | Initial capability specification. |

**Canonical base documents (always current for program guidance):**

- [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md)
- [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md)

---

*End of document.*
