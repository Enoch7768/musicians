import { parseNote, type PitchClass } from "./pitch.js";

export type ChordQuality = "major" | "minor" | "diminished" | "augmented" | "sus2" | "sus4" | "power" | "dominant7" | "major7" | "minor7" | "halfDiminished7" | "diminished7" | "minorMajor7";
export type ChordAlteration = "b5" | "#5" | "b9" | "#9" | "#11" | "b13";
export interface Chord {
  readonly root: string;
  readonly rootPitchClass: PitchClass;
  readonly quality: ChordQuality;
  readonly intervals: readonly number[];
  readonly bass?: string;
  readonly bassPitchClass?: PitchClass;
  readonly suffix: string;
  readonly extensions: readonly (6 | 7 | 9 | 11 | 13)[];
  readonly alterations: readonly ChordAlteration[];
  readonly addedIntervals: readonly number[];
  readonly omittedIntervals: readonly number[];
}

const SHAPES: Readonly<Record<ChordQuality, readonly number[]>> = {
  major: [0, 4, 7], minor: [0, 3, 7], diminished: [0, 3, 6],
  augmented: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7], power: [0, 7],
  dominant7: [0, 4, 7, 10], major7: [0, 4, 7, 11], minor7: [0, 3, 7, 10],
  halfDiminished7: [0, 3, 6, 10], diminished7: [0, 3, 6, 9], minorMajor7: [0, 3, 7, 11],
};

const QUALITY_PREFIXES: ReadonlyArray<readonly [string, ChordQuality]> = [
  ["mMaj7", "minorMajor7"], ["m(maj7)", "minorMajor7"], ["ø", "halfDiminished7"],
  ["dim", "diminished"], ["°", "diminished"], ["aug", "augmented"], ["+", "augmented"],
  ["sus2", "sus2"], ["sus4", "sus4"], ["sus", "sus4"], ["5", "power"],
  ["maj", "major"], ["M", "major"], ["m", "minor"], ["min", "minor"], ["-", "minor"],
];

const EXTENSION_INTERVALS: Readonly<Record<number, number>> = {
  6: 9, 7: 10, 9: 2, 11: 5, 13: 9,
};
const ALTERATION_INTERVALS: Readonly<Record<ChordAlteration, number>> = {
  b5: 6, "#5": 8, b9: 1, "#9": 3, "#11": 6, b13: 8,
};
/**
 * Parse a deliberately bounded, explicit chord grammar.
 * Supported examples: C9, Cmaj9, Cm11, C7b5, C7#5, C7b9#11,
 * Cadd9, C6, C7sus4 and C7omit3.
 */
export function parseChord(input: string): Chord {
  const value = input.trim().replaceAll("♯", "#").replaceAll("♭", "b");
  const match = /^([A-Ga-g](?:#{1,2}|b{1,2})?)(.*?)(?:\/([A-Ga-g](?:#{1,2}|b{1,2})?))?$/.exec(value);
  if (!match) throw new Error(`Invalid chord symbol: ${input}`);
  const root = parseNote(match[1]!);
  const suffix = match[2]!;
  const bass = match[3] ? parseNote(match[3]!) : undefined;

  let quality: ChordQuality = "major";
  let rest = suffix;
  let majorExtension = false;
  for (const [prefix, candidate] of QUALITY_PREFIXES) {
    if (rest.startsWith(prefix)) {
      quality = candidate;
      majorExtension = prefix === "maj" || prefix === "M";
      rest = rest.slice(prefix.length);
      break;
    }
  }
  const extensions: Array<6 | 7 | 9 | 11 | 13> = [];
  const alterations: ChordAlteration[] = [];
  const addedIntervals: number[] = [];
  const omittedIntervals: number[] = [];
  const tokens = rest.match(/(?:add(?:2|4|9|11|13)|omit(?:3|5)|no(?:3|5)|(?:b5|#5|b9|#9|#11|b13)|(?:6|7|9|11|13)|sus(?:2|4)?)/g) ?? [];
  if (tokens.join("") !== rest) throw new Error(`Unsupported chord quality: ${suffix}`);

  for (const token of tokens) {
    if (/^(?:6|7|9|11|13)$/.test(token)) {
      const extension = Number(token) as 6 | 7 | 9 | 11 | 13;
      if (!extensions.includes(extension)) extensions.push(extension);
      continue;
    }
    if (token in ALTERATION_INTERVALS) {
      alterations.push(token as ChordAlteration);
      continue;
    }
    if (token.startsWith("add")) {
      const number = Number(token.slice(3));
      const interval = number === 2 ? 2 : number === 4 ? 5 : number === 9 ? 2 : number === 11 ? 5 : 9;
      addedIntervals.push(interval);
      continue;
    }
    if (token.startsWith("omit") || token.startsWith("no")) {
      const number = Number(token.replace("omit", "").replace("no", ""));
      omittedIntervals.push(number === 3 ? (quality === "minor" ? 3 : 4) : quality === "diminished" ? 6 : 7);
      continue;
    }
    if (token === "sus2") quality = "sus2";
    if (token === "sus4" || token === "sus") quality = "sus4";
  }

  if (quality === "minor" && extensions.includes(7) && alterations.includes("b5")) quality = "halfDiminished7";
  else if (quality === "diminished" && extensions.includes(7)) quality = "diminished7";
  else if (quality === "minor" && extensions.some((extension) => extension >= 7)) quality = "minor7";
  else if (quality === "major" && majorExtension && extensions.some((extension) => extension >= 7)) quality = "major7";
  else if (quality === "major" && extensions.includes(7)) quality = "dominant7";

  const intervals = new Set<number>(SHAPES[quality]);
  for (const extension of extensions) {
    if (extension === 6) intervals.add(9);
    else {
      // A numbered extension implies a seventh unless it is explicitly addX.
      if (quality === "major" || quality === "minor" || quality === "sus2" || quality === "sus4") intervals.add(10);
      if (extension >= 9) intervals.add(EXTENSION_INTERVALS[extension]!);
      if (extension >= 11) intervals.add(5);
      if (extension >= 13) intervals.add(9);
    }
  }
  for (const alteration of alterations) {
    const target = alteration === "b5" || alteration === "#5" ? 7 : alteration === "b9" || alteration === "#9" ? 2 : alteration === "#11" ? 5 : 9;
    intervals.delete(target);
    intervals.add(ALTERATION_INTERVALS[alteration]);
  }
  for (const interval of addedIntervals) intervals.add(interval);
  for (const interval of omittedIntervals) intervals.delete(interval);
  const sortedIntervals = [...intervals].sort((a, b) => a - b);

  return {
    root: root.spelling,
    rootPitchClass: root.pitchClass,
    quality,
    intervals: sortedIntervals,
    suffix,
    extensions,
    alterations,
    addedIntervals,
    omittedIntervals,
    ...(bass ? { bass: bass.spelling, bassPitchClass: bass.pitchClass } : {}),
  };
}

export function chordPitchClasses(chord: Chord): readonly PitchClass[] {
  return chord.intervals.map((interval) => ((chord.rootPitchClass + interval) % 12) as PitchClass);
}
