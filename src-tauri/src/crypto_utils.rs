pub mod kdf {
    use pbkdf2::pbkdf2_hmac;
    use sha2::Sha256;

    pub fn random_bytes<const N: usize>() -> Result<[u8; N], String> {
        let mut buf = [0u8; N];
        getrandom::getrandom(&mut buf).map_err(|e| format!("Erreur RNG : {e}"))?;
        Ok(buf)
    }

    pub fn derive_pbkdf2_sha256(password: &[u8], salt: &[u8], iterations: u32) -> [u8; 32] {
        let mut key = [0u8; 32];
        pbkdf2_hmac::<Sha256>(password, salt, iterations, &mut key);
        key
    }
}

pub mod aead {
    use aes_gcm::aead::{Aead, KeyInit};
    use aes_gcm::{Aes256Gcm, Nonce};
    use base64::engine::general_purpose::STANDARD as B64;
    use base64::Engine as _;

    pub fn encrypt_b64_pair(key: &[u8; 32], plaintext: &str) -> Result<(String, String), String> {
        let nonce_bytes = super::kdf::random_bytes::<12>()?;
        let cipher = Aes256Gcm::new_from_slice(key)
            .map_err(|e| format!("Init AES-256-GCM impossible : {e}"))?;
        let ciphertext = cipher
            .encrypt(Nonce::from_slice(&nonce_bytes), plaintext.as_bytes())
            .map_err(|_| "Échec chiffrement AES-256-GCM".to_string())?;
        Ok((B64.encode(nonce_bytes), B64.encode(ciphertext)))
    }

    pub fn decrypt_b64_pair(
        key: &[u8; 32],
        nonce_b64: &str,
        ciphertext_b64: &str,
    ) -> Result<String, String> {
        let nonce_raw = B64
            .decode(nonce_b64.trim())
            .map_err(|e| format!("Nonce Base64 invalide : {e}"))?;
        if nonce_raw.len() != 12 {
            return Err("Taille de nonce AES-256-GCM invalide".to_string());
        }
        let ct_raw = B64
            .decode(ciphertext_b64.trim())
            .map_err(|e| format!("Ciphertext Base64 invalide : {e}"))?;
        let cipher = Aes256Gcm::new_from_slice(key)
            .map_err(|e| format!("Init AES-256-GCM impossible : {e}"))?;
        let plain = cipher
            .decrypt(Nonce::from_slice(&nonce_raw), ct_raw.as_slice())
            .map_err(|_| "Mot de passe incorrect ou données corrompues".to_string())?;
        String::from_utf8(plain).map_err(|_| "Contenu déchiffré non UTF-8".to_string())
    }
}
