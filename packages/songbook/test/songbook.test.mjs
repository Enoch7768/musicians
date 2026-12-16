import test from "node:test";
import assert from "node:assert/strict";
import { saveSong, findSong, removeSong } from "../dist/index.js";
import { validateSong } from "@musicians/song-model";
import { registerSongRepositoryContract } from "./repository-contract.mjs";

const makeSong = (id = "song-1", title = "Example", artists = []) => ({
  schemaVersion: 1,
  id,
  title,
  artists,
  sections: [],
  sources: [],
  verification: "unreviewed",
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z",
});

function memoryRepository() {
  const songs = new Map();
  let failSave = false;
  return {
    async getById(id) {
      const value = songs.get(id);
      return value ? structuredClone(value) : null;
    },
    async list(options = {}) {
      const query = (options.query ?? "").trim().toLocaleLowerCase();
      const matching = [...songs.values()]
        .filter(
          (song) =>
            !query ||
            [song.title, ...song.artists].some((value) =>
              value.toLocaleLowerCase().includes(query),
            ),
        )
        .sort(
          (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
        );
      const limit = Math.min(100, Math.max(1, options.limit ?? 50));
      const offset = options.cursor ? Number(options.cursor) : 0;
      const items = matching
        .slice(offset, offset + limit)
        .map((song) => structuredClone(song));
      return {
        items,
        ...(offset + limit < matching.length
          ? { nextCursor: String(offset + limit) }
          : {}),
      };
    },
    async save(song) {
      if (failSave) {
        failSave = false;
        throw new Error("Injected write failure");
      }
      const validation = validateSong(song);
      if (!validation.valid) throw new TypeError("Invalid song aggregate.");
      songs.set(song.id, structuredClone(validation.value));
    },
    async delete(id) {
      return songs.delete(id);
    },
    async count() {
      return songs.size;
    },
    async replaceAll(values) {
      const validated = values.map((song) => {
        const result = validateSong(song);
        if (!result.valid) throw new TypeError("Invalid song aggregate.");
        return structuredClone(result.value);
      });
      const ids = new Set(validated.map((song) => song.id));
      if (ids.size !== validated.length)
        throw new TypeError("Duplicate song IDs.");
      if (failSave) {
        failSave = false;
        throw new Error("Injected write failure");
      }
      songs.clear();
      for (const song of validated) songs.set(song.id, song);
    },
    failNextSave() {
      failSave = true;
    },
  };
}

registerSongRepositoryContract(test, memoryRepository, makeSong);

test("saveSong validates before writing the aggregate", async () => {
  const repository = memoryRepository();
  const result = await saveSong(repository, makeSong());
  assert.equal(result.saved, true);
  assert.equal(await repository.count(), 1);
});

test("saveSong rejects invalid data without touching storage", async () => {
  const repository = memoryRepository();
  const invalid = makeSong();
  invalid.title = "";
  const result = await saveSong(repository, invalid);
  assert.equal(result.saved, false);
  assert.equal(await repository.count(), 0);
});

test("findSong and removeSong delegate by stable song ID", async () => {
  const repository = memoryRepository();
  await saveSong(repository, makeSong());
  assert.equal((await findSong(repository, "song-1")).title, "Example");
  assert.equal(await removeSong(repository, "song-1"), true);
  assert.equal(await findSong(repository, "song-1"), null);
});
