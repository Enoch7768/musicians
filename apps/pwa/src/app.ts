import {
  SONG_SCHEMA_VERSION,
  type Song,
  type SongSection,
  type SectionKind,
  type ChordEvent,
  type Setlist,
  type SongCollection,
  type MusicalKey,
  type Meter,
} from "@musicians/song-model";
import {
  exportSongbook,
  previewBackup,
  restoreSongbook,
  type BackupPreview,
  type AnySongBackup,
} from "@musicians/songbook/backup";
import {
  findSong,
  removeSong,
  saveSong,
  type SongRepository,
  type SetlistRepository,
  type CollectionRepository,
  type NotebookRepository,
} from "@musicians/songbook";

const sectionKinds: SectionKind[] = [
  "intro",
  "verse",
  "pre-chorus",
  "chorus",
  "bridge",
  "instrumental",
  "outro",
  "custom",
];

type View = "library" | "editor";
function id(): string {
  return crypto.randomUUID();
}

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );
}

function blankSection(order: number): SongSection {
  return {
    id: id(),
    kind: "verse",
    order,
    lines: [{ id: id(), text: "", chords: [] }],
  };
}

function blankSong(): Song {
  const now = new Date().toISOString();
  return {
    schemaVersion: SONG_SCHEMA_VERSION,
    id: id(),
    title: "",
    artists: [],
    sections: [blankSection(0)],
    sources: [],
    verification: "unreviewed",
    createdAt: now,
    updatedAt: now,
  };
}

function chordMarkup(
  chord: ChordEvent,
  sectionIndex: number,
  lineIndex: number,
  chordIndex: number,
): string {
  return `<div class="chord-row">
    <label class="field compact"><span>Chord</span><input required maxlength="32" name="chord-symbol" data-section="${sectionIndex}" data-line="${lineIndex}" data-chord="${chordIndex}" value="${escapeHtml(chord.symbol)}" placeholder="e.g. Cmaj7"></label>
    <label class="field compact anchor-field"><span>At character</span><input required type="number" min="0" step="1" name="chord-anchor" data-section="${sectionIndex}" data-line="${lineIndex}" data-chord="${chordIndex}" value="${chord.anchor.offset}"></label>
    <button class="icon-button danger" type="button" data-action="remove-chord" data-section="${sectionIndex}" data-line="${lineIndex}" data-chord="${chordIndex}" aria-label="Remove chord">×</button>
  </div>`;
}

function sectionMarkup(section: SongSection, sectionIndex: number): string {
  return `<section class="section-editor" data-section-card="${sectionIndex}">
    <div class="section-heading">
      <div class="section-number">${String(sectionIndex + 1).padStart(2, "0")}</div>
      <label class="field"><span>Section</span><select name="section-kind" data-section="${sectionIndex}">${sectionKinds.map((kind) => `<option value="${kind}" ${section.kind === kind ? "selected" : ""}>${kind.replace("-", " ")}</option>`).join("")}</select></label>
      <label class="field section-label"><span>Custom label <small>optional</small></span><input name="section-label" data-section="${sectionIndex}" maxlength="80" value="${escapeHtml(section.label ?? "")}" placeholder="e.g. Verse 1"></label>
      <button class="icon-button danger" type="button" data-action="remove-section" data-section="${sectionIndex}" aria-label="Remove section">×</button>
    </div>
    <div class="line-list">${section.lines
      .map(
        (line, lineIndex) => `<div class="line-editor">
      <div class="line-top"><span class="line-label">LYRIC LINE ${lineIndex + 1}</span><button class="text-button danger-text" type="button" data-action="remove-line" data-section="${sectionIndex}" data-line="${lineIndex}">Remove line</button></div>
      <label class="field"><span>Lyrics / notes</span><textarea rows="2" data-role="line-text" data-section="${sectionIndex}" data-line="${lineIndex}" placeholder="Write the lyric or instrumental cue…">${escapeHtml(line.text)}</textarea></label>
      <div class="chord-list">${line.chords.map((chord, chordIndex) => chordMarkup(chord, sectionIndex, lineIndex, chordIndex)).join("")}</div>
      <button class="text-button add-chord" type="button" data-action="add-chord" data-section="${sectionIndex}" data-line="${lineIndex}">＋ Add chord marker</button>
    </div>`,
      )
      .join("")}</div>
    <button class="text-button add-line" type="button" data-action="add-line" data-section="${sectionIndex}">＋ Add lyric line</button>
  </section>`;
}

function songCard(song: Song): string {
  const artist = song.artists.join(", ") || "Artist not set";
  const chords = song.sections.reduce(
    (total, section) =>
      total + section.lines.reduce((sum, line) => sum + line.chords.length, 0),
    0,
  );
  const lineCount = song.sections.reduce(
    (total, section) => total + section.lines.length,
    0,
  );
  const key = song.originalKey
    ? `${song.originalKey.tonic} ${song.originalKey.mode}`
    : "Key not set";
  return `<article class="song-card">
    <button class="song-open" type="button" data-action="edit" data-id="${escapeHtml(song.id)}">
      <span class="song-card-top"><span class="song-glyph">♫</span><span class="verification ${song.verification}">${song.verification.replace("-", " ")}</span></span>
      <span class="song-title">${escapeHtml(song.title)}</span><span class="song-artist">${escapeHtml(artist)}</span>
      <span class="song-meta"><span>${escapeHtml(key)}</span><span>${lineCount} lines</span><span>${chords} chords</span></span>
      ${song.tags?.length ? `<span class="song-tags">${song.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</span>` : ""}
    </button>
    <button class="card-favorite ${song.favorite ? "is-favorite" : ""}" type="button" data-action="favorite" data-id="${escapeHtml(song.id)}" aria-label="${song.favorite ? "Remove from" : "Add to"} favorites" aria-pressed="${Boolean(song.favorite)}">${song.favorite ? "★" : "☆"}</button>
    <button class="card-delete" type="button" data-action="delete" data-id="${escapeHtml(song.id)}" aria-label="Delete ${escapeHtml(song.title)}">×</button>
  </article>`;
}

export class SongbookApp {
  private songs: Song[] = [];
  private setlists: Setlist[] = [];
  private collections: SongCollection[] = [];
  private view: View = "library";
  private editing: Song | null = null;
  private query = "";
  private message = "";
  private busy = false;
  private theme: "dark" | "light" =
    localStorage.getItem("mn-theme") === "light" ? "light" : "dark";
  private isNewSong = false;
  private loadSequence = 0;
  private backupCandidate: AnySongBackup | null = null;
  private backupPreview: BackupPreview | null = null;

  constructor(
    private readonly repository: NotebookRepository,
    private readonly root: HTMLElement,
  ) {
    this.root.addEventListener("click", (event) => void this.onClick(event));
    this.root.addEventListener("submit", (event) => void this.onSubmit(event));
    this.root.addEventListener("input", (event) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement &&
        target.dataset.role === "search"
      ) {
        this.query = target.value;
        void this.loadSongs(true);
        return;
      }
      if (this.view === "editor") this.syncEditorDraft();
    });
    this.root.addEventListener("change", (event) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement &&
        target.dataset.role === "backup-file"
      ) {
        const file = target.files?.[0];
        if (file) void this.readBackupFile(file);
        target.value = "";
        return;
      }
      if (this.view === "editor") this.syncEditorDraft();
    });
    this.root.dataset.theme = this.theme;
    void this.loadSongs();
    void this.loadOrganization();
  }

  private async loadSongs(preserveSearchFocus = false): Promise<void> {
    const sequence = ++this.loadSequence;
    try {
      const page = await this.repository.list({
        query: this.query,
        limit: 100,
      });
      if (sequence !== this.loadSequence) return;
      this.songs = page.items;
      if (this.view === "library") {
        const search = preserveSearchFocus
          ? this.root.querySelector<HTMLInputElement>('[data-role="search"]')
          : null;
        const selection = search?.selectionStart ?? null;
        this.render();
        if (search) {
          const replacement = this.root.querySelector<HTMLInputElement>(
            '[data-role="search"]',
          );
          replacement?.focus();
          if (selection !== null)
            replacement?.setSelectionRange(selection, selection);
        }
      }
    } catch (error) {
      if (sequence !== this.loadSequence) return;
      this.message =
        error instanceof Error
          ? error.message
          : "Could not load your songbook.";
      this.render();
    }
  }

  private async loadOrganization(): Promise<void> {
    try {
      const [setlists, collections] = await Promise.all([
        this.repository.listSetlists(),
        this.repository.listCollections(),
      ]);
      this.setlists = setlists;
      this.collections = collections;
      if (this.view === "library") this.render();
    } catch (error) {
      this.message =
        error instanceof Error
          ? error.message
          : "Could not load setlists and collections.";
      this.render();
    }
  }

  private renderOrganizationPanel(): string {
    const songOptions = this.songs
      .map(
        (song) =>
          `<option value="${escapeHtml(song.id)}">${escapeHtml(song.title)}</option>`,
      )
      .join("");
    const setlistOptions = this.setlists
      .map(
        (item) =>
          `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)}</option>`,
      )
      .join("");
    const collectionOptions = this.collections
      .map(
        (item) =>
          `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`,
      )
      .join("");
    const setlists = this.setlists
      .map(
        (item) =>
          `<article class="organization-card"><div><strong>${escapeHtml(item.title)}</strong><small>${item.entries.length} songs</small><ol>${item.entries
            .map((entry, index) => {
              const song = this.songs.find(
                (value) => value.id === entry.songId,
              );
              return `<li><span>${escapeHtml(song?.title ?? "Missing song reference")}</span><span class="setlist-entry-actions"><button type="button" class="text-button" data-action="edit-setlist-entry" data-setlist-id="${escapeHtml(item.id)}" data-entry-id="${escapeHtml(entry.id)}">Edit details</button><button type="button" class="text-button" data-action="move-setlist-entry" data-direction="up" data-setlist-id="${escapeHtml(item.id)}" data-entry-id="${escapeHtml(entry.id)}" aria-label="Move song up" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" class="text-button" data-action="move-setlist-entry" data-direction="down" data-setlist-id="${escapeHtml(item.id)}" data-entry-id="${escapeHtml(entry.id)}" aria-label="Move song down" ${index === item.entries.length - 1 ? "disabled" : ""}>↓</button><button type="button" class="text-button danger-text" data-action="remove-setlist-entry" data-setlist-id="${escapeHtml(item.id)}" data-entry-id="${escapeHtml(entry.id)}">Remove</button></span></li>`;
            })
            .join(
              "",
            )}</ol></div><button type="button" class="text-button danger-text" data-action="delete-setlist" data-id="${escapeHtml(item.id)}">Delete</button></article>`,
      )
      .join("");
    const collections = this.collections
      .map(
        (item) =>
          `<article class="organization-card"><div><strong>${escapeHtml(item.name)}</strong><small>${item.songIds.length} songs</small><ul class="collection-song-list">${item.songIds.map((songId) => `<li><span>${escapeHtml(this.songs.find((song) => song.id === songId)?.title ?? "Missing song reference")}</span><button type="button" class="text-button danger-text" data-action="remove-collection-song" data-collection-id="${escapeHtml(item.id)}" data-song-id="${escapeHtml(songId)}" aria-label="Remove song from ${escapeHtml(item.name)}">Remove</button></li>`).join("")}</ul></div><button type="button" class="text-button danger-text" data-action="delete-collection" data-id="${escapeHtml(item.id)}">Delete</button></article>`,
      )
      .join("");
    return `<section class="organization-panel"><div class="organization-heading"><div><span class="page-kicker">PLAN YOUR MUSIC</span><h2>Setlists & collections</h2><p>Build a running order for a performance or group songs into reusable collections.</p></div><div><button class="secondary-button compact-button" type="button" data-action="new-setlist">＋ New setlist</button> <button class="secondary-button compact-button" type="button" data-action="new-collection">＋ New collection</button></div></div><div class="organization-columns"><section class="organization-group"><h3>Setlists</h3><div class="organization-add"><label class="field"><span>Choose setlist</span><select data-role="target-setlist" ${this.setlists.length ? "" : "disabled"}>${setlistOptions || '<option value="">Create a setlist first</option>'}</select></label><label class="field"><span>Add song</span><select data-role="setlist-song" ${this.songs.length ? "" : "disabled"}>${songOptions || '<option value="">No songs yet</option>'}</select></label><button class="secondary-button compact-button" type="button" data-action="add-to-setlist" ${!this.setlists.length || !this.songs.length ? "disabled" : ""}>Add song</button></div>${setlists || '<p class="organization-empty">No setlists yet. Create one for your next performance.</p>'}</section><section class="organization-group"><h3>Collections</h3><div class="organization-add"><label class="field"><span>Choose collection</span><select data-role="target-collection" ${this.collections.length ? "" : "disabled"}>${collectionOptions || '<option value="">Create a collection first</option>'}</select></label><label class="field"><span>Add song</span><select data-role="collection-song" ${this.songs.length ? "" : "disabled"}>${songOptions || '<option value="">No songs yet</option>'}</select></label><button class="secondary-button compact-button" type="button" data-action="add-to-collection" ${!this.collections.length || !this.songs.length ? "disabled" : ""}>Add song</button></div>${collections || '<p class="organization-empty">No collections yet. Group songs by style, occasion or band.</p>'}</section></div></section>`;
  }

  private render(): void {
    if (this.view === "editor" && this.editing) {
      this.renderEditor();
      return;
    }
    this.renderLibrary();
  }

  private renderLibrary(): void {
    const count = this.songs.length;
    this.root.innerHTML = `<div class="app-frame">
      <header class="topbar">
        <a class="brand" href="./" aria-label="Musician's Notebook home"><span class="brand-mark">♪</span><span>Musician's Notebook</span></a>
        <div class="topbar-actions"><span class="local-indicator"><span></span> Saved on this device</span><button class="theme-toggle" type="button" data-action="theme" aria-label="Switch colour theme">${this.theme === "dark" ? "☼" : "☾"}</button></div>
      </header>
      <main class="library-main">
        <div class="page-kicker">YOUR MUSIC, IN ONE PLACE</div>
        <div class="library-heading"><div><h1>Your songbook<span class="accent-period">.</span></h1><p class="page-intro">Keep the chords, lyrics and details exactly how your band plays them.</p></div><button class="primary-button" type="button" data-action="new"><span>＋</span> New song</button></div>
        <div class="library-toolbar"><label class="search-box"><span aria-hidden="true">⌕</span><input data-role="search" type="search" value="${escapeHtml(this.query)}" placeholder="Search songs or artists…" aria-label="Search songs or artists"><kbd>/</kbd></label><div class="library-tools"><span class="result-count">${count} ${count === 1 ? "song" : "songs"}</span><button class="secondary-button compact-button" type="button" data-action="export-backup">Export backup</button><button class="secondary-button compact-button" type="button" data-action="import-backup">Import backup</button><input hidden type="file" accept="application/json,.json" data-role="backup-file" aria-label="Choose a Musician's Notebook backup"></div></div>
        ${this.message ? `<p class="notice" role="status">${escapeHtml(this.message)}</p>` : ""}
        ${this.renderOrganizationPanel()}\n        ${this.renderBackupPreview()}
        ${count ? `<div class="song-grid">${this.songs.map(songCard).join("")}</div>` : `<section class="empty-state"><div class="empty-icon">♫</div><h2>${this.query ? "No matches this time." : "Your first song starts here."}</h2><p>${this.query ? "Try another title or artist name." : "Add a song, map its sections, and place chord symbols right above the lyric line."}</p>${this.query ? "" : '<button class="primary-button" type="button" data-action="new">Create your first song</button>'}</section>`}
      </main>
      <footer class="footer"><span>Musician's Notebook</span><span>Private by design · Local-first</span></footer>
    </div>`;
  }

  private renderBackupPreview(): string {
    if (!this.backupPreview) return "";
    const preview = this.backupPreview;
    if (!preview.valid) {
      return `<section class="backup-preview" role="alert"><div><strong>Backup could not be read.</strong><p>${preview.issues.map((issue) => escapeHtml(issue.message)).join("<br>")}</p></div><button class="text-button" type="button" data-action="cancel-import">Dismiss</button></section>`;
    }
    return `<section class="backup-preview"><div class="backup-preview-heading"><div><strong>Backup ready to restore</strong><p>${preview.total} songs · ${preview.newSongs} new · ${preview.conflicts.length} song ID conflicts · ${preview.setlists} setlists · ${preview.collections} collections</p></div><button class="text-button" type="button" data-action="cancel-import">Cancel</button></div>${
      preview.conflicts.length
        ? `<div class="backup-conflicts"><strong>Existing songs with matching IDs</strong>${preview.conflicts
            .slice(0, 8)
            .map(
              (conflict) =>
                `<div><span>${escapeHtml(conflict.title)}</span><small>${conflict.identical ? "Identical copy" : "Different saved version"} · ${escapeHtml(conflict.id)}</small></div>`,
            )
            .join(
              "",
            )}${preview.conflicts.length > 8 ? `<small>And ${preview.conflicts.length - 8} more…</small>` : ""}</div>`
        : ""
    }<div class="backup-actions"><button class="secondary-button" type="button" data-action="restore-keep">Add new · Keep existing</button><button class="primary-button" type="button" data-action="restore-replace">Replace conflicts</button></div><small>Restore is validated first and committed as one all-or-nothing library transaction.</small></section>`;
  }

  private async readBackupFile(file: File): Promise<void> {
    try {
      if (file.size > 50 * 1024 * 1024)
        throw new Error("Backup files must be 50 MB or smaller.");
      const parsed: unknown = JSON.parse(await file.text());
      const current = await exportSongbook(this.repository);
      const [setlists, collections] = await Promise.all([
        this.repository.listSetlists(),
        this.repository.listCollections(),
      ]);
      const preview = previewBackup(
        parsed,
        current.songs,
        setlists,
        collections,
      );
      this.backupPreview = preview;
      this.backupCandidate = preview.valid ? (parsed as AnySongBackup) : null;
      this.message = preview.valid
        ? ""
        : "The selected file is not a valid Musician's Notebook backup.";
    } catch (error) {
      this.backupCandidate = null;
      this.backupPreview = {
        valid: false,
        total: 0,
        newSongs: 0,
        conflicts: [],
        setlists: 0,
        collections: 0,
        newSetlists: 0,
        newCollections: 0,
        issues: [
          {
            index: -1,
            message:
              error instanceof Error
                ? error.message
                : "Could not read this backup file.",
          },
        ],
      };
      this.message = "Backup import failed. Your library has not been changed.";
    }
    this.render();
  }

  private async applyBackup(
    strategy: "keep-existing" | "replace-existing",
  ): Promise<void> {
    if (!this.backupCandidate || !this.backupPreview?.valid) return;
    this.busy = true;
    this.message = "Restoring your songbook…";
    this.render();
    try {
      const result = await restoreSongbook(
        this.repository,
        this.backupCandidate,
        strategy,
      );
      this.message = `Backup restored: ${result.restored} songs, ${result.restoredSetlists} setlists and ${result.restoredCollections} collections processed. Existing conflicts were ${strategy === "keep-existing" ? "kept" : "replaced"}.`;
      this.backupCandidate = null;
      this.backupPreview = null;
      this.query = "";
      await Promise.all([this.loadSongs(), this.loadOrganization()]);
    } catch (error) {
      this.message =
        error instanceof Error
          ? error.message
          : "Restore failed; your existing library was preserved.";
    } finally {
      this.busy = false;
      this.render();
    }
  }

  private renderEditor(): void {
    const song = this.editing!;
    const isNew = this.isNewSong;
    this.root.innerHTML = `<div class="app-frame">
      <header class="topbar editor-topbar"><a class="brand" href="./" data-action="home"><span class="brand-mark">♪</span><span>Musician's Notebook</span></a><div class="topbar-actions"><span class="save-hint">Changes stay on this device</span><button class="theme-toggle" type="button" data-action="theme" aria-label="Switch colour theme">${this.theme === "dark" ? "☼" : "☾"}</button></div></header>
      <main class="editor-main">
        <button class="back-link" type="button" data-action="home">← Back to songbook</button>
        <div class="editor-heading"><div><div class="page-kicker">${isNew ? "NEW ARRANGEMENT" : "SONG DETAILS"}</div><h1>${isNew ? "Write it down." : "Make it yours."}</h1><p class="page-intro">Capture the arrangement your way. Nothing is sent to a server.</p></div><span class="draft-badge">LOCAL DRAFT</span></div>
        <form id="song-form">
          <section class="editor-panel"><div class="panel-heading"><div><span class="panel-index">01</span><h2>Song details</h2></div><p>The basics you’ll want at a glance.</p></div>
            <div class="form-grid">
              <label class="field field-wide"><span>Song title <b>*</b></span><input required maxlength="200" name="title" value="${escapeHtml(song.title)}" placeholder="e.g. Great Are You Lord"></label>
              <label class="field field-wide"><span>Artist / band <small>Separate multiple names with commas</small></span><input name="artists" maxlength="500" value="${escapeHtml(song.artists.join(", "))}" placeholder="Artist or band name"></label>
              <label class="field"><span>Original key</span><input name="key" maxlength="8" value="${escapeHtml(song.originalKey?.tonic ?? "")}" placeholder="e.g. G"></label>
              <label class="field"><span>Mode</span><select name="mode"><option value="major" ${song.originalKey?.mode !== "minor" ? "selected" : ""}>Major</option><option value="minor" ${song.originalKey?.mode === "minor" ? "selected" : ""}>Minor</option></select></label>
              <label class="field"><span>Scale context</span><select name="scale"><option value="major" ${!song.originalKey || song.originalKey.scale === "major" ? "selected" : ""}>Major</option><option value="natural-minor" ${song.originalKey?.scale === "natural-minor" ? "selected" : ""}>Natural minor</option><option value="harmonic-minor" ${song.originalKey?.scale === "harmonic-minor" ? "selected" : ""}>Harmonic minor</option><option value="melodic-minor" ${song.originalKey?.scale === "melodic-minor" ? "selected" : ""}>Melodic minor</option></select></label>
              <label class="field"><span>Tempo <small>BPM</small></span><input name="tempo" type="number" min="1" max="1000" value="${song.tempoBpm ?? ""}" placeholder="e.g. 92"></label>
              <label class="field"><span>Time signature</span><input name="meter" maxlength="7" value="${song.meter ? `${song.meter.numerator}/${song.meter.denominator}` : ""}" placeholder="4/4"></label>
              <label class="field"><span>Capo</span><input name="capo" type="number" min="0" max="24" value="${song.capo ?? ""}" placeholder="0"></label>
              <label class="field"><span>Tuning</span><input name="tuning" maxlength="80" value="${escapeHtml(song.tuning ?? "")}" placeholder="Standard EADGBE"></label>
              <label class="field field-wide"><span>Tags <small>Separate with commas · up to 32</small></span><input name="tags" maxlength="1320" value="${escapeHtml((song.tags ?? []).join(", "))}" placeholder="worship, acoustic, rehearsal"></label>
            </div>
            <label class="favorite-toggle"><input type="checkbox" name="favorite" value="true" ${song.favorite ? "checked" : ""}><span>★ Keep in favorites</span></label>
            <label class="field verification-field"><span>Review status</span><select name="verification" data-role="verification"><option value="unreviewed" ${song.verification === "unreviewed" ? "selected" : ""}>Unreviewed</option><option value="needs-review" ${song.verification === "needs-review" ? "selected" : ""}>Needs review</option><option value="reviewed" ${song.verification === "reviewed" ? "selected" : ""}>Reviewed</option><option value="verified" ${song.verification === "verified" ? "selected" : ""}>Verified by musician</option></select><small>Only mark a chart verified after checking it against the arrangement.</small></label>
          </section>
          <section class="editor-panel"><div class="panel-heading"><div><span class="panel-index">02</span><h2>Arrangement</h2></div><p>Build the song section by section.</p></div>
            <div class="section-stack">${song.sections.map(sectionMarkup).join("")}</div>
            <button class="secondary-button add-section" type="button" data-action="add-section">＋ Add section</button>
          </section>
          <div class="editor-actions"><button class="secondary-button" type="button" data-action="home">Cancel</button><button class="primary-button" type="submit" ${this.busy ? "disabled" : ""}>${this.busy ? "Saving…" : "Save song"} <span>→</span></button></div>
          ${this.message ? `<p class="notice" role="alert">${escapeHtml(this.message)}</p>` : ""}
        </form>
      </main>
      <footer class="footer"><span>Musician's Notebook</span><span>Autosave is off · Save when you're ready</span></footer>
    </div>`;
  }

  private syncEditorDraft(): void {
    if (!this.editing) return;
    const form = this.root.querySelector<HTMLFormElement>("#song-form");
    if (!form) return;
    const field = (name: string) =>
      form
        .querySelector<HTMLInputElement | HTMLSelectElement>(
          '[name="' + name + '"]',
        )
        ?.value.trim() ?? "";
    const title = field("title");
    if (title) this.editing.title = title;
    this.editing.artists = field("artists")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const key = field("key");
    if (key) {
      this.editing.originalKey = {
        tonic: key,
        mode: field("mode") as "major" | "minor",
        scale: field("scale") as NonNullable<Song["originalKey"]>["scale"],
      };
    } else delete this.editing.originalKey;
    const meterMatch = /^(\d{1,2})\/(\d{1,2})$/.exec(field("meter"));
    if (meterMatch)
      this.editing.meter = {
        numerator: Number(meterMatch[1]),
        denominator: Number(meterMatch[2]),
      };
    else delete this.editing.meter;
    const tempo = field("tempo");
    if (tempo) this.editing.tempoBpm = Number(tempo);
    else delete this.editing.tempoBpm;
    const capo = field("capo");
    if (capo) this.editing.capo = Number(capo);
    else delete this.editing.capo;
    const tuning = field("tuning");
    if (tuning) this.editing.tuning = tuning;
    else delete this.editing.tuning;
    this.editing.tags = field("tags")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (this.editing.tags.length === 0) delete this.editing.tags;
    const favoriteInput =
      form.querySelector<HTMLInputElement>('[name="favorite"]');
    if (favoriteInput?.checked) this.editing.favorite = true;
    else delete this.editing.favorite;
    this.editing.verification = field("verification") as Song["verification"];

    this.editing.sections = this.editing.sections.map(
      (section, sectionIndex) => {
        const sectionSelector = '[data-section="' + sectionIndex + '"]';
        const kind = form.querySelector<HTMLSelectElement>(
          '[name="section-kind"]' + sectionSelector,
        )?.value as SectionKind | undefined;
        const label =
          form
            .querySelector<HTMLInputElement>(
              '[name="section-label"]' + sectionSelector,
            )
            ?.value.trim() ?? "";
        const updated: SongSection = { ...section, ...(kind ? { kind } : {}) };
        if (label) updated.label = label;
        else delete updated.label;
        updated.lines = section.lines.map((line, lineIndex) => {
          const lineSelector =
            sectionSelector + '[data-line="' + lineIndex + '"]';
          const text =
            form.querySelector<HTMLTextAreaElement>(
              '[data-role="line-text"]' + lineSelector,
            )?.value ?? line.text;
          const chords = line.chords.map((chord, chordIndex) => {
            const chordSelector =
              lineSelector + '[data-chord="' + chordIndex + '"]';
            const symbol =
              form
                .querySelector<HTMLInputElement>(
                  '[name="chord-symbol"]' + chordSelector,
                )
                ?.value.trim() ?? chord.symbol;
            const offsetValue = form.querySelector<HTMLInputElement>(
              '[name="chord-anchor"]' + chordSelector,
            )?.value;
            const offset =
              offsetValue === undefined || offsetValue === ""
                ? chord.anchor.offset
                : Number(offsetValue);
            return {
              ...chord,
              symbol,
              anchor: { kind: "character" as const, offset },
            };
          });
          return { ...line, text, chords };
        });
        return updated;
      },
    );
  }

  private async onClick(event: Event): Promise<void> {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLElement>("[data-action]");
    if (!button) return;
    const action = button.dataset.action!;
    if (button instanceof HTMLAnchorElement) event.preventDefault();
    if (action === "theme") {
      if (this.view === "editor") this.syncEditorDraft();
      this.theme = this.theme === "dark" ? "light" : "dark";
      localStorage.setItem("mn-theme", this.theme);
      this.root.dataset.theme = this.theme;
      this.render();
      return;
    }
    if (action === "new") {
      this.editing = blankSong();
      this.isNewSong = true;
      this.message = "";
      this.view = "editor";
      this.render();
      return;
    }
    if (action === "home") {
      this.view = "library";
      this.editing = null;
      this.message = "";
      await this.loadSongs();
      this.render();
      return;
    }
    if (action === "edit") {
      const song = await findSong(this.repository, button.dataset.id!);
      if (!song) {
        this.message = "That song is no longer in your library.";
        await this.loadSongs();
        return;
      }
      this.editing = song;
      this.isNewSong = false;
      this.view = "editor";
      this.message = "";
      this.render();
      return;
    }
    if (action === "favorite") {
      const song = this.songs.find((item) => item.id === button.dataset.id);
      if (!song) return;
      const updated: Song = {
        ...song,
        favorite: !song.favorite,
        updatedAt: new Date().toISOString(),
      };
      try {
        const result = await saveSong(this.repository, updated);
        if (!result.saved)
          throw new Error("Favorite update failed validation.");
        this.message = updated.favorite
          ? "Added to favorites."
          : "Removed from favorites.";
        await this.loadSongs();
      } catch (error) {
        this.message =
          error instanceof Error
            ? error.message
            : "Could not update favorite status.";
      }
      this.render();
      return;
    }
    if (action === "delete") {
      const song = this.songs.find((item) => item.id === button.dataset.id);
      if (
        !song ||
        !window.confirm(
          `Delete “${song.title}” from this device? This cannot be undone.`,
        )
      )
        return;
      await removeSong(this.repository, song.id);
      this.message = `“${song.title}” was deleted from this device.`;
      await Promise.all([this.loadSongs(), this.loadOrganization()]);
      this.render();
      return;
    }
    if (action === "export-backup") {
      try {
        const backup = await exportSongbook(this.repository);
        const blob = new Blob([JSON.stringify(backup, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `musicians-notebook-backup-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        URL.revokeObjectURL(url);
        this.message = `Backup exported with ${backup.songs.length} songs.`;
      } catch (error) {
        this.message =
          error instanceof Error
            ? error.message
            : "Could not export your songbook.";
      }
      this.render();
      return;
    }
    if (action === "import-backup") {
      this.root
        .querySelector<HTMLInputElement>('[data-role="backup-file"]')
        ?.click();
      return;
    }
    if (action === "cancel-import") {
      this.backupCandidate = null;
      this.backupPreview = null;
      this.message = "";
      this.render();
      return;
    }
    if (action === "restore-keep") {
      await this.applyBackup("keep-existing");
      return;
    }
    if (action === "restore-replace") {
      await this.applyBackup("replace-existing");
      return;
    }
    if (action === "new-setlist") {
      const title = window.prompt("Name this setlist");
      if (!title?.trim()) return;
      const now = new Date().toISOString();
      await this.repository.saveSetlist({
        schemaVersion: 1,
        id: id(),
        title: title.trim(),
        entries: [],
        createdAt: now,
        updatedAt: now,
      });
      await this.loadOrganization();
      this.message = "Setlist created.";
      this.render();
      return;
    }
    if (action === "new-collection") {
      const name = window.prompt("Name this collection");
      if (!name?.trim()) return;
      const now = new Date().toISOString();
      await this.repository.saveCollection({
        schemaVersion: 1,
        id: id(),
        name: name.trim(),
        songIds: [],
        createdAt: now,
        updatedAt: now,
      });
      await this.loadOrganization();
      this.message = "Collection created.";
      this.render();
      return;
    }
    if (action === "add-to-setlist") {
      const setlistId = this.root.querySelector<HTMLSelectElement>(
        '[data-role="target-setlist"]',
      )?.value;
      const songId = this.root.querySelector<HTMLSelectElement>(
        '[data-role="setlist-song"]',
      )?.value;
      const setlist = this.setlists.find((item) => item.id === setlistId);
      if (!setlist || !songId) return;
      await this.repository.saveSetlist({
        ...setlist,
        entries: [
          ...setlist.entries,
          { id: id(), songId, order: setlist.entries.length },
        ],
        updatedAt: new Date().toISOString(),
      });
      await this.loadOrganization();
      this.message = "Song added to setlist.";
      this.render();
      return;
    }
    if (action === "add-to-collection") {
      const collectionId = this.root.querySelector<HTMLSelectElement>(
        '[data-role="target-collection"]',
      )?.value;
      const songId = this.root.querySelector<HTMLSelectElement>(
        '[data-role="collection-song"]',
      )?.value;
      const collection = this.collections.find(
        (item) => item.id === collectionId,
      );
      if (!collection || !songId) return;
      if (collection.songIds.includes(songId)) {
        this.message = "That song is already in this collection.";
        this.render();
        return;
      }
      await this.repository.saveCollection({
        ...collection,
        songIds: [...collection.songIds, songId],
        updatedAt: new Date().toISOString(),
      });
      await this.loadOrganization();
      this.message = "Song added to collection.";
      this.render();
      return;
    }
    if (action === "move-setlist-entry") {
      const setlist = this.setlists.find(
        (item) => item.id === button.dataset.setlistId,
      );
      const entryIndex =
        setlist?.entries.findIndex(
          (entry) => entry.id === button.dataset.entryId,
        ) ?? -1;
      const direction = button.dataset.direction;
      if (
        !setlist ||
        entryIndex < 0 ||
        (direction !== "up" && direction !== "down")
      )
        return;
      const targetIndex = entryIndex + (direction === "up" ? -1 : 1);
      if (targetIndex < 0 || targetIndex >= setlist.entries.length) return;
      const entries = [...setlist.entries];
      const currentEntry = entries[entryIndex];
      const targetEntry = entries[targetIndex];
      if (!currentEntry || !targetEntry) return;
      entries[entryIndex] = targetEntry;
      entries[targetIndex] = currentEntry;
      await this.repository.saveSetlist({
        ...setlist,
        entries: entries.map((entry, order) => ({ ...entry, order })),
        updatedAt: new Date().toISOString(),
      });
      await this.loadOrganization();
      this.message = "Setlist order updated.";
      this.render();
      return;
    }
    if (action === "edit-setlist-entry") {
      const setlist = this.setlists.find(
        (item) => item.id === button.dataset.setlistId,
      );
      const entry = setlist?.entries.find(
        (item) => item.id === button.dataset.entryId,
      );
      if (!setlist || !entry) return;

      const ask = (label: string, current?: string | number): string | null =>
        window.prompt(label, current === undefined ? "" : String(current));
      const keyTonic = ask(
        "Performance key tonic (blank clears the override)",
        entry.keyOverride?.tonic,
      );
      if (keyTonic === null) return;
      let keyOverride: MusicalKey | undefined;
      if (keyTonic.trim()) {
        const currentMode = entry.keyOverride?.mode ?? "major";
        const modeInput = ask("Key mode: major or minor", currentMode);
        if (modeInput === null) return;
        const mode = modeInput.trim().toLowerCase();
        if (mode !== "major" && mode !== "minor") {
          this.message = "Key mode must be major or minor.";
          this.render();
          return;
        }
        const existingScale = entry.keyOverride?.scale;
        const scale =
          mode === "major"
            ? "major"
            : existingScale && existingScale !== "major"
              ? existingScale
              : "natural-minor";
        keyOverride = {
          tonic: keyTonic.trim(),
          mode,
          scale,
          ...(scale === "melodic-minor" &&
          entry.keyOverride?.melodicMinorDirection
            ? { melodicMinorDirection: entry.keyOverride.melodicMinorDirection }
            : {}),
        };
      }

      const meterText = ask(
        "Performance meter, e.g. 6/8 (blank clears the override)",
        entry.meterOverride
          ? entry.meterOverride.numerator +
              "/" +
              entry.meterOverride.denominator
          : undefined,
      );
      if (meterText === null) return;
      let meterOverride: Meter | undefined;
      if (meterText.trim()) {
        const match = /^(\d+)\s*\/\s*(\d+)$/.exec(meterText.trim());
        if (!match) {
          this.message =
            "Meter must use numerator/denominator format, e.g. 4/4.";
          this.render();
          return;
        }
        meterOverride = {
          numerator: Number(match[1]),
          denominator: Number(match[2]),
        };
      }

      const tempoText = ask(
        "Performance tempo in BPM (blank clears the override)",
        entry.tempoBpmOverride,
      );
      if (tempoText === null) return;
      const capoText = ask(
        "Capo position, 0–24 (blank clears the override)",
        entry.capoOverride,
      );
      if (capoText === null) return;
      const tuningText = ask(
        "Tuning override (blank clears the override)",
        entry.tuningOverride,
      );
      if (tuningText === null) return;
      const notes = ask("Performance notes (blank clears)", entry.notes);
      if (notes === null) return;
      const transitionNotes = ask(
        "Transition notes (blank clears)",
        entry.transitionNotes,
      );
      if (transitionNotes === null) return;

      const tempo = tempoText.trim() ? Number(tempoText) : undefined;
      const capo = capoText.trim() ? Number(capoText) : undefined;
      if (
        (tempo !== undefined &&
          (!Number.isFinite(tempo) || tempo <= 0 || tempo > 1000)) ||
        (capo !== undefined &&
          (!Number.isInteger(capo) || capo < 0 || capo > 24))
      ) {
        this.message =
          "Tempo must be 0–1000 BPM and capo must be an integer from 0 to 24.";
        this.render();
        return;
      }
      const updatedEntry = { ...entry };
      if (keyOverride) updatedEntry.keyOverride = keyOverride;
      else delete updatedEntry.keyOverride;
      if (meterOverride) updatedEntry.meterOverride = meterOverride;
      else delete updatedEntry.meterOverride;
      if (tempo !== undefined) updatedEntry.tempoBpmOverride = tempo;
      else delete updatedEntry.tempoBpmOverride;
      if (capo !== undefined) updatedEntry.capoOverride = capo;
      else delete updatedEntry.capoOverride;
      if (tuningText.trim()) updatedEntry.tuningOverride = tuningText.trim();
      else delete updatedEntry.tuningOverride;
      if (notes.trim()) updatedEntry.notes = notes.trim();
      else delete updatedEntry.notes;
      if (transitionNotes.trim())
        updatedEntry.transitionNotes = transitionNotes.trim();
      else delete updatedEntry.transitionNotes;
      await this.repository.saveSetlist({
        ...setlist,
        entries: setlist.entries.map((item) =>
          item.id === entry.id ? updatedEntry : item,
        ),
        updatedAt: new Date().toISOString(),
      });
      await this.loadOrganization();
      this.message = "Performance details saved.";
      this.render();
      return;
    }
    if (action === "remove-setlist-entry") {
      const setlist = this.setlists.find(
        (item) => item.id === button.dataset.setlistId,
      );
      if (!setlist) return;
      await this.repository.saveSetlist({
        ...setlist,
        entries: setlist.entries
          .filter((entry) => entry.id !== button.dataset.entryId)
          .map((entry, order) => ({ ...entry, order })),
        updatedAt: new Date().toISOString(),
      });
      await this.loadOrganization();
      this.render();
      return;
    }
    if (action === "remove-collection-song") {
      const collection = this.collections.find(
        (item) => item.id === button.dataset.collectionId,
      );
      const songId = button.dataset.songId;
      if (!collection || !songId || !collection.songIds.includes(songId))
        return;
      await this.repository.saveCollection({
        ...collection,
        songIds: collection.songIds.filter((id) => id !== songId),
        updatedAt: new Date().toISOString(),
      });
      await this.loadOrganization();
      this.message = "Song removed from collection.";
      this.render();
      return;
    }
    if (action === "delete-setlist") {
      if (
        !window.confirm(
          "Delete this setlist? Songs in your library will not be deleted.",
        )
      )
        return;
      await this.repository.deleteSetlist(button.dataset.id!);
      await this.loadOrganization();
      this.message = "Setlist deleted.";
      this.render();
      return;
    }
    if (action === "delete-collection") {
      if (
        !window.confirm(
          "Delete this collection? Songs in your library will not be deleted.",
        )
      )
        return;
      await this.repository.deleteCollection(button.dataset.id!);
      await this.loadOrganization();
      this.message = "Collection deleted.";
      this.render();
      return;
    }
    if (!this.editing) return;
    const sectionIndex = Number(button.dataset.section);
    const lineIndex = Number(button.dataset.line);
    const section = this.editing.sections[sectionIndex];
    if (action === "add-section")
      this.editing.sections.push(blankSection(this.editing.sections.length));
    else if (action === "remove-section") {
      if (this.editing.sections.length === 1) {
        this.message = "A song needs at least one section.";
        this.render();
        return;
      }
      this.editing.sections.splice(sectionIndex, 1);
    } else if (action === "add-line" && section)
      section.lines.push({ id: id(), text: "", chords: [] });
    else if (action === "remove-line" && section) {
      if (section.lines.length === 1) {
        this.message = "Keep at least one line in each section.";
        this.render();
        return;
      }
      section.lines.splice(lineIndex, 1);
    } else if (action === "add-chord" && section?.lines[lineIndex])
      section.lines[lineIndex].chords.push({
        id: id(),
        symbol: "C",
        anchor: { kind: "character", offset: 0 },
        provenance: "manual",
        verification: "unreviewed",
      });
    else if (action === "remove-chord" && section?.lines[lineIndex])
      section.lines[lineIndex].chords.splice(Number(button.dataset.chord), 1);
    else return;
    this.message = "";
    this.render();
  }

  private async onSubmit(event: Event): Promise<void> {
    const target = event.target;
    if (
      !(target instanceof HTMLFormElement) ||
      target.id !== "song-form" ||
      !this.editing
    )
      return;
    event.preventDefault();
    if (this.busy) return;
    const form = new FormData(target);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const title = value("title");
    if (!title) {
      this.message = "Add a song title before saving.";
      this.render();
      return;
    }
    const keyText = value("key");
    const mode = value("mode") as "major" | "minor";
    const scale = value("scale") as NonNullable<Song["originalKey"]>["scale"];
    const meterText = value("meter");
    let meter: Song["meter"];
    if (meterText) {
      const match = /^(\d{1,2})\/(\d{1,2})$/.exec(meterText);
      if (!match) {
        this.message = "Time signature must look like 4/4 or 6/8.";
        this.render();
        return;
      }
      meter = { numerator: Number(match[1]), denominator: Number(match[2]) };
    }
    const sections: SongSection[] = this.editing.sections.map(
      (section, sectionIndex) => {
        const kind = target.querySelector<HTMLSelectElement>(
          `[name="section-kind"][data-section="${sectionIndex}"]`,
        )!.value as SectionKind;
        const label = target
          .querySelector<HTMLInputElement>(
            `[name="section-label"][data-section="${sectionIndex}"]`,
          )!
          .value.trim();
        const lines = section.lines.map((line, lineIndex) => {
          const text = target.querySelector<HTMLTextAreaElement>(
            `[data-role="line-text"][data-section="${sectionIndex}"][data-line="${lineIndex}"]`,
          )!.value;
          const chords = line.chords.map((chord, chordIndex) => {
            const symbol = target
              .querySelector<HTMLInputElement>(
                `[name="chord-symbol"][data-section="${sectionIndex}"][data-line="${lineIndex}"][data-chord="${chordIndex}"]`,
              )!
              .value.trim();
            const offset = Number(
              target.querySelector<HTMLInputElement>(
                `[name="chord-anchor"][data-section="${sectionIndex}"][data-line="${lineIndex}"][data-chord="${chordIndex}"]`,
              )!.value,
            );
            return {
              ...chord,
              symbol,
              anchor: { kind: "character" as const, offset },
            };
          });
          return { ...line, text, chords };
        });
        const updatedSection: SongSection = {
          ...section,
          kind,
          order: sectionIndex,
          lines,
        };
        if (label) updatedSection.label = label;
        else delete updatedSection.label;
        return updatedSection;
      },
    );
    const tempoText = value("tempo");
    const capoText = value("capo");
    const tempoBpm = tempoText ? Number(tempoText) : undefined;
    const capo = capoText ? Number(capoText) : undefined;
    const updatedAt = new Date().toISOString();
    const song: Song = {
      ...this.editing,
      title,
      artists: value("artists")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      tags: value("tags")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      favorite: form.get("favorite") === "true",
      sections,
      verification: value("verification") as Song["verification"],
      updatedAt,
    };
    if (keyText) song.originalKey = { tonic: keyText, mode, scale };
    else delete song.originalKey;
    if (meter) song.meter = meter;
    else delete song.meter;
    if (tempoBpm !== undefined) song.tempoBpm = tempoBpm;
    else delete song.tempoBpm;
    if (capo !== undefined) song.capo = capo;
    else delete song.capo;
    const tuning = value("tuning");
    if (tuning) song.tuning = tuning;
    else delete song.tuning;
    if (song.tags?.length === 0) delete song.tags;
    if (!song.favorite) delete song.favorite;
    this.editing = song;
    this.busy = true;
    this.render();
    const result = await saveSong(this.repository, song).catch(
      (error: unknown) => {
        this.message =
          error instanceof Error
            ? error.message
            : "The song could not be saved.";
        return null;
      },
    );
    this.busy = false;
    if (!result) {
      this.render();
      return;
    }
    if (!result.saved) {
      this.message = result.validation.issues
        .map((issue) => `${issue.path}: ${issue.message}`)
        .join(" ");
      this.render();
      return;
    }
    this.editing = result.song;
    this.isNewSong = false;
    this.view = "library";
    this.message = "";
    await this.loadSongs();
    this.render();
  }
}
