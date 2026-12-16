import { formatPitchClass, parseNote, type PitchClass, type SpellingPreference } from "./pitch.js";
import { getScale, type ScaleType, type MelodicMinorDirection } from "./scales.js";
import { parseChord, type Chord, type ChordQuality } from "./chords.js";

export type MinorNashvilleConvention = "majorReferential" | "minorTonic";
export interface DegreeAnalysis {
  readonly degree: number;
  readonly accidental: -1 | 0 | 1;
  readonly pitchClass: PitchClass;
  readonly label: string;
}

function degreeForPitch(pitchClass: PitchClass, tonic: string, scaleType: ScaleType, direction: MelodicMinorDirection, spelling: string) {
  const scale = getScale(tonic, scaleType, direction);
  const exact = scale.notes.findIndex((note) => note === pitchClass);
  if (exact >= 0) return { degree: exact + 1, accidental: 0 as const };
  const candidates: Array<{ degree: number; accidental: -1 | 1 }> = [];
  scale.notes.forEach((note, index) => {
    if ((note + 1) % 12 === pitchClass) candidates.push({ degree: index + 1, accidental: 1 });
    if ((note + 11) % 12 === pitchClass) candidates.push({ degree: index + 1, accidental: -1 });
  });
  if (candidates.length === 1) return candidates[0]!;
  // When a pitch lies between two scale degrees, retain the musician's written
  // enharmonic choice (D# -> #II, Eb -> bIII) instead of guessing from pitch alone.
  const parsedSpelling = parseNote(spelling);
  const preferred = parsedSpelling.accidental < 0 ? -1 : 1;
  const matching = candidates.find((candidate) => candidate.accidental === preferred);
  if (matching) return matching;
  throw new Error("Pitch cannot be mapped unambiguously to this scale");
}

function qualityMarker(quality: ChordQuality, notation: "roman" | "nashville"): string {
  if (notation === "roman") {
    if (quality === "diminished" || quality === "halfDiminished7" || quality === "diminished7") return "°";
    if (quality === "augmented") return "+";
    if (quality === "sus2") return "sus2";
    if (quality === "sus4") return "sus4";
    if (quality === "power") return "5";
    if (quality === "minor" || quality === "minor7" || quality === "minorMajor7") return "";
    if (quality === "major7") return "maj7";
    if (quality === "dominant7") return "7";
    return "";
  }
  if (quality === "minor" || quality === "minor7" || quality === "minorMajor7") return "m";
  if (quality === "diminished" || quality === "halfDiminished7" || quality === "diminished7") return "dim";
  if (quality === "augmented") return "+";
  if (quality === "sus2") return "sus2";
  if (quality === "sus4") return "sus";
  if (quality === "power") return "5";
  if (quality === "dominant7") return "7";
  if (quality === "major7") return "maj7";
  return "";
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"] as const;

/** Analyze a chord root against an explicitly selected key/scale context. */
export function analyzeRomanNumeral(
  chordSymbol: string,
  tonic: string,
  scaleType: ScaleType = "major",
  direction: MelodicMinorDirection = "ascending",
): string {
  const chord = parseChord(chordSymbol);
  const degree = degreeForPitch(chord.rootPitchClass, tonic, scaleType, direction, chord.root);
  const diminished = ["diminished", "halfDiminished7", "diminished7"].includes(chord.quality);
  const minor = ["minor", "minor7", "minorMajor7"].includes(chord.quality);
  const numeral = diminished || minor ? ROMAN[degree.degree - 1]!.toLowerCase() : ROMAN[degree.degree - 1]!;
  const accidental = degree.accidental === -1 ? "♭" : degree.accidental === 1 ? "♯" : "";
  return accidental + numeral + qualityMarker(chord.quality, "roman");
}

/** Nashville number output with an explicit, selectable minor-key convention. */
export function analyzeNashvilleNumber(
  chordSymbol: string,
  tonic: string,
  scaleType: ScaleType = "major",
  convention: MinorNashvilleConvention = "majorReferential",
  direction: MelodicMinorDirection = "ascending",
): string {
  const chord = parseChord(chordSymbol);
  const contextTonic = convention === "minorTonic" && scaleType !== "major"
    ? tonic
    : convention === "majorReferential" && scaleType !== "major"
      ? formatPitchClass((parseNote(tonic).pitchClass + 3) % 12)
      : tonic;
  const contextScale: ScaleType = convention === "majorReferential" && scaleType !== "major" ? "major" : scaleType;
  const degree = degreeForPitch(chord.rootPitchClass, contextTonic, contextScale, direction, chord.root);
  const accidental = degree.accidental === -1 ? "♭" : degree.accidental === 1 ? "♯" : "";
  const marker = qualityMarker(chord.quality, "nashville");
  return accidental + String(degree.degree) + marker;
}

export type SolfegeSystem = "fixedDo" | "movableDo";
export type MinorSolfegeConvention = "laBased" | "doBased";
export interface SolfegeOptions {
  readonly system: SolfegeSystem;
  readonly tonic?: string;
  readonly scaleType?: ScaleType;
  readonly minorConvention?: MinorSolfegeConvention;
}

const FIXED = ["Do", "Di", "Re", "Ri", "Mi", "Fa", "Fi", "Sol", "Si", "La", "Li", "Ti"] as const;
const MAJOR_MOVABLE = ["Do", "Di", "Re", "Me", "Mi", "Fa", "Fi", "Sol", "Le", "La", "Te", "Ti"] as const;
const MINOR_DO_BASED = ["Do", "Di", "Re", "Me", "Mi", "Fa", "Fi", "Sol", "Le", "La", "Te", "Ti"] as const;

/** Return a chromatic syllable; movable Do requires a tonic. */
export function getSolfege(pitch: string | number, options: SolfegeOptions): string {
  const pitchClass = typeof pitch === "number" ? pitch : parseNote(pitch).pitchClass;
  if (!Number.isInteger(pitchClass) || pitchClass < 0 || pitchClass > 11) {
    throw new Error("Solfege pitch must be a pitch class from 0 through 11 or a note name");
  }
  if (options.system === "fixedDo") return FIXED[pitchClass]!;
  if (!options.tonic) throw new Error("Movable Do requires a tonic");
  const relative = (pitchClass - parseNote(options.tonic).pitchClass + 12) % 12;
  if (options.scaleType && options.scaleType !== "major" && options.minorConvention === "doBased") {
    return MINOR_DO_BASED[relative]!;
  }
  // La-based minor uses the relative-major Do as its reference.
  if (options.scaleType && options.scaleType !== "major") {
    const relativeMajorTonic = (parseNote(options.tonic).pitchClass + 3) % 12;
    return MAJOR_MOVABLE[(pitchClass - relativeMajorTonic + 12) % 12]!;
  }
  return MAJOR_MOVABLE[relative]!;
}

export interface TransposedChord {
  readonly symbol: string;
  readonly chord: Chord;
}

/** Transpose root and slash bass together while retaining chord quality/suffix. */
export function transposeChord(
  chordSymbol: string,
  semitones: number,
  preference: SpellingPreference = "sharp",
): TransposedChord {
  if (!Number.isInteger(semitones)) throw new Error("Transposition must be an integer number of semitones");
  const original = parseChord(chordSymbol);
  const root = formatPitchClass(((original.rootPitchClass + semitones) % 12 + 12) % 12, preference);
  const bass = original.bassPitchClass === undefined
    ? undefined
    : formatPitchClass(((original.bassPitchClass + semitones) % 12 + 12) % 12, preference);
  const symbol = root + original.suffix + (bass ? "/" + bass : "");
  return { symbol, chord: parseChord(symbol) };
}
