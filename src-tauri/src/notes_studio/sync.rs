//! Synchronisation du coffre : Git, WebDAV / Nextcloud et publication GitHub Gist.

use super::{NoteRecord, NotesStoreData, NotesStudioStore, compute_note_stats, now_iso};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultSyncConfig {
    #[serde(default)]
    pub git_remote_url: String,
    #[serde(default = "default_git_branch")]
    pub git_branch: String,
    #[serde(default)]
    pub git_author_name: String,
    #[serde(default)]
    pub git_author_email: String,
    #[serde(default)]
    pub webdav_url: String,
    #[serde(default)]
    pub webdav_username: String,
    #[serde(default)]
    pub webdav_password: String,
    #[serde(default)]
    pub github_token: String,
    #[serde(default)]
    pub gist_public: bool,
    #[serde(default)]
    pub last_sync_at: Option<String>,
    #[serde(default)]
    pub last_sync_status: Option<String>,
}

fn default_git_branch() -> String {
    "main".to_string()
}

impl Default for VaultSyncConfig {
    fn default() -> Self {
        Self {
            git_remote_url: String::new(),
            git_branch: default_git_branch(),
            git_author_name: String::new(),
            git_author_email: String::new(),
            webdav_url: String::new(),
            webdav_username: String::new(),
            webdav_password: String::new(),
            github_token: String::new(),
            gist_public: false,
            last_sync_at: None,
            last_sync_status: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitSyncStatus {
    pub git_available: bool,
    pub is_repo: bool,
    pub repo_dir: String,
    pub branch: String,
    pub remote_url: String,
    pub changed_files: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncOperationResult {
    pub ok: bool,
    pub provider: String,
    pub message: String,
    pub details: String,
    pub synced_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GistPublishResult {
    pub id: String,
    pub html_url: String,
    pub files_count: usize,
    pub is_public: bool,
}

fn git_cmd(repo_dir: &Path, args: &[&str]) -> Result<String, String> {
    let mut cmd = Command::new("git");
    cmd.current_dir(repo_dir).args(args);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let out = cmd
        .output()
        .map_err(|e| format!("Exécution git impossible ({e}). Vérifiez que Git est installé."))?;
    let stdout = String::from_utf8_lossy(&out.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
    if out.status.success() {
        Ok(if stdout.is_empty() { stderr } else { stdout })
    } else {
        Err(if stderr.is_empty() { stdout } else { stderr })
    }
}

fn git_is_available() -> bool {
    let mut cmd = Command::new("git");
    cmd.arg("--version");
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    cmd.output().is_ok_and(|o| o.status.success())
}

impl NotesStudioStore {
    fn sync_config_path(&self) -> PathBuf {
        self.data_store_dir().join("sync_config.json")
    }

    pub fn get_sync_config(&self) -> VaultSyncConfig {
        crate::storage::load_json(&self.sync_config_path()).unwrap_or_default()
    }

    pub fn save_sync_config(&self, cfg: VaultSyncConfig) -> Result<VaultSyncConfig, String> {
        crate::storage::save_json_atomic(&self.sync_config_path(), &cfg)?;
        Ok(cfg)
    }

    fn git_working_dir(&self) -> PathBuf {
        if self.is_external_md_mode() {
            self.root_dir()
        } else {
            self.root_dir().join("markdown_mirror")
        }
    }

    pub fn get_git_status(&self) -> GitSyncStatus {
        let dir = self.git_working_dir();
        let avail = git_is_available();
        let is_repo = avail && dir.join(".git").exists();
        if !is_repo {
            return GitSyncStatus {
                git_available: avail,
                is_repo: false,
                repo_dir: dir.to_string_lossy().to_string(),
                branch: self.get_sync_config().git_branch,
                remote_url: self.get_sync_config().git_remote_url,
                changed_files: 0,
            };
        }
        let branch = git_cmd(&dir, &["rev-parse", "--abbrev-ref", "HEAD"])
            .unwrap_or_else(|_| "main".to_string());
        let remote_url = git_cmd(&dir, &["remote", "get-url", "origin"]).unwrap_or_default();
        let status_out = git_cmd(&dir, &["status", "--porcelain"]).unwrap_or_default();
        let changed_files = status_out.lines().filter(|l| !l.trim().is_empty()).count();
        GitSyncStatus {
            git_available: avail,
            is_repo: true,
            repo_dir: dir.to_string_lossy().to_string(),
            branch,
            remote_url,
            changed_files,
        }
    }

    pub fn sync_git(
        &self,
        commit_message: Option<String>,
        cfg_override: Option<VaultSyncConfig>,
    ) -> Result<SyncOperationResult, String> {
        if !git_is_available() {
            return Err("Git n'est pas installé ou absent du PATH système.".to_string());
        }
        let mut cfg = if let Some(ov) = cfg_override {
            self.save_sync_config(ov)?
        } else {
            self.get_sync_config()
        };

        let dir = self.git_working_dir();
        let _ = fs::create_dir_all(&dir);
        if !self.is_external_md_mode() {
            let mut guard = self.state.write();
            guard.config.git_sync_mirror = true;
            self.persist_locked(&guard)?;
        } else {
            let guard = self.state.read();
            super::vault::sync_external_vault_to_disk_locked(&dir, &guard);
        }

        let mut logs = Vec::new();
        if !dir.join(".git").exists() {
            let branch = if cfg.git_branch.trim().is_empty() {
                "main".to_string()
            } else {
                cfg.git_branch.trim().to_string()
            };
            let _ = git_cmd(&dir, &["init", "-b", &branch])
                .or_else(|_| git_cmd(&dir, &["init"]));
            logs.push(format!("Dépôt Git initialisé ({branch})"));
        }

        let gitignore_path = dir.join(".gitignore");
        if !gitignore_path.exists() {
            let _ = fs::write(
                &gitignore_path,
                ".notebook/sync_config.json\nsync_config.json\n.DS_Store\nThumbs.db\n",
            );
        }

        if !cfg.git_author_name.trim().is_empty() {
            let _ = git_cmd(&dir, &["config", "user.name", cfg.git_author_name.trim()]);
        }
        if !cfg.git_author_email.trim().is_empty() {
            let _ = git_cmd(&dir, &["config", "user.email", cfg.git_author_email.trim()]);
        }

        if !cfg.git_remote_url.trim().is_empty() {
            let remote = cfg.git_remote_url.trim();
            if git_cmd(&dir, &["remote", "get-url", "origin"]).is_ok() {
                git_cmd(&dir, &["remote", "set-url", "origin", remote])?;
            } else {
                git_cmd(&dir, &["remote", "add", "origin", remote])?;
            }
        }

        git_cmd(&dir, &["add", "-A"])?;
        let status_porcelain = git_cmd(&dir, &["status", "--porcelain"]).unwrap_or_default();
        if !status_porcelain.trim().is_empty() {
            let msg = commit_message
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| format!("chore(note-book): sync {}", now_iso()));
            git_cmd(&dir, &["commit", "-m", &msg])?;
            logs.push(format!("Commit : {msg}"));
        } else {
            logs.push("Aucune modification locale à commiter".to_string());
        }

        let branch = if cfg.git_branch.trim().is_empty() {
            "main".to_string()
        } else {
            cfg.git_branch.trim().to_string()
        };

        let has_remote = git_cmd(&dir, &["remote", "get-url", "origin"]).is_ok();
        if has_remote {
            let _ = git_cmd(&dir, &["pull", "--rebase", "origin", &branch]);
            match git_cmd(&dir, &["push", "-u", "origin", &branch]) {
                Ok(out) => {
                    logs.push(if out.is_empty() {
                        format!("Push réussi sur origin/{branch}")
                    } else {
                        out
                    });
                }
                Err(err) => {
                    return Err(format!(
                        "Commit local enregistré, mais échec du push Git : {err}"
                    ));
                }
            }
            if self.is_external_md_mode() {
                let _ = self.scan_disk_into_external_vault();
            }
        } else {
            logs.push("Aucun remote Git configuré (commit local uniquement)".to_string());
        }

        let ts = now_iso();
        cfg.last_sync_at = Some(ts.clone());
        cfg.last_sync_status = Some(logs.join(" · "));
        let _ = self.save_sync_config(cfg);

        Ok(SyncOperationResult {
            ok: true,
            provider: "git".to_string(),
            message: logs.join(" · "),
            details: dir.to_string_lossy().to_string(),
            synced_at: ts,
        })
    }

    pub async fn sync_webdav_push(
        &self,
        cfg_override: Option<VaultSyncConfig>,
    ) -> Result<SyncOperationResult, String> {
        let mut cfg = if let Some(ov) = cfg_override {
            self.save_sync_config(ov)?
        } else {
            self.get_sync_config()
        };
        let base_url = cfg.webdav_url.trim().trim_end_matches('/').to_string();
        if base_url.is_empty() || !(base_url.starts_with("http://") || base_url.starts_with("https://")) {
            return Err("Entrez une URL WebDAV valide (ex: https://nuage.exemple.com/remote.php/dav/files/moi/NoteBook).".to_string());
        }

        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(25))
            .build()
            .map_err(|e| e.to_string())?;

        let add_auth = |req: reqwest::RequestBuilder| -> reqwest::RequestBuilder {
            if !cfg.webdav_username.trim().is_empty() {
                req.basic_auth(cfg.webdav_username.trim(), Some(&cfg.webdav_password))
            } else {
                req
            }
        };

        // Ensure remote directory exists (MKCOL may return 201 Created or 405 Method Not Allowed when already exists)
        if let Ok(mkcol_method) = reqwest::Method::from_bytes(b"MKCOL") {
            let _ = add_auth(client.request(mkcol_method, &base_url)).send().await;
            if let Ok(mk2) = reqwest::Method::from_bytes(b"MKCOL") {
                let _ = add_auth(client.request(mk2, format!("{base_url}/notes")))
                    .send()
                    .await;
            }
        }

        let data_clone: NotesStoreData = {
            let guard = self.state.read();
            guard.clone()
        };
        let vault_json = serde_json::to_vec_pretty(&data_clone)
            .map_err(|e| format!("Sérialisation coffre impossible : {e}"))?;

        let put_json = add_auth(client.put(format!("{base_url}/notebook_vault.json")))
            .header("Content-Type", "application/json; charset=utf-8")
            .body(vault_json)
            .send()
            .await
            .map_err(|e| format!("Connexion WebDAV impossible : {e}"))?;
        if !put_json.status().is_success() {
            return Err(format!(
                "WebDAV a refusé l'envoi ({}) — vérifiez l'URL, les droits d'écriture et les identifiants.",
                put_json.status()
            ));
        }

        let mut md_count = 0usize;
        for note in &data_clone.notes {
            if note.is_trashed || note.is_locked {
                continue;
            }
            let safe_name = super::vault::sanitize_fs_segment(&note.title);
            let short_id: String = note.id.chars().take(6).collect();
            let note_url = format!("{base_url}/notes/{safe_name}_{short_id}.md");
            let res = add_auth(client.put(note_url))
                .header("Content-Type", "text/markdown; charset=utf-8")
                .body(note.content.clone())
                .send()
                .await;
            if res.is_ok_and(|r| r.status().is_success()) {
                md_count += 1;
            }
        }

        let ts = now_iso();
        let msg = format!("WebDAV Push OK ({md_count} note(s) .md + notebook_vault.json)");
        cfg.last_sync_at = Some(ts.clone());
        cfg.last_sync_status = Some(msg.clone());
        let _ = self.save_sync_config(cfg);

        Ok(SyncOperationResult {
            ok: true,
            provider: "webdav".to_string(),
            message: msg,
            details: base_url,
            synced_at: ts,
        })
    }

    pub async fn sync_webdav_pull(
        &self,
        cfg_override: Option<VaultSyncConfig>,
    ) -> Result<SyncOperationResult, String> {
        let mut cfg = if let Some(ov) = cfg_override {
            self.save_sync_config(ov)?
        } else {
            self.get_sync_config()
        };
        let base_url = cfg.webdav_url.trim().trim_end_matches('/').to_string();
        if base_url.is_empty() {
            return Err("Configurez d'abord l'URL WebDAV.".to_string());
        }

        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(25))
            .build()
            .map_err(|e| e.to_string())?;

        let mut req = client.get(format!("{base_url}/notebook_vault.json"));
        if !cfg.webdav_username.trim().is_empty() {
            req = req.basic_auth(cfg.webdav_username.trim(), Some(&cfg.webdav_password));
        }

        let resp = req
            .send()
            .await
            .map_err(|e| format!("Récupération WebDAV impossible : {e}"))?;
        if !resp.status().is_success() {
            return Err(format!(
                "Aucun notebook_vault.json trouvé sur WebDAV ({}). Faites d'abord un Push WebDAV.",
                resp.status()
            ));
        }
        let remote_data: NotesStoreData = resp
            .json()
            .await
            .map_err(|e| format!("Format notebook_vault.json invalide : {e}"))?;

        let mut added = 0usize;
        let mut updated = 0usize;
        {
            let mut guard = self.state.write();
            let auto_tags = guard.config.auto_extract_tags;
            let folder_ids: std::collections::HashSet<String> =
                guard.folders.iter().map(|f| f.id.clone()).collect();
            for rf in remote_data.folders {
                if !folder_ids.contains(&rf.id) {
                    guard.folders.push(rf);
                }
            }
            for mut rn in remote_data.notes {
                if let Some(local) = guard.notes.iter_mut().find(|ln| ln.id == rn.id) {
                    if rn.updated_at > local.updated_at {
                        compute_note_stats(&mut rn, auto_tags);
                        *local = rn;
                        updated += 1;
                    }
                } else {
                    compute_note_stats(&mut rn, auto_tags);
                    guard.notes.push(rn);
                    added += 1;
                }
            }
            self.persist_locked(&guard)?;
        }

        let ts = now_iso();
        let msg = format!("WebDAV Pull OK ({added} ajoutée(s), {updated} mise(s) à jour)");
        cfg.last_sync_at = Some(ts.clone());
        cfg.last_sync_status = Some(msg.clone());
        let _ = self.save_sync_config(cfg);

        Ok(SyncOperationResult {
            ok: true,
            provider: "webdav".to_string(),
            message: msg,
            details: base_url,
            synced_at: ts,
        })
    }

    pub async fn publish_github_gist(
        &self,
        note_id: Option<String>,
        description: Option<String>,
        is_public: Option<bool>,
        token_override: Option<String>,
    ) -> Result<GistPublishResult, String> {
        let mut cfg = self.get_sync_config();
        let token = token_override
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| cfg.github_token.trim().to_string());
        if token.is_empty() {
            return Err("Renseignez un GitHub Personal Access Token (portée `gist`) pour publier sur GitHub Gist.".to_string());
        }
        if cfg.github_token != token {
            cfg.github_token = token.clone();
            let _ = self.save_sync_config(cfg.clone());
        }

        let public_flag = is_public.unwrap_or(cfg.gist_public);
        let notes: Vec<NoteRecord> = {
            let guard = self.state.read();
            if let Some(ref nid) = note_id {
                guard
                    .notes
                    .iter()
                    .filter(|n| n.id == *nid)
                    .cloned()
                    .collect()
            } else {
                guard
                    .notes
                    .iter()
                    .filter(|n| !n.is_trashed && !n.is_locked)
                    .take(40)
                    .cloned()
                    .collect()
            }
        };

        if notes.is_empty() {
            return Err("Aucune note disponible à publier.".to_string());
        }

        let mut files_payload: HashMap<String, serde_json::Value> = HashMap::new();
        for n in &notes {
            if n.is_locked {
                return Err("Déverrouillez cette note avant de la publier sur GitHub Gist.".to_string());
            }
            let base = super::vault::sanitize_fs_segment(&n.title);
            let mut fname = format!("{base}.md");
            let mut idx = 2usize;
            while files_payload.contains_key(&fname) {
                fname = format!("{base}_{idx}.md");
                idx += 1;
            }
            files_payload.insert(fname, serde_json::json!({ "content": n.content }));
        }

        let desc = description
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| {
                if notes.len() == 1 {
                    format!("Note-Book : {}", notes[0].title)
                } else {
                    format!("Note-Book Coffre ({} notes)", notes.len())
                }
            });

        let payload = serde_json::json!({
            "description": desc,
            "public": public_flag,
            "files": files_payload,
        });

        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(20))
            .build()
            .map_err(|e| e.to_string())?;

        let resp = client
            .post("https://api.github.com/gists")
            .header("Accept", "application/vnd.github+json")
            .header("User-Agent", "Note-Book-App")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .bearer_auth(&token)
            .json(&payload)
            .send()
            .await
            .map_err(|e| format!("Requête GitHub Gist impossible : {e}"))?;

        if !resp.status().is_success() {
            let status = resp.status();
            let err_txt = resp.text().await.unwrap_or_default();
            return Err(format!("GitHub Gist HTTP {status} : {err_txt}"));
        }

        let json_res: serde_json::Value = resp
            .json()
            .await
            .map_err(|e| format!("Réponse GitHub Gist invalide : {e}"))?;
        let html_url = json_res
            .get("html_url")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let id = json_res
            .get("id")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        cfg.last_sync_at = Some(now_iso());
        cfg.last_sync_status = Some(format!("Gist publié : {html_url}"));
        let _ = self.save_sync_config(cfg);

        Ok(GistPublishResult {
            id,
            html_url,
            files_count: notes.len(),
            is_public: public_flag,
        })
    }
}
