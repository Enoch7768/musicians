import {
  SONG_SCHEMA_VERSION,
  validateSong,
  validateSetlist,
  validateSongCollection,
  type Song,
  type Setlist,
  type SongCollection,
} from "@musicians/song-model";
import type { NotebookRepository, SongRepository } from "./index.js";

export const BACKUP_FORMAT = "musicians-notebook-backup" as const;
export const BACKUP_VERSION = 2 as const;
const LEGACY_BACKUP_VERSION = 1;
const MAX_BACKUP_SONGS = 100_000;
const MAX_BACKUP_SETLISTS = 10_000;
const MAX_BACKUP_COLLECTIONS = 10_000;

export interface SongBackup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  songSchemaVersion: typeof SONG_SCHEMA_VERSION;
  exportedAt: string;
  songs: Song[];
  setlists: Setlist[];
  collections: SongCollection[];
}
export interface LegacySongBackup {
  format: typeof BACKUP_FORMAT;
  version: 1;
  songSchemaVersion: typeof SONG_SCHEMA_VERSION;
  exportedAt: string;
  songs: Song[];
}
export type AnySongBackup = SongBackup | LegacySongBackup;

export interface BackupIssue {
  index: number;
  songId?: string;
  message: string;
}
export interface BackupConflict {
  id: string;
  title: string;
  existingUpdatedAt: string;
  incomingUpdatedAt: string;
  identical: boolean;
}
export interface BackupPreview {
  valid: boolean;
  total: number;
  newSongs: number;
  conflicts: BackupConflict[];
  issues: BackupIssue[];
  setlists: number;
  collections: number;
  newSetlists: number;
  newCollections: number;
}
export type ConflictStrategy = "keep-existing" | "replace-existing";

async function readAll(repository: SongRepository): Promise<Song[]> {
  const songs: Song[] = [];
  let cursor: string | undefined;
  do {
    const page = await repository.list({
      limit: 100,
      ...(cursor ? { cursor } : {}),
    });
    songs.push(...page.items);
    cursor = page.nextCursor;
    if (songs.length > MAX_BACKUP_SONGS)
      throw new Error("The library is too large for a single backup file.");
  } while (cursor);
  return songs;
}

function validateRecords<T extends { id: string }>(
  raw: unknown,
  validator: (
    input: unknown,
  ) =>
    | { valid: true; value: T; issues: [] }
    | { valid: false; issues: { path: string; message: string }[] },
  label: string,
  limit: number,
  issues: BackupIssue[],
): T[] {
  if (!Array.isArray(raw)) {
    issues.push({ index: -1, message: `Backup ${label} must be an array.` });
    return [];
  }
  if (raw.length > limit) {
    issues.push({
      index: -1,
      message: `Backup exceeds the ${limit.toLocaleString()}-${label} safety limit.`,
    });
    return [];
  }
  const seen = new Set<string>();
  const values: T[] = [];
  raw.forEach((record, index) => {
    const result = validator(record);
    if (!result.valid) {
      issues.push({
        index,
        message: result.issues
          .map((item) => item.path + ": " + item.message)
          .join("; "),
      });
      return;
    }
    if (seen.has(result.value.id))
      issues.push({
        index,
        message: `Duplicate ${label.slice(0, -1)} ID in backup.`,
      });
    seen.add(result.value.id);
    values.push(result.value);
  });
  return values;
}

export async function exportSongbook(
  repository: NotebookRepository,
): Promise<SongBackup> {
  const [songs, setlists, collections] = await Promise.all([
    readAll(repository),
    repository.listSetlists(),
    repository.listCollections(),
  ]);
  if (
    setlists.length > MAX_BACKUP_SETLISTS ||
    collections.length > MAX_BACKUP_COLLECTIONS
  )
    throw new Error(
      "The notebook contains too many organization records for one backup.",
    );
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    songSchemaVersion: SONG_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    songs,
    setlists,
    collections,
  };
}

export function validateBackup(input: unknown): {
  backup: AnySongBackup | null;
  issues: BackupIssue[];
} {
  const issues: BackupIssue[] = [];
  if (!input || typeof input !== "object" || Array.isArray(input))
    return {
      backup: null,
      issues: [{ index: -1, message: "Backup must be a JSON object." }],
    };
  const value = input as Record<string, unknown>;
  if (value.format !== BACKUP_FORMAT)
    issues.push({
      index: -1,
      message: "This is not a Musician's Notebook backup.",
    });
  if (
    value.version !== LEGACY_BACKUP_VERSION &&
    value.version !== BACKUP_VERSION
  )
    issues.push({ index: -1, message: "Unsupported backup format version." });
  if (value.songSchemaVersion !== SONG_SCHEMA_VERSION)
    issues.push({
      index: -1,
      message: "Unsupported song data schema version.",
    });
  if (issues.length) return { backup: null, issues };
  const songs = validateRecords(
    value.songs,
    validateSong,
    "songs",
    MAX_BACKUP_SONGS,
    issues,
  );
  let setlists: Setlist[] = [];
  let collections: SongCollection[] = [];
  if (value.version === BACKUP_VERSION) {
    setlists = validateRecords(
      value.setlists,
      validateSetlist,
      "setlists",
      MAX_BACKUP_SETLISTS,
      issues,
    );
    collections = validateRecords(
      value.collections,
      validateSongCollection,
      "collections",
      MAX_BACKUP_COLLECTIONS,
      issues,
    );
  }
  if (
    typeof value.exportedAt !== "string" ||
    !Number.isFinite(Date.parse(value.exportedAt))
  )
    issues.push({
      index: -1,
      message: "Backup export timestamp is missing or invalid.",
    });
  if (issues.length) return { backup: null, issues };
  if (value.version === LEGACY_BACKUP_VERSION)
    return { backup: value as unknown as LegacySongBackup, issues: [] };
  return {
    backup: { ...value, songs, setlists, collections } as SongBackup,
    issues: [],
  };
}

export function previewBackup(
  input: unknown,
  existingSongs: Song[],
  existingSetlists: Setlist[] = [],
  existingCollections: SongCollection[] = [],
): BackupPreview {
  const checked = validateBackup(input);
  const invalid = {
    valid: false,
    total: 0,
    newSongs: 0,
    conflicts: [] as BackupConflict[],
    issues: checked.issues,
    setlists: 0,
    collections: 0,
    newSetlists: 0,
    newCollections: 0,
  };
  if (!checked.backup) return invalid;
  const existing = new Map(existingSongs.map((song) => [song.id, song]));
  const conflicts: BackupConflict[] = [];
  let newSongs = 0;
  for (const incoming of checked.backup.songs) {
    const current = existing.get(incoming.id);
    if (!current) {
      newSongs += 1;
      continue;
    }
    conflicts.push({
      id: incoming.id,
      title: incoming.title,
      existingUpdatedAt: current.updatedAt,
      incomingUpdatedAt: incoming.updatedAt,
      identical: JSON.stringify(current) === JSON.stringify(incoming),
    });
  }
  const incomingSetlists =
    "setlists" in checked.backup ? checked.backup.setlists : [];
  const incomingCollections =
    "collections" in checked.backup ? checked.backup.collections : [];
  return {
    valid: true,
    total: checked.backup.songs.length,
    newSongs,
    conflicts,
    issues: [],
    setlists: incomingSetlists.length,
    collections: incomingCollections.length,
    newSetlists: incomingSetlists.filter(
      (item) => !existingSetlists.some((current) => current.id === item.id),
    ).length,
    newCollections: incomingCollections.filter(
      (item) => !existingCollections.some((current) => current.id === item.id),
    ).length,
  };
}

export async function restoreSongbook(
  repository: NotebookRepository,
  input: unknown,
  strategy: ConflictStrategy = "keep-existing",
): Promise<{
  restored: number;
  restoredSetlists: number;
  restoredCollections: number;
  preview: BackupPreview;
}> {
  const checked = validateBackup(input);
  if (!checked.backup) {
    const preview = previewBackup(input, []);
    throw Object.assign(
      new Error("Backup validation failed; nothing was changed."),
      { preview },
    );
  }
  const [existingSongs, existingSetlists, existingCollections] =
    await Promise.all([
      readAll(repository),
      repository.listSetlists(),
      repository.listCollections(),
    ]);
  const preview = previewBackup(
    checked.backup,
    existingSongs,
    existingSetlists,
    existingCollections,
  );
  const songMap = new Map(existingSongs.map((song) => [song.id, song]));
  const setlistMap = new Map(existingSetlists.map((item) => [item.id, item]));
  const collectionMap = new Map(
    existingCollections.map((item) => [item.id, item]),
  );
  for (const song of checked.backup.songs)
    if (strategy === "replace-existing" || !songMap.has(song.id))
      songMap.set(song.id, song);
  const incomingSetlists =
    "setlists" in checked.backup ? checked.backup.setlists : [];
  const incomingCollections =
    "collections" in checked.backup ? checked.backup.collections : [];
  for (const item of incomingSetlists)
    if (strategy === "replace-existing" || !setlistMap.has(item.id))
      setlistMap.set(item.id, item);
  for (const item of incomingCollections)
    if (strategy === "replace-existing" || !collectionMap.has(item.id))
      collectionMap.set(item.id, item);
  await repository.replaceAllNotebook({
    songs: [...songMap.values()],
    setlists: [...setlistMap.values()],
    collections: [...collectionMap.values()],
  });
  return {
    restored: checked.backup.songs.length,
    restoredSetlists: incomingSetlists.length,
    restoredCollections: incomingCollections.length,
    preview,
  };
}
