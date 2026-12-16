import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeNashvilleNumber,
  analyzeHarmonicFunction,
  analyzeHarmonicProgression,
  suggestKeyCenters,
  analyzeRomanNumeral,
  getSolfege,
  transposeChord,
  transposeKey,
  transposeProgression,
  findSectionKeyChanges,
  analyzeSectionKeyCenters,
} from "../dist/index.js";

test("Roman numeral analysis respects major-key quality and degree", () => {
  assert.deepEqual(
    ["C", "Dm", "Em", "F", "G", "Am", "Bdim"].map((chord) =>
      analyzeRomanNumeral(chord, "C"),
    ),
    ["I", "ii", "iii", "IV", "V", "vi", "vii°"],
  );
});

test("Roman analysis marks chromatic roots instead of forcing diatonic labels", () => {
  assert.equal(analyzeRomanNumeral("Eb", "C"), "♭III");
  assert.equal(analyzeRomanNumeral("D#", "C"), "♯II");
  assert.equal(analyzeRomanNumeral("F#7", "C"), "♯IV7");
});

test("Nashville supports major-referential and minor-tonic conventions", () => {
  assert.equal(
    analyzeNashvilleNumber("Am", "A", "naturalMinor", "minorTonic"),
    "1m",
  );
  assert.equal(
    analyzeNashvilleNumber("C", "A", "naturalMinor", "minorTonic"),
    "3",
  );
  assert.equal(
    analyzeNashvilleNumber("Am", "A", "naturalMinor", "majorReferential"),
    "6m",
  );
});

test("fixed Do and both movable-Do minor conventions are explicit", () => {
  assert.equal(getSolfege("C", { system: "fixedDo" }), "Do");
  assert.equal(getSolfege("C#", { system: "fixedDo" }), "Di");
  assert.equal(getSolfege("A", { system: "movableDo", tonic: "C" }), "La");
  assert.equal(
    getSolfege("A", {
      system: "movableDo",
      tonic: "A",
      scaleType: "naturalMinor",
      minorConvention: "doBased",
    }),
    "Do",
  );
  assert.equal(
    getSolfege("A", {
      system: "movableDo",
      tonic: "A",
      scaleType: "naturalMinor",
      minorConvention: "laBased",
    }),
    "La",
  );
});

test("chord transposition preserves quality and moves slash bass with root", () => {
  assert.equal(transposeChord("Cmaj7/E", 2).symbol, "Dmaj7/F♯");
  assert.equal(transposeChord("Bb7/D", -2, "flat").symbol, "A♭7/C");
  assert.equal(transposeChord("F#m7", 6, "flat").symbol, "Cm7");
});

test("transposition rejects non-integer semitone offsets", () => {
  assert.throws(() => transposeChord("C", 1.5), /integer/);
});

test("key transposition preserves mode and selected enharmonic preference", () => {
  assert.deepEqual(transposeKey({ tonic: "A", scaleType: "naturalMinor" }, 2), {
    tonic: "B",
    scaleType: "naturalMinor",
    semitones: 2,
  });
  assert.equal(transposeKey({ tonic: "Bb", scaleType: "major" }, 2).tonic, "C");
  assert.equal(
    transposeKey({ tonic: "C", scaleType: "major" }, -1, "flat").tonic,
    "B",
  );
});

test("progression transposition updates key, roots and slash bass together", () => {
  const result = transposeProgression(
    { tonic: "C", scaleType: "major" },
    ["C", "Am", "F", "G/B"],
    2,
  );
  assert.equal(result.key.tonic, "D");
  assert.deepEqual(result.chords, ["D", "Bm", "G", "A/C♯"]);
});

test("section key changes are explicit, ordered and reject duplicate ids", () => {
  const changes = findSectionKeyChanges([
    { sectionId: "verse", key: { tonic: "C", scaleType: "major" } },
    { sectionId: "chorus", key: { tonic: "G", scaleType: "major" } },
    { sectionId: "bridge", key: { tonic: "G", scaleType: "major" } },
    { sectionId: "outro", key: { tonic: "A", scaleType: "naturalMinor" } },
  ]);
  assert.deepEqual(
    changes.map((change) => [change.fromSectionId, change.toSectionId]),
    [
      ["verse", "chorus"],
      ["bridge", "outro"],
    ],
  );
  assert.throws(
    () =>
      findSectionKeyChanges([
        { sectionId: "verse", key: { tonic: "C", scaleType: "major" } },
        { sectionId: "verse", key: { tonic: "D", scaleType: "major" } },
      ]),
    /Duplicate section id/,
  );
});

test("harmonic function analysis distinguishes diatonic, secondary and borrowed chords", () => {
  assert.deepEqual(analyzeHarmonicFunction("G7", "C"), {
    romanNumeral: "V7",
    classification: "diatonic",
    explanation:
      "The chord root and seventh-chord quality match the selected scale.",
  });
  assert.equal(analyzeHarmonicFunction("G", "C").classification, "diatonic");
  assert.deepEqual(analyzeHarmonicFunction("D7", "C"), {
    romanNumeral: "V7/V",
    classification: "secondaryDominant",
    targetDegree: 5,
    explanation: "The chord is a perfect fifth above scale degree 5.",
  });
  assert.equal(analyzeHarmonicFunction("A7", "C").romanNumeral, "V7/II");
  assert.equal(analyzeHarmonicFunction("C7", "C").classification, "chromatic");
  assert.equal(analyzeHarmonicFunction("Fm", "C").classification, "borrowed");
  assert.deepEqual(analyzeHarmonicFunction("Fm7", "C"), {
    romanNumeral: "iv7",
    classification: "borrowed",
    targetDegree: 4,
    borrowedFrom: "naturalMinor",
    borrowedDirection: "ascending",
    explanation:
      "The chord matches the seventh-chord on degree 4 of the parallel natural minor collection.",
  });
  assert.equal(
    analyzeHarmonicFunction("Abmaj7", "C").classification,
    "borrowed",
  );
  const harmonicMinorBorrowing = analyzeHarmonicFunction("Eb+", "C");
  assert.equal(harmonicMinorBorrowing.classification, "borrowed");
  assert.equal(harmonicMinorBorrowing.borrowedFrom, "harmonicMinor");
  assert.equal(harmonicMinorBorrowing.targetDegree, 3);
  assert.equal(analyzeRomanNumeral("Am7", "C"), "vi7");
  assert.equal(analyzeRomanNumeral("Bm7b5", "C"), "viiø7");
  assert.equal(analyzeNashvilleNumber("Am7", "C"), "6m7");
  assert.equal(analyzeRomanNumeral("AmMaj7", "C"), "viMaj7");
  assert.equal(analyzeRomanNumeral("Bdim7", "C"), "vii°7");
  assert.equal(analyzeRomanNumeral("Bm7b5", "C"), "viiø7");
  assert.equal(analyzeNashvilleNumber("Bm7b5", "C"), "7ø7");
  assert.equal(analyzeHarmonicFunction("Bb", "C").classification, "borrowed");
  assert.deepEqual(analyzeHarmonicFunction("F#dim", "C"), {
    romanNumeral: "vii°/V",
    classification: "secondaryLeadingTone",
    targetDegree: 5,
    explanation:
      "The diminished-family chord root is a semitone below scale degree 5.",
  });
  assert.equal(analyzeHarmonicFunction("F#dim7", "C").romanNumeral, "vii°7/V");
  assert.equal(analyzeHarmonicFunction("F#m7b5", "C").romanNumeral, "viiø7/V");
  assert.equal(analyzeHarmonicFunction("Bdim", "C").classification, "diatonic");
  assert.equal(
    analyzeHarmonicFunction("Bdim7", "C").classification,
    "borrowed",
  );
  assert.equal(
    analyzeHarmonicFunction("Bdim7", "C").borrowedFrom,
    "harmonicMinor",
  );
  assert.equal(analyzeHarmonicFunction("Bdim7", "C").targetDegree, 7);
});

test("transposition round-trips preserve chord structure across all twelve offsets", () => {
  for (let semitones = -12; semitones <= 12; semitones += 1) {
    const shifted = transposeChord("Cmaj7/E", semitones);
    const restored = transposeChord(shifted.symbol, -semitones);
    assert.equal(
      restored.chord.rootPitchClass,
      0,
      `root at offset ${semitones}`,
    );
    assert.equal(
      restored.chord.bassPitchClass,
      4,
      `bass at offset ${semitones}`,
    );
    assert.deepEqual(
      restored.chord.intervals,
      [0, 4, 7, 11],
      `shape at offset ${semitones}`,
    );
  }
});

test("key transposition round-trips preserve all supported scale contexts", () => {
  const contexts = [
    { tonic: "C", scaleType: "major" },
    { tonic: "A", scaleType: "naturalMinor" },
    { tonic: "A", scaleType: "harmonicMinor" },
    { tonic: "A", scaleType: "melodicMinor", direction: "descending" },
  ];
  for (const context of contexts) {
    for (let semitones = -12; semitones <= 12; semitones += 1) {
      const shifted = transposeKey(context, semitones);
      const restored = transposeKey(shifted, -semitones);
      assert.equal(
        restored.tonic,
        context.tonic,
        `tonic at offset ${semitones}`,
      );
      assert.equal(restored.scaleType, context.scaleType);
      assert.equal(
        restored.direction ?? "ascending",
        context.direction ?? "ascending",
      );
    }
  }
});

test("progression analysis checks whether secondary-function candidates reach their target", () => {
  const dominant = analyzeHarmonicProgression(["D7", "G"], "C");
  assert.equal(dominant[0].analysis.romanNumeral, "V7/V");
  assert.equal(dominant[0].resolutionToNext, "resolved");

  const deceptive = analyzeHarmonicProgression(["D7", "Am"], "C");
  assert.equal(deceptive[0].resolutionToNext, "notResolved");

  const leadingTone = analyzeHarmonicProgression(["F#dim7", "G"], "C");
  assert.equal(leadingTone[0].analysis.romanNumeral, "vii°7/V");
  assert.equal(leadingTone[0].resolutionToNext, "resolved");

  const finalCandidate = analyzeHarmonicProgression(["D7"], "C");
  assert.equal(finalCandidate[0].resolutionToNext, "noFollowingChord");

  const ordinary = analyzeHarmonicProgression(["G7", "C"], "C");
  assert.equal(ordinary[0].resolutionToNext, "notApplicable");
});

test("key-centre suggestions rank a clear major tonic and expose competing candidates", () => {
  const result = suggestKeyCenters(["C", "F", "G7", "C"]);
  assert.equal(result.candidates[0].tonic, "C");
  assert.equal(result.candidates[0].scaleType, "major");
  assert.equal(result.candidates[0].dominantResolutions, 1);
  assert.ok(result.candidates.length <= 5);
  assert.match(result.explanation, /melody, bass emphasis/);
});

test("key-centre suggestions identify a minor tonic with a dominant cadence", () => {
  const result = suggestKeyCenters(["Am", "Dm", "E7", "Am"]);
  assert.equal(result.candidates[0].tonic, "A");
  assert.equal(result.candidates[0].scaleType, "naturalMinor");
  assert.equal(result.candidates[0].dominantResolutions, 1);
});

test("key-centre suggestions reject empty input and lower confidence for short progressions", () => {
  assert.throws(() => suggestKeyCenters([]), /at least one chord/);
  const result = suggestKeyCenters(["C", "G"]);
  assert.equal(result.confidence, "low");
});

test("section key-centre analysis distinguishes stable sections and sustained changes", () => {
  const result = analyzeSectionKeyCenters([
    { sectionId: "verse-1", chords: ["C", "F", "G7", "C"] },
    { sectionId: "chorus-1", chords: ["D", "G", "A7", "D"] },
    { sectionId: "verse-2", chords: ["D", "G", "A7", "D"] },
  ]);
  assert.equal(result.boundaries[0].interpretation, "sustainedChangeCandidate");
  assert.equal(result.boundaries[0].from.tonic, "C");
  assert.equal(result.boundaries[0].to.tonic, "D");
  assert.equal(result.boundaries[1].interpretation, "stable");
});

test("section key-centre analysis labels a one-section excursion as temporary tonicization candidate", () => {
  const result = analyzeSectionKeyCenters([
    { sectionId: "verse", chords: ["C", "F", "G7", "C"] },
    { sectionId: "bridge", chords: ["D", "G", "A7", "D"] },
    { sectionId: "final-chorus", chords: ["C", "F", "G7", "C"] },
  ]);
  assert.equal(
    result.boundaries[0].interpretation,
    "temporaryTonicizationCandidate",
  );
  assert.equal(
    result.boundaries[1].interpretation,
    "possibleChangeNeedsConfirmation",
  );
});

test("section key-centre analysis avoids strong claims for a final unconfirmed destination", () => {
  const result = analyzeSectionKeyCenters([
    { sectionId: "verse", chords: ["C", "F", "G7", "C"] },
    { sectionId: "outro", chords: ["D", "G", "A7", "D"] },
  ]);
  assert.equal(
    result.boundaries[0].interpretation,
    "possibleChangeNeedsConfirmation",
  );
});

test("section key-centre analysis validates section identifiers and non-empty chord data", () => {
  assert.throws(
    () =>
      analyzeSectionKeyCenters([
        { sectionId: "verse", chords: ["C", "G"] },
        { sectionId: "verse", chords: ["D", "A"] },
      ]),
    /Duplicate section id/,
  );
  assert.throws(
    () => analyzeSectionKeyCenters([{ sectionId: " ", chords: ["C", "G"] }]),
    /non-empty sectionId/,
  );
  assert.throws(
    () => analyzeSectionKeyCenters([{ sectionId: "empty", chords: [] }]),
    /at least one chord/,
  );
});
