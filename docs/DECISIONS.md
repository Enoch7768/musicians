# Architecture Decision Records

This file records product and engineering decisions. Proposed decisions are not silently treated as approved.

## Accepted product decisions

### D-001 — Standalone, local-first product
**Status:** Accepted  
**Decision:** Windows desktop app plus installable mobile/tablet PWA. Local storage, manual backup/import/export, no mandatory account or cloud sync.  
**Reason:** User explicitly selected both platforms and local storage.

### D-002 — Two visual themes
**Status:** Accepted  
**Decision:** Purpose-designed dark studio and light editorial themes.  
**Reason:** User selected both visual directions.

### D-003 — Groq as optional AI provider
**Status:** Accepted  
**Decision:** Use Groq for supported speech/transcription tasks with queueing and rate-limit protection. Keep deterministic theory, tuner and metronome independent of AI.  
**Reason:** User requested Groq and explicitly raised rate-limit concerns.

### D-004 — No guarantee of 100% AI transcription
**Status:** Accepted  
**Decision:** Measure accuracy, preserve uncertainty, require human review for verified status.  
**Reason:** Absolute accuracy cannot be guaranteed for arbitrary recordings and arrangements.

### D-005 — User-selectable notation
**Status:** Accepted  
**Decision:** Nashville numbers, Roman numerals, Do Re Mi, chord names, or combinations; preferences include fixed/movable Do and minor-key conventions.  
**Reason:** User wants musicians to choose their preferred system.

### D-006 — Full major/minor support
**Status:** Accepted  
**Decision:** All 12 major and all 12 minor tonics, with natural, harmonic and melodic minor contexts.  
**Reason:** Explicit product requirement.

### D-007 — MIT license baseline
**Status:** Accepted for initial repository foundation; owner may change before public release.  
**Decision:** Use MIT for repository code and documentation unless the maintainer changes it. Third-party assets/data remain governed by their own terms.  
**Reason:** A clear standard license is preferable to an ambiguous placeholder.

## Proposed technical decisions (validate in Phase 0)

### D-008 — TypeScript monorepo
**Status:** Proposed  
**Decision:** Shared TypeScript domain packages used by desktop and PWA shells.  
**Validation:** Confirm tooling, package manager and build constraints before locking versions.

### D-009 — Tauri desktop shell
**Status:** Proposed  
**Decision:** Tauri for Windows desktop packaging with narrow capabilities.  
**Validation:** Verify Windows build setup, microphone/audio behavior, secure credential storage and installer requirements.

### D-010 — SQLite + IndexedDB
**Status:** Proposed  
**Decision:** SQLite on desktop and IndexedDB in PWA, with shared repository contracts and versioned interchange.  
**Validation:** Confirm migration and backup compatibility.

### D-011 — Groq credential handling
**Status:** Proposed  
**Decision:** Native OS-protected storage for desktop; session-only user key in PWA by default. No shared application key in distributed clients.  
**Validation:** Confirm Tauri secure storage integration and PWA disclosure UX.

## Change process

Add a new numbered decision with context, options, decision, consequences, and date when changing a material architectural choice. Update all affected docs and tracker in the same change.
