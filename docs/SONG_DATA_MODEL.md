# Song Data Model

This document defines the canonical, versionable song representation. Implementations may add fields through migrations but must preserve the semantics below.

## 1. Principles

- A song is a musical work/arrangement record, not a rendered chord sheet.
- Store one canonical chord structure; derive transposed views and notation at render time.
- Preserve original source data and user edits separately when imported.
- Keep lyric character positions, token anchors, and audio timestamps distinct.
- Never use a formatted chord string as the only source of truth.
- All persisted records have stable IDs and schema versions.

## 2. Core entities

### Song

- id
- title
- artists (zero or more)
- album/release metadata (optional)
- originalKey (tonic spelling, mode, scale context)
- meter numerator/denominator
- tempo (optional; may vary by section)
- tuning/capo (optional)
- sections ordered by position
- sources and provenance
- verification status and review history
- createdAt, updatedAt, schemaVersion

### Section

- id, songId, type (intro, verse, pre-chorus, chorus, bridge, instrumental, outro, custom)
- title/label
- order
- optional local key, meter, tempo and repeat metadata
- lines/events

### LyricLine

- id, sectionId, text
- ordered chord anchors
- optional word tokens and alignment records
- optional line-level timing

### ChordEvent

- id
- anchor: character offset or token ID, with explicit offset convention
- chord structure: root, quality, intervals/extensions, alterations, optional bass
- optional onset/duration in audio time
- provenance: manual, imported chart, audio hypothesis, edited hypothesis
- confidence only for inferred events; never invent confidence for manual events
- review state

### AudioAsset

- id, local relative storage key, media type, byte length, duration, checksum
- source metadata and user consent/network processing history
- never store an arbitrary external path as a trusted path

### SourceRecord

- provider/source name
- canonical URL
- source type (chart, metadata, user upload, recording)
- retrieval timestamp
- attribution/license/terms metadata where available
- version/arrangement identity
- imported content hash
- user review status

### Setlist and SetlistEntry

- Setlists are independent, versioned records with a stable ID, title, optional description and ordered entries.
- Each entry has its own stable ID, references a song by ID, and has a unique non-negative order within its setlist.
- The same song may appear more than once in a setlist (for example, a reprise); entry identity is distinct from song identity.
- Optional per-performance overrides include key, meter, tempo (BPM), capo and tuning.
- Entry notes and transition notes belong to the performance, not to the canonical song.
- Removing a song must not silently rewrite a setlist; the UI should surface missing references and let the user remove or replace them.

### SongCollection

- A collection is an independently versioned named group of song IDs with optional description.
- A song belongs to a collection by reference; song content is never copied into the collection.
- A song may belong to multiple collections.
- A song ID may occur only once within a collection.
- Deleting a song leaves a detectable dangling reference until the user chooses how to clean up the collection.

## 3. Timing model

Use seconds or integer sample/frame positions with a declared sample rate/timebase. Prefer integer milliseconds or sample-frame indices for persisted timestamps; avoid floating point drift in repeated edits.

Speech word timestamps, lyric-line timestamps, chord onsets, beat positions and playback cursor are separate concepts. Store the source/timebase for each. Do not assume speech word boundaries equal sung syllable boundaries.

## 4. Anchor behavior

A chord anchor identifies a location in lyric text, not a screen coordinate. Define whether offsets count Unicode code points or UTF-16 code units and normalize consistently. Prefer stable token IDs for word-level editing where possible. On lyric edits, rebase anchors or flag them for review; never silently move chords to unrelated words.

## 5. Verification states

Suggested states:

- unreviewed: newly imported or inferred.
- needs-review: conflicts, low confidence, unsupported symbol or alignment issue.
- reviewed: musician has inspected and accepted.
- verified: musician explicitly confirms against the intended recording/arrangement.

A result cannot become verified solely because an AI model returned it.

## 6. Canonical JSON interchange

The backup format must include:

- manifest with format name, version, creation time and app version.
- songs, sections, lines, chord events, setlists and preferences.
- optional audio/artwork payloads referenced by safe relative paths.
- checksums and sizes.
- migrations or compatibility declaration.

Imports must validate schema, size, path safety and checksums before changing the active library.
