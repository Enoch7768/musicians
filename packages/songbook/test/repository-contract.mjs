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
