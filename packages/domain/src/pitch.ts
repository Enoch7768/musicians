/** Pitch-class and note-spelling primitives. MIDI octave numbering is separate. */
export type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export type SpellingPreference = "sharp" | "flat";

const SHARP_NAMES = [
  "C",
  "C♯",
  "D",
  "D♯",
  "E",
  "F",
  "F♯",
  "G",
  "G♯",
  "A",
  "A♯",
  "B",
] as const;
const FLAT_NAMES = [
  "C",
  "D♭",
  "D",
  "E♭",
  "E",
  "F",
  "G♭",
  "G",
  "A♭",
  "A",
  "B♭",
  "B",
] as const;
const NOTE_PATTERN = /^([A-Ga-g])([#♯b♭]{0,2})$/;

export interface ParsedNote {
  readonly letter: string;
  readonly accidental: number;
  readonly pitchClass: PitchClass;
  readonly spelling: string;
}

const NATURAL_PITCH: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function asPitchClass(value: number): PitchClass {
  return (((value % 12) + 12) % 12) as PitchClass;
}

export function parseNote(input: string): ParsedNote {
  const normalized = input.trim().replaceAll("♯", "#").replaceAll("♭", "b");
  const match = NOTE_PATTERN.exec(normalized);
  if (!match) throw new Error(`Invalid note name: ${input}`);
  const letter = match[1]!.toUpperCase();
  const accidentalText = match[2]!;
  let accidental = 0;
  for (const char of accidentalText) accidental += char === "#" ? 1 : -1;
  const pitchClass = asPitchClass(NATURAL_PITCH[letter]! + accidental);
  return {
    letter,
    accidental,
    pitchClass,
    spelling: `${letter}${accidental > 0 ? "#".repeat(accidental) : "b".repeat(-accidental)}`,
  };
}

export function formatPitchClass(
  pitchClass: number,
  preference: SpellingPreference = "sharp",
): string {
  if (!Number.isInteger(pitchClass))
    throw new Error("Pitch class must be an integer");
  const index = asPitchClass(pitchClass);
  return preference === "sharp" ? SHARP_NAMES[index] : FLAT_NAMES[index];
}

export function transposePitchClass(
  pitchClass: number,
  semitones: number,
): PitchClass {
  if (!Number.isInteger(pitchClass) || !Number.isInteger(semitones)) {
    throw new Error("Pitch class and transposition must be integers");
  }
  return asPitchClass(pitchClass + semitones);
}

export function transposeNote(
  note: string,
  semitones: number,
  preference?: SpellingPreference,
): string {
  const parsed = parseNote(note);
  const selected = preference ?? (parsed.accidental < 0 ? "flat" : "sharp");
  return formatPitchClass(
    transposePitchClass(parsed.pitchClass, semitones),
    selected,
  );
}
