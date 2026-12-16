import { formatPitchClass, parseNote, type PitchClass } from "./pitch.js";

export type ScaleType = "major" | "naturalMinor" | "harmonicMinor" | "melodicMinor";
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
}

export function getScale(
  tonic: string,
  type: ScaleType,
  direction: MelodicMinorDirection = "ascending",
): ScaleResult {
  const root = parseNote(tonic);
  const intervals = type === "melodicMinor" && direction === "descending"
    ? SCALE_INTERVALS.naturalMinor
    : SCALE_INTERVALS[type];
  const notes = intervals.map((interval) => ((root.pitchClass + interval) % 12) as PitchClass);
  return {
    tonic: root.spelling,
    tonicPitchClass: root.pitchClass,
    type,
    direction,
    notes,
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
    if (!quality) throw new Error(`Unsupported diatonic triad shape at degree ${index + 1}: ${shape}`);
    return {
      degree: index + 1,
      root: formatPitchClass(rootPitchClass),
      rootPitchClass,
      quality,
      intervals: [0, thirdInterval, fifthInterval],
    };
  });
}
