# Storage and Migration Strategy

**Status:** Initial SQLite and IndexedDB adapters are implemented. The PWA songbook UI and versioned JSON backup export/import preview are implemented. Whole-library restore is staged and committed atomically by each adapter. Automated execution and Windows/browser runtime verification remain pending.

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

The initial SQLite migration currently creates songs, sections, lyric lines, chord events and source records with explicit ordering columns and foreign-key cascades. Setlist and collection canonical record types/validators are persisted by both adapters. SQLite migration 0002 adds dedicated tables; IndexedDB database version 2 adds their object stores. The root song row also retains the complete canonical JSON aggregate so reads preserve optional fields. Chord anchor offsets are Unicode code-point offsets into the exact stored line text.

## 4. IndexedDB strategy

- The PWA adapter uses the stable `musicians-notebook-pwa` database name and version 2, with `songs`, `setlists` and `collections` object stores. Version 2 upgrades an existing version-1 song library without deleting songs. Increment the version only when object-store/index layout changes.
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
- `replaceAll(songs)` (validate the entire target snapshot, then atomically replace the library)

A successful `save` is atomic for the complete song aggregate. A failed save must leave the prior aggregate readable. `replaceAll` must validate every record and reject duplicate IDs before changing anything; a failure must roll back the complete library replacement. Implement optimistic concurrency only when a concrete multi-tab or multi-window conflict policy is agreed; do not silently use last-write-wins for conflicting edits.

The reusable Node contract suite currently covers:

- Create, read, update and delete.
- Duplicate IDs and validation failures.
- Stable section/line/chord ordering.
- Atomic failure behavior.
- Unicode chord anchors and preservation of source metadata.
- Empty library and pagination behavior.
- Atomic full-library replacement and invalid-snapshot preservation.
- IndexedDB close/reopen durability and native SQLite migration/CRUD/rollback tests are implemented in source; current Windows CI execution is pending.

## 6. Backup and restore boundary

Backup format v2 contains the format identifier, backup version, song schema version, export timestamp, canonical songs, setlists and collections. Version-1 song-only backups remain importable; importing one preserves locally stored setlists and collections. Preferences and media payloads are not included.

Implemented in the songbook backup module and the PWA library screen:

- Export walks every repository page, not just the visible/search-filtered page.
- Import checks format and schema versions, validates every song, rejects duplicate song IDs and enforces a 100,000-song / 50 MB UI safety limit.
- Preview reports new songs and matching-ID conflicts, including whether the records are identical.
- Restore offers keep-existing or replace-existing conflict handling.
- The complete target snapshot (songs, setlists and collections) is sent to one `replaceAllNotebook` operation. IndexedDB clears and rewrites all three object stores in one read-write transaction; SQLite replaces all three table families inside one immediate transaction. Any write error aborts the complete transaction.
- The importer does not execute archive paths or unpack media. ZIP/media backup support is not part of this first JSON format.

Before import changes the library, validate the complete document and show counts/conflicts. Never overwrite an existing song silently. The current UI defaults to preserving existing matching IDs unless the user explicitly selects replace conflicts.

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
5. Run the same contract suite against native SQLite and real browser IndexedDB, including close/reopen durability.
6. Execute backup validation, conflict preview and rollback tests on both adapters.
7. Implement validated setlist and collection persistence on both adapters, including missing-song reference behavior and shared contract tests.\n8. Extend portable backup to include setlists and collections only after their repositories are durable; import must validate all records before a single atomic replace.

## 9. Native command validation boundary

Tauri commands are an independent persistence boundary and must not rely solely on the PWA/TypeScript caller having validated an aggregate. The SQLite adapter now validates schema version, required root fields, timestamp shape, verification values, artist entries, section/line/chord/source structures, unique nested IDs, chord provenance and verification, Unicode code-point anchor bounds, inferred-only confidence, and non-negative integer onset/duration values before writing. Native regression tests cover valid round-trip input, invalid anchors, provenance, confidence and duplicate IDs. Optional key/meter/tempo/capo validation parity with `@musicians/song-model` remains an explicit follow-up; keep both validators aligned as the portable schema evolves.
