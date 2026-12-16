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

### D-012 — Pinned JavaScript toolchain

**Status:** Selected for initial workspace foundation  
**Date:** 2026-12-16  
**Decision:** Node.js 26.15.0, Corepack 0.37.0 (installed separately because Node 25+ no longer bundles it), pnpm 12.28.0, TypeScript 7.0.2 and Prettier 3.10.3.  
**Reason:** These versions were checked against official release pages/package metadata on the decision date; Node 26 is Active LTS, and pnpm 12.28.0 includes a security fix documented in its release notes.  
**Consequences:** Exact pins are committed in configuration. A generated lockfile and actual Windows verification remain mandatory before treating the environment as reproducible.

### D-013 — Defer UI framework selection

**Status:** Open  
**Decision:** Do not select a UI framework during the initial workspace bootstrap.  
**Reason:** Evaluate musician-first editing interactions, accessibility, PWA support, offline operation, performance and bundle cost before choosing.  
**Consequences:** Phase 0 remains open; no application shell has been scaffolded.

### D-013 — Framework-free TypeScript application surface

**Status:** Accepted  
**Date:** 2026-12-16  
**Decision:** Use TypeScript, the browser DOM and native Web Components where reusable encapsulation is useful; do not add a UI framework in the initial application shell. Use Vite 8.4.4 for development and production bundling.  
**Reason:** The product needs a shared lightweight interface for a Windows Tauri WebView and installable mobile/tablet PWA. Native browser capabilities keep the runtime small, avoid framework coupling in the shared domain, and are sufficient for the planned song editor, notation and instrument-tool interactions. Revisit only if measured complexity or accessibility needs justify a framework.  
**Consequences:** The UI remains in apps/pwa; desktop wraps the same static build. Keep view code separate from domain and persistence packages. Vite and the Tauri CLI are exact-pinned; the generated pnpm lockfile is still required.

### D-014 — Shared PWA shell and explicit offline cache

**Status:** Accepted  
**Date:** 2026-12-16  
**Decision:** Build one Vite-powered web surface for PWA and Tauri. Use a small hand-maintained service worker that caches the app shell and same-origin static GET assets only. Do not cache audio uploads, external provider traffic or arbitrary requests.  
**Reason:** A narrow cache policy makes offline behavior easier to reason about and avoids silently retaining user recordings or provider responses.  
**Consequences:** Bump the cache name when the shell cache strategy changes. Add IndexedDB data persistence in Phase 2, separately from static asset caching.

### D-015 — Tauri desktop wrapper with minimal capabilities

**Status:** Accepted  
**Date:** 2026-12-16  
**Decision:** Use Tauri 2.13.1 for the Windows desktop wrapper, with only core:default window permissions in the initial capability set. Installer bundling remains disabled until icons and release/signing policy are ready.  
**Reason:** The user selected a Windows desktop app alongside the PWA. Tauri provides a native desktop container while reusing the web application surface.  
**Consequences:** Add filesystem, shell, network or credential permissions only alongside a specific feature and security review. Windows builds still require target-machine verification.
