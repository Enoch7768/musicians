## Unreleased

### Added

- Added exhaustive music-theory invariants across all 12 tonic pitch classes, five supported scale contexts, diatonic chord structures and chromatic transposition round trips.

- Local songbook library interface for creating, searching, editing and deleting songs.
- Structured song sections, lyric lines and editable chord anchors.
- Versioned JSON songbook backup export and validated import.
- Import conflict preview with keep-existing and explicit replace-existing choices.
- Atomic full-library restore for IndexedDB and desktop SQLite.

### Verification

- Essential CI run #130 passed both jobs for the songbook backup/restore increment.
- Ubuntu: typecheck, unit tests, PWA/domain build and formatting passed.
- Windows: native SQLite tests and Tauri desktop build passed after Rust MSVC setup.
- `pnpm-lock.yaml` is committed; CI now uses frozen-lockfile installs.
- Phase 0 still requires local verification on the maintainer's Windows development machine.

# Changelog

All notable changes to this project will be documented here.

The project is currently at the documentation-first foundation stage. No application release has been published.

## Unreleased

- Added the initial installable PWA shell (Vite, manifest, offline app-shell service worker) and Tauri 2 Windows desktop wrapper with minimal capabilities.
- Selected a framework-free TypeScript + DOM UI approach and added a Windows Phase 0 verification script.

- Established product requirements, architecture proposal, music theory specification, data model, audio/transcription plan, security policy, testing strategy, implementation phases, and agent handoff guidance.

- Added the initial pnpm/TypeScript workspace skeleton and Phase 0 repository/toolchain audit. No application feature release is included.

- Extended borrowed-chord analysis to parallel-mode seventh chords and corrected Roman/Nashville quality markers for seventh-chord types.
- Added bounded secondary leading-tone chord classification for diminished triads and diminished-family seventh chords, with regression cases.

- Added `analyzeHarmonicProgression` for immediate target-root resolution context on secondary dominant and secondary leading-tone candidates; test source covers resolved, unresolved and end-of-progression cases.

- Expanded borrowed triad/seventh matching to alternate supported scale collections, including harmonic minor and melodic minor; results expose the source scale and direction.

- Added chord-only key-centre suggestions across all twelve major and natural-minor keys, with evidence counts, confidence and explicit limits.

- Added section-aware key-centre comparison to distinguish stable sections, sustained-change candidates, temporary tonicization candidates and ambiguous/insufficient evidence.

### Fixed

- Added native SQLite command-boundary validation for required song aggregate structure, nested record IDs, chord provenance/verification, Unicode chord-anchor bounds, inferred confidence and timing values. Optional key/meter/tempo/capo validation parity remains pending. CI verification pending.

### Added

- Added song favorites and tags to the canonical model, PWA editing/cards, and native SQLite validation. Tags are bounded and deduplicated; both fields are preserved by aggregate storage and song backup/restore.

### Tests

- Added shared repository and native SQLite round-trip coverage for song favorites and tags.

### Added

- Added canonical, validated setlist and collection records, durable SQLite/IndexedDB persistence, native commands, PWA management UI and portable backup format v2. Version-1 song-only backups remain importable. Full restore replaces songs, setlists and collections in one adapter transaction.

- Added individual song removal from collections in the PWA organization panel; canonical song records remain untouched.

- Added adjacent move-up/move-down controls to reorder songs within setlists while preserving stable entry IDs and normalizing order values.
