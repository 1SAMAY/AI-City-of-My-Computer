use rusqlite::{Connection, ErrorCode, OptionalExtension, Transaction, params};
use serde::Serialize;
use serde_json::Value;
use std::{
    ffi::OsString,
    fs,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

const SCHEMA: &str = "
    CREATE TABLE IF NOT EXISTS state (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS recovery (
        id INTEGER PRIMARY KEY,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        recovered_at INTEGER NOT NULL
    );
    PRAGMA user_version = 1;
";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PersistentState {
    pub settings: Option<String>,
    pub layout: Option<String>,
    pub migrated: bool,
    pub recovered: bool,
    pub recovery_archive: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    pub recovered: bool,
    pub recovery_archive: Option<String>,
}

struct LoadedState {
    settings: Option<String>,
    layout: Option<String>,
    migrated: bool,
    recovered: bool,
}

pub fn load(
    database_path: &Path,
    legacy_settings: Option<String>,
    legacy_layout: Option<String>,
) -> Result<PersistentState, String> {
    let (loaded, archive) = with_corrupt_database_recovery(database_path, || {
        load_once(
            database_path,
            legacy_settings.as_deref(),
            legacy_layout.as_deref(),
        )
    })?;

    Ok(PersistentState {
        settings: loaded.settings,
        layout: loaded.layout,
        migrated: loaded.migrated,
        recovered: loaded.recovered || archive.is_some(),
        recovery_archive: archive.map(|path| path.to_string_lossy().into_owned()),
    })
}

pub fn save(database_path: &Path, key: &str, value: &str) -> Result<SaveResult, String> {
    if !matches!(key, "settings" | "layout") {
        return Err("Unsupported persistence key".to_string());
    }
    if !valid_json(value) {
        return Err(format!("Refused to save invalid {key} JSON"));
    }

    let (_, archive) = with_corrupt_database_recovery(database_path, || {
        let connection = open(database_path)?;
        connection.execute(
            "INSERT INTO state (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )?;
        Ok(())
    })?;

    Ok(SaveResult {
        recovered: archive.is_some(),
        recovery_archive: archive.map(|path| path.to_string_lossy().into_owned()),
    })
}

fn load_once(
    database_path: &Path,
    legacy_settings: Option<&str>,
    legacy_layout: Option<&str>,
) -> rusqlite::Result<LoadedState> {
    let mut connection = open(database_path)?;
    let transaction = connection.transaction()?;
    let already_migrated = transaction
        .query_row(
            "SELECT value FROM meta WHERE key = 'legacy_migrated'",
            [],
            |row| row.get::<_, String>(0),
        )
        .optional()?
        .is_some();
    let mut recovered = false;

    if !already_migrated {
        recovered |= migrate_value(&transaction, "settings", legacy_settings)?;
        recovered |= migrate_value(&transaction, "layout", legacy_layout)?;
        transaction.execute(
            "INSERT OR REPLACE INTO meta (key, value) VALUES ('legacy_migrated', '1')",
            [],
        )?;
    }

    let (settings, bad_settings) = load_value(&transaction, "settings")?;
    let (layout, bad_layout) = load_value(&transaction, "layout")?;
    recovered |= bad_settings || bad_layout;
    transaction.commit()?;

    Ok(LoadedState {
        settings,
        layout,
        migrated: !already_migrated,
        recovered,
    })
}

fn migrate_value(
    transaction: &Transaction<'_>,
    key: &str,
    value: Option<&str>,
) -> rusqlite::Result<bool> {
    let Some(value) = value else {
        return Ok(false);
    };
    if !valid_json(value) {
        archive_invalid_value(transaction, &format!("legacy_{key}"), value)?;
        return Ok(true);
    }
    transaction.execute(
        "INSERT OR IGNORE INTO state (key, value) VALUES (?1, ?2)",
        params![key, value],
    )?;
    Ok(false)
}

fn load_value(
    transaction: &Transaction<'_>,
    key: &str,
) -> rusqlite::Result<(Option<String>, bool)> {
    let value = transaction
        .query_row("SELECT value FROM state WHERE key = ?1", [key], |row| {
            row.get::<_, String>(0)
        })
        .optional()?;
    if value.as_deref().is_none_or(valid_json) {
        return Ok((value, false));
    }

    if let Some(invalid) = &value {
        archive_invalid_value(transaction, key, invalid)?;
    }
    transaction.execute("DELETE FROM state WHERE key = ?1", [key])?;
    Ok((None, true))
}

fn archive_invalid_value(
    transaction: &Transaction<'_>,
    key: &str,
    value: &str,
) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO recovery (key, value, recovered_at) VALUES (?1, ?2, ?3)",
        params![key, value, now_seconds()],
    )?;
    Ok(())
}

fn open(database_path: &Path) -> rusqlite::Result<Connection> {
    let connection = Connection::open(database_path)?;
    connection.execute_batch(SCHEMA)?;
    Ok(connection)
}

fn with_corrupt_database_recovery<T>(
    database_path: &Path,
    operation: impl Fn() -> rusqlite::Result<T>,
) -> Result<(T, Option<PathBuf>), String> {
    if let Some(parent) = database_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Could not create the local data folder: {error}"))?;
    }

    match operation() {
        Ok(value) => Ok((value, None)),
        Err(error) if is_corruption(&error) => {
            let archive = archive_corrupt_database(database_path)?;
            operation()
                .map(|value| (value, archive))
                .map_err(|retry_error| {
                    format!("Could not recover the local database: {retry_error}")
                })
        }
        Err(error) => Err(format!("Local database error: {error}")),
    }
}

fn is_corruption(error: &rusqlite::Error) -> bool {
    matches!(
        error,
        rusqlite::Error::SqliteFailure(sqlite_error, _)
            if matches!(sqlite_error.code, ErrorCode::DatabaseCorrupt | ErrorCode::NotADatabase)
    )
}

fn archive_corrupt_database(database_path: &Path) -> Result<Option<PathBuf>, String> {
    if !database_path.exists() {
        return Ok(None);
    }
    let parent = database_path.parent().unwrap_or_else(|| Path::new("."));
    let archive = parent.join(format!("ai-city.corrupt-{}.db", now_milliseconds()));
    fs::rename(database_path, &archive)
        .map_err(|error| format!("Could not archive the corrupt local database: {error}"))?;

    for suffix in ["-wal", "-shm"] {
        let sidecar = suffixed_path(database_path, suffix);
        if sidecar.exists() {
            let archived_sidecar = suffixed_path(&archive, suffix);
            fs::rename(&sidecar, &archived_sidecar).map_err(|error| {
                format!(
                    "Could not archive SQLite recovery data {}: {error}",
                    sidecar.display()
                )
            })?;
        }
    }
    Ok(Some(archive))
}

fn suffixed_path(path: &Path, suffix: &str) -> PathBuf {
    let mut value = OsString::from(path.as_os_str());
    value.push(suffix);
    PathBuf::from(value)
}

fn valid_json(value: &str) -> bool {
    serde_json::from_str::<Value>(value).is_ok()
}

fn now_seconds() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

fn now_milliseconds() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static NEXT_TEST: AtomicUsize = AtomicUsize::new(0);

    fn test_database(name: &str) -> PathBuf {
        let number = NEXT_TEST.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir()
            .join(format!(
                "ai-city-storage-{name}-{}-{number}",
                std::process::id()
            ))
            .join("ai-city.db")
    }

    fn remove_test_database(database: &Path) {
        if let Some(parent) = database.parent() {
            let _ = fs::remove_dir_all(parent);
        }
    }

    #[test]
    fn migrates_legacy_values_only_once() {
        let database = test_database("migration");
        let first = load(
            &database,
            Some(r#"{"quality":"eco"}"#.to_string()),
            Some(r#"{"app-one":{"x":1}}"#.to_string()),
        )
        .expect("initial migration should work");
        assert!(first.migrated);
        assert_eq!(first.settings.as_deref(), Some(r#"{"quality":"eco"}"#));

        let second = load(&database, Some(r#"{"quality":"high"}"#.to_string()), None)
            .expect("second load should work");
        assert!(!second.migrated);
        assert_eq!(second.settings, first.settings);
        remove_test_database(&database);
    }

    #[test]
    fn saved_state_survives_reopen() {
        let database = test_database("restart");
        save(&database, "layout", r#"{"app-one":{"x":12,"z":9}}"#).expect("save should work");
        let loaded = load(&database, None, None).expect("load should work");
        assert_eq!(
            loaded.layout.as_deref(),
            Some(r#"{"app-one":{"x":12,"z":9}}"#)
        );
        remove_test_database(&database);
    }

    #[test]
    fn invalid_legacy_json_is_archived_and_ignored() {
        let database = test_database("invalid-legacy");
        let loaded = load(&database, Some("not-json".to_string()), None)
            .expect("invalid legacy JSON should not block startup");
        assert!(loaded.migrated);
        assert!(loaded.recovered);
        assert!(loaded.settings.is_none());

        let connection = open(&database).expect("recovery database should open");
        let recovered_rows: i64 = connection
            .query_row("SELECT COUNT(*) FROM recovery", [], |row| row.get(0))
            .expect("recovery row should be readable");
        assert_eq!(recovered_rows, 1);
        remove_test_database(&database);
    }

    #[test]
    fn corrupt_database_is_quarantined_and_recreated() {
        let database = test_database("corrupt");
        fs::create_dir_all(database.parent().expect("test database has a parent"))
            .expect("test folder should be created");
        fs::write(&database, b"this is not sqlite").expect("corrupt file should be written");

        let loaded = load(&database, None, None).expect("corrupt database should recover");
        assert!(loaded.recovered);
        let archive = loaded
            .recovery_archive
            .as_deref()
            .map(Path::new)
            .expect("recovery should report the archive");
        assert!(archive.exists());
        assert!(database.exists());
        remove_test_database(&database);
    }

    #[test]
    fn invalid_writes_are_refused() {
        let database = test_database("invalid-write");
        let error = save(&database, "settings", "not-json").expect_err("invalid JSON must fail");
        assert!(error.contains("invalid settings JSON"));
        assert!(!database.exists());
        remove_test_database(&database);
    }
}
