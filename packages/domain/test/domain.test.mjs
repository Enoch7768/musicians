import test from "node:test";
import assert from "node:assert/strict";
import { PROJECT_NAME, getDiatonicSeventhChords } from "../dist/index.js";

test("domain package exposes its stable project identity", () => {
  assert.equal(PROJECT_NAME, "Musician's Notebook");
});

test("diatonic seventh chords are derived for every supported scale context", () => {
  const expected = {
    major: [
      "major7",
      "minor7",
      "minor7",
      "major7",
      "dominant7",
      "minor7",
      "halfDiminished7",
    ],
    naturalMinor: [
      "minor7",
      "halfDiminished7",
      "major7",
      "minor7",
      "minor7",
      "major7",
      "dominant7",
    ],
    harmonicMinor: [
      "minorMajor7",
      "halfDiminished7",
      "augmentedMajor7",
      "minor7",
      "dominant7",
      "major7",
      "diminished7",
    ],
    melodicMinor: [
      "minorMajor7",
      "minor7",
      "augmentedMajor7",
      "dominant7",
      "dominant7",
      "halfDiminished7",
      "halfDiminished7",
    ],
  };
  for (const [scale, qualities] of Object.entries(expected)) {
    assert.deepEqual(
      getDiatonicSeventhChords("C", scale).map((chord) => chord.quality),
      qualities,
    );
  }
});
