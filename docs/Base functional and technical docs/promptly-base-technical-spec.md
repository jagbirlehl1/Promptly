# Technical Specification: Promptly

**Version:** 1.0  
**Status:** Draft for implementation  
**Audience:** Engineering, security, platform, and product teams  
**Parent document:** [Functional Specification: Promptly](./Promptly-base-functional-spec.md) (hereinafter **F-SPEC**)

---

## 1. Purpose and scope

This document defines the **technical architecture** and **implementation constraints** for **Promptly**: a progressive web application (PWA) for dramatics rehearsal with AI-filled roles, multimodal capture, and coaching feedback. It is intended to guide **system design, technology selection, security review, and delivery planning**—with explicit attention to users aged **10–25** and **privacy-by-design** (including **no long-term retention of raw audio/video** after analysis per F-SPEC).

**In scope:** Logical and physical architecture, client and server responsibilities, data and media lifecycles, AI integration patterns, security and compliance controls, observability, and traceability to functional requirements.

**Out of scope:** Detailed UI mockups, legal conclusions (COPPA/GDPR interpretations remain with counsel), and final vendor selection without evaluation criteria.

---

## 2. Architecture principles

These principles align with **evolutionary architecture** and **suitability for a youth-facing product**:

| Principle | Implication |
|-----------|-------------|
| **Privacy by default** | Raw media exists only in **ephemeral** stores or **memory** with **verifiable deletion**; minimize PII in logs and analytics. |
| **Defense in depth** | AuthN/AuthZ at edge and service layer; encrypt in transit and at rest; least-privilege IAM for every component. |
| **Boring core, careful AI** | Deterministic **script engine** and **session state**; LLM/STT/TTS behind **contracts**, **timeouts**, and **guardrails**. |
| **Client capability first** | Prefer **browser APIs** (MediaRecorder, Web Audio, permissions) where they meet quality bars; supplement with cloud when needed. |
| **Observable youth journeys** | Structured logs/metrics for parse, consent, session, and analysis—**without** recording raw media in logs. |
| **Progressive enhancement** | **Audio-only** path when camera denied (F-SPEC FR-049); degraded but honest UX. |
| **Testable boundaries** | Clear APIs between **orchestration**, **parsing**, **media processing**, and **feedback generation** for contract and integration tests. |

---

## 3. System context

```mermaid
flowchart LR
  subgraph users [Users]
    Learner[Learner 10 to 25]
    Parent[Parent or Guardian]
  end

  subgraph promptly [Promptly Platform]
    PWA[PWA Client]
    API[Backend APIs]
    Workers[Async Workers]
  end

  subgraph external [External Services]
    IdP[Identity Provider]
    STT[Speech-to-Text]
    TTS[Text-to-Speech]
    VAV[Video or Audio Analysis]
    LLM[LLM Provider]
    Obj[Ephemeral Object Storage]
  end

  Learner --> PWA
  Parent --> PWA
  PWA --> API
  API --> IdP
  API --> Obj
  API --> Workers
  Workers --> STT
  Workers --> VAV
  Workers --> LLM
  PWA --> TTS
```

**Narrative:** The **learner** uses the **PWA** to upload scripts, run rehearsals, and view feedback. **Parents** interact only with **consent and communication** flows as required by policy. The **backend** owns authoritative identity, consent state, script persistence (as allowed), session metadata, and **orchestration** of **ephemeral media** and **feedback jobs**. **Third-party AI services** process content under **contractual** and **technical** constraints (no training on user data unless explicitly allowed, regional endpoints as required).

---

## 4. High-level logical architecture

### 4.1 Subsystems

| Subsystem | Responsibility |
|-----------|----------------|
| **Experience (PWA)** | UX per F-SPEC §1; rehearsal UI; capture; offline-tolerant shell; installability (FR-040). |
| **Identity & consent** | Accounts, age gate (FR-050–FR-051), parental consent (FR-052–FR-054), session tokens, audit-friendly events. |
| **Script services** | Ingest, validate length (FR-007), parse to structured model (FR-001–FR-006), optional manual corrections. |
| **Rehearsal orchestration** | Line state machine; TTS playback for AI roles; triggers for user capture; pause/resume (FR-020–FR-026). |
| **Media pipeline** | Secure upload of **user-turn** blobs; **time-bounded** storage; **delete** after processing (FR-045–FR-048). |
| **Analysis & feedback** | STT, prosody/feature extraction, optional video understanding, **grounded** LLM output (FR-030–FR-036). |
| **Platform** | API gateway, secrets, observability, rate limits, backups **excluding** raw media. |

### 4.2 Deployment view (conceptual)

- **Single-page application** + **service worker** served from CDN or static hosting (HTTPS, HTTP/2).
- **Backend** as one or more **stateless API** services behind a gateway, plus **worker** processes for long-running analysis.
- **Queue** (or equivalent) between API and workers for **feedback jobs** to meet latency SLOs and absorb spikes.
- **Ephemeral object storage** with **lifecycle rules** and **explicit delete** calls post-analysis (defense in depth with lifecycle).

---

## 5. Client application (PWA)

### 5.1 Technology baseline

Recommend **TypeScript** end-to-end for maintainability. SPA frameworks (e.g. **React**, **Vue**, or **Svelte**) are acceptable if they support:

- Route-based code splitting and **accessible** components (WCAG 2.2 AA per F-SPEC).
- **Design tokens** (FR-071) implemented as CSS variables or equivalent.
- **Service worker** via **Workbox** (or framework PWA plugin) for caching shell assets and **optional** offline read of last report (FR-041).

### 5.2 Rehearsal runtime

| Concern | Approach |
|---------|----------|
| **Line state** | Deterministic **finite state** or index-based iterator over parsed `Line[]`; single source of truth in client during session. |
| **AI role lines** | **TTS**: browser **Web Speech API** for prototyping only if quality insufficient—**cloud TTS** recommended for MVP for consistent voices per character (FR-024). |
| **User lines** | **MediaRecorder** (WebM/MP4 per browser); split **per user turn** to limit upload size and parallelize analysis. |
| **End-of-line** | User gesture **Next** plus optional **Voice Activity Detection** (VAD) via Web Audio or lightweight WASM—tune for youth (clear affordance, avoid cutting off). |
| **Camera denied** | Branch to **audio-only** capture; set `session.modality = audio_only` for feedback scoping (FR-049). |

### 5.3 Upload and session handoff

1. After each **user turn** (or batched at end—**product decision**): upload encrypted blobs via **pre-signed URLs** or **authenticated multipart** API.
2. Client sends **metadata**: `sessionId`, `lineIndex`, `duration`, `mimeType`, `modality`.
3. Client **does not** rely on long-term local storage of raw video for compliance UX; optional **clear buffers** after successful upload acknowledgment.

### 5.4 Branding and UX engineering

- **Web App Manifest**: `name`, `short_name`, icons, theme colors aligned with Promptly (FR-070).
- **`prefers-reduced-motion`** (FR-072): CSS + reduced transitions in framework.
- **Permission strings**: copy reviewed for **kids/parents**; consistent with privacy policy.

---

## 6. Backend architecture

### 6.1 API style

**REST** over HTTPS with **JSON** is recommended for broad tooling and cacheability; **GraphQL** is optional if query complexity for script library justifies it in V1. Use **OpenAPI** (or equivalent) as the **contract** source of truth.

**Versioning:** `/v1/...` path prefix; deprecate with lead time.

### 6.2 Core bounded contexts

| Context | Owns |
|---------|------|
| **Identity** | User, DOB/age band, parental consent status, auth provider subject. |
| **Script** | Script entity, parsed structure, user corrections, library items (FR-006). |
| **Session** | Rehearsal session, character choice, status, modality flags. |
| **Turn** | References to ephemeral media IDs (not public URLs in DB long-term), timestamps, STT job IDs. |
| **Feedback** | Structured report JSON, provenance (which model versions), user-visible copy. |

Avoid **god services**; allow **modular monolith** for MVP if team size is small, with **clear module boundaries** to split later.

### 6.3 Identity and consent

| Requirement | Technical approach |
|-------------|---------------------|
| FR-050–FR-054 | Store **consent records** with **timestamp**, **method**, **parent contact hash or token** per legal advice—not raw unnecessary PII. |
| Minors | **Account states**: `pending_parent`, `active_limited`, `active_full`; gate **mic/camera** APIs server-side as well as client-side. |
| Auth | **OIDC**-compatible IdP (managed or self-hosted); **short-lived access tokens** + **refresh** with rotation; **device binding** optional for schools. |

### 6.4 Script ingestion and parsing

| Step | Description |
|------|-------------|
| Validate | Enforce **max characters/tokens** mapped to **5–10 pages** (FR-007); reject or force subset selection. |
| Extract | **TXT** direct; **PDF/DOCX** via libraries or dedicated microservice; **no** execution of macros. |
| Parse | Pipeline: normalize whitespace → detect speaker patterns (`NAME:` column, centered names, etc.) → emit `ScriptModel` with ordered lines and **confidence** per line. |
| Repair | Persist **user overrides** as diffs (FR-005) for audit and re-parse. |

**Quality target:** Align with F-SPEC acceptance; maintain a **golden file** test suite of scripts.

### 6.5 Feedback job orchestration

```mermaid
sequenceDiagram
  participant Client
  participant API
  participant Queue
  participant Worker
  participant STT
  participant Analyzer
  participant LLM
  participant Store

  Client->>API: Complete session
  API->>Queue: Enqueue FeedbackJob
  Worker->>Store: Fetch ephemeral media
  Worker->>STT: Transcribe user turns
  Worker->>Analyzer: Audio or video features
  Worker->>LLM: Grounded feedback prompt
  LLM-->>Worker: Structured feedback JSON
  Worker->>API: Persist FeedbackReport
  Worker->>Store: Delete raw blobs
  API-->>Client: Report ready or poll or push
```

**Patterns:**

- **Idempotent** job processing (`jobId` = `sessionId` + version).
- **Compensation:** If LLM fails, **retry** with backoff; surface **honest** error to user (FR-073).
- **Structured output:** Use **JSON schema** or tool-calling so dimensions (F-SPEC multimodal table) are **validated** before persistence.

---

## 7. Media lifecycle (critical)

This section implements **FR-045–FR-048** and **§10 F-SPEC**.

### 7.1 States

| State | Raw media | Allowed locations |
|-------|-----------|-------------------|
| **Capturing** | In browser memory | Client RAM; optionally encrypted chunk buffer |
| **Uploading** | In flight | TLS to API/storage |
| **Queued** | Encrypted at rest | Ephemeral bucket **with lifecycle** |
| **Processing** | Decrypted in worker memory | Worker only; no secondary copy |
| **Analyzed** | N/A | **Delete** raw blobs; retain derived artifacts per policy |
| **Failed** | Delete within SLA | Same as success path after user notification |

### 7.2 Deletion guarantees

- **Application-level delete** after successful feedback persistence.
- **Storage lifecycle rule** (e.g. 24h max) as **safety net**.
- **Backups:** If platform backups include object storage, **exclude** ephemeral bucket or **encrypt** with **per-object keys** destroyed on delete (architecture must match provider capabilities).
- **Logging:** **Never** log raw audio/video; log **IDs** and **hashes** only.

### 7.3 Derived data retention

| Data | Default for minors | Notes |
|------|-------------------|--------|
| Transcript | Configurable; prefer **opt-in** | Needed for “grounded” feedback |
| Feature vectors | Short retention or none | Prefer aggregate scores in report |
| Feedback JSON | Yes, user-owned | Export per FR-043 |

---

## 8. AI and ML integration

### 8.1 Speech-to-text (English)

- **Provider** with **English** models; **region** pinned per compliance.
- **Confidence scores** per segment; **low-confidence** segments flagged in feedback or excluded from harsh judgments (F-SPEC risk: STT errors).
- Optional **user transcript review** step before final feedback (product toggle).

### 8.2 Text-to-speech

- **Character-voice mapping**: stable `voiceId` per `characterId` within a session (FR-024).
- **Rate and pitch** user settings stored client-side and passed per request.

### 8.3 Video and audio analysis

- **Audio:** Prosody (pitch, energy, pause), speaking rate, clarity proxies; avoid over-claiming medical diagnoses.
- **Video:** Face **presence**, approximate **gaze/head pose** if model supports; **graceful degradation** when face not visible—state in feedback (FR-031 modality notes).
- **No raw retention** post-job; **frames** not saved unless explicitly allowed (default: **no**).

### 8.4 Large language model (feedback)

- **Inputs:** Script excerpts, line index, transcript, timing, **structured** audio/video features—not raw pixels in prompt if avoidable.
- **Output contract:** JSON matching **FeedbackReport** schema: dimensions, examples with **line references**, suggestions, **tone** guardrails (FR-035).
- **Safety:** System prompts forbid **shaming**; **content filters** on output; **no** chain-of-thought exposed to users.
- **Grounding:** Validator rejects reports that lack **minimum citations** when improvement areas exist (F-SPEC acceptance).

### 8.5 Provider governance

- **DPA** and **zero training** on customer data (unless opted in).
- **Subprocessors** listed in privacy policy.
- **Fallback** model or degraded feedback if provider unavailable.

---

## 9. Data architecture

### 9.1 Primary database (relational recommended)

**Entities** (align with F-SPEC §13):

- `users` — id, auth subject, date_of_birth (or age band per legal), consent flags, created_at  
- `parent_consents` — user_id, status, method, verified_at  
- `scripts` — id, owner_id, title, source_hash, parsed_json, version  
- `sessions` — id, script_id, user_character, status, modality, started_at, ended_at  
- `turns` — id, session_id, line_index, speaker, text_snapshot, media_object_id (nullable after delete), stt_text, timings  
- `feedback_reports` — id, session_id, payload_json, model_versions, created_at  

**Indexes:** `sessions(user_id, started_at)`, `scripts(owner_id)`.

### 9.2 Ephemeral media metadata

Table or key-value mapping `media_object_id` → storage key, `session_id`, `expires_at`, **encryption key id** if applicable.

### 9.3 Analytics store

**Privacy-preserving** event schema: no script text in analytics; hashed user id optional; **consent-gated** events for minors.

---

## 10. API surface (illustrative)

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/v1/scripts` | Create script from upload or paste; returns `scriptId` + parse result |
| `PATCH` | `/v1/scripts/{id}` | Manual line/character corrections |
| `POST` | `/v1/sessions` | Start session (script, character, range) |
| `POST` | `/v1/sessions/{id}/media/upload-url` | Pre-signed upload for a turn |
| `POST` | `/v1/sessions/{id}/complete` | Finalize; enqueue feedback job |
| `GET` | `/v1/sessions/{id}/feedback` | Poll feedback status/result |
| `DELETE` | `/v1/users/me` | Account and data deletion (FR-043) |

**Webhooks** (optional): `feedback.ready` for push instead of polling.

---

## 11. Security architecture

| Layer | Control |
|-------|---------|
| **Transport** | TLS 1.2+; HSTS; certificate pinning optional for native wrappers later. |
| **Auth** | OAuth2/OIDC; **scoped** tokens; **BFF** pattern if hiding tokens from browser is required. |
| **Authorization** | **Resource owner** checks on every `session`/`script` access. |
| **Input** | File type validation, size caps, **virus scan** on uploads where appropriate. |
| **Output** | **CSP**, **X-Frame-Options**, **sanitize** any HTML in feedback if rich text. |
| **Secrets** | Vault or cloud secret manager; **no** secrets in client bundle. |
| **AI** | **Prompt injection** mitigations: separate **system** vs **user** content; script text in **delimited** blocks. |

---

## 12. Compliance and youth safety (technical)

| Topic | Implementation note |
|-------|----------------------|
| **COPPA / youth** | Minimize collection; **parent** workflow isolated; **no** behavioral ads in MVP without legal approval. |
| **Age gate** | Server-side validation of DOB rules; **rate-limit** account creation. |
| **Data subject rights** | Export **JSON** of scripts/sessions/feedback; **delete** cascades **and** storage objects. |
| **Regional** | Configurable **data region** for DB and AI endpoints (EU, US) as product expands. |

---

## 13. Non-functional requirements

| F-SPEC area | Technical target |
|-------------|------------------|
| **Performance** | API p95 &lt; 300ms for non-AI paths; feedback job **SLA** as agreed (e.g. p95 &lt; 120s for 5-page scene)—**queue depth** alerts. |
| **Availability** | 99.9% monthly for API (exclude third-party AI outages—**degraded mode**). |
| **Scalability** | Stateless APIs; workers scale horizontally; **per-user rate limits**. |
| **Accessibility** | Automated **axe** checks in CI; manual screen reader spot checks on rehearsal and feedback. |
| **Observability** | **OpenTelemetry** traces across API → queue → worker; **redaction** middleware. |

---

## 14. Observability and operations

- **Metrics:** `session_started`, `session_completed`, `parse_failed`, `feedback_job_duration`, `media_delete_latency`, `stt_error_rate`.
- **Dashboards:** SLO dashboard; **error budget** alerts.
- **Runbooks:** AI provider outage, queue backlog, **failed deletes** (must be empty).
- **Audit:** Consent changes and **data export/delete** requests logged immutably.

---

## 15. Testing strategy

| Layer | Focus |
|-------|--------|
| **Unit** | Script parser golden files; state machine for line advancement; feedback JSON schema validation. |
| **Contract** | Pact or OpenAPI-driven tests between client and API. |
| **Integration** | Upload → process → delete **in test bucket**; verify **object not present** after job. |
| **E2E** | Playwright/Cypress: consent mock, rehearsal happy path, audio-only path. |
| **Load** | Concurrent uploads for classroom-scale peaks. |
| **Security** | OWASP ASVS-aligned checks; dependency scanning. |

---

## 16. CI/CD and environments

- **Environments:** `dev`, `staging`, `prod` with **isolated** buckets and AI keys.
- **Pipeline:** lint, typecheck, unit tests, **IaC validate**, deploy to staging, **smoke** tests, manual gate to prod early.
- **Feature flags:** e.g. video analysis on/off per cohort; **kill switch** for LLM.

---

## 17. Risk register (technical)

| Risk | Mitigation |
|------|------------|
| Third-party AI stores prompts | **Enterprise** terms; **minimize** PII in prompts; **regional** endpoints |
| Incomplete media delete | Dual delete + lifecycle + audits |
| STT bias or error | Confidence thresholds; **human-readable** caveats in UI |
| Cost explosion (long sessions) | Hard caps (F-SPEC page limit); **per-user** quotas |
| Browser fragmentation | Test matrix: **Safari iOS**, **Chrome Android**, desktop |

---

## 18. Traceability: F-SPEC FR → technical artifacts

| FR IDs | Primary technical owner |
|--------|-------------------------|
| FR-001–FR-008 | Script ingest service, parser module, validation config |
| FR-010–FR-013 | Client session wizard + `sessions` API |
| FR-020–FR-026 | Client rehearsal engine + TTS integration |
| FR-030–FR-036 | Feedback worker + LLM schema + QA validator |
| FR-040–FR-043 | PWA shell, manifest, SW, permissions, **DSAR** endpoints |
| FR-045–FR-049 | Media pipeline, storage lifecycle, **delete** jobs |
| FR-050–FR-054 | Identity service, consent records, gating middleware |
| FR-060–FR-061 | Locale detection + English-only model config |
| FR-070–FR-075 | Front-end design system, manifest, motion CSS |

---

## 19. Recommended architecture decision records (ADRs)

Record decisions in-repo as `docs/adr/NNNN-title.md`:

1. **Client-heavy vs server-driven rehearsal** (chosen: **client orchestration** with server persistence and analysis).  
2. **Ephemeral storage technology** (S3-compatible + pre-signed URLs vs streaming-only).  
3. **TTS: browser vs cloud** (MVP: **cloud** for quality).  
4. **Monolith vs services** for MVP (**modular monolith** with queue).  
5. **LLM structured output** (JSON schema + validator).

---

## 20. Open points for engineering kickoff

- Exact **character/page** limits encoded as **max tokens** and **max upload MB**.
- **Batch vs per-turn upload** tradeoff for mobile networks.
- **WebRTC** vs **pre-signed upload** only (likely upload-only for MVP).
- **Parental verification** vendor vs email loop—**legal** input required.

---

## 21. Document history

| Version | Date | Notes |
|---------|------|--------|
| 1.0 | 2026-04-04 | Initial technical specification from F-SPEC |

---

*End of technical specification.*
