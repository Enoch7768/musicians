import { IndexedDbSongRepository } from "@musicians/songbook/indexeddb";

/** Open the local PWA library. No account or network connection is required. */
export function openSongLibrary(): Promise<IndexedDbSongRepository> {
  return IndexedDbSongRepository.open({ name: "musicians-notebook-pwa", version: 1 });
}
