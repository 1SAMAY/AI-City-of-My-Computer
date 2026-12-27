use rusqlite::{Connection, OpenFlags};
use serde::Serialize;
use std::{path::Path, time::Duration};

#[derive(Debug, Serialize)]
pub struct Download {
    // Only timing, transfer size and state leave the local reader.
    pub started: i64,
    pub ended: i64,
    pub bytes: i64,
    pub state: i32,
}

fn read(db: &Connection) -> rusqlite::Result<Vec<Download>> {
    db.busy_timeout(Duration::from_millis(20))?;
    let mut query = db.prepare(
        "SELECT start_time/1000-11644473600000, end_time/1000-11644473600000,
                received_bytes, state
         FROM downloads WHERE start_time > (unixepoch('now','-24 hours')+11644473600)*1000000
         ORDER BY start_time DESC LIMIT 12",
    )?;
    query
        .query_map([], |r| {
            Ok(Download {
                started: r.get(0)?,
                ended: r.get(1)?,
                bytes: r.get(2)?,
                state: r.get(3)?,
            })
        })?
        .collect()
}

fn profile(path: &Path) -> Option<Vec<Download>> {
    let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let db = Connection::open_with_flags(path, flags).ok()?;
    match read(&db) {
        Ok(rows) => Some(rows),
        Err(e)
            if matches!(
                e.sqlite_error_code(),
                Some(rusqlite::ErrorCode::DatabaseBusy | rusqlite::ErrorCode::DatabaseLocked)
            ) =>
        {
            // Chrome can keep an exclusive lock. Use a fresh, read-only best-effort
            // view each poll; a busy/inconsistent snapshot is retried next sample.
            let file = path
                .to_str()?
                .replace('\\', "/")
                .replace('%', "%25")
                .replace('?', "%3f")
                .replace('#', "%23");
            let uri = format!("file:///{file}?mode=ro&immutable=1");
            let view = Connection::open_with_flags(uri, flags | OpenFlags::SQLITE_OPEN_URI).ok()?;
            read(&view).ok()
        }
        Err(_) => None,
    }
}

pub fn recent() -> Option<Vec<Download>> {
    let root = std::path::PathBuf::from(std::env::var_os("USERPROFILE")?)
        .join("AppData/Local/Google/Chrome/User Data");
    let mut records = Vec::new();
    let mut readable = false;
    for item in root.read_dir().ok()?.flatten() {
        let name = item.file_name();
        let name = name.to_string_lossy();
        if name != "Default"
            && !name
                .strip_prefix("Profile ")
                .is_some_and(|n| n.parse::<u32>().is_ok())
        {
            continue;
        }
        if !item.file_type().is_ok_and(|t| t.is_dir()) {
            continue;
        }
        let path = item.path().join("History");
        if !path.symlink_metadata().is_ok_and(|m| m.is_file()) {
            continue;
        }
        if let Some(rows) = profile(&path) {
            readable = true;
            records.extend(rows);
        }
    }
    records.sort_by_key(|r| std::cmp::Reverse(r.started));
    records.truncate(12);
    readable.then_some(records)
}

#[test]
fn recent_states_include_tiny_files_and_cancellations() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE downloads(start_time INTEGER,end_time INTEGER,received_bytes INTEGER,state INTEGER);
      INSERT INTO downloads VALUES ((unixepoch()+11644473600)*1000000,0,0,2),
        ((unixepoch()+11644473599)*1000000,(unixepoch()+11644473600)*1000000,25,1),
        (1,1,456,1);").unwrap();
    let rows = read(&db).unwrap();
    assert_eq!(rows.len(), 2);
    assert_eq!((rows[0].state, rows[1].bytes), (2, 25));
}
