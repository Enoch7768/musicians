# Storage and Migration Strategy

**Status:** Initial SQLite and IndexedDB adapters are implemented in source and wired into their respective app runtimes. Build, migration, browser-runtime and Windows execution evidence is still pending.

## 1. Ownership and boundaries

- The canonical records in `@musicians/song-model` are the cross-platform interchange and validation boundary.
- Persistence adapters must store canonical values without embedding UI state or provider credentials.
- Desktop uses SQLite under the operating system's application-data directory.
- The PWA uses IndexedDB under a versioned database name.
- Both adapters implement the same `SongRepository` port. A reusable contract suite currently targets the memory adapter and IndexedDB test implementation; native SQLite runtime coverage remains pending.
- No network account or cloud service is required to create, edit, or retrieve songs.

## 2. Versioning policy

There are two independent version numbers:

1. **Record schema version** (`Song.schemaVersion`): version of the portable song document. The initial version is 1.
2. **Storage schema version**: version of a platform database layout. SQLite and IndexedDB may have different version numbers because their physical schemas differ.

Never use a database migration number as a song document schema version.

A song schema change must:

- Add or update an explicit migration from each supported prior version.
- Preserve unknown optional metadata where safe; reject unknown required semantics.
- Validate the migrated result using the current `validateSong` function.
- Avoid silently discarding chord anchors, source provenance, verification state, or arrangement distinctions.
- Include fixtures for each supported source version.

Storage-only changes must not require rewriting portable song documents unless their canonical semantics changed.

## 3. SQLite strategy

- Use numbered, ordered SQL migration files (for example, `0001_initial.sql`).
- Maintain a `schema_migrations` table with migration ID, checksum and applied timestamp.
- Apply each migration in a transaction where SQLite permits it.
- Refuse to apply a previously-seen migration ID with a different checksum.
- Enable foreign keys on every connection.
- Use parameterized statements only.
- Use unique constraints for stable IDs and indexes for common lookup/sort paths.
- Never store absolute user file paths as trusted media references; use app-managed relative storage keys.

The initial SQLite migration currently creates songs, sections, lyric lines, chord events and source records with explicit ordering columns and foreign-key cascades. Setlists and setlist entries are not implemented yet. The root song row also retains the complete canonical JSON aggregate so reads preserve optional fields. Chord anchor offsets are Unicode code-point offsets into the exact stored line text.

## 4. IndexedDB strategy

- The initial adapter uses the stable `musicians-notebook-pwa` database name and version 1, with a `songs` object store and title/updatedAt indexes. Increment the version only when object-store/index layout changes.
- Perform object-store/index creation or alteration in `onupgradeneeded`; keep upgrades deterministic and short.
- Each canonical song aggregate is stored as one structured-clone record with a single atomic `put`; this avoids partial child-record writes in the browser adapter.
- Keep canonical song schema validation at the repository boundary.
- Handle blocked upgrades and version-change events without silently deleting user data.
- Never call `deleteDatabase` as an automatic recovery strategy.

## 5. Repository contract

The shared contract should expose asynchronous operations:

- `getById(id)`
- `list({ query, limit, cursor })`
- `save(song)` (create or replace one complete validated aggregate)
- `delete(id)`
- `count()`

A successful `save` is atomic for the complete song aggregate. A failed save must leave the prior aggregate readable. Implement optimistic concurrency only when a concrete multi-tab or multi-window conflict policy is agreed; do not silently use last-write-wins for conflicting edits.

The reusable Node contract suite currently covers:

- Create, read, update and delete.
- Duplicate IDs and validation failures.
- Stable section/line/chord ordering.
- Atomic failure behavior.
- Unicode chord anchors and preservation of source metadata.
- Empty library and pagination behavior.
- IndexedDB close/reopen durability and native SQLite close/reopen durability are not yet exercised by automated adapter tests.

## 6. Backup and restore boundary

Backup is not a raw database dump. It is a versioned interchange document containing:

- Format identifier, format version, app version and creation timestamp.
- Canonical songs and setlists.
- Optional user preferences.
- Optional media entries referenced by safe relative paths, with declared byte lengths and SHA-256 checksums.

Before import changes the library:

1. Enforce archive and uncompressed-size limits.
2. Reject absolute paths, traversal segments, symlinks and duplicate archive paths.
3. Validate manifest and supported format/schema versions.
4. Verify media sizes and checksums.
5. Validate every song and setlist.
6. Show the user counts and conflicts.
7. Apply the import as an all-or-nothing operation or leave the existing library unchanged.

Never overwrite an existing song silently. The first release should offer skip, keep-both-with-new-ID, or explicit replace after preview.

## 7. Data-loss protections

- Do not auto-clear browser storage when quota is reached.
- Surface storage quota and persistence limitations in the UI.
- Encourage manual exports; do not claim browser storage is permanent.
- Before destructive migrations, create a recoverable backup where the platform permits it.
- Keep migration and import errors actionable without exposing full lyrics or media contents in logs.

## 8. Phase 2 implementation order

1. Finalize canonical song schema and validation in `@musicians/song-model`.
2. Implement shared `SongRepository` contract and reusable contract fixtures (source committed; execution pending).
3. Implement the Tauri SQLite adapter and checksum-verified initial migration (source committed; Windows build/runtime pending).
4. Implement the IndexedDB adapter and upgrade handling (source and fake-indexeddb contract tests committed; execution pending).
5. Run the same contract suite against native SQLite and browser IndexedDB.
6. Implement versioned export/import after repository transactions are stable.
