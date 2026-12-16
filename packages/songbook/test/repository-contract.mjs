import assert from "node:assert/strict";

/** Register the same behavioral contract against every repository adapter. */
export function registerSongRepositoryContract(
  test,
  createRepository,
  makeSong,
) {
  test("contract: empty libraries return an empty first page and zero count", async () => {
    const repository = await createRepository();
    assert.equal(await repository.count(), 0);
    assert.deepEqual(await repository.list(), { items: [] });
  });

  test("contract: create, read, replace and delete preserve aggregate identity", async () => {
    const repository = await createRepository();
    const first = makeSong("song-b", "Beta");
    await repository.save(first);
    assert.equal((await repository.getById(first.id)).title, "Beta");
    await repository.save({
      ...first,
      title: "Beta revised",
      updatedAt: "2026-12-16T11:00:00.000Z",
    });
    assert.equal(await repository.count(), 1);
    assert.equal((await repository.getById(first.id)).title, "Beta revised");
    assert.equal(await repository.delete(first.id), true);
    assert.equal(await repository.delete(first.id), false);
    assert.equal(await repository.getById(first.id), null);
  });

  test("contract: list is stable, searchable and paginated", async () => {
    const repository = await createRepository();
    await repository.save(makeSong("song-c", "Gamma", ["The Trio"]));
    await repository.save(makeSong("song-a", "Alpha", ["The Quartet"]));
    await repository.save(makeSong("song-b", "Beta", ["The Trio"]));
    const first = await repository.list({ limit: 2 });
    assert.deepEqual(
      first.items.map((song) => song.id),
      ["song-a", "song-b"],
    );
    assert.ok(first.nextCursor);
    const second = await repository.list({
      limit: 2,
      cursor: first.nextCursor,
    });
    assert.deepEqual(
      second.items.map((song) => song.id),
      ["song-c"],
    );
    assert.equal(second.nextCursor, undefined);
    const searched = await repository.list({ query: "trio" });
    assert.deepEqual(
      searched.items.map((song) => song.id),
      ["song-b", "song-c"],
    );
  });

  test("contract: Unicode anchors and source provenance survive round trips", async () => {
    const repository = await createRepository();
    const song = makeSong("song-unicode", "🌍 Song");
    song.sections = [
      {
        id: "section-1",
        kind: "verse",
        order: 0,
        lines: [
          {
            id: "line-1",
            text: "Hello 🌍 world",
            chords: [
              {
                id: "chord-1",
                symbol: "Cmaj7",
                anchor: { kind: "character", offset: 6 },
                provenance: "imported-chart",
                verification: "needs-review",
                sourceId: "source-1",
              },
            ],
          },
        ],
      },
    ];
    song.sources = [
      {
        id: "source-1",
        provider: "manual-import",
        sourceType: "chart",
        attribution: "User supplied",
        arrangement: "Live version",
      },
    ];
    await repository.save(song);
    assert.deepEqual(await repository.getById(song.id), song);
  });

  test("contract: favorites and tags survive aggregate round trips", async () => {
    const repository = await createRepository();
    const song = makeSong("song-organized", "Organized");
    song.favorite = true;
    song.tags = ["worship", "acoustic"];
    await repository.save(song);
    assert.deepEqual(await repository.getById(song.id), song);
  });

  test("contract: replaceAll atomically replaces the library and rejects invalid snapshots", async () => {
    const repository = await createRepository();
    await repository.save(makeSong("existing", "Existing"));
    await repository.replaceAll([makeSong("replacement", "Replacement")]);
    assert.equal(await repository.getById("existing"), null);
    assert.equal(
      (await repository.getById("replacement")).title,
      "Replacement",
    );
    await assert.rejects(repository.replaceAll([makeSong("invalid", "")]));
    assert.equal(await repository.count(), 1);
    assert.equal(
      (await repository.getById("replacement")).title,
      "Replacement",
    );
  });

  test("contract: failed aggregate writes leave the previous value intact", async () => {
    const repository = await createRepository();
    const original = makeSong("song-atomic", "Original");
    await repository.save(original);
    await assert.rejects(repository.save({ ...original, title: "" }));
    assert.equal((await repository.getById(original.id)).title, "Original");
    if (typeof repository.failNextSave === "function") {
      repository.failNextSave();
      await assert.rejects(
        repository.save({ ...original, title: "Injected failure" }),
      );
      assert.equal((await repository.getById(original.id)).title, "Original");
    }
  });
}

/** Exercise setlist and collection persistence through the same adapter contract. */
export function registerOrganizationRepositoryContract(
  test,
  createRepository,
  makeSetlist,
  makeCollection,
) {
  test("organization contract: setlists support ordered CRUD and repeated songs", async () => {
    const repository = await createRepository();
    const setlist = makeSetlist("setlist-b");
    setlist.entries = [
      { id: "entry-1", songId: "same-song", order: 0, capoOverride: 2 },
      { id: "entry-2", songId: "same-song", order: 1, tempoBpmOverride: 96 },
    ];
    await repository.saveSetlist(setlist);
    assert.deepEqual(await repository.getSetlist(setlist.id), setlist);
    assert.deepEqual(await repository.listSetlists(), [setlist]);

    const revised = {
      ...setlist,
      title: "Sunday evening",
      entries: [...setlist.entries].reverse().map((entry, order) => ({
        ...entry,
        order,
      })),
      updatedAt: "2026-12-16T11:00:00.000Z",
    };
    await repository.saveSetlist(revised);
    assert.deepEqual(await repository.getSetlist(setlist.id), revised);
    assert.equal(await repository.deleteSetlist(setlist.id), true);
    assert.equal(await repository.deleteSetlist(setlist.id), false);
    assert.equal(await repository.getSetlist(setlist.id), null);
  });

  test("organization contract: collections support CRUD and unique song membership", async () => {
    const repository = await createRepository();
    const collection = makeCollection("collection-b");
    await repository.saveCollection(collection);
    assert.deepEqual(await repository.getCollection(collection.id), collection);
    assert.deepEqual(await repository.listCollections(), [collection]);

    const revised = {
      ...collection,
      name: "Acoustic favourites",
      songIds: ["song-2", "song-3"],
      updatedAt: "2026-12-16T11:00:00.000Z",
    };
    await repository.saveCollection(revised);
    assert.deepEqual(await repository.getCollection(collection.id), revised);
    await assert.rejects(
      repository.saveCollection({ ...revised, songIds: ["song-2", "song-2"] }),
    );
    assert.deepEqual(await repository.getCollection(collection.id), revised);
    assert.equal(await repository.deleteCollection(collection.id), true);
    assert.equal(await repository.deleteCollection(collection.id), false);
    assert.equal(await repository.getCollection(collection.id), null);
  });

  test("organization contract: invalid setlists and collections cannot overwrite saved records", async () => {
    const repository = await createRepository();
    const setlist = makeSetlist("setlist-stable");
    const collection = makeCollection("collection-stable");
    await repository.saveSetlist(setlist);
    await repository.saveCollection(collection);

    await assert.rejects(
      repository.saveSetlist({
        ...setlist,
        entries: [{ ...setlist.entries[0], order: -1 }],
      }),
    );
    await assert.rejects(
      repository.saveCollection({
        ...collection,
        songIds: ["duplicate", "duplicate"],
      }),
    );
    assert.deepEqual(await repository.getSetlist(setlist.id), setlist);
    assert.deepEqual(await repository.getCollection(collection.id), collection);
  });

  test("organization contract: bulk replacement validates all records before changing saved data", async () => {
    const repository = await createRepository();
    const oldSetlist = makeSetlist("setlist-old");
    const oldCollection = makeCollection("collection-old");
    await repository.saveSetlist(oldSetlist);
    await repository.saveCollection(oldCollection);

    const replacementSetlist = makeSetlist("setlist-new");
    const replacementCollection = makeCollection("collection-new");
    await repository.replaceAllSetlists([replacementSetlist]);
    await repository.replaceAllCollections([replacementCollection]);
    assert.equal(await repository.getSetlist(oldSetlist.id), null);
    assert.equal(await repository.getCollection(oldCollection.id), null);
    assert.deepEqual(await repository.listSetlists(), [replacementSetlist]);
    assert.deepEqual(await repository.listCollections(), [
      replacementCollection,
    ]);

    await assert.rejects(
      repository.replaceAllSetlists([replacementSetlist, replacementSetlist]),
    );
    await assert.rejects(
      repository.replaceAllCollections([
        replacementCollection,
        replacementCollection,
      ]),
    );
    await assert.rejects(
      repository.replaceAllSetlists([
        {
          ...replacementSetlist,
          entries: [{ id: "bad", songId: "x", order: -1 }],
        },
      ]),
    );
    await assert.rejects(
      repository.replaceAllCollections([
        { ...replacementCollection, songIds: ["x", "x"] },
      ]),
    );
    assert.deepEqual(await repository.listSetlists(), [replacementSetlist]);
    assert.deepEqual(await repository.listCollections(), [
      replacementCollection,
    ]);
  });
}
