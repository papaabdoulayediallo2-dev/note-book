use parking_lot::RwLock;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;
use tauri::{AppHandle, Manager, Theme, WebviewWindow};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WindowThemeChrome {
    pub bg_hex: String,
    pub text_hex: String,
    pub border_hex: String,
    pub is_light: bool,
}

static CACHED_CHROME: OnceLock<RwLock<Option<WindowThemeChrome>>> = OnceLock::new();

fn cached_chrome_lock() -> &'static RwLock<Option<WindowThemeChrome>> {
    CACHED_CHROME.get_or_init(|| RwLock::new(None))
}

#[cfg(target_os = "windows")]
fn parse_hex_colorref(hex: &str) -> Option<u32> {
    let clean = hex.trim().strip_prefix('#')?;
    if clean.len() != 6 {
        return None;
    }
    let r = u32::from_str_radix(&clean[0..2], 16).ok()?;
    let g = u32::from_str_radix(&clean[2..4], 16).ok()?;
    let b = u32::from_str_radix(&clean[4..6], 16).ok()?;
    Some((b << 16) | (g << 8) | r)
}

pub fn apply_window_theme(window: &WebviewWindow, spec: &WindowThemeChrome) {
    let _ = window.set_theme(Some(if spec.is_light {
        Theme::Light
    } else {
        Theme::Dark
    }));

    #[cfg(target_os = "windows")]
    if let Ok(raw_hwnd) = window.hwnd() {
        apply_dwm_chrome_to_hwnd(raw_hwnd.0 as isize, spec);
    }
}

#[cfg(target_os = "windows")]
fn apply_dwm_chrome_to_hwnd(hwnd: isize, spec: &WindowThemeChrome) {
    const DWMWA_USE_IMMERSIVE_DARK_MODE: u32 = 20;
    const DWMWA_WINDOW_CORNER_PREFERENCE: u32 = 33;
    const DWMWCP_ROUND: i32 = 2;
    const DWMWA_CAPTION_COLOR: u32 = 35;
    const DWMWA_TEXT_COLOR: u32 = 36;

    #[link(name = "dwmapi")]
    unsafe extern "system" {
        fn DwmSetWindowAttribute(
            hwnd: isize,
            dw_attribute: u32,
            pv_attribute: *const std::ffi::c_void,
            cb_attribute: u32,
        ) -> i32;
    }

    let dark_mode: i32 = if spec.is_light { 0 } else { 1 };
    let corner_round: i32 = DWMWCP_ROUND;
    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            (&corner_round as *const i32).cast(),
            std::mem::size_of::<i32>() as u32,
        );
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_USE_IMMERSIVE_DARK_MODE,
            (&dark_mode as *const i32).cast(),
            std::mem::size_of::<i32>() as u32,
        );
        if let Some(caption) = parse_hex_colorref(&spec.bg_hex) {
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_CAPTION_COLOR,
                (&caption as *const u32).cast(),
                std::mem::size_of::<u32>() as u32,
            );
        }
        if let Some(text) = parse_hex_colorref(&spec.text_hex) {
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_TEXT_COLOR,
                (&text as *const u32).cast(),
                std::mem::size_of::<u32>() as u32,
            );
        }
    }
}

pub fn apply_cached_theme_to_window(window: &WebviewWindow) {
    if let Some(spec) = cached_chrome_lock().read().clone() {
        apply_window_theme(window, &spec);
    }
}

pub fn sync_windows_theme_chrome(app: &AppHandle, spec: WindowThemeChrome) {
    *cached_chrome_lock().write() = Some(spec.clone());
    for win in app.webview_windows().values() {
        apply_window_theme(win, &spec);
    }
}
