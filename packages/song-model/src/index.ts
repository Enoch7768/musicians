/** Canonical, persistence-independent song records. */
export const SONG_SCHEMA_VERSION = 1 as const;

export type SongId = string;
export type SectionId = string;
export type LineId = string;
export type ChordEventId = string;

export type VerificationState =
  "unreviewed" | "needs-review" | "reviewed" | "verified";
export type ChordProvenance =
  "manual" | "imported-chart" | "audio-hypothesis" | "edited-hypothesis";
export type SectionKind =
  | "intro"
  | "verse"
  | "pre-chorus"
  | "chorus"
  | "bridge"
  | "instrumental"
  | "outro"
  | "custom";

export interface MusicalKey {
  tonic: string;
  mode: "major" | "minor";
  scale: "major" | "natural-minor" | "harmonic-minor" | "melodic-minor";
  melodicMinorDirection?: "ascending" | "descending";
}

export interface Meter {
  numerator: number;
  denominator: number;
}

export interface ChordAnchor {
  /** Unicode code-point offset into the line text, zero-based. */
  kind: "character";
  offset: number;
}

export interface ChordEvent {
  id: ChordEventId;
  symbol: string;
  anchor: ChordAnchor;
  provenance: ChordProvenance;
  verification: VerificationState;
  /** Confidence is only valid for inferred chord events. */
  confidence?: number;
  /** Integer milliseconds from the start of the referenced recording. */
  onsetMs?: number;
  durationMs?: number;
  sourceId?: string;
}

export interface LyricLine {
  id: LineId;
  text: string;
  chords: ChordEvent[];
}

export interface SongSection {
  id: SectionId;
  kind: SectionKind;
  label?: string;
  order: number;
  key?: MusicalKey;
  meter?: Meter;
  tempoBpm?: number;
  repeatCount?: number;
  lines: LyricLine[];
}

export interface SongSource {
  id: string;
  provider: string;
  canonicalUrl?: string;
  sourceType: "chart" | "metadata" | "user-upload" | "recording";
  retrievedAt?: string;
  attribution?: string;
  licenseOrTerms?: string;
  arrangement?: string;
  contentHash?: string;
}

export interface Song {
  schemaVersion: typeof SONG_SCHEMA_VERSION;
  id: SongId;
  title: string;
  artists: string[];
  /** User-owned organization metadata; preserved by all adapters and backups. */
  favorite?: boolean;
  tags?: string[];
  album?: string;
  originalKey?: MusicalKey;
  meter?: Meter;
  tempoBpm?: number;
  tuning?: string;
  capo?: number;
  sections: SongSection[];
  sources: SongSource[];
  verification: VerificationState;
  createdAt: string;
  updatedAt: string;
}

export interface ValidationIssue {
  path: string;
  code: string;
  message: string;
}

export type SongValidationResult =
  | { valid: true; value: Song; issues: [] }
  | { valid: false; issues: ValidationIssue[] };

export const SETLIST_SCHEMA_VERSION = 1 as const;
export const COLLECTION_SCHEMA_VERSION = 1 as const;

export interface SetlistEntry {
  id: string;
  songId: SongId;
  order: number;
  keyOverride?: MusicalKey;
  meterOverride?: Meter;
  tempoBpmOverride?: number;
  capoOverride?: number;
  tuningOverride?: string;
  notes?: string;
  transitionNotes?: string;
}

export interface Setlist {
  schemaVersion: typeof SETLIST_SCHEMA_VERSION;
  id: string;
  title: string;
  description?: string;
  entries: SetlistEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface SongCollection {
  schemaVersion: typeof COLLECTION_SCHEMA_VERSION;
  id: string;
  name: string;
  description?: string;
  songIds: SongId[];
  createdAt: string;
  updatedAt: string;
}

export type RecordValidationResult<T> =
  | { valid: true; value: T; issues: [] }
  | { valid: false; issues: ValidationIssue[] };

function validateOptionalText(
  value: unknown,
  path: string,
  maximum: number,
  issues: ValidationIssue[],
): void {
  if (
    value !== undefined &&
    (typeof value !== "string" || value.length > maximum)
  ) {
    issues.push({
      path,
      code: "invalid_text",
      message: "Text must be a string of at most " + maximum + " characters.",
    });
  }
}

/** Validate a performance-specific ordered setlist independently of song records. */
export function validateSetlist(
  input: unknown,
): RecordValidationResult<Setlist> {
  const issues: ValidationIssue[] = [];
  if (!isRecord(input))
    return {
      valid: false,
      issues: [
        {
          path: "$",
          code: "invalid_setlist",
          message: "Setlist must be an object.",
        },
      ],
    };
  if (input.schemaVersion !== SETLIST_SCHEMA_VERSION)
    issues.push({
      path: "$.schemaVersion",
      code: "unsupported_schema",
      message: "Unsupported setlist schema version.",
    });
  if (!isNonEmpty(input.id))
    issues.push({
      path: "$.id",
      code: "required",
      message: "Setlist ID is required.",
    });
  if (!isNonEmpty(input.title) || input.title.length > 160)
    issues.push({
      path: "$.title",
      code: "invalid_title",
      message: "Setlist title must contain 1 to 160 characters.",
    });
  validateOptionalText(input.description, "$.description", 2000, issues);
  if (!isIsoDate(input.createdAt))
    issues.push({
      path: "$.createdAt",
      code: "invalid_timestamp",
      message: "createdAt must be an ISO timestamp.",
    });
  if (!isIsoDate(input.updatedAt))
    issues.push({
      path: "$.updatedAt",
      code: "invalid_timestamp",
      message: "updatedAt must be an ISO timestamp.",
    });
  if (!Array.isArray(input.entries) || input.entries.length > 500) {
    issues.push({
      path: "$.entries",
      code: "invalid_entries",
      message: "Setlist entries must be an array containing at most 500 items.",
    });
  } else {
    const ids = new Set<string>();
    const orders = new Set<number>();
    input.entries.forEach((entry, index) => {
      const path = "$.entries[" + index + "]";
      if (!isRecord(entry)) {
        issues.push({
          path,
          code: "invalid_entry",
          message: "Setlist entry must be an object.",
        });
        return;
      }
      if (!isNonEmpty(entry.id))
        issues.push({
          path: path + ".id",
          code: "required",
          message: "Entry ID is required.",
        });
      else if (ids.has(entry.id))
        issues.push({
          path: path + ".id",
          code: "duplicate_id",
          message: "Setlist entry IDs must be unique.",
        });
      else ids.add(entry.id);
      if (!isNonEmpty(entry.songId))
        issues.push({
          path: path + ".songId",
          code: "required",
          message: "Entry songId is required.",
        });
      if (!Number.isInteger(entry.order) || Number(entry.order) < 0)
        issues.push({
          path: path + ".order",
          code: "invalid_order",
          message: "Entry order must be a non-negative integer.",
        });
      else if (orders.has(Number(entry.order)))
        issues.push({
          path: path + ".order",
          code: "duplicate_order",
          message: "Setlist entry order values must be unique.",
        });
      else orders.add(Number(entry.order));
      if (entry.keyOverride !== undefined)
        validateKey(entry.keyOverride, path + ".keyOverride", issues);
      if (entry.meterOverride !== undefined)
        validateMeter(entry.meterOverride, path + ".meterOverride", issues);
      if (
        entry.tempoBpmOverride !== undefined &&
        (typeof entry.tempoBpmOverride !== "number" ||
          !Number.isFinite(entry.tempoBpmOverride) ||
          entry.tempoBpmOverride <= 0 ||
          entry.tempoBpmOverride > 1000)
      )
        issues.push({
          path: path + ".tempoBpmOverride",
          code: "invalid_tempo",
          message: "Tempo override must be between 0 and 1000 BPM.",
        });
      if (
        entry.capoOverride !== undefined &&
        (!Number.isInteger(entry.capoOverride) ||
          Number(entry.capoOverride) < 0 ||
          Number(entry.capoOverride) > 24)
      )
        issues.push({
          path: path + ".capoOverride",
          code: "invalid_capo",
          message: "Capo override must be an integer from 0 to 24.",
        });
      validateOptionalText(
        entry.tuningOverride,
        path + ".tuningOverride",
        80,
        issues,
      );
      validateOptionalText(entry.notes, path + ".notes", 4000, issues);
      validateOptionalText(
        entry.transitionNotes,
        path + ".transitionNotes",
        2000,
        issues,
      );
    });
  }
  return issues.length
    ? { valid: false, issues }
    : { valid: true, value: input as unknown as Setlist, issues: [] };
}

/** Validate a static collection of song IDs; song content remains in the song repository. */
export function validateSongCollection(
  input: unknown,
): RecordValidationResult<SongCollection> {
  const issues: ValidationIssue[] = [];
  if (!isRecord(input))
    return {
      valid: false,
      issues: [
        {
          path: "$",
          code: "invalid_collection",
          message: "Collection must be an object.",
        },
      ],
    };
  if (input.schemaVersion !== COLLECTION_SCHEMA_VERSION)
    issues.push({
      path: "$.schemaVersion",
      code: "unsupported_schema",
      message: "Unsupported collection schema version.",
    });
  if (!isNonEmpty(input.id))
    issues.push({
      path: "$.id",
      code: "required",
      message: "Collection ID is required.",
    });
  if (!isNonEmpty(input.name) || input.name.length > 120)
    issues.push({
      path: "$.name",
      code: "invalid_name",
      message: "Collection name must contain 1 to 120 characters.",
    });
  validateOptionalText(input.description, "$.description", 2000, issues);
  if (!isIsoDate(input.createdAt))
    issues.push({
      path: "$.createdAt",
      code: "invalid_timestamp",
      message: "createdAt must be an ISO timestamp.",
    });
  if (!isIsoDate(input.updatedAt))
    issues.push({
      path: "$.updatedAt",
      code: "invalid_timestamp",
      message: "updatedAt must be an ISO timestamp.",
    });
  if (!Array.isArray(input.songIds) || input.songIds.length > 10000) {
    issues.push({
      path: "$.songIds",
      code: "invalid_song_ids",
      message:
        "Collection songIds must be an array containing at most 10,000 IDs.",
    });
  } else {
    const ids = new Set<string>();
    input.songIds.forEach((songId, index) => {
      if (!isNonEmpty(songId))
        issues.push({
          path: "$.songIds[" + index + "]",
          code: "invalid_song_id",
          message: "Song ID must be a non-empty string.",
        });
      else if (ids.has(songId))
        issues.push({
          path: "$.songIds[" + index + "]",
          code: "duplicate_song_id",
          message: "A song may appear only once in a collection.",
        });
      else ids.add(songId);
    });
  }
  return issues.length
    ? { valid: false, issues }
    : { valid: true, value: input as unknown as SongCollection, issues: [] };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isNonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const isIsoDate = (value: unknown): value is string =>
  typeof value === "string" &&
  Number.isFinite(Date.parse(value)) &&
  /^\d{4}-\d\d-\d\dT/.test(value);
const verificationStates = new Set<VerificationState>([
  "unreviewed",
  "needs-review",
  "reviewed",
  "verified",
]);
const provenanceValues = new Set<ChordProvenance>([
  "manual",
  "imported-chart",
  "audio-hypothesis",
  "edited-hypothesis",
]);
const sectionKinds = new Set<SectionKind>([
  "intro",
  "verse",
  "pre-chorus",
  "chorus",
  "bridge",
  "instrumental",
  "outro",
  "custom",
]);

function validateKey(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  if (!isRecord(value)) {
    issues.push({
      path,
      code: "invalid_key",
      message: "Key must be an object.",
    });
    return;
  }
  if (!isNonEmpty(value.tonic))
    issues.push({
      path: path + ".tonic",
      code: "invalid_tonic",
      message: "Key tonic is required.",
    });
  if (value.mode !== "major" && value.mode !== "minor")
    issues.push({
      path: path + ".mode",
      code: "invalid_mode",
      message: "Mode must be major or minor.",
    });
  if (
    !["major", "natural-minor", "harmonic-minor", "melodic-minor"].includes(
      String(value.scale),
    )
  )
    issues.push({
      path: path + ".scale",
      code: "invalid_scale",
      message: "Unsupported scale context.",
    });
  if (
    value.melodicMinorDirection !== undefined &&
    value.melodicMinorDirection !== "ascending" &&
    value.melodicMinorDirection !== "descending"
  )
    issues.push({
      path: path + ".melodicMinorDirection",
      code: "invalid_direction",
      message: "Melodic minor direction must be ascending or descending.",
    });
  if (
    value.scale !== "melodic-minor" &&
    value.melodicMinorDirection !== undefined
  )
    issues.push({
      path: path + ".melodicMinorDirection",
      code: "unexpected_direction",
      message: "Direction only applies to melodic minor.",
    });
}

function validateMeter(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  if (
    !isRecord(value) ||
    !Number.isInteger(value.numerator) ||
    Number(value.numerator) < 1 ||
    !Number.isInteger(value.denominator) ||
    Number(value.denominator) < 1 ||
    (Number(value.denominator) & (Number(value.denominator) - 1)) !== 0
  ) {
    issues.push({
      path,
      code: "invalid_meter",
      message:
        "Meter requires a positive numerator and a power-of-two denominator.",
    });
  }
}

/** Validate untrusted/imported data before it reaches a persistence adapter. */
export function validateSong(input: unknown): SongValidationResult {
  const issues: ValidationIssue[] = [];
  if (!isRecord(input))
    return {
      valid: false,
      issues: [
        { path: "$", code: "invalid_song", message: "Song must be an object." },
      ],
    };
  if (input.schemaVersion !== SONG_SCHEMA_VERSION)
    issues.push({
      path: "$.schemaVersion",
      code: "unsupported_schema",
      message: "Unsupported song schema version.",
    });
  for (const field of ["id", "title"] as const)
    if (!isNonEmpty(input[field]))
      issues.push({
        path: "$." + field,
        code: "required",
        message: field + " is required.",
      });
  if (
    !Array.isArray(input.artists) ||
    input.artists.some((artist) => !isNonEmpty(artist))
  )
    issues.push({
      path: "$.artists",
      code: "invalid_artists",
      message: "Artists must be an array of non-empty names.",
    });
  if (!Array.isArray(input.sections))
    issues.push({
      path: "$.sections",
      code: "invalid_sections",
      message: "Sections must be an array.",
    });
  if (!Array.isArray(input.sources))
    issues.push({
      path: "$.sources",
      code: "invalid_sources",
      message: "Sources must be an array.",
    });
  if (input.favorite !== undefined && typeof input.favorite !== "boolean")
    issues.push({
      path: "$.favorite",
      code: "invalid_favorite",
      message: "Favorite must be a boolean.",
    });
  if (input.tags !== undefined) {
    if (
      !Array.isArray(input.tags) ||
      input.tags.length > 32 ||
      input.tags.some((tag) => !isNonEmpty(tag) || Array.from(tag).length > 40)
    ) {
      issues.push({
        path: "$.tags",
        code: "invalid_tags",
        message:
          "Tags must be up to 32 non-empty names of at most 40 characters.",
      });
    } else {
      const normalizedTags = input.tags.map((tag) => tag.trim().toLowerCase());
      if (new Set(normalizedTags).size !== normalizedTags.length)
        issues.push({
          path: "$.tags",
          code: "duplicate_tags",
          message:
            "Tags must be unique, ignoring case and surrounding whitespace.",
        });
    }
  }
  if (!verificationStates.has(input.verification as VerificationState))
    issues.push({
      path: "$.verification",
      code: "invalid_verification",
      message: "Unknown verification state.",
    });
  if (!isIsoDate(input.createdAt))
    issues.push({
      path: "$.createdAt",
      code: "invalid_timestamp",
      message: "createdAt must be an ISO timestamp.",
    });
  if (!isIsoDate(input.updatedAt))
    issues.push({
      path: "$.updatedAt",
      code: "invalid_timestamp",
      message: "updatedAt must be an ISO timestamp.",
    });
  if (input.originalKey !== undefined)
    validateKey(input.originalKey, "$.originalKey", issues);
  if (input.meter !== undefined) validateMeter(input.meter, "$.meter", issues);
  if (
    input.tempoBpm !== undefined &&
    (typeof input.tempoBpm !== "number" ||
      !Number.isFinite(input.tempoBpm) ||
      input.tempoBpm <= 0 ||
      input.tempoBpm > 1000)
  )
    issues.push({
      path: "$.tempoBpm",
      code: "invalid_tempo",
      message: "Tempo must be between 0 and 1000 BPM.",
    });
  if (
    input.capo !== undefined &&
    (!Number.isInteger(input.capo) ||
      Number(input.capo) < 0 ||
      Number(input.capo) > 24)
  )
    issues.push({
      path: "$.capo",
      code: "invalid_capo",
      message: "Capo must be an integer from 0 to 24.",
    });

  const ids = new Set<string>();
  if (Array.isArray(input.sections))
    input.sections.forEach((section, si) => {
      const p = "$.sections[" + si + "]";
      if (!isRecord(section)) {
        issues.push({
          path: p,
          code: "invalid_section",
          message: "Section must be an object.",
        });
        return;
      }
      if (!isNonEmpty(section.id))
        issues.push({
          path: p + ".id",
          code: "required",
          message: "Section ID is required.",
        });
      else if (ids.has(section.id))
        issues.push({
          path: p + ".id",
          code: "duplicate_id",
          message: "Section IDs must be unique within a song.",
        });
      else ids.add(section.id);
      if (!sectionKinds.has(section.kind as SectionKind))
        issues.push({
          path: p + ".kind",
          code: "invalid_section_kind",
          message: "Unknown section kind.",
        });
      if (!Number.isInteger(section.order) || Number(section.order) < 0)
        issues.push({
          path: p + ".order",
          code: "invalid_order",
          message: "Section order must be a non-negative integer.",
        });
      if (!Array.isArray(section.lines)) {
        issues.push({
          path: p + ".lines",
          code: "invalid_lines",
          message: "Section lines must be an array.",
        });
        return;
      }
      if (section.key !== undefined)
        validateKey(section.key, p + ".key", issues);
      if (section.meter !== undefined)
        validateMeter(section.meter, p + ".meter", issues);
      if (
        section.tempoBpm !== undefined &&
        (typeof section.tempoBpm !== "number" ||
          !Number.isFinite(section.tempoBpm) ||
          section.tempoBpm <= 0 ||
          section.tempoBpm > 1000)
      )
        issues.push({
          path: p + ".tempoBpm",
          code: "invalid_tempo",
          message: "Tempo must be between 0 and 1000 BPM.",
        });
      section.lines.forEach((line, li) => {
        const lp = p + ".lines[" + li + "]";
        if (!isRecord(line)) {
          issues.push({
            path: lp,
            code: "invalid_line",
            message: "Line must be an object.",
          });
          return;
        }
        if (!isNonEmpty(line.id))
          issues.push({
            path: lp + ".id",
            code: "required",
            message: "Line ID is required.",
          });
        else if (ids.has(line.id))
          issues.push({
            path: lp + ".id",
            code: "duplicate_id",
            message: "Record IDs must be unique within a song.",
          });
        else ids.add(line.id);
        if (typeof line.text !== "string")
          issues.push({
            path: lp + ".text",
            code: "invalid_text",
            message: "Line text must be a string.",
          });
        if (!Array.isArray(line.chords)) {
          issues.push({
            path: lp + ".chords",
            code: "invalid_chords",
            message: "Chord events must be an array.",
          });
          return;
        }
        line.chords.forEach((chord, ci) => {
          const cp = lp + ".chords[" + ci + "]";
          if (!isRecord(chord)) {
            issues.push({
              path: cp,
              code: "invalid_chord",
              message: "Chord event must be an object.",
            });
            return;
          }
          if (!isNonEmpty(chord.id))
            issues.push({
              path: cp + ".id",
              code: "required",
              message: "Chord event ID is required.",
            });
          else if (ids.has(chord.id))
            issues.push({
              path: cp + ".id",
              code: "duplicate_id",
              message: "Record IDs must be unique within a song.",
            });
          else ids.add(chord.id);
          if (!isNonEmpty(chord.symbol))
            issues.push({
              path: cp + ".symbol",
              code: "required",
              message: "Chord symbol is required.",
            });
          if (
            !isRecord(chord.anchor) ||
            chord.anchor.kind !== "character" ||
            !Number.isInteger(chord.anchor.offset) ||
            Number(chord.anchor.offset) < 0
          )
            issues.push({
              path: cp + ".anchor",
              code: "invalid_anchor",
              message:
                "Anchor must be a non-negative Unicode code-point offset.",
            });
          else if (
            typeof line.text === "string" &&
            Number(chord.anchor.offset) > Array.from(line.text).length
          )
            issues.push({
              path: cp + ".anchor.offset",
              code: "anchor_out_of_range",
              message: "Chord anchor exceeds the lyric line length.",
            });
          if (!provenanceValues.has(chord.provenance as ChordProvenance))
            issues.push({
              path: cp + ".provenance",
              code: "invalid_provenance",
              message: "Unknown chord provenance.",
            });
          if (!verificationStates.has(chord.verification as VerificationState))
            issues.push({
              path: cp + ".verification",
              code: "invalid_verification",
              message: "Unknown verification state.",
            });
          if (
            chord.confidence !== undefined &&
            (chord.provenance === "manual" ||
              typeof chord.confidence !== "number" ||
              !Number.isFinite(chord.confidence) ||
              chord.confidence < 0 ||
              chord.confidence > 1)
          )
            issues.push({
              path: cp + ".confidence",
              code: "invalid_confidence",
              message:
                "Confidence from 0 to 1 is only valid for inferred chord events.",
            });
          for (const field of ["onsetMs", "durationMs"] as const)
            if (
              chord[field] !== undefined &&
              (!Number.isInteger(chord[field]) || Number(chord[field]) < 0)
            )
              issues.push({
                path: cp + "." + field,
                code: "invalid_time",
                message:
                  field + " must be a non-negative integer in milliseconds.",
              });
        });
      });
    });
  if (Array.isArray(input.sources))
    input.sources.forEach((source, i) => {
      const p = "$.sources[" + i + "]";
      if (
        !isRecord(source) ||
        !isNonEmpty(source.id) ||
        !isNonEmpty(source.provider) ||
        !["chart", "metadata", "user-upload", "recording"].includes(
          String(source.sourceType),
        )
      )
        issues.push({
          path: p,
          code: "invalid_source",
          message: "Source requires an ID, provider and supported source type.",
        });
      else if (ids.has(source.id))
        issues.push({
          path: p + ".id",
          code: "duplicate_id",
          message: "Source IDs must be unique within a song.",
        });
      else ids.add(source.id);
    });
  if (issues.length) return { valid: false, issues };
  return { valid: true, value: input as unknown as Song, issues: [] };
}
