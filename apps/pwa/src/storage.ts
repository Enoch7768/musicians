import { invoke } from "@tauri-apps/api/core";
import {
  validateSong,
  validateSetlist,
  validateSongCollection,
} from "@musicians/song-model";
import type { Setlist, SongCollection } from "@musicians/song-model";
import { IndexedDbSongRepository } from "@musicians/songbook/indexeddb";
import type { Song, SongId } from "@musicians/song-model";
import type {
  SongListPage,
  SongListQuery,
  SongRepository,
  SetlistRepository,
  CollectionRepository,
  NotebookRepository,
} from "@musicians/songbook";

class TauriSongRepository implements NotebookRepository {
  getById(id: SongId): Promise<Song | null> {
    return invoke("get_song", { id });
  }

  list(query: SongListQuery = {}): Promise<SongListPage> {
    return invoke("list_songs", {
      query: query.query ?? null,
      limit: query.limit ?? null,
      cursor: query.cursor ?? null,
    });
  }

  save(song: Song): Promise<void> {
    const validation = validateSong(song);
    if (!validation.valid) {
      return Promise.reject(
        new TypeError(
          "Refusing to persist an invalid song aggregate: " +
            validation.issues
              .map((issue) => issue.path + " (" + issue.code + ")")
              .join(", "),
        ),
      );
    }
    return invoke("save_song", { song: validation.value });
  }

  delete(id: SongId): Promise<boolean> {
    return invoke("delete_song", { id });
  }

  count(): Promise<number> {
    return invoke("count_songs");
  }

  getSetlist(id: string): Promise<Setlist | null> {
    return invoke("get_setlist", { id });
  }

  listSetlists(): Promise<Setlist[]> {
    return invoke("list_setlists");
  }

  saveSetlist(setlist: Setlist): Promise<void> {
    const result = validateSetlist(setlist);
    if (!result.valid)
      return Promise.reject(
        new TypeError(
          "Invalid setlist: " +
            result.issues
              .map((issue) => issue.path + " (" + issue.code + ")")
              .join(", "),
        ),
      );
    return invoke("save_setlist", { setlist: result.value });
  }

  deleteSetlist(id: string): Promise<boolean> {
    return invoke("delete_setlist", { id });
  }

  replaceAllSetlists(setlists: Setlist[]): Promise<void> {
    const values = validateUnique(setlists, validateSetlist, "setlist");
    return invoke("replace_all_setlists", { setlists: values });
  }

  getCollection(id: string): Promise<SongCollection | null> {
    return invoke("get_collection", { id });
  }

  listCollections(): Promise<SongCollection[]> {
    return invoke("list_collections");
  }

  saveCollection(collection: SongCollection): Promise<void> {
    const result = validateSongCollection(collection);
    if (!result.valid)
      return Promise.reject(
        new TypeError(
          "Invalid collection: " +
            result.issues
              .map((issue) => issue.path + " (" + issue.code + ")")
              .join(", "),
        ),
      );
    return invoke("save_collection", { collection: result.value });
  }

  deleteCollection(id: string): Promise<boolean> {
    return invoke("delete_collection", { id });
  }

  replaceAllCollections(collections: SongCollection[]): Promise<void> {
    const values = validateUnique(
      collections,
      validateSongCollection,
      "collection",
    );
    return invoke("replace_all_collections", { collections: values });
  }

  replaceAllNotebook(snapshot: {
    songs: Song[];
    setlists: Setlist[];
    collections: SongCollection[];
  }): Promise<void> {
    const songs = validateUnique(snapshot.songs, validateSong, "song");
    const setlists = validateUnique(
      snapshot.setlists,
      validateSetlist,
      "setlist",
    );
    const collections = validateUnique(
      snapshot.collections,
      validateSongCollection,
      "collection",
    );
    return invoke("replace_all_notebook", { songs, setlists, collections });
  }

  replaceAll(songs: Song[]): Promise<void> {
    const validated = songs.map((song) => {
      const result = validateSong(song);
      if (!result.valid) {
        throw new TypeError(
          "Refusing to restore an invalid song aggregate: " +
            result.issues
              .map((issue) => issue.path + " (" + issue.code + ")")
              .join(", "),
        );
      }
      return result.value;
    });
    const ids = new Set<string>();
    for (const song of validated) {
      if (ids.has(song.id))
        throw new TypeError("Backup contains duplicate song IDs.");
      ids.add(song.id);
    }
    return invoke("replace_all_songs", { songs: validated });
  }
}

function validateUnique<T extends { id: string }>(
  records: T[],
  validator: (
    value: unknown,
  ) =>
    | { valid: true; value: T; issues: [] }
    | { valid: false; issues: { path: string; code: string }[] },
  label: string,
): T[] {
  const values = records.map((record) => {
    const result = validator(record);
    if (!result.valid)
      throw new TypeError(
        "Invalid " +
          label +
          ": " +
          result.issues
            .map((issue) => issue.path + " (" + issue.code + ")")
            .join(", "),
      );
    return result.value;
  });
  if (new Set(values.map((value) => value.id)).size !== values.length)
    throw new TypeError("Duplicate " + label + " IDs.");
  return values;
}

let browserRepository: IndexedDbSongRepository | undefined;

/** Select the native SQLite store in Tauri and IndexedDB in a normal browser. */
export async function openSongLibrary(
  isDesktop = false,
): Promise<NotebookRepository> {
  if (isDesktop) return new TauriSongRepository();
  browserRepository ??= await IndexedDbSongRepository.open({
    name: "musicians-notebook-pwa",
    version: 2,
  });
  return browserRepository;
}
