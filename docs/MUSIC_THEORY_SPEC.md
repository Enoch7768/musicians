# Music Theory and Notation Specification

**Purpose:** Define deterministic behavior for keys, scales, chords, notation and transposition. This document is normative for the music-theory package.

## 1. Pitch representation

Represent pitch class internally as an integer 0–11 (C=0, C♯/D♭=1, ..., B=11). Preserve spelling as contextual metadata, not as the identity of a pitch class. Support octave-bearing MIDI note numbers separately from pitch class.

Do not use floating-point frequency as the identity of a note. Frequency is an audio measurement.

## 2. Key model

Support 12 tonic pitch classes in major and minor:
C, C♯/D♭, D, D♯/E♭, E, F, F♯/G♭, G, G♯/A♭, A, A♯/B♭, B.

A key includes tonic spelling, mode, and optional scale variant/context. Do not conflate relative major/minor with parallel major/minor.

## 3. Scales

- Major: 2, 2, 1, 2, 2, 2, 1 semitones.
- Natural minor: 2, 1, 2, 2, 1, 2, 2.
- Harmonic minor: 2, 1, 2, 2, 1, 3, 1.
- Melodic minor ascending: 2, 1, 2, 2, 2, 2, 1. Descending behavior must be configurable/documented; classical melodic minor commonly descends as natural minor, while jazz melodic minor often retains ascending form in both directions.

Scale-degree analysis must account for altered degrees and the selected scale context. A chord may be borrowed or chromatic; do not force every chord into a diatonic label.

## 4. Chord model

Represent chord structure independently of its display symbol:

- Root pitch/spelling.
- Quality (major, minor, diminished, augmented, sus2, sus4, power, etc.).
- Intervals or extension/alteration set.
- Optional inversion/bass pitch.
- Optional omissions and added tones.
- Optional voicing when known.

A slash chord such as C/E has root C and bass E; it is not equivalent to an E-root chord. Preserve this distinction through transposition.

Chord parsing must reject or flag ambiguous/unsupported syntax rather than silently guessing.

## 5. Diatonic triads

Major key qualities by degree: I, ii, iii, IV, V, vi, vii°.

Natural minor key qualities: i, ii°, III, iv, v, VI, VII.

Harmonic and melodic minor produce different diatonic chord qualities. Derive these from the actual scale intervals; do not reuse natural-minor labels blindly.

## 6. Nashville number conventions

Nashville notation has real-world variations. Provide selectable conventions instead of silently enforcing one:

- Major-referential degree numbers with quality suffixes/accidentals.
- Minor-tonic convention where tonic is 1m (or configured display).
- Explicit accidental display for chromatic/borrowed degrees.
- Optional parentheses and inversion/bass annotations.

Examples in C major: C–F–G–Am → 1–4–5–6m.
Examples in A natural minor under minor-tonic convention: Am–Bdim–C–Dm–Em–F–G → 1m–2dim–3–4m–5m–6–7.
Under major-referential convention, the same relative pitch classes can be displayed using a different degree reference. The selected convention must be visible in settings and song view.

Never label the Nashville output universally correct without stating the chosen convention.

## 7. Roman numeral analysis

Use uppercase for major/augmented chord roots and lowercase for minor/diminished where appropriate, with quality markers and accidentals. Examples in C major: C–Dm–Em–F–G–Am–Bdim → I–ii–iii–IV–V–vi–vii°.

For minor keys, analyze against the selected minor scale and preserve chromatic alterations. A chord borrowed from another mode must retain its accidental/alteration context.

## 8. Solfege

Support:

- Fixed Do: syllables attach to absolute pitch classes according to selected language convention.
- Movable Do: Do is tonic of the selected major key.
- Minor solfege options: La-based relative minor and Do-based minor with lowered syllables (e.g. Do, Re, Me, Fa, Sol, Le, Te), configurable.
- Chromatic syllables and altered scale degrees.
- Optional syllable language/pronunciation profile in future.

The UI must identify fixed vs movable Do and the minor convention.

## 9. Transposition

Transposition changes pitch while preserving musical structure:

- Root and bass note shift by the same interval.
- Chord quality, extensions, omissions and inversion are preserved.
- Lyrics and chord anchor positions do not change.
- Audio timestamps do not change.
- Section key changes and capo metadata are handled explicitly.
- Spelling follows user preference and key-aware notation rules.

Test transposition by interval composition and round-trip. Enharmonic spelling may differ while pitch-class identity remains equal.

## 10. Modulation and modal/borrowed harmony

Support per-section key context and explicit modulation markers. Analysis may suggest Roman/Nashville labels but must retain the original chord. Modal interchange and chromatic chords must not be coerced into diatonic harmony without an alteration marker.

## 11. Chord diagrams and instrument context

Chord symbol and voicing are separate. A chord can have multiple guitar/bass/piano voicings. Store instrument, tuning, capo, string/fret or MIDI note data only when known. Do not invent a fingering based solely on a chord name.

## 12. Validation examples

Tests must cover:

- All 12 tonics for each supported scale.
- Enharmonic spellings.
- Every diatonic triad and seventh chord.
- Common extensions and alterations.
- Slash chords and inversions.
- Major and minor Nashville conventions.
- Fixed and movable solfege.
- Chromatic transposition through all 12 semitones.
- Modulation and mixed-scale passages.
- Invalid and ambiguous chord input.

## 13. Implemented domain subset (2026-12-16)

The first implementation increment is intentionally smaller than the full specification:

- Pitch classes are integers 0–11; enharmonic note spellings are parsed into that identity.
- Pitch-class formatting supports sharp and flat display preferences.
- Chromatic transposition wraps modulo twelve.
- Scale generation returns pitch classes for major, natural minor, harmonic minor and melodic minor. Classical descending melodic minor uses natural-minor intervals; ascending and jazz directions use the melodic-minor interval set.
- The initial chord parser recognizes common triads, sus2/sus4, power chords and common seventh qualities, and keeps slash-bass pitch separate from the chord root.
- Unsupported chord suffixes throw explicit errors rather than being guessed.

Not yet implemented: spelling-aware diatonic note names, intervals as named objects, seventh/extended/altered chord families beyond the initial parser set, key-aware respelling, modulation, and section-level key changes. The test files exist but have not been executed; see the implementation tracker.

The diatonic triad and seventh-chord generators now stack thirds from the selected seven-note scale. Seventh-chord shapes are classified across major, natural minor, harmonic minor and melodic minor, including augmented-major seventh and minor-major seventh qualities. These generators currently return pitch-class roots with default sharp display; full key-aware diatonic spelling remains outstanding.

## 14. Implemented notation and transposition subset (2026-12-16)

- Roman numeral analysis maps chord roots to the selected scale and uses the written enharmonic spelling to distinguish common chromatic labels (for example D♯ as ♯II versus E♭ as ♭III in C major). Chord quality contributes lowercase/uppercase and diminished/augmented/seventh markers.
- Nashville analysis exposes two explicit conventions: major-referential (relative-major reference for minor contexts) and minor-tonic (minor tonic is 1). It does not claim one convention is universal.
- Solfege supports fixed Do, movable Do, a La-based relative-minor option, and a Do-based minor option. The current fixed-Do chromatic syllables follow one English-style sharp syllable mapping; alternate national/language conventions remain future work.
- Chord transposition moves the root and optional slash bass by the same integer semitone offset and preserves the supported suffix/quality. It returns both the rendered symbol and reparsed structured chord.
- The notation tests have been authored but not executed. These APIs are an initial deterministic subset, not a complete analysis engine. Key-aware spelling, full chord extensions/alterations, key transposition and modulation remain outstanding.

## 15. Diatonic seventh-chord generation

`getDiatonicSeventhChords(tonic, scaleType, direction?)` stacks the root, third, fifth and seventh from the selected scale. It classifies the interval signature rather than assuming a major-key pattern. Supported classifications are major seventh, minor seventh, dominant seventh, half-diminished seventh, diminished seventh, minor-major seventh and augmented-major seventh. Unsupported shapes fail explicitly. Coverage has been authored for all seven degrees in each supported scale context; execution remains pending.

## 16. Extended and altered chord grammar

The parser now accepts a bounded subset of common chord extensions and modifiers:

- Numbered extensions: 6, 7, 9, 11 and 13 (with implied seventh/ninth/eleventh tones for compound extensions).
- Major/minor extension families: maj7/maj9, m7/m9/m11 and dominant 7/9/11/13.
- Diminished and half-diminished seventh symbols.
- Alterations: b5, #5, b9, #9, #11 and b13.
- Added tones: add2, add4, add9, add11 and add13.
- Omissions: omit3, omit5, no3 and no5.
- Suspended extensions such as 7sus4.
- Slash bass remains separate from the root and is included in the structured result.

This is an explicit subset, not a complete universal chord-symbol grammar. Unsupported or malformed tokens throw an error. The parser preserves the original suffix for round-trip display; interval content is represented as pitch-class offsets. Enharmonic/key-aware spelling of every chord tone remains future work. Tests are authored but have not been executed.

## 17. Key transposition and explicit section modulation

The domain package now provides `transposeKey`, `transposeProgression` and `findSectionKeyChanges`.

- Key transposition shifts the tonic while retaining scale type and melodic-minor direction.
- Progression transposition applies the same integer semitone offset to the key, every chord root and each slash bass; spelling preference is shared between key and chord output.
- Section key contexts are explicit data attached to section IDs. The change detector reports adjacent sections whose tonic pitch class, scale type or melodic-minor direction differs.
- Duplicate/blank section IDs and invalid tonic spellings are rejected.
- This is metadata-based modulation tracking, not automatic harmonic modulation detection. It does not infer a new key from chord sequences.

## 18. Diatonic scale spelling

`getScale` now returns both pitch-class `notes` and letter-aware `noteNames`. The spelling algorithm advances one note letter per scale degree from the written tonic, then computes the accidental required to reach the target pitch. This preserves diatonic spelling in keys such as C♯ major (E♯ and B♯) and G♭ major (C♭), and correctly spells the raised seventh in harmonic minor and raised sixth/seventh in melodic minor. It permits up to double accidentals and fails explicitly when a spelling would exceed that bound. Pitch-class data remains unchanged for algorithms that need enharmonic equivalence.

## 19. Chord-tone spelling and bounded harmonic-function analysis

The spellChordTones(chordSymbol) API returns each chord tone's pitch class, spelled note and interval-degree intent. It preserves the written chord root and uses compound degree names for explicit alterations and extensions (for example C7b9#11 spells Db and F#; C7#9 spells D#). Implied 9ths and 11ths in 13th/11th chords retain their compound degree spelling.

The analyzeHarmonicFunction(chordSymbol, tonic, scaleType?, direction?) API classifies supported cases as diatonic, secondary dominant, borrowed (parallel natural major/minor triad or seventh-chord match), or chromatic. It recognizes a conventional secondary dominant when a major/dominant-seventh chord lies a perfect fifth above a non-tonic scale degree. It checks diatonic seventh-chord shapes before assigning other labels. A tonic dominant-seventh chord is not automatically called a secondary dominant. This is a deterministic, intentionally bounded classifier—not full functional harmony, modal interchange theory, or an automatic key estimator. Every classification retains the Roman label and a plain-language explanation.

### Harmonic classification precedence correction

The analyzer first checks exact diatonic triad and seventh-chord matches. Only chords that fail that check are considered secondary-dominant candidates. This prevents a diatonic dominant seventh such as G7 in C major from being mislabeled as V7/V. Regression cases include G7 (diatonic), D7 (V7/V), and A7 (V7/ii). Test execution remains pending.

### Chord grammar ambiguity checks

The bounded parser rejects repeated modifier tokens and enharmonically colliding alterations that would collapse to one pitch-class interval while claiming different compound degrees (for example b5 with #11, or #5 with b13). This avoids silently losing one intended spelling in the interval-set representation. These checks do not attempt to validate every theoretically possible chord spelling.

### Seventh-chord notation and borrowed harmony extension

Harmonic classification now checks parallel-mode seventh-chord shapes as well as triads, so examples such as Fm7 and Abmaj7 in C major can be identified as borrowed from the parallel minor collection. Roman and Nashville quality markers now retain seventh-chord distinctions: minor seventh, minor-major seventh, half-diminished seventh and diminished seventh no longer collapse to plain minor/diminished labels. This remains a bounded notation convention and should be reviewed against user-selectable style preferences in the eventual UI.

### Secondary leading-tone chords

The bounded harmonic analyser recognizes diminished-family triads, half-diminished sevenths and fully diminished sevenths whose root lies one semitone below a non-tonic scale degree. It labels these as `vii°/target`, `viiø7/target` or `vii°7/target` and reports the target degree. Exact diatonic matches are checked first, so the ordinary leading-tone chord in the selected key remains diatonic. This is a candidate classification based on root/quality and does not prove voice-leading or actual resolution; the UI must present it as an analytical suggestion.

### Progression-aware resolution context

`analyzeHarmonicProgression(chordSymbols, tonic, scaleType?, direction?)` annotates each chord with its existing bounded harmonic classification and checks the immediately following chord. Secondary-dominant and secondary-leading-tone candidates receive `resolved`, `notResolved` or `noFollowingChord` based on whether the next chord root equals the stated target scale degree. Other chords use `notApplicable`. This is intentionally a narrow root-target check: it does not assess inversion, voice-leading, phrase-level tonicization, deceptive-resolution interpretation or prove a modulation.

### Expanded modal interchange source collections

Borrowed-chord detection now checks tertian triad and seventh-chord matches against every other supported scale collection at the same tonic: major, natural minor, harmonic minor and melodic minor (ascending/jazz and classical descending contexts). A borrowed result exposes `borrowedFrom` and `borrowedDirection` so the UI can identify the source collection. The selected scale is excluded, and exact current-key diatonic and secondary-function matches retain precedence. This is a bounded collection match, not a complete catalogue of church modes, chromatic-mediant relationships or phrase-level modal analysis.

### Chord-only key-centre suggestions

`suggestKeyCenters(chordSymbols)` ranks up to five major/natural-minor key-centre hypotheses across all twelve tonic pitch classes. Its bounded score combines exact diatonic triad/seventh matches, tonic-chord occurrences, and adjacent dominant-to-tonic root/quality patterns; roots outside the candidate scale are penalized. The result includes per-candidate evidence counts, a coarse low/medium/high confidence label, and an explicit warning that melody, bass emphasis, phrase endings and arrangement must be checked. This is not automatic key detection or modulation detection: it does not model note durations, melody, bass lines, phrase boundaries, section changes or the full harmonic vocabulary. Short and ambiguous progressions should remain low-confidence.

### Section-aware key-centre comparison

`analyzeSectionKeyCenters(sections)` accepts ordered sections with unique IDs and chord-symbol arrays, and returns each section's chord-only key-centre ranking plus an interpretation for every adjacent boundary. It distinguishes stable leading hypotheses, sustained-change candidates (the destination remains the leading hypothesis in the next section), temporary-tonicization candidates (the source hypothesis returns in the following section), unconfirmed final-section changes, ambiguous transitions and low-evidence transitions. It does not claim confirmed modulation and does not yet analyse melody, bass-line duration, rhythmic emphasis, phrase boundaries or explicit user-confirmed key metadata. Each section needs enough harmonic evidence; low-confidence sections prevent strong boundary interpretations.


## 20. Exhaustive twelve-tonic verification suite

`packages/domain/test/exhaustive.test.mjs` adds deterministic invariants across all twelve tonic pitch classes and five supported scale contexts (major, natural minor, harmonic minor, ascending/jazz melodic minor and descending classical melodic minor). It checks scale spelling/pitch-class agreement, seven unique degrees, diatonic triad/seventh root and interval consistency, chord transposition structure and slash-bass preservation over offsets -12 through +12, and key-context transposition/round trips. These are executable tests, not claims of complete music-theory coverage. The suite must pass CI before its tracker item is considered verified.
