# Implementation Plan

This is the authoritative build sequence. Do not skip foundational gates or mark work complete without code and test evidence.

## Phase 0 — Repository and engineering foundation

**Goal:** Establish a reproducible, secure, testable workspace before product implementation.

Tasks:
1. Confirm default branch, repository permissions, Node/package manager, Tauri prerequisites, Rust toolchain and Windows build target.
2. Select and pin compatible stable versions; commit lockfiles.
3. Create monorepo workspace and package boundaries from ARCHITECTURE.md.
4. Configure TypeScript strict mode, formatting, linting and minimal CI.
5. Add a small test runner and a smoke test.
6. Configure safe environment examples and secret scanning.
7. Select and document a lightweight UI approach.
8. Scaffold the shared PWA and Tauri desktop shells.
9. Verify desktop and PWA shells can build before feature work.
10. Record actual commands, tool versions and baseline results.

Exit gate: committed lockfile; clean install, typecheck, format check, unit tests, PWA build and Tauri Windows build succeed on a documented Windows environment; essential CI reproduces the same checks.

## Phase 1 — Canonical music theory engine

**Goal:** Correct deterministic theory before UI or AI.

Tasks:
1. Pitch class, enharmonic spelling and interval primitives.
2. Major and natural/harmonic/melodic minor scales.
3. Diatonic triads and seventh chords.
4. Extended, altered, suspended, diminished, augmented and slash chords.
5. Chord parsing/serialization with explicit unsupported-symbol errors.
6. Nashville notation with configurable minor-key convention.
7. Roman numeral analysis with quality and alteration.
8. Fixed Do and movable Do solfege with selectable minor conventions.
9. Chromatic transposition and spelling preferences.
10. Modulation and section-level key context.
11. Property-based and exhaustive tests for every tonic.

Exit gate: every supported conversion is deterministic, round-trips preserve structure, and no unresolved critical theory defects.

### Phase 1 implementation update — 2026-12-16

The deterministic domain package now includes pitch and spelling, four scale contexts, bounded chord parsing, diatonic harmony, Nashville/Roman/solfege analysis, transposition, harmonic-function classification and chord-only key-centre hypotheses. Test source is committed, but execution remains unverified. This is not a complete or musician-validated theory engine.

## Phase 2 — Local data and songbook

Storage versioning, SQLite/IndexedDB migration rules, repository behavior and import safety are specified in [STORAGE_AND_MIGRATIONS.md](STORAGE_AND_MIGRATIONS.md). Initial SQLite and IndexedDB adapters, native command routing and reusable repository tests are now implemented; their full CI/platform verification remains open.

Tasks:
1. Finalize schema and migration strategy.
2. Implement SQLite and IndexedDB repository adapters.
3. Shared repository contract tests.
4. Song CRUD, search, tags, favorites and collections.
5. Sections, lyric lines, chord events and arrangement metadata.
6. Versioned import/export with archive safety.
7. Cross-platform interchange tests.

Exit gate: create/edit/close/reopen/export/import a song without data loss on both targets.

## Phase 3 — Song editor and notation views

Tasks:
1. Build song editor with structured sections and lines.
2. Place chords at character/token anchors.
3. Render chord names and selected number systems.
4. Key and notation selectors, per-song and global preferences.
5. Capo/tuning/tempo/meter metadata.
6. Accessible keyboard-first editing and undo/redo.
7. Print/export-friendly lead sheet if scope allows.

Exit gate: edit chord placement, change key/system, save, reopen and confirm canonical data is unchanged.

## Phase 4 — Song discovery and chart import

Tasks:
1. Select compliant search providers and document terms.
2. Implement provider adapter and normalized result model.
3. Search title, artist, album and lyric phrase where provider permits.
4. Distinguish recordings, covers, live arrangements and versions.
5. Display provenance, retrieval date and licensing/usage notes.
6. Import chart data with review and mapping.
7. Preserve source and user edits separately.

Exit gate: imported content has traceable provenance, no prohibited scraping, and user confirms before saving.

## Phase 5 — Audio analysis and transcription

Tasks:
1. Audio file validation, decode, waveform and metadata.
2. Local pitch/onset/tempo feature extraction.
3. Chord hypothesis engine with confidence and alternatives.
4. Groq provider adapter and secure per-platform credential handling.
5. Rate-limit-aware queue, retry, cancellation and cache.
6. Speech transcription and word timestamps.
7. Align words to audio; align chord hypotheses independently.
8. Review UI for uncertain words/chords and manual correction.
9. Preserve provenance and original audio.

Exit gate: representative audio corpus is evaluated; limitations and metrics are published; uncertain results are visibly marked; provider failure does not break local workflows.

## Phase 6 — Tuner, metronome and performance

Tasks:
1. Microphone permission and audio input lifecycle.
2. Pitch detector validated for guitar and bass frequency ranges.
3. String profiles and custom tunings.
4. Frequency, target note, cents deviation and stability display.
5. Metronome audio clock, BPM, meter, accents and subdivisions.
6. Tap tempo and count-in.
7. Playback-follow and synchronized lyric/chord highlight.
8. Setlists and per-song performance settings.

Exit gate: tuner validated against reference signals and physical instruments; metronome drift measured over long runs on target devices.

## Phase 7 — Polish, accessibility and release

Tasks:
1. Finalize distinctive dark/light design system.
2. Responsive desktop/tablet/mobile layouts.
3. Keyboard navigation, screen-reader labels and contrast audit.
4. Reduced motion and performance optimization.
5. Offline and storage-eviction behavior tests.
6. Security review and dependency audit.
7. Backup/restore and upgrade migration rehearsal.
8. Windows installer/signing decision and PWA install documentation.
9. Release notes, known limitations and support docs.

Exit gate: release checklist in TESTING.md passes; no critical/high security findings; known limitations disclosed.

## Dependency rules

- Phase 1 must precede production song editor and notation UI.
- Phase 2 schema must precede import/export and full editor persistence.
- Phase 4 provider selection must precede live song-search integration.
- Phase 5 must not block Phase 6 tuner/metronome; these are independent local tools.
- UI polish may proceed incrementally but must not replace domain correctness.

## Change control

If an agent proposes a change to confirmed product decisions, it must document the reason and ask for approval before implementing it. Update DECISIONS.md and related specs when a decision is approved.


## Phase 0 execution update — 2026-12-16

Repository inspection confirmed a documentation-only baseline. The first pnpm/TypeScript workspace skeleton and a minimal domain-package smoke test have now been committed. The exact initial pins are Node 26.15.0, pnpm 12.29.0, TypeScript 7.0.2 and Prettier 3.10.3. See [PHASE_0_AUDIT.md](PHASE_0_AUDIT.md).

Still outstanding: a real dependency install and committed lockfile; execution of typecheck/test/build/format commands; target Windows Rust/MSVC/WebView2 verification; successful essential CI. Phase 0 remains open.


### Phase 1 implementation update — diatonic triads

A deterministic triad builder now stacks thirds from the selected scale, so natural, harmonic and melodic minor qualities are derived from their actual interval content. Seventh chords, advanced chord syntax, notation conversions and full spelling rules remain to be implemented. Tests have been authored but not executed.

### Phase 1 implementation update — notation and chord transposition

Added the first deterministic APIs for Roman numerals, Nashville number analysis with selectable minor convention, fixed/movable Do solfege, and structure-preserving chord transposition (including slash bass). Tests cover representative diatonic/chromatic cases and both notation conventions, but have not been run. Full key-aware spelling, extended chord grammar and modulation are still pending.


### Phase 1 implementation update — diatonic seventh chords

Added scale-derived seventh-chord generation. The implementation stacks thirds from each selected scale and classifies the resulting interval signature, including the less-common augmented-major seventh and minor-major seventh families. Test source now checks all seven degrees in major, natural minor, harmonic minor and melodic minor. Tests remain unexecuted.


### Phase 1 implementation update — extended chord grammar

The parser now handles a practical, explicitly bounded subset of common extended and altered chord symbols, retaining root/bass distinction and suffix serialization. Added interval-level tests for compound extensions, alterations, add/omit modifiers and malformed symbols. These tests remain unexecuted. The full grammar and spelling-aware chord-tone model remain open.


### Phase 1 implementation update — key context

Added deterministic key/progression transposition and explicit section-level key-change tracking. The implementation preserves mode and melodic-minor direction, applies a shared spelling preference to key/chords, and validates unique section identifiers. It reports declared key changes only; automatic harmonic modulation detection and diatonic spelling are still open. Test source is committed but unexecuted.


### Phase 1 implementation update — diatonic spelling

Scale results now include key-aware note names in addition to pitch classes. The spelling follows the expected letter sequence and computes accidentals for each degree, including sharp/flat major keys and harmonic/melodic minor raised degrees. Also corrected minor-prefix parsing and an obsolete test expectation for C13. Added tests are committed but unexecuted.


### Phase 1 implementation update — chord spelling and harmonic function

Added spellChordTones to preserve written root spelling and interval intent for altered and compound chord tones. Added analyzeHarmonicFunction for bounded deterministic classification of diatonic harmony, secondary dominants, parallel-mode borrowed triads and chromatic chords. It is intentionally not a complete functional-harmony or modulation engine. Test source is committed but unexecuted.


### Phase 0 application-shell update — 2026-12-16

Selected framework-free TypeScript + DOM with Vite 8.4.4, a small explicit PWA service worker, and Tauri 2.13.1 for the Windows wrapper. Both shells now have source/configuration scaffolds and root development/build commands. The service worker intentionally excludes audio uploads and provider traffic.

The shell scaffolds are committed but not built in the target environment. The available execution environment has Node 22.16.0 (the project requires 26.15.0), no pnpm, no Rust toolchain, and cannot resolve registry.npmjs.org. Therefore it cannot generate a trustworthy lockfile or run project commands. Run tools/verify-phase0.ps1 on the target Windows machine and commit pnpm-lock.yaml. Essential CI is already configured; a successful run and Windows verification are still required. Phase 0 remains open.


### Essential CI implementation — 2026-12-16

The minimal workflow now runs quality checks on Ubuntu and a Tauri desktop build on Windows. It uses Node 26.15.0 and pnpm 12.29.0. Until the first lockfile is committed, CI resolves dependencies without frozen mode and exports the generated lockfile artifact; once committed, installs become frozen. A green workflow run and Windows developer-machine verification are still required for Phase 0 exit.
