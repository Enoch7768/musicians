import {
  validateSong,
  validateSetlist,
  validateSongCollection,
  type Setlist,
  type SongCollection,
  type Song,
  type SongId,
  type SongValidationResult,
} from "@musicians/song-model";

export interface SongListQuery {
  query?: string;
  limit?: number;
  /** Opaque adapter-owned cursor; callers must not inspect or construct it. */
  cursor?: string;
}

export interface SongListPage {
  items: Song[];
  nextCursor?: string;
}

/**
 * Persistence port shared by SQLite and IndexedDB.
 * save() must atomically replace one complete, validated song aggregate.
 */
export interface SongRepository {
  getById(id: SongId): Promise<Song | null>;
  list(query?: SongListQuery): Promise<SongListPage>;
  save(song: Song): Promise<void>;
  delete(id: SongId): Promise<boolean>;
  count(): Promise<number>;
  /** Atomically replace the complete library after validating every aggregate. */
  replaceAll(songs: Song[]): Promise<void>;
}

export type SaveSongResult =
  | { saved: true; song: Song }
  | {
      saved: false;
      reason: "invalid";
      validation: Extract<SongValidationResult, { valid: false }>;
    };

/** Validate untrusted editor/import data before handing it to storage. */
export async function saveSong(
  repository: SongRepository,
  input: unknown,
): Promise<SaveSongResult> {
  const validation = validateSong(input);
  if (!validation.valid) {
    return { saved: false, reason: "invalid", validation };
  }
  await repository.save(validation.value);
  return { saved: true, song: validation.value };
}

/** Search is intentionally a repository concern so adapters can index efficiently. */
export async function findSong(
  repository: SongRepository,
  id: SongId,
): Promise<Song | null> {
  return repository.getById(id);
}

/** Remove a song aggregate; adapters must cascade its owned child records atomically. */
export async function removeSong(
  repository: SongRepository,
  id: SongId,
): Promise<boolean> {
  return repository.delete(id);
}

/** Persistence port for performance plans that reference canonical songs by ID. */
export interface SetlistRepository {
  getSetlist(id: string): Promise<Setlist | null>;
  listSetlists(): Promise<Setlist[]>;
  saveSetlist(setlist: Setlist): Promise<void>;
  deleteSetlist(id: string): Promise<boolean>;
  replaceAllSetlists(setlists: Setlist[]): Promise<void>;
}

/** Persistence port for named groups that reference canonical songs by ID. */
export interface NotebookRepository
  extends SongRepository, SetlistRepository, CollectionRepository {
  /** Replace all three record families in one storage transaction. */
  replaceAllNotebook(snapshot: {
    songs: Song[];
    setlists: Setlist[];
    collections: SongCollection[];
  }): Promise<void>;
}

export interface CollectionRepository {
  getCollection(id: string): Promise<SongCollection | null>;
  listCollections(): Promise<SongCollection[]>;
  saveCollection(collection: SongCollection): Promise<void>;
  deleteCollection(id: string): Promise<boolean>;
  replaceAllCollections(collections: SongCollection[]): Promise<void>;
}

/** Validate records before handing them to an adapter. */
export async function saveSetlist(
  repository: SetlistRepository,
  input: unknown,
): Promise<Setlist> {
  const validation = validateSetlist(input);
  if (!validation.valid)
    throw new TypeError(
      validation.issues
        .map((issue) => issue.path + " (" + issue.code + ")")
        .join(", "),
    );
  await repository.saveSetlist(validation.value);
  return validation.value;
}

export async function saveCollection(
  repository: CollectionRepository,
  input: unknown,
): Promise<SongCollection> {
  const validation = validateSongCollection(input);
  if (!validation.valid)
    throw new TypeError(
      validation.issues
        .map((issue) => issue.path + " (" + issue.code + ")")
        .join(", "),
    );
  await repository.saveCollection(validation.value);
  return validation.value;
}
