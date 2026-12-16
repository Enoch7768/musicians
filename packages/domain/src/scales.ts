import { parseNote, type PitchClass } from "./pitch.js";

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
