# Musician's Notebook

A local-first musician's workstation for building, organizing, transposing, discovering, studying, and performing songs.

**Project status:** Early development. The PWA songbook interface, shared song model, SQLite/IndexedDB persistence, and versioned songbook backup/restore workflow are implemented. Essential CI run #130 passed Ubuntu quality checks and the Windows native SQLite/Tauri build. Phase 0 remains open only for verification on the maintainer's actual Windows development machine and recording its exact output.

## Product vision

Musician's Notebook helps musicians keep a dependable songbook with lyrics, chords, musical numbers, multiple keys, and practical performance tools. It is designed for musicians who need accurate musical information, fast editing, and reliable offline access—not a generic AI chat interface.

## Confirmed product decisions

- **Platforms:** Windows desktop application plus installable mobile/tablet PWA.
- **Storage:** Local-first. No mandatory account, hosted database, or cloud sync. Manual export/import backups.
- **Appearance:** Purpose-designed dark studio and light editorial themes.
- **AI provider:** Groq, optional and rate-limit-aware. Core music theory and instrument tools must not depend on AI.
- **Keys:** All 12 major and all 12 minor tonics, with natural, harmonic, and melodic minor contexts.
- **Notation:** User-selectable Nashville numbers, Roman numerals, solfege (Do Re Mi), chord names, or combinations.
- **Song discovery:** Search external sources, compare versions, inspect provenance, and import only after review.
- **Audio:** Local audio analysis plus optional Groq speech transcription; uncertain results must be flagged, never presented as guaranteed truth.
- **Musician tools:** Guitar tuner, bass tuner, metronome, click track, playback-follow mode, and setlists.

## Engineering foundation

- Node.js **26.15.0** (pinned in `.nvmrc`)
- pnpm **12.29.0** (pinned in root `package.json`)
- TypeScript **7.0.2**
- Prettier **3.10.3**
- Vite **8.4.4** for the PWA build
- Tauri **2.13.1** for the Windows desktop wrapper
- pnpm workspace with `apps/*` and `packages/*`
- Platform-neutral `@musicians/songbook` repository port, validated song use cases, initial SQLite/IndexedDB adapters, and versioned JSON backup export/import with conflict preview and atomic restore
- Versioned `@musicians/song-model` package with canonical song, section, lyric, chord-event and provenance types plus runtime validation
- Framework-independent `@musicians/domain` package with initial pitch, key-aware scale spelling and root-aware chord-tone spelling, diatonic triad/seventh-chord, extended/altered chord, key/progression transposition, section key changes, Nashville, Roman numeral, solfege and transposition primitives

See [Phase 0 audit](docs/PHASE_0_AUDIT.md) for the selected architecture and remaining verification gaps. The pnpm lockfile is committed.

## Documentation map

| Document                                                   | Purpose                                                          |
| ---------------------------------------------------------- | ---------------------------------------------------------------- |
| [Product requirements](docs/PRD.md)                        | Scope, users, features, non-goals, acceptance criteria           |
| [Storage and migrations](docs/STORAGE_AND_MIGRATIONS.md)   | SQLite/IndexedDB strategy, repository contract and backup safety |
| [Architecture](docs/ARCHITECTURE.md)                       | Applications, packages, runtime boundaries, storage              |
| [Implementation plan](docs/IMPLEMENTATION_PLAN.md)         | Phases, dependencies, milestones, exit gates                     |
| [Music theory specification](docs/MUSIC_THEORY_SPEC.md)    | Keys, scales, chords, notation, transposition rules              |
| [Song data model](docs/SONG_DATA_MODEL.md)                 | Canonical song, lyric, chord, timing, source schema              |
| [Audio and transcription](docs/AUDIO_AND_TRANSCRIPTION.md) | DSP, Groq, alignment, confidence, limitations                    |
| [Phase 0 audit](docs/PHASE_0_AUDIT.md)                     | Repository baseline, toolchain decisions and verification gaps   |
| [Security](SECURITY.md)                                    | Threat model, secrets, local data, reporting                     |
| [Testing strategy](docs/TESTING.md)                        | Unit, property, integration, audio and release tests             |
| [Architecture decisions](docs/DECISIONS.md)                | Accepted decisions and rationale                                 |
| [Implementation tracker](docs/IMPLEMENTATION_TRACKER.md)   | Agent handoff and verified progress                              |
| [Agent handoff](docs/AGENT_HANDOFF.md)                     | Rules for any coding agent continuing the project                |
| [Contributing](CONTRIBUTING.md)                            | Development and review workflow                                  |
| [Support](SUPPORT.md)                                      | Bug reports and help                                             |
| [Changelog](CHANGELOG.md)                                  | User-visible changes                                             |

## Intended application architecture

The current architecture is a TypeScript monorepo with shared domain packages, a framework-free TypeScript + DOM PWA surface built by Vite 8.4.4, and a Tauri 2.13.1 Windows wrapper that loads the same build. The desktop Tauri shell exposes SQLite-backed song commands and an atomic whole-library restore command; the PWA selects those commands in Tauri and uses IndexedDB in a normal browser. The songbook UI supports local CRUD/search, lyric and chord editing, and JSON backup export/import. Native Windows and real-browser runtime verification remain open. See D-013 through D-015 for the accepted shell decisions.

Shared domain logic must be framework-independent. The PWA must not require a server to open, edit, transpose, tune, or use the metronome. Online song search and Groq transcription naturally require connectivity.

## Workspace setup

On a machine with Node.js 26.15.0 installed:

```powershell
npm install --global pnpm@12.29.0
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm format:check
```

These are the intended workspace commands, not verified results. The lockfile is still outstanding and Windows execution has not yet been performed.

## Accuracy and trust

- Chord and notation conversions are deterministic domain logic, not LLM output.
- A song's original chart, source, arrangement, and corrections must be preserved.
- Transcription results are estimates until reviewed.
- Word-level speech timestamps are not automatically musical chord timestamps.
- No product screen may label an unreviewed result "100% accurate".
- Offline features must remain functional when Groq or external search is unavailable.

## License

See [LICENSE](LICENSE). Third-party assets, datasets, libraries, and music sources retain their own licenses and terms.

## Application shell commands

```powershell
pnpm --filter @musicians/pwa dev
pnpm --filter @musicians/pwa build
pnpm desktop:dev
pnpm desktop:build
```

The PWA shell and browser build, Windows Tauri build and native SQLite tests passed Essential CI run #130. Local verification on the maintainer's Windows machine remains outstanding. Run [tools/verify-phase0.ps1](tools/verify-phase0.ps1) from PowerShell after installing the pinned toolchain. Phase 0 remains open until the lockfile, command results and essential CI are committed.

## Continuous integration

The essential GitHub Actions workflow checks TypeScript, unit tests, the PWA build and formatting on Ubuntu, and builds the Tauri desktop app on Windows. It uses Node 26.15.0 and pnpm 12.29.0. The generated `pnpm-lock.yaml` is now committed, and CI uses frozen-lockfile installs.

## Windows development setup

Install the pinned Node.js release from `.nvmrc`, then install the pinned package manager:

```powershell
npm install --global pnpm@12.29.0
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm format:check
pnpm desktop:build
```

For the complete prerequisite checks and sequential verification run, use [tools/verify-phase0.ps1](tools/verify-phase0.ps1) from Developer PowerShell for Visual Studio. The committed `pnpm-lock.yaml` makes subsequent installs and CI reproducible with frozen-lockfile mode.
