import { formatPitchClass, parseNote, type PitchClass, type SpellingPreference } from "./pitch.js";
import { getScale, getDiatonicTriads, getDiatonicSeventhChords, type ScaleType, type MelodicMinorDirection } from "./scales.js";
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
    if (quality === "diminished") return "°";
    if (quality === "halfDiminished7") return "ø7";
    if (quality === "diminished7") return "°7";
    if (quality === "augmented") return "+";
    if (quality === "sus2") return "sus2";
    if (quality === "sus4") return "sus4";
    if (quality === "power") return "5";
    if (quality === "minor" || quality === "major") return "";
    if (quality === "minor7" || quality === "dominant7") return "7";
    if (quality === "minorMajor7" || quality === "major7") return "maj7";
    return "";
  }
  if (quality === "minor") return "m";
  if (quality === "minor7") return "m7";
  if (quality === "minorMajor7") return "mMaj7";
  if (quality === "diminished") return "dim";
  if (quality === "halfDiminished7") return "ø7";
  if (quality === "diminished7") return "dim7";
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


export type HarmonicClassification = "diatonic" | "secondaryDominant" | "secondaryLeadingTone" | "borrowed" | "chromatic";

export interface HarmonicFunctionAnalysis {
  readonly romanNumeral: string;
  readonly classification: HarmonicClassification;
  readonly targetDegree?: number;
  readonly borrowedFrom?: ScaleType;
  readonly borrowedDirection?: MelodicMinorDirection;
  readonly explanation: string;
}

const ROMAN_BY_DEGREE = ["I", "II", "III", "IV", "V", "VI", "VII"] as const;

function triadQualityForChord(quality: ChordQuality): "major" | "minor" | "diminished" | "augmented" | undefined {
  if (quality === "major") return "major";
  if (quality === "minor") return "minor";
  if (quality === "diminished") return "diminished";
  if (quality === "augmented") return "augmented";
  return undefined;
}

/**
 * Classify a chord against one explicit key context. Secondary-dominant
 * detection is deliberately rule-based; it does not claim full functional
 * analysis for ambiguous or altered harmony.
 */
export function analyzeHarmonicFunction(
  chordSymbol: string,
  tonic: string,
  scaleType: ScaleType = "major",
  direction: MelodicMinorDirection = "ascending",
): HarmonicFunctionAnalysis {
  const chord = parseChord(chordSymbol);
  const romanNumeral = analyzeRomanNumeral(chordSymbol, tonic, scaleType, direction);
  const currentScale = getScale(tonic, scaleType, direction);
  const chordTriadQuality = triadQualityForChord(chord.quality);
  const currentTriads = getDiatonicTriads(tonic, scaleType, direction);
  const currentSevenths = getDiatonicSeventhChords(tonic, scaleType, direction);
  const matchingCurrent = currentTriads.find((triad) =>
    triad.rootPitchClass === chord.rootPitchClass && triad.quality === chordTriadQuality);
  const matchingSeventh = currentSevenths.find((seventh) =>
    seventh.rootPitchClass === chord.rootPitchClass && seventh.quality === chord.quality);
  if (matchingCurrent || matchingSeventh) {
    return {
      romanNumeral,
      classification: "diatonic",
      explanation: matchingSeventh
        ? "The chord root and seventh-chord quality match the selected scale."
        : "The chord root and triad quality match the selected scale.",
    };
  }

// A dominant-quality chord whose root is a fifth above a non-tonic scale
  // degree is a conventional secondary dominant candidate.
  if ((chord.quality === "dominant7" || chord.quality === "major")
    && chord.rootPitchClass !== parseNote(tonic).pitchClass) {
    const targetPitchClass = ((chord.rootPitchClass + 5) % 12) as PitchClass;
    const targetDegree = currentScale.notes.findIndex((note) => note === targetPitchClass);
    if (targetDegree > 0) {
      return {
        romanNumeral: `V${chord.quality === "dominant7" ? "7" : ""}/${ROMAN_BY_DEGREE[targetDegree]}`,
        classification: "secondaryDominant",
        targetDegree: targetDegree + 1,
        explanation: `The chord is a perfect fifth above scale degree ${targetDegree + 1}.`,
      };
    }
  }

  // A diminished-family chord a semitone below a non-tonic scale degree
  // can function as that degree's secondary leading-tone chord.
  if (["diminished", "halfDiminished7", "diminished7"].includes(chord.quality)) {
    const targetPitchClass = ((chord.rootPitchClass + 1) % 12) as PitchClass;
    const targetDegree = currentScale.notes.findIndex((note) => note === targetPitchClass);
    if (targetDegree > 0) {
      const marker = chord.quality === "diminished" ? "°" : chord.quality === "halfDiminished7" ? "ø7" : "°7";
      return {
        romanNumeral: `vii${marker}/${ROMAN_BY_DEGREE[targetDegree]}`,
        classification: "secondaryLeadingTone",
        targetDegree: targetDegree + 1,
        explanation: `The diminished-family chord root is a semitone below scale degree ${targetDegree + 1}.`,
      };
    }
  }

  // Search the other supported scale collections for a matching tertian
  // chord. This extends borrowing beyond the parallel natural major/minor
  // pair while keeping the source collection explicit.
  const candidateContexts: ReadonlyArray<{ type: ScaleType; direction: MelodicMinorDirection }> = [
    { type: "major", direction: "ascending" },
    { type: "naturalMinor", direction: "ascending" },
    { type: "harmonicMinor", direction: "ascending" },
    { type: "melodicMinor", direction: "ascending" },
    { type: "melodicMinor", direction: "descending" },
  ].filter((context) => context.type !== scaleType
    || (context.type === "melodicMinor" && context.direction !== direction));
  for (const context of candidateContexts) {
    const candidateTriads = getDiatonicTriads(tonic, context.type, context.direction);
    const candidateSevenths = getDiatonicSeventhChords(tonic, context.type, context.direction);
    const matchingTriad = candidateTriads.find((triad) =>
      triad.rootPitchClass === chord.rootPitchClass && triad.quality === chordTriadQuality);
    const matchingSeventh = candidateSevenths.find((seventh) =>
      seventh.rootPitchClass === chord.rootPitchClass && seventh.quality === chord.quality);
    const borrowedDegree = matchingSeventh?.degree ?? matchingTriad?.degree;
    if (borrowedDegree !== undefined) {
      const chordLevel = matchingSeventh ? "seventh-chord" : "triad";
      const sourceName = context.type === "naturalMinor"
        ? "natural minor"
        : context.type === "harmonicMinor"
          ? "harmonic minor"
          : context.type === "melodicMinor"
            ? `melodic minor (${context.direction})`
            : "major";
      return {
        romanNumeral,
        classification: "borrowed",
        targetDegree: borrowedDegree,
        borrowedFrom: context.type,
        borrowedDirection: context.direction,
        explanation: `The chord matches the ${chordLevel} on degree ${borrowedDegree} of the parallel ${sourceName} collection.`,
      };
    }
  }

  return {
    romanNumeral,
    classification: "chromatic",
    explanation: "The chord does not match the selected or any other supported major/minor scale collection, and no supported secondary-function pattern was found.",
  };
}


export type HarmonicResolutionStatus = "resolved" | "notResolved" | "noFollowingChord" | "notApplicable";

export interface HarmonicProgressionItem {
  readonly index: number;
  readonly chord: string;
  readonly analysis: HarmonicFunctionAnalysis;
  readonly resolutionToNext: HarmonicResolutionStatus;
}

/**
 * Add immediate next-chord context to the bounded chord analyser.
 * A candidate is marked resolved only when the following chord root equals
 * the target scale degree. This does not evaluate voice-leading or prove
 * tonal function across a whole phrase.
 */
export function analyzeHarmonicProgression(
  chordSymbols: readonly string[],
  tonic: string,
  scaleType: ScaleType = "major",
  direction: MelodicMinorDirection = "ascending",
): readonly HarmonicProgressionItem[] {
  const scale = getScale(tonic, scaleType, direction);
  return chordSymbols.map<HarmonicProgressionItem>((chordSymbol, index) => {
    const analysis = analyzeHarmonicFunction(chordSymbol, tonic, scaleType, direction);
    if (analysis.targetDegree === undefined
      || (analysis.classification !== "secondaryDominant"
        && analysis.classification !== "secondaryLeadingTone")) {
      return { index, chord: chordSymbol, analysis, resolutionToNext: "notApplicable" };
    }
    if (index === chordSymbols.length - 1) {
      return { index, chord: chordSymbol, analysis, resolutionToNext: "noFollowingChord" };
    }
    const targetPitchClass = scale.notes[analysis.targetDegree - 1]!;
    const nextRoot = parseChord(chordSymbols[index + 1]!).rootPitchClass;
    return {
      index,
      chord: chordSymbol,
      analysis,
      resolutionToNext: nextRoot === targetPitchClass ? "resolved" : "notResolved",
    };
  });
}
