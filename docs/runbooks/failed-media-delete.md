# Runbook: Failed media / account delete

## When to use

User or system reports **objects still present** after delete, `DELETE /v1/users/me` partial failure, or storage lifecycle errors.

## Checks

1. **Application logs**: delete job id, object id hash (no raw paths with secrets).
2. **Object storage**: list **versioning** and **replication lag**.
3. **DB**: confirm user/script/session rows removed after account delete (cascade).

## Mitigation

- Retry delete with **exponential backoff**; escalate if bucket policy blocks.
- For **DSAR**, document manual purge only under legal process — **no** ad hoc CLI on prod without approval.

## Verification

- Automated test: **upload → process → delete → assert object missing** (once real storage exists).
