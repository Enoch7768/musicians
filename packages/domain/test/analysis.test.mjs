import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeNashvilleNumber,
  analyzeHarmonicFunction,
  analyzeRomanNumeral,
  getSolfege,
  transposeChord,
  transposeKey,
  transposeProgression,
  findSectionKeyChanges,
} from '../dist/index.js';

test('Roman numeral analysis respects major-key quality and degree', () => {
  assert.deepEqual(
    ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'].map((chord) => analyzeRomanNumeral(chord, 'C')),
    ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'],
  );
});

test('Roman analysis marks chromatic roots instead of forcing diatonic labels', () => {
  assert.equal(analyzeRomanNumeral('Eb', 'C'), '♭III');
  assert.equal(analyzeRomanNumeral('D#', 'C'), '♯II');
  assert.equal(analyzeRomanNumeral('F#7', 'C'), '♯IV7');
});

test('Nashville supports major-referential and minor-tonic conventions', () => {
  assert.equal(analyzeNashvilleNumber('Am', 'A', 'naturalMinor', 'minorTonic'), '1m');
  assert.equal(analyzeNashvilleNumber('C', 'A', 'naturalMinor', 'minorTonic'), '3');
  assert.equal(analyzeNashvilleNumber('Am', 'A', 'naturalMinor', 'majorReferential'), '6m');
});

test('fixed Do and both movable-Do minor conventions are explicit', () => {
  assert.equal(getSolfege('C', { system: 'fixedDo' }), 'Do');
  assert.equal(getSolfege('C#', { system: 'fixedDo' }), 'Di');
  assert.equal(getSolfege('A', { system: 'movableDo', tonic: 'C' }), 'La');
  assert.equal(getSolfege('A', { system: 'movableDo', tonic: 'A', scaleType: 'naturalMinor', minorConvention: 'doBased' }), 'Do');
  assert.equal(getSolfege('A', { system: 'movableDo', tonic: 'A', scaleType: 'naturalMinor', minorConvention: 'laBased' }), 'La');
});

test('chord transposition preserves quality and moves slash bass with root', () => {
  assert.equal(transposeChord('Cmaj7/E', 2).symbol, 'Dmaj7/F#');
  assert.equal(transposeChord('Bb7/D', -2, 'flat').symbol, 'Ab7/C');
  assert.equal(transposeChord('F#m7', 6, 'flat').symbol, 'Cm7');
});

test('transposition rejects non-integer semitone offsets', () => {
  assert.throws(() => transposeChord('C', 1.5), /integer/);
});


test('key transposition preserves mode and selected enharmonic preference', () => {
  assert.deepEqual(transposeKey({ tonic: 'A', scaleType: 'naturalMinor' }, 2), {
    tonic: 'B', scaleType: 'naturalMinor', semitones: 2,
  });
  assert.equal(transposeKey({ tonic: 'Bb', scaleType: 'major' }, 2).tonic, 'C');
  assert.equal(transposeKey({ tonic: 'C', scaleType: 'major' }, -1, 'flat').tonic, 'B');
});

test('progression transposition updates key, roots and slash bass together', () => {
  const result = transposeProgression(
    { tonic: 'C', scaleType: 'major' },
    ['C', 'Am', 'F', 'G/B'],
    2,
  );
  assert.equal(result.key.tonic, 'D');
  assert.deepEqual(result.chords, ['D', 'Bm', 'G', 'A/C#']);
});

test('section key changes are explicit, ordered and reject duplicate ids', () => {
  const changes = findSectionKeyChanges([
    { sectionId: 'verse', key: { tonic: 'C', scaleType: 'major' } },
    { sectionId: 'chorus', key: { tonic: 'G', scaleType: 'major' } },
    { sectionId: 'bridge', key: { tonic: 'G', scaleType: 'major' } },
    { sectionId: 'outro', key: { tonic: 'A', scaleType: 'naturalMinor' } },
  ]);
  assert.deepEqual(changes.map((change) => [change.fromSectionId, change.toSectionId]), [
    ['verse', 'chorus'], ['bridge', 'outro'],
  ]);
  assert.throws(() => findSectionKeyChanges([
    { sectionId: 'verse', key: { tonic: 'C', scaleType: 'major' } },
    { sectionId: 'verse', key: { tonic: 'D', scaleType: 'major' } },
  ]), /Duplicate section id/);
});


test("harmonic function analysis distinguishes diatonic, secondary and borrowed chords", () => {
  assert.deepEqual(analyzeHarmonicFunction("G7", "C"), {
    romanNumeral: "V7",
    classification: "diatonic",
    explanation: "The chord root and seventh-chord quality match the selected scale.",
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
  assert.equal(analyzeHarmonicFunction("Bb", "C").classification, "borrowed");
  assert.equal(analyzeHarmonicFunction("F#dim", "C").classification, "chromatic");
});
