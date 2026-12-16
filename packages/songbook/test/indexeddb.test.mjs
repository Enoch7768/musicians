import test from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { IndexedDbSongRepository } from "../dist/indexeddb.js";
import { registerSongRepositoryContract } from "./repository-contract.mjs";

const makeSong = (id = "song-1", title = "Example", artists = []) => ({
  schemaVersion: 1, id, title, artists, sections: [], sources: [],
  verification: "unreviewed",
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z"
});

let databaseNumber = 0;
async function createRepository() {
  databaseNumber += 1;
  return IndexedDbSongRepository.open({
    factory: new IDBFactory(),
    name: `songbook-contract-${databaseNumber}`
  });
}

registerSongRepositoryContract(test, createRepository, makeSong);

test("IndexedDB rejects cursors from a different search", async () => {
  const repository = await createRepository();
  await repository.save(makeSong("one", "Alpha"));
  await repository.save(makeSong("two", "Alpine"));
  const page = await repository.list({ query: "Al", limit: 1 });
  if (!page.nextCursor) throw new Error("Expected a continuation cursor.");
  await import("node:assert/strict").then(({ default: assert }) =>
    assert.rejects(repository.list({ query: "Alp", limit: 1, cursor: page.nextCursor }))
  );
});

test("IndexedDB refuses invalid direct writes without replacing saved data", async () => {
  const repository = await createRepository();
  await repository.save(makeSong("stable", "Saved title"));
  await import("node:assert/strict").then(({ default: assert }) =>
    assert.rejects(repository.save(makeSong("stable", "")), /invalid song aggregate/i)
  );
  const saved = await repository.getById("stable");
  if (saved?.title !== "Saved title") throw new Error("Invalid write changed the saved aggregate.");
});
