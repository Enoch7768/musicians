# Architecture

**Status:** Initial platform architecture selected and scaffolded. Detailed persistence, audio and credential adapters remain subject to their implementation-phase validation.

## 1. Architecture goals

- Shared domain behavior across Windows desktop and mobile/tablet PWA.
- Offline-first core with no required backend.
- Deterministic music theory separated from AI and presentation.
- Local data ownership and explicit network boundaries.
- Small packages with clear dependency direction.
- Audio processing that remains responsive and measurable.

## 2. Proposed repository layout

```text
apps/
  desktop/                 # Tauri 2 wrapper; Windows target first
  pwa/                     # Shared TypeScript + Vite installable PWA
packages/
  domain/                  # Shared IDs, validation, result types
  music-theory/            # Pitch, scales, chord construction
  notation/                # Nashville, Roman, solfege renderers
  transposition/            # Key/chord transposition
  song-model/              # Canonical song and section model
  songbook/                # Use cases and repository interfaces
  storage-sqlite/          # Desktop persistence adapter
  storage-indexeddb/       # PWA persistence adapter
  interchange/             # Versioned backup/import format
  audio-core/              # Decode, resample, frames, DSP primitives
  chord-analysis/          # Chord hypotheses and confidence
  transcription/           # Provider interface and alignment
  groq-provider/           # Groq HTTP adapter; no secrets in shared core
  tuner/                   # Guitar/bass pitch detection
  metronome/               # Audio clock and click scheduling
  search/                  # Search provider interfaces and normalization
  ui/                      # Shared design tokens and reusable UI
docs/
  ...
```

The UI decision is recorded in D-013: framework-free TypeScript + DOM, with native Web Components when reusable encapsulation is useful. Vite 8.4.4 builds the PWA surface; Tauri 2.13.1 wraps the same static output. Keep domain packages framework-independent and avoid circular dependencies.

## 3. Dependency direction

- UI depends on application use cases and shared domain types.
- Application use cases depend on interfaces/ports.
- Platform adapters implement persistence, filesystem, microphone, secure credential storage, and network ports.
- Music theory and notation packages must not depend on UI, database, Groq, or browser globals.
- Groq adapter must not be imported by the deterministic music theory package.
- PWA and desktop shells may provide different adapters while using identical song and theory logic.

## 4. Runtime applications

### Windows desktop

- Tauri shell with narrowly scoped capabilities.
- SQLite database and app-managed local file directory.
- Native secure credential storage for Groq key where supported.
- Microphone and audio playback through validated platform/browser APIs.
- No embedded shared provider secret.
- Local export/import and file access with explicit user selection.

### Mobile/tablet PWA

- Installable manifest and service worker.
- IndexedDB for songbook records and metadata.
- Browser-managed local audio/file access; support varies by browser and OS.
- Microphone permission requested only when tuner or recording analysis is started.
- Core editing, theory, transposition and metronome available offline after app assets are cached.
- PWA cannot securely conceal a user-entered API key from the browser/device owner. Default to in-memory session use and explain the risk.

## 5. Persistence ports

The initial SongRepository interface and adapters are now present. Keep repository interfaces separate from application code:

- SongRepository (initial SQLite and IndexedDB adapters implemented; runtime verification pending)
- SetlistRepository
- PreferencesRepository
- MediaRepository
- BackupRepository
- JobRepository (persist resumable job metadata, not secrets)

SQLite and IndexedDB adapters must conform to the same behavioral contract. The initial SQLite schema uses checksum-tracked migrations and normalized ordered child tables while retaining the canonical song JSON aggregate. IndexedDB stores one canonical aggregate per record for atomic replacement. Use independent record and storage schema versions. Transactions must protect related song/section/chord updates.

## 6. Local data layout

Desktop data belongs under the OS application data directory, not the installation directory. Keep database, audio, artwork, cache and backups in distinct subdirectories. Never assume a fixed Windows username or path.

PWA data belongs in IndexedDB and browser-managed storage. Explain that browser storage can be evicted by the browser or cleared by the user; encourage exports.

## 7. Audio pipeline

Use bounded, cancellable jobs:

1. Validate file type, size, duration and decode support.
2. Decode and inspect sample rate/channels.
3. Convert to analysis representation without overwriting source.
4. Run local feature extraction and analysis.
5. Optionally send the required audio/transcription payload to Groq after disclosure.
6. Align transcript, musical events and audio time.
7. Produce hypotheses with provenance and confidence.
8. Present a review UI; save only after user confirmation.

Long tasks must not block UI rendering. Use workers where supported, with fallback behavior documented per platform. Never use unbounded memory buffering for long recordings.

## 8. Groq boundary

Define a provider interface for transcription. Groq implementation owns:

- Endpoint/model configuration.
- Authentication.
- Upload sizing and supported formats.
- Request queue and concurrency limits.
- Rate-limit header parsing.
- 429 handling, retry-after, backoff and cancellation.
- Response schema validation.
- Redaction-safe error handling.

Do not call Groq from the theory engine. Do not assume a specific model remains available; model IDs and limits are configuration and must be verified against current provider documentation before release.

## 9. Song search boundary

Use provider adapters with explicit terms and attribution metadata. Search results are not trusted HTML. Normalize results into internal records, deduplicate carefully, preserve alternate arrangements, and require user selection before import.

Do not implement unauthorized scraping or download copyrighted charts/lyrics from sources whose terms do not permit it.

## 10. Backup format

Use a versioned archive containing a manifest, structured song data, preferences, optional media, and integrity hashes. Import must:

- Validate manifest and schema version.
- Reject path traversal, symlinks, oversized entries and decompression bombs.
- Verify checksums.
- Preview counts and conflicts.
- Never silently overwrite current library data.
- Support rollback on failed import.

## 11. Observability and privacy

No analytics by default. Diagnostics must be local and opt-in for export. Logs must not contain API keys, audio contents, full lyrics or sensitive filesystem paths. Network activity must be limited to user-initiated search/transcription and necessary app update checks if later added and explicitly documented.

## 12. Architecture quality gates

- Shared music theory tests run once against shared package.
- SQLite and IndexedDB adapters pass shared repository contract tests.
- PWA core workflows work with network disabled.
- Desktop app works with Groq key absent.
- No provider secret appears in built frontend artifacts.
- Audio jobs are cancellable and bounded.
- Backup round trips preserve canonical data and relationships.

## 13. Phase 0 workspace and application shells (2026-12-16)

The repository now contains:

- Root pnpm workspace with apps/* and packages/*.
- Node.js 26.15.0, pnpm 12.29.0, TypeScript 7.0.2 and Prettier 3.10.3 pins.
- A framework-free TypeScript + DOM PWA surface bundled by Vite 8.4.4.
- PWA manifest and a narrow service worker cache policy.
- A Tauri 2.13.1 Windows desktop wrapper that loads the same PWA build, with only default core window permissions.
- A framework-independent @musicians/domain package.

These are initial application shells, not finished product features. SQLite, IndexedDB, audio processing, credential storage and installer bundling remain later work. The pnpm lockfile and actual install/build/Windows verification remain mandatory before Phase 0 can close. See [PHASE_0_AUDIT.md](PHASE_0_AUDIT.md).

## 14. Storage and migration implementation contract

The cross-platform persistence and migration rules are specified in [STORAGE_AND_MIGRATIONS.md](STORAGE_AND_MIGRATIONS.md). Implement SQLite and IndexedDB behind the same asynchronous repository contract; keep portable song schema versions independent from physical database versions.
