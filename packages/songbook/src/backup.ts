import {
  SONG_SCHEMA_VERSION,
  validateSong,
  type Song,
} from "@musicians/song-model";
import type { SongRepository } from "./index.js";

export const BACKUP_FORMAT = "musicians-notebook-backup" as const;
export const BACKUP_VERSION = 1 as const;
const MAX_BACKUP_SONGS = 100_000;

export interface SongBackup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  songSchemaVersion: typeof SONG_SCHEMA_VERSION;
  exportedAt: string;
  songs: Song[];
}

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
}

export type ConflictStrategy = "keep-existing" | "replace-existing";

export async function exportSongbook(
  repository: SongRepository,
): Promise<SongBackup> {
  const songs: Song[] = [];
  let cursor: string | undefined;
  do {
    const page = await repository.list({
      limit: 100,
      ...(cursor ? { cursor } : {}),
    });
    songs.push(...page.items);
    cursor = page.nextCursor;
    if (songs.length > MAX_BACKUP_SONGS) {
      throw new Error("The library is too large for a single backup file.");
    }
  } while (cursor);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    songSchemaVersion: SONG_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    songs,
  };
}

export function validateBackup(input: unknown): {
  backup: SongBackup | null;
  issues: BackupIssue[];
} {
  const issues: BackupIssue[] = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {
      backup: null,
      issues: [{ index: -1, message: "Backup must be a JSON object." }],
    };
  }
  const value = input as Record<string, unknown>;
  if (value.format !== BACKUP_FORMAT)
    issues.push({
      index: -1,
      message: "This is not a Musician's Notebook backup.",
    });
  if (value.version !== BACKUP_VERSION)
    issues.push({ index: -1, message: "Unsupported backup format version." });
  if (value.songSchemaVersion !== SONG_SCHEMA_VERSION)
    issues.push({
      index: -1,
      message: "Unsupported song data schema version.",
    });
  if (!Array.isArray(value.songs))
    issues.push({ index: -1, message: "Backup songs must be an array." });
  if (Array.isArray(value.songs) && value.songs.length > MAX_BACKUP_SONGS)
    issues.push({
      index: -1,
      message: "Backup exceeds the 100,000-song safety limit.",
    });
  if (issues.length || !Array.isArray(value.songs))
    return { backup: null, issues };

  const seen = new Set<string>();
  value.songs.forEach((raw, index) => {
    const result = validateSong(raw);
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
        songId: result.value.id,
        message: "Duplicate song ID in backup.",
      });
    seen.add(result.value.id);
  });
  if (
    typeof value.exportedAt !== "string" ||
    !Number.isFinite(Date.parse(value.exportedAt))
  ) {
    issues.push({
      index: -1,
      message: "Backup export timestamp is missing or invalid.",
    });
  }
  if (issues.length) return { backup: null, issues };
  return { backup: value as unknown as SongBackup, issues: [] };
}

export function previewBackup(
  input: unknown,
  existingSongs: Song[],
): BackupPreview {
  const checked = validateBackup(input);
  if (!checked.backup) {
    return {
      valid: false,
      total: 0,
      newSongs: 0,
      conflicts: [],
      issues: checked.issues,
    };
  }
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
  return {
    valid: true,
    total: checked.backup.songs.length,
    newSongs,
    conflicts,
    issues: [],
  };
}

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
  } while (cursor);
  return songs;
}

/** Validate and stage the full target snapshot before one atomic adapter replacement. */
export async function restoreSongbook(
  repository: SongRepository,
  input: unknown,
  strategy: ConflictStrategy = "keep-existing",
): Promise<{ restored: number; preview: BackupPreview }> {
  const backup = validateBackup(input);
  if (!backup.backup) {
    const preview: BackupPreview = {
      valid: false,
      total: 0,
      newSongs: 0,
      conflicts: [],
      issues: backup.issues,
    };
    throw Object.assign(
      new Error("Backup validation failed; nothing was changed."),
      { preview },
    );
  }
  const existingSongs = await readAll(repository);
  const preview = previewBackup(backup.backup, existingSongs);
  const existing = new Map(existingSongs.map((song) => [song.id, song]));
  let target: Song[];
  if (strategy === "keep-existing") {
    for (const song of backup.backup.songs)
      if (!existing.has(song.id)) existing.set(song.id, song);
    target = [...existing.values()];
  } else {
    for (const song of backup.backup.songs) existing.set(song.id, song);
    target = [...existing.values()];
  }
  await repository.replaceAll(target);
  return { restored: backup.backup.songs.length, preview };
}
