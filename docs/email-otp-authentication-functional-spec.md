# Promptly — Email and one-time code authentication (functional specification)

**Version:** 1.0  
**Date:** 2026-04-04  
**Status:** Draft for product, design, engineering, compliance  
**Audience:** Product, design, engineering, legal (privacy / minors where applicable)  

---

## 1. Purpose

This document specifies **end-user authentication and authorization** for Promptly so that:

- Users **sign in with email** and a **one-time 6-digit code** (no reusable password stored or typed for routine access).
- **Sessions** are **time-bound** (**48 hours**), after which users **re-authenticate** with the **same method** (email + new code).
- **Data isolation:** each signed-in user may access **only scripts they uploaded** (and rehearsal sessions and related data tied to those scripts).

It complements existing data concepts (e.g. script **ownership** in the product data model) and replaces ad-hoc or development-only authentication for production use.

---

## 2. Goals and non-goals

### 2.1 Goals

| Goal | Description |
|------|-------------|
| **Low friction** | Email is familiar; a short code avoids password management for young users and educators. |
| **Security** | No static password for the app; codes are **single-use** (per successful verification) and **short-lived**. |
| **Clear session boundary** | Users understand that staying signed in lasts **48 hours**, then they must sign in again the **same way**. |
| **Tenant isolation** | Library, script detail, review, practice, and rehearsal flows only expose **the current user’s** scripts. |

### 2.2 Non-goals (this release)

- Social login (Google, Apple, etc.).
- Long-lived “remember this device for 30 days” beyond the 48-hour session policy (unless product adds a separate epic).
- Password-based login, magic links that log the user in **without** entering a code (unless explicitly merged into a single “verify” step—default here is **email + 6-digit code**).
- Multi-factor authentication beyond email possession (SMS, authenticator apps).
- Organization / classroom accounts, shared libraries, or admin impersonation.

---

## 3. Personas and UX principles

- **Young learner (approx. 10–14):** Short sentences, obvious **next step** after entering email (“Check your email”), **large numeric input** for the code, **clear errors** (wrong code, expired code) without blame.
- **Teacher / parent:** Needs **trust** (what we do with email), **predictable** logout / session end.
- **Cross-cutting:** **Progressive disclosure** — ask for email first, then code; avoid showing both fields at once unless the product prefers a single screen (see §6).

**Principles:** one primary action per step, **accessible** forms (labels, errors, focus), **rate-limit** user-visible messaging when abuse is detected (no scary technical jargon).

---

## 4. Definitions

| Term | Meaning |
|------|--------|
| **Sign-in / login** | The process of proving control of an email address and receiving an **app session**. |
| **Verification code** | A **six-digit numeric** code sent to the user’s email **each time** they initiate sign-in (or re-auth after expiry). |
| **App session** | Server-issued credential (e.g. token in cookie or storage) representing the user for API calls, valid until **expiry** (48 hours from issuance or refresh—see §7). |
| **User** | A stable account keyed by **verified email** (and internal user id), owning **scripts** and related **sessions**. |

---

## 5. Functional requirements

### 5.1 Sign-in with email

- The user can **enter their email address** on a dedicated **Sign in** entry point (or modal/route—design decision).
- The system **validates** email format client-side (basic) and server-side (normalize, reject invalid).
- On **submit**, the system **requests delivery** of a **new 6-digit code** to that address (see §5.2).
- The UI **does not** require a password.

**Empty / new user:** If the email is **not** yet registered, product behavior must be explicit:

| Option | Behavior |
|--------|----------|
| **A — Account on first sign-in** | First successful verification **creates** the user and signs them in (passwordless registration). |
| **B — Invite-only** | Only existing emails receive codes; **unknown** email shows a clear message. |

**Recommendation for consumer / educational use:** **Option A** unless compliance requires closed invitations.

---

### 5.2 Six-digit verification code

- **Format:** Exactly **6 digits** (0–9), e.g. `482913`.
- **Generation:** Each sign-in attempt that triggers send produces a **new** code (no reuse of the previous code for a new request).
- **Delivery:** Sent to the email address entered (email channel specified in §8).
- **Entry:** User types the code on a **second step** (or inline field after send—design decision). Input should accept paste, strip spaces, and limit to six digits.
- **Verification:** User submits the code; server validates **match**, **not expired**, **not already used** (single-use consumption on success).

**Wrong code:** Clear message, allow retry within limits; optional **Resend code** after cooldown (§5.4).

---

### 5.3 Session duration: 48 hours

- After successful verification, the user is **signed in** with an **app session** lasting **48 hours** from the time of issuance (or from the policy anchor defined in §7—**wall-clock 48 hours** unless stated otherwise).
- While signed in, the user can use the app **without** re-entering email or code unless they **sign out** or the session **expires**.
- **Expiry:** When the session expires, the user is **treated as signed out** for API access and redirected or prompted to **sign in again** using **email + new 6-digit code** (same flow as initial login).

**Clock skew:** Client may show a friendly “Session expired” message; server is authoritative.

---

### 5.4 Re-authentication after 48 hours

- Re-auth uses the **same** flow: **email → new code → verify**.
- No separate “renewal” path that bypasses email (unless a future epic adds refresh tokens with explicit product rules).

---

### 5.5 Script access (authorization)

- **Rule:** A signed-in user may **list, read, update, delete** only **scripts where they are the owner** (uploader / creator).
- **Rehearsal and practice sessions** tied to a script inherit that rule: only if the script belongs to the user.
- **Cross-user access:** By default **denied** — another user’s script id must **not** be accessible via API (404 or 403 per API policy).

**Upload:** New scripts are created **under the current user** only.

---

## 6. User flows (conceptual)

### 6.1 Happy path — first-time or returning user

1. User opens **Sign in**.
2. User enters **email** → **Continue** (or **Send code**).
3. System sends **6-digit code** to email.
4. User enters **code** → **Verify** (or **Continue**).
5. User lands on the main app (e.g. library) **signed in**.

### 6.2 Session expiry

1. User uses the app; after **48 hours** from session start, the next API call fails with **401** (or client detects expiry proactively).
2. Client clears local session state and shows **Sign in** with **session expired** messaging (non-alarming).
3. User repeats **email + new code** flow.

### 6.3 Sign out

- User can **Sign out** from a visible account menu (design placement).
- Sign out **invalidates** the session server-side when possible and **clears** client credentials.

---

## 7. Session policy (product detail)

| Attribute | Specification |
|-----------|----------------|
| **Lifetime** | **48 hours** from successful verification (initial session issuance). |
| **Extension** | If the product uses **refresh tokens** or **sliding session**, the **maximum** continuous access without re-entering email + code must still be **48 hours** unless explicitly revised — default: **fixed 48h from first login** of the cycle (no silent extension). **Clarify in implementation** one of: fixed absolute expiry vs sliding window capped at 48h. |
| **Transport** | Prefer **HttpOnly, Secure** cookies for browser session token, or equivalent secure storage strategy; avoid long-lived tokens in `localStorage` without risk assessment. |

**Recommendation:** State clearly in UX: *“Stay signed in for 48 hours, then we’ll ask for your email and code again.”*

---

## 8. Email delivery and content

- **Sender identity:** Branded “Promptly” (or product name) from a verified domain (implementation).
- **Email body (minimum):**
  - Short explanation: “Your sign-in code is …”
  - The **6-digit code** (large, readable).
  - Expiry time for the code (e.g. “This code expires in 10 minutes”).
  - Security note: “If you didn’t request this, ignore this email.”
- **Rate limiting:** Limit **requests per email** and **per IP** to reduce abuse (exact numbers: engineering).

---

## 9. Security and abuse considerations (non-functional, product-aware)

- **Code entropy:** Six digits = 1,000,000 possibilities; mitigate with **short TTL**, **attempt limits**, and **throttling** on verify.
- **Enumeration:** Error messages should not confirm whether an email is registered if product chose Option B (invite-only); if Option A, “check your email” for both new and existing can reduce enumeration.
- **Kids / COPPA / GDPR-K:** If email collection applies to under-13 or regional minors, **legal review** required for consent and parental flows; this spec does not define age verification.

---

## 10. Edge cases

| Scenario | Expected behavior |
|----------|-------------------|
| User requests code twice quickly | Second send **invalidates** or **supersedes** the first code (only latest valid). |
| Code expired | “Code expired—request a new one.” |
| Too many wrong attempts | Temporary lockout or cooldown; friendly message. |
| User closes browser before entering code | Can restart from email entry; new code on new send. |
| Email not received | **Resend** after cooldown; link to spam-folder hint. |
| Same email on two devices | Both may receive codes; each successful verification creates a **session for that device** (or global session policy—product decides single vs multi-device). |

---

## 11. Acceptance criteria (high level)

1. User can **sign in** using **only email** and a **6-digit code** received by email—**no app password**.  
2. A **new** code is generated and sent **each time** the user initiates the email sign-in flow (per request policy in §5.2).  
3. After sign-in, the user remains authenticated for **48 hours**, then must **re-authenticate** with **email + new code**.  
4. **Scripts** (and dependent rehearsal data) are visible **only** for the **current user**; other users’ scripts are inaccessible.  
5. **Sign out** ends the session and requires full sign-in again.  
6. Errors and empty states are **clear** for a **young audience** (short copy, actionable next step).

---

## 12. Open questions for product / legal / engineering

1. **Account creation:** Confirm **Option A** (auto-register on first successful verification) vs **Option B** (invite-only).  
2. **Session model:** Fixed 48h from login vs sliding window; single-device vs multi-device sessions.  
3. **Token storage:** Cookie vs header; CSRF strategy for cookie-based auth.  
4. **Minors:** Email collection and marketing consent; parental consent if required.  
5. **Migration:** Map existing `dev-user-1` / demo data to real users or reset for production.

---

## 13. Traceability to existing product concepts

- **Script ownership:** Aligns with a model where each script has an **owner** (e.g. `ownerId`); all list and detail APIs filter by **authenticated user id**.  
- **API authentication:** Replaces development-only bearer tokens with **session tokens** issued after OTP verification.

---

## 14. Document history

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | 2026-04-04 | Initial functional spec |
