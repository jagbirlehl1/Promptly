# Promptly — Email OTP authentication: implementation tasks

**Audience:** Junior developers (with architect-level guidance embedded)  
**Companion document:** [email-otp-authentication-functional-spec.md](./email-otp-authentication-functional-spec.md) (v1.0)  
**Version:** 1.0 · **Date:** 2026-04-04  
**Status:** Ready for backlog refinement  

---

## How to use this document

1. Read the **functional spec** fully — especially **§5** (requirements), **§7** (48h session), **§8** (email), and **§12** (open questions).  
2. **Lock product decisions** in Phase 0 before writing persistence code.  
3. Work in **phase order**; do not ship OTP without rate limits and hashed codes.  
4. After each task group: **`npm run build`** for affected workspaces (`@promptly/api`, `@promptly/web`) and run API tests if present.  
5. Check **Verification** bullets before marking a task complete.

**Current codebase anchors (as of this writing):**

- API resolves user via `resolveUserId` in `apps/api/src/auth.ts` (dev bearer → `dev-user-1`).  
- `preHandler` in `apps/api/src/server.ts` sets `request.userId`.  
- Routes already enforce **owner-scoped** access (`ownerId: userId`) for scripts and sessions.  
- Web sends `Authorization: Bearer ${VITE_DEV_TOKEN}` in `apps/web/src/api.ts`.  

**Goal:** Replace dev bearer auth with **email OTP** + **server sessions** (48h), while keeping **authorization** rules (only own scripts).

---

## Phase 0 — Product and security decisions (blocking)

Complete these **before** schema/API work:

| # | Decision | Options |
|---|----------|---------|
| 0.1 | **Registration** | **A:** Create `User` on first successful OTP verify (recommended in spec). **B:** Invite-only — reject unknown emails. |
| 0.2 | **Session transport** | **Cookies:** HttpOnly session cookie + CSRF strategy for mutating requests. **OR** **Bearer:** Opaque token returned from verify, stored in memory/`sessionStorage`, sent as `Authorization: Bearer <session>`. Pick one for v1. |
| 0.3 | **48h policy** | **Fixed:** expiry = `issuedAt + 48h` (simplest). Document in API responses if needed. |
| 0.4 | **Multi-device** | Each successful verify creates a **new** session row (multiple active sessions per user) vs single active session — affects logout (“this device only” vs “everywhere”). |
| 0.5 | **Email provider** | Dev: Mailpit/Mailhog/Mailtrap or **log-to-console**. Prod: SES, SendGrid, Postmark, etc. |

- [ ] Document chosen options in a short ADR or ticket comment.  
- [ ] If **cookie** auth: plan **SameSite**, `Secure`, path, and CORS `credentials: true` (already partially in `server.ts`).

**Verification:** Team agrees on 0.1–0.5 in writing.

---

## Phase 1 — Data model (Prisma)

### Task 1.1 — Extend `User` for email identity

**Goal:** Stable user keyed by email for OTP sign-in (Option A).

**Actions:**

- [ ] Add `email` field: **unique**, normalized (lowercase trim).  
- [ ] Add `emailVerifiedAt` (optional `DateTime`) if you want explicit verification state; **or** rely on “user exists only after OTP” for Option A.  
- [ ] Plan migration from `dev-user-1`: one-time script or manual SQL to assign existing demo scripts to a test user email (functional spec **§12** Q5).

**Verification:** `prisma migrate` applies cleanly; no duplicate emails.

---

### Task 1.2 — Store OTP challenges (do not store plaintext codes long-term)

**Actions:**

- [ ] New table, e.g. `LoginCode` / `EmailOtp`: `id`, `email` (normalized), `codeHash` (hash of 6-digit code + salt/pepper), `expiresAt`, `createdAt`, `consumedAt` (nullable), optional `attemptCount`.  
- [ ] **Invalidate** previous unconsumed codes for the same email when issuing a new one (spec **§10** — second send supersedes first).

**Verification:** You can explain why codes are **hashed** and **single-use**.

---

### Task 1.3 — Store app sessions (48h)

**Actions:**

- [ ] New table, e.g. `AuthSession`: `id`, `userId`, `tokenHash` (if using opaque token) **or** signed JWT id, `expiresAt` (`now + 48h`), `createdAt`, optional `userAgent`/`ip` for support.  
- [ ] If using **raw token in cookie/header**: store **only hash** of token (like session cookies in Rails/Django).  
- [ ] Index on `tokenHash` (or session id) for fast lookup.

**Verification:** Expired rows rejected or cleaned up (see Task 3.4).

---

## Phase 2 — Cryptography and secrets

### Task 2.1 — Code generation and hashing

- [ ] Generate **6-digit** code with **crypto-safe** RNG (`crypto.randomInt` in Node).  
- [ ] Hash with **Argon2id** or **bcrypt** before persistence; never log plaintext code in production.  
- [ ] Constant-time compare for verify (or compare hashes using timing-safe helper).

**Verification:** Unit tests: wrong code fails; correct code passes once; second use fails.

---

### Task 2.2 — Session token generation

- [ ] Generate **32+ bytes** random, base64url or hex; persist **hash only**; return **raw token once** to client (verify response or `Set-Cookie`).

---

## Phase 3 — API: auth endpoints

Implement routes **before** swapping `resolveUserId` globally, or behind a feature flag.

### Task 3.1 — `POST /v1/auth/email-code/request` (names illustrative)

**Body:** `{ "email": "user@example.com" }`

**Behavior:**

- [ ] Validate email format; normalize.  
- [ ] Rate limit **per IP** and **per email** (e.g. `@fastify/rate-limit` per route or custom counters).  
- [ ] If Option B: return generic “check email” without leaking existence.  
- [ ] Create new `LoginCode` row; invalidate previous pending codes for that email.  
- [ ] Send email (Task 4.1).  
- [ ] Response: **always** `202` or `200` with `{ "sent": true }` — avoid leaking account existence for Option A if product wants parity (spec **§9**).

**Verification:** Two rapid requests → only latest code works.

---

### Task 3.2 — `POST /v1/auth/email-code/verify`

**Body:** `{ "email": "...", "code": "123456" }`

**Behavior:**

- [ ] Normalize code (strip spaces).  
- [ ] Find latest **unconsumed**, **unexpired** challenge for email.  
- [ ] Increment attempts; lock after N failures (e.g. 5) for that challenge.  
- [ ] On match: **Option A** — `findOrCreate` user by email; **Option B** — error if no user.  
- [ ] Create `AuthSession` with `expiresAt = now + 48h`.  
- [ ] Mark challenge **consumed**.  
- [ ] Return session token (cookie **or** JSON `{ "token": "...", "expiresAt": "..." }` per Phase 0).

**Verification:** Successful verify returns usable session; wrong code does not create session.

---

### Task 3.3 — `POST /v1/auth/logout`

- [ ] Invalidate session (delete row or set `revokedAt`).  
- [ ] Clear cookie if cookie-based.  
- [ ] Idempotent (safe if already logged out).

---

### Task 3.4 — Optional `GET /v1/auth/session` or enrich existing health

- [ ] Return `{ userId, email, expiresAt }` for current session — useful for web shell.

---

### Task 3.5 — Replace `resolveUserId` in `apps/api/src/auth.ts`

- [ ] Read session from **Authorization header** or **cookie** (per Phase 0).  
- [ ] Lookup `AuthSession` by token hash; check `expiresAt > now`.  
- [ ] Set `request.userId` to `user.id`.  
- [ ] Keep **dev-only** path optional: if `NODE_ENV=development` and `PROMPTLY_DEV_TOKEN` set, allow legacy bearer for local testing **until** explicitly removed (document env).

**Verification:** All existing routes that use `request.userId` behave as before **when** a valid session is present.

---

## Phase 4 — Email delivery

### Task 4.1 — Mailer abstraction

- [ ] Interface `sendLoginCode(email, code, expiresInMinutes)`.  
- [ ] Dev: log to console or use local SMTP (Mailpit).  
- [ ] Prod: provider SDK; env vars for API keys.  
- [ ] Template includes spec **§8** minimum copy (code, expiry, “if not you, ignore”).

**Verification:** Request flow sends one email per code request; no code in logs in prod.

---

## Phase 5 — Authorization audit (should be mostly done)

### Task 5.1 — Confirm every script/session route uses `userId`

- [ ] Grep `apps/api/src` for `request.userId` and `ownerId`.  
- [ ] Ensure **no** route lists scripts without `ownerId` filter.  
- [ ] TTS or other routes: verify same rule (see `ttsRoutes.ts`).

**Verification:** Manual test: user A cannot `GET` user B’s script id (404/403).

---

## Phase 6 — Web app (`apps/web`)

### Task 6.1 — Auth routes and layout

- [ ] Add routes `/login` (or `/sign-in`) with **step 1:** email, **step 2:** code (functional spec **§6**).  
- [ ] Large numeric input for code; paste-friendly; `maxLength={6}`; `inputMode="numeric"`.  
- [ ] Short copy for kids (errors per spec **§11**).  
- [ ] **Resend code** button with cooldown (client + server enforced).

---

### Task 6.2 — API client changes (`apps/web/src/api.ts`)

- [ ] Remove hard-coded `VITE_DEV_TOKEN` for production builds; use session from **cookie** (`credentials: 'include'`) **or** store token from verify and pass `Authorization`.  
- [ ] Centralize `fetch` wrapper: on **401**, clear local auth state and redirect to login with “session expired” query param (non-alarming message).  
- [ ] Optional: decode JWT expiry client-side **if** JWT; otherwise rely on 401.

---

### Task 6.3 — Protected routes

- [ ] Wrap app shell: if no session, redirect to `/login` except public routes.  
- [ ] After login, redirect to intended path or `/scripts`.  
- [ ] **Sign out** button in header/account menu → `POST /v1/auth/logout` + clear client + redirect.

---

### Task 6.4 — UX copy

- [ ] Optional: one line about 48h session (functional spec **§7** recommendation).  
- [ ] Privacy link near email field if required by legal.

---

## Phase 7 — OpenAPI and types

- [ ] Update `openapi/openapi.yaml` with new auth paths, request/response schemas, and security scheme (bearer or cookie — document cookie name if applicable).  
- [ ] Regenerate or sync shared types in `packages/types` if API types are generated.

---

## Phase 8 — Testing and quality gates

### Task 8.1 — Automated tests

- [ ] API integration tests: request code → verify → call protected `GET /v1/scripts` with session.  
- [ ] Tests: expired code, wrong code, replay consumed code, rate limit smoke.  
- [ ] Web: minimal component test for login steps if project uses RTL.

---

### Task 8.2 — Manual QA checklist

| # | Case | Expected |
|---|------|----------|
| 1 | Happy path login | User lands on library; scripts load |
| 2 | Wrong code 5x | Cooldown / lockout message |
| 3 | Wait for code TTL | Expired message |
| 4 | Session 48h | Simulate short expiry in dev env or mock clock |
| 5 | Logout | Next API call 401; redirect to login |
| 6 | User A vs B | No cross-access to script ids |

---

## Phase 9 — Operations and cleanup

- [ ] **Cron job** or lazy delete: purge expired `AuthSession` and old `LoginCode` rows.  
- [ ] Metrics: OTP sent, verify success/fail, session created (optional Prometheus counters).  
- [ ] Document env vars in README or `docs/` (no secrets in repo).

---

## Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Brute force 6-digit codes | Short TTL (e.g. 10 min), attempt caps, rate limits |
| CSRF on cookie + mutating POST | SameSite=Lax/Strict + CSRF token or double-submit cookie |
| Email deliverability | SPF/DKIM for prod domain; monitor bounces |
| Lost `dev-user-1` data | Migration plan in Phase 1 |

---

## Definition of done

- [ ] Functional spec **§11** acceptance criteria met.  
- [ ] No plaintext OTP or session secrets in DB/logs.  
- [ ] Script ownership enforced for all relevant endpoints.  
- [ ] Build green; manual QA checklist completed.  
- [ ] OpenAPI / security scheme documented.

---

## Appendix A — Suggested task order (summary)

0. Phase 0 (decisions)  
1. Phase 1 + 2 (schema + crypto)  
2. Phase 3 + 4 (API + email)  
3. Phase 3.5 (`resolveUserId`)  
4. Phase 5 (audit)  
5. Phase 6 (web)  
6. Phase 7–9  

---

## Document history

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | 2026-04-04 | Initial backlog from functional spec v1.0 |
