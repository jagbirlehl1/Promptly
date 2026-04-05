# ADR 002 — Rehearsal orchestration: client vs server

## Status

Accepted

## Context

Rehearsal needs a single source of truth for line order, scope, pause/resume, and whose turn it is (F-SPEC rehearsal journey, BASE-SPEC §4.1).

## Decision

- **Line iteration and “whose turn”** run in the **browser** using `buildRehearsalLines` / shared parser utilities, driven by session scope loaded from the API.
- **Session lifecycle** (create, complete, abandon) and **turn persistence** are **server-owned** for auditability and future multimodal feedback.

## Consequences

- Offline rehearsal beyond cached shell is **out of scope** until explicitly designed (honest offline messaging in PWA).
- Server can validate scope and character ids; it does not need to stream every line tick in real time.
