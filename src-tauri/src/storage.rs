use serde::{de::DeserializeOwned, Serialize};
use std::path::{Path, PathBuf};

pub fn app_data_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Some(local) = std::env::var_os("LOCALAPPDATA").or_else(|| std::env::var_os("APPDATA")) {
        return PathBuf::from(local).join("note-book");
    }

    #[cfg(target_os = "macos")]
    if let Some(home) = std::env::var_os("HOME") {
        return PathBuf::from(home)
            .join("Library")
            .join("Application Support")
            .join("note-book");
    }

    if let Some(xdg) = std::env::var_os("XDG_DATA_HOME") {
        return PathBuf::from(xdg).join("note-book");
    }
    if let Some(home) = std::env::var_os("HOME") {
        return PathBuf::from(home).join(".local").join("share").join("note-book");
    }

    std::env::temp_dir().join("note-book")
}

pub fn load_json<T: DeserializeOwned>(path: &Path) -> Option<T> {
    let raw = std::fs::read_to_string(path).ok()?;
    serde_json::from_str(&raw).ok()
}

pub fn save_json_atomic<T: Serialize>(path: &Path, val: &T) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("Création dossier impossible : {e}"))?;
    }
    let json = serde_json::to_string_pretty(val)
        .map_err(|e| format!("Sérialisation JSON impossible : {e}"))?;
    let tmp = path.with_extension(format!("tmp_{}", uuid::Uuid::new_v4()));
    std::fs::write(&tmp, json.as_bytes()).map_err(|e| format!("Écriture impossible : {e}"))?;
    if let Err(err) = std::fs::rename(&tmp, path) {
        let _ = std::fs::copy(&tmp, path);
        let _ = std::fs::remove_file(&tmp);
        if !path.exists() {
            return Err(format!("Sauvegarde atomique impossible : {err}"));
        }
    }
    Ok(())
}
