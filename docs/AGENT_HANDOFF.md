# Agent Handoff and Operating Instructions

Read this document before making any code changes. It is intended to let a new agent continue the project without relying on previous chat history.

## 1. Source of truth

Read in this order:

1. Root README.
2. docs/PRD.md.
3. docs/ARCHITECTURE.md.
4. docs/MUSIC_THEORY_SPEC.md.
5. docs/SONG_DATA_MODEL.md.
6. docs/AUDIO_AND_TRANSCRIPTION.md.
7. docs/IMPLEMENTATION_PLAN.md.
8. docs/TESTING.md.
9. docs/DECISIONS.md.
10. docs/IMPLEMENTATION_TRACKER.md.
11. SECURITY.md and CONTRIBUTING.md.

When documents conflict, accepted decisions in DECISIONS.md and confirmed requirements in PRD take precedence. Update conflicting documents instead of guessing.

## 2. Confirmed requirements — do not silently change

- Product is standalone/local-first.
- Target platforms: Windows desktop and installable mobile/tablet PWA.
- Local storage; manual export/import. No cloud sync or required accounts.
- Both custom dark studio and light editorial themes.
- Groq is requested but optional; rate limits and provider outages must be handled.
- All 12 major and 12 minor keys.
- Natural, harmonic and melodic minor contexts.
- User chooses Nashville, Roman numerals, Do Re Mi, chord names or combinations.
- Fixed/movable Do and minor-key notation conventions must be configurable.
- Search online for songs/charts, compare versions, and preserve source/provenance.
- Audio transcription and chord detection must be distinguished.
- Lyrics and chords need synchronized positions/timing, editable by the musician.
- Guitar tuner, bass tuner, metronome and click track.
- Distinctive musician-first design; no generic AI dashboard.

## 3. Critical accuracy rules

- Never promise 100% AI transcription accuracy.
- Never let an LLM be the authority for deterministic chord transposition or music theory.
- Never infer chords from lyrics alone.
- Word timestamps are not chord onsets.
- A song title may have multiple versions and arrangements.
- Uncertain transcription must be marked and reviewed.
- A result is not "verified" until a musician confirms it against the intended recording.
- Preserve original source and user corrections.

## 4. Engineering rules

- Follow the Phase 0 verification gates; the initial PWA and Tauri shells are scaffolded, but do not claim Phase 0 complete until the lockfile, commands, Windows build and CI are verified.
- Inspect repository and git history before assuming files or commands.
- Verify current official provider/tool documentation when implementing integrations.
- Pin dependencies and commit lockfiles.
- Keep shared domain packages framework-independent.
- Keep AI, audio, persistence, UI and platform adapters separated.
- Use strict types and small modules.
- Keep CI minimal and relevant: format/lint/typecheck/tests/build/security checks.
- Do not add live Groq calls to standard CI.
- Do not add telemetry, accounts, cloud services or background uploads without approval.
- Do not overwrite user data or reset the default branch.
- Do not force-push.
- Never claim a command or test passed unless actually run.

## 5. Security and privacy rules

Follow SECURITY.md. Never commit keys, recordings, local databases or backups. The PWA cannot hide a client-side key; default to session memory. Explain data transfer before sending audio to Groq. Treat imported files, archives, charts, lyrics, metadata and model responses as untrusted.

## 6. Workflow for each task

1. Inspect current branch, status, recent commits and relevant files.
2. Read the relevant docs and existing implementation.
3. State the exact scope and acceptance criteria.
4. Implement the smallest coherent change.
5. Add/update tests.
6. Run the relevant tests and record exact outcomes.
7. Update docs, decisions and tracker.
8. Summarize changed files, commit SHA, test evidence, limitations and next task.

## 7. Handoff format

At the end of a work session, update the tracker and include:

- Current phase and task.
- Completed work with commit references.
- Exact test commands/results.
- Known defects and blockers.
- Next actionable task.
- Any decisions requiring maintainer approval.

A new agent should be able to resume from these files without asking the user to restate product requirements.

## 8. Current handoff state — 2026-12-16

- Current branch: `main`.
- Workspace and documentation changes are committed directly to `main`; fetch the branch head before continuing.
- Phase 0 audit: `docs/PHASE_0_AUDIT.md`.
- Workspace exists: root pnpm manifests, strict TypeScript config, shared domain package, PWA shell and Tauri desktop shell.
- Node 26.15.0, pnpm 12.29.0, TypeScript 7.0.2 and Prettier 3.10.3 are pinned.
- PWA shell exists in apps/pwa using framework-free TypeScript + DOM and Vite 8.4.4. It includes a manifest, SVG icon and deliberately narrow service worker cache.
- Tauri 2.13.1 shell exists in apps/desktop/src-tauri; it loads the PWA build and starts with only core:default capability permissions.
- Install the pinned package manager directly with `npm install --global pnpm@12.29.0`. The pnpm lockfile has not yet been generated.
- This execution environment reports Node 22.16.0, no pnpm/Rust toolchain, and cannot resolve registry.npmjs.org. No install, typecheck, build, test, format or Tauri build has been run.
- Essential CI is defined in `.github/workflows/ci.yml`: Ubuntu quality checks and Windows Tauri build. The first CI run exports a lockfile artifact if missing; commit it so later installs are frozen. No green run has yet been observed; latest GitHub Actions run remains pending without reported jobs.
- Run `tools/verify-phase0.ps1` on the target Windows machine, commit `pnpm-lock.yaml`, fix failures, and capture exact output. Phase 0 remains open.

## 9. Latest implementation handoff — notation increment (2026-12-16)

- New module: `packages/domain/src/analysis.ts`.
- Public exports: `analyzeRomanNumeral`, `analyzeNashvilleNumber`, `getSolfege`, `transposeChord`.
- New test file: `packages/domain/test/analysis.test.mjs`.
- Roman and Nashville analysis require an explicit tonic and accept a selected scale context; Nashville convention is selectable.
- Movable solfege requires a tonic; minor convention can be La-based or Do-based.
- Chord transposition retains suffix/quality and moves slash bass with root.
- Important: tests are source only and remain unexecuted because dependency installation is blocked in the current execution environment. Do not mark them passed.
- Next Phase 1 tasks: add seventh-chord derivation from scales; expand chord grammar to extensions/alterations/add/omit tones; add key-aware spelled note generation and key transposition/modulation; then exhaustive/property tests.
- Phase 0 remains open; do not represent the application as release-ready or skip its install/build/Windows gates.

### Phase 1 latest — diatonic seventh chords

- `packages/domain/src/scales.ts` now exports `getDiatonicSeventhChords` and the `DiatonicSeventhChord`/`SeventhChordQuality` types.
- The generator derives four-note tertian stacks from the selected scale and classifies seven supported interval shapes.
- `packages/domain/test/domain.test.mjs` contains expected quality sequences for all seven degrees in major, natural minor, harmonic minor and melodic minor.
- Tests remain unexecuted; do not claim a pass.

### Phase 1 latest — extended chord parser

- `packages/domain/src/chords.ts` now parses common 6/7/9/11/13 extensions, maj/min/dominant variants, diminished/half-diminished sevenths, b5/#5/b9/#9/#11/b13 alterations, add2/add4/add9/add11/add13, omit3/omit5/no3/no5, sus extensions and slash bass.
- `Chord` now exposes extension, alteration, added-interval and omitted-interval metadata alongside pitch-class intervals.
- Original suffix remains available for transposition serialization.
- Tests were added to `packages/domain/test/theory.test.mjs`; **not executed**.
- Treat this as a practical subset, not a complete chord grammar. Check ambiguous symbols and enharmonic spelling before expanding further.

### Phase 1 latest — key context and progression transposition

- New module: `packages/domain/src/keys.ts`.
- Public APIs: `transposeKey`, `transposeProgression`, `findSectionKeyChanges`.
- Key/progression transposition retains mode and melodic-minor direction, transposes chord roots and slash bass by the same integer offset, and uses a consistent spelling preference.
- Section key-change reporting is explicit metadata comparison across adjacent sections; it is not automatic harmonic analysis.
- Tests are in `packages/domain/test/analysis.test.mjs`; they are authored but **not executed**.

### Phase 1 latest — key-aware scale spelling and parser fixes

- `getScale(...)` now returns `noteNames` alongside numeric pitch classes.
- Spelling advances the note letter by scale degree and computes the necessary accidental; examples covered include C♯ major, G♭ major, A harmonic minor and melodic minor ascending/descending.
- Accidentals are bounded to double sharps/flats; impossible requests fail explicitly.
- Fixed chord-quality prefix precedence for `min` versus `m`, and updated the old C13 rejection test to assert the now-supported chord instead.
- Test source has not been executed. Continue with key-aware chord tone spelling, theory edge cases and automatic modulation suggestions.

### Phase 1 latest — chord spelling and harmonic-function analysis

- spellChordTones(chordSymbol) returns interval, pitch class, written note and degree label. It retains #9 as a raised ninth (for example D# above C), not an enharmonic flat third.
- Compound extensions retain their implied 9th/11th/13th identities.
- analyzeHarmonicFunction classifies exact supported matches as diatonic, secondary dominant, parallel-major/minor borrowed triad or chromatic.
- Secondary-dominant detection requires a major/dominant-seventh chord a fifth above a non-tonic scale degree. Diatonic seventh matches are checked; tonic dominant-sevenths are not mislabelled as secondary dominants.
- Test source covers chord spelling, V/V, borrowed iv/bVII and chromatic chords. Tests remain unexecuted.
- Continue by auditing chord-parser edge cases and building richer modulation suggestions only after a tested key-estimation approach is defined.

### Latest correction — harmonic classification precedence

The diatonic triad/seventh check now runs before secondary-dominant detection. This is essential: G7 in C major is diatonic V7, not V7/V. D7 remains V7/V, and A7 is V7/ii. Regression test source added; not executed.

### Test coverage update

The analysis test suite now includes deterministic transposition round-trip checks for all integer offsets from -12 through +12. It checks chord root, slash bass and interval shape restoration, plus key tonic, scale type and melodic-minor direction. These are test sources only; execution remains unverified.

### Latest parser hardening

The chord parser rejects duplicate modifier tokens and enharmonically colliding alterations whose distinct compound-degree labels would collapse to one pitch-class interval (such as b5/#11 and #5/b13). Regression test source is committed but not executed.

### Latest theory increment — borrowed seventh chords and notation quality

Parallel-mode borrowing now recognizes seventh-chord matches, not only triads (for example Fm7 and Abmaj7 in C major). Roman and Nashville labels retain the distinction between minor seventh, minor-major seventh, half-diminished seventh and diminished seventh. Regression test sources have been added; execution remains pending.

### Latest theory increment — secondary leading-tone chords

The analyser now recognizes diminished-family chords a semitone below a non-tonic scale degree as secondary leading-tone candidates. It distinguishes diminished triad, half-diminished seventh and fully diminished seventh labels, and keeps exact diatonic leading-tone chords classified as diatonic. Regression test source is committed but not executed. This is a chord-level candidate, not proof of resolution; richer progression context is still required.

### Latest theory increment — progression-aware resolution context

`analyzeHarmonicProgression(chordSymbols, tonic, scaleType?, direction?)` now adds an immediate next-chord check for secondary dominant and secondary leading-tone candidates. It marks the candidate resolved only when the next chord root equals the target scale degree; otherwise it reports not resolved or no following chord. This deliberately does not infer modulation or evaluate voice-leading. Regression test source is committed but not executed.

### Latest theory increment — expanded modal interchange

Borrowed-chord matching now searches other supported scale collections at the same tonic (major, natural minor, harmonic minor, melodic minor ascending/jazz and descending). The result identifies `borrowedFrom` and `borrowedDirection`. Current-scale matches and secondary dominant/leading-tone candidates keep precedence. Tests include E♭ augmented as a harmonic-minor-derived chord in C major. Tests remain unexecuted. This is not a complete church-mode or phrase-level analysis engine.

### Latest theory increment — chord-only key-centre suggestions

The domain API now exports `suggestKeyCenters(chordSymbols)`. It ranks up to five hypotheses from the 24 major/natural-minor keys using exact diatonic triad/seventh matches, tonic-quality occurrences, adjacent dominant-to-tonic patterns and out-of-collection penalties. Results include evidence counts, low/medium/high confidence and a warning that melody, bass emphasis, phrase endings and arrangement need review. It is not a key detector and does not detect modulation; no melody, bass-duration or phrase-boundary evidence is available yet. Tests for C major, A minor, cadence evidence, empty input and short progressions are authored but unexecuted. Phase 0 install/build/test gates remain open.

### Latest theory increment — section-aware key-centre comparison

New public API: `analyzeSectionKeyCenters(sections)` in `keys.ts`. Each section contains a unique `sectionId` and chord symbols. The result returns per-section `suggestKeyCenters` hypotheses and adjacent boundary interpretations: `stable`, `sustainedChangeCandidate`, `temporaryTonicizationCandidate`, `possibleChangeNeedsConfirmation`, `ambiguous`, or `insufficientEvidence`. A sustained-change candidate requires the destination to lead in the current and following section; a temporary-tonicization candidate requires the source hypothesis to return in the following section. This remains chord-only and does not confirm modulation. Tests are authored but unexecuted. Next, validate scoring edge cases and add confidence/relative-key safeguards before using these suggestions in UI.

### Phase 0 shell handoff — 2026-12-16

- Accepted UI decision: framework-free TypeScript + DOM, Vite 8.4.4; see D-013.
- Accepted PWA cache boundary: app shell/static same-origin GETs only; no audio/provider traffic; see D-014.
- Accepted desktop shell: Tauri 2.13.1 with only default core permissions; see D-015.
- Root commands: pnpm desktop:dev, pnpm desktop:build.
- Verification script: tools/verify-phase0.ps1.
- Do not mark shell build, Windows prerequisites, pnpm lockfile, CI or Phase 0 exit gate complete until actual Windows command output is available.

### Essential CI handoff — 2026-12-16

- .github/workflows/ci.yml now covers Ubuntu typecheck, tests, PWA build and formatting, plus Windows Tauri build.
- Toolchain pins: Node 26.15.0 and pnpm 12.29.0.
- Initial CI run can create and upload pnpm-lock.yaml when absent; commit that artifact and CI will switch to frozen installs.
- Workflow runs have been triggered, but recent runs remain pending without reported jobs; do not claim CI is green.
- Remaining Phase 0 blockers: commit the lockfile, obtain a successful essential CI run, and verify the Windows toolchain/build with actual command output.

### Phase 2 canonical model foundation — 2026-12-16

- `packages/song-model` now defines schema-v1 canonical song records and validates untrusted song objects before persistence.
- Validation covers stable unique IDs, key/meter/tempo/capo metadata, Unicode code-point lyric anchors, chord provenance/review state, inferred-only confidence and millisecond timing.
- Six test cases are committed but not executed. Do not claim this package compiles or passes tests until the pinned workspace toolchain runs.
- Next: review/finalize migration policy, add repository interfaces, then implement SQLite and IndexedDB adapters against shared contract tests.

### Phase 2 repository boundary — 2026-12-16

- `packages/songbook` now defines the asynchronous `SongRepository` port and validation-first `saveSong`, `findSong` and `removeSong` use cases.
- It depends on `@musicians/song-model` via `workspace:*`; the song-model package exports its built ESM/types entrypoint.
- Test source covers valid save, invalid input without writes, lookup and removal; it has not been executed.
- Next: build the shared repository contract suite, then implement SQLite and IndexedDB adapters against it. Do not implement adapter-specific behavior in the shared package.

## 10. Historical implementation handoff — local persistence (2026-12-16)

> Historical snapshot only. Its workflow IDs, lockfile status, phase percentage and next steps are superseded by Section 11 below.

- Phase 2 now has an initial `IndexedDbSongRepository` in `packages/songbook/src/indexeddb.ts`, exported as `@musicians/songbook/indexeddb`.
- Browser storage uses database `musicians-notebook-pwa`, version 1, with a `songs` store. Song aggregates are atomically replaced as one structured-clone record. List cursors are opaque and bound to the normalized query.
- `apps/pwa/src/storage.ts` selects the IndexedDB adapter in a normal browser and a Tauri invoke adapter when `__TAURI_INTERNALS__` is present.
- Tauri desktop uses `apps/desktop/src-tauri/src/db.rs`: SQLite in OS app-data, initial SHA-256-checked migration, foreign keys, ordered child tables, full canonical JSON preservation, transactional aggregate replacement and CRUD/search/count commands.
- `packages/songbook/test/repository-contract.mjs` defines reusable behavior tests. It is currently registered against a memory adapter and the fake-indexeddb implementation. Native SQLite contract/runtime tests are still outstanding.
- Added `fake-indexeddb` as a songbook development dependency. No live provider, network account or cloud storage was added.
- The first CI execution of these changes found PWA type resolution failed because the songbook package's generated exports had not been built before PWA typecheck. Fixed the PWA typecheck script to build the songbook dependency first. The fix is committed; its workflow result is not yet confirmed.
- Current latest known workflow at the time of this handoff: run `49772059450` for commit `b78b8ed4e8fb998b699125b86091aa9d47ed942f`, queued. Check the current branch and Actions state before relying on this.
- The pnpm lockfile remains uncommitted. The CI workflow currently generates it in the runner and has a formatting/lockfile commit step after quality checks; confirm that workflow step and commit actually execute before claiming a lockfile exists.
- Phase 0 remains open at 14/21 checks. No green full CI, successful Windows Tauri build, local Node 26 install, or Windows setup evidence is yet confirmed.
- Next steps: inspect the latest CI logs; fix type/build/test/Rust errors one at a time; commit the generated lockfile; add native SQLite migration/reopen tests; then implement songbook UI CRUD and setlists. Keep export/import after storage durability is tested.

## 11. Current implementation handoff — songbook UI and backup/restore (2026-12-16)

- Repository: Enoch7768/musicians; branch: main. Always fetch the current branch head before the next write.
- The root pnpm lockfile is now committed. Node 26.15.0 and pnpm 12.29.0 remain pinned.
- Phase 0 tracker is 17/21 (81%). Ubuntu CI passed typecheck, unit tests, PWA build and formatting on commit 7c0c0db. A completed Windows Tauri build and overall green workflow are not yet verified.
- The latest Windows job was cancelled while running native SQLite tests because newer commits superseded its workflow. Do not mark native SQLite or Tauri as passed.
- PWA songbook UI supports create, search, edit and delete, with song metadata, sections, lyric lines and chord character anchors. Dark/light themes remain.
- New module packages/songbook/src/backup.ts exports a versioned JSON backup, validates imported songs and duplicate IDs, previews new songs and matching-ID conflicts, and restores with keep-existing or replace-existing behavior.
- Backup import/export controls and conflict preview are in apps/pwa/src/app.ts. The UI limits a selected backup to 50 MB. The format currently includes songs only, not setlists, preferences or media.
- SongRepository now requires replaceAll(songs). IndexedDB performs clear+put in one read-write transaction. Tauri exposes replace_all_songs; SQLite performs delete+insert operations inside one immediate transaction, so any error rolls the restore back.
- New tests: packages/songbook/test/backup.test.mjs; reusable repository contract now tests replaceAll; native db.rs tests verify SQLite replacement and rollback. These latest changes have not yet been executed by CI.
- Latest commit at the time this section was written will be recorded after the docs commit; current Actions run must be checked again.
- Next actions: let the newest CI run complete; fix any type, test, Rust or formatting failures; then test PWA in a real browser and Tauri on Windows. After that add setlists/collections/tags/favorites and cross-platform backup portability tests.

## 2026-12-16 — CI verification refresh

- Essential CI run #130 passed both jobs for the backup/restore implementation commit `28b6bf2865192826d02990ab8ab31da3b20aec8d`.
- Ubuntu: typecheck, unit tests, PWA/domain build and formatting passed; lockfile publication steps completed.
- Windows: Rust MSVC target setup, native SQLite tests and Tauri desktop build passed.
- The generated `pnpm-lock.yaml` is committed on `main` in `f3a59d10d5675007668c3d4decdc140aa9e5f5df`; frozen-lockfile CI installation is now available.
- Phase 0 is 19/21. Remaining: maintainer runs `tools/verify-phase0.ps1` on the actual Windows development PC and records exact output. Do not claim this local gate passed based only on hosted CI.
- After that gate, resume the earliest incomplete product phase from `docs/IMPLEMENTATION_TRACKER.md`; current feature work already present includes Phase 1 theory analysis and Phase 2 local songbook persistence and backup/restore.

## 2026-12-16 — SQLite validation boundary follow-up

- The native Tauri command boundary now validates the canonical song aggregate structurally before writes; this closes the gap where direct invoke calls could bypass the browser-side `validateSong` checks.
- Rust tests cover Unicode anchor bounds, provenance, confidence and duplicate IDs.
- This is not yet full parity: optional key, meter, tempo and capo semantic validation still needs to match `@musicians/song-model`.
- Latest code commits: `72908af0cde69d77af67673cd3a57cf65dd5374c`, then `b27a259b35299527d52d327c1ed1c3a216973d24`.
- CI for the latest follow-up was queued as run #143 when this handoff was written. Check the latest Actions run before claiming success.

## 2026-12-16 — Favorites and tags increment

- Canonical `Song` now supports optional `favorite?: boolean` and `tags?: string[]`.
- Validation limits tags to 32 unique, non-empty labels of at most 40 Unicode code points; duplicates are case/whitespace insensitive. Native Rust validation mirrors the type, count, length and duplicate rules.
- PWA editor can set tags/favorite status; song cards show tags and offer a favorite toggle. Because these fields live in the song aggregate, current IndexedDB/SQLite JSON storage and song-only backups preserve them without changing physical storage schema.
- Tests added for model and native validation; current CI must be checked before marking passed. UI still needs real browser verification.
- Setlists and collections are not implemented yet. Keep them as separate local entities rather than stuffing them into song records.
- Relevant source commits: `c941908902e30a0906db8c3e8c73ba691b75287c`, `256645a1aefb5237698e3326e890bbf61a097e82`, `1237c3aa91826655e4a36efbe6b014df8185755c`, `5fd7bec60a8a00220f6e99eab3676e3b47cce317`.

### Favorites/tags adapter contract follow-up

- Added shared repository contract coverage that favorite state and tags survive aggregate round trips, plus native SQLite persistence coverage for the same fields.
- Both test sources await a complete essential CI run. Real-browser IndexedDB coverage remains separate from fake-indexeddb.

## 2026-12-16 — Setlist and collection canonical model

- `@musicians/song-model` now exports `Setlist`, `SetlistEntry`, `SongCollection`, `validateSetlist` and `validateSongCollection`.
- Setlists reference songs by ID, preserve unique entry IDs and order, allow repeated songs as distinct entries, and validate optional per-performance key/meter/tempo/capo/tuning overrides plus bounded notes.
- Collections reference unique song IDs without copying song content; songs may belong to multiple collections.
- Model test source covers valid setlist overrides, duplicate order, invalid capo/tempo, valid collection membership and duplicate members. CI verification is pending.
- No adapter persistence, UI, backup extension or native SQLite command support is included yet. Implement these in that order and add native validation before exposing direct Tauri commands.
- Code commits: `89043a8acd904c734abd13d58b7d1eb1a151783c`, `9815155721a8be54d0bedc34c131e20e4337e9cc`.

## 12. Current implementation handoff — setlists, collections and portable backup v2 (2026-12-16)

- `main` includes canonical setlist/collection models, SQLite migration 0002, IndexedDB v2 stores, native Tauri commands, and a PWA organization panel.
- `packages/songbook/src/index.ts` exports `NotebookRepository`; use `replaceAllNotebook({ songs, setlists, collections })` for a full-library restore.
- `packages/songbook/src/backup.ts` exports backup format v2 with songs, setlists and collections. Import accepts legacy v1 song-only backups; these preserve local setlists and collections. v2 restores merge or replace matching IDs according to the explicit conflict choice.
- IndexedDB replacement spans all three object stores in one read-write transaction. SQLite replacement spans all three record families in one immediate transaction. Native regression coverage deliberately triggers a nested-ID uniqueness failure after a write begins to assert rollback.
- Commits: `73e3dd19da8ab484aacdf64473c61f49243f4e75` (backup v2 and atomic adapter methods), `6ab2bf9a4d520dc4d3fd1cbb6b5dd47f2d2cbade` (Tauri repository wiring and backup/IndexedDB tests).
- Essential CI run #171 passed Ubuntu typecheck/tests/PWA build/formatting and Windows native SQLite tests/Tauri desktop build. Real-browser durability and actual packaged Windows runtime testing remain separate gates.
- Next: inspect CI for type/test/Rust/format issues; fix and rerun once. Then improve setlist editing/reordering and collection UX, and reconcile tracker/PRD acceptance criteria.

### CI verification note — backup v2 follow-up

- CI run #170 typecheck passed; four new backup test cases failed due to the test helper using `.map(structuredClone)`. The fix now uses `.map(value => structuredClone(value))`.
- No passing test or Windows build claim is made from run #170. Re-run CI from the corrected main head and check both Ubuntu and Windows jobs.

### Latest UI follow-up

- Collection membership is now individually removable from the PWA organization panel. The action updates only the collection's song ID list and never deletes the canonical song. CI must be checked for the commit containing this UI change.

- Setlist entries can now be reordered from the PWA list using adjacent move-up/move-down controls. Reordering preserves stable entry IDs and referenced song records. CI pending for this follow-up commit.
