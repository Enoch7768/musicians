import {
  parseNote,
  formatPitchClass,
  type SpellingPreference,
} from "./pitch.js";
import {
  suggestKeyCenters,
  transposeChord,
  type KeyCenterCandidate,
  type KeyCenterSuggestions,
} from "./analysis.js";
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
  if (!Number.isInteger(semitones))
    throw new Error("Key transposition must be an integer number of semitones");
  const parsed = parseNote(key.tonic);
  const spelling = preference ?? (parsed.accidental < 0 ? "flat" : "sharp");
  const tonic = formatPitchClass(
    (((parsed.pitchClass + semitones) % 12) + 12) % 12,
    spelling,
  );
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
  const chordSpelling =
    preference ?? (parseNote(key.tonic).accidental < 0 ? "flat" : "sharp");
  return {
    key: transposedKey,
    chords: chords.map(
      (symbol) => transposeChord(symbol, semitones, chordSpelling).symbol,
    ),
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
export function findSectionKeyChanges(
  sections: readonly SectionKey[],
): readonly KeyChange[] {
  const ids = new Set<string>();
  for (const section of sections) {
    if (!section.sectionId.trim())
      throw new Error("Section key context requires a non-empty sectionId");
    if (ids.has(section.sectionId))
      throw new Error(`Duplicate section id: ${section.sectionId}`);
    ids.add(section.sectionId);
    parseNote(section.key.tonic);
  }
  const changes: KeyChange[] = [];
  for (let index = 1; index < sections.length; index += 1) {
    const previous = sections[index - 1]!;
    const current = sections[index]!;
    if (
      parseNote(previous.key.tonic).pitchClass !==
        parseNote(current.key.tonic).pitchClass ||
      previous.key.scaleType !== current.key.scaleType ||
      (previous.key.direction ?? "ascending") !==
        (current.key.direction ?? "ascending")
    ) {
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

export interface HarmonicSectionInput {
  readonly sectionId: string;
  readonly chords: readonly string[];
}

export type SectionBoundaryInterpretation =
  | "stable"
  | "sustainedChangeCandidate"
  | "temporaryTonicizationCandidate"
  | "possibleChangeNeedsConfirmation"
  | "ambiguous"
  | "insufficientEvidence";

export interface AnalyzedHarmonicSection {
  readonly sectionId: string;
  readonly suggestions: KeyCenterSuggestions;
  readonly leadingCandidate: KeyCenterCandidate;
}

export interface SectionKeyCentreBoundary {
  readonly fromSectionId: string;
  readonly toSectionId: string;
  readonly from: KeyCenterCandidate;
  readonly to: KeyCenterCandidate;
  readonly interpretation: SectionBoundaryInterpretation;
  readonly explanation: string;
}

export interface SectionKeyCentreAnalysis {
  readonly sections: readonly AnalyzedHarmonicSection[];
  readonly boundaries: readonly SectionKeyCentreBoundary[];
}

/**
 * Compare chord-only key-centre hypotheses across ordered song sections.
 * A destination is called a sustained-change candidate only when it remains
 * the leading hypothesis in the next section too. If the source hypothesis
 * returns immediately, the intervening shift is described as a temporary
 * tonicization candidate. These labels are evidence summaries, not confirmed
 * modulation: melody, bass, duration and phrase-level context are not analysed.
 */
export function analyzeSectionKeyCenters(
  sections: readonly HarmonicSectionInput[],
): SectionKeyCentreAnalysis {
  const ids = new Set<string>();
  const analyzed: AnalyzedHarmonicSection[] = sections.map((section) => {
    if (!section.sectionId.trim()) {
      throw new Error("Harmonic section requires a non-empty sectionId");
    }
    if (ids.has(section.sectionId)) {
      throw new Error(`Duplicate section id: ${section.sectionId}`);
    }
    ids.add(section.sectionId);
    const suggestions = suggestKeyCenters(section.chords);
    return {
      sectionId: section.sectionId,
      suggestions,
      leadingCandidate: suggestions.candidates[0]!,
    };
  });

  const sameKey = (left: KeyCenterCandidate, right: KeyCenterCandidate) =>
    left.tonic === right.tonic && left.scaleType === right.scaleType;
  const boundaries: SectionKeyCentreBoundary[] = [];

  for (let index = 1; index < analyzed.length; index += 1) {
    const previous = analyzed[index - 1]!;
    const current = analyzed[index]!;
    const from = previous.leadingCandidate;
    const to = current.leadingCandidate;
    let interpretation: SectionBoundaryInterpretation;
    let explanation: string;

    if (sameKey(from, to)) {
      interpretation = "stable";
      explanation =
        "Both adjacent sections have the same leading key-centre hypothesis.";
    } else if (
      previous.suggestions.confidence === "low" ||
      current.suggestions.confidence === "low"
    ) {
      interpretation = "insufficientEvidence";
      explanation =
        "At least one section has low-confidence chord-only evidence; the apparent key-centre change is not strong enough to interpret.";
    } else if (index + 1 >= analyzed.length) {
      interpretation = "possibleChangeNeedsConfirmation";
      explanation =
        "The destination key leads this section, but there is no following section to establish whether the new centre persists.";
    } else {
      const following = analyzed[index + 1]!;
      if (
        sameKey(following.leadingCandidate, to) &&
        following.suggestions.confidence !== "low"
      ) {
        interpretation = "sustainedChangeCandidate";
        explanation =
          "The destination key-centre hypothesis leads in two consecutive sections; this supports a sustained change candidate, not a confirmed modulation.";
      } else if (sameKey(following.leadingCandidate, from)) {
        interpretation = "temporaryTonicizationCandidate";
        explanation =
          "The destination key leads for one section, then the source key-centre hypothesis returns; this is more consistent with temporary tonicization than a sustained change.";
      } else {
        interpretation = "ambiguous";
        explanation =
          "The next section does not clearly retain either the source or destination key-centre hypothesis.";
      }
    }

    boundaries.push({
      fromSectionId: previous.sectionId,
      toSectionId: current.sectionId,
      from,
      to,
      interpretation,
      explanation,
    });
  }

  return { sections: analyzed, boundaries };
}
