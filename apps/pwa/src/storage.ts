import { invoke } from "@tauri-apps/api/core";
import { IndexedDbSongRepository } from "@musicians/songbook/indexeddb";
import type { Song, SongId } from "@musicians/song-model";
import type {
  SongListPage,
  SongListQuery,
  SongRepository,
} from "@musicians/songbook";

class TauriSongRepository implements SongRepository {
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
    return invoke("save_song", { song });
  }

  delete(id: SongId): Promise<boolean> {
    return invoke("delete_song", { id });
  }

  count(): Promise<number> {
    return invoke("count_songs");
  }
}

let browserRepository: IndexedDbSongRepository | undefined;

/** Select the native SQLite store in Tauri and IndexedDB in a normal browser. */
export async function openSongLibrary(
  isDesktop = false,
): Promise<SongRepository> {
  if (isDesktop) return new TauriSongRepository();
  browserRepository ??= await IndexedDbSongRepository.open({
    name: "musicians-notebook-pwa",
    version: 1,
  });
  return browserRepository;
}
