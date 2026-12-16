import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeNashvilleNumber,
  analyzeRomanNumeral,
  getSolfege,
  transposeChord,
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
