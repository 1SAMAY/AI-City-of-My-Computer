use std::{
    collections::BTreeMap,
    fs::{self, File},
    io::{self, Read},
    os::windows::fs::{MetadataExt, OpenOptionsExt},
    path::{Path, PathBuf},
    time::{Duration, Instant},
};

type Entry = (String, u64, u64, u64);
#[derive(Default, serde::Serialize)]
pub struct Survey {
    files: Vec<Entry>,
    copies: Vec<(String, String, u64)>,
    partial: bool,
    limited: bool,
}
fn regular(m: &fs::Metadata) -> bool {
    // Skip offline, reparse, hidden, system and recall-on-access entries.
    m.file_attributes() & (0x1000 | 0x400 | 0x2 | 0x4 | 0x40000 | 0x400000) == 0
}
fn compare(a: &Path, b: &Path, size: u64) -> io::Result<bool> {
    let open = |p: &Path| -> io::Result<File> {
        let f = File::options()
            .read(true)
            .custom_flags(0x00200000)
            .open(p)?;
        let m = f.metadata()?;
        if !regular(&m) || m.len() != size {
            return Err(io::ErrorKind::InvalidData.into());
        }
        Ok(f)
    };
    let (mut x, mut y) = (open(a)?, open(b)?);
    let (mut l, mut r) = ([0; 32768], [0; 32768]);
    let mut left = size;
    while left > 0 {
        let n = left.min(32768) as usize;
        x.read_exact(&mut l[..n])?;
        y.read_exact(&mut r[..n])?;
        if l[..n] != r[..n] {
            return Ok(false);
        }
        left -= n as u64
    }
    Ok(true)
}
fn scan(root: &Path, check: bool) -> Result<Survey, String> {
    let mut s = Survey::default();
    let mut todo = vec![root.to_owned()];
    let mut count = 0;
    let deadline = Instant::now() + Duration::from_secs(2);
    'walk: while let Some(dir) = todo.pop() {
        if !fs::symlink_metadata(&dir).is_ok_and(|m| regular(&m) && m.is_dir()) {
            if dir == root {
                return Err("Choose an available local folder without links.".into());
            }
            s.partial = true;
            continue;
        }
        let Ok(items) = fs::read_dir(&dir) else {
            s.partial = true;
            continue;
        };
        for item in items {
            count += 1;
            if count > 5000 || Instant::now() > deadline {
                s.partial = true;
                break 'walk;
            }
            let Ok(item) = item else {
                s.partial = true;
                continue;
            };
            let Ok(m) = item.metadata() else {
                s.partial = true;
                continue;
            };
            if !regular(&m) {
                continue;
            }
            let p = item.path();
            if m.is_dir() {
                todo.push(p)
            } else if m.is_file() {
                s.files.push((
                    p.strip_prefix(root).unwrap().to_string_lossy().into_owned(),
                    m.len(),
                    m.last_write_time(),
                    m.creation_time(),
                ))
            }
        }
    }
    if check {
        let mut groups: BTreeMap<u64, Vec<&str>> = BTreeMap::new();
        let mut budget = 128 * 1024 * 1024u64;
        'files: for (name, size, _, _) in &s.files {
            if *size == 0 {
                continue;
            }
            let candidates = groups.entry(*size).or_default();
            for a in candidates.iter() {
                if Instant::now() > deadline || s.copies.len() >= 100 {
                    s.limited = true;
                    break 'files;
                }
                if *size > budget / 2 {
                    s.limited = true;
                    continue 'files;
                }
                budget -= size * 2;
                match compare(&root.join(a), &root.join(name), *size) {
                    Ok(true) => {
                        s.copies.push((a.to_string(), name.clone(), *size));
                        continue 'files;
                    }
                    Err(_) => s.limited = true,
                    Ok(false) => (),
                }
            }
            candidates.push(name)
        }
    }
    Ok(s)
}
#[tauri::command]
pub async fn survey(folder: String, check: bool) -> Result<Survey, String> {
    if !matches!(
        folder.as_str(),
        "Downloads" | "Desktop" | "Documents" | "Pictures"
    ) {
        return Err("Unknown folder".into());
    }
    let root =
        PathBuf::from(std::env::var_os("USERPROFILE").ok_or("No local profile")?).join(folder);
    tauri::async_runtime::spawn_blocking(move || scan(&root, check))
        .await
        .map_err(|e| e.to_string())?
}
#[test]
fn duplicates() -> io::Result<()> {
    let dir = std::env::temp_dir().join(format!(
        "city-{}-{:?}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir(&dir)?;
    for (a, b) in [("a", "abc"), ("b", "abc"), ("c", "def")] {
        fs::write(dir.join(a), b)?
    }
    assert!(scan(&dir, false).unwrap().copies.is_empty());
    let s = scan(&dir, true).unwrap();
    assert_eq!((s.files.len(), s.copies.len()), (3, 1));
    fs::remove_dir_all(dir)
}
