# ADR 001: Consecutive dialogue merge separator

**Status:** Accepted  
**Date:** 2026-04-04  
**Context:** [promptly-script-parse-review-enhancement-functional-spec.md](../promptly-script-parse-review-enhancement-functional-spec.md) **PR-02**, open question §12.1.

## Decision

When merging adjacent `dialogue` elements with the same `characterId`, joined text uses the separator **`"\n\n"`** (`MERGE_DIALOGUE_SEPARATOR` in `packages/parser/src/mergeDialogue.ts`).

## Rationale

- Preserves stanza-like breaks between what were separate lines in the source.
- Deterministic and easy to explain in UI/docs.
- If product later prefers single newlines only, change the constant and adjust golden fixtures.

## Consequences

- Merged blocks display with a visible paragraph gap between former lines.
- Idempotence and worst-confidence rules are unaffected.
