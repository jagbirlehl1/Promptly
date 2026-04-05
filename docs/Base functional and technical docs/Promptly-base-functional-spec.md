# Functional Specification: Promptly

**Product name:** **Promptly** — AI-powered dramatics rehearsal and coaching.  
**Document type:** Functional specification (product + business analysis)  
**Product form:** Progressive Web App (PWA) with AI-driven multi-role rehearsal  
**Primary audience:** Learners practicing dramatics aged **10–25** (including kids and young adults; design for clarity, safety, and age-appropriate UX)

---

## 1. Product identity and branding

**Naming and positioning**

- **Promptly** is the customer-facing name in all surfaces: PWA shell, install prompt, system permissions, marketing copy, parent communications, and in-app headings.
- **Tagline (suggested):** *Your line. Your scene. Your growth.* — or equivalent short line approved by brand; must reinforce **cues**, **confidence**, and **practice** (not generic “AI chat”).
- **One-liner:** Promptly is the browser app where you **upload a script**, **pick your role**, and **rehearse opposite AI castmates**, then get **grounded feedback** on your delivery.

**Brand voice**

- **Warm, direct, encouraging** — like a supportive drama coach, never sarcastic or judgmental.
- **Plain language** for ages 10–25; avoid jargon unless explained (e.g. “projection” with a short gloss).
- **Specific over hype** — copy reflects the product truth: script-based rehearsal, private-by-default, recordings deleted after analysis.

**Visual and UX principles (modern product design)**

| Principle | Application in Promptly |
|-----------|------------------------|
| **Clarity first** | One primary action per screen; script parsing, character choice, and “Go” are impossible to confuse. |
| **Calm density** | Generous spacing, readable type scale, no clutter during rehearsal (focus on the current line). |
| **Responsive, mobile-first** | Touch targets, thumb-friendly controls, rehearsal mode works in portrait or landscape as appropriate. |
| **System respect** | Honor `prefers-reduced-motion`, `prefers-color-scheme`, and OS font scaling where feasible. |
| **Accessible by default** | WCAG 2.2 AA as the target for color contrast, focus order, labels, and captions; rehearsal feedback readable without color alone. |
| **Purposeful motion** | Subtle transitions for state changes (e.g. line advance, session complete); no gratuitous animation. |
| **Skeletons and honesty** | Loading states for parse, session join, and feedback generation; never fake instant results. |
| **Trust surfaces** | Privacy, age, and deletion promises are **visible and consistent** with the same wording as legal/policy docs. |

**Brand artifacts (delivery)**

- **Wordmark:** Promptly logotype + optional mark (implementation in design system).
- **Color system:** Semantic tokens (e.g. `primary`, `surface`, `success`, `warning`) — not raw hex in components — for light/dark or high-contrast variants.
- **Typography:** Modern, highly legible UI font; optional distinct display style for hero/onboarding only.
- **Iconography:** Simple, consistent stroke icons; microphone/camera/“your line” cues instantly recognizable.

---

## 2. Executive summary

**Promptly** is a **browser-based PWA** that lets a learner **upload a play script**, **choose their character**, and **rehearse by speaking their lines** while an **AI performs all other roles** in sequence. After the session, **Promptly** delivers **structured feedback** on stage-acting dimensions (voice, presence, timing, etc.) with **actionable suggestions and concrete examples** tied to what they did in that run.

**Session scope:** **5–10 pages** of script per practice session (cost and latency bounds).  
**Analysis:** **Video and audio** are in scope for delivery analysis; **raw recordings are not saved** after analysis and are **explicitly deleted**.  
**Language:** **English only** (initial release).

**Success criteria (product):**

- A solo learner can complete a full “run-through” without another human present.
- Character assignment is explicit and stable for the session.
- Post-session feedback feels specific (references their performance), not generic.
- The experience works on common phones, tablets, and desktops as an installable PWA.

---

## 3. Problem statement

**Problem:** Dramatics practice usually requires scene partners, a director, or class time. Solo practice is hard to sustain, and self-assessment of delivery is unreliable without structured feedback.

**Opportunity:** Combine **script-grounded AI dialogue** with **speech and video capture** and **performance analytics** to simulate a cast read-through and give coaching-level feedback after each session.

---

## 4. Goals and non-goals

### 4.1 Goals

| Goal | Description |
|------|-------------|
| **Script-first workflow** | User supplies the script; Promptly parses roles and lines and drives the scene. |
| **Clear role ownership** | User picks one character; AI plays everyone else consistently. |
| **Immersive rehearsal** | Turn-taking flow: AI cues, user speaks, scene advances. |
| **Coaching feedback** | End-of-session report on multiple acting dimensions with examples and next steps. |
| **Responsible capture** | Video/audio used for analysis only; **no retention of raw recordings** post-analysis. |

### 4.2 Non-goals (initial release)

- Replacing a human director or live audience feedback.
- Collaborative multi-user live sessions (possible future phase).
- Licensing or selling commercial scripts (user-provided content only).
- Languages other than **English** in MVP.

---

## 5. User personas

| Persona | Needs | Constraints |
|---------|--------|-------------|
| **Student (teen)** | Practice for audition or class; wants quick setup and encouraging tone | Attention span, privacy (school device), may need simpler language |
| **Young adult / hobbyist** | Deeper feedback; may upload longer scenes | Expects export/share of notes |
| **Educator (secondary)** | Assign scenes; review progress (future); safe use in class | Moderation, COPPA/FERPA-style considerations |

*Design implication:* Defaults should support **minors** (clear consent flows, no public posting of recordings by default, **parental consent** for users under 18).

---

## 6. Age gate and parental consent

**Product positioning**

- **Target age:** **10–25** (inclusive). **Below 10:** not served. **Above 25:** out of Promptly’s positioning (recommend soft messaging vs hard block per legal review).

**Age gate**

| ID | Requirement |
|----|-------------|
| **FR-050** | Collect **date of birth** or age band + verification flow per legal/compliance sign-off. |
| **FR-051** | **Reject or restrict** accounts self-identified as **under 10** (exact mechanism: product/legal). |

**Parental consent (minors)**

- For users **under 18**, require **verifiable parental/guardian consent** before **account activation** and before **camera/microphone** use for the first time, consistent with COPPA/GDPR-Kids practices as applicable.
- **18–25:** Standard **adult** consent to terms and privacy; **no** parental workflow.

| ID | Requirement |
|----|-------------|
| **FR-052** | **Minor path (10–17):** Parent/guardian email (or approved method) for consent; account remains **limited** until consent recorded. |
| **FR-053** | Parent communication: **what Promptly does**, **data practices**, **no retention of raw recordings** after analysis. |
| **FR-054** | Re-consent or annual reminder where policy requires; document in admin/legal spec. |

**UX note:** Short, plain-language explanations of why camera/mic are needed and that **recordings are deleted** after feedback.

---

## 7. Script length and session scope

**Policy**

- **Per session**, supported script size is **5–10 pages** (planning assumption: standard printed pages; engineering defines exact token/character caps for cost and latency).
- **User-facing behavior:** At upload/paste, validate length; if over limit, user must **select a subset** (act/scene/page range) or **trim** until within bounds before starting.

| ID | Requirement |
|----|-------------|
| **FR-007** | Enforce **5–10 page** equivalent maximum per practice session; block or guide reduction when exceeded. |
| **FR-008** | Show **estimated** read time and **analysis time** so expectations are set. |

---

## 8. Language scope

| ID | Requirement |
|----|-------------|
| **FR-060** | **English only** for: UI, STT, TTS, script parsing assumptions, and feedback generation in MVP/initial release. |
| **FR-061** | Reject or warn on **non-English** scripts (detection heuristic) to avoid poor STT/feedback quality. |

---

## 9. High-level user journeys

### 9.1 Journey A — New practice session

1. Open **Promptly** → **Start practice** (after age/consent as required).
2. **Upload script** (file or paste) within **5–10 pages**.
3. Promptly **parses** script into structure: title, characters, ordered lines/dialogue blocks.
4. User **selects character** to play.
5. User **confirms** scene boundaries if subset selection was used.
6. User **starts session** → role-play begins.

### 9.2 Journey B — Active rehearsal

1. Promptly displays **current line context** (who speaks, stage direction if present).
2. For **AI lines**: system **reads/plays** them (TTS) and/or shows text (user preference).
3. For **user lines**: Promptly **prompts** (“Your line”), captures **microphone + camera** (per permissions) for **delivery analysis**, and **records** until end-of-line (manual advance or VAD).
4. **Repeat** until end condition (end of selection, user stop, or error).

### 9.3 Journey C — Feedback

1. Session ends → **processing** indicator.
2. Raw **video/audio deleted** after analysis per policy; user sees confirmation where applicable.
3. User receives **feedback report**: scores or qualitative ratings, strengths, improvements, **examples** (“At line X…”).
4. Optional: **save session** (non-raw artifacts per policy), **export PDF**, **retry same scene**.

---

## 10. Video and audio capture; retention policy

**Policy**

- **In scope:** **Delivery analysis** using **both audio and video** during user turns (e.g. prosody, clarity, facial expression, eye line, posture—exact signals in ML/UX spec).
- **Retention:** **Video and audio are not stored after analysis.** Once the **feedback report** (and any permitted non-raw artifacts) is produced, **original recordings are explicitly deleted** from servers and, where applicable, **cleared from device** per policy.

**Allowed post-session artifacts (non-raw, configurable)**

- Transcripts, timing metadata, **derived features** (scores, labels), and **feedback text** may be retained **only if** separate consent allows; default favors **minimal retention** for minors.

| ID | Requirement |
|----|-------------|
| **FR-045** | Session captures **microphone + camera** (with permissions) for user turns used in **delivery analysis**. |
| **FR-046** | System processes recordings **only** to produce analysis and feedback; **no long-term storage** of raw video/audio. |
| **FR-047** | After successful analysis (or terminal failure with user notification), system **deletes** raw recordings per **defined SLA** (e.g. within minutes); user sees **“Recordings deleted”** confirmation. |
| **FR-048** | Privacy copy states clearly: **recordings are not kept** after coaching; what *may* be kept is listed (e.g. transcript if user opts in). |
| **FR-049** | **Fallback:** If camera denied, session may continue **audio-only** with adjusted feedback scope (documented in UI). |

**Non-functional:** Deletion must be **verifiable** in backend design (lifecycle hooks, no backups of raw media beyond short-lived processing, or encrypted ephemeral buffers).

---

## 11. Functional requirements

### 11.1 Script ingestion and parsing

**See also:** [Functional specification: Script ingestion & parsing](../promptly-script-ingestion-functional-spec.md).

| ID | Requirement | Priority |
|----|-------------|----------|
| **FR-001** | User can upload a script file (e.g. PDF, TXT, DOCX) and/or paste plain text. | Must |
| **FR-002** | System extracts **character names** and associates **dialogue** blocks with each character. | Must |
| **FR-003** | System preserves **order** of lines as in the script. | Must |
| **FR-004** | System captures **stage directions** as metadata (display-only or light influence on AI behavior). | Should |
| **FR-005** | If parsing is ambiguous, user can **manually correct** character tags for specific lines. | Should |
| **FR-006** | User can name/save the imported script as a **library item** for reuse. | Should |

**Acceptance:** Given a typical two-character scene with clear “CHARACTER NAME:” prefixes, Promptly lists both characters and assigns lines without manual fix in ≥90% of internal test scripts (QA target).

---

### 11.2 Character selection

**See also:** [Functional specification: Practice role-play session (from saved script)](../promptly-practice-session-functional-spec.md) — entry from library, scope, and handoff to rehearsal.

| ID | Requirement | Priority |
|----|-------------|----------|
| **FR-010** | After parsing, user sees a **list of characters** detected in the script. | Must |
| **FR-011** | User **selects exactly one** character they will perform for this session. | Must |
| **FR-012** | System shows **line count** or approximate **speaking time** per character to aid choice. | Should |
| **FR-013** | User can **change** selected character **before** session start; not mid-session without reset (unless explicitly designed). | Must |

---

### 11.3 Practice session (role-play engine)

| ID | Requirement | Priority |
|----|-------------|----------|
| **FR-020** | Session advances **line-by-line** in script order. | Must |
| **FR-021** | For lines assigned to **non-user** characters, the **AI fulfills** those roles (voice and/or text). | Must |
| **FR-022** | For lines assigned to the **user’s character**, Promptly **waits for user speech** (and video when enabled) before continuing. | Must |
| **FR-023** | User can **pause**, **resume**, and **abandon** session with confirmation. | Must |
| **FR-024** | User can control **TTS** (voice, rate, optional style per AI character—within technical limits). | Should |
| **FR-025** | User can **replay** the last AI line (e.g. “Again”). | Should |
| **FR-026** | Optional: **hint** for user line (first word or paraphrase) if stuck. | Could |

**Session end conditions:** End of selected range; user taps **Finish**; fatal parse/runtime error.

---

### 11.4 Feedback and coaching

| ID | Requirement | Priority |
|----|-------------|----------|
| **FR-030** | After session, system presents a **structured feedback** screen. | Must |
| **FR-031** | Feedback covers **multiple dimensions** of stage performance (see multimodal table below). Each dimension notes **audio-only** vs **multimodal** when camera was off. | Must |
| **FR-032** | Each dimension includes **qualitative assessment** (strengths / growth areas), not only a number. | Must |
| **FR-033** | Feedback includes **specific examples** tied to the session (quoted line, timestamp, or “early in Scene 1”). | Must |
| **FR-034** | Feedback includes **actionable suggestions** (drills, breath, emphasis) referencing **their** delivery. | Must |
| **FR-035** | Tone is **constructive**; avoid shaming language (especially for youth). | Must |
| **FR-036** | Optional: **1–3 priority** “focus for next run” items. | Should |

**Multimodal feedback dimensions (illustrative)**

| Dimension | Audio | Video |
|-----------|--------|--------|
| Clarity / articulation | Primary | Supporting |
| Projection / dynamics | Primary | — |
| Pacing / rhythm | Primary | — |
| Emotional truth / interpretation | Primary | Primary |
| Physical presence / blocking hints | — | Primary (scope with care) |
| Eye line / engagement | — | Should (if face in frame) |

**Acceptance:** Report must cite **at least two** concrete moments from the session for any “needs improvement” area (or state clearly when audio/video was unusable).

---

### 11.5 PWA and platform

| ID | Requirement | Priority |
|----|-------------|----------|
| **FR-040** | App is **installable**, **responsive**, and works on **mobile Safari** and **Chrome**. | Must |
| **FR-041** | **Offline:** at minimum offline viewing of last report or cached scripts if feasible; full offline AI may be limited—communicate honestly. | Should |
| **FR-042** | **Microphone and camera** permission UX with clear rationale; graceful degradation if denied. | Must |
| **FR-043** | **Privacy controls:** delete recordings (where applicable), delete account data, export data (as policy requires). | Must |

---

### 11.6 Branding, design system, and experience quality

| ID | Requirement | Priority |
|----|-------------|----------|
| **FR-070** | All user-facing surfaces use the **Promptly** name and approved **wordmark** (install banner, splash, header, share/meta title, permission rationale strings). | Must |
| **FR-071** | UI is built from a **design system** (tokens for color, spacing, type, radius, elevation) so light/dark or future themes stay consistent. | Must |
| **FR-072** | Honor **`prefers-reduced-motion`**: essential state changes remain clear without decorative animation. | Must |
| **FR-073** | **Empty, loading, and error states** use Promptly voice (§1): helpful, specific next steps — not generic “Something went wrong” without recovery. | Must |
| **FR-074** | **Rehearsal mode** uses a **focused layout** (minimal chrome, high legibility for line text, obvious “your turn” affordance). | Must |
| **FR-075** | Optional: **Sound/haptic** cues for line advance where platform allows, off by default or user-controlled. | Could |

---

## 12. Business rules

1. **Single user role per session:** The human plays one character; all others are AI for that run.
2. **Script is source of truth:** AI dialogue for non-user characters should follow the script unless product policy allows “director mode” improvisation (default: **adhere to script**).
3. **Feedback grounding:** Post-session analysis must use **session artifacts** (transcript, timing, audio/video-derived features)—not generic acting tips only.
4. **Content:** User is responsible for rights to the script; Promptly provides **upload terms** and **private-by-default** storage where applicable.
5. **Raw media:** **No storage** of raw video/audio after analysis; **explicit deletion** per FR-046–FR-047.

---

## 13. Data model (conceptual)

| Entity | Key fields |
|--------|------------|
| **User** | id, DOB/age band, preferences (TTS), consent flags, parental consent status |
| **Script** | id, title, raw source, parsed structure (characters, lines, directions), created_at |
| **Session** | id, script_id, character_played, start/end, status |
| **Turn** | session_id, line_index, speaker, text, audio/video processing refs (ephemeral), timestamps |
| **FeedbackReport** | session_id, dimensions[], examples[], suggestions[], modality notes[], created_at |

---

## 14. Non-functional requirements

| Area | Requirement |
|------|-------------|
| **Performance** | Session UI responsive; feedback generation within agreed SLA (e.g. &lt; 60–120 s for typical scene—set per tier). |
| **Accessibility** | WCAG 2.2 AA target; screen reader labels, captions for TTS, sufficient contrast; keyboard where applicable; aligns with **Promptly** design principles (§1). |
| **Safety** | No training on user scripts without consent; moderation for any sharing features. |
| **Compliance** | Align with regional privacy laws; child-directed flows for ages **10–25** with **parental consent** for minors. |
| **Security** | Encrypt data in transit and at rest; least-privilege API keys. |

---

## 15. Dependencies and integrations

- **Speech-to-text** for user lines (English).
- **Text-to-speech** for AI roles (English).
- **Video + audio analysis** for delivery (models/APIs TBD; no raw retention post-analysis).
- **LLM** for role-play delivery (optional stylistic direction) and **feedback synthesis** with guardrails.
- **File parsing** for PDF/DOCX.
- **Hosting** supporting PWA (HTTPS, service worker).

---

## 16. Metrics (product analytics)

| Metric | Purpose |
|--------|---------|
| Session completion rate | Flow health |
| Time to first successful parse | Onboarding quality |
| Repeat sessions per script | Engagement |
| User-reported helpfulness of feedback | Quality of coaching |
| Technical error rate (mic, camera, STT) | Reliability |
| Consent completion rate (minors) | Compliance UX |

---

## 17. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Poor script parsing | Manual correction UI; templates for common formats |
| STT errors distort feedback | Confidence thresholds; optional user edit of transcript before “analyze” |
| Generic AI feedback | Structured prompts + transcript quotes + timestamps |
| Child safety / data | Private by default; parental controls; **no raw recording retention** |
| Camera denial | Audio-only path with clear scope change (FR-049) |

---

## 18. Phased roadmap (suggested)

| Phase | Scope |
|-------|--------|
| **MVP** | **Promptly** branding + design system basics; 5–10 page limit; English-only; age **10–25** + parental consent for minors; upload/paste, parse, pick character, linear rehearsal; STT + TTS; **video+audio** capture with **delete-after-analysis**; end report; audio-only fallback |
| **V1** | Script library, manual line fixes, export PDF, basic progress history |
| **V2** | Multi-scene selection, director notes, educator dashboards (if B2B) |

---

## 19. Decisions log (formerly open questions)

| Topic | Decision |
|--------|-----------|
| Product name | **Promptly** (see §1 for branding and UX principles) |
| Script length | **5–10 pages** per session |
| Video vs audio | **Both** for delivery analysis; **raw recordings deleted** after analysis |
| Age & consent | **Target 10–25**; **parental consent** for **minors (under 18)**; **18–25** self-consent |
| Language | **English only** (for now) |

---

*End of document.*
