use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{fs, path::Path};

const MIGRATION_ID: &str = "0001_initial_song_library";
const ORGANIZATION_MIGRATION_ID: &str = "0002_setlists_and_collections";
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

const ORGANIZATION_MIGRATION_SQL: &str = r#"
CREATE TABLE setlists (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  record_json TEXT NOT NULL
);
CREATE INDEX setlists_title_idx ON setlists(title COLLATE NOCASE);
CREATE INDEX setlists_updated_at_idx ON setlists(updated_at);
CREATE TABLE collections (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  record_json TEXT NOT NULL
);
CREATE INDEX collections_name_idx ON collections(name COLLATE NOCASE);
CREATE INDEX collections_updated_at_idx ON collections(updated_at);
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

fn apply_migration(connection: &mut Connection, id: &str, sql: &str) -> Result<(), String> {
    let checksum = format!("{:x}", Sha256::digest(sql.as_bytes()));
    let applied: Option<String> = connection
        .query_row("SELECT checksum FROM schema_migrations WHERE id = ?1", [id], |row| row.get(0))
        .optional().map_err(|error| error.to_string())?;
    match applied {
        Some(existing) if existing != checksum => Err(format!("Migration {id} checksum mismatch; refusing to alter the local library.")),
        Some(_) => Ok(()),
        None => {
            let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|error| error.to_string())?;
            transaction.execute_batch(sql).map_err(|error| error.to_string())?;
            transaction.execute("INSERT INTO schema_migrations (id, checksum) VALUES (?1, ?2)", params![id, checksum])
                .map_err(|error| error.to_string())?;
            transaction.commit().map_err(|error| error.to_string())
        }
    }
}

fn open_database(path: &Path) -> Result<Connection, String> {
    let mut connection = Connection::open(path).map_err(|error| error.to_string())?;
    connection.pragma_update(None, "foreign_keys", "ON").map_err(|error| error.to_string())?;
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
          id TEXT PRIMARY KEY NOT NULL,
          checksum TEXT NOT NULL,
          applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );"
    ).map_err(|error| error.to_string())?;
    apply_migration(&mut connection, MIGRATION_ID, MIGRATION_SQL)?;
    apply_migration(&mut connection, ORGANIZATION_MIGRATION_ID, ORGANIZATION_MIGRATION_SQL)?;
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


fn is_non_empty_string(value: Option<&str>) -> bool {
    value.map(|text| !text.trim().is_empty()).unwrap_or(false)
}

fn validate_meter(value: &Value, path: &str) -> Result<(), String> {
    let numerator = value.get("numerator").and_then(Value::as_u64);
    let denominator = value.get("denominator").and_then(Value::as_u64);
    match (numerator, denominator) {
        (Some(n), Some(d)) if n > 0 && d > 0 && d.is_power_of_two() => Ok(()),
        _ => Err(format!("{path} requires a positive numerator and a power-of-two denominator.")),
    }
}

fn validate_key(value: &Value, path: &str) -> Result<(), String> {
    if !value.is_object() { return Err(format!("{path} must be an object.")); }
    if !is_non_empty_string(value.get("tonic").and_then(Value::as_str)) {
        return Err(format!("{path}.tonic is required."));
    }
    if !value.get("mode").and_then(Value::as_str).is_some_and(|v| ["major", "minor"].contains(&v)) {
        return Err(format!("{path}.mode must be major or minor."));
    }
    let scale = value.get("scale").and_then(Value::as_str).ok_or_else(|| format!("{path}.scale is required."))?;
    if !["major", "natural-minor", "harmonic-minor", "melodic-minor"].contains(&scale) {
        return Err(format!("{path}.scale is unsupported."));
    }
    if let Some(direction) = value.get("melodicMinorDirection") {
        if !direction.as_str().is_some_and(|v| ["ascending", "descending"].contains(&v)) {
            return Err(format!("{path}.melodicMinorDirection is invalid."));
        }
        if scale != "melodic-minor" {
            return Err(format!("{path}.melodicMinorDirection only applies to melodic minor."));
        }
    }
    Ok(())
}

fn validate_iso_timestamp(value: &str) -> bool {
    let Some((date, time_zone)) = value.split_once('T') else { return false; };
    let mut date_parts = date.split('-');
    let (Some(year), Some(month), Some(day), None) = (date_parts.next(), date_parts.next(), date_parts.next(), date_parts.next()) else { return false; };
    if year.len() != 4 || month.len() != 2 || day.len() != 2 { return false; }
    let (Ok(year), Ok(month), Ok(day)) = (year.parse::<i32>(), month.parse::<u32>(), day.parse::<u32>()) else { return false; };
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days = match month { 1 | 3 | 5 | 7 | 8 | 10 | 12 => 31, 4 | 6 | 9 | 11 => 30, 2 if leap => 29, 2 => 28, _ => return false };
    if day == 0 || day > days { return false; }
    let (time, offset) = if let Some(time) = time_zone.strip_suffix('Z') {
        (time, None)
    } else if let Some(index) = time_zone.rfind(|c| c == '+' || c == '-') {
        let offset = &time_zone[index..];
        if offset.len() != 6 || offset.as_bytes().get(3) != Some(&b':') { return false; }
        let (Ok(hours), Ok(minutes)) = (offset[1..3].parse::<u32>(), offset[4..6].parse::<u32>()) else { return false; };
        if hours > 23 || minutes > 59 { return false; }
        (&time_zone[..index], Some(offset))
    } else {
        (time_zone, None)
    };
    let _ = offset;
    let mut parts = time.split(':');
    let (Some(hour), Some(minute), second) = (parts.next(), parts.next(), parts.next()) else { return false; };
    if parts.next().is_some() { return false; }
    let (Ok(hour), Ok(minute)) = (hour.parse::<u32>(), minute.parse::<u32>()) else { return false; };
    if hour > 23 || minute > 59 { return false; }
    if let Some(second) = second {
        let mut second_parts = second.split('.');
        let whole = second_parts.next().unwrap_or("");
        if whole.len() != 2 || !whole.chars().all(|c| c.is_ascii_digit()) { return false; }
        if whole.parse::<u32>().map_or(true, |v| v > 59) { return false; }
        if let Some(fraction) = second_parts.next() {
            if fraction.is_empty() || !fraction.chars().all(|c| c.is_ascii_digit()) || second_parts.next().is_some() { return false; }
        }
    }
    true
}

fn validate_tempo(value: &Value, path: &str) -> Result<(), String> {
    match value.as_f64() {
        Some(tempo) if tempo.is_finite() && tempo > 0.0 && tempo <= 1000.0 => Ok(()),
        _ => Err(format!("{path} must be between 0 and 1000 BPM.")),
    }
}

fn validate_song_value(song: &Value) -> Result<(), String> {
    let object = song.as_object().ok_or("Song must be an object.")?;
    if object.get("schemaVersion").and_then(Value::as_u64) != Some(1) {
        return Err("Unsupported song schema version.".into());
    }
    for field in ["id", "title", "createdAt", "updatedAt"] {
        if !is_non_empty_string(object.get(field).and_then(Value::as_str)) {
            return Err(format!("Song field '{field}' is required."));
        }
    }
    for field in ["createdAt", "updatedAt"] {
        let value = object.get(field).and_then(Value::as_str).unwrap();
        if !validate_iso_timestamp(value) {
            return Err(format!("Song field '{field}' must be a valid ISO timestamp."));
        }
    }
    if let Some(key) = object.get("originalKey") { validate_key(key, "originalKey")?; }
    if let Some(meter) = object.get("meter") { validate_meter(meter, "meter")?; }
    if let Some(tempo) = object.get("tempoBpm") { validate_tempo(tempo, "tempoBpm")?; }
    if let Some(capo) = object.get("capo") {
        if capo.as_u64().is_none_or(|value| value > 24) { return Err("capo must be an integer from 0 to 24.".into()); }
    }
    if object.get("favorite").is_some_and(|value| !value.is_boolean()) {
        return Err("Song favorite must be a boolean.".into());
    }
    if let Some(tags) = object.get("tags") {
        let values = tags.as_array().ok_or("Song tags must be an array.")?;
        if values.len() > 32 { return Err("Song tags cannot contain more than 32 entries.".into()); }
        let mut normalized = std::collections::HashSet::new();
        for tag in values {
            let value = tag.as_str().filter(|value| !value.trim().is_empty() && value.chars().count() <= 40)
                .ok_or("Song tags must be non-empty names of at most 40 characters.")?;
            if !normalized.insert(value.trim().to_lowercase()) { return Err("Song tags must be unique.".into()); }
        }
    }
    let verification = ["unreviewed", "needs-review", "reviewed", "verified"];
    if !object.get("verification").and_then(Value::as_str).is_some_and(|v| verification.contains(&v)) {
        return Err("Song verification state is invalid.".into());
    }
    let artists = object.get("artists").and_then(Value::as_array).ok_or("Song artists must be an array.")?;
    if artists.iter().any(|v| !is_non_empty_string(v.as_str())) {
        return Err("Artists must be an array of non-empty names.".into());
    }
    let sections = object.get("sections").and_then(Value::as_array).ok_or("Song sections must be an array.")?;
    let sources = object.get("sources").and_then(Value::as_array).ok_or("Song sources must be an array.")?;
    let mut ids = std::collections::HashSet::<String>::new();

    for (si, section) in sections.iter().enumerate() {
        let path = format!("sections[{si}]");
        let section_id = required_string(section, "id").map_err(|_| format!("{path}.id is required."))?;
        if !ids.insert(section_id.to_string()) { return Err(format!("Duplicate record ID: {section_id}")); }
        let kinds = ["intro", "verse", "pre-chorus", "chorus", "bridge", "instrumental", "outro", "custom"];
        if !section.get("kind").and_then(Value::as_str).is_some_and(|v| kinds.contains(&v)) {
            return Err(format!("{path}.kind is invalid."));
        }
        if section.get("order").and_then(Value::as_u64).is_none() {
            return Err(format!("{path}.order must be a non-negative integer."));
        }
        if let Some(key) = section.get("key") { validate_key(key, &format!("{path}.key"))?; }
        if let Some(meter) = section.get("meter") { validate_meter(meter, &format!("{path}.meter"))?; }
        if let Some(tempo) = section.get("tempoBpm") { validate_tempo(tempo, &format!("{path}.tempoBpm"))?; }
        let lines = section.get("lines").and_then(Value::as_array).ok_or_else(|| format!("{path}.lines must be an array."))?;
        for (li, line) in lines.iter().enumerate() {
            let line_path = format!("{path}.lines[{li}]");
            let line_id = required_string(line, "id").map_err(|_| format!("{line_path}.id is required."))?;
            if !ids.insert(line_id.to_string()) { return Err(format!("Duplicate record ID: {line_id}")); }
            let text = line.get("text").and_then(Value::as_str).ok_or_else(|| format!("{line_path}.text must be a string."))?;
            let chords = line.get("chords").and_then(Value::as_array).ok_or_else(|| format!("{line_path}.chords must be an array."))?;
            for (ci, chord) in chords.iter().enumerate() {
                let chord_path = format!("{line_path}.chords[{ci}]");
                let chord_id = required_string(chord, "id").map_err(|_| format!("{chord_path}.id is required."))?;
                if !ids.insert(chord_id.to_string()) { return Err(format!("Duplicate record ID: {chord_id}")); }
                if !is_non_empty_string(chord.get("symbol").and_then(Value::as_str)) { return Err(format!("{chord_path}.symbol is required.")); }
                let anchor = chord.get("anchor").and_then(Value::as_object).ok_or_else(|| format!("{chord_path}.anchor is invalid."))?;
                if anchor.get("kind").and_then(Value::as_str) != Some("character") { return Err(format!("{chord_path}.anchor.kind is invalid.")); }
                let offset = anchor.get("offset").and_then(Value::as_u64).ok_or_else(|| format!("{chord_path}.anchor.offset is invalid."))?;
                if offset > text.chars().count() as u64 { return Err(format!("{chord_path}.anchor.offset exceeds the lyric line length.")); }
                let provenance = ["manual", "imported-chart", "audio-hypothesis", "edited-hypothesis"];
                if !chord.get("provenance").and_then(Value::as_str).is_some_and(|v| provenance.contains(&v)) { return Err(format!("{chord_path}.provenance is invalid.")); }
                if !chord.get("verification").and_then(Value::as_str).is_some_and(|v| verification.contains(&v)) { return Err(format!("{chord_path}.verification is invalid.")); }
                if let Some(confidence) = chord.get("confidence") {
                    let score = confidence.as_f64().ok_or_else(|| format!("{chord_path}.confidence is invalid."))?;
                    if !score.is_finite() || !(0.0..=1.0).contains(&score) || chord.get("provenance").and_then(Value::as_str) == Some("manual") {
                        return Err(format!("{chord_path}.confidence is only valid from 0 to 1 for inferred chords."));
                    }
                }
                for field in ["onsetMs", "durationMs"] {
                    if chord.get(field).is_some_and(|v| v.as_u64().is_none()) { return Err(format!("{chord_path}.{field} must be a non-negative integer.")); }
                }
            }
        }
    }
    for (si, source) in sources.iter().enumerate() {
        let path = format!("sources[{si}]");
        let id = required_string(source, "id").map_err(|_| format!("{path}.id is required."))?;
        if !ids.insert(id.to_string()) { return Err(format!("Duplicate record ID: {id}")); }
        if !is_non_empty_string(source.get("provider").and_then(Value::as_str)) { return Err(format!("{path}.provider is required.")); }
        let types = ["chart", "metadata", "user-upload", "recording"];
        if !source.get("sourceType").and_then(Value::as_str).is_some_and(|v| types.contains(&v)) { return Err(format!("{path}.sourceType is invalid.")); }
    }
    Ok(())
}

fn write_song(transaction: &Transaction<'_>, song: &Value) -> Result<(), String> {
    validate_song_value(song)?;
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


fn validate_setlist_value(value: &Value) -> Result<(), String> {
    if value.get("schemaVersion").and_then(Value::as_u64) != Some(1) {
        return Err("Unsupported setlist schema version.".into());
    }
    for field in ["id", "title", "createdAt", "updatedAt"] {
        if !is_non_empty_string(value.get(field).and_then(Value::as_str)) {
            return Err(format!("Setlist field '{field}' is required."));
        }
    }
    let title = value["title"].as_str().unwrap();
    if title.chars().count() > 160 { return Err("Setlist title exceeds 160 characters.".into()); }
    for field in ["createdAt", "updatedAt"] {
        if !validate_iso_timestamp(value[field].as_str().unwrap()) {
            return Err(format!("Setlist field '{field}' must be a valid ISO timestamp."));
        }
    }
    if let Some(description) = value.get("description") {
        if !description.as_str().is_some_and(|text| text.chars().count() <= 2000) {
            return Err("Setlist description must be text of at most 2000 characters.".into());
        }
    }
    let entries = value.get("entries").and_then(Value::as_array).ok_or("Setlist entries must be an array.")?;
    if entries.len() > 500 { return Err("Setlist cannot contain more than 500 entries.".into()); }
    let mut ids = std::collections::HashSet::new();
    let mut orders = std::collections::HashSet::new();
    for (index, entry) in entries.iter().enumerate() {
        let path = format!("Setlist entry {index}");
        let id = required_string(entry, "id").map_err(|_| format!("{path} ID is required."))?;
        if !ids.insert(id.to_string()) { return Err(format!("{path} IDs must be unique.")); }
        required_string(entry, "songId").map_err(|_| format!("{path} songId is required."))?;
        let order = entry.get("order").and_then(Value::as_u64).ok_or_else(|| format!("{path} order must be a non-negative integer."))?;
        if !orders.insert(order) { return Err(format!("{path} order values must be unique.")); }
        if let Some(key) = entry.get("keyOverride") { validate_key(key, &format!("{path}.keyOverride"))?; }
        if let Some(meter) = entry.get("meterOverride") { validate_meter(meter, &format!("{path}.meterOverride"))?; }
        if let Some(tempo) = entry.get("tempoBpmOverride") { validate_tempo(tempo, &format!("{path}.tempoBpmOverride"))?; }
        if let Some(capo) = entry.get("capoOverride") {
            if capo.as_u64().is_none_or(|number| number > 24) { return Err(format!("{path} capo override must be an integer from 0 to 24.")); }
        }
        for (field, max) in [("tuningOverride", 80usize), ("notes", 4000), ("transitionNotes", 2000)] {
            if let Some(text) = entry.get(field) {
                if !text.as_str().is_some_and(|value| value.chars().count() <= max) {
                    return Err(format!("{path}.{field} must be text of at most {max} characters."));
                }
            }
        }
    }
    Ok(())
}

fn validate_collection_value(value: &Value) -> Result<(), String> {
    if value.get("schemaVersion").and_then(Value::as_u64) != Some(1) {
        return Err("Unsupported collection schema version.".into());
    }
    for field in ["id", "name", "createdAt", "updatedAt"] {
        if !is_non_empty_string(value.get(field).and_then(Value::as_str)) {
            return Err(format!("Collection field '{field}' is required."));
        }
    }
    if value["name"].as_str().unwrap().chars().count() > 120 {
        return Err("Collection name exceeds 120 characters.".into());
    }
    for field in ["createdAt", "updatedAt"] {
        if !validate_iso_timestamp(value[field].as_str().unwrap()) {
            return Err(format!("Collection field '{field}' must be a valid ISO timestamp."));
        }
    }
    if let Some(description) = value.get("description") {
        if !description.as_str().is_some_and(|text| text.chars().count() <= 2000) {
            return Err("Collection description must be text of at most 2000 characters.".into());
        }
    }
    let song_ids = value.get("songIds").and_then(Value::as_array).ok_or("Collection songIds must be an array.")?;
    if song_ids.len() > 10_000 { return Err("Collection cannot contain more than 10,000 songs.".into()); }
    let mut ids = std::collections::HashSet::new();
    for song_id in song_ids {
        let id = song_id.as_str().filter(|text| !text.trim().is_empty()).ok_or("Collection song IDs must be non-empty strings.")?;
        if !ids.insert(id.to_string()) { return Err("Collection song IDs must be unique.".into()); }
    }
    Ok(())
}

fn write_organization_record(
    connection: &mut Connection,
    table: &str,
    record: &Value,
    validator: fn(&Value) -> Result<(), String>,
) -> Result<(), String> {
    validator(record)?;
    let (id_field, name_field) = if table == "setlists" { ("id", "title") } else { ("id", "name") };
    let id = required_string(record, id_field)?;
    let name = required_string(record, name_field)?;
    let updated = required_string(record, "updatedAt")?;
    let json = encode(record)?;
    let sql = match table {
        "setlists" => "INSERT INTO setlists (id, title, updated_at, record_json) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(id) DO UPDATE SET title=excluded.title, updated_at=excluded.updated_at, record_json=excluded.record_json",
        "collections" => "INSERT INTO collections (id, name, updated_at, record_json) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(id) DO UPDATE SET name=excluded.name, updated_at=excluded.updated_at, record_json=excluded.record_json",
        _ => return Err("Unsupported organization record type.".into()),
    };
    connection.execute(sql, params![id, name, updated, json]).map_err(|error| error.to_string())?;
    Ok(())
}

fn replace_organization_records(
    connection: &mut Connection,
    table: &str,
    records: &[Value],
    validator: fn(&Value) -> Result<(), String>,
) -> Result<(), String> {
    let mut ids = std::collections::HashSet::new();
    for record in records {
        validator(record)?;
        let id = required_string(record, "id")?;
        if !ids.insert(id.to_string()) { return Err("Replacement contains duplicate record IDs.".into()); }
    }
    let (name_field, sql) = match table {
        "setlists" => ("title", "INSERT INTO setlists (id, title, updated_at, record_json) VALUES (?1, ?2, ?3, ?4)"),
        "collections" => ("name", "INSERT INTO collections (id, name, updated_at, record_json) VALUES (?1, ?2, ?3, ?4)"),
        _ => return Err("Unsupported organization record type.".into()),
    };
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|error| error.to_string())?;
    transaction.execute(&format!("DELETE FROM {table}"), []).map_err(|error| error.to_string())?;
    for record in records {
        transaction.execute(sql, params![
            required_string(record, "id")?,
            required_string(record, name_field)?,
            required_string(record, "updatedAt")?,
            encode(record)?
        ]).map_err(|error| error.to_string())?;
    }
    transaction.commit().map_err(|error| error.to_string())
}

fn list_organization_records(connection: &Connection, table: &str) -> Result<Vec<Value>, String> {
    let sql = match table {
        "setlists" => "SELECT record_json FROM setlists ORDER BY title COLLATE NOCASE, id",
        "collections" => "SELECT record_json FROM collections ORDER BY name COLLATE NOCASE, id",
        _ => return Err("Unsupported organization record type.".into()),
    };
    let mut statement = connection.prepare(sql).map_err(|error| error.to_string())?;
    let rows = statement.query_map([], |row| row.get::<_, String>(0)).map_err(|error| error.to_string())?;
    rows.map(|row| {
        let json = row.map_err(|error| error.to_string())?;
        serde_json::from_str(&json).map_err(|error| error.to_string())
    }).collect()
}

fn get_organization_record(connection: &Connection, table: &str, id: &str) -> Result<Option<Value>, String> {
    let sql = match table {
        "setlists" => "SELECT record_json FROM setlists WHERE id = ?1",
        "collections" => "SELECT record_json FROM collections WHERE id = ?1",
        _ => return Err("Unsupported organization record type.".into()),
    };
    connection.query_row(sql, [id], |row| row.get::<_, String>(0))
        .optional().map_err(|error| error.to_string())?
        .map(|json| serde_json::from_str(&json).map_err(|error| error.to_string())).transpose()
}

fn delete_organization_record(connection: &Connection, table: &str, id: &str) -> Result<bool, String> {
    let sql = match table {
        "setlists" => "DELETE FROM setlists WHERE id = ?1",
        "collections" => "DELETE FROM collections WHERE id = ?1",
        _ => return Err("Unsupported organization record type.".into()),
    };
    connection.execute(sql, [id]).map(|changed| changed > 0).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn save_setlist(database: tauri::State<'_, std::sync::Mutex<Connection>>, setlist: Value) -> Result<(), String> {
    let mut connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    write_organization_record(&mut connection, "setlists", &setlist, validate_setlist_value)
}
#[tauri::command]
pub fn get_setlist(database: tauri::State<'_, std::sync::Mutex<Connection>>, id: String) -> Result<Option<Value>, String> {
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    get_organization_record(&connection, "setlists", &id)
}
#[tauri::command]
pub fn list_setlists(database: tauri::State<'_, std::sync::Mutex<Connection>>) -> Result<Vec<Value>, String> {
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    list_organization_records(&connection, "setlists")
}
#[tauri::command]
pub fn delete_setlist(database: tauri::State<'_, std::sync::Mutex<Connection>>, id: String) -> Result<bool, String> {
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    delete_organization_record(&connection, "setlists", &id)
}
#[tauri::command]
pub fn replace_all_setlists(database: tauri::State<'_, std::sync::Mutex<Connection>>, setlists: Vec<Value>) -> Result<(), String> {
    let mut connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    replace_organization_records(&mut connection, "setlists", &setlists, validate_setlist_value)
}
#[tauri::command]
pub fn save_collection(database: tauri::State<'_, std::sync::Mutex<Connection>>, collection: Value) -> Result<(), String> {
    let mut connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    write_organization_record(&mut connection, "collections", &collection, validate_collection_value)
}
#[tauri::command]
pub fn get_collection(database: tauri::State<'_, std::sync::Mutex<Connection>>, id: String) -> Result<Option<Value>, String> {
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    get_organization_record(&connection, "collections", &id)
}
#[tauri::command]
pub fn list_collections(database: tauri::State<'_, std::sync::Mutex<Connection>>) -> Result<Vec<Value>, String> {
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    list_organization_records(&connection, "collections")
}
#[tauri::command]
pub fn delete_collection(database: tauri::State<'_, std::sync::Mutex<Connection>>, id: String) -> Result<bool, String> {
    let connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    delete_organization_record(&connection, "collections", &id)
}
#[tauri::command]
pub fn replace_all_collections(database: tauri::State<'_, std::sync::Mutex<Connection>>, collections: Vec<Value>) -> Result<(), String> {
    let mut connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    replace_organization_records(&mut connection, "collections", &collections, validate_collection_value)
}

fn replace_all_notebook_connection(
    connection: &mut Connection,
    songs: &[Value],
    setlists: &[Value],
    collections: &[Value],
) -> Result<(), String> {
    let mut song_ids = std::collections::HashSet::new();
    for song in songs {
        validate_song_value(song)?;
        let id = required_string(song, "id")?;
        if !song_ids.insert(id.to_string()) { return Err("Replacement contains duplicate song IDs.".into()); }
    }
    let mut setlist_ids = std::collections::HashSet::new();
    for record in setlists {
        validate_setlist_value(record)?;
        let id = required_string(record, "id")?;
        if !setlist_ids.insert(id.to_string()) { return Err("Replacement contains duplicate setlist IDs.".into()); }
    }
    let mut collection_ids = std::collections::HashSet::new();
    for record in collections {
        validate_collection_value(record)?;
        let id = required_string(record, "id")?;
        if !collection_ids.insert(id.to_string()) { return Err("Replacement contains duplicate collection IDs.".into()); }
    }
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|error| error.to_string())?;
    transaction.execute("DELETE FROM songs", []).map_err(|error| error.to_string())?;
    transaction.execute("DELETE FROM setlists", []).map_err(|error| error.to_string())?;
    transaction.execute("DELETE FROM collections", []).map_err(|error| error.to_string())?;
    for song in songs { write_song(&transaction, song)?; }
    for record in setlists {
        transaction.execute(
            "INSERT INTO setlists (id, title, updated_at, record_json) VALUES (?1, ?2, ?3, ?4)",
            params![required_string(record, "id")?, required_string(record, "title")?, required_string(record, "updatedAt")?, encode(record)?],
        ).map_err(|error| error.to_string())?;
    }
    for record in collections {
        transaction.execute(
            "INSERT INTO collections (id, name, updated_at, record_json) VALUES (?1, ?2, ?3, ?4)",
            params![required_string(record, "id")?, required_string(record, "name")?, required_string(record, "updatedAt")?, encode(record)?],
        ).map_err(|error| error.to_string())?;
    }
    transaction.commit().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn replace_all_notebook(
    database: tauri::State<'_, std::sync::Mutex<Connection>>,
    songs: Vec<Value>,
    setlists: Vec<Value>,
    collections: Vec<Value>,
) -> Result<(), String> {
    let mut connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    replace_all_notebook_connection(&mut connection, &songs, &setlists, &collections)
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

fn delete_song_connection(connection: &mut Connection, id: &str) -> Result<bool, String> {
    let transaction = connection
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|error| error.to_string())?;
    let changed = transaction
        .execute("DELETE FROM songs WHERE id = ?1", [id])
        .map_err(|error| error.to_string())?;
    if changed == 0 {
        transaction.commit().map_err(|error| error.to_string())?;
        return Ok(false);
    }

    let setlist_json: Vec<String> = {
        let mut statement = transaction
            .prepare("SELECT record_json FROM setlists")
            .map_err(|error| error.to_string())?;
        statement
            .query_map([], |row| row.get(0))
            .map_err(|error| error.to_string())?;
        let records = rows.collect::<Result<Vec<String>, _>>()
            .map_err(|error| error.to_string())?;
        records
    };
    for json in setlist_json {
        let mut setlist: Value = serde_json::from_str(&json).map_err(|error| error.to_string())?;
        let entries = setlist
            .get_mut("entries")
            .and_then(Value::as_array_mut)
            .ok_or("Stored setlist entries are invalid.")?;
        let before = entries.len();
        entries.retain(|entry| entry.get("songId").and_then(Value::as_str) != Some(id));
        if entries.len() != before {
            for (order, entry) in entries.iter_mut().enumerate() {
                entry["order"] = Value::from(order as u64);
            }
            let encoded = encode(&setlist)?;
            transaction
                .execute("UPDATE setlists SET record_json = ?1 WHERE id = ?2", params![encoded, required_string(&setlist, "id")?])
                .map_err(|error| error.to_string())?;
        }
    }

    let collection_json: Vec<String> = {
        let mut statement = transaction
            .prepare("SELECT record_json FROM collections")
            .map_err(|error| error.to_string())?;
        statement
            .query_map([], |row| row.get(0))
            .map_err(|error| error.to_string())?;
        let records = rows.collect::<Result<Vec<String>, _>>()
            .map_err(|error| error.to_string())?;
        records
    };
    for json in collection_json {
        let mut collection: Value = serde_json::from_str(&json).map_err(|error| error.to_string())?;
        let song_ids = collection
            .get_mut("songIds")
            .and_then(Value::as_array_mut)
            .ok_or("Stored collection song IDs are invalid.")?;
        let before = song_ids.len();
        song_ids.retain(|song_id| song_id.as_str() != Some(id));
        if song_ids.len() != before {
            let encoded = encode(&collection)?;
            transaction
                .execute("UPDATE collections SET record_json = ?1 WHERE id = ?2", params![encoded, required_string(&collection, "id")?])
                .map_err(|error| error.to_string())?;
        }
    }

    transaction.commit().map_err(|error| error.to_string())?;
    Ok(true)
}

#[tauri::command]
pub fn delete_song(database: tauri::State<'_, std::sync::Mutex<Connection>>, id: String) -> Result<bool, String> {
    let mut connection = database.lock().map_err(|_| "Song database lock is poisoned.".to_string())?;
    delete_song_connection(&mut connection, &id)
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
            "setlists" => "SELECT COUNT(*) FROM setlists",
            "collections" => "SELECT COUNT(*) FROM collections",
            _ => panic!("unexpected table"),
        };
        connection.query_row(sql, [], |row| row.get(0)).unwrap()
    }

    #[test]
    fn native_boundary_rejects_invalid_nested_records_and_unicode_anchors() {
        let mut song = sample_song();
        validate_song_value(&song).unwrap();

        song["sections"][0]["lines"][0]["chords"][0]["anchor"]["offset"] = json!(99);
        assert!(validate_song_value(&song).unwrap_err().contains("exceeds"));

        let mut song = sample_song();
        song["sections"][0]["lines"][0]["chords"][0]["provenance"] = json!("unknown");
        assert!(validate_song_value(&song).unwrap_err().contains("provenance"));

        let mut song = sample_song();
        song["sections"][0]["lines"][0]["chords"][0]["confidence"] = json!(0.8);
        assert!(validate_song_value(&song).unwrap_err().contains("confidence"));

        let mut song = sample_song();
        song["sections"][0]["lines"][0]["id"] = json!("section-1");
        assert!(validate_song_value(&song).unwrap_err().contains("Duplicate"));
    }

    #[test]
    fn native_boundary_matches_optional_key_meter_tempo_and_capo_rules() {
        let mut song = sample_song();
        song["originalKey"] = json!({ "tonic": "C", "mode": "major", "scale": "major" });
        song["meter"] = json!({ "numerator": 6, "denominator": 8 });
        song["tempoBpm"] = json!(120);
        song["capo"] = json!(3);
        song["sections"][0]["key"] = json!({ "tonic": "A", "mode": "minor", "scale": "melodic-minor", "melodicMinorDirection": "ascending" });
        song["sections"][0]["meter"] = json!({ "numerator": 3, "denominator": 4 });
        song["sections"][0]["tempoBpm"] = json!(90);
        validate_song_value(&song).unwrap();

        song["originalKey"]["mode"] = json!("dorian");
        assert!(validate_song_value(&song).unwrap_err().contains("originalKey.mode"));

        let mut song = sample_song();
        song["meter"] = json!({ "numerator": 4, "denominator": 3 });
        assert!(validate_song_value(&song).unwrap_err().contains("power-of-two"));

        let mut song = sample_song();
        song["tempoBpm"] = json!(0);
        assert!(validate_song_value(&song).unwrap_err().contains("tempoBpm"));

        let mut song = sample_song();
        song["capo"] = json!(25);
        assert!(validate_song_value(&song).unwrap_err().contains("capo"));

        let mut song = sample_song();
        song["createdAt"] = json!("2026-02-30T10:00:00.000Z");
        assert!(validate_song_value(&song).unwrap_err().contains("ISO timestamp"));
    }

    #[test]
    fn native_boundary_validates_favorites_and_tags() {
        let mut song = sample_song();
        song["favorite"] = json!(true);
        song["tags"] = json!(["worship", "acoustic"]);
        validate_song_value(&song).unwrap();

        song["favorite"] = json!("yes");
        assert!(validate_song_value(&song).unwrap_err().contains("favorite"));

        let mut song = sample_song();
        song["tags"] = json!(["Worship", " worship "]);
        assert!(validate_song_value(&song).unwrap_err().contains("unique"));

        let mut song = sample_song();
        song["tags"] = json!(["x".repeat(41)]);
        assert!(validate_song_value(&song).unwrap_err().contains("40 characters"));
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
    fn favorites_and_tags_survive_native_sqlite_round_trip() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let mut connection = open_database(&path).unwrap();
        let mut song = sample_song();
        song["favorite"] = json!(true);
        song["tags"] = json!(["worship", "acoustic"]);
        save_song_connection(&mut connection, &song).unwrap();
        let stored: String = connection.query_row(
            "SELECT song_json FROM songs WHERE id = 'song-1'", [], |row| row.get(0),
        ).unwrap();
        assert_eq!(serde_json::from_str::<Value>(&stored).unwrap(), song);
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
    fn deleting_song_cascades_to_owned_rows_and_cleans_organization_references_atomically() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let mut connection = open_database(&path).unwrap();
        save_song_connection(&mut connection, &sample_song()).unwrap();
        let mut setlist = sample_setlist();
        setlist["entries"].as_array_mut().unwrap().push(json!({
            "id": "entry-3", "songId": "song-2", "order": 2
        }));
        let mut collection = sample_collection();
        collection["songIds"] = json!(["song-1", "song-2", "song-1"]);
        write_organization_record(&mut connection, "setlists", &setlist, validate_setlist_value).unwrap();
        write_organization_record(&mut connection, "collections", &collection, validate_collection_value).unwrap();

        assert!(delete_song_connection(&mut connection, "song-1").unwrap());
        assert!(!delete_song_connection(&mut connection, "song-1").unwrap());
        for table in ["song_sections", "lyric_lines", "chord_events", "song_sources"] {
            assert_eq!(scalar_count(&connection, table), 0, "{table} should cascade");
        }
        let saved_setlist = get_organization_record(&connection, "setlists", "setlist-1").unwrap().unwrap();
        assert_eq!(saved_setlist["entries"].as_array().unwrap().len(), 1);
        assert_eq!(saved_setlist["entries"][0]["songId"], "song-2");
        assert_eq!(saved_setlist["entries"][0]["order"], 0);
        let saved_collection = get_organization_record(&connection, "collections", "collection-1").unwrap().unwrap();
        assert_eq!(saved_collection["songIds"], json!(["song-2"]));
    }
    fn sample_setlist() -> Value {
        json!({
            "schemaVersion": 1, "id": "setlist-1", "title": "Sunday service",
            "entries": [
                { "id": "entry-1", "songId": "song-1", "order": 0, "capoOverride": 2 },
                { "id": "entry-2", "songId": "song-1", "order": 1, "tempoBpmOverride": 96 }
            ],
            "createdAt": "2026-12-16T10:00:00.000Z", "updatedAt": "2026-12-16T10:00:00.000Z"
        })
    }

    fn sample_collection() -> Value {
        json!({
            "schemaVersion": 1, "id": "collection-1", "name": "Acoustic set",
            "songIds": ["song-1", "song-2"],
            "createdAt": "2026-12-16T10:00:00.000Z", "updatedAt": "2026-12-16T10:00:00.000Z"
        })
    }

    #[test]
    fn organization_migration_preserves_existing_song_data_and_is_idempotent() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        {
            let mut connection = open_database(&path).unwrap();
            save_song_connection(&mut connection, &sample_song()).unwrap();
        }
        {
            let connection = open_database(&path).unwrap();
            assert_eq!(scalar_count(&connection, "songs"), 1);
            assert_eq!(scalar_count(&connection, "setlists"), 0);
            assert_eq!(scalar_count(&connection, "collections"), 0);
            let count: i64 = connection.query_row(
                "SELECT COUNT(*) FROM schema_migrations WHERE id = ?1",
                [ORGANIZATION_MIGRATION_ID], |row| row.get(0)
            ).unwrap();
            assert_eq!(count, 1);
        }
    }

    #[test]
    fn sqlite_setlists_and_collections_round_trip_and_reject_invalid_records() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let mut connection = open_database(&path).unwrap();
        let setlist = sample_setlist();
        let collection = sample_collection();
        write_organization_record(&mut connection, "setlists", &setlist, validate_setlist_value).unwrap();
        write_organization_record(&mut connection, "collections", &collection, validate_collection_value).unwrap();
        assert_eq!(get_organization_record(&connection, "setlists", "setlist-1").unwrap(), Some(setlist.clone()));
        assert_eq!(list_organization_records(&connection, "collections").unwrap(), vec![collection.clone()]);

        let mut invalid = setlist.clone();
        invalid["entries"][1]["order"] = json!(0);
        assert!(write_organization_record(&mut connection, "setlists", &invalid, validate_setlist_value).is_err());
        let mut invalid = collection.clone();
        invalid["songIds"] = json!(["song-1", "song-1"]);
        assert!(write_organization_record(&mut connection, "collections", &invalid, validate_collection_value).is_err());
        assert_eq!(get_organization_record(&connection, "setlists", "setlist-1").unwrap(), Some(setlist));
        assert_eq!(get_organization_record(&connection, "collections", "collection-1").unwrap(), Some(collection));
    }

    #[test]
    fn sqlite_organization_bulk_replacement_is_atomic_and_rejects_duplicate_ids() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let mut connection = open_database(&path).unwrap();
        let original = sample_setlist();
        replace_organization_records(&mut connection, "setlists", &[original.clone()], validate_setlist_value).unwrap();
        let mut invalid = sample_setlist();
        invalid["entries"][0]["order"] = json!(3);
        invalid["entries"][1]["order"] = json!(3);
        assert!(replace_organization_records(&mut connection, "setlists", &[invalid], validate_setlist_value).is_err());
        assert_eq!(list_organization_records(&connection, "setlists").unwrap(), vec![original.clone()]);
        assert!(replace_organization_records(&mut connection, "setlists", &[original.clone(), original], validate_setlist_value).is_err());
        assert_eq!(scalar_count(&connection, "setlists"), 1);
    }

    #[test]
    fn notebook_snapshot_replacement_is_atomic_across_songs_setlists_and_collections() {
        let directory = tempdir().unwrap();
        let path = directory.path().join("library.sqlite3");
        let mut connection = open_database(&path).unwrap();
        let original_song = sample_song();
        let original_setlist = sample_setlist();
        let original_collection = sample_collection();
        replace_all_notebook_connection(
            &mut connection, &[original_song.clone()], &[original_setlist.clone()], &[original_collection.clone()],
        ).unwrap();

        let mut conflicting_song = sample_song();
        conflicting_song["id"] = json!("song-2");
        let error = replace_all_notebook_connection(&mut connection, &[sample_song(), conflicting_song], &[], &[]).unwrap_err();
        assert!(!error.is_empty());
        assert_eq!(scalar_count(&connection, "songs"), 1);
        assert_eq!(scalar_count(&connection, "setlists"), 1);
        assert_eq!(scalar_count(&connection, "collections"), 1);
        assert_eq!(get_organization_record(&connection, "setlists", "setlist-1").unwrap(), Some(original_setlist));
        assert_eq!(get_organization_record(&connection, "collections", "collection-1").unwrap(), Some(original_collection));
        let stored: String = connection.query_row("SELECT song_json FROM songs WHERE id = 'song-1'", [], |row| row.get(0)).unwrap();
        assert_eq!(serde_json::from_str::<Value>(&stored).unwrap(), original_song);
    }


}
