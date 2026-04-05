# Functional Specification: Script Deletion, Interactive Vocalized Rehearsal & Permission UX

**Product:** **Promptly**  
**Capability bundle:** (1) **Delete saved scripts**, (2) **Interactive rehearsal** where **other characters’ lines are vocalized by the system** after the user completes their turn, and (3) **Camera/microphone permission UX** that **does not nag** on every session when access is already granted—while **legal consent and terms** for capture are finalized separately.  
**Document type:** Functional specification (product & business analysis)  
**Primary audience:** Learners **10–25**; flows, copy, and safeguards must remain appropriate for **minors** and **school** contexts per the base product specification.

**Canonical references (must follow):**

| Document | Path |
|----------|------|
| **F-SPEC** (base functional) | [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) |
| **BASE-SPEC** (base technical) | [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md) |

**Related capability specs:**

| Document | Relationship |
|----------|--------------|
| [Script ingestion & parsing](./promptly-script-ingestion-functional-spec.md) | Defines **ScriptModel**, **library**, and **ownership** of scripts. |
| [Practice session (from saved script)](./promptly-practice-session-functional-spec.md) | **Session** creation, **role** choice, **scope**, handoff to rehearsal. |
| [Parse & review enhancement](./promptly-script-parse-review-enhancement-functional-spec.md) | **Element ids** and script edits—relevant to **session scope** and **rehearsal line mapping**. |

**Precedence:** If this document conflicts with **F-SPEC**, **F-SPEC** governs until governance updates this file.

---

## 1. Executive summary

This specification describes three product behaviors that together improve **trust**, **immersion**, and **day-to-day usability**:

1. **Script deletion** — Users can **remove** scripts they no longer need from **My scripts**, with predictable consequences for **linked practice sessions** and **data minimization**.

2. **Interactive vocalized rehearsal** — The rehearsal experience becomes **conversational**: after the user **finishes their line** (detected via speech or confirmed manually), the **system speaks the next non-user lines** (text-to-speech) until it is again the **user’s turn**, matching F-SPEC **Journey B** (§9.2) and **FR-020–FR-022**, with explicit sequencing rules.

3. **Permission UX discipline** — The app **does not** surface an in-app “allow camera/mic” flow **on every** rehearsal start when the browser/OS has already **granted** persistent permission. In-app prompts and **system settings** guidance appear when access is **blocked**, **denied**, or **unavailable**—reducing fatigue and supporting **FR-042** without contradicting future **Terms & Conditions** and **parental consent** flows (F-SPEC §6).

**Out of scope here (by design):** Final **legal copy** for Terms & Conditions, **parental consent** capture mechanics, and **vendor selection** for STT/TTS (see **§10 Non-goals**). Those ship in a **legal/consent** milestone; this spec defines **product behavior** and **acceptance criteria** so engineering and design can implement consistently.

**Success looks like:** Users can **clean up** their library safely; rehearsal **feels like a scene** with **audible partners**; and **permission friction** drops for returning users while **blocked** users get a **clear, calm** path to fix settings.

---

## 2. Problem and outcome

### 2.1 Problems

| Problem | Impact |
|---------|--------|
| **No deletion** | Library clutters with drafts and duplicates; users feel they **lose control** of their content (F-SPEC trust themes). |
| **Silent AI lines** | If other roles are **text-only**, younger users and **ear learners** get a weaker **immersive rehearsal** than promised (F-SPEC §9.2). |
| **Repeated permission prompts** | Asking for camera/mic **every session** trains users to **dismiss** dialogs and erodes trust—especially for **kids** who may not control OS settings. |

### 2.2 Outcomes

| Stakeholder | Outcome |
|-------------|---------|
| **Learner** | **Owns** their script list; rehearses with **heard** partner lines; **isn’t nagged** when permissions are already OK. |
| **Parent / school** | Deletion and capture behavior stay **explainable**; permission UX aligns with eventual **T&C** without premature legal text in-app. |
| **Product** | **Analytics** can measure **interactive rehearsal** adoption and **permission help** usage without storing **raw script text** in logs (BASE-SPEC §7.2 patterns). |
| **Engineering** | Clear **state machines** for **turn-taking** and **PermissionState** reduce inconsistent implementations across browsers. |

---

## 3. Definitions

| Term | Definition |
|------|------------|
| **Saved script** | A **Script** record owned by the user, containing **ScriptModel** (ingestion spec). |
| **Script deletion** | **Hard delete** of the script record and parsed content **for that user** (see **§6.1** for cascades). |
| **Practice / rehearsal session** | Runtime **Session** linked to `scriptId` and **user character** (practice session spec; F-SPEC §9). |
| **User turn** | A **dialogue line** (or defined segment) assigned to the **user’s character** for this session. |
| **AI turn** | Lines for **non-user** characters **in scope**—F-SPEC **FR-021**. |
| **Interactive vocalization** | **TTS playback** of **AI turn** content **after** the preceding **user turn** is considered **complete** (see **§5**). |
| **End-of-turn (EoT)** | The moment the system decides the user has **finished** their line: e.g. **manual advance**, **voice activity detection (VAD)** silence threshold, or **explicit “Done”** control. |
| **Permission state** | Browser-reported state: e.g. **granted**, **denied**, **prompt** (not yet decided), or **unsupported**—mapped per **§7**. |
| **Blocked capture** | Microphone and/or camera access is **not** available for recording **user turns** when the product requires it—because of **denied** permission, **revoked** permission, **hardware absence**, or **policy** (e.g. insecure context). |

---

## 4. Goals and non-goals

### 4.1 Goals

| ID | Goal |
|----|------|
| **G-01** | User can **delete** a saved script from the library with **confirmation** and **clear consequence copy** (sessions, practice entry points). |
| **G-02** | Deletion is **authorized** (owner-only) and **irreversible** by default (no “trash” scope in v1 unless product adds it explicitly). |
| **G-03** | **AI lines** are **vocalized** via **TTS** after **EoT** on the previous line, in **script order** within **session scope** (F-SPEC **FR-020**, **FR-021**). |
| **G-04** | **User lines** still require **user speech** (and video when enabled) per **FR-022** before advancing—**interactive** behavior does **not** auto-skip user turns. |
| **G-05** | User can **replay** the last **AI** line (**FR-025**) without breaking line order. |
| **G-06** | **Permission UI** appears when capture is **blocked** or **at risk** (first need), **not** on every visit if **already granted**. |
| **G-07** | **Graceful degradation**: **audio-only** rehearsal if camera denied but mic OK (**FR-049** alignment); **text fallback** if TTS fails. |
| **G-08** | **Minor-friendly** copy: short sentences, **no shame** for denial or mistakes. |

### 4.2 Non-goals (this document)

| ID | Non-goal |
|----|----------|
| **NG-01** | Final **Terms & Conditions** or **privacy policy** text—**referenced** only; legal owns publication timing. |
| **NG-02** | **Parental consent** workflow UI beyond **high-level** gates already in F-SPEC §6 (detailed flows = separate legal/consent spec). |
| **NG-03** | **Voice cloning** or **per-actor celebrity voices**—use **default/system** or **product voice pack** within technical limits (**FR-024** scope). |
| **NG-04** | **Real-time duet** or **simultaneous** multi-speaker audio (sequential **turn-taking** only). |
| **NG-05** | **Offline** full TTS/STT—may be **limited**; communicate honestly (**FR-041** alignment). |
| **NG-06** | **Soft-delete / archive** scripts in **v1**—may be a **Should** later; default is **hard delete** unless product revises. |

---

## 5. Interactive vocalized rehearsal — product behavior

### 5.1 Alignment with F-SPEC Journey B (§9.2)

F-SPEC states that for **AI lines**, the system **reads/plays** them (TTS) and/or shows text. This capability makes **audible playback the default** for AI turns **once the user has completed the preceding user turn** (when that turn exists in order).

**Ordering rules (must):**

1. **Line iterator** follows **session scope** and **script element order** (practice session spec; **FR-020**).  
2. When the **current line** is an **AI turn**, the system **plays TTS** (and may show text in parallel). **No** user mic capture is required **for that line**.  
3. When the **current line** is a **user turn**, the system **waits** for **EoT** (**FR-022**)—then advances.  
4. **After** a **user turn** completes, if the **next** line(s) are **AI turn(s)**, the system **vocalizes them in sequence** until the next **user turn** or **end of scoped content**.  
5. **Stage directions** are **not** spoken by default (**Should** offer a setting: **read stage directions** on/off for accessibility and coaching).

### 5.2 End-of-turn (EoT) — acceptable mechanisms

| Mechanism | Priority | Notes |
|-----------|----------|--------|
| **Manual advance** (“Next line” / “Done”) | **Must** (accessibility, noisy rooms) | Always available; does **not** require perfect STT. |
| **VAD / silence-based** auto-advance | **Should** | Configurable threshold; **off** or **lenient** for younger users if product toggles exist. |
| **STT match** to expected line | **Could** | Helpful for “did they finish?”—not required for MVP if manual path exists. |

**Acceptance:** A user in a **noisy** environment can still complete rehearsal **without** false auto-advances.

### 5.3 Failure and edge cases

| Situation | Expected behavior |
|-----------|-------------------|
| **TTS fails** (network, quota) | Show line **text** prominently; offer **Retry audio**; log **failure** without raw script body (hashed ids only). |
| **User abandons mid-line** | **Pause**/**Abandon** flows (**FR-023**) unchanged; no infinite TTS loop. |
| **Long AI block** (many consecutive AI lines) | Play **sequentially**; optional **Skip to my next line** (**Could**) for power users—**not** default for kids if it encourages skipping practice. |

---

## 6. Script deletion — product behavior

### 6.1 Scope of deletion

| Entity | On script delete |
|--------|------------------|
| **Script record** | **Removed** (hard delete). |
| **Parsed ScriptModel** | Removed with script. |
| **Linked Session records** | **Must** define: **cascade delete** **or** **block delete** if active sessions exist. **Recommendation:** **Soft-block** delete if **active** session references script, with message: “Finish or abandon practice first.” **Alternatively:** cascade with **warning** in confirmation dialog—pick **one** policy per product risk tolerance. |
| **Feedback artifacts** | If stored **per session**, follow **retention** policy (F-SPEC §10); deletion must **not** leave **orphan** user-visible broken links in **history** UI. |

### 6.2 User experience

| Step | Requirement |
|------|-------------|
| **Entry** | From **My scripts** (or script detail), user chooses **Delete** (destructive styling). |
| **Confirmation** | **Modal** with **irreversible** warning; **Cancel** is default focus (or equivalent accessible pattern). |
| **Outcome** | **Success** toast/message; list **updates** immediately; **no** silent failure. |
| **Errors** | **403** if not owner; **404** if already deleted; **409** if policy blocks (active session)—**plain-language** recovery. |

### 6.3 API (high level — BASE-SPEC alignment)

- **DELETE `/v1/scripts/{id}`** (or equivalent) — **idempotent**: second delete returns **404** or **204** per API style guide.  
- **Authorization:** **Owner-only** (BASE-SPEC §11).  
- **OpenAPI** updated alongside implementation.

---

## 7. Camera and microphone — permission UX

### 7.1 Principle: prompt when blocked, not every time

| State | In-app “permission education” / system settings prompt |
|-------|--------------------------------------------------------|
| **Granted** (persistent) | **Do not** show a **blocking** pre-rehearsal permission **wizard** every session. Optional **one-line reminder** in settings only (“Mic enabled for rehearsal”) — **Should**, not **Must**. |
| **Prompt** (not yet asked) | On **first** need for capture, trigger **getUserMedia** (or successor API) **once** in context; if browser shows **native** prompt, **avoid** duplicate modals **on top** unless legally required later. |
| **Denied** / **Blocked** | Show **calm** explainer: **why** rehearsal needs mic (and camera if multimodal), link to **browser/OS** help, **Try again** after user changes settings. **No** guilt language. |
| **Camera denied, mic OK** | Offer **audio-only** path (**FR-049**); adjust feedback expectations in UI. |

### 7.2 Relationship to Terms & Conditions

- **Before** public launch, **T&C** will include **capture**, **analysis**, and **deletion** commitments (F-SPEC §10).  
- **This spec** does **not** duplicate legal text; it requires **engineering** to **reserve** hooks (e.g. **consent version** id on session start) if BASE-SPEC demands auditability.  
- **In-app** permission prompts should **not** claim legal obligations **not** yet approved—use **functional** rationale (“Hear your line,” “Coach your delivery”) consistent with F-SPEC **UX note** under §6.

### 7.3 Technical notes (non-binding for product readers)

- Use **Permissions API** where available to **read** `microphone` / `camera` **without** re-prompting.  
- **Do not** rely solely on **localStorage** flags (“user said OK”)—**browser state** is source of truth for **prompt vs granted**.  
- **Safari / iOS** quirks: document **known** limitations in implementation notes (separate engineering doc).

---

## 8. Functional requirements (traceability)

| ID | Requirement | F-SPEC / parent |
|----|-------------|-----------------|
| **PR-01** | User can **delete** an owned script from the library with **confirmation**. | Trust; **FR-043** spirit (user control). |
| **PR-02** | Deletion is **owner-only**; others receive **403**. | BASE-SPEC §11 |
| **PR-03** | **DELETE** script API + **list** refresh in UI. | BASE-SPEC §10 |
| **PR-04** | **Linked sessions** policy documented and implemented (**cascade** vs **block**). | Practice session spec |
| **PR-05** | **AI lines** are **spoken** via **TTS** after **EoT** on prior **user** line when next lines are **AI** turns. | **FR-021**, §9.2 |
| **PR-06** | **User lines** require **EoT** before leaving user turn (**FR-022**). | FR-022 |
| **PR-07** | **Manual EoT** always available. | Accessibility |
| **PR-08** | **Replay** last **AI** line (**FR-025**). | FR-025 |
| **PR-09** | **No** full **permission** modal on every rehearsal when **granted** persists. | **FR-042** |
| **PR-10** | **Blocked** capture shows **recovery** UI, not a dead end. | FR-042, FR-049 |
| **PR-11** | **Analytics**: events e.g. `script_deleted`, `rehearsal_tts_played` (counts/hashes only; **no** raw dialogue). | BASE-SPEC §7.2 |

---

## 9. Acceptance criteria (sample)

| AC | Criterion |
|----|-----------|
| **AC-01** | Deleting a script removes it from **My scripts** for that user and cannot be recovered via **normal** UI (unless product adds trash later). |
| **AC-02** | Non-owner cannot delete (verified by **403** and UI hidden). |
| **AC-03** | In rehearsal, after user completes a **user line**, the **next AI line** **plays audio** within expected latency (product SLA TBD). |
| **AC-04** | With **mic already granted**, starting rehearsal **does not** show a **blocking** “Allow microphone” **every time**. |
| **AC-05** | With **mic denied**, user sees **one** clear recovery path and can still understand **why** practice is limited. |
| **AC-06** | **WCAG**: permission and deletion dialogs are **keyboard**-reachable; focus management on open/close. |

---

## 10. Open questions (for product / legal)

| # | Question |
|---|----------|
| **Q-01** | **Cascade** vs **block** delete when **draft/active** sessions exist? |
| **Q-02** | Should **stage directions** be **spoken** by default for **blind/low-vision** users only, or global toggle? |
| **Q-03** | **TTS voice** selection: **per character** (**FR-024**) in v1 or **single** voice? |
| **Q-04** | Minimum **age** for **solo** permission recovery without parent (if any)—**legal**. |

---

## 11. Document history

| Version | Date | Summary |
|---------|------|---------|
| **1.0** | 2026-04-04 | Initial specification: script deletion, interactive TTS rehearsal, permission UX discipline; T&C deferred to finalization milestone. |

---

*End of functional specification.*
