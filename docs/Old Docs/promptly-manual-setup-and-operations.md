# Manual setup & operations (Promptly — first feature)

**Purpose:** Work that **cannot** be completed by committing application code alone: accounts, legal, identity providers, cloud resources, secrets, DNS, design handoffs, and compliance checkpoints. Use this alongside [promptly-script-ingestion-implementation-tasks.md](./promptly-script-ingestion-implementation-tasks.md).

**Audience:** Tech lead, DevOps, product owner, and anyone performing one-off setup.  
**Architecture guide:** [promptly-base-technical-spec.md](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md)

---

## 1. Why this document exists

The **script ingestion** feature is the **first vertical slice**. Junior developers can implement parsers and APIs following the task list, but **some prerequisites are organizational or manual**:

- A **legal entity** must approve privacy language before minors see upload flows.
- An **identity provider (IdP)** tenant must exist before OIDC can be configured in code.
- **Cloud accounts** and **billing** require human owners.
- **Secrets** should not be invented ad hoc in chat; they belong in a vault with rotation policy.

This document **describes each manual workstream** so nothing critical is forgotten.

---

## 2. Ownership and RACI (suggested)

| Workstream | Responsible | Accountable | Consulted | Informed |
|------------|-------------|-------------|-----------|----------|
| Cloud / IaC | Platform engineer | Tech lead | Security | Team |
| IdP (OIDC) | Platform or backend | Tech lead | Security | Team |
| Legal / privacy | Legal counsel | Product owner | Eng | Users |
| Design assets | Designer | Product owner | Eng | — |
| CI/CD secrets | Platform | Tech lead | — | Team |

Adjust to your organization.

---

## 3. Cloud and hosting (manual)

### 3.1 Create cloud accounts

1. **Decide primary cloud** (AWS, GCP, Azure — BASE-SPEC does not mandate one).  
2. **Create organization** with:  
   - Separate **production** and **non-production** accounts or projects.  
   - **Billing alerts** (e.g. 50%, 80%, 100% of monthly budget).  
3. **Document** account IDs, default region, and **data residency** choice (BASE-SPEC §12 “Regional”) for future AI endpoints.

### 3.2 Resources for first feature (minimum)

| Resource | Purpose | Notes |
|----------|---------|--------|
| **PostgreSQL** (managed) | `scripts`, `users` tables | Encryption at rest ON |
| **Runtime** for API | Container service or PaaS | TLS termination at load balancer |
| **Object storage** | Optional for this feature if uploads stream to memory only; if you buffer large files, short-lived bucket + lifecycle | BASE-SPEC §7 pattern for *later* media; scripts may stay DB-only if small |
| **Secrets manager** | DB URL, OIDC client secrets | No secrets in git |

**Manual decision:** If `POST /v1/scripts` holds files **only in memory** during extract-parse, you may **defer** object storage until rehearsal media. Record the decision in the implementation tasks **Deviations** table.

### 3.3 Network and TLS

1. Register **domain** (or use provider default domain for staging only).  
2. Issue **TLS certificates** (ACM, Google-managed, etc.).  
3. Enforce **HTTPS only**; HSTS for production (BASE-SPEC §11).

---

## 4. Identity provider (OIDC) — manual configuration

BASE-SPEC §6.3 specifies **OIDC** with short-lived access tokens. Code tasks reference “wire JWT validation”; **someone** must:

### 4.1 Create IdP tenant

1. Choose provider: **Auth0**, **Amazon Cognito**, **Azure AD B2C**, **Google Identity Platform**, **Keycloak** (self-hosted), etc.  
2. Create **application** of type **Single Page Application** (or **Regular Web** if using BFF pattern — decide with security).  
3. Configure:  
   - **Allowed callback URLs**: `https://<staging-app>/callback`, `http://localhost:<port>/callback` for dev.  
   - **Allowed logout URLs** similarly.  
   - **Allowed web origins** for CORS.  

### 4.2 Claims and users

1. Decide if **email** is primary `sub` mapping or provider `sub` + email claim.  
2. For **future** age gate (FR-050): plan custom claims or user metadata for `date_of_birth` — **do not** implement in script-only MVP unless product requires it **before** launch.  
3. Export **well-known URL** and **client ID** (public); **client secret** only if using confidential client (server-side).

### 4.3 Handoff to developers

Provide securely (not in Slack plain text long-term):

- `ISSUER_URL`  
- `CLIENT_ID`  
- `AUDIENCE` (if API uses custom audience)  
- `CLIENT_SECRET` (if applicable) → **secrets manager only**

---

## 5. Database — manual steps

1. **Create** PostgreSQL instance (version agreed by team).  
2. **Create** application role with least privilege: `SELECT, INSERT, UPDATE, DELETE` on app schema only; no `SUPERUSER`.  
3. **Run migrations** from CI or approved pipeline — not by hand in prod except break-glass.  
4. **Backup** policy: daily snapshots; **test restore** once before launch.  
5. **PII note:** `users` table will hold DOB later; restrict who can query prod read replicas.

---

## 6. CI/CD and secrets (manual)

### 6.1 Repository secrets

In GitHub/GitLab/Azure DevOps, add:

| Secret | Used for |
|--------|----------|
| `DATABASE_URL` | Migrations / integration tests in CI (use ephemeral DB or scoped user) |
| `OIDC_*` or test tokens | Contract tests if needed |
| Cloud deploy credentials | OIDC federation to cloud preferred over long-lived keys |

### 6.2 Environments

Per BASE-SPEC §16: **dev**, **staging**, **prod** with **isolated** databases and secrets.

**Manual gate:** First production deploy requires **checklist sign-off** (tech lead + product).

---

## 7. Legal, privacy, and youth safety (manual)

**BASE-SPEC §12** — engineering implements controls; **legal** approves text.

### 7.1 Before public beta with real users

1. **Privacy policy** — must describe: script upload, parsing, storage of `parsed_json`, **no** rehearsal audio/video in this feature (still state retention for scripts).  
2. **Terms of use** — user attestation they have rights to the script (F-SPEC content rule).  
3. **COPPA / minors** — if **any** user under 13 or under 18 is in scope, **counsel** defines parental consent flow **before** enabling production marketing to schools. Script ingestion may still be behind **adult-only** beta flag until consent flow ships.

### 7.2 Microcopy review

Product/legal should approve:

- Upload area **privacy microcopy** (UX-03 in script ingestion spec).  
- **English-only** notice (UX-04).  
- Error messages that reference limitations (scanned PDF, etc.).

---

## 8. Design and brand (manual)

### 8.1 Assets developers cannot invent

1. **Promptly wordmark** and **favicon** set (multiple resolutions for PWA manifest).  
2. **Color tokens** — designer provides semantic names (`primary`, `surface`, …) mapped to hex; engineers map to CSS variables (FR-071).  
3. **Optional:** Figma or design file for **Add script** and **Review** screens.

### 8.2 Accessibility

Designer + engineer agree **focus order** and **contrast** for review table (WCAG 2.2 AA, AC-05).

---

## 9. Observability (manual configuration)

BASE-SPEC §14:

1. **Create** log aggregation project (Datadog, CloudWatch, Grafana Loki, etc.).  
2. **Configure** retention and **PII redaction** rules (no script body in logs).  
3. **Dashboards:** at minimum `script_parse_failed` rate and API latency p95.  
4. **Alerts:** optional for staging; production alert when error rate exceeds threshold.

**OpenTelemetry** collector setup (if used) is often **manual** first deployment.

---

## 10. Security review checklist (manual)

Before wider release:

- [ ] **Dependency** scan (Snyk, Dependabot) policy enabled.  
- [ ] **SAST** on repo.  
- [ ] **Pen test** or lightweight OWASP ASVS review for auth + file upload (BASE-SPEC §15).  
- [ ] **CORS** restricted to known origins.  
- [ ] **Rate limiting** verified in staging (task T-062).  

---

## 11. First-feature launch checklist (manual)

- [ ] Staging URL works end-to-end: upload → review → save → reload from library.  
- [ ] Production DB and secrets **separate** from staging.  
- [ ] Legal pages linked from app footer.  
- [ ] Support channel defined (email or form) for “PDF won’t parse” reports.  
- [ ] **Rollback plan:** previous API container image + DB migration down strategy.

---

## 12. Ongoing operations (not automated in v1)

| Task | Frequency | Owner |
|------|-----------|--------|
| Review cloud costs | Monthly | Platform |
| Rotate OIDC client secret (if any) | Per policy | Platform |
| Review IdP user list for abuse | As needed | Security |
| Update legal for new data uses | When feature adds AI processing | Legal + Product |

---

## 13. Reference links (internal)

- [Script ingestion implementation tasks](./promptly-script-ingestion-implementation-tasks.md)  
- [Script ingestion functional spec](./promptly-script-ingestion-functional-spec.md)  
- [Base technical spec](./Base%20functional%20and%20technical%20docs/promptly-base-technical-spec.md)  
- [Main functional spec](./Base%20functional%20and%20technical%20docs/Promptly-base-functional-spec.md)

---

*Document version: 1.0*
