use serde::Serialize;
use serde_json::Value;
use std::{
    fs,
    path::Path,
    time::{SystemTime, UNIX_EPOCH},
};

const MAX_EXPORT_BYTES: usize = 2 * 1024 * 1024;

#[derive(Debug, Serialize)]
pub struct ExportResult {
    pub path: String,
}

pub fn write(app_data: &Path, kind: &str, content: &str) -> Result<ExportResult, String> {
    if !matches!(kind, "backup" | "diagnostics") {
        return Err("Unsupported export type".to_string());
    }
    if content.len() > MAX_EXPORT_BYTES {
        return Err("Export exceeds the 2 MB safety limit".to_string());
    }
    let value: Value = serde_json::from_str(content)
        .map_err(|error| format!("Export must be valid JSON: {error}"))?;
    if !value.is_object() {
        return Err("Export must contain a JSON object".to_string());
    }

    let directory = app_data.join("exports");
    fs::create_dir_all(&directory)
        .map_err(|error| format!("Could not create the export folder: {error}"))?;
    let path = directory.join(format!("ai-city-{kind}-{}.json", now_milliseconds()));
    fs::write(&path, content).map_err(|error| format!("Could not write the export: {error}"))?;
    Ok(ExportResult {
        path: path.to_string_lossy().into_owned(),
    })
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

    #[test]
    fn exports_are_bounded_and_path_safe() {
        let root = std::env::temp_dir().join(format!("ai-city-export-{}", std::process::id()));
        let result = write(&root, "backup", r#"{"schemaVersion":1}"#)
            .expect("valid backup should be written");
        assert!(Path::new(&result.path).starts_with(root.join("exports")));
        assert!(write(&root, "../outside", "{}").is_err());
        assert!(write(&root, "diagnostics", "not-json").is_err());
        assert!(write(&root, "backup", &"x".repeat(MAX_EXPORT_BYTES + 1)).is_err());
        let _ = fs::remove_dir_all(root);
    }
}
