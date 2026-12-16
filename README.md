# Musician's Notebook

A local-first musician's workstation for building, organizing, transposing, discovering, studying, and performing songs.

> **Project status:** Documentation-first foundation. This repository is currently being specified; features described here are planned until implemented and verified.

## Product vision

Musician's Notebook helps musicians keep a dependable songbook with lyrics, chords, musical numbers, multiple keys, and practical performance tools. It is designed for musicians who need accurate musical information, fast editing, and reliable offline access—not a generic AI chat interface.

## Confirmed product decisions

- **Platforms:** Windows desktop application plus installable mobile/tablet PWA.
- **Storage:** Local-first. No mandatory account, hosted database, or cloud sync. Manual export/import backups.
- **Appearance:** Purpose-designed dark studio and light editorial themes.
- **AI provider:** Groq, optional and rate-limit-aware. Core music theory and instrument tools must not depend on AI.
- **Keys:** All 12 major and all 12 minor tonics, with explicit support for natural, harmonic, and melodic minor.
- **Notation:** User-selectable Nashville numbers, Roman numerals, solfege (Do Re Mi), chord names, or combinations.
- **Song discovery:** Search external sources, compare versions, inspect provenance, and import only after review.
- **Audio:** Local audio analysis plus optional Groq speech transcription; uncertain results must be flagged, never presented as guaranteed truth.
- **Musician tools:** Guitar tuner, bass tuner, metronome, click track, playback-follow mode, and setlists.

## Documentation map

| Document | Purpose |
|---|---|
| [Product requirements](docs/PRD.md) | Scope, users, features, non-goals, acceptance criteria |
| [Architecture](docs/ARCHITECTURE.md) | Applications, packages, runtime boundaries, storage |
| [Implementation plan](docs/IMPLEMENTATION_PLAN.md) | Phases, dependencies, milestones, exit gates |
| [Music theory specification](docs/MUSIC_THEORY_SPEC.md) | Keys, scales, chords, notation, transposition rules |
| [Song data model](docs/SONG_DATA_MODEL.md) | Canonical song, lyric, chord, timing, source schema |
| [Audio and transcription](docs/AUDIO_AND_TRANSCRIPTION.md) | DSP, Groq, alignment, confidence, limitations |
| [Security](SECURITY.md) | Threat model, secrets, local data, reporting |
| [Testing strategy](docs/TESTING.md) | Unit, property, integration, audio and release tests |
| [Architecture decisions](docs/DECISIONS.md) | Accepted decisions and rationale |
| [Implementation tracker](docs/IMPLEMENTATION_TRACKER.md) | Agent handoff and verified progress |
| [Agent handoff](docs/AGENT_HANDOFF.md) | Rules for any coding agent continuing the project |
| [Contributing](CONTRIBUTING.md) | Development and review workflow |
| [Support](SUPPORT.md) | Bug reports and help |
| [Changelog](CHANGELOG.md) | User-visible changes |

## Intended technology direction

The current proposal is a TypeScript monorepo with shared domain packages, a Tauri desktop shell for Windows, and a PWA shell for mobile/tablet. SQLite is the desktop persistence layer; IndexedDB is the PWA persistence layer. The final framework and dependency versions must be validated against current stable releases during Phase 0 implementation setup and recorded in the lockfiles.

The shared domain logic must be framework-independent. The PWA must not require a server to open, edit, transpose, tune, or use the metronome. Online song search and Groq transcription naturally require connectivity.

## Quick start

There is no runnable application yet. Start with [the agent handoff](docs/AGENT_HANDOFF.md), then follow [the implementation plan](docs/IMPLEMENTATION_PLAN.md). Do not invent commands before package scripts and toolchains exist.

## Accuracy and trust

- Chord and notation conversions are deterministic domain logic, not LLM output.
- A song's original chart, source, arrangement, and corrections must be preserved.
- Transcription results are estimates until reviewed.
- Word-level speech timestamps are not automatically musical chord timestamps.
- No product screen may label an unreviewed result "100% accurate".
- Offline features must remain functional when Groq or external search is unavailable.

## License

See [LICENSE](LICENSE). Third-party assets, datasets, libraries, and music sources retain their own licenses and terms.
