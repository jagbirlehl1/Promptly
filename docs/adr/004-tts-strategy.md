# ADR 004 — TTS strategy (AI / partner lines)

## Status

Accepted

## Context

Partner and AI lines should be read aloud with **stable voice mapping** per character (F-SPEC FR-021, FR-024). Cloud TTS may be required for quality or casting.

## Decision

- **MVP:** **Web Speech API** (`speechSynthesis`) in the browser for partner lines, with voice selection best-effort per character.
- **Future:** optional **cloud TTS** behind feature flags, with **no script text** sent to providers without policy review; caching and rate limits TBD.

## Consequences

- Quality varies by OS/browser; product copy may mention “voice depends on your device.”
- Server session records **modality** (`audio_video` vs `audio_only`) for analytics and future provider routing.
