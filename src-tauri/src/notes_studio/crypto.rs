//! Chiffrement individuel par note (AES-256-GCM + PBKDF2-HMAC-SHA256 via `cryptinel-crypto`).

use super::{compute_note_stats, now_iso, NoteRecord, NotesStudioStore};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use crate::crypto_utils::aead::{decrypt_b64_pair, encrypt_b64_pair};
use crate::crypto_utils::kdf::{derive_pbkdf2_sha256, random_bytes};

const PBKDF2_ITERATIONS: u32 = 100_000;

pub fn encrypt_note_content(plaintext: &str, password: &str) -> Result<(String, String, String), String> {
    if password.len() < 3 {
        return Err("Le mot de passe doit contenir au moins 3 caractères.".to_string());
    }
    let salt = random_bytes::<16>()?;
    let key = derive_pbkdf2_sha256(password.as_bytes(), &salt, PBKDF2_ITERATIONS);
    let (nonce_b64, cipher_b64) = encrypt_b64_pair(&key, plaintext)?;
    Ok((cipher_b64, nonce_b64, B64.encode(salt)))
}

pub fn decrypt_note_content(note: &NoteRecord, password: &str) -> Result<String, String> {
    if !note.is_locked {
        return Ok(note.content.clone());
    }
    let cipher_b64 = note
        .cipher_b64
        .as_deref()
        .ok_or_else(|| "Données chiffrées manquantes.".to_string())?;
    let nonce_b64 = note
        .nonce_b64
        .as_deref()
        .ok_or_else(|| "Nonce manquant.".to_string())?;
    let salt_b64 = note
        .salt_b64
        .as_deref()
        .ok_or_else(|| "Sel cryptographique manquant.".to_string())?;

    let salt = B64
        .decode(salt_b64)
        .map_err(|_| "Sel cryptographique invalide.".to_string())?;
    let key = derive_pbkdf2_sha256(password.as_bytes(), &salt, PBKDF2_ITERATIONS);
    decrypt_b64_pair(&key, nonce_b64, cipher_b64)
        .map_err(|_| "Mot de passe incorrect ou note corrompue.".to_string())
}

impl NotesStudioStore {
    pub fn lock_note(&self, note_id: &str, password: &str) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        if note.is_locked {
            return Err("Cette note est déjà chiffrée.".to_string());
        }
        let (cipher_b64, nonce_b64, salt_b64) = encrypt_note_content(&note.content, password)?;
        note.cipher_b64 = Some(cipher_b64);
        note.nonce_b64 = Some(nonce_b64);
        note.salt_b64 = Some(salt_b64);
        note.content.clear();
        note.is_locked = true;
        note.updated_at = now_iso();
        let out = note.clone();
        self.persist_locked(&guard)?;
        Ok(out)
    }

    pub fn unlock_note(
        &self,
        note_id: &str,
        password: &str,
        permanent: bool,
    ) -> Result<(NoteRecord, String), String> {
        let mut guard = self.state.write();
        let auto_tags = guard.config.auto_extract_tags;
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        let plaintext = decrypt_note_content(note, password)?;
        if permanent && note.is_locked {
            note.content = plaintext.clone();
            note.is_locked = false;
            note.cipher_b64 = None;
            note.nonce_b64 = None;
            note.salt_b64 = None;
            note.updated_at = now_iso();
            compute_note_stats(note, auto_tags);
            let out = note.clone();
            self.persist_locked(&guard)?;
            return Ok((out, plaintext));
        }
        Ok((note.clone(), plaintext))
    }

    /// Re-encrypts an unlocked-in-session locked note cleanly if the user edits it while peeking.
    pub fn save_locked_note_with_password(
        &self,
        note_id: &str,
        password: &str,
        title: String,
        new_plaintext: String,
    ) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        if note.is_locked {
            let _ = decrypt_note_content(note, password)?;
        }
        let (cipher_b64, nonce_b64, salt_b64) = encrypt_note_content(&new_plaintext, password)?;
        note.title = super::infer_title_from_content(&title, &new_plaintext);
        note.cipher_b64 = Some(cipher_b64);
        note.nonce_b64 = Some(nonce_b64);
        note.salt_b64 = Some(salt_b64);
        note.content.clear();
        note.is_locked = true;
        note.updated_at = now_iso();
        let out = note.clone();
        self.persist_locked(&guard)?;
        Ok(out)
    }
}
