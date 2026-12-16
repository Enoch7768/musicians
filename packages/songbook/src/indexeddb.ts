import { validateSong, type Song, type SongId } from "@musicians/song-model";
import type { SongListPage, SongListQuery, SongRepository } from "./index.js";

const DEFAULT_DATABASE = "musicians-notebook";
const DEFAULT_VERSION = 1;
const STORE = "songs";

interface CursorState {
  version: 1;
  query: string;
  offset: number;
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
export class IndexedDbSongRepository implements SongRepository {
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
    const transaction = this.database.transaction(STORE, "readwrite");
    const done = transactionResult(transaction);
    const store = transaction.objectStore(STORE);
    const existing = await requestResult<Song | undefined>(store.get(id));
    if (existing !== undefined) store.delete(id);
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

  close(): void {
    this.database.close();
  }
}
