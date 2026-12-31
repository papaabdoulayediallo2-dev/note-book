use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct SpellcheckResult {
    pub word: String,
    pub misspelled: bool,
    pub suggestions: Vec<String>,
    pub language: String,
}

#[cfg(target_os = "windows")]
mod win_impl {
    use super::SpellcheckResult;
    use std::collections::HashSet;
    use std::ffi::c_void;
    use windows::core::{HSTRING, PCWSTR, PWSTR};
    use windows::Win32::Foundation::RPC_E_CHANGED_MODE;
    use windows::Win32::Globalization::{
        CORRECTIVE_ACTION_NONE, CORRECTIVE_ACTION_REPLACE, ISpellChecker, ISpellCheckerFactory,
        ISpellingError, SpellCheckerFactory,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, IEnumString,
        CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED,
    };

    struct ComGuard(bool);
    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.0 {
                unsafe { CoUninitialize() };
            }
        }
    }

    fn init_com() -> Result<ComGuard, String> {
        let hr = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        if hr.is_ok() {
            Ok(ComGuard(true))
        } else if hr == RPC_E_CHANGED_MODE {
            Ok(ComGuard(false))
        } else {
            Err(format!("COM init error: {hr:?}"))
        }
    }

    fn drain_enum_string(enum_str: &IEnumString, limit: usize) -> Vec<String> {
        let mut out = Vec::new();
        let mut batch = [PWSTR::null(); 8];
        loop {
            let mut fetched: u32 = 0;
            let hr = unsafe { enum_str.Next(&mut batch, Some(&mut fetched)) };
            if fetched == 0 {
                break;
            }
            for ptr in batch.iter().take(fetched as usize) {
                if !ptr.is_null() {
                    if let Ok(s) = unsafe { ptr.to_string() } {
                        let trimmed = s.trim().to_string();
                        if !trimmed.is_empty() && out.len() < limit {
                            out.push(trimmed);
                        }
                    }
                    unsafe { CoTaskMemFree(Some(ptr.0 as *const c_void)) };
                }
            }
            if hr.is_err() || (hr.0 != 0) || out.len() >= limit {
                break;
            }
        }
        out
    }

    fn collect_supported_languages(
        factory: &ISpellCheckerFactory,
        preferred_lang: Option<&str>,
    ) -> Vec<String> {
        let mut all_langs = Vec::new();
        if let Ok(enum_langs) = unsafe { factory.SupportedLanguages() } {
            all_langs = drain_enum_string(&enum_langs, 32);
        }

        let mut ordered = Vec::new();
        let mut seen = HashSet::new();
        let mut push_if_supported = |tag: &str| {
            let clean = tag.trim();
            if clean.is_empty() {
                return;
            }
            let h = HSTRING::from(clean);
            let supported = unsafe { factory.IsSupported(PCWSTR(h.as_ptr())) }
                .map(|b| b.as_bool())
                .unwrap_or(false);
            if supported && seen.insert(clean.to_lowercase()) {
                ordered.push(clean.to_string());
            }
        };

        if let Some(pref) = preferred_lang {
            push_if_supported(pref);
            if let Some((base, _)) = pref.split_once('-') {
                push_if_supported(base);
            }
        }
        for common in ["fr-FR", "fr", "en-US", "en-GB", "en"] {
            push_if_supported(common);
        }
        for lang in all_langs {
            push_if_supported(&lang);
        }
        ordered
    }

    fn check_with_checker(checker: &ISpellChecker, word: &str) -> (bool, Vec<String>) {
        let word_h = HSTRING::from(word);
        let mut misspelled = false;
        let mut suggestions = Vec::new();
        let mut seen = HashSet::new();

        if let Ok(errs) = unsafe { checker.Check(PCWSTR(word_h.as_ptr())) } {
            loop {
                let mut err_opt: Option<ISpellingError> = None;
                let hr = unsafe { errs.Next(&mut err_opt) };
                if hr.is_err() {
                    break;
                }
                let Some(err) = err_opt else {
                    break;
                };
                let action = unsafe { err.CorrectiveAction() }.unwrap_or(CORRECTIVE_ACTION_NONE);
                if action != CORRECTIVE_ACTION_NONE {
                    misspelled = true;
                }
                if action == CORRECTIVE_ACTION_REPLACE {
                    if let Ok(rep) = unsafe { err.Replacement() } {
                        if !rep.is_null() {
                            if let Ok(s) = unsafe { rep.to_string() } {
                                let t = s.trim().to_string();
                                if !t.is_empty() && t != word && seen.insert(t.clone()) {
                                    suggestions.push(t);
                                }
                            }
                            unsafe { CoTaskMemFree(Some(rep.0 as *const c_void)) };
                        }
                    }
                }
            }
        }

        if misspelled {
            if let Ok(sugg_enum) = unsafe { checker.Suggest(PCWSTR(word_h.as_ptr())) } {
                for s in drain_enum_string(&sugg_enum, 10) {
                    if s != word && seen.insert(s.clone()) {
                        suggestions.push(s);
                    }
                    if suggestions.len() >= 8 {
                        break;
                    }
                }
            }
        }

        (misspelled, suggestions)
    }

    pub fn suggest_for_word(
        word: &str,
        preferred_lang: Option<&str>,
    ) -> Result<SpellcheckResult, String> {
        let _guard = init_com()?;
        let factory: ISpellCheckerFactory =
            unsafe { CoCreateInstance(&SpellCheckerFactory, None, CLSCTX_INPROC_SERVER) }
                .map_err(|e| format!("SpellCheckerFactory error: {e}"))?;

        let langs = collect_supported_languages(&factory, preferred_lang);
        if langs.is_empty() {
            return Ok(SpellcheckResult {
                word: word.to_string(),
                misspelled: false,
                suggestions: Vec::new(),
                language: String::new(),
            });
        }

        let primary_lang = &langs[0];
        let primary_h = HSTRING::from(primary_lang.as_str());
        if let Ok(checker) = unsafe { factory.CreateSpellChecker(PCWSTR(primary_h.as_ptr())) } {
            let (misspelled, mut suggestions) = check_with_checker(&checker, word);
            if !misspelled {
                return Ok(SpellcheckResult {
                    word: word.to_string(),
                    misspelled: false,
                    suggestions: Vec::new(),
                    language: primary_lang.clone(),
                });
            }

            // Enrich if primary returned few suggestions
            if suggestions.len() < 4 {
                let mut seen: HashSet<String> = suggestions.iter().cloned().collect();
                for sec_lang in langs.iter().skip(1).take(3) {
                    let h = HSTRING::from(sec_lang.as_str());
                    if let Ok(sec_checker) = unsafe { factory.CreateSpellChecker(PCWSTR(h.as_ptr())) } {
                        let (_, sec_suggs) = check_with_checker(&sec_checker, word);
                        for s in sec_suggs {
                            if seen.insert(s.clone()) {
                                suggestions.push(s);
                            }
                            if suggestions.len() >= 8 {
                                break;
                            }
                        }
                    }
                    if suggestions.len() >= 8 {
                        break;
                    }
                }
            }

            return Ok(SpellcheckResult {
                word: word.to_string(),
                misspelled: true,
                suggestions,
                language: primary_lang.clone(),
            });
        }

        Ok(SpellcheckResult {
            word: word.to_string(),
            misspelled: false,
            suggestions: Vec::new(),
            language: primary_lang.clone(),
        })
    }

    pub fn add_word_to_dict(word: &str, preferred_lang: Option<&str>) -> Result<(), String> {
        let _guard = init_com()?;
        let factory: ISpellCheckerFactory =
            unsafe { CoCreateInstance(&SpellCheckerFactory, None, CLSCTX_INPROC_SERVER) }
                .map_err(|e| format!("SpellCheckerFactory error: {e}"))?;

        let langs = collect_supported_languages(&factory, preferred_lang);
        let word_h = HSTRING::from(word);
        for lang in langs.iter().take(2) {
            let h = HSTRING::from(lang.as_str());
            if let Ok(checker) = unsafe { factory.CreateSpellChecker(PCWSTR(h.as_ptr())) } {
                let _ = unsafe { checker.Add(PCWSTR(word_h.as_ptr())) };
            }
        }
        Ok(())
    }
}

#[tauri::command]
pub fn spellcheck_word_suggestions(
    word: String,
    preferred_lang: Option<String>,
) -> Result<SpellcheckResult, String> {
    let clean = word.trim();
    if clean.len() < 2 {
        return Ok(SpellcheckResult {
            word: clean.to_string(),
            misspelled: false,
            suggestions: Vec::new(),
            language: String::new(),
        });
    }
    #[cfg(target_os = "windows")]
    {
        return win_impl::suggest_for_word(clean, preferred_lang.as_deref());
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = preferred_lang;
        Ok(SpellcheckResult {
            word: clean.to_string(),
            misspelled: false,
            suggestions: Vec::new(),
            language: String::new(),
        })
    }
}

#[tauri::command]
pub fn spellcheck_add_to_dictionary(
    word: String,
    preferred_lang: Option<String>,
) -> Result<(), String> {
    let clean = word.trim();
    if clean.is_empty() {
        return Ok(());
    }
    #[cfg(target_os = "windows")]
    {
        return win_impl::add_word_to_dict(clean, preferred_lang.as_deref());
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = preferred_lang;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::{spellcheck_add_to_dictionary, spellcheck_word_suggestions};

    #[test]
    fn spellcheck_ignores_single_char_and_blank_inputs() {
        let res = spellcheck_word_suggestions("a".to_string(), Some("fr-FR".to_string()))
            .expect("single char ok");
        assert!(!res.misspelled);
        assert!(res.suggestions.is_empty());

        assert!(spellcheck_add_to_dictionary("   ".to_string(), None).is_ok());
    }

    #[test]
    fn spellcheck_checks_common_words_safely() {
        let res = spellcheck_word_suggestions("Resolution".to_string(), Some("fr-FR".to_string()));
        assert!(res.is_ok());
    }
}
