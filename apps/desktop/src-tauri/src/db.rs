use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{fs, path::Path};

const MIGRATION_ID: &str = "0001_initial_song_library";
const MIGRATION_SQL: &str = r#"
CREATE TABLE songs (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  artists_json TEXT NOT NULL,
  song_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX songs_title_idx ON songs(title COLLATE NOCASE);
CREATE INDEX songs_updated_at_idx ON songs(updated_at);
CREATE TABLE song_sections (
  id TEXT PRIMARY KEY NOT NULL,
  song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  record_json TEXT NOT NULL
);
CREATE INDEX song_sections_order_idx ON song_sections(song_id, position);
CREATE TABLE lyric_lines (
  id TEXT PRIMARY KEY NOT NULL,
  section_id TEXT NOT NULL REFERENCES song_sections(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  record_json TEXT NOT NULL
);
CREATE INDEX lyric_lines_order_idx ON lyric_lines(section_id, position);
CREATE TABLE chord_events (
  id TEXT PRIMARY KEY NOT NULL,
  line_id TEXT NOT NULL REFERENCES lyric_lines(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  record_json TEXT NOT NULL
);
CREATE INDEX chord_events_order_idx ON chord_events(line_id, position);
CREATE TABLE song_sources (
  id TEXT PRIMARY KEY NOT NULL,
  song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  record_json TEXT NOT NULL
);
CREATE INDEX song_sources_order_idx ON song_sources(song_id, position);
"#;

#[derive(Deserialize, Serialize)]
struct SongCursor {
    version: u8,
    query: String,
    offset: usize,
}

fn decode_song_cursor(cursor: &str, query: &str) -> Result<usize, String> {
    let state: SongCursor = serde_json::from_str(cursor)
        .map_err(|_| "Invalid song-list cursor.".to_string())?;
    if state.version != 1 || state.query != query || i64::try_from(state.offset).is_err() {
        return Err("Song-list cursor does not match this query or contains an invalid offset.".into());
    }
    Ok(state.offset)
}

fn encode_song_cursor(query: String, offset: usize) -> Result<String, String> {
    serde_json::to_string(&SongCursor { version: 1, query, offset })
        .map_err(|error| error.to_string())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SongListPage {
    items: Vec<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    next_cursor: Option<String>,
}

pub fn initialize(app: &tauri::AppHandle) -> Result<std::sync::Mutex<Connection>, String> {
    use tauri::Manager;
    let directory = app.path().app_data_dir().map_err(|error| error.to_string())?;
    fs::create_dir_all(&directory).map_err(|error| error.to_string())?;
    let path = directory.join("musicians-notebook.sqlite3");
    let connection = open_database(&path)?;
    Ok(std::sync::Mutex::new(connection))
}

fn open_database(path: &Path) -> Result<Connection, String> {
    let connection = Connection::open(path).map_err(|error| error.to_string())?;
    connection.pragma_update(None, "foreign_keys", "ON").map_err(|error| error.to_string())?;
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
          id TEXT PRIMARY KEY NOT NULL,
          checksum TEXT NOT NULL,
          applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );"
    ).map_err(|error| error.to_string())?;

    let checksum = format!("{:x}", Sha256::digest(MIGRATION_SQL.as_bytes()));
    let applied: Option<String> = connection
        .query_row("SELECT checksum FROM schema_migrations WHERE id = ?1", [MIGRATION_ID], |row| row.get(0))
        .optional()
        .map_err(|error| error.to_string())?;
    match applied {
        Some(existing) if existing != checksum => return Err(format!("Migration {MIGRATION_ID} checksum mismatch; refusing to alter the local library.")),
        Some(_) => {}
        None => {
            let mut connection = connection;
            let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|error| error.to_string())?;
            transaction.execute_batch(MIGRATION_SQL).map_err(|error| error.to_string())?;
            transaction.execute(
                "INSERT INTO schema_migrations (id, checksum) VALUES (?1, ?2)",
                params![MIGRATION_ID, checksum],
            ).map_err(|error| error.to_string())?;
            transaction.commit().map_err(|error| error.to_string())?;
            return Ok(connection);
        }
    }
    Ok(connection)
}

fn required_string<'a>(value: &'a Value, field: &str) -> Result<&'a str, String> {
    value.get(field).and_then(Value::as_str).filter(|value| !value.trim().is_empty())
        .ok_or_else(|| format!("Song field '{field}' is required."))
}

fn encode(value: &Value) -> Result<String, String> {
    serde_json::to_string(value).map_err(|error| error.to_string())
}

fn insert_record(
    transaction: &Transaction<'_>,
    table: &str,
    id: &str,
    parent_id: &str,
    position: usize,
    record: &Value,
) -> Result<(), String> {
    let sql = match table {
        "song_sections" => "INSERT INTO song_sections (id, song_id, position, record_json) VALUES (?1, ?2, ?3, ?4)",
        "lyric_lines" => "INSERT INTO lyric_lines (id, section_id, position, record_json) VALUES (?1, ?2, ?3, ?4)",
        "chord_events" => "INSERT INTO chord_events (id, line_id, position, record_json) VALUES (?1, ?2, ?3, ?4)",
        "song_sources" => "INSERT INTO song_sources (id, song_id, position, record_json) VALUES (?1, ?2, ?3, ?4)",
        _ => return Err("Unsupported song child table.".into()),
    };
    let position = i64::try_from(position)
        .map_err(|_| "Record position exceeds SQLite integer range.".to_string())?;
    transaction.execute(sql, params![id, parent_id, position, encode(record)?])
        .map_err(|error| error.to_string())?;
    Ok(())
}

fn write_song(transaction: &Transaction<'_>, song: &Value) -> Result<(), String> {
    if song.get("schemaVersion").and_then(Value::as_i64) != Some(1) {
        return Err("Unsupported song schema version.".into());
    }
    let id = required_string(song, "id")?;
    let title = required_string(song, "title")?;
    let artists = song.get("artists").and_then(Value::as_array).ok_or("Song artists must be an array.")?;
    let sections = song.get("sections").and_then(Value::as_array).ok_or("Song sections must be an array.")?;
    let sources = song.get("sources").and_then(Value::as_array).ok_or("Song sources must be an array.")?;
    let artists_json = serde_json::to_string(artists).map_err(|error| error.to_string())?;
    let updated_at = required_string(song, "updatedAt")?;
    let song_json = encode(song)?;

    transaction.execute(
        "INSERT INTO songs (id, title, artists_json, song_json, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(id) DO UPDATE SET title=excluded.title, artists_json=excluded.artists_json,
         song_json=excluded.song_json, updated_at=excluded.updated_at",
        params![id, title, artists_json, song_json, updated_at],
    ).map_err(|error| error.to_string())?;
    transaction.execute("DELETE FROM song_sections WHERE song_id = ?1", [id]).map_err(|error| error.to_string())?;
    transaction.execute("DELETE FROM song_sources WHERE song_id = ?1", [id]).map_err(|error| error.to_string())?;

    for (section_index, section) in sections.iter().enumerate() {
        let section_id = required_string(section, "id")?;
        insert_record(transaction, "song_sections", section_id, id, section_index, section)?;
        let lines = section.get("lines").and_then(Value::as_array).ok_or("Section lines must be an array.")?;
        for (line_index, line) in lines.iter().enumerate() {
            let line_id = required_string(line, "id")?;
            insert_record(transaction, "lyric_lines", line_id, section_id, line_index, line)?;
            let chords = line.get("chords").and_then(Value::as_array).ok_or("Line chords must be an array.")?;
            for (chord_index, chord) in chords.iter().enumerate() {
                let chord_id = required_string(chord, "id")?;
                insert_record(transaction, "chord_events", chord_id, line_id, chord_index, chord)?;
            }
        }
    }
    for (source_index, source) in sources.iter().enumerate() {
        let source_id = required_string(source, "id")?;
        insert_record(transaction, "song_sources", source_id, id, source_index, source)?;
    }
    Ok(())
}

fn save_song_connection(connection: &mut Connection, song: &Value) -> Result<(), String> {
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|error| error.to_string())?;
    write_song(&transaction, song)?;
    transaction.commit().map_err(|error| error.to_string())
}

fn replace_all_songs_connection(connection: &mut Connection, songs: &[Value]) -> Result<(), String> {
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|error| error.to_string())?;
    transaction.execute("DELETE FROM songs", []).map_err(|error| error.to_string())?;
    for song in songs {
        write_song(&transaction, song)?;
    }
    transaction.commit().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn save_song(database: tauri::State<'_, std::sync::Mutex<Connection>>, song: Value) -> Result<(), String> {
    let mut connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    save_song_connection(&mut connection, &song)
}

#[tauri::command]
pub fn replace_all_songs(
    database: tauri::State<'_, std::sync::Mutex<Connection>>,
    songs: Vec<Value>,
) -> Result<(), String> {
    let mut connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    replace_all_songs_connection(&mut connection, &songs)
}

#[tauri::command]
pub fn get_song(database: tauri::State<'_, std::sync::Mutex<Connection>>, id: String) -> Result<Option<Value>, String> {
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    connection.query_row("SELECT song_json FROM songs WHERE id = ?1", [id], |row| row.get::<_, String>(0))
        .optional().map_err(|error| error.to_string())?
        .map(|json| serde_json::from_str(&json).map_err(|error| error.to_string())).transpose()
}

#[tauri::command]
pub fn list_songs(
    database: tauri::State<'_, std::sync::Mutex<Connection>>,
    query: Option<String>,
    limit: Option<u32>,
    cursor: Option<String>,
) -> Result<SongListPage, String> {
    let query = query.unwrap_or_default().trim().to_lowercase();
    let limit = limit.unwrap_or(50).clamp(1, 100) as usize;
    let offset = match cursor {
        Some(value) => decode_song_cursor(&value, &query)?,
        None => 0,
    };
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    let mut statement = connection.prepare(
        "SELECT song_json FROM songs
         WHERE (?1 = '' OR instr(lower(title), ?1) > 0 OR instr(lower(artists_json), ?1) > 0)
         ORDER BY title COLLATE NOCASE, id LIMIT ?2 OFFSET ?3"
    ).map_err(|error| error.to_string())?;
    let rows = statement.query_map(params![query, (limit + 1) as i64, offset as i64], |row| row.get::<_, String>(0))
        .map_err(|error| error.to_string())?;
    let mut items = Vec::new();
    for row in rows {
        let json = row.map_err(|error| error.to_string())?;
        items.push(serde_json::from_str(&json).map_err(|error| error.to_string())?);
    }
    let has_more = items.len() > limit;
    if has_more { items.truncate(limit); }
    let next_cursor = if has_more {
        Some(encode_song_cursor(query, offset.saturating_add(limit))?)
    } else {
        None
    };
    Ok(SongListPage { items, next_cursor })
}

#[tauri::command]
pub fn delete_song(database: tauri::State<'_, std::sync::Mutex<Connection>>, id: String) -> Result<bool, String> {
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    connection.execute("DELETE FROM songs WHERE id = ?1", [id])
        .map(|changed| changed > 0).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn count_songs(database: tauri::State<'_, std::sync::Mutex<Connection>>) -> Result<i64, String> {
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    connection.query_row("SELECT COUNT(*) FROM songs", [], |row| row.get(0))
        .map_err(|error| error.to_string())
}


#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use tempfile::tempdir;

    fn sample_song() -> Value {
        json!({
            "schemaVersion": 1,
            "id": "song-1",
            "title": "🌍 Song",
            "artists": ["The Example Band"],
            "sections": [{
                "id": "section-1",
                "kind": "verse",
                "order": 0,
                "lines": [{
                    "id": "line-1",
                    "text": "Hello 🌍 world",
                    "chords": [{
                        "id": "chord-1",
                        "symbol": "Cmaj7",
                        "anchor": { "kind": "character", "offset": 6 },
                        "provenance": "manual",
                        "verification": "unreviewed"
                    }]
                }]
            }],
            "sources": [{
                "id": "source-1",
                "provider": "manual-import",
                "sourceType": "chart",
                "attribution": "User supplied",
                "arrangement": "Live version"
            }],
            "verification": "unreviewed",
            "createdAt": "2026-12-16T10:00:00.000Z",
            "updatedAt": "2026-12-16T10:00:00.000Z"
        })
    }

    fn scalar_count(connection: &Connection, table: &str) -> i64 {
        let sql = match table {
            "songs" => "SELECT COUNT(*) FROM songs",
            "song_sections" => "SELECT COUNT(*) FROM song_sections",
            "lyric_lines" => "SELECT COUNT(*) FROM lyric_lines",
            "chord_events" => "SELECT COUNT(*) FROM chord_events",
            "song_sources" => "SELECT COUNT(*) FROM song_sources",
            _ => panic!("unexpected table"),
        };
        connection.query_row(sql, [], |row| row.get(0)).unwrap()
    }

    #[test]
    fn song_list_cursors_are_bound_to_the_normalized_query() {
        let cursor = encode_song_cursor("trio".into(), 25).unwrap();
        assert_eq!(decode_song_cursor(&cursor, "trio").unwrap(), 25);
        assert!(decode_song_cursor(&cursor, "quartet").is_err());
        assert!(decode_song_cursor("not-json", "trio").is_err());
        let unsupported = serde_json::json!({ "version": 2, "query": "trio", "offset": 0 });
        assert!(decode_song_cursor(&unsupported.to_string(), "trio").is_err());
    }

    #[test]
    fn migration_is_idempotent_and_persists_across_reopen() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        {
            let connection = open_database(&path).unwrap();
            assert_eq!(scalar_count(&connection, "songs"), 0);
            let migrations: i64 = connection.query_row(
                "SELECT COUNT(*) FROM schema_migrations WHERE id = ?1",
                [MIGRATION_ID],
                |row| row.get(0),
            ).unwrap();
            assert_eq!(migrations, 1);
        }
        {
            let connection = open_database(&path).unwrap();
            let migrations: i64 = connection.query_row(
                "SELECT COUNT(*) FROM schema_migrations WHERE id = ?1",
                [MIGRATION_ID],
                |row| row.get(0),
            ).unwrap();
            assert_eq!(migrations, 1);
        }
    }

    #[test]
    fn migration_checksum_mismatch_fails_closed() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let connection = open_database(&path).unwrap();
        connection.execute(
            "UPDATE schema_migrations SET checksum = 'tampered' WHERE id = ?1",
            [MIGRATION_ID],
        ).unwrap();
        drop(connection);
        let error = open_database(&path).unwrap_err();
        assert!(error.contains("checksum mismatch"));
    }

    #[test]
    fn aggregate_write_round_trips_and_persists_nested_records() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let mut connection = open_database(&path).unwrap();
        let song = sample_song();
        save_song_connection(&mut connection, &song).unwrap();

        let stored: String = connection.query_row(
            "SELECT song_json FROM songs WHERE id = 'song-1'",
            [],
            |row| row.get(0),
        ).unwrap();
        assert_eq!(serde_json::from_str::<Value>(&stored).unwrap(), song);
        assert_eq!(scalar_count(&connection, "song_sections"), 1);
        assert_eq!(scalar_count(&connection, "lyric_lines"), 1);
        assert_eq!(scalar_count(&connection, "chord_events"), 1);
        assert_eq!(scalar_count(&connection, "song_sources"), 1);
    }

    #[test]
    fn invalid_nested_replacement_rolls_back_without_losing_previous_song() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let mut connection = open_database(&path).unwrap();
        let original = sample_song();
        save_song_connection(&mut connection, &original).unwrap();

        let mut invalid = original.clone();
        invalid["title"] = json!("Must not replace original");
        invalid["sections"][0]["lines"][0]["chords"] = json!("not-an-array");
        assert!(save_song_connection(&mut connection, &invalid).is_err());

        let stored: String = connection.query_row(
            "SELECT song_json FROM songs WHERE id = 'song-1'",
            [],
            |row| row.get(0),
        ).unwrap();
        assert_eq!(serde_json::from_str::<Value>(&stored).unwrap(), original);
        assert_eq!(scalar_count(&connection, "song_sections"), 1);
        assert_eq!(scalar_count(&connection, "lyric_lines"), 1);
        assert_eq!(scalar_count(&connection, "chord_events"), 1);
        assert_eq!(scalar_count(&connection, "song_sources"), 1);
    }

    #[test]
    fn replace_all_is_atomic_and_rolls_back_an_invalid_snapshot() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let mut connection = open_database(&path).unwrap();
        let original = sample_song();
        save_song_connection(&mut connection, &original).unwrap();

        let mut replacement = sample_song();
        replacement["id"] = json!("song-2");
        replacement["title"] = json!("Replacement");
        replace_all_songs_connection(&mut connection, &[replacement.clone()]).unwrap();
        assert_eq!(scalar_count(&connection, "songs"), 1);
        let stored: String = connection.query_row(
            "SELECT song_json FROM songs WHERE id = 'song-2'",
            [],
            |row| row.get(0),
        ).unwrap();
        assert_eq!(serde_json::from_str::<Value>(&stored).unwrap(), replacement);

        let mut invalid = sample_song();
        invalid["id"] = json!("song-3");
        invalid["sections"][0]["lines"] = json!("not-an-array");
        assert!(replace_all_songs_connection(&mut connection, &[invalid]).is_err());
        assert_eq!(scalar_count(&connection, "songs"), 1);
        assert_eq!(scalar_count(&connection, "song_sections"), 1);
        assert!(connection.query_row(
            "SELECT COUNT(*) FROM songs WHERE id = 'song-2'",
            [],
            |row| row.get::<_, i64>(0),
        ).unwrap() == 1);
    }

    #[test]
    fn deleting_song_cascades_to_all_owned_records() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let mut connection = open_database(&path).unwrap();
        save_song_connection(&mut connection, &sample_song()).unwrap();
        connection.execute("DELETE FROM songs WHERE id = 'song-1'", []).unwrap();
        for table in ["song_sections", "lyric_lines", "chord_events", "song_sources"] {
            assert_eq!(scalar_count(&connection, table), 0, "{table} should cascade");
        }
    }
}
