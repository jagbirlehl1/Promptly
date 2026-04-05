# Runbook: AI provider outage

## When to use

Structured feedback, STT, or LLM calls fail at scale (5xx, quota, or circuit breaker open).

## Immediate checks

1. Confirm scope: **one provider** vs **all** routes — check API/worker logs (no raw script text).
2. Verify **API keys** and **environment** (staging vs prod) in the deployment store.
3. Check **provider status page** and **rate limits**.

## Mitigation

- Toggle **read-only feedback** or **queued** responses if feature flags exist.
- Communicate honest degradation in product copy (no fake scores).

## After incident

- Postmortem: root cause, time to detect, time to mitigate, follow-ups for retries and idempotency.
