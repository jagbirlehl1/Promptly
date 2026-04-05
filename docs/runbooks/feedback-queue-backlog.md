# Runbook: Feedback job queue backlog

## When to use

`feedback_jobs_enqueued_total` grows while completed sessions stay in `pending` feedback for a long time, or queue depth alerts fire.

## Checks

1. **Worker health**: process up, consumers connected, dead-letter queue rate.
2. **Downstream**: STT/LLM latency and error rate.
3. **Database**: job table growth, stuck `processing` rows older than SLA.

## Mitigation

- Scale workers horizontally if CPU-bound; tune **batch size** and **concurrency** if provider-limited.
- **Pause enqueue** only if storage or safety pipeline is failing — prefer **honest errors** (FR-073) over silent drops.

## Prevention

- Idempotent jobs keyed by `sessionId` + version.
- Alerts on **age of oldest pending job**.
