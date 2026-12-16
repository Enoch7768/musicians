# Implementation Tracker

**Current status:** 0% implementation tasks completed.  
**Documentation status:** Initial product and engineering documentation established.  
**Last updated:** 2026-12-16

This is a planning tracker. A task is complete only after code exists, relevant tests have run, and evidence is recorded. Do not infer implementation progress from documentation.

## Phase 0 — Engineering foundation
- [ ] Confirm toolchain and supported Windows environment.
- [ ] Select package manager and pin versions.
- [ ] Create monorepo workspace.
- [ ] Configure strict TypeScript, lint, format and test commands.
- [ ] Create desktop and PWA shells.
- [ ] Establish minimal essential CI.
- [ ] Record reproducible setup/build instructions.

## Phase 1 — Music theory engine
- [ ] Pitch classes and spelling.
- [ ] Major and three minor scale contexts.
- [ ] Chord model/parser/formatter.
- [ ] Diatonic triads and sevenths.
- [ ] Extended/altered/suspended/slash chords.
- [ ] Nashville conventions.
- [ ] Roman numeral analysis.
- [ ] Fixed/movable solfege.
- [ ] Transposition and modulation.
- [ ] Exhaustive/property tests.

## Phase 2 — Local storage and songbook
- [ ] Canonical schema and migrations.
- [ ] SQLite adapter.
- [ ] IndexedDB adapter.
- [ ] Shared repository contract tests.
- [ ] Song CRUD, collections and search.
- [ ] Backup/import/export.
- [ ] Data portability tests.

## Phase 3 — Song editor
- [ ] Structured lyric/section editor.
- [ ] Chord placement anchors.
- [ ] Notation rendering.
- [ ] Per-song key and notation settings.
- [ ] Undo/redo and keyboard workflows.
- [ ] Responsive editor tests.

## Phase 4 — Song discovery
- [ ] Select compliant providers.
- [ ] Search adapters and normalized results.
- [ ] Version/arrangement comparison.
- [ ] Source provenance and attribution.
- [ ] Reviewed chart import.

## Phase 5 — Audio and Groq
- [ ] Audio validation and waveform.
- [ ] Local pitch/onset/tempo analysis.
- [ ] Chord candidate engine.
- [ ] Secure Groq adapters.
- [ ] Queue, cache, retry, cancellation and rate limits.
- [ ] Transcript timestamps.
- [ ] Lyric and chord alignment.
- [ ] Confidence/review interface.
- [ ] Accuracy evaluation corpus and report.

## Phase 6 — Musician tools
- [ ] Guitar tuner.
- [ ] Bass tuner.
- [ ] Custom tuning profiles.
- [ ] Metronome and tap tempo.
- [ ] Click subdivisions/count-in.
- [ ] Playback-follow mode.
- [ ] Setlists and performance view.

## Phase 7 — Release
- [ ] Dark/light visual system.
- [ ] Accessibility and responsive audit.
- [ ] Offline behavior audit.
- [ ] Backup/restore upgrade rehearsal.
- [ ] Security and dependency review.
- [ ] Windows packaging.
- [ ] PWA install/release guide.
- [ ] Release test report and known limitations.

## Evidence log

No implementation or automated test evidence has been recorded yet. Update this section with commit SHA, commands and results as work is completed.


## Phase 0 evidence update — 2026-12-16

Completed repository work:
- [x] Inspect existing repository tree and documentation-only baseline.
- [x] Add Node.js 26.15.0 pin.
- [x] Add pnpm 12.28.0 workspace and root scripts.
- [x] Add strict TypeScript base configuration.
- [x] Add minimal `@musicians/domain` package and smoke-test source.
- [x] Research and record current Node, pnpm, TypeScript and Prettier versions.
- [x] Record Phase 0 audit and prerequisites.

Not yet verified:
- [ ] Run pnpm install and commit pnpm-lock.yaml.
- [ ] Run typecheck, tests, build and format check.
- [ ] Verify Rust/MSVC/WebView2 on Windows.
- [ ] Select PWA framework.
- [ ] Build Tauri and PWA shells.
- [ ] Add essential CI.

**Important:** No test or build command has been executed in this session. The smoke test exists as source code only. Phase 0 is not complete.
