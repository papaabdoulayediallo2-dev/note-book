use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::OnceLock;
use std::time::Duration;

use base64::Engine;
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FfmpegStudioStatus {
    pub available: bool,
    pub path: Option<String>,
    pub version: Option<String>,
    pub managed_installed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FfmpegStudioStartRequest {
    pub width: u32,
    pub height: u32,
    pub fps: u32,
    pub crf: Option<u8>,
    pub filename: String,
    pub audio_wav_b64: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FfmpegStudioFinishResult {
    pub output_path: String,
    pub filename: String,
    pub size_bytes: u64,
}

struct FfmpegPipeSession {
    child: Child,
    stdin: Option<ChildStdin>,
    output_path: PathBuf,
    filename: String,
    temp_audio_path: Option<PathBuf>,
}

static SESSIONS: OnceLock<Mutex<HashMap<String, FfmpegPipeSession>>> = OnceLock::new();

fn sessions() -> &'static Mutex<HashMap<String, FfmpegPipeSession>> {
    SESSIONS.get_or_init(|| Mutex::new(HashMap::new()))
}

fn hidden_cmd(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

pub fn managed_ffmpeg_dir() -> PathBuf {
    crate::storage::app_data_dir().join("tools").join("ffmpeg")
}

fn managed_ffmpeg_bin_path() -> PathBuf {
    if cfg!(target_os = "windows") {
        managed_ffmpeg_dir().join("ffmpeg.exe")
    } else {
        managed_ffmpeg_dir().join("ffmpeg")
    }
}

fn find_ffmpeg_recursive_in_dir(dir: &Path, target_name: &str, depth: usize) -> Option<PathBuf> {
    if depth == 0 || !dir.is_dir() {
        return None;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return None;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_file()
            && p.file_name()
                .map(|n| n.to_string_lossy().eq_ignore_ascii_case(target_name))
                .unwrap_or(false)
        {
            return Some(p);
        }
        if p.is_dir() {
            if let Some(found) = find_ffmpeg_recursive_in_dir(&p, target_name, depth - 1) {
                return Some(found);
            }
        }
    }
    None
}

fn candidate_ffmpeg_bins() -> Vec<(PathBuf, bool)> {
    let mut cands: Vec<(PathBuf, bool)> = Vec::new();
    cands.push((managed_ffmpeg_bin_path(), true));

    cands.push((PathBuf::from("ffmpeg"), false));
    #[cfg(target_os = "windows")]
    {
        cands.push((PathBuf::from("ffmpeg.exe"), false));
        cands.push((PathBuf::from(r"C:\ffmpeg\bin\ffmpeg.exe"), false));
        cands.push((PathBuf::from(r"C:\Program Files\ffmpeg\bin\ffmpeg.exe"), false));
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            let base = PathBuf::from(&local);
            cands.push((base.join(r"Microsoft\WinGet\Links\ffmpeg.exe"), false));
            let winget_pkgs = base.join(r"Microsoft\WinGet\Packages");
            if let Ok(entries) = fs::read_dir(&winget_pkgs) {
                for entry in entries.flatten() {
                    let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
                    if name.contains("ffmpeg") {
                        if let Some(found) = find_ffmpeg_recursive_in_dir(&entry.path(), "ffmpeg.exe", 4) {
                            cands.push((found, false));
                        }
                    }
                }
            }
        }
        if let Ok(user) = std::env::var("USERPROFILE") {
            let u = PathBuf::from(&user);
            cands.push((u.join(r"scoop\shims\ffmpeg.exe"), false));
            cands.push((u.join(r"ffmpeg\bin\ffmpeg.exe"), false));
        }
    }
    #[cfg(target_os = "macos")]
    {
        cands.push((PathBuf::from("/opt/homebrew/bin/ffmpeg"), false));
        cands.push((PathBuf::from("/usr/local/bin/ffmpeg"), false));
    }
    #[cfg(target_os = "linux")]
    {
        cands.push((PathBuf::from("/usr/bin/ffmpeg"), false));
        cands.push((PathBuf::from("/usr/local/bin/ffmpeg"), false));
    }
    cands
}

pub fn find_ffmpeg() -> Option<(String, String, bool)> {
    for (cand, managed) in candidate_ffmpeg_bins() {
        let is_bare = cand == Path::new("ffmpeg") || cand == Path::new("ffmpeg.exe");
        if !is_bare && !cand.is_file() {
            continue;
        }
        let s = cand.to_string_lossy().to_string();
        if let Ok(out) = hidden_cmd(&s).arg("-version").output() {
            if out.status.success() {
                let first_line = String::from_utf8_lossy(&out.stdout)
                    .lines()
                    .next()
                    .unwrap_or("ffmpeg")
                    .trim()
                    .to_string();
                return Some((s, first_line, managed));
            }
        }
    }
    None
}

fn sanitize_filename(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.' {
                c
            } else {
                '_'
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches('.');
    if trimmed.is_empty() {
        "notebook_video_studio.mp4".to_string()
    } else if trimmed.ends_with(".mp4") {
        trimmed.to_string()
    } else {
        format!("{trimmed}.mp4")
    }
}

fn resolve_downloads_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Ok(profile) = std::env::var("USERPROFILE") {
        let dl = PathBuf::from(profile).join("Downloads");
        if dl.is_dir() {
            return dl;
        }
    }
    if let Ok(home) = std::env::var("HOME") {
        let dl = PathBuf::from(home).join("Downloads");
        if dl.is_dir() {
            return dl;
        }
    }
    crate::storage::app_data_dir()
}

#[tauri::command]
pub fn algo_video_ffmpeg_status() -> FfmpegStudioStatus {
    match find_ffmpeg() {
        Some((path, version, managed)) => FfmpegStudioStatus {
            available: true,
            path: Some(path),
            version: Some(version),
            managed_installed: managed,
        },
        None => FfmpegStudioStatus {
            available: false,
            path: None,
            version: None,
            managed_installed: false,
        },
    }
}

#[tauri::command]
pub async fn algo_video_ffmpeg_install() -> Result<FfmpegStudioStatus, String> {
    if let Some((path, version, managed)) = find_ffmpeg() {
        return Ok(FfmpegStudioStatus {
            available: true,
            path: Some(path),
            version: Some(version),
            managed_installed: managed,
        });
    }

    let install_dir = managed_ffmpeg_dir();
    fs::create_dir_all(&install_dir)
        .map_err(|e| format!("Création du dossier outils FFmpeg impossible : {e}"))?;

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(300))
        .user_agent("Note-Book-VideoStudio/1.1")
        .build()
        .map_err(|e| format!("Client HTTP FFmpeg indisponible : {e}"))?;

    #[cfg(target_os = "windows")]
    {
        let urls = [
            "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip",
            "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip",
        ];
        let mut downloaded_bytes: Option<Vec<u8>> = None;
        let mut last_err = String::new();
        for url in urls {
            match client.get(url).send().await {
                Ok(resp) if resp.status().is_success() => match resp.bytes().await {
                    Ok(bytes) if bytes.len() > 1024 * 1024 => {
                        downloaded_bytes = Some(bytes.to_vec());
                        break;
                    }
                    Ok(_) => last_err = format!("Archive FFmpeg vide ou incomplète ({url})"),
                    Err(e) => last_err = format!("Téléchargement interrompu ({url}) : {e}"),
                },
                Ok(resp) => last_err = format!("Statut HTTP {} pour {url}", resp.status()),
                Err(e) => last_err = format!("Erreur réseau ({url}) : {e}"),
            }
        }
        let zip_bytes = downloaded_bytes.ok_or_else(|| {
            if last_err.is_empty() {
                "Échec du téléchargement FFmpeg.".to_string()
            } else {
                last_err
            }
        })?;

        let target_exe = managed_ffmpeg_bin_path();
        tokio::task::spawn_blocking(move || -> Result<(), String> {
            let cursor = std::io::Cursor::new(zip_bytes);
            let mut archive = zip::ZipArchive::new(cursor)
                .map_err(|e| format!("Archive ZIP FFmpeg invalide : {e}"))?;
            let mut extracted = false;
            for idx in 0..archive.len() {
                let mut file = archive
                    .by_index(idx)
                    .map_err(|e| format!("Lecture entrée ZIP FFmpeg : {e}"))?;
                let name_lc = file.name().replace('\\', "/").to_ascii_lowercase();
                if name_lc.ends_with("/ffmpeg.exe") || name_lc == "ffmpeg.exe" {
                    let tmp_path = target_exe.with_extension("exe.tmp");
                    {
                        let mut out = fs::File::create(&tmp_path)
                            .map_err(|e| format!("Écriture ffmpeg.exe impossible : {e}"))?;
                        std::io::copy(&mut file, &mut out)
                            .map_err(|e| format!("Extraction ffmpeg.exe impossible : {e}"))?;
                    }
                    let _ = fs::remove_file(&target_exe);
                    fs::rename(&tmp_path, &target_exe)
                        .map_err(|e| format!("Finalisation ffmpeg.exe impossible : {e}"))?;
                    extracted = true;
                    break;
                }
            }
            if !extracted {
                return Err("Le binaire ffmpeg.exe est introuvable dans l’archive téléchargée.".to_string());
            }
            Ok(())
        })
        .await
        .map_err(|e| format!("Tâche d’extraction interrompue : {e}"))??;
    }

    #[cfg(target_os = "macos")]
    {
        let resp = client
            .get("https://evermeet.cx/ffmpeg/getrelease/zip")
            .send()
            .await
            .map_err(|e| format!("Erreur réseau FFmpeg macOS : {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Échec téléchargement FFmpeg macOS (HTTP {})", resp.status()));
        }
        let zip_bytes = resp
            .bytes()
            .await
            .map_err(|e| format!("Lecture archive FFmpeg macOS : {e}"))?
            .to_vec();
        let target_bin = managed_ffmpeg_bin_path();
        tokio::task::spawn_blocking(move || -> Result<(), String> {
            use std::os::unix::fs::PermissionsExt;
            let cursor = std::io::Cursor::new(zip_bytes);
            let mut archive = zip::ZipArchive::new(cursor)
                .map_err(|e| format!("Archive ZIP FFmpeg macOS invalide : {e}"))?;
            let mut extracted = false;
            for idx in 0..archive.len() {
                let mut file = archive
                    .by_index(idx)
                    .map_err(|e| format!("Lecture entrée ZIP FFmpeg macOS : {e}"))?;
                let name = file.name().rsplit('/').next().unwrap_or("");
                if name == "ffmpeg" {
                    let tmp_path = target_bin.with_extension("tmp");
                    {
                        let mut out = fs::File::create(&tmp_path)
                            .map_err(|e| format!("Écriture ffmpeg macOS : {e}"))?;
                        std::io::copy(&mut file, &mut out)
                            .map_err(|e| format!("Extraction ffmpeg macOS : {e}"))?;
                    }
                    let mut perms = fs::metadata(&tmp_path)
                        .map_err(|e| format!("Permissions ffmpeg : {e}"))?
                        .permissions();
                    perms.set_mode(0o755);
                    let _ = fs::set_permissions(&tmp_path, perms);
                    let _ = fs::remove_file(&target_bin);
                    fs::rename(&tmp_path, &target_bin)
                        .map_err(|e| format!("Finalisation ffmpeg macOS : {e}"))?;
                    extracted = true;
                    break;
                }
            }
            if !extracted {
                return Err("Binaire ffmpeg introuvable dans l’archive macOS.".to_string());
            }
            Ok(())
        })
        .await
        .map_err(|e| format!("Tâche d’extraction macOS : {e}"))??;
    }

    #[cfg(target_os = "linux")]
    {
        let resp = client
            .get("https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz")
            .send()
            .await
            .map_err(|e| format!("Erreur réseau FFmpeg Linux : {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Échec téléchargement FFmpeg Linux (HTTP {})", resp.status()));
        }
        let txz_bytes = resp
            .bytes()
            .await
            .map_err(|e| format!("Lecture archive FFmpeg Linux : {e}"))?
            .to_vec();
        let dir_clone = install_dir.clone();
        let target_bin = managed_ffmpeg_bin_path();
        tokio::task::spawn_blocking(move || -> Result<(), String> {
            use std::os::unix::fs::PermissionsExt;
            let archive_path = dir_clone.join("ffmpeg_tmp.tar.xz");
            fs::write(&archive_path, &txz_bytes)
                .map_err(|e| format!("Écriture archive temporaire FFmpeg : {e}"))?;
            let status = Command::new("tar")
                .arg("-xJf")
                .arg(&archive_path)
                .arg("-C")
                .arg(&dir_clone)
                .status()
                .map_err(|e| format!("Extraction tar Linux impossible : {e}"))?;
            let _ = fs::remove_file(&archive_path);
            if !status.success() {
                return Err("Échec décompression FFmpeg avec tar.".to_string());
            }
            if let Some(found) = find_ffmpeg_recursive_in_dir(&dir_clone, "ffmpeg", 3) {
                if found != target_bin {
                    let _ = fs::copy(&found, &target_bin);
                }
                if let Ok(meta) = fs::metadata(&target_bin) {
                    let mut perms = meta.permissions();
                    perms.set_mode(0o755);
                    let _ = fs::set_permissions(&target_bin, perms);
                }
            }
            Ok(())
        })
        .await
        .map_err(|e| format!("Tâche d’extraction Linux : {e}"))??;
    }

    let status = algo_video_ffmpeg_status();
    if !status.available {
        return Err("FFmpeg a été extrait mais n’a pas pu être exécuté.".to_string());
    }
    Ok(status)
}

#[tauri::command]
pub fn algo_video_ffmpeg_start(req: FfmpegStudioStartRequest) -> Result<String, String> {
    let (ffmpeg_bin, _, _) = find_ffmpeg().ok_or_else(|| {
        "FFmpeg introuvable. Cliquez sur « Télécharger FFmpeg (1 clic) » dans le Studio Vidéo.".to_string()
    })?;

    let fps = req.fps.clamp(24, 120);
    let crf = req.crf.unwrap_or(14).clamp(10, 26);
    let safe_name = sanitize_filename(&req.filename);
    let out_dir = resolve_downloads_dir();
    let _ = fs::create_dir_all(&out_dir);
    let output_path = out_dir.join(&safe_name);
    let session_id = Uuid::new_v4().to_string();

    let temp_audio_path = if let Some(b64) = req.audio_wav_b64.as_deref() {
        if !b64.trim().is_empty() {
            let wav_bytes = base64::engine::general_purpose::STANDARD
                .decode(b64.trim())
                .map_err(|e| format!("Audio WAV base64 invalide: {e}"))?;
            let p = std::env::temp_dir().join(format!("notebook_algo_audio_{session_id}.wav"));
            fs::write(&p, &wav_bytes)
                .map_err(|e| format!("Écriture audio temporaire impossible: {e}"))?;
            Some(p)
        } else {
            None
        }
    } else {
        None
    };

    let mut cmd = hidden_cmd(&ffmpeg_bin);
    cmd.arg("-y")
        .arg("-hide_banner")
        .arg("-loglevel")
        .arg("error")
        .arg("-f")
        .arg("image2pipe")
        .arg("-vcodec")
        .arg("png")
        .arg("-framerate")
        .arg(fps.to_string())
        .arg("-i")
        .arg("-");

    if let Some(ref audio_p) = temp_audio_path {
        cmd.arg("-i").arg(audio_p);
    }

    cmd.arg("-c:v")
        .arg("libx264")
        .arg("-preset")
        .arg("medium")
        .arg("-crf")
        .arg(crf.to_string())
        .arg("-tune")
        .arg("animation")
        .arg("-pix_fmt")
        .arg("yuv420p")
        .arg("-color_range")
        .arg("pc")
        .arg("-colorspace")
        .arg("bt709")
        .arg("-color_primaries")
        .arg("bt709")
        .arg("-color_trc")
        .arg("bt709")
        .arg("-g")
        .arg(fps.to_string())
        .arg("-movflags")
        .arg("+faststart");

    if temp_audio_path.is_some() {
        cmd.arg("-c:a")
            .arg("aac")
            .arg("-b:a")
            .arg("192k")
            .arg("-shortest");
    }

    cmd.arg(&output_path)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Impossible de démarrer FFmpeg ({ffmpeg_bin}): {e}"))?;
    let stdin = child.stdin.take();

    sessions().lock().insert(
        session_id.clone(),
        FfmpegPipeSession {
            child,
            stdin,
            output_path,
            filename: safe_name,
            temp_audio_path,
        },
    );

    Ok(session_id)
}

#[tauri::command]
pub fn algo_video_ffmpeg_push_frames(
    session_id: String,
    png_frames_b64: Vec<String>,
) -> Result<(), String> {
    let mut guard = sessions().lock();
    let sess = guard
        .get_mut(&session_id)
        .ok_or_else(|| "Session FFmpeg introuvable ou terminée.".to_string())?;
    let stdin = sess
        .stdin
        .as_mut()
        .ok_or_else(|| "Flux stdin FFmpeg fermé.".to_string())?;

    for b64 in png_frames_b64 {
        let raw = b64.strip_prefix("data:image/png;base64,").unwrap_or(&b64);
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(raw)
            .map_err(|e| format!("Frame PNG base64 invalide: {e}"))?;
        stdin
            .write_all(&bytes)
            .map_err(|e| format!("Erreur d'écriture vers FFmpeg: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn algo_video_ffmpeg_finish(session_id: String) -> Result<FfmpegStudioFinishResult, String> {
    let mut sess = sessions()
        .lock()
        .remove(&session_id)
        .ok_or_else(|| "Session FFmpeg introuvable.".to_string())?;

    drop(sess.stdin.take());

    let out = sess
        .child
        .wait_with_output()
        .map_err(|e| format!("Erreur lors de la finalisation FFmpeg: {e}"))?;

    if let Some(ref audio_p) = sess.temp_audio_path {
        let _ = fs::remove_file(audio_p);
    }

    if !out.status.success() {
        let err_txt = String::from_utf8_lossy(&out.stderr).trim().to_string();
        let _ = fs::remove_file(&sess.output_path);
        return Err(if err_txt.is_empty() {
            "FFmpeg s'est terminé avec une erreur d'encodage.".to_string()
        } else {
            format!("FFmpeg: {err_txt}")
        });
    }

    let size_bytes = fs::metadata(&sess.output_path)
        .map(|m| m.len())
        .unwrap_or(0);

    Ok(FfmpegStudioFinishResult {
        output_path: sess.output_path.to_string_lossy().to_string(),
        filename: sess.filename,
        size_bytes,
    })
}

#[tauri::command]
pub fn algo_video_ffmpeg_abort(session_id: String) -> Result<(), String> {
    if let Some(mut sess) = sessions().lock().remove(&session_id) {
        drop(sess.stdin.take());
        let _ = sess.child.kill();
        let _ = sess.child.wait();
        if let Some(ref audio_p) = sess.temp_audio_path {
            let _ = fs::remove_file(audio_p);
        }
        let _ = fs::remove_file(&sess.output_path);
    }
    Ok(())
}
