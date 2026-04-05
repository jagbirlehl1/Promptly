# Functional Specification: Play Title & Character Voice Casting (Read-Aloud)

**Product:** **Promptly**  
**Capability:** Users **name the play** associated with a script and assign each character a **voice casting category** (sex/age archetype). The system **uses those categories** to select **read-aloud voices** for partner and AI lines during rehearsal and related flows.  
**Document type:** Functional specification (product & business analysis)  
**Primary audience:** Learners aged **10–25**; copy and controls must be **clear**, **respectful**, and usable in **school and home** contexts.

**Canonical references (must follow):**

| Document | Path |
|----------|------|
| **F-SPEC** (base functional) | [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) |
| **BASE-SPEC** (base technical) | [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md) |
| **TTS strategy** | [ADR 004 — TTS strategy](../adr/004-tts-strategy.md) |

**Related capability specs:**

| Document | Relationship |
|----------|----------------|
| Script ingestion & review | **Play title** and **voice categories** attach to **Script** (or equivalent) and may be set or edited during **review** or **pre-rehearsal** setup. |
| Practice / rehearsal session | **Rehearsal** consumes **per-character voice mapping** when playing partner lines (F-SPEC FR-021, FR-024). |

**Precedence:** If this document conflicts with **F-SPEC**, **F-SPEC** governs until governance updates this file.

---

## 1. Executive summary

Drama learners need scripts to feel **grounded in a real show**—knowing the **play’s name** helps orientation, sharing, and library organization. For **read-aloud** partner lines, **voice variety** that roughly matches **how a character is cast** (age and gender presentation) improves **immersion**, **clarity** (“who is speaking”), and **emotional engagement**, especially for **younger teens** who respond strongly to **distinct, character-consistent** audio.

This specification defines **what users enter**, **how the product stores it**, and **how voice selection uses it**—without prescribing a single TTS vendor (see **BASE-SPEC** / **ADR 004**).

**In scope:** **Play title** field; **voice casting category** per **named character** from a **closed list**; **deterministic mapping** from category to **voice parameters** (browser or cloud TTS); **fallback** when a voice is unavailable; **UX copy** that frames categories as **voice direction**, not identity policing.

**Out of scope:** **Custom uploaded voices**; **per-line** voice overrides; **celebrity impersonation**; **STT accent training**; legal interpretation of **minors’ data** (counsel owns). **Exact** SSML/vendor IDs belong in **technical** design, not here—this spec defines **behavioral requirements**.

**Success looks like:** A user can **label the play**, **assign each character a voice category in one pass**, and **hear partner lines** with **stable, category-appropriate** voices that **persist** across sessions for that script.

---

## 2. Problem and outcome

### 2.1 Problem

| Stakeholder pain | Description |
|------------------|-------------|
| **Learner** | Scripts in the library feel **anonymous** without a **show title**; hard to find the right piece among many uploads. |
| **Learner** | **Monotone or random** TTS for all partner roles breaks **suspension of disbelief** and makes **multi-character** scenes harder to follow. |
| **Director / teacher (indirect)** | Young casts need **obvious, low-friction** casting cues—without requiring **acting jargon** or **long forms**. |

### 2.2 Outcome

| Stakeholder | Outcome |
|-------------|---------|
| **Learner** | **Names the play** once per script (editable); sees it in **library** and **pre-rehearsal** headers. |
| **Learner** | **Assigns voice categories** to characters **before or during** rehearsal prep; hears **distinct** partner voices guided by those choices. |
| **Product** | **Script-level metadata** supports **search/filter** (future), **analytics** (voice feature adoption), and **consistent** voice mapping (FR-024 alignment). |
| **Trust** | Copy explains that categories help **choose a reading voice**—**not** to label real people—and offers **neutral / default** paths. |

---

## 3. Definitions

| Term | Definition |
|------|------------|
| **Play title** | User-provided **name of the play** (e.g. *A Midsummer Night’s Dream*) associated with a **Script** record. Distinct from **file name** or **upload label** unless product merges them by policy. |
| **Character** | A **named speaker** in the parsed script (dialogue attribution), after merge/review rules (script ingestion). |
| **Voice casting category** | One of a **fixed enum** of **read-aloud archetypes** used only to **select TTS voice parameters**. Synonym in UX may be **“Voice for this character”** or **“Sounds like”**—see §8.2. |
| **Voice mapping** | For each `characterId` (or stable character key), the stored **VoiceCastingCategory** plus resolved **TTS voice id / rate / pitch** (implementation detail). |
| **Partner line** | Any **non-user** dialogue (or optionally stage direction if read aloud) played via TTS during rehearsal. |
| **User role** | The **single** character the learner plays; typically **not** given a “partner” TTS voice for their own lines (F-SPEC FR-011)—but may still have a category stored for **consistency** if they switch roles later. |

---

## 4. Voice casting category enum (normative)

The product SHALL support **exactly** the following values for **voice casting category** (storage and APIs use **machine keys**; UI shows **labels** below).

| Machine key | User-facing label (English) | Voice-selection intent (product, not medical) |
|-------------|----------------------------|-----------------------------------------------|
| `man` | Man | Adult male-presenting voice, neutral age |
| `woman` | Woman | Adult female-presenting voice, neutral age |
| `boy` | Boy | Child / young male-presenting voice |
| `girl` | Girl | Child / young female-presenting voice |
| `young_man` | Young man | Young adult male-presenting voice |
| `young_woman` | Young woman | Young adult female-presenting voice |
| `old_man` | Old man | Older male-presenting voice |
| `old_woman` | Old woman | Older female-presenting voice |

**SHALL NOT** require users to pick a category for **every** character in v1 if product chooses **lazy default**—see §7.4—but the **enum** itself is closed for **consistency** and **localization**.

**Optional extension (non-normative for v1):** `neutral` or `unspecified` for **system default** voice—recommended for **chorus**, **narrator**, or when user declines to specify.

---

## 5. Goals and non-goals

### 5.1 Goals

| ID | Goal |
|----|------|
| **VC-01** | User can **enter and edit** a **play title** for a script, visible in **library** and **rehearsal context**. |
| **VC-02** | User can assign **one voice casting category per character** from the **enum in §4**. |
| **VC-03** | **Read-aloud** for **partner lines** uses **voice selection rules** derived from that character’s category (FR-021, FR-024). |
| **VC-04** | **Same character** → **same voice** for the **same script** across sessions (stable mapping). |
| **VC-05** | **Accessible** UI: large controls, **plain language**, **no shame** for changing choices. |
| **VC-06** | **Defaults** are safe: new characters get a **predictable default** category or **unspecified** with **clear** product behavior. |

### 5.2 Non-goals

| ID | Non-goal |
|----|----------|
| **NG-01** | **Guaranteed** acoustic match to **age or gender**—TTS engines vary; product promises **best-effort** mapping. |
| **NG-02** | **User-recorded** or **third-party** voice packs. |
| **NG-03** | **Per-scene** or **per-line** voice (unless a future spec extends). |
| **NG-04** | Using categories for **profiling**, **advertising**, or **non-TTS** purposes. |

---

## 6. Personas and design principles (youth-facing)

| Principle | Application |
|-----------|-------------|
| **Clarity over precision** | Explain: *“This helps the app pick a reading voice for each role.”* Avoid clinical or biological framing. |
| **Agency** | User can **change** title or category **before rehearsal**; changes apply **from next line** or **next session** per implementation (specify in release notes). |
| **Inclusion** | Categories are **voice-direction** tools; **F-SPEC** brand rules on **respect** apply. Consider **help text**: *“Pick what fits how you’re staging the role.”* |
| **School-safe** | No **graphic** content in this flow; **COPPA/GDPR** minimization—**play title** is user content; store **only** enum keys for categories, not free-text **gender** descriptions. |
| **Cognitive load** | **One screen** or **inline panel** to set **all characters** when possible; **progress** indicator if many roles. |

---

## 7. Functional requirements

Requirements **PV-xxx** trace to **F-SPEC** rehearsal / TTS expectations where applicable.

### 7.1 Play title

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| **PV-01** | User can **enter** a play title when **creating** or **editing** a script (or dedicated metadata step). | Title **persists** on save; empty title is **allowed** or **blocked** per product policy—if blocked, show **inline validation**. |
| **PV-02** | Play title is **editable** after initial save. | **PATCH** (or equivalent) updates title; **audit** trail records change if script audit exists. |
| **PV-03** | Play title appears in **library list** and **script detail** (and **rehearsal header** if space allows). | **Truncation** with tooltip or expand for long titles. |
| **PV-04** | **Max length** enforced (e.g. 120–200 chars) with **counter** or error message. | No server errors on boundary; **sanitization** of dangerous characters per API standards. |

### 7.2 Voice casting categories (capture)

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| **PV-10** | For each **character** in the script’s cast list, user can set **one** category from **§4**. | UI shows **all** characters extracted from parsed script; **none** missing from the list unless explicitly **merged** by parser rules. |
| **PV-11** | Categories persist **per script** and **per character id** (stable across text edits that preserve id—see script merge rules). | Reloading page shows **saved** categories; **id remap** after parse **must** be documented if categories can orphan. |
| **PV-12** | User can **change** a category at any time **before rehearsal** (and optionally during rehearsal if product allows—default **pre-session only** to reduce state bugs). | Changing category updates **voice** for **subsequent** partner lines per **PV-30** series. |
| **PV-13** | **Screen reader**: category control is **labeled** with character name + role description. | WCAG-minded labeling (exact level per product standard). |

### 7.3 Voice-guided read-aloud (behavior)

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| **PV-20** | When playing a **partner** dialogue line, TTS **selects voice** using the **assigned category** for **that line’s character**. | **Manual test**: two characters with different categories produce **audibly distinct** voices on a platform with sufficient **voice inventory** (where technically possible). |
| **PV-21** | If category is **missing** or **unspecified**, use **product default** (e.g. **device default** voice or **neutral** mapping). | No crash; **deterministic** default per OS/browser documented in **technical** appendix. |
| **PV-22** | **Stability:** same character + same category → **same resolved voice** for a given **script version** and **client** (best-effort across Web Speech vs cloud). | Document **limitations** (e.g. iOS voice list changes on OS upgrade). |
| **PV-23** | **Stage directions** (if read aloud) use **narrator** or **default** voice unless product assigns **per-block** rule—**must** be defined in UX copy. | Consistent behavior in **FR-020** rehearsal flow. |
| **PV-24** | **Rate / pitch** optional tuning per category band (implementation) to reinforce **age** (e.g. slightly higher pitch for `boy`/`girl`) **without** caricature—**tone** guidelines for vendor prompts. | QA listens for **non-offensive** defaults; **no** stereotype exaggeration as success criterion. |

### 7.4 Defaults and migration

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| **PV-30** | **New** characters detected after re-parse receive **default** category (`unspecified` or heuristic from **speaker label**—optional future) or **prompt** user on next visit. | No **silent wrong voice** without user action—if heuristic fails, fall back to **PV-21**. |
| **PV-31** | Existing scripts **without** categories: **backfill** UI shows **“Set voices”** badge in library until resolved **or** auto-default per **PV-21**. | Product chooses **one** policy; document in **release notes**. |

---

## 8. User journeys (narrative)

### 8.1 Happy path: new script

1. User completes **ingest / parse** (existing flow).  
2. On **Review** (or **metadata** step), user enters **play title**.  
3. User opens **“Cast voices”** (or inline section): for each character, selects category from **dropdown** or **card picker** (icons optional; **text labels** required).  
4. User saves; starts **rehearsal**; **partner lines** use mapped voices.

### 8.2 Copy and framing (recommended)

- **Section title:** “**Voices for each role**” or “**How should each character sound?**”  
- **Helper:** “**This helps choose the reading voice for lines you’re not playing.**”  
- **Avoid:** implying the user is **defining gender identity**; **prefer** staging/casting language.

### 8.3 Edge cases

| Situation | Expected behavior |
|-----------|-------------------|
| **One actor, many names** (e.g. disguise) | **Same character id** → one category; if parser splits, user may set **same** category twice or product offers **merge** (future). |
| **Non-binary or ambiguous roles** | User picks **closest** voice intent or **default**; product may add **`neutral`** in a later revision. |
| **TTS has no matching voice** | **Best match** + **ADR 004** fallback; optional **toast**: “Using your device’s closest voice.” |

---

## 9. Data model (conceptual)

| Entity / field | Description |
|----------------|-------------|
| `Script.playTitle` | String, nullable per policy |
| `ScriptCharacterVoice` | `(scriptId, characterId)` → `voiceCastingCategory` enum |
| Rehearsal session | May **snapshot** mapping at session start for **reproducibility** (optional product decision) |

**Privacy:** **No** requirement to store **why** a user picked a category; **do not** send categories to **analytics** in identifiable form without **consent** and **policy** review.

---

## 10. Analytics (privacy-preserving)

| Event (example) | Use |
|-------------------|-----|
| `voice_casting_completed` | **Aggregate** only: count of scripts with **all** categories set (boolean), not per-category **distribution** tied to **user id** unless necessary and allowed. |
| `play_title_set` | Boolean or length bucket—**not** raw title in analytics. |

---

## 11. Dependencies and risks

| Dependency | Risk | Mitigation |
|------------|------|------------|
| **Web Speech voice list** | Sparse on some devices | **ADR 004** cloud path; **honest** UX copy |
| **Character id stability** | Re-parse changes ids | **PV-11** / migration rules; **user communication** |
| **Cultural sensitivity** | Enum feels reductive | **Copy**, future **`neutral`**, **user research** with teens |

---

## 12. Acceptance summary (release checklist)

- [ ] Play title **CRUD** meets **PV-01–PV-04**.  
- [ ] Per-character category UI meets **PV-10–PV-13**.  
- [ ] Partner-line TTS **uses** mapping **PV-20–PV-24** with **documented** fallback **PV-21**.  
- [ ] Defaults / legacy scripts **PV-30–PV-31** decided and implemented.  
- [ ] **Accessibility** and **minor-friendly** copy reviewed.  
- [ ] **Technical** design links voice enum → **TTS parameters** (separate doc / ADR update).

---

## 13. Open questions (for discovery)

1. **When** to prompt: **review only** vs **blocking modal** before first rehearsal?  
2. Add **`neutral` / `unspecified`** to enum for **explicit** opt-out?  
3. **Snapshot** voice mapping at **session start** vs **live read** from script?  
4. **Localization** of labels for **non-English** UI while **English** rehearsal remains default?

---

**Document control**

| Version | Date | Author | Notes |
|---------|------|--------|-------|
| 0.1 | 2026-04-04 | Product / BA | Initial functional spec |
