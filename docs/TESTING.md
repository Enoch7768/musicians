# Testing Strategy

## 1. Principles

- Test musical correctness independently from UI.
- Prefer deterministic fixtures and property-based tests.
- Test both storage adapters against shared contracts.
- Measure audio accuracy on a documented corpus.
- Do not report tests as passing unless they were executed.
- Keep CI essential and fast; expensive audio evaluation can run as an explicit release job.

## 2. Essential CI

Every pull request should run:

1. Dependency install using committed lockfile.
2. Formatting check.
3. Typecheck.
4. Unit tests for changed packages and required shared packages.
5. Production build for PWA and desktop shell where runner prerequisites permit.
6. Secret and dependency vulnerability checks using maintained tools.

Do not add unrelated scheduled jobs, redundant matrix combinations, or live provider calls to ordinary CI.

## 3. Music theory tests

- All 12 tonic pitch classes.
- Major, natural minor, harmonic minor and melodic minor.
- Diatonic chord qualities and extensions.
- Enharmonic spelling.
- Nashville conventions and minor-key configuration.
- Roman numeral analysis and chromatic alterations.
- Fixed/movable solfege and minor solfege variants.
- Slash chords, inversions, altered chords.
- Transposition composition and round-trip properties.
- Modulation and section-specific key context.
- Invalid input and unsupported chord syntax.

## 4. Song model tests

- Stable IDs and schema validation.
- Chord anchor behavior after lyric edits.
- Timestamp timebase and precision.
- Provenance and verification-state transitions.
- Serialization/deserialization round trip.
- Migrations from every supported prior schema.
- Backup import rejects traversal, symlink, oversized and malformed entries.
- Failed import rolls back atomically.

## 5. Repository contract tests

Run the same contract suite against SQLite and IndexedDB:

- Create/read/update/delete.
- Ordering and search.
- Transactions.
- Concurrent update conflict behavior.
- Migration.
- Media reference integrity.
- Export/import.

## 6. Groq contract tests

Use mocked HTTP responses; normal CI must not consume a live Groq quota.

- Success and malformed response.
- Invalid/missing key.
- 401/403.
- 413/unsupported format.
- 429 with Retry-After and reset headers.
- 5xx and network timeout.
- Cancellation.
- Queue concurrency.
- Cache hit/miss.
- No secret leakage in logs or built frontend assets.

Run a separate opt-in provider smoke test only with an explicitly configured developer key and clear quota warning.

## 7. Audio tests

- Synthetic sine waves at known frequencies.
- Harmonic-rich and noisy signals.
- Reference guitar/bass string frequencies.
- Detuned signals with known cents offset.
- Sample-rate/channel conversion.
- Onset and tempo fixtures.
- Chord fixtures with known voicings and inversions.
- Long audio and memory bounds.
- Browser/device microphone permission failure.

Report algorithmic limits and measured errors; do not assert universal perfect recognition.

## 8. Metronome tests

- BPM and subdivisions.
- Meter accents.
- Tap-tempo smoothing.
- Long-duration drift measurement.
- Pause/resume and background/visibility behavior.
- Audio context suspension and recovery.
- Device latency caveats.

## 9. UI and accessibility tests

- Keyboard navigation and focus visibility.
- Screen reader labels and semantic structure.
- Contrast in both themes.
- Reduced motion.
- Responsive breakpoints and zoom.
- PWA offline launch and cached asset behavior.
- Desktop permissions and file dialogs.

## 10. Release evidence

A release candidate needs a test report with:

- Commit SHA and build environment.
- Exact commands executed.
- Pass/fail/skip counts.
- Platform/device coverage.
- Known defects and limitations.
- Audio evaluation metrics and corpus version.
- Security/dependency audit result.

## 11. Initial workspace commands

The root package currently exposes:

- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `pnpm format:check`

The domain package has a Node test-runner smoke test. These commands and the test source are scaffolding only: the dependency lockfile has not yet been generated and none of these commands has been executed as part of the repository bootstrap. Do not report them as passing until run on a real checkout with the pinned toolchain. See [PHASE_0_AUDIT.md](PHASE_0_AUDIT.md).

## Property-style domain tests

The analysis suite includes round-trip checks across integer semitone offsets -12 through +12. Chord transposition checks root, slash bass and chord interval structure; key transposition checks tonic, scale type and melodic-minor direction. These checks should be run with the standard workspace test command and expanded as additional invariants are implemented. Do not treat committed test source as passing evidence.

## Phase 0 workspace and shell checks

From the repository root, after installing the pinned Node.js and pnpm versions:

- `pnpm typecheck` checks the shared domain and PWA TypeScript sources.
- `pnpm test` runs the domain tests and PWA manifest/service-worker boundary tests.
- `pnpm build` builds the shared packages and PWA static output.
- `pnpm format:check` checks repository formatting.
- `pnpm desktop:build` builds the Tauri Windows wrapper after the PWA build.

Run `tools/verify-phase0.ps1` from a Windows PowerShell environment where the MSVC compiler is available (for example, Developer PowerShell for Visual Studio). It checks the pinned toolchain and Windows prerequisites, generates the pnpm lockfile through a real install, then runs the verification commands. Do not mark a check complete based on source presence alone; record the exact command output and commit the generated lockfile.


## Expanded exhaustive music-theory invariants

The domain suite now includes `packages/domain/test/exhaustive.test.mjs`:

- 12 tonic pitch classes × 5 supported scale contexts.
- Scale spelling must parse back to the exact generated pitch classes; every scale has seven unique degrees.
- Every supported scale context yields seven diatonic triads and seven diatonic seventh chords with roots matching the scale degrees and strictly increasing interval arrays.
- Eight representative chord structures are transposed through every integer offset from -12 to +12; root, slash bass, chord intervals and reverse-transposition invariants are checked.
- Key contexts are transposed through every offset from -12 to +12 for all tonic/scale contexts; tonic pitch class, scale type, melodic-minor direction and reverse transposition are checked.

These tests run as part of `pnpm test` through the domain package's `node --test test/*.test.mjs` script. Their current status is **committed, awaiting CI execution** until a successful workflow result is recorded.
