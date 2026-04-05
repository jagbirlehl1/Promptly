# Implementation tasks: Promptly base (F-SPEC + BASE-SPEC)

**Audience:** Junior developers (with review from a senior engineer / architect)  
**Version:** 1.0  
**Last aligned with:**

| Document | Path |
|----------|------|
| **F-SPEC** (product) | [Promptly base functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md) |
| **BASE-SPEC** (technical) | [Promptly base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md) |

**Purpose:** Decompose the **full product** described in F-SPEC §11 (FR-xxx) and BASE-SPEC into **phased, testable tasks**. This document is **program-level**; capability specs (script ingestion, practice session, etc.) remain the **detailed** source for individual features already in flight.

**Precedence:** If this document conflicts with **F-SPEC**, **F-SPEC** wins. If it conflicts with a **capability** implementation-tasks file for a feature already specified elsewhere, prefer the **capability** doc for that slice unless governance merges them.

**As-built in repo (snapshot):** Monorepo with `packages/types`, `packages/parser`, `apps/api` (Fastify + Prisma + scripts/sessions/turns), `apps/web` (Vite + rehearsal shell). **Not** yet at full F-SPEC MVP: OIDC, age gate, parental consent, feedback worker, cloud TTS/STT, ephemeral media store with verified delete, PWA service worker polish, DSAR endpoints, etc.

---

## How to use this document

1. Work **phase order** unless a task is marked **parallel** or **optional**.  
2. Each task has **Acceptance criteria** and **traceability** (**FR-xxx**, **BASE-SPEC** §).  
3. Record **deviations** (scope cuts, vendor picks) in the **log** at the end and in **ADRs** per BASE-SPEC §19.  
4. **No raw script or media** in logs (BASE-SPEC §7.2).  
5. Run **`npm run build`**, **`npm test`**, **`npm run typecheck -ws --if-present`** before merge.

---

## Milestone definition (program)

| Layer | In scope for “base program” tracking | Typically deferred (F-SPEC §4.2, roadmap §18) |
|-------|----------------------------------------|-----------------------------------------------|
| **Identity & consent** | Design + API hooks; **dev** may use bearer token | Full OIDC, production age gate, parent email loop |
| **Script** | Ingest, parse, library, corrections (see capability specs) | OCR, non-English |
| **Rehearsal** | Line engine, TTS path, capture, turns | Multi-human, director improv |
| **Media & feedback** | Contracts + worker skeleton | Full multimodal ML, all dimensions |
| **PWA & trust** | Manifest, responsive, permission UX | Full offline AI, rich offline cache |

**Definition of done (program increment):** Stated **FR** IDs for the phase are **implemented or explicitly deferred** with product sign-off; **security** and **logging** rules from BASE-SPEC §7, §11 hold for shipped paths.

---

## Phase 0 — Foundations (cross-cutting)

| ID | Task | Description | FR / BASE-SPEC | Acceptance criteria |
|----|------|-------------|----------------|---------------------|
| **B-000** | OpenAPI as contract | Maintain **`openapi/openapi.yaml`** as source of truth for `/v1` routes; CI or IDE validation. | BASE-SPEC §6.1 | New routes update OpenAPI same PR. |
| **B-001** | Error shape | Consistent **`ApiErrorBody`** (`code`, `message`, `recoveryHint`) end-to-end. | F-SPEC FR-073 | Client shows recovery, not bare status. |
| **B-002** | Structured logging | API: `event`, ids, **hashed** user id; **never** raw script body. | BASE-SPEC §7.2, §14 | Spot-check logs in dev. |
| **B-003** | Metrics baseline | Prometheus counters/histograms for parse, session, feedback job (stubs OK). | BASE-SPEC §14 | `/metrics` exposes key series. |
| **B-004** | ADR backlog | Create ADRs for BASE-SPEC §19 items relevant to MVP (rehearsal orchestration locus, storage, TTS strategy). | BASE-SPEC §19 | ADRs linked from README or `docs/adr/`. |

---

## Phase 1 — Identity, age, consent (F-SPEC §6)

| ID | Task | Description | FR | Acceptance criteria |
|----|------|-------------|-----|---------------------|
| **B-010** | Age capture | Store **DOB or age band** per legal choice; **reject &lt; 10** (FR-051). | FR-050, FR-051 | Server validates; tests for boundary cases. |
| **B-011** | Minor account states | Model `pending_parent`, `active_limited`, `active_full` (BASE-SPEC §6.3). | FR-052 | State machine documented in Prisma/schema. |
| **B-012** | Parent consent flow | Minimal path: parent contact token + verification stub (legal owns copy). | FR-052–FR-054 | E2E happy path in staging. |
| **B-013** | Gate mic/camera | **Server-side** session flags align with consent before sensitive routes (defense in depth). | FR-052, FR-045 | 403 when not allowed. |
| **B-014** | Audit consent events | Immutable log of consent changes (hashed parent contact per legal). | FR-054, BASE-SPEC §14 | Audit table or append-only log. |

**Note:** Dev **`PROMPTLY_DEV_TOKEN`** may bypass age gate until **B-020** integrates real auth.

---

## Phase 2 — Script services (F-SPEC §11.1, BASE-SPEC §6.4)

| ID | Task | Description | FR | Acceptance criteria |
|----|------|-------------|-----|---------------------|
| **B-020** | Ingest pipeline | Validate → extract → parse → persist; **max size** mapped to 5–10 pages (FR-007). | FR-001–FR-008 | Align with [script ingestion functional spec](./promptly-script-ingestion-functional-spec.md). |
| **B-021** | Parser golden tests | Golden fixtures; regression on speaker patterns. | F-SPEC §11.1 acceptance | `npm test` green. |
| **B-022** | Manual corrections | PATCH script edits; audit trail for overrides (BASE-SPEC repair). | FR-005 | See parse/review enhancement spec. |
| **B-023** | Library & delete | Persist scripts; owner delete; cascade policy documented. | FR-006, FR-043 | See delete/rehearsal permissions spec. |

---

## Phase 3 — Session & rehearsal orchestration (F-SPEC §11.3, BASE-SPEC §4.1, §5.2)

| ID | Task | Description | FR | Acceptance criteria |
|----|------|-------------|-----|---------------------|
| **B-030** | Session API | Create session with **script**, **userCharacterId**, **scope**, **modality**; clamp scope to page policy. | FR-010–FR-013, FR-007 | Integration tests. |
| **B-031** | Line iterator | Single source of truth: `buildRehearsalLines` + index; pause/resume/exit (FR-023). | FR-020–FR-023 | Unit + E2E smoke. |
| **B-032** | TTS for AI roles | Browser and/or **cloud TTS** per ADR; stable voice mapping per character (FR-024). | FR-021, FR-024 | Document quality bar; fallback text. |
| **B-033** | User turn capture | MediaRecorder; **per-turn** upload contract (`sessionId`, `lineIndex`, blob). | FR-022, FR-045 | Upload succeeds; retries. |
| **B-034** | End-of-line policy | Manual skip + optional VAD/silence (F-SPEC Journey B); tune for youth. | FR-022 | Document behavior; accessibility preserved. |
| **B-035** | Audio-only modality | `audio_only` when camera denied; feedback scope messaging (FR-049). | FR-049 | E2E path. |

---

## Phase 4 — Media pipeline & deletion (F-SPEC §10, BASE-SPEC §7)

| ID | Task | Description | FR | Acceptance criteria |
|----|------|-------------|-----|---------------------|
| **B-040** | Ephemeral object storage | Pre-signed upload URLs or authenticated multipart; **metadata** table (`media_object_id`, `expires_at`). | BASE-SPEC §7, §9.2 | Integration test bucket. |
| **B-041** | Lifecycle & delete | Application delete after analysis + **lifecycle rule** safety net (BASE-SPEC §7.2). | FR-046–FR-047 | **Verify object gone** after job in tests. |
| **B-042** | No raw in logs | Lint/review checklist: logs contain ids/hashes only. | BASE-SPEC §7.2 | PR checklist. |
| **B-043** | “Recordings deleted” UX | User-visible confirmation post-analysis (FR-047). | FR-047 | Copy matches legal. |

---

## Phase 5 — Analysis & feedback (F-SPEC §11.4, BASE-SPEC §6.5, §8)

| ID | Task | Description | FR | Acceptance criteria |
|----|------|-------------|-----|---------------------|
| **B-050** | Feedback job queue | Idempotent job (`sessionId` + version); worker consumes queue. | BASE-SPEC §6.5 | Failed job retry + honest error (FR-073). |
| **B-051** | STT pipeline | English STT; confidence scores; low-confidence handling. | FR-060, BASE-SPEC §8.1 | Contract tests with provider mock. |
| **B-052** | Feature extraction | Audio/video features for dimensions (F-SPEC multimodal table); **no raw frame** retention default. | FR-031, BASE-SPEC §8.3 | Schema documented. |
| **B-053** | LLM structured feedback | **FeedbackReport** JSON schema; validator enforces **citations** when improvements exist (F-SPEC §11.4 acceptance). | FR-030–FR-036, BASE-SPEC §8.4 | Invalid JSON rejected. |
| **B-054** | Tone & safety | System prompts; output filters; no shaming (FR-035). | FR-035 | Red-team samples. |
| **B-055** | GET feedback | Poll (or webhook optional) for report readiness. | FR-030 | OpenAPI updated. |

---

## Phase 6 — PWA, platform, privacy (F-SPEC §11.5–11.6)

| ID | Task | Description | FR | Acceptance criteria |
|----|------|-------------|-----|---------------------|
| **B-060** | Web App Manifest | `name` / `short_name` / icons / theme — **Promptly** branding (FR-070). | FR-040, FR-070 | Installable on Chrome + Safari. |
| **B-061** | Service worker | Shell cache; **honest** offline messaging (FR-041). | FR-041 | No broken silent failures. |
| **B-062** | Permissions UX | Mic/camera rationale; graceful degradation (FR-042). | FR-042 | Align with capability specs. |
| **B-063** | DSAR / delete account | `DELETE /v1/users/me` or equivalent; cascade DB + storage (FR-043). | FR-043, BASE-SPEC §12 | Test delete removes user rows. |
| **B-064** | Design tokens | CSS variables for color/spacing/type (FR-071). | FR-071 | Document token file. |
| **B-065** | `prefers-reduced-motion` | Essential UI without decorative motion (FR-072). | FR-072 | Spot-check. |
| **B-066** | Rehearsal layout | Focused mode: minimal chrome, clear “your turn” (FR-074). | FR-074 | UX review. |

---

## Phase 7 — Security & compliance engineering (BASE-SPEC §11–12)

| ID | Task | Description | Source | Acceptance criteria |
|----|------|-------------|--------|---------------------|
| **B-070** | AuthN/Z | OIDC or equivalent; **resource owner** on every script/session (BASE-SPEC §11). | §11 | 403 for cross-user access. |
| **B-071** | CSP & headers | Content-Security-Policy, frame options, sanitize feedback HTML if any. | §11 | Security scan in CI. |
| **B-072** | Secrets management | No secrets in client bundle; vault for AI keys. | §11 | Automated check. |
| **B-073** | Prompt injection | Script in delimited blocks; system vs user separation for LLM (BASE-SPEC §11). | §11 | Review checklist. |
| **B-074** | Youth safety defaults | Minimize collection; consent-gated analytics (BASE-SPEC §9.3). | §12 | Privacy review sign-off. |

---

## Phase 8 — Quality, CI, and operations (BASE-SPEC §13–16)

| ID | Task | Description | Source | Acceptance criteria |
|----|------|-------------|--------|---------------------|
| **B-080** | Test pyramid | Unit (parser, validators), contract (OpenAPI), integration (upload→delete), E2E (Playwright). | §15 | CI stages defined. |
| **B-081** | Accessibility | axe in CI; manual SR on rehearsal + feedback. | §13 | No new critical a11y violations. |
| **B-082** | Observability | OpenTelemetry or equivalent; redaction middleware. | §14 | Trace across API → worker. |
| **B-083** | Runbooks | AI outage, queue backlog, failed deletes. | §14 | `docs/` runbook stubs. |
| **B-084** | Environments | Isolated dev/stage/prod buckets and keys (BASE-SPEC §16). | §16 | Documented. |

---

## Phase 9 — Product analytics (F-SPEC §16)

| ID | Task | Description | FR | Acceptance criteria |
|----|------|-------------|-----|---------------------|
| **B-090** | Event schema | Privacy-preserving events: completion, parse time, errors; **consent-gated** for minors. | §16 | No script text in payloads. |
| **B-091** | Dashboards | Session completion, feedback helpfulness (if collected), technical error rate. | §16 | Stakeholder view in analytics tool. |

---

## Traceability matrix (summary)

| Phase | Primary FR groups | Primary BASE-SPEC sections |
|-------|-------------------|------------------------------|
| 0 | FR-073 | §6.1, §7, §14, §19 |
| 1 | FR-050–FR-054 | §6.3, §9.1, §12 |
| 2 | FR-001–FR-008 | §6.4, §9.1 |
| 3 | FR-010–FR-026 | §4.1, §5.2, §10 |
| 4 | FR-045–FR-049 | §7 |
| 5 | FR-030–FR-036 | §6.5, §8, §9.1 |
| 6 | FR-040–FR-043, FR-070–FR-075 | §5, §9 |
| 7 | (security/compliance) | §11–12 |
| 8 | NFR | §13–16 |
| 9 | §16 metrics | §9.3 |

---

## Related capability specs (detail level)

Use these for **feature-level** tasks and acceptance tests; keep this base doc for **program sequencing**:

| Topic | Document |
|-------|----------|
| Script ingest & parse | [promptly-script-ingestion-functional-spec.md](./promptly-script-ingestion-functional-spec.md) |
| Practice from saved script | [promptly-practice-session-functional-spec.md](./promptly-practice-session-functional-spec.md) |
| Parse/review enhancements | [promptly-script-parse-review-enhancement-functional-spec.md](./promptly-script-parse-review-enhancement-functional-spec.md) |
| Delete / rehearsal / permissions UX | [promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md](./promptly-script-delete-interactive-rehearsal-permissions-functional-spec.md) |
| Manual & ops | [promptly-manual-setup-and-operations.md](./promptly-manual-setup-and-operations.md) |

---

## Deviations / learnings log

| Date | Topic | Decision | Rationale |
|------|-------|----------|-----------|
| 2026-04-04 | MVP scope | Feedback worker stub only; `GET /v1/sessions/:id/feedback` returns `pending` | Ship rehearsal and contracts before multimodal analysis pipeline |
| 2026-04-04 | Phase 1 | Age gate, OIDC, consent audit tables | Deferred; dev bearer token remains for local/stage |
| 2026-04-04 | Phase 4 | Cloud object storage + verified delete tests | Stub upload URL and turn keys until storage ADR implemented |
| 2026-04-04 | OpenAPI CI | Manual / IDE validation | Add `@redocly/cli lint` or equivalent when CI budget allows |

---

## Document history

| Version | Date | Summary |
|---------|------|---------|
| 1.0 | 2026-04-04 | Initial base program implementation tasks from F-SPEC + BASE-SPEC |

---

*End of implementation tasks.*
