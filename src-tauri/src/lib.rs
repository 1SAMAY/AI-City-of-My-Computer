mod network;
mod warehouses;
mod voice;
mod chrome_downloads;
mod exports;
mod hardware;
mod inventory;
mod station;
mod storage;
mod traffic;

use exports::ExportResult;
use hardware::HardwareProfile;
use inventory::{ActivityResult, AppRecord, InventoryResult};
use std::{
    path::PathBuf,
    sync::{Arc, Mutex, RwLock},
};
use storage::{PersistentState, SaveResult};
use tauri::{Manager, State};

#[derive(Default)]
struct AppState {
    inventory: RwLock<Vec<AppRecord>>,
}

struct StorageState {
    database_path: PathBuf,
    access: Arc<Mutex<()>>,
}

#[tauri::command]
async fn open_application(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let name = state
        .inventory
        .read()
        .map_err(|_| "Inventory unavailable")?
        .iter()
        .find(|a| a.info.id == id)
        .ok_or("Unknown application")?
        .info
        .display_name
        .clone();
    tauri::async_runtime::spawn_blocking(move || station::launch(name))
        .await
        .map_err(|_| "Shortcut lookup failed")?
}

#[tauri::command]
async fn probe_hardware() -> Result<HardwareProfile, String> {
    tauri::async_runtime::spawn_blocking(hardware::probe)
        .await
        .map_err(|error| format!("Hardware probe failed: {error}"))
}

#[tauri::command]
async fn refresh_inventory(state: State<'_, AppState>) -> Result<InventoryResult, String> {
    let discovered = tauri::async_runtime::spawn_blocking(inventory::discover_inventory)
        .await
        .map_err(|error| format!("Inventory worker failed: {error}"))?;

    let result = discovered.public_result();
    *state
        .inventory
        .write()
        .map_err(|_| "Inventory state is unavailable".to_string())? = discovered.records;
    Ok(result)
}

#[tauri::command]
async fn sample_activity(
    state: State<'_, AppState>,
    watch: bool,
) -> Result<ActivityResult, String> {
    let apps = state
        .inventory
        .read()
        .map_err(|_| "Inventory state is unavailable".to_string())?
        .clone();

    tauri::async_runtime::spawn_blocking(move || inventory::sample_activity(&apps, watch))
        .await
        .map_err(|error| format!("Activity worker failed: {error}"))
}

#[tauri::command]
async fn load_persistent_state(
    state: State<'_, StorageState>,
    legacy_settings: Option<String>,
    legacy_layout: Option<String>,
) -> Result<PersistentState, String> {
    let database_path = state.database_path.clone();
    let access = Arc::clone(&state.access);
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = access
            .lock()
            .map_err(|_| "Local database access is unavailable".to_string())?;
        storage::load(&database_path, legacy_settings, legacy_layout)
    })
    .await
    .map_err(|error| format!("Storage worker failed: {error}"))?
}

#[tauri::command]
async fn save_persistent_state(
    state: State<'_, StorageState>,
    key: String,
    value: String,
) -> Result<SaveResult, String> {
    let database_path = state.database_path.clone();
    let access = Arc::clone(&state.access);
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = access
            .lock()
            .map_err(|_| "Local database access is unavailable".to_string())?;
        storage::save(&database_path, &key, &value)
    })
    .await
    .map_err(|error| format!("Storage worker failed: {error}"))?
}

#[tauri::command]
async fn export_local_file(
    state: State<'_, StorageState>,
    kind: String,
    content: String,
) -> Result<ExportResult, String> {
    let app_data = state
        .database_path
        .parent()
        .ok_or_else(|| "Local data folder is unavailable".to_string())?
        .to_path_buf();
    tauri::async_runtime::spawn_blocking(move || exports::write(&app_data, &kind, &content))
        .await
        .map_err(|error| format!("Export worker failed: {error}"))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .setup(|app| {
            let database_path = app.path().app_data_dir()?.join("ai-city.db");
            app.manage(StorageState {
                database_path,
                access: Arc::new(Mutex::new(())),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            voice::listen_once,
            open_application,
            probe_hardware,
            refresh_inventory,
            sample_activity,
            network::connections,
            warehouses::survey,
            load_persistent_state,
            save_persistent_state,
            export_local_file
        ])
        .run(tauri::generate_context!())
        .expect("AI City could not start");
}
