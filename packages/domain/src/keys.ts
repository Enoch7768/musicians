import { parseNote, formatPitchClass, type SpellingPreference } from "./pitch.js";
import { transposeChord } from "./analysis.js";
import type { MelodicMinorDirection, ScaleType } from "./scales.js";

export interface KeyContext {
  readonly tonic: string;
  readonly scaleType: ScaleType;
  readonly direction?: MelodicMinorDirection;
}

export interface TransposedKeyContext extends KeyContext {
  readonly semitones: number;
}

/** Transpose a key context without changing its mode or melodic-minor direction. */
export function transposeKey(
  key: KeyContext,
  semitones: number,
  preference?: SpellingPreference,
): TransposedKeyContext {
  if (!Number.isInteger(semitones)) throw new Error("Key transposition must be an integer number of semitones");
  const parsed = parseNote(key.tonic);
  const spelling = preference ?? (parsed.accidental < 0 ? "flat" : "sharp");
  const tonic = formatPitchClass(((parsed.pitchClass + semitones) % 12 + 12) % 12, spelling);
  return { ...key, tonic, semitones };
}

export interface TransposedProgression {
  readonly key: TransposedKeyContext;
  readonly chords: readonly string[];
}

/** Transpose a chart's key and chord symbols by the same interval. */
export function transposeProgression(
  key: KeyContext,
  chords: readonly string[],
  semitones: number,
  preference?: SpellingPreference,
): TransposedProgression {
  const transposedKey = transposeKey(key, semitones, preference);
  const chordSpelling = preference ?? (parseNote(key.tonic).accidental < 0 ? "flat" : "sharp");
  return {
    key: transposedKey,
    chords: chords.map((symbol) => transposeChord(symbol, semitones, chordSpelling).symbol),
  };
}

export interface SectionKey {
  readonly sectionId: string;
  readonly key: KeyContext;
}

export interface KeyChange {
  readonly fromSectionId: string;
  readonly toSectionId: string;
  readonly from: KeyContext;
  readonly to: KeyContext;
}

/** Return explicit adjacent-section key changes; no inferred modulation is performed. */
export function findSectionKeyChanges(sections: readonly SectionKey[]): readonly KeyChange[] {
  const ids = new Set<string>();
  for (const section of sections) {
    if (!section.sectionId.trim()) throw new Error("Section key context requires a non-empty sectionId");
    if (ids.has(section.sectionId)) throw new Error(`Duplicate section id: ${section.sectionId}`);
    ids.add(section.sectionId);
    parseNote(section.key.tonic);
  }
  const changes: KeyChange[] = [];
  for (let index = 1; index < sections.length; index += 1) {
    const previous = sections[index - 1]!;
    const current = sections[index]!;
    if (parseNote(previous.key.tonic).pitchClass !== parseNote(current.key.tonic).pitchClass
      || previous.key.scaleType !== current.key.scaleType
      || (previous.key.direction ?? "ascending") !== (current.key.direction ?? "ascending")) {
      changes.push({
        fromSectionId: previous.sectionId,
        toSectionId: current.sectionId,
        from: previous.key,
        to: current.key,
      });
    }
  }
  return changes;
}
