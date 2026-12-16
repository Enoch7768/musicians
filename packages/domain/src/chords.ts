import { parseNote, type PitchClass } from "./pitch.js";

export type ChordQuality = "major" | "minor" | "diminished" | "augmented" | "sus2" | "sus4" | "power" | "dominant7" | "major7" | "minor7" | "halfDiminished7" | "diminished7" | "minorMajor7";
export interface Chord {
  readonly root: string;
  readonly rootPitchClass: PitchClass;
  readonly quality: ChordQuality;
  readonly intervals: readonly number[];
  readonly bass?: string;
  readonly bassPitchClass?: PitchClass;
  readonly suffix: string;
}

const SHAPES: Readonly<Record<ChordQuality, readonly number[]>> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  power: [0, 7],
  dominant7: [0, 4, 7, 10],
  major7: [0, 4, 7, 11],
  minor7: [0, 3, 7, 10],
  halfDiminished7: [0, 3, 6, 10],
  diminished7: [0, 3, 6, 9],
  minorMajor7: [0, 3, 7, 11],
};

const SUFFIXES: ReadonlyArray<readonly [string, ChordQuality]> = [
  ["mMaj7", "minorMajor7"], ["m(maj7)", "minorMajor7"], ["ø7", "halfDiminished7"],
  ["dim7", "diminished7"], ["maj7", "major7"], ["M7", "major7"],
  ["m7", "minor7"], ["min7", "minor7"], ["-7", "minor7"], ["7", "dominant7"],
  ["dim", "diminished"], ["°", "diminished"], ["aug", "augmented"], ["+", "augmented"],
  ["sus2", "sus2"], ["sus4", "sus4"], ["sus", "sus4"], ["5", "power"],
  ["m", "minor"], ["min", "minor"], ["-", "minor"],
];

export function parseChord(input: string): Chord {
  const value = input.trim().replaceAll("♯", "#").replaceAll("♭", "b");
  const match = /^([A-Ga-g](?:#{1,2}|b{1,2})?)(.*?)(?:\/([A-Ga-g](?:#{1,2}|b{1,2})?))?$/.exec(value);
  if (!match) throw new Error(`Invalid chord symbol: ${input}`);
  const root = parseNote(match[1]!);
  const suffix = match[2]!;
  const bass = match[3] ? parseNote(match[3]!) : undefined;
  let quality: ChordQuality = "major";
  let recognized = suffix === "";
  for (const [candidate, candidateQuality] of SUFFIXES) {
    if (suffix === candidate) {
      quality = candidateQuality;
      recognized = true;
      break;
    }
  }
  if (!recognized) throw new Error(`Unsupported chord quality: ${suffix}`);
  const result: Chord = {
    root: root.spelling,
    rootPitchClass: root.pitchClass,
    quality,
    intervals: SHAPES[quality],
    suffix,
    ...(bass ? { bass: bass.spelling, bassPitchClass: bass.pitchClass } : {}),
  };
  return result;
}

export function chordPitchClasses(chord: Chord): readonly PitchClass[] {
  return chord.intervals.map((interval) => ((chord.rootPitchClass + interval) % 12) as PitchClass);
}
