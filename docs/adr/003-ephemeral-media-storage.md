# ADR 003 — Ephemeral media storage

## Status

Accepted (MVP: stub)

## Context

User turns may include audio/video blobs. Policy requires **ephemeral** retention and verified deletion after analysis (F-SPEC §10, BASE-SPEC §7).

## Decision

- **Current build:** turns store a **stub** `mediaKey`; `POST .../media/upload-url` returns `uploadUrl: null`. No cloud bucket in dev.
- **Target:** object storage with **pre-signed uploads**, metadata rows (`media_object_id`, `expires_at`), lifecycle rules, and **delete-after-analysis** with tests.

## Consequences

- Metrics and runbooks treat **failed deletes** as operational incidents once real storage ships.
- Logs must remain **id/hash only** — never raw media or transcript in application logs.
