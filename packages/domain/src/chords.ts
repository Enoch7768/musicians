import { parseNote, type PitchClass } from "./pitch.js";

export type ChordQuality =
  | "major"
  | "minor"
  | "diminished"
  | "augmented"
  | "sus2"
  | "sus4"
  | "power"
  | "dominant7"
  | "major7"
  | "minor7"
  | "halfDiminished7"
  | "diminished7"
  | "minorMajor7";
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

const QUALITY_PREFIXES: ReadonlyArray<readonly [string, ChordQuality]> = [
  ["mMaj7", "minorMajor7"],
  ["m(maj7)", "minorMajor7"],
  ["ø", "halfDiminished7"],
  ["dim", "diminished"],
  ["°", "diminished"],
  ["aug", "augmented"],
  ["+", "augmented"],
  ["sus2", "sus2"],
  ["sus4", "sus4"],
  ["sus", "sus4"],
  ["5", "power"],
  ["maj", "major"],
  ["M", "major"],
  ["min", "minor"],
  ["m", "minor"],
  ["-", "minor"],
];

const EXTENSION_INTERVALS: Readonly<Record<number, number>> = {
  6: 9,
  7: 10,
  9: 2,
  11: 5,
  13: 9,
};
const ALTERATION_INTERVALS: Readonly<Record<ChordAlteration, number>> = {
  b5: 6,
  "#5": 8,
  b9: 1,
  "#9": 3,
  "#11": 6,
  b13: 8,
};
/**
 * Parse a deliberately bounded, explicit chord grammar.
 * Supported examples: C9, Cmaj9, Cm11, C7b5, C7#5, C7b9#11,
 * Cadd9, C6, C7sus4 and C7omit3.
 */
export function parseChord(input: string): Chord {
  const value = input.trim().replaceAll("♯", "#").replaceAll("♭", "b");
  const match =
    /^([A-Ga-g](?:#{1,2}|b{1,2})?)(.*?)(?:\/([A-Ga-g](?:#{1,2}|b{1,2})?))?$/.exec(
      value,
    );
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
  const tokens =
    rest.match(
      /(?:add(?:2|4|9|11|13)|omit(?:3|5)|no(?:3|5)|(?:b5|#5|b9|#9|#11|b13)|(?:6|7|9|11|13)|sus(?:2|4)?)/g,
    ) ?? [];
  if (tokens.join("") !== rest)
    throw new Error(`Unsupported chord quality: ${suffix}`);

  if (new Set(tokens).size !== tokens.length) {
    throw new Error(`Duplicate chord modifier: ${suffix}`);
  }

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
      const interval =
        number === 2
          ? 2
          : number === 4
            ? 5
            : number === 9
              ? 2
              : number === 11
                ? 5
                : 9;
      addedIntervals.push(interval);
      continue;
    }
    if (token.startsWith("omit") || token.startsWith("no")) {
      const number = Number(token.replace("omit", "").replace("no", ""));
      omittedIntervals.push(
        number === 3
          ? quality === "minor"
            ? 3
            : 4
          : quality === "diminished"
            ? 6
            : 7,
      );
      continue;
    }
    if (token === "sus2") quality = "sus2";
    if (token === "sus4" || token === "sus") quality = "sus4";
  }

  const alteredPitchClasses = alterations.map(
    (alteration) => ALTERATION_INTERVALS[alteration],
  );
  if (new Set(alteredPitchClasses).size !== alteredPitchClasses.length) {
    throw new Error(`Conflicting enharmonic chord alterations: ${suffix}`);
  }

  if (
    quality === "minor" &&
    extensions.includes(7) &&
    alterations.includes("b5")
  )
    quality = "halfDiminished7";
  else if (quality === "diminished" && extensions.includes(7))
    quality = "diminished7";
  else if (
    quality === "minor" &&
    extensions.some((extension) => extension >= 7)
  )
    quality = "minor7";
  else if (
    quality === "major" &&
    majorExtension &&
    extensions.some((extension) => extension >= 7)
  )
    quality = "major7";
  else if (
    quality === "major" &&
    extensions.some((extension) => extension >= 7)
  )
    quality = "dominant7";

  const intervals = new Set<number>(SHAPES[quality]);
  for (const extension of extensions) {
    if (extension === 6) intervals.add(9);
    else {
      // A numbered extension implies a seventh unless it is explicitly addX.
      if (
        quality === "major" ||
        quality === "minor" ||
        quality === "sus2" ||
        quality === "sus4"
      )
        intervals.add(10);
      // Compound extensions stack: 13 implies 9, 11 and 13;
      // 11 implies 9 and 11. Keep each interval explicit.
      if (extension >= 9) intervals.add(2);
      if (extension >= 11) intervals.add(5);
      if (extension >= 13) intervals.add(9);
    }
  }
  for (const alteration of alterations) {
    const target =
      alteration === "b5" || alteration === "#5"
        ? 7
        : alteration === "b9" || alteration === "#9"
          ? 2
          : alteration === "#11"
            ? 5
            : 9;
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
  return chord.intervals.map(
    (interval) => ((chord.rootPitchClass + interval) % 12) as PitchClass,
  );
}

export interface SpelledChordTone {
  /** Pitch-class interval above the chord root. */
  readonly interval: number;
  readonly pitchClass: PitchClass;
  readonly note: string;
  /** Diatonic interval name used to derive the spelling (for example b3 or #9). */
  readonly degree: string;
}

const LETTER_INDEX: Readonly<Record<string, number>> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};
const LETTER_NAMES = ["C", "D", "E", "F", "G", "A", "B"] as const;
const NATURAL_SEMITONES: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function spellIntervalFromRoot(
  root: string,
  interval: number,
  degreeNumber: number,
  degreeLabel: string,
): SpelledChordTone {
  const parsedRoot = parseNote(root);
  const targetPitch = (parsedRoot.pitchClass + interval) % 12;
  const targetLetter =
    LETTER_NAMES[(LETTER_INDEX[parsedRoot.letter]! + degreeNumber - 1) % 7]!;
  const natural = NATURAL_SEMITONES[targetLetter]!;
  let accidental = (targetPitch - natural + 12) % 12;
  if (accidental > 6) accidental -= 12;
  if (accidental > 2 || accidental < -2) {
    throw new Error(
      `Cannot spell ${degreeLabel} of ${root} with at most double accidentals`,
    );
  }
  return {
    interval,
    pitchClass: targetPitch as PitchClass,
    note:
      targetLetter +
      (accidental > 0 ? "#".repeat(accidental) : "b".repeat(-accidental)),
    degree: degreeLabel,
  };
}

/**
 * Spell chord tones using the written root and the chord's interval intent.
 * Altered tensions retain their compound identity (C7#9 -> D#, not Eb).
 */
export function spellChordTones(
  chordSymbol: string,
): readonly SpelledChordTone[] {
  const chord = parseChord(chordSymbol);
  const explicit: Array<{ interval: number; degree: number; label: string }> =
    [];
  for (const alteration of chord.alterations) {
    const degree = alteration.endsWith("5")
      ? 5
      : alteration.endsWith("9")
        ? 9
        : alteration === "#11"
          ? 11
          : 13;
    const semitones = ALTERATION_INTERVALS[alteration];
    explicit.push({ interval: semitones, degree, label: alteration });
  }
  for (const extension of chord.extensions) {
    if (extension === 6) explicit.push({ interval: 9, degree: 6, label: "6" });
    if (extension >= 9) explicit.push({ interval: 2, degree: 9, label: "9" });
    if (extension >= 11)
      explicit.push({ interval: 5, degree: 11, label: "11" });
    if (extension >= 13)
      explicit.push({ interval: 9, degree: 13, label: "13" });
  }
  const explicitByInterval = new Map(
    explicit.map((item) => [item.interval, item]),
  );
  const degreeForInterval: Readonly<Record<number, readonly [number, string]>> =
    {
      0: [1, "1"],
      1: [2, "b2"],
      2: [2, "2"],
      3: [3, "b3"],
      4: [3, "3"],
      5: [4, "4"],
      6: [5, "b5"],
      7: [5, "5"],
      8: [5, "#5"],
      9: [6, "6"],
      10: [7, "b7"],
      11: [7, "7"],
    };
  return chord.intervals.map((interval) => {
    const intended = explicitByInterval.get(interval);
    const fallback = degreeForInterval[interval]!;
    const degreeNumber = intended?.degree ?? fallback[0];
    const label = intended?.label ?? fallback[1];
    return spellIntervalFromRoot(chord.root, interval, degreeNumber, label);
  });
}
