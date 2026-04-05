# Functional Specification: Script Parsing & Review Experience (Enhancement)

**Product:** **Promptly**  
**Capability:** **Parsing normalization** and **richer review editing** for ingested scripts.  
**Document type:** Functional specification (product & business analysis)  
**Primary audience:** Learners practicing dramatics aged **10–25**; flows must remain clear, forgiving, and safe for younger teens (see [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) F-SPEC §5–§6).

**Relationship to existing work:** This document **extends** [Script ingestion & parsing](./promptly-script-ingestion-functional-spec.md) and **refines** F-SPEC **§7** (script structure) and **FR-005** (manual correction). It does **not** replace the base or ingestion specs; requirements here are **additive** unless explicitly noted.

**Version:** 1.0  
**Status:** Draft for product/engineering alignment  

---

## 0. Canonical references (must follow)

| Document | Role |
|----------|------|
| [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) (F-SPEC) | Personas, trust, FRs, roadmap |
| [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md) (BASE-SPEC) | Script services, `ScriptModel`, APIs |
| [Script ingestion functional spec](./promptly-script-ingestion-functional-spec.md) | Current ingest → parse → review → library scope |

**Precedence:** If this spec conflicts with F-SPEC or the ingestion spec, **F-SPEC** governs unless governance updates those documents.

---

## 1. Executive summary

Today, the parser often emits **multiple adjacent `dialogue` elements** for the **same character** when the source script uses **line breaks** (e.g. narrow columns, PDF reflow, or author habit) instead of a true **speaker change**. In review, that reads as choppy “micro-lines,” increases tap/click burden, and **misrepresents** how a young actor experiences a **single speech beat**—hurting trust before rehearsal even starts.

This capability delivers:

1. **Consecutive same-speaker merging:** After parse (or as a parse pass), **merge** adjacent dialogue **elements** that share the **same `characterId`** into **one** element whose **text** is the **join** of the originals (with sensible whitespace).  
2. **Text editing in review:** Users can **edit line text** (typo fixes, small punctuation, merging artifacts) **without** only changing speaker labels—preserving FR-005’s intent while expanding **editorial** control.

**Success looks like:** Fewer, clearer blocks per speech; **one place** to fix wording; review feels like **cleaning up a script**, not fighting the parser. Rehearsal and session scope still consume the same **`ScriptModel`** contract (ordered elements).

---

## 2. Problem statement

### 2.1 Current pain

| Pain | User impact |
|------|-------------|
| **Split speeches** | Same character appears as “Line 1 / Line 2” back-to-back with no other speaker between—confusing in **review** and **rehearsal** (extra “next” steps, fragmented reading). |
| **No text edit** | Users can adjust **speaker** (where implemented) but not **fix the words**—forcing re-paste or external editors, which breaks the **script-first** workflow (F-SPEC §4.1). |
| **Trust** | Teens assume the product “doesn’t understand” scripts when blocks look wrong; **skeletons and honesty** (F-SPEC §1) require **recoverable** fixes, not dead ends. |

### 2.2 Business / product outcomes

| Stakeholder | Outcome |
|-------------|---------|
| **Learner** | Faster review, fewer taps, dialogue that **matches how they read** the script. |
| **Product** | Stronger **activation** from ingest → practice; fewer abandonments at review. |
| **Support** | Fewer “why is my line broken in two?” tickets. |

---

## 3. Goals and non-goals

### 3.1 Goals

| ID | Goal |
|----|------|
| **G-01** | **Normalize** consecutive dialogue from the **same** character into a **single** `dialogue` element where **no other element** (stage direction or another speaker) appears between them. |
| **G-02** | Preserve **order** of the overall script: merging must **not** reorder or drop content. |
| **G-03** | Allow **in-place text editing** of dialogue (and optionally stage directions per policy) in **review**, with **save** semantics aligned with existing script persistence (FR-006). |
| **G-04** | Record **auditable edits** (who/when/what kind) for troubleshooting and future undo—consistent with **UserEditAudit** patterns in the technical model. |
| **G-05** | Respect **accessibility**: editable fields are **labeled**, **keyboard**-reachable, and **screen-reader** friendly (F-SPEC §14 NFR). |

### 3.2 Non-goals (initial release of this enhancement)

| ID | Non-goal |
|----|----------|
| **NG-01** | **Automatic** detection of “same speech” across **stage directions** (e.g. merge across `(sits)` in the middle)—may be a **later** phase; v1 focuses on **strict adjacency** (see §6.2). |
| **NG-02** | **Collaborative real-time** editing or comments. |
| **NG-03** | **Diff/merge** of two script versions; **version control** beyond **script `version`** counter. |
| **NG-04** | **OCR** or **layout reconstruction** from PDF. |
| **NG-05** | Changing **page/length** policy (still F-SPEC §7). |

---

## 4. Definitions

| Term | Definition |
|------|------------|
| **Adjacent dialogue pair** | Two `dialogue` elements **i** and **i+1** in `ScriptModel.elements` with the **same** `characterId`, with **no** other element between them. |
| **Merge (coalesce)** | Replace **one** adjacent pair **(or a run of length k)** with **one** `dialogue` element whose `text` is the **join** of the parts using a defined **separator** (see §6.2). |
| **Merge run** | Maximal contiguous sequence of `dialogue` elements with the **same** `characterId`; the merge pass collapses this run to **one** element. |
| **Text edit** | User changes the **string** `text` of an element (dialogue or, if allowed, stage direction). |
| **Speaker edit** | Existing **change** of `characterId` / display name—unchanged in meaning, but may interact with merge rules **after** edit. |

---

## 5. Personas and UX principles

| Persona | Design note |
|---------|-------------|
| **Student (teen)** | **Obvious** “Edit text” / “Save” affordances; **no** raw JSON; **short** error messages if validation fails. |
| **Young adult** | Optional **bulk** feel: merged blocks reduce scrolling; **keyboard** focus order when tabbing through lines. |
| **Educator / parent** | **Trust**: edits are **local** to their script; **no** surprise publish. |

**Brand (F-SPEC §1):** **Skeletons and honesty**—if merge **cannot** run safely (e.g. empty text), **say why** in **plain language**. **Clarity first**—one primary action per row (e.g. **Edit** opens **inline** or **modal** editor, not a maze of modes).

---

## 6. Functional requirements

### 6.1 Parser: consecutive same-speaker merging (normalization)

| ID | Requirement | Priority |
|----|-------------|----------|
| **PR-01** | After initial parse (or as a **deterministic post-pass**), **collapse** every **merge run** of `dialogue` elements with the same `characterId` into **one** `dialogue` element. | Must |
| **PR-02** | **Join** text segments with **`"\n\n"`** (double newline) between former segments **unless** product chooses a single space—**default** `"\n\n"` preserves stanza-like breaks users often paste. **Configurable** constant in implementation (document in ADR). | Must |
| **PR-03** | **Trim** leading/trailing whitespace on each segment **before** join; **collapse** accidental duplicate newlines only at **join boundaries** (not inside user text). | Must |
| **PR-04** | Assign **new `element.id`** for the merged element; **remove** superseded ids from **elements** array; **do not** leave orphan `Character` references. | Must |
| **PR-05** | **Stage direction** between two lines of the **same** speaker **does not** merge those lines in **v1** (non-goal NG-01). Order remains: dialogue → stage → dialogue. | Must |
| **PR-06** | **Merge** must be **idempotent**: running the merge pass **twice** yields the **same** model as running it **once**. | Must |
| **PR-07** | **Parse confidence** on merged element: take **lowest** confidence among merged parts **or** recompute as **medium**; document choice (prefer **lowest** to avoid false confidence). | Should |

### 6.2 Edge cases (merge)

| Scenario | Expected behavior |
|----------|-------------------|
| **Only one line** in a run | No change. |
| **Empty `text`** after trim | **Drop** empty segments; if all empty, **drop** element or flag **parse error**—follow ingestion spec empty-dialogue rules. |
| **Different `parseConfidence`** | **PR-07**. |
| **User edits then re-import** | **New** parse produces merge pass again; **user edits** saved in `userEdits` should **not** be silently deleted—see §6.4. |

### 6.3 Review UI: text editing

| ID | Requirement | Priority |
|----|-------------|----------|
| **RV-01** | On **review** screen, each **dialogue** row (and **stage direction** if product enables) exposes **Edit text** (or **inline** edit). | Must |
| **RV-02** | Saving text **updates** `element.text` and **bumps** script `version` (BASE-SPEC §9.1). | Must |
| **RV-03** | **Validation:** max length per element (reasonable cap, e.g. 32k chars) **or** inherit from script body limits; **reject** with **accessible** error. | Must |
| **RV-04** | **Audit:** append `UserEditAudit` entry `{ kind: "edit_text", elementId, detail?, at }` (extend `kind` enum in types if needed). | Must |
| **RV-05** | **Cancel** restores unsaved changes; **unsaved** navigation warning **Should** (browser `beforeunload` or in-app pattern). | Should |
| **RV-06** | **Mobile:** large enough **textarea** or **contenteditable** with **visible** focus; **no** hover-only controls. | Must |

### 6.4 API and persistence

| ID | Requirement | Priority |
|----|-------------|----------|
| **API-01** | **PATCH** `/v1/scripts/:id` accepts **edits** that include **`edit_text`** (or equivalent) with `elementId` + `text`—alongside existing **speaker** corrections. | Must |
| **API-02** | Server **validates** `elementId` exists, **applies** text, **records** audit, returns **updated** `ScriptModel`. | Must |
| **API-03** | **Merge pass** runs **on server** after **parse** (POST script) **and** optionally **after** PATCH if product wants **re-normalize**—**or** merge **only** at parse time; **document** to avoid double-merge with user edits. **Recommendation:** merge **once** at parse; **do not** re-merge on every PATCH unless user triggers **“Re-merge same-speaker lines”**. | Should |

### 6.5 Rehearsal and downstream

| ID | Requirement | Priority |
|----|-------------|----------|
| **DH-01** | **Rehearsal** line iterator **unchanged** in contract: **ordered** `elements`; **fewer** lines after merge **improves** UX. | Must |
| **DH-02** | **Session scope** by **element index** remains valid; **indices** shift after merge—**users** re-saving after parse should **not** break **saved** sessions in flight; **document** that **active** sessions may reference **old** ids. | Should |

---

## 7. User journeys (high level)

1. **Paste / upload** → parse → **merge pass** runs → user sees **fewer** dialogue blocks per speech.  
2. User spots a typo → **Edit text** → save → **audit** recorded → **library** stores updated script.  
3. User **changes speaker** (existing) → **no** automatic merge with neighbor until **re-parse** or **manual** merge tool (future); **v1** avoids surprising auto-merge **after** manual speaker fixes unless explicitly designed.

---

## 8. Acceptance criteria (sample)

| AC | Given | When | Then |
|----|-------|------|------|
| **AC-01** | Parsed output has **three** consecutive `dialogue` elements, same `characterId` | User opens review | **One** merged element is shown (after merge pass). |
| **AC-02** | Two dialogue lines, same speaker, **stage direction** between | User opens review | **Still three** elements (dialogue, stage, dialogue)—**order** preserved. |
| **AC-03** | User edits dialogue text | **Save** | **PATCH** persists; **version** increments; **audit** contains **edit_text**. |
| **AC-04** | Keyboard-only user | Tab to **Edit text**, type, save | **No** mouse required for **core** path. |

---

## 9. Analytics and success metrics (privacy-safe)

| Event | Payload (no raw script body) |
|-------|------------------------------|
| `parse_merge_applied` | `scriptId` hash, `elements_before`, `elements_after`, `merge_count` |
| `review_text_edit_saved` | `scriptId` hash, `element_id` hash, `length_delta` bucket |

**Never** log full **line text** in analytics (BASE-SPEC §7.2).

---

## 10. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| **Over-merge** (user wanted two beats) | **v1** only merges **strict** adjacency; future **“Split line”** tool; **undo** backlog. |
| **Conflict** with **feedback** jobs referencing **old** ids | **Session** stores **snapshot** or **script version**; document **invalidation**. |
| **Performance** on huge scripts | Merge **O(n)** single pass; **pagination** in review unchanged. |

---

## 11. Phased delivery (suggested)

| Phase | Scope |
|-------|--------|
| **P1** | **Merge** post-pass + **PR** requirements + **unit** tests on golden fixtures. |
| **P2** | **Review UI** text edit + **PATCH** `edit_text` + **audit**. |
| **P3** | Optional **split line**, merge **across** single stage direction (policy decision). |

---

## 12. Open questions

1. **Separator:** `"\n\n"` vs single space—**product** trial with **teen** users.  
2. **Stage direction text edit:** Allowed in **v1** or **dialogue-only**?  
3. **Re-merge** button after heavy **manual** edits—**needed** or **confusing**?

---

## Appendix A — Traceability matrix

| This doc | Ingestion spec | F-SPEC |
|----------|----------------|--------|
| G-01, PR-01–06 | §7 ScriptModel, §8 elements | FR-002, FR-003, FR-005 |
| RV-01–06 | §Review S-030 | FR-005, FR-006 |
| §9 | — | Analytics discipline |

---

## Document history

| Version | Date | Summary |
|---------|------|---------|
| 1.0 | 2026-04-04 | Initial spec: same-speaker merge + text edit in review |

---

*End of functional specification.*
