//! Gestionnaire autonome du moteur LibreOffice portable (téléchargement à la demande,
//! extraction hors-système sans droits admin, profil isolé et détection multiplateforme).

use regex::Regex;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{BufWriter, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct OfficeEngineStatus {
    pub available: bool,
    pub engine_kind: String, // "microsoft_office" | "wps_office" | "libreoffice_managed" | "libreoffice_system" | "keynote" | "none"
    pub engine_label: String,
    pub managed_installed: bool,
    pub managed_version: String,
    pub managed_path: String,
    pub downloading: bool,
    pub progress_pct: u8,
    pub stage: String, // "idle" | "resolving" | "downloading" | "extracting" | "ready" | "error"
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct EngineManifest {
    version: String,
    bin_path: String,
}

static DOWNLOAD_ACTIVE: AtomicBool = AtomicBool::new(false);
static ENGINE_STATE: OnceLock<Mutex<(String, u8, Option<String>)>> = OnceLock::new();

fn state_lock() -> &'static Mutex<(String, u8, Option<String>)> {
    ENGINE_STATE.get_or_init(|| Mutex::new(("idle".to_string(), 0, None)))
}

fn set_progress(app: Option<&AppHandle>, stage: &str, pct: u8, err: Option<String>) {
    if let Ok(mut guard) = state_lock().lock() {
        *guard = (stage.to_string(), pct, err);
    }
    if let Some(handle) = app {
        let _ = handle.emit("notebook://office-engine-progress", get_office_engine_status());
    }
}

pub fn office_engine_root_dir() -> PathBuf {
    crate::storage::app_data_dir().join("office-engine")
}

pub fn isolated_lo_profile_dir() -> PathBuf {
    std::env::temp_dir().join("notebook-lo-profile")
}

fn find_soffice_in_dir(dir: &Path, depth: usize) -> Option<PathBuf> {
    if depth > 5 || !dir.is_dir() {
        return None;
    }
    #[cfg(target_os = "macos")]
    let app_bin = dir.join("LibreOffice.app/Contents/MacOS/soffice");
    #[cfg(target_os = "macos")]
    if app_bin.is_file() {
        return Some(app_bin);
    }

    #[cfg(target_os = "windows")]
    let target_name = "soffice.exe";
    #[cfg(not(target_os = "windows"))]
    let target_name = "soffice";

    let entries = fs::read_dir(dir).ok()?;
    let mut subdirs = Vec::new();
    for ent in entries.flatten() {
        let p = ent.path();
        let name = ent.file_name().to_string_lossy().to_ascii_lowercase();
        if p.is_file() && name == target_name {
            return Some(p);
        }
        if p.is_dir() {
            subdirs.push(p);
        }
    }
    // Prefer "program" directory first
    subdirs.sort_by_key(|p| {
        if p.file_name().and_then(|s| s.to_str()).unwrap_or("").eq_ignore_ascii_case("program") {
            0
        } else {
            1
        }
    });
    for sd in subdirs {
        if let Some(found) = find_soffice_in_dir(&sd, depth + 1) {
            return Some(found);
        }
    }
    None
}

fn read_managed_manifest() -> Option<EngineManifest> {
    let root = office_engine_root_dir();
    let manifest_path = root.join("manifest.json");
    let mut m: EngineManifest = crate::storage::load_json(&manifest_path)?;
    if !Path::new(&m.bin_path).is_file() {
        if let Some(found) = find_soffice_in_dir(&root.join("runtime"), 0) {
            m.bin_path = found.to_string_lossy().to_string();
        } else {
            return None;
        }
    }
    Some(m)
}

pub fn get_managed_soffice_path() -> Option<PathBuf> {
    if let Some(m) = read_managed_manifest() {
        let p = PathBuf::from(&m.bin_path);
        if p.is_file() {
            return Some(p);
        }
    }
    let rt = office_engine_root_dir().join("runtime");
    find_soffice_in_dir(&rt, 0)
}

pub fn find_system_soffice_candidates() -> Vec<PathBuf> {
    let mut out = Vec::new();
    #[cfg(target_os = "windows")]
    {
        for p in [
            r"C:\Program Files\LibreOffice\program\soffice.exe",
            r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
        ] {
            let pb = PathBuf::from(p);
            if pb.is_file() {
                out.push(pb);
            }
        }
        use std::os::windows::process::CommandExt;
        if let Ok(o) = std::process::Command::new("where")
            .creation_flags(0x08000000)
            .arg("soffice.exe")
            .output()
            && o.status.success()
        {
            for line in String::from_utf8_lossy(&o.stdout).lines() {
                let pb = PathBuf::from(line.trim());
                if pb.is_file() && !out.contains(&pb) {
                    out.push(pb);
                }
            }
        }
    }
    #[cfg(target_os = "macos")]
    {
        for p in [
            "/Applications/LibreOffice.app/Contents/MacOS/soffice",
            "/opt/homebrew/bin/soffice",
            "/usr/local/bin/soffice",
        ] {
            let pb = PathBuf::from(p);
            if pb.is_file() {
                out.push(pb);
            }
        }
        if let Some(home) = std::env::var_os("HOME") {
            let pb = PathBuf::from(home).join("Applications/LibreOffice.app/Contents/MacOS/soffice");
            if pb.is_file() && !out.contains(&pb) {
                out.push(pb);
            }
        }
    }
    #[cfg(target_os = "linux")]
    {
        for p in ["/usr/bin/soffice", "/usr/bin/libreoffice", "/usr/local/bin/soffice"] {
            let pb = PathBuf::from(p);
            if pb.is_file() {
                out.push(pb);
            }
        }
        if let Ok(o) = std::process::Command::new("which").arg("soffice").output()
            && o.status.success()
        {
            for line in String::from_utf8_lossy(&o.stdout).lines() {
                let pb = PathBuf::from(line.trim());
                if pb.is_file() && !out.contains(&pb) {
                    out.push(pb);
                }
            }
        }
    }
    out
}

#[cfg(target_os = "windows")]
fn has_registry_progid(subkey: &str) -> bool {
    use std::os::windows::process::CommandExt;
    std::process::Command::new("reg")
        .creation_flags(0x08000000)
        .args(["query", subkey])
        .output()
        .is_ok_and(|o| o.status.success())
}

pub fn get_office_engine_status() -> OfficeEngineStatus {
    let managed_manifest = read_managed_manifest();
    let managed_path_opt = get_managed_soffice_path();
    let managed_installed = managed_path_opt.is_some();
    let managed_path = managed_path_opt
        .as_ref()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();
    let managed_version = managed_manifest
        .as_ref()
        .map(|m| m.version.clone())
        .unwrap_or_default();

    let (stage, progress_pct, error) = state_lock()
        .lock()
        .map(|g| g.clone())
        .unwrap_or_else(|_| ("idle".to_string(), 0, None));
    let downloading = DOWNLOAD_ACTIVE.load(Ordering::SeqCst);

    #[cfg(target_os = "windows")]
    if has_registry_progid(r"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\POWERPNT.EXE")
        || has_registry_progid(r"HKCR\PowerPoint.Application")
    {
        return OfficeEngineStatus {
            available: true,
            engine_kind: "microsoft_office".to_string(),
            engine_label: "Microsoft Office (COM natif)".to_string(),
            managed_installed,
            managed_version,
            managed_path,
            downloading,
            progress_pct,
            stage,
            error,
        };
    }

    #[cfg(target_os = "windows")]
    if has_registry_progid(r"HKCR\KWPP.Application") {
        return OfficeEngineStatus {
            available: true,
            engine_kind: "wps_office".to_string(),
            engine_label: "WPS Office (COM)".to_string(),
            managed_installed,
            managed_version,
            managed_path,
            downloading,
            progress_pct,
            stage,
            error,
        };
    }

    if managed_installed {
        let lbl = if managed_version.is_empty() {
            "LibreOffice autonome".to_string()
        } else {
            format!("LibreOffice autonome (v{managed_version})")
        };
        return OfficeEngineStatus {
            available: true,
            engine_kind: "libreoffice_managed".to_string(),
            engine_label: lbl,
            managed_installed: true,
            managed_version,
            managed_path,
            downloading,
            progress_pct,
            stage,
            error,
        };
    }

    if let Some(sys) = find_system_soffice_candidates().first() {
        return OfficeEngineStatus {
            available: true,
            engine_kind: "libreoffice_system".to_string(),
            engine_label: format!("LibreOffice système ({})", sys.to_string_lossy()),
            managed_installed: false,
            managed_version,
            managed_path: String::new(),
            downloading,
            progress_pct,
            stage,
            error,
        };
    }

    #[cfg(target_os = "macos")]
    if Path::new("/Applications/Keynote.app").exists() {
        return OfficeEngineStatus {
            available: true,
            engine_kind: "keynote".to_string(),
            engine_label: "Apple Keynote".to_string(),
            managed_installed: false,
            managed_version,
            managed_path: String::new(),
            downloading,
            progress_pct,
            stage,
            error,
        };
    }

    OfficeEngineStatus {
        available: false,
        engine_kind: "none".to_string(),
        engine_label: "Aucun moteur PDF Office détecté".to_string(),
        managed_installed: false,
        managed_version: String::new(),
        managed_path: String::new(),
        downloading,
        progress_pct,
        stage,
        error,
    }
}

fn platform_subdir_and_pattern() -> Result<(&'static str, &'static str), String> {
    match (std::env::consts::OS, std::env::consts::ARCH) {
        ("windows", "x86_64") | ("windows", "aarch64") => {
            Ok(("win/x86_64", r#"href="(LibreOffice_[^"]+_Win_x86-64\.msi)""#))
        }
        ("windows", "x86") => Ok(("win/x86", r#"href="(LibreOffice_[^"]+_Win_x86\.msi)""#)),
        ("macos", "aarch64") => Ok(("mac/aarch64", r#"href="(LibreOffice_[^"]+_MacOS_aarch64\.dmg)""#)),
        ("macos", "x86_64") => Ok(("mac/x86_64", r#"href="(LibreOffice_[^"]+_MacOS_x86-64\.dmg)""#)),
        ("linux", "x86_64") => Ok(("deb/x86_64", r#"href="(LibreOffice_[^"]+_Linux_x86-64_deb\.tar\.gz)""#)),
        ("linux", "aarch64") => Ok(("deb/aarch64", r#"href="(LibreOffice_[^"]+_Linux_aarch64_deb\.tar\.gz)""#)),
        (os, arch) => Err(format!("Plateforme non prise en charge pour LibreOffice autonome : {os}/{arch}")),
    }
}

async fn resolve_latest_libreoffice_download(
    client: &reqwest::Client,
) -> Result<(String, String, String), String> {
    let base = "https://download.documentfoundation.org/libreoffice/stable/";
    let html = client
        .get(base)
        .send()
        .await
        .map_err(|e| format!("Impossible de contacter documentfoundation.org : {e}"))?
        .error_for_status()
        .map_err(|e| format!("Serveur LibreOffice HTTP : {e}"))?
        .text()
        .await
        .map_err(|e| e.to_string())?;

    let ver_re = Regex::new(r#"href="(\d+)\.(\d+)\.(\d+)/""#).map_err(|e| e.to_string())?;
    let mut versions: Vec<((u32, u32, u32), String)> = ver_re
        .captures_iter(&html)
        .filter_map(|c| {
            let maj = c.get(1)?.as_str().parse::<u32>().ok()?;
            let min = c.get(2)?.as_str().parse::<u32>().ok()?;
            let pat = c.get(3)?.as_str().parse::<u32>().ok()?;
            Some(((maj, min, pat), format!("{maj}.{min}.{pat}")))
        })
        .collect();
    versions.sort_by(|a, b| b.0.cmp(&a.0));
    versions.dedup_by(|a, b| a.1 == b.1);
    if versions.is_empty() {
        return Err("Aucune version stable LibreOffice trouvée sur le miroir officiel.".to_string());
    }

    let (subdir, file_pat) = platform_subdir_and_pattern()?;
    let file_re = Regex::new(file_pat).map_err(|e| e.to_string())?;

    for (_, ver) in versions.into_iter().take(4) {
        let dir_url = format!("{base}{ver}/{subdir}/");
        let Ok(resp) = client.get(&dir_url).send().await else { continue; };
        if !resp.status().is_success() {
            continue;
        }
        let Ok(sub_html) = resp.text().await else { continue; };
        if let Some(cap) = file_re.captures(&sub_html)
            && let Some(fname) = cap.get(1).map(|m| m.as_str().to_string())
        {
            let full_url = format!("{dir_url}{fname}");
            return Ok((ver, fname, full_url));
        }
    }

    Err("Archive LibreOffice officielle introuvable pour votre système.".to_string())
}

fn extract_archive_to_staging(installer_path: &Path, staging_dir: &Path) -> Result<(), String> {
    if staging_dir.exists() {
        let _ = fs::remove_dir_all(staging_dir);
    }
    fs::create_dir_all(staging_dir).map_err(|e| e.to_string())?;

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        let msi_str = installer_path.to_string_lossy().to_string();
        let target_str = staging_dir
            .to_string_lossy()
            .trim_end_matches('\\')
            .to_string();
        let out = std::process::Command::new("msiexec")
            .creation_flags(0x08000000)
            .args(["/a", &msi_str, "/qn", &format!("TARGETDIR={target_str}")])
            .output()
            .map_err(|e| format!("Échec lancement msiexec : {e}"))?;
        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
            return Err(format!(
                "Extraction silencieuse LibreOffice (.msi) échouée (code {:?}) {err}",
                out.status.code()
            ));
        }
        if find_soffice_in_dir(staging_dir, 0).is_none() {
            return Err("Extraction .msi terminée mais soffice.exe est introuvable.".to_string());
        }
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        let mnt_dir = installer_path
            .parent()
            .unwrap_or_else(|| Path::new("/tmp"))
            .join("dmg_mount");
        let _ = fs::create_dir_all(&mnt_dir);
        let attach = std::process::Command::new("hdiutil")
            .args([
                "attach",
                &installer_path.to_string_lossy(),
                "-nobrowse",
                "-readonly",
                "-quiet",
                "-mountpoint",
                &mnt_dir.to_string_lossy(),
            ])
            .output()
            .map_err(|e| format!("Échec hdiutil attach : {e}"))?;
        if !attach.status.success() {
            return Err("Impossible de monter le fichier DMG LibreOffice.".to_string());
        }

        let app_src = mnt_dir.join("LibreOffice.app");
        let app_dst = staging_dir.join("LibreOffice.app");
        let cp_res = std::process::Command::new("cp")
            .args(["-R", &app_src.to_string_lossy(), &app_dst.to_string_lossy()])
            .output();

        let _ = std::process::Command::new("hdiutil")
            .args(["detach", &mnt_dir.to_string_lossy(), "-quiet"])
            .output();
        let _ = fs::remove_dir_all(&mnt_dir);

        let cp_out = cp_res.map_err(|e| format!("Échec copie LibreOffice.app : {e}"))?;
        if !cp_out.status.success() || !app_dst.join("Contents/MacOS/soffice").is_file() {
            return Err("LibreOffice.app introuvable dans le DMG téléchargé.".to_string());
        }
        let _ = std::process::Command::new("xattr")
            .args(["-rd", "com.apple.quarantine", &app_dst.to_string_lossy()])
            .output();
        return Ok(());
    }

    #[cfg(target_os = "linux")]
    {
        let deb_unpack = installer_path
            .parent()
            .unwrap_or_else(|| Path::new("/tmp"))
            .join("debs_unpack");
        if deb_unpack.exists() {
            let _ = fs::remove_dir_all(&deb_unpack);
        }
        fs::create_dir_all(&deb_unpack).map_err(|e| e.to_string())?;
        let untar = std::process::Command::new("tar")
            .args([
                "-xzf",
                &installer_path.to_string_lossy(),
                "-C",
                &deb_unpack.to_string_lossy(),
            ])
            .output()
            .map_err(|e| format!("Échec tar : {e}"))?;
        if !untar.status.success() {
            return Err("Décompression archive tar.gz LibreOffice échouée.".to_string());
        }
        let root_dst = staging_dir.join("root");
        fs::create_dir_all(&root_dst).map_err(|e| e.to_string())?;

        fn walk_debs(dir: &Path, root_dst: &Path) -> Result<(), String> {
            for ent in fs::read_dir(dir).map_err(|e| e.to_string())?.flatten() {
                let p = ent.path();
                if p.is_dir() {
                    walk_debs(&p, root_dst)?;
                } else if p.extension().and_then(|s| s.to_str()) == Some("deb") {
                    let st = std::process::Command::new("dpkg-deb")
                        .args(["-x", &p.to_string_lossy(), &root_dst.to_string_lossy()])
                        .output()
                        .map_err(|e| format!("dpkg-deb requis pour extraire LibreOffice : {e}"))?;
                    if !st.status.success() {
                        return Err(format!("Échec extraction {}", p.display()));
                    }
                }
            }
            Ok(())
        }
        walk_debs(&deb_unpack, &root_dst)?;
        let _ = fs::remove_dir_all(&deb_unpack);
        if find_soffice_in_dir(staging_dir, 0).is_none() {
            return Err("Binaire soffice introuvable après extraction .deb.".to_string());
        }
        return Ok(());
    }
}

pub async fn install_managed_office_engine(app: Option<AppHandle>) -> Result<OfficeEngineStatus, String> {
    if DOWNLOAD_ACTIVE
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Ok(get_office_engine_status());
    }

    struct ResetGuard;
    impl Drop for ResetGuard {
        fn drop(&mut self) {
            DOWNLOAD_ACTIVE.store(false, Ordering::SeqCst);
        }
    }
    let _guard = ResetGuard;

    let app_ref = app.as_ref();
    set_progress(app_ref, "resolving", 2, None);

    let root = office_engine_root_dir();
    let dl_dir = root.join("download_tmp");
    let staging_dir = root.join("staging");
    let runtime_dir = root.join("runtime");
    fs::create_dir_all(&dl_dir).map_err(|e| {
        let msg = format!("Création dossier office-engine impossible : {e}");
        set_progress(app_ref, "error", 0, Some(msg.clone()));
        msg
    })?;

    let client = reqwest::Client::builder()
        .user_agent("Note-Book-Office-Engine/1.1")
        .timeout(std::time::Duration::from_secs(900))
        .build()
        .map_err(|e| e.to_string())?;

    let (version, filename, url) = match resolve_latest_libreoffice_download(&client).await {
        Ok(v) => v,
        Err(e) => {
            set_progress(app_ref, "error", 0, Some(e.clone()));
            return Err(e);
        }
    };

    let dl_file = dl_dir.join(&filename);
    let _ = fs::remove_file(&dl_file);

    set_progress(app_ref, "downloading", 5, None);
    let mut resp = match client.get(&url).send().await.and_then(|r| r.error_for_status()) {
        Ok(r) => r,
        Err(e) => {
            let msg = format!("Échec téléchargement LibreOffice : {e}");
            set_progress(app_ref, "error", 0, Some(msg.clone()));
            return Err(msg);
        }
    };

    let total_bytes = resp.content_length().unwrap_or(0);
    let mut downloaded: u64 = 0;
    {
        let file = fs::File::create(&dl_file).map_err(|e| e.to_string())?;
        let mut writer = BufWriter::new(file);
        let mut last_emit = std::time::Instant::now();
        loop {
            match resp.chunk().await {
                Ok(Some(chunk)) => {
                    writer.write_all(&chunk).map_err(|e| e.to_string())?;
                    downloaded += chunk.len() as u64;
                    if last_emit.elapsed().as_millis() >= 250 {
                        let pct = if total_bytes > 0 {
                            (5 + (downloaded.saturating_mul(75) / total_bytes)).min(80) as u8
                        } else {
                            40
                        };
                        set_progress(app_ref, "downloading", pct, None);
                        last_emit = std::time::Instant::now();
                    }
                }
                Ok(None) => break,
                Err(e) => {
                    let msg = format!("Lecture flux LibreOffice interrompue : {e}");
                    set_progress(app_ref, "error", 0, Some(msg.clone()));
                    let _ = fs::remove_file(&dl_file);
                    return Err(msg);
                }
            }
        }
        writer.flush().map_err(|e| e.to_string())?;
    }

    set_progress(app_ref, "extracting", 85, None);
    let dl_clone = dl_file.clone();
    let stg_clone = staging_dir.clone();
    let extract_res = tokio::task::spawn_blocking(move || extract_archive_to_staging(&dl_clone, &stg_clone))
        .await
        .map_err(|e| e.to_string())
        .and_then(|r| r);

    let _ = fs::remove_file(&dl_file);
    let _ = fs::remove_dir_all(&dl_dir);

    if let Err(e) = extract_res {
        let _ = fs::remove_dir_all(&staging_dir);
        set_progress(app_ref, "error", 0, Some(e.clone()));
        return Err(e);
    }

    if runtime_dir.exists() {
        let _ = fs::remove_dir_all(&runtime_dir);
    }
    if let Err(err) = fs::rename(&staging_dir, &runtime_dir) {
        let msg = format!("Finalisation dossier LibreOffice impossible : {err}");
        set_progress(app_ref, "error", 0, Some(msg.clone()));
        return Err(msg);
    }

    let Some(bin_path) = find_soffice_in_dir(&runtime_dir, 0) else {
        let msg = "Binaire soffice introuvable après installation.".to_string();
        set_progress(app_ref, "error", 0, Some(msg.clone()));
        return Err(msg);
    };

    let manifest = EngineManifest {
        version,
        bin_path: bin_path.to_string_lossy().to_string(),
    };
    crate::storage::save_json_atomic(&root.join("manifest.json"), &manifest)?;

    set_progress(app_ref, "ready", 100, None);
    Ok(get_office_engine_status())
}

pub fn remove_managed_office_engine() -> Result<OfficeEngineStatus, String> {
    if DOWNLOAD_ACTIVE.load(Ordering::SeqCst) {
        return Err("Téléchargement en cours — patientez avant de supprimer.".to_string());
    }
    let root = office_engine_root_dir();
    if root.exists() {
        fs::remove_dir_all(&root).map_err(|e| format!("Suppression impossible : {e}"))?;
    }
    set_progress(None, "idle", 0, None);
    Ok(get_office_engine_status())
}
