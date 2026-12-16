import test from "node:test";
import assert from "node:assert/strict";
import { saveSong, findSong, removeSong } from "../dist/index.js";

const makeSong = () => ({
  schemaVersion: 1,
  id: "song-1",
  title: "Example",
  artists: [],
  sections: [],
  sources: [],
  verification: "unreviewed",
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z"
});

function memoryRepository() {
  const songs = new Map();
  return {
    songs,
    async getById(id) { return songs.get(id) ?? null; },
    async list() { return { items: [...songs.values()] }; },
    async save(song) { songs.set(song.id, structuredClone(song)); },
    async delete(id) { return songs.delete(id); },
    async count() { return songs.size; }
  };
}

test("saveSong validates before writing the aggregate", async () => {
  const repository = memoryRepository();
  const result = await saveSong(repository, makeSong());
  assert.equal(result.saved, true);
  assert.equal(repository.songs.size, 1);
});

test("saveSong rejects invalid data without touching storage", async () => {
  const repository = memoryRepository();
  const invalid = makeSong();
  invalid.title = "";
  const result = await saveSong(repository, invalid);
  assert.equal(result.saved, false);
  assert.equal(repository.songs.size, 0);
});

test("findSong and removeSong delegate by stable song ID", async () => {
  const repository = memoryRepository();
  await saveSong(repository, makeSong());
  assert.equal((await findSong(repository, "song-1")).title, "Example");
  assert.equal(await removeSong(repository, "song-1"), true);
  assert.equal(await findSong(repository, "song-1"), null);
});
