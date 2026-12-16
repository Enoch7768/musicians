import test from "node:test";
import assert from "node:assert/strict";
import {
  exportSongbook,
  previewBackup,
  restoreSongbook,
  validateBackup,
} from "../dist/backup.js";
import { validateSong } from "@musicians/song-model";

const makeSong = (id, title, updatedAt = "2026-12-16T10:00:00.000Z") => ({
  schemaVersion: 1,
  id,
  title,
  artists: ["Test artist"],
  sections: [],
  sources: [],
  verification: "unreviewed",
  createdAt: "2026-12-16T09:00:00.000Z",
  updatedAt,
});

function memoryRepository(initial = []) {
  let songs = new Map(initial.map((song) => [song.id, structuredClone(song)]));
  return {
    async list({ limit = 50, cursor } = {}) {
      const values = [...songs.values()].sort((a, b) =>
        a.title.localeCompare(b.title),
      );
      const offset = cursor ? Number(cursor) : 0;
      return {
        items: values
          .slice(offset, offset + limit)
          .map((song) => structuredClone(song)),
        ...(offset + limit < values.length
          ? { nextCursor: String(offset + limit) }
          : {}),
      };
    },
    async getById(id) {
      return songs.has(id) ? structuredClone(songs.get(id)) : null;
    },
    async count() {
      return songs.size;
    },
    async save(song) {
      songs.set(song.id, structuredClone(song));
    },
    async delete(id) {
      return songs.delete(id);
    },
    async replaceAll(values) {
      const checked = values.map((song) => {
        const result = validateSong(song);
        if (!result.valid) throw new Error("invalid");
        return structuredClone(result.value);
      });
      if (new Set(checked.map((song) => song.id)).size !== checked.length)
        throw new Error("duplicate");
      songs = new Map(checked.map((song) => [song.id, song]));
    },
  };
}

test("export includes the complete library in a versioned portable backup", async () => {
  const repository = memoryRepository([
    makeSong("b", "Beta"),
    makeSong("a", "Alpha"),
  ]);
  const backup = await exportSongbook(repository);
  assert.equal(backup.format, "musicians-notebook-backup");
  assert.equal(backup.version, 1);
  assert.deepEqual(
    backup.songs.map((song) => song.id),
    ["a", "b"],
  );
  assert.equal(validateBackup(backup).backup.songs.length, 2);
});

test("preview identifies new songs and ID conflicts without writing", async () => {
  const existing = [
    makeSong("same", "Old title"),
    makeSong("local", "Local only"),
  ];
  const backup = {
    format: "musicians-notebook-backup",
    version: 1,
    songSchemaVersion: 1,
    exportedAt: "2026-12-16T12:00:00.000Z",
    songs: [
      makeSong("same", "New title", "2026-12-16T11:00:00.000Z"),
      makeSong("new", "New song"),
    ],
  };
  const preview = previewBackup(backup, existing);
  assert.equal(preview.valid, true);
  assert.equal(preview.newSongs, 1);
  assert.equal(preview.conflicts.length, 1);
  assert.equal(preview.conflicts[0].title, "New title");
});

test("restore keeps existing conflicts by default and adds new songs atomically", async () => {
  const repository = memoryRepository([makeSong("same", "Local version")]);
  const backup = {
    format: "musicians-notebook-backup",
    version: 1,
    songSchemaVersion: 1,
    exportedAt: "2026-12-16T12:00:00.000Z",
    songs: [makeSong("same", "Backup version"), makeSong("new", "New song")],
  };
  const result = await restoreSongbook(repository, backup);
  assert.equal(result.restored, 2);
  assert.equal((await repository.getById("same")).title, "Local version");
  assert.equal((await repository.getById("new")).title, "New song");
});

test("restore can replace conflicting records from the backup", async () => {
  const repository = memoryRepository([
    makeSong("same", "Local version"),
    makeSong("keep", "Keep"),
  ]);
  const backup = {
    format: "musicians-notebook-backup",
    version: 1,
    songSchemaVersion: 1,
    exportedAt: "2026-12-16T12:00:00.000Z",
    songs: [makeSong("same", "Backup version")],
  };
  await restoreSongbook(repository, backup, "replace-existing");
  assert.equal((await repository.getById("same")).title, "Backup version");
  assert.equal(await repository.count(), 2);
});

test("invalid backup is rejected before storage changes", async () => {
  const repository = memoryRepository([makeSong("safe", "Keep safe")]);
  const invalid = {
    format: "musicians-notebook-backup",
    version: 1,
    songSchemaVersion: 1,
    exportedAt: "2026-12-16T12:00:00.000Z",
    songs: [makeSong("bad", "")],
  };
  await assert.rejects(
    restoreSongbook(repository, invalid),
    /validation failed/i,
  );
  assert.equal(await repository.count(), 1);
  assert.equal((await repository.getById("safe")).title, "Keep safe");
});

test("backup validation rejects unsupported versions before inspecting song records", () => {
  const duplicate = makeSong("dup", "One");
  const result = validateBackup({
    format: "musicians-notebook-backup",
    version: 99,
    songSchemaVersion: 1,
    exportedAt: "2026-12-16T12:00:00.000Z",
    songs: [duplicate, duplicate],
  });
  assert.equal(result.backup, null);
  assert.match(result.issues[0].message, /unsupported backup format version/i);
});

test("backup validation rejects duplicate song IDs within a supported backup", () => {
  const duplicate = makeSong("dup", "One");
  const result = validateBackup({
    format: "musicians-notebook-backup",
    version: 1,
    songSchemaVersion: 1,
    exportedAt: "2026-12-16T12:00:00.000Z",
    songs: [duplicate, duplicate],
  });
  assert.equal(result.backup, null);
  assert.ok(
    result.issues.some((issue) => /duplicate song id/i.test(issue.message)),
  );
});
