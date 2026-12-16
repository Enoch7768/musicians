import test from "node:test";
import assert from "node:assert/strict";
import {
  chordPitchClasses,
  formatPitchClass,
  getScale,
  parseChord,
  spellChordTones,
  parseNote,
  transposeNote,
  transposePitchClass,
} from "../dist/index.js";

test("all pitch classes have stable sharp and flat names", () => {
  for (let pc = 0; pc < 12; pc += 1) {
    assert.equal(parseNote(formatPitchClass(pc, "sharp")).pitchClass, pc);
    assert.equal(parseNote(formatPitchClass(pc, "flat")).pitchClass, pc);
  }
});

test("enharmonic spellings resolve to the same pitch class", () => {
  assert.equal(parseNote("C#").pitchClass, parseNote("Db").pitchClass);
  assert.equal(parseNote("F♯").pitchClass, parseNote("G♭").pitchClass);
  assert.equal(parseNote("B#").pitchClass, 0);
  assert.equal(parseNote("Cbb").pitchClass, 10);
});

test("transposition wraps in both directions and preserves selected spelling", () => {
  assert.equal(transposePitchClass(11, 2), 1);
  assert.equal(transposePitchClass(0, -1), 11);
  assert.equal(transposeNote("Bb", 2), "C");
  assert.equal(transposeNote("C", -1, "flat"), "B");
});

test("all scale variants contain seven degrees in all twelve tonics", () => {
  const variants = ["major", "naturalMinor", "harmonicMinor", "melodicMinor"];
  for (let tonic = 0; tonic < 12; tonic += 1) {
    for (const type of variants) {
      const result = getScale(formatPitchClass(tonic), type);
      assert.equal(result.notes.length, 7);
      assert.equal(result.notes[0], tonic);
      assert.equal(new Set(result.notes).size, 7);
    }
  }
});

test("classical melodic minor descends as natural minor", () => {
  assert.deepEqual(
    getScale("A", "melodicMinor", "descending").notes,
    getScale("A", "naturalMinor").notes,
  );
});

test("chord parser distinguishes qualities and slash bass notes", () => {
  assert.deepEqual(chordPitchClasses(parseChord("C")), [0, 4, 7]);
  assert.deepEqual(chordPitchClasses(parseChord("Am7")), [9, 0, 4, 7]);
  const slash = parseChord("D/F#");
  assert.equal(slash.rootPitchClass, 2);
  assert.equal(slash.bassPitchClass, 6);
  assert.equal(parseChord("Bdim7").quality, "diminished7");
  assert.equal(parseChord("Cmin7").quality, "minor7");
});

test("supported thirteenth chords parse and invalid roots fail loudly", () => {
  assert.deepEqual(
    chordPitchClasses(parseChord("C13")),
    [0, 2, 4, 5, 7, 9, 10],
  );
  assert.throws(() => parseChord("H7"), /Invalid chord symbol/);
});

test("diatonic triads derive their quality from each scale variant", async () => {
  const { getDiatonicTriads } = await import("../dist/index.js");
  assert.deepEqual(
    getDiatonicTriads("C", "major").map((chord) => chord.quality),
    ["major", "minor", "minor", "major", "major", "minor", "diminished"],
  );
  assert.deepEqual(
    getDiatonicTriads("A", "naturalMinor").map((chord) => chord.quality),
    ["minor", "diminished", "major", "minor", "minor", "major", "major"],
  );
  assert.equal(getDiatonicTriads("A", "harmonicMinor")[4].quality, "major");
});

test("extended chord symbols derive explicit seventh and extension tones", () => {
  assert.deepEqual(chordPitchClasses(parseChord("C9")), [0, 2, 4, 7, 10]);
  assert.deepEqual(chordPitchClasses(parseChord("Cmaj9")), [0, 2, 4, 7, 11]);
  assert.deepEqual(chordPitchClasses(parseChord("Cm11")), [0, 2, 3, 5, 7, 10]);
  assert.deepEqual(chordPitchClasses(parseChord("C6")), [0, 4, 7, 9]);
  assert.equal(parseChord("C9").quality, "dominant7");
  assert.equal(parseChord("Cmaj9").quality, "major7");
  assert.equal(parseChord("Cm9").quality, "minor7");
  assert.equal(parseChord("Cø7").quality, "halfDiminished7");
  assert.equal(parseChord("Cdim7").quality, "diminished7");
});

test("altered, added and omitted tones are represented without losing the chord root", () => {
  assert.deepEqual(chordPitchClasses(parseChord("C7b5")), [0, 4, 6, 10]);
  assert.deepEqual(chordPitchClasses(parseChord("C7#5")), [0, 4, 8, 10]);
  assert.deepEqual(
    chordPitchClasses(parseChord("C7b9#11")),
    [0, 1, 4, 6, 7, 10],
  );
  assert.deepEqual(chordPitchClasses(parseChord("Cadd9")), [0, 2, 4, 7]);
  assert.deepEqual(chordPitchClasses(parseChord("C7omit3")), [0, 7, 10]);
  assert.deepEqual(chordPitchClasses(parseChord("C7sus4")), [0, 5, 7, 10]);
});

test("extended slash chords retain an independent bass note", () => {
  const chord = parseChord("F#m7b5/A");
  assert.equal(chord.rootPitchClass, parseNote("F#").pitchClass);
  assert.equal(chord.bassPitchClass, parseNote("A").pitchClass);
  assert.deepEqual(chordPitchClasses(chord), [6, 9, 0, 4]);
});

test("unsupported or malformed extension tokens are rejected", () => {
  assert.throws(() => parseChord("Cmaj14"), /Unsupported chord quality/);
  assert.throws(() => parseChord("C7banana"), /Unsupported chord quality/);
});

test("scale spellings follow diatonic letter order and key signatures", () => {
  assert.deepEqual(getScale("C#", "major").noteNames, [
    "C#",
    "D#",
    "E#",
    "F#",
    "G#",
    "A#",
    "B#",
  ]);
  assert.deepEqual(getScale("Gb", "major").noteNames, [
    "Gb",
    "Ab",
    "Bb",
    "Cb",
    "Db",
    "Eb",
    "F",
  ]);
  assert.deepEqual(getScale("A", "harmonicMinor").noteNames, [
    "A",
    "B",
    "C",
    "D",
    "E",
    "F",
    "G#",
  ]);
  assert.deepEqual(getScale("A", "melodicMinor").noteNames, [
    "A",
    "B",
    "C",
    "D",
    "E",
    "F#",
    "G#",
  ]);
  assert.deepEqual(getScale("A", "melodicMinor", "descending").noteNames, [
    "A",
    "B",
    "C",
    "D",
    "E",
    "F",
    "G",
  ]);
});

test("chord tones retain diatonic and altered interval spelling", () => {
  assert.deepEqual(
    spellChordTones("F#").map((tone) => tone.note),
    ["F#", "A#", "C#"],
  );
  assert.deepEqual(
    spellChordTones("Bb7").map((tone) => tone.note),
    ["Bb", "D", "F", "Ab"],
  );
  assert.deepEqual(
    spellChordTones("C7b9#11").map((tone) => tone.note),
    ["C", "Db", "E", "F#", "G", "Bb"],
  );
  assert.deepEqual(
    spellChordTones("C7#9").find((tone) => tone.interval === 3),
    {
      interval: 3,
      pitchClass: 3,
      note: "D#",
      degree: "#9",
    },
  );
  assert.deepEqual(
    spellChordTones("C13").map((tone) => tone.note),
    ["C", "D", "E", "F", "G", "A", "Bb"],
  );
});

test("duplicate and enharmonically colliding chord modifiers are rejected", () => {
  assert.throws(() => parseChord("C7b9b9"), /Duplicate chord modifier/);
  assert.throws(
    () => parseChord("C7b5#11"),
    /Conflicting enharmonic chord alterations/,
  );
  assert.throws(
    () => parseChord("C7#5b13"),
    /Conflicting enharmonic chord alterations/,
  );
  assert.equal(parseChord("C7b9#11").quality, "dominant7");
});
