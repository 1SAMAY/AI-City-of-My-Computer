mod inventory;

use inventory::{ActivityResult, AppRecord, InventoryResult};
use std::sync::RwLock;
use tauri::State;

#[derive(Default)]
struct AppState {
    inventory: RwLock<Vec<AppRecord>>,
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
async fn sample_activity(state: State<'_, AppState>) -> Result<ActivityResult, String> {
    let apps = state
        .inventory
        .read()
        .map_err(|_| "Inventory state is unavailable".to_string())?
        .clone();

    tauri::async_runtime::spawn_blocking(move || inventory::sample_activity(&apps))
        .await
        .map_err(|error| format!("Activity worker failed: {error}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![refresh_inventory, sample_activity])
        .run(tauri::generate_context!())
        .expect("AI City could not start");
}
