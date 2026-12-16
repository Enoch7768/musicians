import { formatPitchClass, parseNote, type PitchClass } from "./pitch.js";

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const NATURAL_PITCH: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function spellScaleDegrees(
  tonic: string,
  intervals: readonly number[],
): readonly string[] {
  const root = parseNote(tonic);
  const start = LETTERS.indexOf(root.letter as (typeof LETTERS)[number]);
  return intervals.map((interval, degree) => {
    const letter = LETTERS[(start + degree) % 7]!;
    const target = (root.pitchClass + interval) % 12;
    const natural = NATURAL_PITCH[letter]!;
    let accidental = (target - natural + 12) % 12;
    if (accidental > 6) accidental -= 12;
    if (accidental > 2 || accidental < -2) {
      throw new Error(
        `Cannot spell scale degree ${degree + 1} of ${tonic} with at most double accidentals`,
      );
    }
    return (
      letter +
      (accidental > 0 ? "#".repeat(accidental) : "b".repeat(-accidental))
    );
  });
}

export type ScaleType =
  "major" | "naturalMinor" | "harmonicMinor" | "melodicMinor";
export type MelodicMinorDirection = "ascending" | "descending" | "jazz";

export const SCALE_INTERVALS: Readonly<Record<ScaleType, readonly number[]>> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  melodicMinor: [0, 2, 3, 5, 7, 9, 11],
};

export interface ScaleResult {
  readonly tonic: string;
  readonly tonicPitchClass: PitchClass;
  readonly type: ScaleType;
  readonly direction: MelodicMinorDirection;
  readonly notes: readonly PitchClass[];
  readonly noteNames: readonly string[];
}

export function getScale(
  tonic: string,
  type: ScaleType,
  direction: MelodicMinorDirection = "ascending",
): ScaleResult {
  const root = parseNote(tonic);
  const intervals =
    type === "melodicMinor" && direction === "descending"
      ? SCALE_INTERVALS.naturalMinor
      : SCALE_INTERVALS[type];
  const notes = intervals.map(
    (interval) => ((root.pitchClass + interval) % 12) as PitchClass,
  );
  return {
    tonic: root.spelling,
    tonicPitchClass: root.pitchClass,
    type,
    direction,
    notes,
    noteNames: spellScaleDegrees(root.spelling, intervals),
  };
}

export type TriadQuality = "major" | "minor" | "diminished" | "augmented";

export interface DiatonicTriad {
  readonly degree: number;
  readonly root: string;
  readonly rootPitchClass: PitchClass;
  readonly quality: TriadQuality;
  readonly intervals: readonly [number, number, number];
}

/** Build stacked-third triads directly from the selected seven-note scale. */
export function getDiatonicTriads(
  tonic: string,
  type: ScaleType,
  direction: MelodicMinorDirection = "ascending",
): readonly DiatonicTriad[] {
  const scale = getScale(tonic, type, direction);
  return scale.notes.map((rootPitchClass, index) => {
    const third = scale.notes[(index + 2) % 7]!;
    const fifth = scale.notes[(index + 4) % 7]!;
    const thirdInterval = (third - rootPitchClass + 12) % 12;
    const fifthInterval = (fifth - rootPitchClass + 12) % 12;
    const shape = `${thirdInterval},${fifthInterval}`;
    const qualityByShape: Readonly<Record<string, TriadQuality>> = {
      "4,7": "major",
      "3,7": "minor",
      "3,6": "diminished",
      "4,8": "augmented",
    };
    const quality = qualityByShape[shape];
    if (!quality)
      throw new Error(
        `Unsupported diatonic triad shape at degree ${index + 1}: ${shape}`,
      );
    return {
      degree: index + 1,
      root: formatPitchClass(rootPitchClass),
      rootPitchClass,
      quality,
      intervals: [0, thirdInterval, fifthInterval],
    };
  });
}

export type SeventhChordQuality =
  | "major7"
  | "minor7"
  | "dominant7"
  | "halfDiminished7"
  | "diminished7"
  | "minorMajor7"
  | "augmentedMajor7";

export interface DiatonicSeventhChord {
  readonly degree: number;
  readonly root: string;
  readonly rootPitchClass: PitchClass;
  readonly quality: SeventhChordQuality;
  readonly intervals: readonly [number, number, number, number];
}

const SEVENTH_QUALITY_BY_SHAPE: Readonly<Record<string, SeventhChordQuality>> =
  {
    "4,7,11": "major7",
    "3,7,10": "minor7",
    "4,7,10": "dominant7",
    "3,6,10": "halfDiminished7",
    "3,6,9": "diminished7",
    "3,7,11": "minorMajor7",
    "4,8,11": "augmentedMajor7",
  };

/** Build diatonic seventh chords by stacking scale thirds, not by assuming major-key formulas. */
export function getDiatonicSeventhChords(
  tonic: string,
  type: ScaleType,
  direction: MelodicMinorDirection = "ascending",
): readonly DiatonicSeventhChord[] {
  const scale = getScale(tonic, type, direction);
  return scale.notes.map((rootPitchClass, index) => {
    const third = scale.notes[(index + 2) % 7]!;
    const fifth = scale.notes[(index + 4) % 7]!;
    const seventh = scale.notes[(index + 6) % 7]!;
    const thirdInterval = (third - rootPitchClass + 12) % 12;
    const fifthInterval = (fifth - rootPitchClass + 12) % 12;
    const seventhInterval = (seventh - rootPitchClass + 12) % 12;
    const shape = `${thirdInterval},${fifthInterval},${seventhInterval}`;
    const quality = SEVENTH_QUALITY_BY_SHAPE[shape];
    if (!quality)
      throw new Error(
        `Unsupported diatonic seventh-chord shape at degree ${index + 1}: ${shape}`,
      );
    return {
      degree: index + 1,
      root: formatPitchClass(rootPitchClass),
      rootPitchClass,
      quality,
      intervals: [0, thirdInterval, fifthInterval, seventhInterval],
    };
  });
}
