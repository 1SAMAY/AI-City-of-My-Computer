use serde::Serialize;
use std::{
    collections::HashMap,
    ffi::OsString,
    sync::{LazyLock, Mutex},
};
use sysinfo::System;

#[derive(Debug, Serialize)]
pub struct Traffic {
    io: u64,
    received: u64,
    sent: u64,
    station: crate::station::Vitals,
    files: Vec<u64>,
    watching: bool,
    chrome: Option<Vec<crate::chrome_downloads::Download>>,
}
type Files = HashMap<OsString, u64>;
#[derive(Default)]
struct Snapshot {
    networks: Option<sysinfo::Networks>,
    counters: HashMap<(sysinfo::Pid, u64), u64>,
    files: Option<Files>,
}
static LAST: LazyLock<Mutex<Snapshot>> = LazyLock::new(Default::default);

fn downloads() -> Option<Files> {
    let dir = std::path::PathBuf::from(std::env::var_os("USERPROFILE")?).join("Downloads");
    if dir.symlink_metadata().ok()?.is_symlink() {
        return None;
    }
    let mut files = Files::new();
    for (i, entry) in dir.read_dir().ok()?.enumerate() {
        if i >= 4096 {
            return None;
        }
        let Ok(entry) = entry else { continue };
        let Ok(info) = entry.metadata() else { continue };
        if info.is_file()
            && !entry
                .file_name()
                .to_string_lossy()
                .to_ascii_lowercase()
                .ends_with(".crdownload")
        {
            files.insert(entry.file_name(), info.len());
        }
    }
    Some(files)
}

fn growth(previous: Option<&Files>, current: Option<&Files>) -> Vec<u64> {
    let (Some(old), Some(new)) = (previous, current) else {
        return vec![];
    };
    let mut events: Vec<_> = new
        .iter()
        .filter_map(|(name, &size)| (size > *old.get(name).unwrap_or(&0)).then_some(size))
        .collect();
    events.sort_unstable_by(|a, b| b.cmp(a));
    events.truncate(12);
    events
}

pub fn sample(system: &System, watch: bool) -> Traffic {
    let mut last = LAST.lock().unwrap_or_else(|e| e.into_inner());
    let mut io = 0u64;
    let mut counters = HashMap::new();
    for (&pid, p) in system.processes() {
        let usage = p.disk_usage();
        let total = usage
            .total_read_bytes
            .saturating_add(usage.total_written_bytes);
        let key = (pid, p.start_time());
        if let Some(&before) = last.counters.get(&key) {
            io = io.saturating_add(total.saturating_sub(before));
        }
        counters.insert(key, total);
    }
    let current = if watch { downloads() } else { None };
    let files = growth(last.files.as_ref(), current.as_ref());
    let watching = current.is_some();
    let received = if let Some(networks) = last.networks.as_mut() {
        networks.refresh(true);
        networks.iter().map(|(_, data)| data.received()).sum()
    } else {
        last.networks = Some(sysinfo::Networks::new_with_refreshed_list());
        0
    };
    last.counters = counters;
    last.files = current;
    Traffic {
        io,
        received,
        sent: last
            .networks
            .as_ref()
            .map_or(0, |n| n.iter().map(|(_, d)| d.transmitted()).sum()),
        station: crate::station::sample(system),
        files,
        watching,
        chrome: if watch {
            crate::chrome_downloads::recent()
        } else {
            None
        },
    }
}

#[test]
fn only_new_or_growing_files() {
    let first = Files::from([("a".into(), 100), ("b".into(), 20)]);
    let next = Files::from([("a".into(), 90), ("b".into(), 22), ("c".into(), 180)]);
    assert!(growth(None, Some(&first)).is_empty());
    assert_eq!(growth(Some(&first), Some(&next)), vec![180, 22]);
    assert!(growth(Some(&next), Some(&next)).is_empty());
}
