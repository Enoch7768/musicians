import {
  validateSong,
  validateSetlist,
  validateSongCollection,
  type Setlist,
  type SongCollection,
  type Song,
  type SongId,
} from "@musicians/song-model";
import type {
  CollectionRepository,
  SetlistRepository,
  SongListPage,
  SongListQuery,
  SongRepository,
} from "./index.js";

const DEFAULT_DATABASE = "musicians-notebook";
const DEFAULT_VERSION = 2;
const STORE = "songs";
const SETLIST_STORE = "setlists";
const COLLECTION_STORE = "collections";

interface CursorState {
  version: 1;
  query: string;
  offset: number;
}

function validateUniqueRecords<T extends { id: string }>(
  records: T[],
  validate: (
    input: unknown,
  ) =>
    | { valid: true; value: T; issues: [] }
    | { valid: false; issues: { path: string; code: string }[] },
  label: string,
): T[] {
  const values = records.map((record) => {
    const result = validate(record);
    if (!result.valid)
      throw new TypeError(
        "Refusing to replace invalid " +
          label +
          " records: " +
          result.issues
            .map((issue) => issue.path + " (" + issue.code + ")")
            .join(", "),
      );
    return result.value;
  });
  if (new Set(values.map((value) => value.id)).size !== values.length)
    throw new TypeError("Replacement contains duplicate " + label + " IDs.");
  return values;
}

function normalizeQuery(value: string | undefined): string {
  return (value ?? "").normalize("NFKC").trim().toLocaleLowerCase();
}

function encodeCursor(state: CursorState): string {
  return encodeURIComponent(JSON.stringify(state));
}

function decodeCursor(cursor: string, query: string): number {
  let value: unknown;
  try {
    value = JSON.parse(decodeURIComponent(cursor));
  } catch {
    throw new Error("Invalid song-list cursor.");
  }
  if (
    typeof value !== "object" ||
    value === null ||
    (value as CursorState).version !== 1 ||
    (value as CursorState).query !== query ||
    !Number.isSafeInteger((value as CursorState).offset) ||
    (value as CursorState).offset < 0
  ) {
    throw new Error("Song-list cursor does not match this query.");
  }
  return (value as CursorState).offset;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function transactionResult(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction failed."));
  });
}

/**
 * IndexedDB implementation of the shared song repository.
 * Each song is one structured-clone aggregate in one object store, so replacement
 * is a single atomic put. Pass an IDBFactory to make database ownership testable.
 */
export class IndexedDbSongRepository
  implements SongRepository, SetlistRepository, CollectionRepository
{
  private constructor(private readonly database: IDBDatabase) {}

  static async open(
    options: { name?: string; version?: number; factory?: IDBFactory } = {},
  ): Promise<IndexedDbSongRepository> {
    const factory = options.factory ?? globalThis.indexedDB;
    if (!factory)
      throw new Error("IndexedDB is unavailable in this environment.");
    const name = options.name ?? DEFAULT_DATABASE;
    const version = options.version ?? DEFAULT_VERSION;
    if (!Number.isSafeInteger(version) || version < 1)
      throw new Error("IndexedDB version must be a positive integer.");

    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(name, version);
      let settled = false;
      request.onupgradeneeded = () => {
        const db = request.result;
        const store = db.objectStoreNames.contains(STORE)
          ? request.transaction!.objectStore(STORE)
          : db.createObjectStore(STORE, { keyPath: "id" });
        if (!store.indexNames.contains("title"))
          store.createIndex("title", "title", { unique: false });
        if (!store.indexNames.contains("updatedAt"))
          store.createIndex("updatedAt", "updatedAt", { unique: false });
        if (!db.objectStoreNames.contains(SETLIST_STORE))
          db.createObjectStore(SETLIST_STORE, { keyPath: "id" });
        if (!db.objectStoreNames.contains(COLLECTION_STORE))
          db.createObjectStore(COLLECTION_STORE, { keyPath: "id" });
      };
      request.onblocked = () => {
        if (!settled) {
          settled = true;
          reject(
            new Error(
              "IndexedDB upgrade is blocked by another open Musician's Notebook tab. Close older tabs and retry.",
            ),
          );
        }
      };
      request.onerror = () => {
        if (!settled) {
          settled = true;
          reject(
            request.error ?? new Error("Could not open the song library."),
          );
        }
      };
      request.onsuccess = () => {
        if (settled) {
          request.result.close();
          return;
        }
        settled = true;
        resolve(request.result);
      };
    });

    database.onversionchange = () => database.close();
    return new IndexedDbSongRepository(database);
  }

  async getById(id: SongId): Promise<Song | null> {
    const transaction = this.database.transaction(STORE, "readonly");
    const done = transactionResult(transaction);
    const value = await requestResult<Song | undefined>(
      transaction.objectStore(STORE).get(id),
    );
    await done;
    return value ?? null;
  }

  async list(query: SongListQuery = {}): Promise<SongListPage> {
    const normalized = normalizeQuery(query.query);
    if (query.limit !== undefined && !Number.isFinite(query.limit)) {
      throw new Error("Song-list limit must be a finite number.");
    }
    const limit = Math.min(100, Math.max(1, Math.trunc(query.limit ?? 50)));
    const offset = query.cursor ? decodeCursor(query.cursor, normalized) : 0;
    const transaction = this.database.transaction(STORE, "readonly");
    const done = transactionResult(transaction);
    const all = await requestResult<Song[]>(
      transaction.objectStore(STORE).getAll(),
    );
    await done;

    const matches = all
      .filter(
        (song) =>
          !normalized ||
          [song.title, ...song.artists].some((value) =>
            normalizeQuery(value).includes(normalized),
          ),
      )
      .sort((a, b) => {
        const left = normalizeQuery(a.title);
        const right = normalizeQuery(b.title);
        return (
          (left < right ? -1 : left > right ? 1 : 0) ||
          (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
        );
      });
    const items = matches.slice(offset, offset + limit);
    const nextOffset = offset + items.length;
    return {
      items,
      ...(nextOffset < matches.length
        ? {
            nextCursor: encodeCursor({
              version: 1,
              query: normalized,
              offset: nextOffset,
            }),
          }
        : {}),
    };
  }

  async save(song: Song): Promise<void> {
    const validation = validateSong(song);
    if (!validation.valid) {
      throw new TypeError(
        "Refusing to persist an invalid song aggregate: " +
          validation.issues
            .map((issue) => issue.path + " (" + issue.code + ")")
            .join(", "),
      );
    }
    const transaction = this.database.transaction(STORE, "readwrite");
    const done = transactionResult(transaction);
    transaction.objectStore(STORE).put(validation.value);
    await done;
  }

  async delete(id: SongId): Promise<boolean> {
    const transaction = this.database.transaction(
      [STORE, SETLIST_STORE, COLLECTION_STORE],
      "readwrite",
    );
    const done = transactionResult(transaction);
    const songStore = transaction.objectStore(STORE);
    const setlistStore = transaction.objectStore(SETLIST_STORE);
    const collectionStore = transaction.objectStore(COLLECTION_STORE);
    const songRequest = requestResult<Song | undefined>(songStore.get(id));
    const setlistsRequest = requestResult<Setlist[]>(setlistStore.getAll());
    const collectionsRequest = requestResult<SongCollection[]>(
      collectionStore.getAll(),
    );
    const [existing, setlists, collections] = await Promise.all([
      songRequest,
      setlistsRequest,
      collectionsRequest,
    ]);

    if (existing !== undefined) {
      songStore.delete(id);
      const updatedAt = new Date().toISOString();
      for (const setlist of setlists) {
        const entries = setlist.entries.filter((entry) => entry.songId !== id);
        if (entries.length !== setlist.entries.length) {
          setlistStore.put({
            ...setlist,
            entries: entries.map((entry, order) => ({ ...entry, order })),
            updatedAt,
          });
        }
      }
      for (const collection of collections) {
        const songIds = collection.songIds.filter((songId) => songId !== id);
        if (songIds.length !== collection.songIds.length) {
          collectionStore.put({ ...collection, songIds, updatedAt });
        }
      }
    }
    await done;
    return existing !== undefined;
  }

  async count(): Promise<number> {
    const transaction = this.database.transaction(STORE, "readonly");
    const done = transactionResult(transaction);
    const count = await requestResult<number>(
      transaction.objectStore(STORE).count(),
    );
    await done;
    return count;
  }

  async replaceAll(songs: Song[]): Promise<void> {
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
    const transaction = this.database.transaction(STORE, "readwrite");
    const done = transactionResult(transaction);
    const store = transaction.objectStore(STORE);
    store.clear();
    for (const song of validated) store.put(song);
    await done;
  }

  async replaceAllNotebook(snapshot: {
    songs: Song[];
    setlists: Setlist[];
    collections: SongCollection[];
  }): Promise<void> {
    const songs = validateUniqueRecords(snapshot.songs, validateSong, "song");
    const setlists = validateUniqueRecords(
      snapshot.setlists,
      validateSetlist,
      "setlist",
    );
    const collections = validateUniqueRecords(
      snapshot.collections,
      validateSongCollection,
      "collection",
    );
    const transaction = this.database.transaction(
      [STORE, SETLIST_STORE, COLLECTION_STORE],
      "readwrite",
    );
    const done = transactionResult(transaction);
    const songStore = transaction.objectStore(STORE);
    const setlistStore = transaction.objectStore(SETLIST_STORE);
    const collectionStore = transaction.objectStore(COLLECTION_STORE);
    songStore.clear();
    setlistStore.clear();
    collectionStore.clear();
    for (const song of songs) songStore.put(song);
    for (const setlist of setlists) setlistStore.put(setlist);
    for (const collection of collections) collectionStore.put(collection);
    await done;
  }

  async getSetlist(id: string): Promise<Setlist | null> {
    return this.getRecord<Setlist>(SETLIST_STORE, id);
  }

  async listSetlists(): Promise<Setlist[]> {
    return this.listRecords<Setlist>(SETLIST_STORE);
  }

  async saveSetlist(setlist: Setlist): Promise<void> {
    const validation = validateSetlist(setlist);
    if (!validation.valid)
      throw new TypeError(
        "Refusing to persist an invalid setlist: " +
          validation.issues
            .map((issue) => issue.path + " (" + issue.code + ")")
            .join(", "),
      );
    await this.putRecord(SETLIST_STORE, validation.value);
  }

  async deleteSetlist(id: string): Promise<boolean> {
    return this.deleteRecord(SETLIST_STORE, id);
  }

  async replaceAllSetlists(setlists: Setlist[]): Promise<void> {
    const values = validateUniqueRecords(setlists, validateSetlist, "setlist");
    await this.replaceRecords(SETLIST_STORE, values);
  }

  async getCollection(id: string): Promise<SongCollection | null> {
    return this.getRecord<SongCollection>(COLLECTION_STORE, id);
  }

  async listCollections(): Promise<SongCollection[]> {
    return this.listRecords<SongCollection>(COLLECTION_STORE);
  }

  async saveCollection(collection: SongCollection): Promise<void> {
    const validation = validateSongCollection(collection);
    if (!validation.valid)
      throw new TypeError(
        "Refusing to persist an invalid collection: " +
          validation.issues
            .map((issue) => issue.path + " (" + issue.code + ")")
            .join(", "),
      );
    await this.putRecord(COLLECTION_STORE, validation.value);
  }

  async deleteCollection(id: string): Promise<boolean> {
    return this.deleteRecord(COLLECTION_STORE, id);
  }

  async replaceAllCollections(collections: SongCollection[]): Promise<void> {
    const values = validateUniqueRecords(
      collections,
      validateSongCollection,
      "collection",
    );
    await this.replaceRecords(COLLECTION_STORE, values);
  }

  private async getRecord<T>(storeName: string, id: string): Promise<T | null> {
    const transaction = this.database.transaction(storeName, "readonly");
    const done = transactionResult(transaction);
    const value = await requestResult<T | undefined>(
      transaction.objectStore(storeName).get(id),
    );
    await done;
    return value ?? null;
  }

  private async listRecords<T>(storeName: string): Promise<T[]> {
    const transaction = this.database.transaction(storeName, "readonly");
    const done = transactionResult(transaction);
    const values = await requestResult<T[]>(
      transaction.objectStore(storeName).getAll(),
    );
    await done;
    return values;
  }

  private async putRecord<T extends { id: string }>(
    storeName: string,
    value: T,
  ): Promise<void> {
    const transaction = this.database.transaction(storeName, "readwrite");
    const done = transactionResult(transaction);
    transaction.objectStore(storeName).put(value);
    await done;
  }

  private async deleteRecord(storeName: string, id: string): Promise<boolean> {
    const transaction = this.database.transaction(storeName, "readwrite");
    const done = transactionResult(transaction);
    const store = transaction.objectStore(storeName);
    const existing = await requestResult<unknown>(store.get(id));
    if (existing !== undefined) store.delete(id);
    await done;
    return existing !== undefined;
  }

  private async replaceRecords<T extends { id: string }>(
    storeName: string,
    values: T[],
  ): Promise<void> {
    const transaction = this.database.transaction(storeName, "readwrite");
    const done = transactionResult(transaction);
    const store = transaction.objectStore(storeName);
    store.clear();
    for (const value of values) store.put(value);
    await done;
  }

  close(): void {
    this.database.close();
  }
}
