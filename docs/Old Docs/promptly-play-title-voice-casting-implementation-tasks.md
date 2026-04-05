# Implementation tasks: Play title & character voice casting

**Audience:** Junior developers (pair with a senior engineer for schema, security review, and TTS edge cases)  
**Style:** Thoughtworks-style backlog: **thin vertical slices**, **testable acceptance criteria**, **explicit traceability** to the functional spec.  
**Version:** 1.0  
**Last aligned with:** [promptly-play-title-character-voice-casting-functional-spec.md](./promptly-play-title-character-voice-casting-functional-spec.md) (hereinafter **VC-SPEC**)

**Canonical code references (repo snapshot):**

| Area | Location |
|------|----------|
| **API + Prisma** | `apps/api/prisma/schema.prisma`, `apps/api/src/scriptsRoutes.ts` |
| **Shared types** | `packages/types/src/index.ts` (`ScriptModel`, `Character`) |
| **Partner TTS** | `apps/web/src/lib/rehearsalTts.ts`, `apps/api/src/ttsRoutes.ts` |
| **Rehearsal UI** | `apps/web/src/pages/RehearsalPage.tsx` |
| **Review / library** | `apps/web/src/pages/ReviewPage.tsx`, `LibraryPage.tsx` |
| **Contract** | `openapi/openapi.yaml` |
| **TTS strategy** | [docs/adr/004-tts-strategy.md](./adr/004-tts-strategy.md) |

**Precedence:** VC-SPEC → OpenAPI/contracts → implementation. If VC-SPEC conflicts with **F-SPEC**, escalate to product.

---

## How to use this document

1. Follow **phases in order** unless a task is marked **(parallel)**.  
2. Each task lists **Description**, **Acceptance criteria**, **Traceability** (VC-SPEC **PV-xxx** / **VC-xx**).  
3. Record **decisions** (e.g. `neutral` enum, snapshot vs live voice map) in PR description and, if architectural, in **ADR** or VC-SPEC §13 resolution.  
4. **Privacy:** do not log **play titles** or **per-user category choices** in raw form in analytics (VC-SPEC §10); hashes or aggregates only.  
5. **Definition of done (per task):** criteria met + **`npm run build`** (root or affected workspace) + **`npm run typecheck -ws --if-present`** + tests added/updated where noted.

---

## Milestone overview

| Phase | Theme | Outcome |
|-------|--------|---------|
| **0** | Discovery & design | Enum, storage shape, product answers to open questions |
| **1** | Contracts & persistence | Types, DB, API, OpenAPI |
| **2** | Play title UX & validation | PV-01–PV-04 aligned with existing `title` field |
| **3** | Voice metadata capture UI | Per-character categories, accessibility |
| **4** | TTS resolution | Map category → voice (Web Speech + server TTS if present) |
| **5** | Legacy, polish, docs | Defaults, badges, copy, QA notes |

---

## Phase 0 — Discovery and technical design (blocking)

**Goal:** Remove ambiguity before coding so juniors do not thrash.

| ID | Task | Description | Acceptance criteria | Traceability |
|----|------|-------------|---------------------|--------------|
| **VC-T00** | Resolve open questions (VC-SPEC §13) | With product, decide: (1) **Blocking** “set voices” before first rehearsal vs **soft** prompt; (2) add **`unspecified` / `neutral`** to enum for explicit default; (3) **Snapshot** voice map at session create vs **read live** from script on each line; (4) whether **play title** is the same as existing **script list title** (`Script.title` / Review “Title”) or a **separate** field. Document answers in VC-SPEC or this file’s **Decisions** section. | Written decisions **one page max**; linked from PR that implements Phase 1. | VC-SPEC §13 |
| **VC-T01** | Storage design | Choose **one**: (A) new Prisma table `ScriptCharacterVoice` (`scriptId`, `characterId`, `category`); (B) JSON column on `Script`, e.g. `characterVoicesJson`; (C) embed map inside `parsedJson` / `ScriptModel` (couples to parse—usually **avoid**). Prefer **A or B** for **independence from re-parse**. Document **orphan keys** when character ids change after re-parse (VC-SPEC §8.3, PV-11). | ADR or short **Technical note** in `docs/` with migration story. | PV-11, §9 |
| **VC-T02** | Voice resolution algorithm (sketch) | Document **deterministic** steps: load `SpeechSynthesis.getVoices()` (or cloud voice list); **filter** by `lang`; **score** voices by **gender/age** hints per category; **pick** stable index (e.g. hash `characterId` mod N) for variety **within** same category. Define **fallback** when list empty (VC-SPEC §8.3). | Markdown section reviewers can test against **manually** on Chrome + Safari. | PV-20–PV-24, PV-21 |

**Decisions log (fill in during Phase 0):**

| Question | Decision | Date |
|----------|----------|------|
| Play title vs `Script.title` | Reuse existing `Script.title` / `ScriptModel.title`; label in UI **Play title** (VC-T20). | 2026-04-04 |
| Enum includes `unspecified`? | Yes — explicit default in UI and TTS fallback (PV-21). | 2026-04-04 |
| Snapshot vs live voice map | **Live read** from script on rehearsal load (`GET /v1/scripts/:id`); no session snapshot. | 2026-04-04 |
| Table vs JSON for voices | **`Script.characterVoicesJson`** (JSON blob); pruned on read to current character ids. | 2026-04-04 |

---

## Phase 1 — Shared contracts and persistence

**Goal:** One source of truth for enum and API shape before UI/TTS.

| ID | Task | Description | Acceptance criteria | Traceability |
|----|------|-------------|---------------------|--------------|
| **VC-T10** | `VoiceCastingCategory` enum in `packages/types` | Add string union or const enum matching VC-SPEC §4 machine keys: `man`, `woman`, `boy`, `girl`, `young_man`, `young_woman`, `old_man`, `old_woman`, plus optional `unspecified` per Phase 0. Export **label map** for English UI (`VOICE_CASTING_LABELS`). | Typecheck passes; unit test: every key has a non-empty label. | §4 |
| **VC-T11** | Prisma schema + migration | Implement chosen storage (VC-T01). Add indexes if table (`scriptId`). **SQLite**-compatible migration in `apps/api/prisma/migrations`. | `npx prisma migrate dev` works locally; **rollback** note in PR. | §9 |
| **VC-T12** | API: read/write voice map | Extend `GET /v1/scripts/:id` (or dedicated sub-resource) to return **character voice map**; extend `PATCH /v1/scripts/:id` to accept **partial updates** (merge by `characterId`). Validate: only known enum values; reject unknown `characterId` **or** accept and ignore per product choice (**document**). | Integration test: patch → get round-trip. | PV-10, PV-11 |
| **VC-T13** | Play title length (server) | Enforce **max length** on `title` (VC-SPEC suggests 120–200; pick one). Return **400** with `ApiErrorBody` when exceeded. Strip or reject **control characters** per existing API hygiene. | Test: boundary 0, max, max+1. | PV-04 |
| **VC-T14** | OpenAPI | Update `openapi/openapi.yaml` for new fields and error responses. | YAML validates in CI or `npx @redocly/cli lint` if project uses it. | BASE contract |
| **VC-T15** | Web client API helpers | Update `apps/web` script API client (e.g. `api.ts`) types to match server for **title** validation errors and **voice map**. | No `any` regressions; build passes. | — |

---

## Phase 2 — Play title (product-facing)

**Note:** The repo already persists **`Script.title`** and Review page **“Title”** — likely **this is the play title** (VC-T00). Tasks below assume **reuse** unless product chose a separate field.

| ID | Task | Description | Acceptance criteria | Traceability |
|----|------|-------------|---------------------|--------------|
| **VC-T20** | Copy and validation (client) | Label field **“Play title”** (or agreed string); **max length** counter matching server; disable Save when invalid. Show **helper** text that it’s the **show name**, not required if product allows empty. | Visual/manual: typing past max shows error. | PV-01, PV-04 |
| **VC-T21** | Library & headers | **LibraryPage**: truncate long titles with **title attribute** or expandable text. **RehearsalPage** / **PracticePage**: show play title in header area if not already prominent. | Titles truncate gracefully on narrow viewports. | PV-03 |
| **VC-T22** | Audit (if exists) | If script **audit trail** records metadata edits, add event for **title** change (detail: length bucket, not full title if policy requires). | Audit entry appears on title-only PATCH. | PV-02 |

---

## Phase 3 — Voice casting capture UI

**Goal:** Users can assign categories to **every character** in `ScriptModel.characters` (fallback: derive unique `characterId`s from **dialogue** elements if `characters` empty—align with parser).

| ID | Task | Description | Acceptance criteria | Traceability |
|----|------|-------------|---------------------|--------------|
| **VC-T30** | “Voices for each role” section | On **Review** (or dedicated route), render **one row per character**: **display name** + **select** (native `<select>` or design-system equivalent) with VC-SPEC labels. **Helper** copy per VC-SPEC §8.2. | All characters from model listed; saving persists via API. | PV-10, VC-05 |
| **VC-T31** | Accessibility | Each select has **`aria-labelledby`** / `<label>` with **character name**; focus order logical; **no** placeholder-only labels. | Quick screen reader smoke (VoiceOver or NVDA) or axe rule pass on the section. | PV-13 |
| **VC-T32** | Unsaved changes | If user changes voice dropdowns, warn on navigate away (match existing review patterns). | No silent loss of voice picks. | PV-12 |
| **VC-T33** | Pre-rehearsal entry | If Phase 0 chose **soft** prompt: link from session setup **“Set voices”** to Review anchor. If **blocking**: gate **Start rehearsal** until map complete **or** explicit `unspecified` everywhere. | Documented in PR. | VC-SPEC §13 Q1 |

---

## Phase 4 — TTS: category → voice

**Goal:** Partner lines use **resolved voice** from **line’s `characterId`** + stored map.

| ID | Task | Description | Acceptance criteria | Traceability |
|----|------|-------------|---------------------|--------------|
| **VC-T40** | Load script voices into rehearsal | When loading script for **RehearsalPage**, fetch **voice map** (embedded in script DTO or separate call—**one** round-trip preferred). Build `Map<characterId, VoiceCastingCategory>`. | Rehearsal has access to map for current script revision. | PV-20 |
| **VC-T41** | Web Speech path | In `rehearsalTts` (or sibling module), implement **`pickVoiceForCategory(category, characterId, voices: SpeechSynthesisVoice[])`** per VC-T02. Set `utterance.voice` before speak; keep **rate** tweak subtle per category band (VC-SPEC PV-24). | Two characters, two categories → **audibly different** on Chrome/macOS where multiple voices exist. | PV-20, PV-22, PV-24 |
| **VC-T42** | Server MP3 path (`/v1/tts`) | If cloud TTS accepts **voice id** or **ssml**: extend query/body to pass **category** (and **lang**). **Do not** log raw line text. If provider is **single-voice** (current Google translate proxy), document **limitation** and rely on **Web Speech** for variety **or** queue provider upgrade—**explicit** in PR. | Category changes **something** in audio pipeline **or** **documented** gap + fallback. | ADR 004, PV-20 |
| **VC-T43** | Missing / unspecified | If no entry for `characterId`, use **`unspecified`** behavior: default **first** `en` voice or system default—**deterministic** function, same inputs → same voice (PV-21). | Unit test deterministic picker with **mock** voice list. | PV-21 |
| **VC-T44** | Stage directions | If read aloud: use **narrator/default** voice (no character)—**one** rule, stated in UI helper if confusing (VC-SPEC §7.3 PV-23). | Behavior matches copy. | PV-23 |
| **VC-T45** | Optional UX toast | On **fallback** when best match weak, optional non-intrusive message (VC-SPEC §8.3)—**feature flag** or dev-only if noisy. | No toast spam per line in production. | §8.3 |

---

## Phase 5 — Defaults, migration, analytics, QA

| ID | Task | Description | Acceptance criteria | Traceability |
|----|------|-------------|---------------------|--------------|
| **VC-T50** | New characters after re-parse | On script refresh, **merge** voice map: matching `characterId` keeps category; **new** ids get `unspecified` or prompt **“New voice”** badge on Review (VC-SPEC PV-30). | Manual test: edit parse to add character → UI shows new row with default. | PV-30 |
| **VC-T51** | Legacy scripts | Scripts with **no** voice row: **library badge** “Set voices” **or** silent default per Phase 0 (VC-SPEC PV-31). | Empty map does not crash rehearsal. | PV-31 |
| **VC-T52** | Privacy-safe analytics (optional) | If product wants: emit **aggregate** event `voice_casting_completed` (boolean **all set**)—**no** per-category payload with user id (VC-SPEC §10). | Event schema reviewed; no PII. | §10 |
| **VC-T53** | QA checklist | Add **manual QA** section to PR or `docs/`: Safari iOS autoplay, Chrome Windows voice list, **headphones** latency. | QA doc exists; critical issues filed. | §11 |
| **VC-T54** | Update ADR 004 (optional) | If implementation materially changes TTS approach (voice selection contract), add **supersedes** or **amendment** to [004-tts-strategy.md](./adr/004-tts-strategy.md). | ADR reflects shipped behavior. | ADR process |

---

## Dependency graph (simplified)

```mermaid
flowchart TD
  T00[VC-T00 Decisions] --> T01[VC-T01 Storage]
  T00 --> T02[VC-T02 Algorithm sketch]
  T01 --> T10[VC-T10 Types]
  T01 --> T11[VC-T11 Prisma]
  T10 --> T12[VC-T12 API]
  T11 --> T12
  T12 --> T14[VC-T14 OpenAPI]
  T12 --> T15[VC-T15 Web api.ts]
  T13[VC-T13 Title max] --> T14
  T20[VC-T20 Title UX] --> T21[VC-T21 Library]
  T15 --> T30[VC-T30 Voice UI]
  T30 --> T40[VC-T40 Rehearsal load]
  T02 --> T41[VC-T41 Web Speech]
  T40 --> T41
  T41 --> T43[VC-T43 Fallbacks]
  T42[VC-T42 Server TTS] --> T45[VC-T45 Toast]
```

---

## Risk register (junior-friendly)

| Risk | Mitigation task |
|------|-----------------|
| **Character id churn** on re-parse | VC-T50 + document in README |
| **Safari** blocks autoplay | VC-T53; may need **gesture** primer (existing patterns) |
| **Sparse voices** on OS | VC-T43 + honest copy |
| **Scope creep** | Stop at VC-SPEC **non-goals** (NG-01–NG-04) |

---

## Release checklist (from VC-SPEC §12)

Transfer to PR template:

- [ ] Play title behavior matches **PV-01–PV-04** (including server validation).  
- [ ] Voice UI + persistence **PV-10–PV-13**.  
- [ ] TTS mapping **PV-20–PV-24** + fallbacks **PV-21**.  
- [ ] Defaults / legacy **PV-30–PV-31**.  
- [ ] Accessibility + copy review **complete**.  
- [ ] OpenAPI + types **in sync**.

---

## Document control

| Version | Date | Author | Notes |
|---------|------|--------|-------|
| 1.0 | 2026-04-04 | Technical architecture (task backlog) | Initial implementation tasks for VC-SPEC |
