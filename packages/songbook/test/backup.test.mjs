import test from "node:test";
import assert from "node:assert/strict";
import {
  exportSongbook,
  previewBackup,
  restoreSongbook,
  validateBackup,
} from "../dist/backup.js";
import {
  validateSong,
  validateSetlist,
  validateSongCollection,
} from "@musicians/song-model";

const timestamp = "2026-12-16T10:00:00.000Z";
const makeSong = (id, title, updatedAt = timestamp) => ({
  schemaVersion: 1,
  id,
  title,
  artists: ["Test artist"],
  sections: [],
  sources: [],
  verification: "unreviewed",
  createdAt: timestamp,
  updatedAt,
});
const makeSetlist = (id = "setlist-1", title = "Sunday service") => ({
  schemaVersion: 1,
  id,
  title,
  entries: [{ id: "entry-1", songId: "song-1", order: 0, capoOverride: 2 }],
  createdAt: timestamp,
  updatedAt: timestamp,
});
const makeCollection = (id = "collection-1", name = "Acoustic") => ({
  schemaVersion: 1,
  id,
  name,
  songIds: ["song-1"],
  createdAt: timestamp,
  updatedAt: timestamp,
});
const makeBackup = (songs, setlists = [], collections = []) => ({
  format: "musicians-notebook-backup",
  version: 2,
  songSchemaVersion: 1,
  exportedAt: timestamp,
  songs,
  setlists,
  collections,
});

function memoryRepository(
  initial = [],
  initialSetlists = [],
  initialCollections = [],
) {
  let songs = new Map(
    initial.map((value) => [value.id, structuredClone(value)]),
  );
  let setlists = new Map(
    initialSetlists.map((value) => [value.id, structuredClone(value)]),
  );
  let collections = new Map(
    initialCollections.map((value) => [value.id, structuredClone(value)]),
  );
  const unique = (values, validator) => {
    const checked = values.map((value) => {
      const result = validator(value);
      if (!result.valid) throw new Error("invalid");
      return structuredClone(result.value);
    });
    if (new Set(checked.map((value) => value.id)).size !== checked.length)
      throw new Error("duplicate");
    return checked;
  };
  return {
    async list({ limit = 50, cursor } = {}) {
      const values = [...songs.values()].sort((a, b) =>
        a.title.localeCompare(b.title),
      );
      const offset = cursor ? Number(cursor) : 0;
      return {
        items: values
          .slice(offset, offset + limit)
          .map((value) => structuredClone(value)),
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
      const result = validateSong(song);
      if (!result.valid) throw new Error("invalid");
      songs.set(song.id, structuredClone(result.value));
    },
    async delete(id) {
      return songs.delete(id);
    },
    async replaceAll(values) {
      songs = new Map(
        unique(values, validateSong).map((value) => [value.id, value]),
      );
    },
    async getSetlist(id) {
      return setlists.has(id) ? structuredClone(setlists.get(id)) : null;
    },
    async listSetlists() {
      return [...setlists.values()].map((value) => structuredClone(value));
    },
    async saveSetlist(value) {
      const result = validateSetlist(value);
      if (!result.valid) throw new Error("invalid");
      setlists.set(value.id, structuredClone(result.value));
    },
    async deleteSetlist(id) {
      return setlists.delete(id);
    },
    async replaceAllSetlists(values) {
      setlists = new Map(
        unique(values, validateSetlist).map((value) => [value.id, value]),
      );
    },
    async getCollection(id) {
      return collections.has(id) ? structuredClone(collections.get(id)) : null;
    },
    async listCollections() {
      return [...collections.values()].map((value) => structuredClone(value));
    },
    async saveCollection(value) {
      const result = validateSongCollection(value);
      if (!result.valid) throw new Error("invalid");
      collections.set(value.id, structuredClone(result.value));
    },
    async deleteCollection(id) {
      return collections.delete(id);
    },
    async replaceAllCollections(values) {
      collections = new Map(
        unique(values, validateSongCollection).map((value) => [
          value.id,
          value,
        ]),
      );
    },
    async replaceAllNotebook(snapshot) {
      const nextSongs = unique(snapshot.songs, validateSong);
      const nextSetlists = unique(snapshot.setlists, validateSetlist);
      const nextCollections = unique(
        snapshot.collections,
        validateSongCollection,
      );
      songs = new Map(nextSongs.map((value) => [value.id, value]));
      setlists = new Map(nextSetlists.map((value) => [value.id, value]));
      collections = new Map(nextCollections.map((value) => [value.id, value]));
    },
    inspect() {
      return {
        songs: [...songs.values()],
        setlists: [...setlists.values()],
        collections: [...collections.values()],
      };
    },
  };
}

test("export includes songs, setlists and collections in backup format v2", async () => {
  const repository = memoryRepository(
    [makeSong("b", "Beta"), makeSong("a", "Alpha")],
    [makeSetlist()],
    [makeCollection()],
  );
  const backup = await exportSongbook(repository);
  assert.equal(backup.format, "musicians-notebook-backup");
  assert.equal(backup.version, 2);
  assert.deepEqual(
    backup.songs.map((song) => song.id),
    ["a", "b"],
  );
  assert.equal(backup.setlists.length, 1);
  assert.equal(backup.collections.length, 1);
  assert.equal(validateBackup(backup).backup.setlists.length, 1);
});

test("preview reports song conflicts and organization record counts without writing", () => {
  const existing = [
    makeSong("same", "Old title"),
    makeSong("local", "Local only"),
  ];
  const backup = makeBackup(
    [makeSong("same", "New title"), makeSong("new", "New song")],
    [makeSetlist()],
    [makeCollection()],
  );
  const preview = previewBackup(backup, existing);
  assert.equal(preview.valid, true);
  assert.equal(preview.newSongs, 1);
  assert.equal(preview.conflicts.length, 1);
  assert.equal(preview.conflicts[0].title, "New title");
  assert.equal(preview.setlists, 1);
  assert.equal(preview.collections, 1);
});

test("restore merges all record families and keeps matching IDs by default", async () => {
  const repository = memoryRepository(
    [makeSong("same", "Local version")],
    [makeSetlist("same-setlist", "Local setlist")],
    [makeCollection("same-collection", "Local collection")],
  );
  const backup = makeBackup(
    [makeSong("same", "Backup version"), makeSong("new", "New song")],
    [
      makeSetlist("same-setlist", "Backup setlist"),
      makeSetlist("new-setlist", "New setlist"),
    ],
    [
      makeCollection("same-collection", "Backup collection"),
      makeCollection("new-collection", "New collection"),
    ],
  );
  const result = await restoreSongbook(repository, backup);
  assert.equal(result.restored, 2);
  assert.equal(result.restoredSetlists, 2);
  assert.equal(result.restoredCollections, 2);
  const state = repository.inspect();
  assert.equal(
    state.songs.find((value) => value.id === "same").title,
    "Local version",
  );
  assert.equal(
    state.setlists.find((value) => value.id === "same-setlist").title,
    "Local setlist",
  );
  assert.equal(
    state.collections.find((value) => value.id === "same-collection").name,
    "Local collection",
  );
  assert.ok(state.songs.some((value) => value.id === "new"));
  assert.ok(state.setlists.some((value) => value.id === "new-setlist"));
  assert.ok(state.collections.some((value) => value.id === "new-collection"));
});

test("replace-existing replaces matching IDs across songs, setlists and collections", async () => {
  const repository = memoryRepository(
    [makeSong("same", "Local")],
    [makeSetlist("same-setlist", "Local")],
    [makeCollection("same-collection", "Local")],
  );
  await restoreSongbook(
    repository,
    makeBackup(
      [makeSong("same", "Backup")],
      [makeSetlist("same-setlist", "Backup")],
      [makeCollection("same-collection", "Backup")],
    ),
    "replace-existing",
  );
  const state = repository.inspect();
  assert.equal(state.songs[0].title, "Backup");
  assert.equal(state.setlists[0].title, "Backup");
  assert.equal(state.collections[0].name, "Backup");
});

test("legacy v1 song-only backup restores without deleting local setlists or collections", async () => {
  const repository = memoryRepository(
    [makeSong("local", "Local")],
    [makeSetlist()],
    [makeCollection()],
  );
  const legacy = {
    format: "musicians-notebook-backup",
    version: 1,
    songSchemaVersion: 1,
    exportedAt: timestamp,
    songs: [makeSong("imported", "Imported")],
  };
  assert.equal(validateBackup(legacy).backup.version, 1);
  await restoreSongbook(repository, legacy);
  const state = repository.inspect();
  assert.ok(state.songs.some((value) => value.id === "imported"));
  assert.equal(state.setlists.length, 1);
  assert.equal(state.collections.length, 1);
});

test("invalid organization records are rejected before any library changes", async () => {
  const repository = memoryRepository(
    [makeSong("safe", "Keep safe")],
    [makeSetlist()],
    [makeCollection()],
  );
  const invalid = makeBackup(
    [makeSong("new", "New")],
    [
      {
        ...makeSetlist(),
        entries: [{ id: "bad", songId: "song-1", order: -1 }],
      },
    ],
    [makeCollection()],
  );
  await assert.rejects(
    restoreSongbook(repository, invalid),
    /validation failed/i,
  );
  const state = repository.inspect();
  assert.equal(state.songs.length, 1);
  assert.equal(state.songs[0].id, "safe");
  assert.equal(state.setlists.length, 1);
  assert.equal(state.collections.length, 1);
});

test("invalid direct notebook snapshot leaves all record families untouched", async () => {
  const repository = memoryRepository(
    [makeSong("safe", "Keep safe")],
    [makeSetlist()],
    [makeCollection()],
  );
  const before = repository.inspect();
  await assert.rejects(
    repository.replaceAllNotebook({
      songs: [makeSong("replacement", "Replacement")],
      setlists: [],
      collections: [{ ...makeCollection(), songIds: ["x", "x"] }],
    }),
  );
  assert.deepEqual(repository.inspect(), before);
});

test("backup validation rejects unsupported versions before inspecting records", () => {
  const result = validateBackup({
    format: "musicians-notebook-backup",
    version: 99,
    songSchemaVersion: 1,
    exportedAt: timestamp,
    songs: [],
  });
  assert.equal(result.backup, null);
  assert.match(result.issues[0].message, /unsupported backup format version/i);
});

test("backup validation rejects duplicate song and organization IDs", () => {
  const duplicateSong = makeSong("dup", "One");
  const result = validateBackup(
    makeBackup(
      [duplicateSong, duplicateSong],
      [makeSetlist(), makeSetlist()],
      [],
    ),
  );
  assert.equal(result.backup, null);
  assert.ok(
    result.issues.some((issue) => /duplicate song ID/i.test(issue.message)),
  );
  assert.ok(
    result.issues.some((issue) => /duplicate setlist ID/i.test(issue.message)),
  );
});
