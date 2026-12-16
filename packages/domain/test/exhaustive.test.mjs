import test from "node:test";
import assert from "node:assert/strict";
import {
  getScale,
  getDiatonicTriads,
  getDiatonicSeventhChords,
  parseNote,
  parseChord,
  transposeChord,
  transposeKey,
} from "../dist/index.js";

const TONICS = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];
const SCALE_CONTEXTS = [
  ["major", "ascending"],
  ["naturalMinor", "ascending"],
  ["harmonicMinor", "ascending"],
  ["melodicMinor", "ascending"],
  ["melodicMinor", "descending"],
];

test("all supported scale contexts are complete and correctly spelled in all twelve tonics", () => {
  for (const tonic of TONICS) {
    for (const [scaleType, direction] of SCALE_CONTEXTS) {
      const scale = getScale(tonic, scaleType, direction);
      assert.equal(
        scale.notes.length,
        7,
        `${tonic} ${scaleType} has seven notes`,
      );
      assert.equal(
        new Set(scale.notes).size,
        7,
        `${tonic} ${scaleType} has seven unique pitch classes`,
      );
      assert.equal(scale.noteNames.length, 7);
      assert.deepEqual(
        scale.noteNames.map((note) => parseNote(note).pitchClass),
        scale.notes,
        `${tonic} ${scaleType} note spelling matches pitch classes`,
      );
      assert.equal(scale.tonicPitchClass, parseNote(tonic).pitchClass);
    }
  }
});

test("every supported tonic and scale context produces seven internally consistent diatonic triads and sevenths", () => {
  for (const tonic of TONICS) {
    for (const [scaleType, direction] of SCALE_CONTEXTS) {
      const scale = getScale(tonic, scaleType, direction);
      const triads = getDiatonicTriads(tonic, scaleType, direction);
      const sevenths = getDiatonicSeventhChords(tonic, scaleType, direction);

      assert.equal(triads.length, 7);
      assert.equal(sevenths.length, 7);
      for (let degree = 0; degree < 7; degree += 1) {
        assert.equal(triads[degree].degree, degree + 1);
        assert.equal(sevenths[degree].degree, degree + 1);
        assert.equal(triads[degree].rootPitchClass, scale.notes[degree]);
        assert.equal(sevenths[degree].rootPitchClass, scale.notes[degree]);
        assert.equal(triads[degree].intervals[0], 0);
        assert.equal(sevenths[degree].intervals[0], 0);
        assert.equal(triads[degree].intervals.length, 3);
        assert.equal(sevenths[degree].intervals.length, 4);
        assert.ok(
          triads[degree].intervals.every(
            (value, i, all) => i === 0 || value > all[i - 1],
          ),
        );
        assert.ok(
          sevenths[degree].intervals.every(
            (value, i, all) => i === 0 || value > all[i - 1],
          ),
        );
      }
    }
  }
});

test("chord transposition preserves structure and root/bass interval over every semitone offset", () => {
  const fixtures = [
    "Cmaj7/E",
    "F#m7/C#",
    "Bb7/D",
    "G7b9/D",
    "Cadd9/E",
    "Ddim7/F",
    "Eb+",
    "AmMaj7",
  ];

  for (const symbol of fixtures) {
    const original = parseChord(symbol);
    for (let semitones = -12; semitones <= 12; semitones += 1) {
      const shifted = transposeChord(symbol, semitones);
      assert.equal(
        shifted.chord.rootPitchClass,
        (original.rootPitchClass + semitones + 120) % 12,
        `${symbol} root at ${semitones}`,
      );
      assert.deepEqual(
        shifted.chord.intervals,
        original.intervals,
        `${symbol} interval structure at ${semitones}`,
      );
      if (original.bassPitchClass === undefined) {
        assert.equal(shifted.chord.bassPitchClass, undefined);
      } else {
        assert.equal(
          shifted.chord.bassPitchClass,
          (original.bassPitchClass + semitones + 120) % 12,
          `${symbol} slash bass at ${semitones}`,
        );
      }
      const restored = transposeChord(shifted.symbol, -semitones);
      assert.equal(restored.chord.rootPitchClass, original.rootPitchClass);
      assert.equal(restored.chord.bassPitchClass, original.bassPitchClass);
      assert.deepEqual(restored.chord.intervals, original.intervals);
    }
  }
});

test("key transposition preserves scale context across all tonics and semitone offsets", () => {
  for (const tonic of TONICS) {
    for (const [scaleType, direction] of SCALE_CONTEXTS) {
      const original = { tonic, scaleType, direction };
      for (let semitones = -12; semitones <= 12; semitones += 1) {
        const shifted = transposeKey(original, semitones);
        const shiftedScale = getScale(
          shifted.tonic,
          shifted.scaleType,
          shifted.direction,
        );
        assert.equal(
          shiftedScale.tonicPitchClass,
          (parseNote(tonic).pitchClass + semitones + 120) % 12,
        );
        assert.equal(shifted.scaleType, scaleType);
        assert.equal(shifted.direction, direction);
        const restored = transposeKey(shifted, -semitones);
        assert.equal(
          parseNote(restored.tonic).pitchClass,
          parseNote(tonic).pitchClass,
        );
        assert.equal(restored.scaleType, scaleType);
        assert.equal(restored.direction, direction);
      }
    }
  }
});
