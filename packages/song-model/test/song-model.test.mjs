import test from "node:test";
import assert from "node:assert/strict";
import { SONG_SCHEMA_VERSION, validateSong } from "../dist/index.js";

const validSong = () => ({
  schemaVersion: SONG_SCHEMA_VERSION,
  id: "song-1",
  title: "Example",
  artists: ["Composer"],
  originalKey: { tonic: "C", mode: "major", scale: "major" },
  meter: { numerator: 4, denominator: 4 },
  sections: [
    {
      id: "section-1",
      kind: "verse",
      order: 0,
      lines: [
        {
          id: "line-1",
          text: "Hello 🌍",
          chords: [
            {
              id: "chord-1",
              symbol: "C",
              anchor: { kind: "character", offset: 6 },
              provenance: "manual",
              verification: "unreviewed",
            },
          ],
        },
      ],
    },
  ],
  sources: [],
  verification: "unreviewed",
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z",
});

test("accepts a canonical song with Unicode code-point anchors", () => {
  const result = validateSong(validSong());
  assert.equal(result.valid, true);
});

test("rejects duplicate record IDs across nested song records", () => {
  const song = validSong();
  song.sections[0].lines[0].chords[0].id = "line-1";
  const result = validateSong(song);
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.code === "duplicate_id"));
});

test("rejects chord anchors beyond Unicode code-point line length", () => {
  const song = validSong();
  song.sections[0].lines[0].chords[0].anchor.offset = 99;
  const result = validateSong(song);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some((issue) => issue.code === "anchor_out_of_range"),
  );
});

test("rejects confidence on manually entered chords", () => {
  const song = validSong();
  song.sections[0].lines[0].chords[0].confidence = 0.9;
  const result = validateSong(song);
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.code === "invalid_confidence"));
});

test("rejects unsupported schema versions and malformed meters", () => {
  const song = validSong();
  song.schemaVersion = 99;
  song.meter.denominator = 3;
  const result = validateSong(song);
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.code === "unsupported_schema"));
  assert.ok(result.issues.some((issue) => issue.code === "invalid_meter"));
});

test("does not accept timestamps without an ISO date-time prefix", () => {
  const song = validSong();
  song.createdAt = "yesterday";
  const result = validateSong(song);
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.path === "$.createdAt"));
});

test("validates optional favorites and normalized tags", () => {
  const song = validSong();
  song.favorite = true;
  song.tags = ["worship", "Acoustic"];
  assert.equal(validateSong(song).valid, true);

  const invalidFavorite = { ...song, favorite: "yes" };
  assert.equal(validateSong(invalidFavorite).valid, false);

  const duplicateTags = { ...song, tags: ["Worship", " worship "] };
  const duplicateResult = validateSong(duplicateTags);
  assert.equal(duplicateResult.valid, false);
  if (!duplicateResult.valid)
    assert.ok(
      duplicateResult.issues.some((issue) => issue.code === "duplicate_tags"),
    );

  const tooManyTags = {
    ...song,
    tags: Array.from({ length: 33 }, (_, index) => "tag-" + index),
  };
  assert.equal(validateSong(tooManyTags).valid, false);
});

test("validates ordered setlists and performance overrides", async () => {
  const { SETLIST_SCHEMA_VERSION, validateSetlist } =
    await import("../dist/index.js");
  const setlist = {
    schemaVersion: SETLIST_SCHEMA_VERSION,
    id: "setlist-1",
    title: "Sunday service",
    entries: [
      {
        id: "entry-1",
        songId: "song-1",
        order: 0,
        keyOverride: { tonic: "D", mode: "major", scale: "major" },
        capoOverride: 2,
      },
      {
        id: "entry-2",
        songId: "song-2",
        order: 1,
        tempoBpmOverride: 96,
        transitionNotes: "Hold the final chord.",
      },
    ],
    createdAt: "2026-12-16T10:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
  };
  assert.equal(validateSetlist(setlist).valid, true);
  assert.equal(
    validateSetlist({
      ...setlist,
      entries: [setlist.entries[0], { ...setlist.entries[1], order: 0 }],
    }).valid,
    false,
  );
  assert.equal(
    validateSetlist({
      ...setlist,
      entries: [{ ...setlist.entries[0], capoOverride: 25 }],
    }).valid,
    false,
  );
  assert.equal(
    validateSetlist({
      ...setlist,
      entries: [{ ...setlist.entries[0], tempoBpmOverride: Infinity }],
    }).valid,
    false,
  );
});

test("validates static collections without duplicating song content", async () => {
  const { COLLECTION_SCHEMA_VERSION, validateSongCollection } =
    await import("../dist/index.js");
  const collection = {
    schemaVersion: COLLECTION_SCHEMA_VERSION,
    id: "collection-1",
    name: "Acoustic set",
    songIds: ["song-1", "song-2"],
    createdAt: "2026-12-16T10:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
  };
  assert.equal(validateSongCollection(collection).valid, true);
  const duplicate = validateSongCollection({
    ...collection,
    songIds: ["song-1", "song-1"],
  });
  assert.equal(duplicate.valid, false);
  assert.ok(
    duplicate.issues.some((issue) => issue.code === "duplicate_song_id"),
  );
  assert.equal(
    validateSongCollection({ ...collection, name: "" }).valid,
    false,
  );
});
