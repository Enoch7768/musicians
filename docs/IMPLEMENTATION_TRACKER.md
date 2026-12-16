**Phase 0 status — 19 of 21 implementation checks complete (90%).** The pnpm lockfile is committed. Essential CI run #130 passed both the Ubuntu quality job and Windows Tauri/SQLite job, including typecheck, unit tests, PWA build, formatting, native SQLite tests and the Windows desktop build. Phase 0 remains open only for verification on the maintainer's actual Windows development machine and recording its exact local setup/build output.

### 2026-12-16 — Phase 1 section-aware key-centre comparison

- Added `analyzeSectionKeyCenters(sections)` in `keys.ts`, combining per-section chord-only rankings with adjacent-boundary interpretations.
- Distinguishes stable centres, sustained-change candidates (destination leads in two consecutive sections), temporary-tonicization candidates (source centre returns in the following section), final unconfirmed changes, ambiguous transitions and insufficient evidence.
- Added tests for a sustained C-to-D change, a one-section D excursion returning to C, a final unconfirmed destination, duplicate/blank IDs and empty chord arrays. **Not executed**.
- This is not confirmed modulation: melody, bass, duration, rhythm, phrase boundaries and explicit musician confirmation are not yet included.

### 2026-12-16 — Phase 1 chord-only key-centre suggestions

- Added `suggestKeyCenters(chordSymbols)`, ranking up to five candidates across all twelve major and natural-minor tonic contexts.
- Score evidence includes exact diatonic triad/seventh matches, tonic-quality occurrences, adjacent dominant-to-tonic patterns and penalties for roots outside the candidate scale.
- Results expose per-candidate evidence counts, a coarse confidence label and a warning to verify melody, bass, phrase endings and arrangement.
- Added tests for C-major and A-minor progressions, dominant resolution, empty input and short-progression confidence. **Not executed**.
- This is chord-only ranking, not key or modulation detection. It does not inspect melody, bass emphasis/duration, phrase segmentation or section-level key changes.

### 2026-12-16 — Phase 1 expanded modal interchange source collections

- Broadened borrowed triad/seventh matching beyond parallel natural major/minor to the other supported scale collections: major, natural minor, harmonic minor and melodic minor directions.
- Borrowed results now identify `borrowedFrom` and `borrowedDirection`; exact selected-scale and secondary-function matches retain precedence.
- Added a C-major E♭ augmented triad regression case identifying harmonic-minor borrowing and updated the Fm7 expected source metadata. **Not executed**.
- This does not claim all church modes, every chromatic relationship or phrase-level modal analysis.

### 2026-12-16 — Phase 1 progression-aware resolution context

- Added `analyzeHarmonicProgression`, which enriches each chord's bounded harmonic classification with an immediate next-chord target-root check.
- Secondary dominant/leading-tone candidates report `resolved`, `notResolved` or `noFollowingChord`; other chords report `notApplicable`.
- Added regression cases for D7→G, D7→Am, F#dim7→G, a final unresolved candidate and ordinary G7→C. **Not executed**.
- This is not full voice-leading or phrase-level modulation analysis.

### 2026-12-16 — Phase 2 backup, conflict preview and atomic restore

- Added versioned JSON backup format (musicians-notebook-backup, version 1) containing canonical song records and schema version.
- Added full-library export across repository pagination, strict import validation, duplicate-ID rejection and 100,000-song format limit.
- Added conflict preview with new-song counts, matching IDs, update timestamps and identical-record detection.
- Added explicit keep-existing and replace-existing conflict strategies. Restore stages a complete target snapshot and calls SongRepository.replaceAll exactly once.
- IndexedDB implementation clears and rewrites within one read-write transaction. Tauri uses a single immediate SQLite transaction and rollback on any invalid nested record or write error.
- Added PWA export/import controls and a preview panel that shows conflicts before applying restore; file size is limited to 50 MB in the UI.
- Added backup validation/preview/restore tests, repository atomic-replacement contract tests and a native SQLite rollback test. These latest tests have not yet run in CI.
- Backup currently contains songs only. Setlists, preferences and media archives are not included.

# Implementation Tracker

**Current status:** Phase 0 is 19/21 (90%); Essential CI run #130 passed both Ubuntu quality checks and Windows Tauri/SQLite checks, including the latest songbook backup/restore changes. Phase 1 theory analysis and Phase 2 songbook/local persistence/backup features are implemented. Remaining Phase 0 gates are local verification on the maintainer's Windows machine and retaining its exact command output.  
**Documentation status:** Product/engineering specifications plus Phase 0 audit are established.  
**Last updated:** 2026-12-16

A task is complete only when the relevant code/configuration exists and required verification has actually run. Repository setup and documentation are not counted as product features.

## Phase 0 — Engineering foundation

- [x] Inspect default branch, repository permissions, recursive tree and existing docs.
- [x] Confirm there was no application source, package manifest, lockfile, test suite or CI workflow to preserve.
- [x] Research current Node.js, pnpm, TypeScript and Prettier stable versions.
- [x] Pin Node.js 26.15.0, pnpm 12.29.0, TypeScript 7.0.2 and Prettier 3.10.3; document direct pnpm 12.29.0 installation.
- [x] Add pnpm workspace manifests and root package scripts.
- [x] Add strict TypeScript base configuration.
- [x] Add minimal framework-independent `@musicians/domain` package.
- [x] Add a domain package smoke-test source file.
- [x] Record Phase 0 audit, decisions and Windows prerequisites.
- [x] Generate and commit pnpm-lock.yaml from a real pnpm install (published by the CI lockfile bootstrap job).
- [x] Execute typecheck, build, tests and format check on Ubuntu CI (all passed on commit 7c0c0db; latest backup changes are queued for another run).
- [ ] Verify Rust/MSVC/WebView2 prerequisites on target Windows machine.
- [x] Select and document framework-free TypeScript + DOM UI approach with Vite bundling.
- [x] Scaffold Tauri 2.13.1 Windows desktop shell with minimal default capabilities.
- [x] Build and verify Tauri desktop shell on Windows with Rust/MSVC/WebView2 (GitHub Actions Windows job, run #130, completed successfully).
- [x] Scaffold shared PWA shell, manifest and restricted offline service worker.
- [x] Add PWA manifest and offline-cache boundary test source.
- [x] Build and verify PWA shell on Node 26.15.0 with pnpm 12.29.0 in Ubuntu CI (latest feature changes await rerun).
- [x] Add minimal essential CI for workspace checks and Windows desktop build; bootstrap fallback exports the first lockfile.
- [x] Verify the essential CI workflow completes successfully on GitHub (run #130, both jobs successful).
- [ ] Record reproducible Windows setup/build evidence.

## Phase 1 — Music theory engine

- [x] Pitch-class identity, enharmonic note parsing and sharp/flat pitch-class formatting (implementation committed; execution unverified).
- [x] Major, natural minor, harmonic minor and melodic minor pitch-class scale generation (all twelve tonics covered by test source; execution unverified).
- [x] Initial chord model/parser for common triads, suspended, power and common seventh qualities, including slash-bass distinction (execution unverified).
- [x] Diatonic triads and seventh chords derived by stacking thirds in each scale context (implementation and test source committed; execution unverified).
- [x] Common extended/altered/suspended/slash chord grammar (implementation and tests committed; execution unverified).
- [x] Nashville number analysis with major-referential and minor-tonic conventions (implementation committed; execution unverified).
- [x] Roman numeral analysis with chromatic degree spelling and chord-quality markers (implementation committed; execution unverified).
- [x] Fixed-Do and movable-Do solfege with La-based and Do-based minor options (implementation committed; execution unverified).
- [x] Chord transposition preserving quality and moving slash bass with root (implementation committed; execution unverified).
- [x] Key/progression transposition and explicit section-level key-change tracking (implementation and tests committed; execution unverified).
- [x] Key-aware diatonic scale spelling for major and minor variants (implementation and test source committed; execution unverified).
- [x] Root-aware chord-tone spelling with explicit altered/compound degree intent (implementation and test source committed; execution unverified).
- [x] Bounded harmonic-function classification for diatonic chords, secondary dominants, parallel-mode borrowed triads and chromatic chords (implementation and test source committed; execution unverified).
- [x] Bounded automatic harmonic suggestions: chord-only key-centre ranking, section-boundary change candidates, progression-aware secondary-function resolution and borrowed-chord source identification (not confirmed modulation or full modal theory).
- [x] Exhaustive/property-style invariants across all 12 tonic pitch classes, five supported scale contexts, diatonic triad/seventh structures, and chord/key transposition offsets -12 through +12 (new tests committed; execution pending CI).

## Phase 2 — Local storage and songbook

- [x] Add canonical versioned song/section/lyric/chord/source records and runtime validation (`@musicians/song-model`; execution pending).
- [x] Define independent song-record and physical-storage schema versions plus migration safety rules.
- [x] Add shared `SongRepository` port and validated save/find/remove use cases.
- [x] Add reusable repository contract suite for CRUD, update, search, pagination, Unicode anchors, provenance and invalid-write safety (execution pending).
- [x] Implement initial Tauri SQLite adapter with checksum-verified migration, foreign keys, aggregate transactions and ordered child tables (Windows compile/runtime pending).
- [x] Implement initial IndexedDB adapter with atomic aggregate writes, schema upgrade handling, query-bound cursors and version-change closure (execution pending).
- [x] Wire PWA runtime to SQLite commands inside Tauri and IndexedDB in a normal browser (build/runtime pending).
- [ ] Run the same contract suite against native SQLite and real browser IndexedDB; verify close/reopen durability (fake IndexedDB contract and native SQLite test sources exist; latest native-validation run was superseded before completion).
- [ ] Implement setlist and collection persistence, repository contracts and PWA management UI (canonical record types and validators now exist; adapter storage/backup/UI remain open).
- [x] Implement songbook UI CRUD and search (browser/desktop runtime verification remains pending).
- [x] Backup/import/export with conflict preview and all-or-nothing restore (implementation, validation/preview/restore tests and native SQLite rollback tests passed Essential CI run #130).
- [ ] Cross-platform data portability and migration tests.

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

### 2026-12-16 — Phase 2 canonical song model foundation

- Added `@musicians/song-model` with schema-v1 records for songs, sections, lyric lines, chord events, keys, meter and source provenance.
- Added runtime validation for required fields, unique nested IDs, supported schema/verification/provenance values, meter/tempo/capo bounds, Unicode code-point chord anchors, inferred-only confidence and integer millisecond timing.
- Added six Node test cases covering valid Unicode anchors and invalid IDs, anchors, confidence, schema/meter and timestamps. **Not executed** because this environment has no pnpm and only Node 22.16.0; the workspace requires Node 26.15.0 and pnpm 12.29.0.
- This is the canonical model/validation slice only. Persistence adapters, migrations, repository contracts and import/export remain open.

### 2026-12-16 — Phase 2 persistence and migration contract

- Added `docs/STORAGE_AND_MIGRATIONS.md` defining separate portable song-schema and physical storage versions, SQLite migration checksums/transactions, IndexedDB upgrade behavior, a shared repository contract, contract-test cases and safe backup/import requirements.
- This is an implementation specification, not a claim that SQLite, IndexedDB or backup adapters exist.

### 2026-12-16 — Phase 2 repository boundary

- Added `@musicians/songbook` with a platform-neutral asynchronous `SongRepository` port and validated `saveSong`, `findSong` and `removeSong` use cases.
- `saveSong` validates unknown input through `@musicians/song-model` before calling storage; repository saves are specified as atomic aggregate replacements. Added in-memory test source for valid save, invalid-input no-write behavior and lookup/removal. **Not executed**.
- Exposed the song-model package's typed ESM entrypoint and connected the songbook package through a pnpm workspace dependency. SQLite/IndexedDB adapters are still not implemented.

## Evidence log

### 2026-12-16 — Phase 1 secondary leading-tone analysis

- Added `secondaryLeadingTone` classification for diminished triads, half-diminished sevenths and fully diminished sevenths a semitone below a non-tonic scale degree.
- Outputs `vii°/target`, `viiø7/target` or `vii°7/target` and target degree. Exact diatonic matches take precedence; the selected key's ordinary vii° remains diatonic.
- Added F#dim, F#dim7 and F#m7b5 in C-major regression cases, plus a diatonic Bdim check. **Not executed**.

### 2026-12-16 — Phase 1 borrowed seventh chords and notation markers

- Extended parallel-mode borrowing detection to recognize matching seventh-chord shapes as well as triads. Added Fm7 and Abmaj7 borrowed-chord cases in C major.
- Roman and Nashville notation now preserve minor7, minor-major7, half-diminished7 and diminished7 markers rather than collapsing them to triad labels.
- Added regression test source for minor7, half-diminished7, diminished7 and minor-major7 notation. **Not executed**.

### 2026-12-16 — Phase 1 chord grammar ambiguity checks

- Parser now rejects duplicate modifier tokens and altered tensions that collide enharmonically in the pitch-class interval representation while claiming distinct compound degrees.
- Added rejection tests for duplicate b9, b5/#11 and #5/b13 combinations, plus a supported altered-chord regression case. **Not executed**.

### 2026-12-16 — Phase 1 transposition regression coverage

- Added deterministic round-trip coverage across every semitone offset from -12 through +12 for slash-chord transposition and for major/natural-minor/harmonic-minor/melodic-minor key contexts.
- This adds property-style test cases, but they are **not executed**. The broader exhaustive/property-test task remains open until tests run and more invariants are covered.

### 2026-12-16 — Phase 1 harmonic classification correction

- Corrected classification precedence: exact diatonic triad/seventh matches are checked before secondary-dominant patterns. This prevents G7 in C major from being mislabeled V7/V while preserving D7 as V7/V and A7 as V7/ii.
- Added regression test source for a diatonic G triad and V7/ii. **Not executed**.

### 2026-12-16 — Phase 1 chord spelling and harmonic-function increment

- Added spellChordTones, which spells chord tones from the written root and interval intent, preserving compound alterations such as b9, #9, #11 and b13. Implied extensions in 11th/13th chords retain their compound degree identity.
- Added analyzeHarmonicFunction with bounded classifications for diatonic triads/sevenths, secondary dominants, parallel-major/minor borrowed triads and chromatic chords. It deliberately avoids treating a tonic dominant-seventh as a secondary dominant.
- Added tests for altered chord spelling, 13th-chord tone spelling, V/V, borrowed iv/bVII and chromatic chords. Not executed.

### 2026-12-16 — Phase 1 spelling and parser-correction increment

- `getScale` now returns `noteNames` spelled by diatonic letter progression, preserving E♯/B♯ in C♯ major, C♭ in G♭ major, and raised degrees in harmonic/melodic minor.
- Added spelling tests for C♯ major, G♭ major, A harmonic minor and both melodic-minor directions. **Not executed**.
- Fixed `min` prefix ordering so symbols such as `Cmin7` parse as minor seventh chords.
- Corrected a legacy test that still expected C13 to be unsupported after the extended parser had implemented it. **Not executed**.

### 2026-12-16 — Phase 1 key transposition and section context

- Added `keys.ts` with key transposition that retains mode/direction, progression transposition that moves chord roots and slash bass together, and explicit adjacent-section key-change reporting.
- Key-change detection validates section IDs and compares tonic pitch class, scale type and melodic-minor direction. It does not infer modulation from harmony.
- Added tests for transposition, enharmonic preference, progression consistency and section changes. **Not executed**.

### 2026-12-16 — Phase 1 extended chord parser increment

- Expanded `parseChord` to support common 6/7/9/11/13 extensions, maj/min/dominant families, diminished and half-diminished sevenths, alterations (b5/#5/b9/#9/#11/b13), add tones, omissions, suspended extensions and slash bass.
- Chord intervals are derived from the parsed structure; original suffix is retained for display/transposition. Unsupported tokens fail explicitly.
- Added tests for extended pitch content, quality classification, alterations, added/omitted tones, slash bass and malformed suffixes. **Not executed**.

### 2026-12-16 — Phase 1 diatonic seventh-chord increment

- Added `getDiatonicSeventhChords`, which stacks scale thirds and classifies major seventh, minor seventh, dominant seventh, half-diminished, diminished, minor-major seventh and augmented-major seventh shapes.
- Added expected-quality test coverage for all seven degrees in major, natural minor, harmonic minor and melodic minor. The test source is committed but has **not** been executed.

### 2026-12-16 — Phase 1 notation and transposition increment

- Added `analysis.ts` with Roman numeral analysis, Nashville numbers (explicit major-referential/minor-tonic convention), fixed/movable Do solfege, and chord transposition.
- Roman analysis preserves enharmonic spelling for chromatic degrees (for example D♯ and E♭ can display as different scale-degree alterations).
- Chord transposition moves slash bass and root by the same semitone interval while retaining the parsed suffix/quality.
- Added focused test source for diatonic/chromatic Roman analysis, both Nashville conventions, solfege conventions, slash-chord transposition and invalid offsets. **Not executed**; no pass claim is made.

### 2026-12-16 — Phase 1 music-theory foundation

- Added `pitch.ts`: integer pitch-class identity, enharmonic spelling parser, sharp/flat naming and chromatic transposition.
- Added `scales.ts`: major, natural minor, harmonic minor and melodic minor (classical descending and jazz/ascending direction metadata).
- Added `chords.ts`: explicit common chord qualities, intervals, slash-bass preservation and fail-loudly behavior for unsupported symbols.
- Added scale-derived diatonic triads; major, natural-minor and harmonic-minor qualities have test cases.
- Added theory test source for all 12 tonics, enharmonic equivalence, transposition, scale variants, slash chords and unsupported symbols.
- Test source has **not been executed** because this environment cannot clone the repository or install dependencies. No passing test claim is made. The source now also covers diatonic triad qualities; generated seventh chords and the rest of the notation systems remain outstanding.

### 2026-12-16 — Phase 0 repository audit and workspace bootstrap

- Starting baseline: documentation-only repository.
- Added workspace/toolchain configuration and the minimal domain package/test source.
- Added `docs/PHASE_0_AUDIT.md` and synchronized README, implementation plan and decisions.
- Workspace/code bootstrap commits are on `main`; documentation and audit updates are also on `main`. The branch head was re-verified after each update.
- Repository tree was fetched after the changes and confirms the new files are present; `pnpm-lock.yaml` is absent. A local clone attempt could not resolve github.com from this execution environment, so no dependency install or local execution was possible.
- **Not run:** pnpm install, lockfile generation, typecheck, tests, build, format check, Windows prerequisite checks, Tauri/PWA builds, CI.
- The smoke test is source code only; it is not a passing test result. A local clone attempt failed because this execution environment could not resolve github.com, so package installation and test execution remain pending on the target machine.

Phase 0 remains open until the outstanding environment and build checks are completed.

### 2026-12-16 — Phase 0 application shells

- Selected framework-free TypeScript + DOM with Vite 8.4.4; rationale and boundaries recorded as D-013.
- Added apps/pwa with responsive starter surface, web manifest, SVG app icon and service worker. The worker caches the shell/static same-origin GETs only; it does not cache audio or provider traffic.
- Added apps/desktop/src-tauri with Tauri 2.13.1, minimal core:default capability, Windows MSVC toolchain file and installer bundling disabled pending release assets/policy.
- Added root desktop:dev and desktop:build commands plus tools/verify-phase0.ps1.
- Source/configuration presence verified through the GitHub tree. No install, lockfile generation, TypeScript check, unit test, PWA build, formatting check or Windows Tauri build has run. This environment has Node 22.16.0, no pnpm/Rust, and cannot resolve the npm registry. Phase 0 remains open pending the Windows verification script and lockfile.

### 2026-12-16 — Phase 0 isolated PWA smoke checks

- The PWA manifest/service-worker assertions were exercised in an isolated Node 22.16.0 harness: 3 tests passed, 0 failed; the service-worker JavaScript syntax check also passed.
- This isolated check covers manifest fields, same-origin static-asset caching, navigation fallback, audio/video exclusion and cache namespace isolation. It is not a substitute for the pinned Node 26.15.0 + pnpm workspace test/build run.

### 2026-12-16 — Essential CI workflow added

- Added .github/workflows/ci.yml with two focused jobs: Ubuntu typecheck/tests/PWA build/format check and Windows Tauri build.
- CI uses Node 26.15.0 and pnpm 12.29.0. It uses a frozen install when pnpm-lock.yaml exists; before that, it temporarily resolves dependencies and uploads the generated lockfile as a short-lived artifact.
- Removed the separate bootstrap workflow to avoid duplicate CI.
- Updated packageManager, engines.pnpm, and the PowerShell verifier to pnpm 12.29.0, the latest stable release checked on 2026-12-16.
- Workflow source is committed. GitHub has not reported a run for the latest commits in this session, so CI is not yet verified. No lockfile or build/test success is claimed.

### 2026-12-16 — Phase 2 local persistence implementation

- Added a reusable repository contract suite covering empty libraries, create/read/replace/delete, deterministic search and pagination, Unicode chord anchors, source metadata and invalid-write safety.
- Added an IndexedDB repository with a versioned database, title/updatedAt indexes, query-bound opaque cursors, validation before writes and a single atomic aggregate record. Added `fake-indexeddb` contract tests.
- Added a Tauri SQLite repository using the OS app-data directory, checksum-verified initial migration, foreign-key cascades, ordered song/section/line/chord/source records, and transactional aggregate replacement.
- Registered native Tauri commands and routed app startup to SQLite in Tauri or IndexedDB in a normal browser.
- Updated storage, architecture handoff and README documentation.
- **Verification:** source is committed, but the latest workflow has not yet completed. No SQLite/IndexedDB build or runtime success is claimed. Phase 0 lockfile and Windows verification gates remain open.

### 2026-12-16 — Phase 0 hosted Windows and latest feature CI verification

- Essential CI run #130 completed successfully for commit `28b6bf2865192826d02990ab8ab31da3b20aec8d`.
- Ubuntu job passed dependency installation, TypeScript typecheck, unit tests, PWA/domain build, formatting and lockfile/format publication steps.
- Windows job passed Node/pnpm setup, Rust MSVC target setup, dependency installation, native SQLite tests and `pnpm desktop:build`.
- This run includes the songbook backup/restore increment and its tests. It supersedes earlier notes that the backup tests and Windows build were still pending.
- Current `main` subsequently received the lockfile bootstrap commit `f3a59d10d5675007668c3d4decdc140aa9e5f5df` (`[skip ci]`); the tested application code is unchanged by that lockfile-only commit.
- Phase 0 is 19/21. The only remaining checks are the maintainer's actual Windows-machine prerequisite verification and recording the exact local PowerShell verification output. Hosted Windows CI is not a substitute for that local-machine evidence.

### 2026-12-16 — Phase 2 backup/restore verification confirmation

- Essential CI run #130 executed the unit-test job and Windows native SQLite test job successfully after the versioned backup, conflict preview and atomic restore implementation landed.
- Marked the backup/import/export tracker item complete. This does not complete the separate cross-platform IndexedDB/SQLite close-reopen durability and real-browser contract-test task.

### 2026-12-16 — Phase 1 exhaustive twelve-tonic invariant suite

- Added `packages/domain/test/exhaustive.test.mjs`.
- Covers all 12 tonic pitch classes across major, natural minor, harmonic minor, ascending/jazz melodic minor and descending classical melodic minor (60 scale contexts).
- Checks scale note-name spelling against pitch-class identity, seven unique scale degrees, and seven internally consistent diatonic triads/seventh chords per context.
- Exercises eight representative chord families over every integer transposition from -12 to +12, checking root, slash bass, interval structure and round-trip restoration.
- Exercises key transposition for all 60 tonic/scale contexts over offsets -12 through +12, checking tonic pitch class, scale type, direction and restoration.
- Test source committed in `8097a3107ffc972990d7b2d01ec16c079770fc66`. Execution is pending the newly triggered Essential CI run; do not report these tests as passing until CI completes.

### 2026-12-16 — Native SQLite trust-boundary validation

- Hardened `write_song` so direct Tauri SQLite commands validate the canonical song's required root fields, schema version, timestamps, verification state, artist list, section/line/chord/source structure, globally unique nested record IDs, Unicode code-point chord-anchor bounds, chord provenance/verification, inferred-only confidence and non-negative integer timing before any database write.
- Added native Rust regression tests for a valid aggregate, out-of-range Unicode anchor, invalid provenance, manual confidence and duplicate nested IDs.
- The validation runs before opening the write transaction, and all persistence remains transactional. Optional key/meter/tempo/capo semantic validation still needs parity with the TypeScript validator; do not treat this as complete validator parity.
- Code commits: `72908af0cde69d77af67673cd3a57cf65dd5374c` and follow-up `b27a259b35299527d52d327c1ed1c3a216973d24`.
- CI run #143 was queued for the follow-up commit at the time of this update; no pass is claimed until the workflow reports success.

### 2026-12-16 — Phase 2 favorites and tags

- Added optional `favorite` and `tags` fields to the canonical song model. Tags are limited to 32 unique names, at most 40 Unicode code points each; duplicate detection ignores case and surrounding whitespace.
- Added runtime validation tests for valid values, invalid favorite types, duplicate tags and tag-count limits.
- Added PWA editor controls for tags/favorites, favorite toggle on song cards, and visible tag chips. Values are part of the canonical song aggregate, so IndexedDB, SQLite JSON snapshots and existing song backup/restore preserve them without a physical schema migration.
- Added matching native SQLite boundary validation and Rust regression tests. Cross-adapter validation and UI runtime tests still require CI/browser execution.
- This increment does not implement setlists or collections; those remain open.
- Source commits: `c941908902e30a0906db8c3e8c73ba691b75287c`, `256645a1aefb5237698e3326e890bbf61a097e82`, `1237c3aa91826655e4a36efbe6b014df8185755c`, `5fd7bec60a8a00220f6e99eab3676e3b47cce317`.

### Favorites/tags persistence contract

- Added a reusable repository contract assertion that favorite state and tags survive a save/read round trip; this executes against memory and fake IndexedDB adapters.
- Added a native SQLite JSON-aggregate round-trip test for the same metadata.
- These tests are committed but await the next complete CI run.

### 2026-12-16 — Phase 2 setlist and collection model

- Added versioned `Setlist`, `SetlistEntry` and `SongCollection` types to `@musicians/song-model`.
- Setlist entries reference song IDs and carry their own stable IDs/order, allowing a song to appear more than once as a reprise. Per-performance key, meter, tempo, capo and tuning overrides are optional and validated; notes and transition notes are bounded.
- Collections contain unique song IDs and do not duplicate song aggregates. Songs can be members of multiple collections.
- Added validators for schema version, IDs, titles/names, timestamps, entry order, override ranges, collection membership and duplicate references.
- Added unit-test source for valid records, duplicate order/member rejection and invalid capo/tempo. These tests are awaiting CI execution; no persistence, UI or backup support is claimed yet.
- Source commits: `89043a8acd904c734abd13d58b7d1eb1a151783c`, `9815155721a8be54d0bedc34c131e20e4337e9cc`.

### 2026-12-16 — Setlists/collections persistence, UI and backup v2

- SQLite migration `0002_organization_records.sql` and IndexedDB v2 store setlists and collections separately from canonical songs. Existing IndexedDB v1 song records are retained during upgrade.
- Native Tauri commands and the PWA management panel support create/list/update/delete flows for setlists and collections, including adding/removing songs and removing individual collection members.
- Backup format v2 exports songs, setlists and collections. Version-1 song-only backups remain importable and preserve local organization records.
- Added `NotebookRepository.replaceAllNotebook`, implemented as one three-store IndexedDB transaction and one immediate SQLite transaction, so restore cannot partially replace songs while leaving stale setlists/collections.
- Regression tests cover v2 export, preview, keep/replace conflict behavior across all record families, v1 compatibility, invalid-record rejection, and atomic IndexedDB/SQLite replacement. Essential CI run #171 passed both the Ubuntu TypeScript/tests/PWA build/formatting job and the Windows native SQLite/desktop build job (commit `1834d45505833154b0453b0b91a72711d15a1bdb`).
- Commits: `73e3dd19da8ab484aacdf64473c61f49243f4e75` and `6ab2bf9a4d520dc4d3fd1cbb6b5dd47f2d2cbade`.
- Phase 2 remains open pending full CI, real-browser IndexedDB testing, desktop Windows build/runtime verification and final docs/handoff reconciliation.

### CI run #170 — backup v2 first verification

- TypeScript typecheck passed on commit `eacc343395a477ead08180a4b0b4054705848112`.
- Unit tests exposed a test-fixture callback bug: passing `structuredClone` directly to `Array.map` forwarded the numeric index as clone options. Four backup tests failed for this reason; adapter and model test groups passed.
- Corrected the fixture to use an explicit one-argument clone callback. The next run must confirm the full suite and formatting. Windows native SQLite test job had not completed when this note was recorded.

### CI verification — run #171

- Commit `1834d45505833154b0453b0b91a72711d15a1bdb` passed both required jobs: Ubuntu typecheck, unit tests, PWA build and formatting; Windows native SQLite tests and Tauri desktop build.
- This is CI evidence, not a substitute for interactive browser testing on a real browser or running the packaged app on a user's Windows machine.


### Setlist ordering UI follow-up

- Added move-up/move-down controls for individual setlist entries. Reordering swaps adjacent entries, normalizes zero-based order values and updates the setlist timestamp. First/last boundary controls are disabled. CI pending for this follow-up commit.
