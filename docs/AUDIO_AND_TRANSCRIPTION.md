# Audio Analysis and Transcription

## 1. Product promise

Audio analysis assists musicians; it does not guarantee perfect transcription. The app must distinguish:

- Speech/lyric transcription.
- Sung-word alignment.
- Musical pitch and note analysis.
- Chord hypothesis generation.
- Chord-onset estimation.
- Key and tempo estimation.
- Arrangement/version identification.

These are separate problems and must not be collapsed into one "AI transcription" call.

## 2. Processing modes

### Local-only mode

- File validation and metadata.
- Waveform and playback.
- Pitch/onset/tempo analysis.
- Chord hypotheses where implemented.
- No network upload.

### Groq-assisted mode

- Explicitly disclose that the selected audio/transcript payload is sent to Groq.
- Select an available transcription model based on current provider docs and account access.
- Request verbose timestamp output where supported.
- Treat timestamps as speech estimates, not final sung-syllable or chord boundaries.
- Validate response schema and preserve provider/model metadata.
- Do not send audio automatically in the background.

## 3. Pipeline

1. User selects a file.
2. Validate size, duration, container, codec and decode support.
3. Inspect channels/sample rate and preserve original.
4. Generate a local waveform and analysis representation.
5. Extract pitch, chroma/harmonic features, onset candidates and tempo estimates.
6. Generate chord candidates over musical windows; preserve alternatives.
7. If enabled, submit transcription to Groq with user consent.
8. Align transcript words to audio; account for sung phonemes, melisma, repeated lyrics and instrumental gaps.
9. Align chord hypotheses independently to audio and beat grid.
10. Merge results into a reviewable timeline with provenance and confidence.
11. User corrects words, chords, boundaries and section labels.
12. Save accepted data locally.

## 4. Chord recognition

Chord recognition must use an actual audio-analysis/model pipeline. An LLM may explain or help structure results but must not fabricate chord labels from lyrics or song title.

Challenges include:

- Bass note and inversion ambiguity.
- Distorted guitar harmonics.
- Dense arrangements and overlapping instruments.
- Alternate tunings and capo.
- Non-chord tones and passing notes.
- Live variations, detuning and transposition.
- Ambiguous harmony with multiple valid analyses.

Represent multiple candidates when evidence is ambiguous. Include time ranges, confidence calibration, and an "unknown/needs review" outcome.

## 5. Lyric synchronization

Word-level timestamps are an initial alignment aid only. Singing differs from speech:

- One syllable may span multiple notes.
- A word may be melismatic.
- Words can overlap accompaniment and reverberation.
- Repeated chorus lines can confuse alignment.
- Instrumental breaks contain no lyric tokens.

Provide waveform playback, line/word correction, manual timing handles and a moving playback cursor. Chord events need independent onset estimates. Do not claim that chord changes align exactly to word boundaries.

## 6. Groq reliability and rate limits

The adapter must:

- Read rate-limit and retry metadata from responses when available.
- Handle HTTP 429 without tight retry loops.
- Honor Retry-After/reset information where present.
- Use exponential backoff with jitter for transient failures.
- Limit concurrency and queue jobs.
- Support cancellation and resumable job state.
- Avoid duplicate work through content/configuration-aware cache keys.
- Chunk only where model/API limits and audio semantics permit; preserve overlap and reconcile boundaries.
- Surface quota exhaustion separately from invalid credentials, unsupported formats and network errors.
- Never silently switch to an unapproved model or provider.

Provider model IDs, accepted formats, maximum file sizes, duration constraints, timestamp options, pricing and rate limits change. Verify them against current official Groq documentation during implementation and release; do not hard-code assumptions from this document.

## 7. Accuracy evaluation

Build a consented, licensed test corpus covering:

- Solo voice, choir, acoustic guitar, electric guitar, piano, bass and full band.
- Studio and live recordings.
- Multiple genres and languages relevant to intended users.
- Major/minor, modal, chromatic and modulating songs.
- Clean and noisy recordings.

Measure separately:

- Word error rate for lyrics.
- Timestamp error for words and chord onsets.
- Chord frame/segment accuracy.
- Root and bass-note accuracy.
- Key accuracy.
- Tempo error.
- Confidence calibration and abstention quality.

Publish the corpus composition and limitations. Do not optimize only for a few familiar songs.

## 8. Copyright and privacy

Users must have rights to process audio they upload. Do not ship copyrighted training/test audio or lyric corpora without appropriate permission. Do not scrape chart websites in violation of terms. Make provider data handling visible before upload. Local-only mode must remain available.
