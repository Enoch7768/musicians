# Product Requirements Document

**Status:** Approved product direction; implementation not started.  
**Product:** Musician's Notebook  
**Repository:** `Enoch7768/musicians`

## 1. Vision

Create a dependable, beautifully designed, local-first musician's workstation for collecting songs, editing lyrics and chords, viewing a song in any key and notation system, discovering chart sources, analyzing recordings, tuning instruments, practicing with a metronome, and performing from setlists.

The product must feel intentionally designed for musicians. It must not resemble a generic AI dashboard or make AI chat the primary experience.

## 2. Confirmed decisions

| Area           | Decision                                                       |
| -------------- | -------------------------------------------------------------- |
| Platforms      | Windows desktop + installable mobile/tablet PWA                |
| Persistence    | Local-first, manual backup/export/import                       |
| Themes         | Purpose-designed dark and light themes                         |
| AI             | Groq optional; guarded by rate-limit-aware orchestration       |
| Keys           | 12 major + 12 minor tonics                                     |
| Minor modes    | Natural, harmonic, melodic minor                               |
| Notation       | Nashville, Roman numerals, Do Re Mi, chord names, combinations |
| Song discovery | External search and chart import with source/version review    |
| Audio          | Recording upload, speech transcription, local audio analysis   |
| Instruments    | Guitar and bass tuners                                         |
| Practice       | Metronome, click track, count-in, subdivisions                 |
| Performance    | Synchronized lyrics/chords, playback-follow, setlists          |

## 3. Target users

- Guitarists, bassists, pianists, keyboardists, singers, worship musicians, band members, music directors, and students.
- Solo musicians who need a private, portable songbook.
- Musicians who transpose songs for different vocal ranges or instruments.
- Musicians who work offline or do not want a hosted account.

## 4. Core user journeys

### 4.1 Create and maintain a song

Create a song; enter title, artist, original key, meter and tempo; add sections and lyric lines; place chord events at exact character/word positions; save locally; reopen and edit offline.

### 4.2 Transpose and change notation

Open a song; choose target key; choose notation system and spelling preference; view the same canonical progression rendered in the selected key and notation without duplicating or damaging the original chart.

### 4.3 Discover and import

Search by title, artist, album, lyric phrase, or other metadata; inspect matching versions; compare chart sources; review source attribution, key, arrangement and confidence; import a selected chart into the local library; edit and verify it.

Search results must distinguish songs with identical titles and alternate live/studio arrangements. Search availability depends on external providers and network access.

### 4.4 Analyze audio

Select a local audio file; see format/duration validation and a clear network disclosure; choose local analysis and/or Groq transcription; process in bounded jobs; review lyrics, timestamps, key, tempo and chord hypotheses; inspect uncertain spans; correct results; save only after user confirmation.

### 4.5 Tune an instrument

Grant microphone access; select guitar/bass and tuning; optionally select a string; view detected note, target note, frequency and cents deviation; tune until stable. Tuner processing must be local.

### 4.6 Practice and perform

Choose BPM, meter, count-in and subdivisions; start/stop click; open a setlist; select per-song key and notation; display readable lyrics/chords; optionally follow playback timing and scroll.

### 4.7 Backup and restore

Export a versioned archive; optionally include audio; validate archive manifest and checksums on import; preview changes; restore without overwriting existing data silently.

## 5. Functional requirements

### Song library

- Create, read, update, delete, duplicate, search, tag, favorite, sort and organize songs.
- Support custom sections and ordering.
- Preserve original source chart and user-edited chart separately where necessary.
- Track created/updated timestamps and schema version.
- Support per-song key, capo, tuning, meter, tempo and arrangement notes.

### Music theory and notation

- Support all 12 pitch classes with configurable sharp/flat spelling.
- Support major, natural minor, harmonic minor and melodic minor.
- Build triads, seventh chords, extensions, suspensions, diminished/augmented chords, slash chords and inversions.
- Render Nashville numbers, Roman numerals, fixed/movable solfege, chord symbols, or combinations.
- Support more than one convention where musicians disagree; expose notation preferences.
- Transpose chromatically while preserving chord quality, bass note, extensions and structure.
- Support modulation and section-level key changes.
- Never infer a song's key solely from its first chord.

### Lyrics and synchronization

- Place chord events at exact lyric character offsets or structured token anchors.
- Store optional audio timestamps independently from text positions.
- Support word-level lyric timestamps and chord-event timestamps.
- Provide playback-follow and manual scroll modes.
- Keep timing edits stable when lyric text is edited.
- Make uncertain alignment visible and editable.

### Song discovery

- Use provider adapters rather than scraping arbitrary sites.
- Store provider, canonical URL, retrieval date, attribution, version/arrangement and applicable license/terms metadata.
- Do not bypass paywalls, access controls, robots rules or provider terms.
- Do not assume that a search result grants permission to reproduce or redistribute a chart or lyrics.
- Require review before imported content is marked verified.

### Audio and AI

- Local audio analysis should work without Groq.
- Groq is optional and must be rate-limit-aware.
- Speech-to-text is not chord recognition.
- Chord recognition must use audio signal analysis and/or a separately validated model, not invented LLM guesses.
- Show provenance and confidence for every inferred result.
- Never promise 100% accuracy; require human confirmation for authoritative charts.

### Tuner and metronome

- Guitar: common 6-string and configurable alternate tunings.
- Bass: 4/5/6-string and configurable alternate tunings.
- Tuner must display frequency, target note, cents deviation, signal stability and input status.
- Metronome must support tap tempo, BPM, meter, beat accent, subdivisions, count-in, visual beat and click sound.
- Use audio scheduling rather than UI timers for beat accuracy.

### Local-first and portability

- No mandatory account or cloud service.
- Core library, editing, theory, transposition, tuner and metronome work offline.
- External discovery and Groq require internet.
- Manual export/import across desktop and PWA using a documented versioned format.
- Do not claim automatic sync; it is explicitly out of scope unless later approved.

## 6. Non-functional requirements

- Strong dark/light contrast and keyboard accessibility.
- Responsive layouts for Windows, phone and tablet.
- Fast launch and library search on modest hardware.
- No silent network transmission of user songs or recordings.
- No data loss during migration, backup or restore.
- Deterministic theory output with comprehensive tests.
- Graceful handling of missing microphone permission, unsupported audio formats, offline state, provider failures and rate limits.
- Avoid unnecessary dependencies and background processes.

## 7. Design requirements

- Purpose-built musical workstation aesthetic.
- Strong typography and hierarchy for lyrics and chord symbols.
- Clear visual distinction between chord names, numbers, section labels, timing and uncertainty.
- Dark studio theme and light editorial theme.
- No decorative gradients, random AI-generated illustrations, meaningless dashboard cards, or generic chatbot-first layouts.
- Respect reduced-motion preferences.
- Every control must have a clear label, focus state and accessible name.

## 8. Out of scope for initial release

- Accounts, social networking, collaboration and public user profiles.
- Hosted database, cloud sync or mandatory subscription.
- Automatic public distribution of copyrighted lyrics or charts.
- Claims of perfect AI transcription.
- Automatic identification of every recording or live arrangement.
- Mobile native app-store packaging; the initial mobile deliverable is a PWA.
- Automatic background upload or telemetry.

## 9. Release acceptance criteria

A release candidate must pass the critical checks in [TESTING.md](TESTING.md), have no unresolved critical/high security issues, preserve data through backup/restore, and document known limitations. A feature is complete only when its acceptance criteria are implemented and tested on its target platform.
