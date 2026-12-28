use serde::Serialize;
use std::{
    collections::{HashMap, HashSet},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
use sysinfo::{ProcessesToUpdate, System};
use windows::{Management::Deployment::PackageManager, core::HSTRING};
use winreg::{
    HKEY, RegKey,
    enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, KEY_WOW64_32KEY, KEY_WOW64_64KEY},
};

const UNINSTALL_KEY: &str = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall";

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub id: String,
    pub display_name: String,
    pub publisher: String,
    pub version: String,
    pub installed_size_bytes: Option<u64>,
    pub source_type: String,
    pub category: String,
    pub legacy_ids: Vec<String>,
}

#[derive(Clone, Debug)]
pub struct AppRecord {
    pub info: AppInfo,
    match_roots: Vec<PathBuf>,
    match_executables: Vec<PathBuf>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InventoryResult {
    apps: Vec<AppInfo>,
    hidden_count: usize,
    warnings: Vec<String>,
    scanned_at: u64,
}

#[derive(Debug)]
pub struct DiscoveredInventory {
    pub records: Vec<AppRecord>,
    hidden_count: usize,
    warnings: Vec<String>,
    scanned_at: u64,
}

impl DiscoveredInventory {
    pub fn public_result(&self) -> InventoryResult {
        InventoryResult {
            apps: self.records.iter().map(|app| app.info.clone()).collect(),
            hidden_count: self.hidden_count,
            warnings: self.warnings.clone(),
            scanned_at: self.scanned_at,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityUpdate {
    id: String,
    active: bool,
    matched_process_count: usize,
    io: u64,
    launched_by: Option<String>,
    cpu: f32,
    memory: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct RunningProcess {
    pid: u32,
    started: u64,
    name: String,
    app_id: Option<String>,
    cpu: f32,
    memory: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityResult {
    processes: Vec<RunningProcess>,
    updates: Vec<ActivityUpdate>,
    traffic: crate::traffic::Traffic,
    unknown_process_count: usize,
    sampled_at: u64,
}

pub fn discover_inventory() -> DiscoveredInventory {
    let mut apps = HashMap::<String, AppRecord>::new();
    let mut hidden_count = 0;
    let mut warnings = Vec::new();

    for (hive, view, label) in [
        (HKEY_LOCAL_MACHINE, KEY_WOW64_64KEY, "machine 64-bit"),
        (HKEY_LOCAL_MACHINE, KEY_WOW64_32KEY, "machine 32-bit"),
        (HKEY_CURRENT_USER, KEY_WOW64_64KEY, "current user"),
    ] {
        if let Err(error) = discover_win32(hive, view, &mut apps, &mut hidden_count) {
            warnings.push(format!(
                "Could not read {label} application inventory: {error}"
            ));
        }
    }

    if let Err(error) = discover_packaged(&mut apps, &mut hidden_count) {
        warnings.push(format!(
            "Microsoft Store application inventory is unavailable: {error}"
        ));
    }

    let mut records: Vec<_> = apps.into_values().collect();
    records.sort_by(|left, right| {
        left.info
            .display_name
            .to_lowercase()
            .cmp(&right.info.display_name.to_lowercase())
    });

    DiscoveredInventory {
        records,
        hidden_count,
        warnings,
        scanned_at: now(),
    }
}

pub fn sample_activity(apps: &[AppRecord], watch: bool) -> ActivityResult {
    let mut counts = vec![0usize; apps.len()];
    let mut unknown_process_count = 0;
    // Reuse process histories so CPU deltas have a previous sample.
    static SYSTEM: std::sync::LazyLock<std::sync::Mutex<System>> =
        std::sync::LazyLock::new(|| std::sync::Mutex::new(System::new()));
    let mut system = SYSTEM.lock().unwrap_or_else(|e| e.into_inner());
    // sysinfo needs a baseline interval before the first Windows CPU delta.
    if system.cpus().is_empty() {
        system.refresh_cpu_usage();
        std::thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL);
    }
    system.refresh_cpu_usage();
    system.refresh_memory();
    let cores = std::thread::available_parallelism().map_or(1, |n| n.get()) as f32;
    let mut cpu = vec![0.0f32; apps.len()];
    let mut memory = vec![0u64; apps.len()];
    let previous: HashSet<_> = system
        .processes()
        .iter()
        .map(|(&pid, p)| (pid, p.start_time()))
        .collect();
    let mut owners = HashMap::new();
    let mut launched_by = vec![None; apps.len()];
    let mut io = vec![0u64; apps.len()];
    system.refresh_processes(ProcessesToUpdate::All, true);

    for process in system.processes().values() {
        let Some(executable) = process.exe() else {
            unknown_process_count += 1;
            continue;
        };
        let Some(index) = best_match(executable, apps) else {
            unknown_process_count += 1;
            continue;
        };
        owners.insert(process.pid(), index);
        if previous.contains(&(process.pid(), process.start_time())) {
            let usage = process.disk_usage();
            io[index] = io[index]
                .saturating_add(usage.read_bytes)
                .saturating_add(usage.written_bytes);
        }
        counts[index] += 1;
        cpu[index] += process.cpu_usage() / cores;
        memory[index] = memory[index].saturating_add(process.memory());
    }

    if !previous.is_empty() {
        for (&pid, &child) in &owners {
            let process = &system.processes()[&pid];
            if previous.contains(&(pid, process.start_time())) {
                continue;
            }
            if let Some(parent) = process.parent()
                && let Some(&source) = owners.get(&parent)
                && source != child
                && system.processes()[&parent].start_time() <= process.start_time()
            {
                launched_by[child] = Some(apps[source].info.id.clone());
            }
        }
    }
    let processes = system
        .processes()
        .iter()
        .map(|(&pid, process)| RunningProcess {
            pid: pid.as_u32(),
            started: process.start_time(),
            name: process.name().to_string_lossy().into_owned(),
            app_id: owners.get(&pid).map(|&i| apps[i].info.id.clone()),
            cpu: (process.cpu_usage() / cores).clamp(0.0, 100.0),
            memory: process.memory(),
        })
        .collect();

    ActivityResult {
        processes,
        traffic: crate::traffic::sample(&system, watch),
        updates: apps
            .iter()
            .enumerate()
            .map(|(index, app)| ActivityUpdate {
                id: app.info.id.clone(),
                active: counts[index] > 0,
                matched_process_count: counts[index],
                io: io[index],
                launched_by: launched_by[index].clone(),
                cpu: cpu[index].clamp(0.0, 100.0),
                memory: memory[index],
            })
            .collect(),
        unknown_process_count,
        sampled_at: now(),
    }
}

fn discover_win32(
    hive: HKEY,
    view: u32,
    apps: &mut HashMap<String, AppRecord>,
    hidden_count: &mut usize,
) -> std::io::Result<()> {
    let root = RegKey::predef(hive).open_subkey_with_flags(UNINSTALL_KEY, KEY_READ | view)?;

    for subkey_name in root.enum_keys().flatten() {
        let Ok(key) = root.open_subkey_with_flags(&subkey_name, KEY_READ | view) else {
            continue;
        };
        let display_name = text_value(&key, "DisplayName");
        let publisher = text_value(&key, "Publisher");
        let release_type = text_value(&key, "ReleaseType");
        let system_component = key.get_value::<u32, _>("SystemComponent").unwrap_or(0) == 1;
        let has_parent = !text_value(&key, "ParentKeyName").is_empty();

        if !is_visible_app(
            &display_name,
            &publisher,
            &release_type,
            system_component || has_parent,
        ) {
            *hidden_count += 1;
            continue;
        }

        let version = text_value(&key, "DisplayVersion");
        let installed_size_bytes = estimated_size_bytes(&key);
        let legacy_id = stable_id(&win32_identity(&publisher, &display_name));
        let package_family = text_value(&key, "PackageFamilyName");
        let id = if package_family.is_empty() {
            legacy_id.clone()
        } else {
            stable_id(&packaged_identity(&package_family))
        };
        let mut record = AppRecord {
            info: AppInfo {
                legacy_ids: (id != legacy_id).then_some(legacy_id).into_iter().collect(),
                id,
                display_name: display_name.trim().to_string(),
                publisher: publisher.trim().to_string(),
                version,
                installed_size_bytes,
                source_type: "Win32".to_string(),
                category: classify(&display_name, &publisher).to_string(),
            },
            match_roots: Vec::new(),
            match_executables: Vec::new(),
        };

        let install_location = text_value(&key, "InstallLocation");
        if let Some(path) = registry_match_root(&install_location) {
            record.match_roots.push(path);
        }
        let display_icon = executable_from_icon(&text_value(&key, "DisplayIcon"));
        if let Some(path) = display_icon {
            record.match_executables.push(path);
        }
        merge_record(apps, record);
    }
    Ok(())
}

fn discover_packaged(
    apps: &mut HashMap<String, AppRecord>,
    hidden_count: &mut usize,
) -> windows::core::Result<()> {
    let manager = PackageManager::new()?;
    let packages = manager.FindPackagesByUserSecurityId(&HSTRING::new())?;
    let iterator = packages.First()?;

    while iterator.HasCurrent()? {
        let package = iterator.Current()?;
        let hidden_package = package.IsFramework().unwrap_or(false)
            || package.IsResourcePackage().unwrap_or(false)
            || package.IsBundle().unwrap_or(false);
        let id = package.Id()?;
        let package_name = id.Name()?.to_string();
        let mut display_name = package.DisplayName().unwrap_or_default().to_string();
        let app_entry_names = package.GetAppListEntries().ok().and_then(|entries| {
            let mut names = Vec::new();
            for index in 0..entries.Size().ok()? {
                let name = entries
                    .GetAt(index)
                    .ok()?
                    .DisplayInfo()
                    .ok()?
                    .DisplayName()
                    .ok()?
                    .to_string();
                if !name.trim().is_empty() {
                    names.push(name);
                }
            }
            Some(names)
        });
        if app_entry_names.as_ref().is_some_and(Vec::is_empty) {
            *hidden_count += 1;
            iterator.MoveNext()?;
            continue;
        }
        if display_name.is_empty()
            || display_name.to_lowercase().starts_with("ms-resource:")
            || is_packaged_helper(&display_name, &package_name)
        {
            display_name = app_entry_names
                .as_ref()
                .and_then(|names| {
                    names
                        .iter()
                        .find(|name| !is_packaged_helper(name, &package_name))
                })
                .cloned()
                .unwrap_or_else(|| friendly_package_name(&package_name));
        }
        if is_packaged_helper(&display_name, &package_name) {
            *hidden_count += 1;
            iterator.MoveNext()?;
            continue;
        }
        if display_name.is_empty() || display_name.to_lowercase().starts_with("ms-resource:") {
            display_name = friendly_package_name(&package_name);
        }
        let publisher = package
            .PublisherDisplayName()
            .unwrap_or_default()
            .to_string();

        if hidden_package || !is_visible_app(&display_name, &publisher, "", false) {
            *hidden_count += 1;
            iterator.MoveNext()?;
            continue;
        }

        let family_name = id.FamilyName()?.to_string();
        let version = id.Version()?;
        let mut record = AppRecord {
            info: AppInfo {
                id: stable_id(&packaged_identity(&family_name)),
                display_name: display_name.clone(),
                publisher: publisher.clone(),
                version: format!(
                    "{}.{}.{}.{}",
                    version.Major, version.Minor, version.Build, version.Revision
                ),
                installed_size_bytes: None,
                source_type: "Microsoft Store".to_string(),
                category: classify(&display_name, &publisher).to_string(),
                legacy_ids: Vec::new(),
            },
            match_roots: Vec::new(),
            match_executables: Vec::new(),
        };
        if let Ok(location) = package.InstalledLocation()
            && let Ok(path) = location.Path()
        {
            record.match_roots.push(PathBuf::from(path.to_string()));
        }
        merge_record(apps, record);
        iterator.MoveNext()?;
    }
    Ok(())
}

fn merge_record(apps: &mut HashMap<String, AppRecord>, incoming: AppRecord) {
    let id = incoming.info.id.clone();
    if let Some(current) = apps.get_mut(&id) {
        if current.info.source_type != incoming.info.source_type {
            current.info.source_type = "Win32 + Microsoft Store".to_string();
        }
        if current.info.version.is_empty() {
            current.info.version = incoming.info.version;
        }
        if current.info.installed_size_bytes.is_none() {
            current.info.installed_size_bytes = incoming.info.installed_size_bytes;
        }
        current.info.legacy_ids.extend(incoming.info.legacy_ids);
        current.info.legacy_ids.sort();
        current.info.legacy_ids.dedup();
        current.match_roots.extend(incoming.match_roots);
        current.match_executables.extend(incoming.match_executables);
        deduplicate_paths(&mut current.match_roots);
        deduplicate_paths(&mut current.match_executables);
    } else {
        apps.insert(id, incoming);
    }
}

fn deduplicate_paths(paths: &mut Vec<PathBuf>) {
    let mut seen = HashSet::new();
    paths.retain(|path| seen.insert(comparable_path(path)));
}

fn best_match(executable: &Path, apps: &[AppRecord]) -> Option<usize> {
    let process_path = comparable_path(executable);
    if process_path.is_empty() {
        return None;
    }

    let mut best: Option<(usize, usize)> = None;
    let mut ambiguous = false;
    for (index, app) in apps.iter().enumerate() {
        let score = app
            .match_executables
            .iter()
            .filter_map(|path| {
                let candidate = comparable_path(path);
                (candidate == process_path).then_some(100_000 + candidate.len())
            })
            .chain(app.match_roots.iter().filter_map(|path| {
                let root = comparable_path(path);
                (!root.is_empty()
                    && (process_path == root || process_path.starts_with(&format!("{root}\\"))))
                .then_some(root.len())
            }))
            .max();

        let Some(score) = score else { continue };
        match best {
            None => {
                best = Some((index, score));
                ambiguous = false;
            }
            Some((_, best_score)) if score > best_score => {
                best = Some((index, score));
                ambiguous = false;
            }
            Some((_, best_score)) if score == best_score => ambiguous = true,
            _ => {}
        }
    }
    (!ambiguous).then_some(best?.0)
}

fn text_value(key: &RegKey, name: &str) -> String {
    clean_text(&key.get_value::<String, _>(name).unwrap_or_default())
}

fn estimated_size_bytes(key: &RegKey) -> Option<u64> {
    key.get_value::<u64, _>("EstimatedSize")
        .ok()
        .or_else(|| key.get_value::<u32, _>("EstimatedSize").ok().map(u64::from))
        .and_then(kilobytes_to_bytes)
}

fn kilobytes_to_bytes(kilobytes: u64) -> Option<u64> {
    const MAX_REASONABLE_APP_BYTES: u64 = 16 * 1024 * 1024 * 1024 * 1024;
    kilobytes
        .checked_mul(1024)
        .filter(|bytes| *bytes > 0 && *bytes <= MAX_REASONABLE_APP_BYTES)
}

fn clean_text(value: &str) -> String {
    value
        .chars()
        .filter(|character| !character.is_control())
        .collect::<String>()
        .trim()
        .to_string()
}

fn executable_from_icon(value: &str) -> Option<PathBuf> {
    let trimmed = value.trim().trim_matches('"');
    let lower = trimmed.to_lowercase();
    let end = lower.find(".exe").map(|index| index + 4)?;
    Some(PathBuf::from(trimmed[..end].trim_matches('"')))
}

fn registry_match_root(value: &str) -> Option<PathBuf> {
    let trimmed = value.trim().trim_matches('"').trim_end_matches(['\\', '/']);
    if trimmed.is_empty() {
        return None;
    }

    let comparable = trimmed.replace('/', "\\").to_lowercase();
    let without_drive = comparable
        .strip_prefix(|character: char| character.is_ascii_alphabetic())
        .and_then(|path| path.strip_prefix(":"))
        .unwrap_or(&comparable)
        .trim_start_matches('\\');
    let segments: Vec<_> = without_drive
        .split('\\')
        .filter(|segment| !segment.is_empty())
        .collect();
    let generic_root = segments.len() == 1
        && matches!(
            segments[0],
            "program files" | "program files (x86)" | "programdata" | "users" | "windows"
        );
    let user_profile = segments.len() == 2 && segments[0] == "users";

    (!(segments.is_empty() || generic_root || user_profile)).then(|| PathBuf::from(trimmed))
}

fn friendly_package_name(value: &str) -> String {
    value
        .replace(['.', '_'], " ")
        .split_whitespace()
        .map(|word| {
            let mut characters = word.chars();
            characters
                .next()
                .map(|first| first.to_uppercase().collect::<String>() + characters.as_str())
                .unwrap_or_default()
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn is_packaged_helper(display_name: &str, package_name: &str) -> bool {
    let compact = display_name
        .chars()
        .filter(|character| character.is_ascii_hexdigit())
        .count();
    let looks_like_identifier = display_name.len() >= 24
        && compact >= display_name.len().saturating_sub(6)
        && display_name
            .chars()
            .any(|character| character.is_ascii_digit());
    let text = format!("{display_name} {package_name}").to_lowercase();
    let system_package = [
        "microsoft.getstarted",
        "microsoft.sechealthui",
        "microsoft.windowsfeedbackhub",
        "windows.immersivecontrolpanel",
    ]
    .iter()
    .any(|name| package_name.eq_ignore_ascii_case(name));
    looks_like_identifier
        || system_package
        || [
            "add folder suggestions",
            "app resolver",
            "assigned access",
            "capture picker",
            "cloud experience host",
            "content delivery manager",
            "dialog",
            "input experience",
            "language experience pack",
            "lockapp",
            "oobe",
            "people experience host",
            "shell experience host",
            "start menu experience",
            "windows feature experience pack",
        ]
        .iter()
        .any(|needle| text.contains(needle))
}

fn normalized_identity_part(value: &str) -> String {
    value
        .to_lowercase()
        .chars()
        .filter(|character| character.is_alphanumeric())
        .collect()
}

fn win32_identity(publisher: &str, display_name: &str) -> String {
    format!(
        "win32|{}|{}",
        normalized_identity_part(publisher),
        normalized_identity_part(display_name)
    )
}

fn packaged_identity(package_family: &str) -> String {
    format!("packaged|{}", package_family.trim())
}

fn stable_id(identity: &str) -> String {
    let hash = identity
        .as_bytes()
        .iter()
        .fold(0xcbf29ce484222325u64, |hash, byte| {
            (hash ^ u64::from(*byte)).wrapping_mul(0x100000001b3)
        });
    format!("app-{hash:016x}")
}

fn is_visible_app(name: &str, publisher: &str, release_type: &str, marked_system: bool) -> bool {
    if marked_system || name.trim().is_empty() {
        return false;
    }
    let text = format!("{name} {publisher} {release_type}").to_lowercase();
    let update = text.contains("security update")
        || text.contains("windows update")
        || text.contains("hotfix")
        || name.to_lowercase().starts_with("update for ")
        || name.to_lowercase().starts_with("kb");
    let runtime = text.contains("runtime")
        || text.contains("redistributable")
        || text.contains("webview2 runtime")
        || text.contains("windows desktop runtime")
        || text.contains("asp.net core runtime")
        || text.contains(".net runtime")
        || text.contains("java runtime")
        || text.contains("physx system software")
        || name.eq_ignore_ascii_case("openal");
    let helper = text.contains("update helper")
        || text.contains("update service")
        || text.contains("maintenance service")
        || text.contains("crash reporter")
        || text.contains("install manager")
        || text.contains("mobile device support")
        || text.contains("online services")
        || text.contains("gameinput")
        || text.contains("coreeditorfonts")
        || text.contains("lighting effect add-on")
        || text.contains("software development kit")
        || text.contains("toolchain installer")
        || text.contains("visual studio installer")
        || text.contains(" sdk")
        || text.contains("vanguard")
        || name.to_lowercase().ends_with(" service");
    let driver = text.contains("graphics driver")
        || text.contains("audio driver")
        || text.contains("chipset driver")
        || text.contains("chipset software")
        || text.contains("device driver")
        || name.to_lowercase().ends_with(" driver");
    !(update || runtime || helper || driver)
}

fn classify(name: &str, publisher: &str) -> &'static str {
    let text = format!("{name} {publisher}").to_lowercase();
    let contains_any = |needles: &[&str]| needles.iter().any(|needle| text.contains(needle));
    if contains_any(&[
        "steam",
        "epic games",
        "battle.net",
        "riot games",
        "riot client",
        "rockstar games",
        "xbox",
        "gog galaxy",
        "game launcher",
        "7launcher",
        "fivem",
        "pubg",
        "red dead redemption",
        "grand theft auto",
        "gta ",
        "valorant",
        "roblox",
        "satisfactory",
    ]) {
        "Gaming"
    } else if contains_any(&[
        "visual studio",
        "vs code",
        "vscode",
        "github",
        "gitkraken",
        "docker",
        "jetbrains",
        "android studio",
        "postman",
        "python",
        "node.js",
        "powershell",
        "terminal",
    ]) || name.trim().eq_ignore_ascii_case("git")
    {
        "Development"
    } else if contains_any(&[
        "photoshop",
        "illustrator",
        "blender",
        "figma",
        "canva",
        "capcut",
        "davinci resolve",
        "adobe",
    ]) {
        "Creative"
    } else if contains_any(&[
        "spotify",
        "vlc",
        "media player",
        "itunes",
        "audacity",
        "obs studio",
        "plex",
    ]) {
        "Media"
    } else if contains_any(&[
        "discord", "slack", "teams", "zoom", "telegram", "whatsapp", "signal",
    ]) {
        "Communication"
    } else if contains_any(&[
        "microsoft 365",
        "office",
        "word",
        "excel",
        "powerpoint",
        "notion",
        "libreoffice",
    ]) {
        "Productivity"
    } else if contains_any(&[
        "7-zip",
        "winrar",
        "everything",
        "powertoys",
        "calculator",
        "utility",
    ]) {
        "Utilities"
    } else {
        "Other"
    }
}

fn comparable_path(path: &Path) -> String {
    path.to_string_lossy()
        .trim()
        .trim_matches('"')
        .trim_end_matches(['\\', '/'])
        .replace('/', "\\")
        .to_lowercase()
}

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn process_record(id: &str, roots: &[&str], executables: &[&str]) -> AppRecord {
        AppRecord {
            info: AppInfo {
                id: id.into(),
                display_name: id.into(),
                publisher: String::new(),
                version: String::new(),
                installed_size_bytes: None,
                source_type: "Win32".into(),
                category: "Other".into(),
                legacy_ids: Vec::new(),
            },
            match_roots: roots.iter().map(PathBuf::from).collect(),
            match_executables: executables.iter().map(PathBuf::from).collect(),
        }
    }

    #[test]
    fn stable_identity_does_not_include_version() {
        let identity = win32_identity("Microsoft", "Visual Studio Code");
        assert_eq!(stable_id(&identity), stable_id(&identity));
        assert_ne!(
            stable_id(&identity),
            stable_id("win32|microsoft|visualstudio")
        );
    }

    #[test]
    fn only_explicit_package_family_reconciles_sources() {
        let family = "Contoso.Photos_123456789abcd";
        let legacy_id = stable_id(&win32_identity("Contoso", "Contoso Photos"));
        let shared_id = stable_id(&packaged_identity(family));
        let record = |id: String, source: &str, legacy_ids: Vec<String>| AppRecord {
            info: AppInfo {
                id,
                display_name: "Contoso Photos".into(),
                publisher: "Contoso".into(),
                version: "1.0".into(),
                installed_size_bytes: None,
                source_type: source.into(),
                category: "Creative".into(),
                legacy_ids,
            },
            match_roots: Vec::new(),
            match_executables: Vec::new(),
        };

        let mut apps = HashMap::new();
        merge_record(
            &mut apps,
            record(shared_id.clone(), "Win32", vec![legacy_id.clone()]),
        );
        merge_record(
            &mut apps,
            record(shared_id.clone(), "Microsoft Store", Vec::new()),
        );
        assert_eq!(apps.len(), 1);
        assert_eq!(apps[&shared_id].info.source_type, "Win32 + Microsoft Store");
        assert_eq!(apps[&shared_id].info.legacy_ids, vec![legacy_id.clone()]);

        merge_record(&mut apps, record(legacy_id, "Win32", Vec::new()));
        assert_eq!(
            apps.len(),
            2,
            "matching names alone must not be deduplicated"
        );
    }

    #[test]
    fn hides_components_but_keeps_normal_apps() {
        assert!(!is_visible_app(
            "Microsoft Visual C++ Redistributable",
            "Microsoft",
            "",
            false
        ));
        assert!(!is_visible_app("Graphics Driver", "Example", "", false));
        assert!(!is_visible_app(
            "Microsoft Visual C++ 2012 x64 Minimum Runtime",
            "Microsoft",
            "",
            false
        ));
        assert!(!is_visible_app("ASUS Framework Service", "ASUS", "", false));
        assert!(!is_visible_app(
            "Windows Software Development Kit",
            "Microsoft",
            "",
            false
        ));
        assert!(!is_visible_app("Anything", "Example", "", true));
        assert!(is_visible_app("Visual Studio Code", "Microsoft", "", false));
    }

    #[test]
    fn classifies_with_small_explicit_rules() {
        assert_eq!(classify("Steam", "Valve"), "Gaming");
        assert_eq!(classify("Visual Studio Code", "Microsoft"), "Development");
        assert_eq!(classify("Red Dead Redemption 2", "Rockstar"), "Gaming");
        assert_eq!(classify("CapCut", "ByteDance"), "Creative");
        assert_eq!(classify("Some New App", "Unknown"), "Other");
    }

    #[test]
    fn registry_text_drops_control_characters() {
        assert_eq!(clean_text("Roblox Player\0\r\n"), "Roblox Player");
    }

    #[test]
    fn installed_size_is_bounded_and_converted_from_kilobytes() {
        assert_eq!(kilobytes_to_bytes(1024), Some(1024 * 1024));
        assert_eq!(kilobytes_to_bytes(0), None);
        assert_eq!(kilobytes_to_bytes(u64::MAX), None);
        assert_eq!(kilobytes_to_bytes(17 * 1024 * 1024 * 1024), None);
    }

    #[test]
    fn rejects_broad_registry_match_roots() {
        assert!(registry_match_root(r"C:\").is_none());
        assert!(registry_match_root(r"C:\Program Files").is_none());
        assert!(registry_match_root(r"C:\Users\Samay").is_none());
        assert_eq!(
            registry_match_root(r#""C:\Program Files\Git\""#),
            Some(PathBuf::from(r"C:\Program Files\Git"))
        );
        assert_eq!(
            registry_match_root(r"F:\Satisfactory\"),
            Some(PathBuf::from(r"F:\Satisfactory"))
        );
    }

    #[test]
    fn packaged_helpers_are_not_city_buildings() {
        assert!(is_packaged_helper(
            "Add Folder Suggestions dialog",
            "Microsoft.Windows.ShellExperienceHost"
        ));
        assert!(is_packaged_helper(
            "1527c705-839a-4832-9118-54d4Bd6a0c89",
            "Example.Package"
        ));
        assert!(!is_packaged_helper(
            "Windows Calculator",
            "Microsoft.WindowsCalculator"
        ));
    }

    #[test]
    fn ambiguous_process_path_is_left_unknown() {
        assert_eq!(
            best_match(
                Path::new(r"C:\Apps\Shared\app.exe"),
                &[
                    process_record("a", &[r"C:\Apps\Shared"], &[]),
                    process_record("b", &[r"C:\Apps\Shared"], &[]),
                ]
            ),
            None
        );
    }

    #[test]
    fn strongest_unambiguous_process_evidence_wins() {
        let apps = [
            process_record("suite", &[r"C:\Apps\Suite"], &[]),
            process_record("editor", &[r"C:\Apps\Suite\Editor"], &[]),
            process_record("exact", &[], &[r"C:\Apps\Suite\Editor\app.exe"]),
        ];
        assert_eq!(
            best_match(Path::new(r"C:\Apps\Suite\Editor\helper.exe"), &apps),
            Some(1),
            "the most specific install root should win"
        );
        assert_eq!(
            best_match(Path::new(r"C:\Apps\Suite\Editor\app.exe"), &apps),
            Some(2),
            "an exact executable path should beat install roots"
        );
        assert_eq!(best_match(Path::new(r"C:\Unknown\app.exe"), &apps), None);
    }

    #[test]
    #[ignore = "reads the current Windows inventory; run as an explicit local smoke check"]
    fn live_inventory_smoke() {
        let discovered = discover_inventory();
        let win32 = discovered
            .records
            .iter()
            .filter(|app| app.info.source_type == "Win32")
            .count();
        let packaged = discovered
            .records
            .iter()
            .filter(|app| app.info.source_type.contains("Microsoft Store"))
            .count();
        let reconciled = discovered
            .records
            .iter()
            .filter(|app| app.info.source_type == "Win32 + Microsoft Store")
            .count();
        let sized = discovered
            .records
            .iter()
            .filter(|app| app.info.installed_size_bytes.is_some())
            .count();
        println!(
            "visible={}, win32={win32}, packaged={packaged}, reconciled={reconciled}, sized={sized}, hidden={}, warnings={:?}",
            discovered.records.len(),
            discovered.hidden_count,
            discovered.warnings
        );
        assert!(!discovered.records.is_empty());
        let activity = sample_activity(&discovered.records, false);
        let active = activity
            .updates
            .iter()
            .filter(|update| update.active)
            .count();
        println!(
            "active_buildings={active}, unknown_processes={}",
            activity.unknown_process_count
        );
        assert_eq!(activity.updates.len(), discovered.records.len());
        assert!(!activity.processes.is_empty());
        assert_eq!(
            activity
                .processes
                .iter()
                .filter(|p| p.app_id.is_none())
                .count(),
            activity.unknown_process_count
        );
        assert_eq!(
            activity.processes.len(),
            activity.unknown_process_count
                + activity
                    .updates
                    .iter()
                    .map(|u| u.matched_process_count)
                    .sum::<usize>()
        );
    }
}
