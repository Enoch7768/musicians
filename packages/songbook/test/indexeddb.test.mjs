import test from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { IndexedDbSongRepository } from "../dist/indexeddb.js";
import {
  registerSongRepositoryContract,
  registerOrganizationRepositoryContract,
} from "./repository-contract.mjs";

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

let databaseNumber = 0;
async function createRepository() {
  databaseNumber += 1;
  return IndexedDbSongRepository.open({
    factory: new IDBFactory(),
    name: `songbook-contract-${databaseNumber}`,
  });
}

registerSongRepositoryContract(test, createRepository, makeSong);

const makeSetlist = (id = "setlist-1") => ({
  schemaVersion: 1,
  id,
  title: "Sunday service",
  entries: [
    { id: "entry-1", songId: "song-1", order: 0, capoOverride: 2 },
    { id: "entry-2", songId: "song-2", order: 1, tempoBpmOverride: 96 },
  ],
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z",
});

const makeCollection = (id = "collection-1") => ({
  schemaVersion: 1,
  id,
  name: "Acoustic set",
  songIds: ["song-1", "song-2"],
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z",
});

registerOrganizationRepositoryContract(
  test,
  createRepository,
  makeSetlist,
  makeCollection,
);

test("IndexedDB rejects cursors from a different search", async () => {
  const repository = await createRepository();
  await repository.save(makeSong("one", "Alpha"));
  await repository.save(makeSong("two", "Alpine"));
  const page = await repository.list({ query: "Al", limit: 1 });
  if (!page.nextCursor) throw new Error("Expected a continuation cursor.");
  await assert.rejects(
    repository.list({ query: "Alp", limit: 1, cursor: page.nextCursor }),
  );
});

test("IndexedDB refuses invalid direct writes without replacing saved data", async () => {
  const repository = await createRepository();
  await repository.save(makeSong("stable", "Saved title"));
  await assert.rejects(
    repository.save(makeSong("stable", "")),
    /invalid song aggregate/i,
  );
  const saved = await repository.getById("stable");
  if (saved?.title !== "Saved title")
    throw new Error("Invalid write changed the saved aggregate.");
});

test("IndexedDB data survives closing and reopening the same database", async () => {
  const factory = new IDBFactory();
  const name = "songbook-reopen-durability";
  const first = await IndexedDbSongRepository.open({ factory, name });
  const song = makeSong("durable-song", "Durable");
  await first.save(song);
  first.close();

  const reopened = await IndexedDbSongRepository.open({ factory, name });
  assert.deepEqual(await reopened.getById(song.id), song);
  assert.equal(await reopened.count(), 1);
  reopened.close();
});

test("IndexedDB version changes close older repository connections", async () => {
  const factory = new IDBFactory();
  const name = "songbook-version-change";
  const older = await IndexedDbSongRepository.open({
    factory,
    name,
    version: 1,
  });
  const newer = await IndexedDbSongRepository.open({
    factory,
    name,
    version: 2,
  });
  assert.equal(await newer.count(), 0);
  await assert.rejects(older.count());
  newer.close();
});

test("IndexedDB persists setlists and collections across close/reopen", async () => {
  const factory = new IDBFactory();
  const name = "songbook-organizations-durable";
  const first = await IndexedDbSongRepository.open({ factory, name });
  const setlist = makeSetlist();
  const collection = makeCollection();
  await first.saveSetlist(setlist);
  await first.saveCollection(collection);
  first.close();

  const reopened = await IndexedDbSongRepository.open({ factory, name });
  assert.deepEqual(await reopened.getSetlist(setlist.id), setlist);
  assert.deepEqual(await reopened.listSetlists(), [setlist]);
  assert.deepEqual(await reopened.getCollection(collection.id), collection);
  assert.deepEqual(await reopened.listCollections(), [collection]);
  reopened.close();
});

test("IndexedDB rejects invalid and duplicate organization records without changing saved records", async () => {
  const repository = await createRepository();
  const setlist = makeSetlist();
  const collection = makeCollection();
  await repository.saveSetlist(setlist);
  await repository.saveCollection(collection);
  await assert.rejects(
    repository.saveSetlist({
      ...setlist,
      entries: [{ ...setlist.entries[0], order: -1 }],
    }),
  );
  await assert.rejects(
    repository.saveCollection({ ...collection, songIds: ["song-1", "song-1"] }),
  );
  await assert.rejects(repository.replaceAllSetlists([setlist, setlist]));
  await assert.rejects(
    repository.replaceAllCollections([collection, collection]),
  );
  assert.deepEqual(await repository.getSetlist(setlist.id), setlist);
  assert.deepEqual(await repository.getCollection(collection.id), collection);
});

test("IndexedDB version 1 song libraries upgrade without losing songs", async () => {
  const factory = new IDBFactory();
  const name = "songbook-v1-to-v2-upgrade";
  const old = await IndexedDbSongRepository.open({ factory, name, version: 1 });
  const song = makeSong("upgrade-song", "Keep me");
  await old.save(song);
  old.close();

  const upgraded = await IndexedDbSongRepository.open({
    factory,
    name,
    version: 2,
  });
  assert.deepEqual(await upgraded.getById(song.id), song);
  await upgraded.saveSetlist(makeSetlist());
  await upgraded.saveCollection(makeCollection());
  assert.equal((await upgraded.listSetlists()).length, 1);
  assert.equal((await upgraded.listCollections()).length, 1);
  upgraded.close();
});

test("IndexedDB replaces songs, setlists and collections in one atomic transaction", async () => {
  const repository = await createRepository();
  const originalSong = makeSong("old-song", "Old song");
  const originalSetlist = makeSetlist("old-setlist");
  const originalCollection = makeCollection("old-collection");
  await repository.save(originalSong);
  await repository.saveSetlist(originalSetlist);
  await repository.saveCollection(originalCollection);
  await repository.replaceAllNotebook({
    songs: [makeSong("new-song", "New song")],
    setlists: [makeSetlist("new-setlist")],
    collections: [makeCollection("new-collection")],
  });
  assert.equal(await repository.getById("old-song"), null);
  assert.equal((await repository.list()).items[0].id, "new-song");
  assert.equal(await repository.getSetlist("old-setlist"), null);
  assert.equal((await repository.listSetlists())[0].id, "new-setlist");
  assert.equal(await repository.getCollection("old-collection"), null);
  assert.equal((await repository.listCollections())[0].id, "new-collection");
  repository.close();
});

test("IndexedDB validates all notebook records before snapshot replacement", async () => {
  const repository = await createRepository();
  const song = makeSong("safe-song", "Safe");
  const setlist = makeSetlist("safe-setlist");
  const collection = makeCollection("safe-collection");
  await repository.replaceAllNotebook({
    songs: [song],
    setlists: [setlist],
    collections: [collection],
  });
  await assert.rejects(
    repository.replaceAllNotebook({
      songs: [makeSong("replacement", "Replacement")],
      setlists: [],
      collections: [{ ...collection, songIds: ["duplicate", "duplicate"] }],
    }),
  );
  assert.deepEqual(await repository.getById(song.id), song);
  assert.deepEqual(await repository.getSetlist(setlist.id), setlist);
  assert.deepEqual(await repository.getCollection(collection.id), collection);
  repository.close();
});
test("IndexedDB song deletion removes organization references atomically", async () => {
  const repository = await createRepository();
  const song = makeSong("song-to-delete", "Delete me");
  const retained = makeSong("song-to-keep", "Keep me");
  await repository.save(song);
  await repository.save(retained);
  const setlist = {
    ...makeSetlist("cleanup-setlist"),
    entries: [
      { id: "remove-1", songId: song.id, order: 0, capoOverride: 3 },
      { id: "keep-1", songId: retained.id, order: 1 },
      { id: "remove-2", songId: song.id, order: 2, tempoBpmOverride: 88 },
      { id: "keep-2", songId: retained.id, order: 3 },
    ],
  };
  const collection = {
    ...makeCollection("cleanup-collection"),
    songIds: [song.id, retained.id],
  };
  await repository.saveSetlist(setlist);
  await repository.saveCollection(collection);

  assert.equal(await repository.delete(song.id), true);
  assert.equal(await repository.delete(song.id), false);
  assert.equal(await repository.getById(song.id), null);
  assert.deepEqual(
    (await repository.getSetlist(setlist.id)).entries.map((entry) => ({
      id: entry.id,
      songId: entry.songId,
      order: entry.order,
    })),
    [
      { id: "keep-1", songId: retained.id, order: 0 },
      { id: "keep-2", songId: retained.id, order: 1 },
    ],
  );
  assert.deepEqual(
    (await repository.getCollection(collection.id)).songIds,
    [retained.id],
  );
  assert.equal(await repository.getById(retained.id) !== null, true);
  repository.close();
});

