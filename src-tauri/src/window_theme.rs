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

/// Applies WebView2 native desktop hardening (disables DevTools, browser context menu
/// with "Inspecter", status bar, zoom control, and browser accelerator keys) and permits
/// local microphone/camera/clipboard access.
pub fn configure_native_webview(window: &WebviewWindow) {
    #[cfg(target_os = "windows")]
    {
        let _ = window.with_webview(move |platform_webview| unsafe {
            use webview2_com::Microsoft::Web::WebView2::Win32::{
                COREWEBVIEW2_PERMISSION_KIND, COREWEBVIEW2_PERMISSION_KIND_CAMERA,
                COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ,
                COREWEBVIEW2_PERMISSION_KIND_MICROPHONE, COREWEBVIEW2_PERMISSION_STATE_ALLOW,
                ICoreWebView2PermissionRequestedEventArgs2,
                ICoreWebView2PermissionRequestedEventArgs3, ICoreWebView2Settings3,
                ICoreWebView2Settings9,
            };
            use webview2_com::{PermissionRequestedEventHandler, take_pwstr};
            use windows_core::{Interface, PWSTR};

            let controller = platform_webview.controller();
            if let Ok(core) = controller.CoreWebView2() {
                if let Ok(settings) = core.Settings() {
                    let _ = settings.SetAreDevToolsEnabled(false);
                    let _ = settings.SetAreDefaultContextMenusEnabled(false);
                    let _ = settings.SetIsStatusBarEnabled(false);
                    let _ = settings.SetIsZoomControlEnabled(false);
                    if let Ok(s3) = settings.cast::<ICoreWebView2Settings3>() {
                        let _ = s3.SetAreBrowserAcceleratorKeysEnabled(false);
                    }
                    if let Ok(s9) = settings.cast::<ICoreWebView2Settings9>() {
                        let _ = s9.SetIsNonClientRegionSupportEnabled(true);
                    }
                }

                let perm_handler = PermissionRequestedEventHandler::create(Box::new(
                    move |_webview, args| {
                        if let Some(args) = args {
                            let mut kind = COREWEBVIEW2_PERMISSION_KIND(0);
                            let mut uri_raw = PWSTR::null();
                            if args.PermissionKind(&mut kind).is_ok()
                                && args.Uri(&mut uri_raw).is_ok()
                            {
                                let uri = take_pwstr(uri_raw).to_ascii_lowercase();
                                let is_local_origin = uri.starts_with("http://tauri.localhost/")
                                    || uri.starts_with("https://tauri.localhost/")
                                    || uri.starts_with("tauri://localhost/")
                                    || uri.starts_with("http://localhost:1420/")
                                    || uri.starts_with("http://127.0.0.1:1420/")
                                    || uri == "http://tauri.localhost"
                                    || uri == "https://tauri.localhost"
                                    || uri == "tauri://localhost";
                                let is_allowed_kind = kind
                                    == COREWEBVIEW2_PERMISSION_KIND_MICROPHONE
                                    || kind == COREWEBVIEW2_PERMISSION_KIND_CAMERA
                                    || kind == COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ;
                                if is_local_origin && is_allowed_kind {
                                    let _ = args.SetState(COREWEBVIEW2_PERMISSION_STATE_ALLOW);
                                    if let Ok(args2) =
                                        args.cast::<ICoreWebView2PermissionRequestedEventArgs2>()
                                    {
                                        let _ = args2.SetHandled(true);
                                    }
                                    if let Ok(args3) =
                                        args.cast::<ICoreWebView2PermissionRequestedEventArgs3>()
                                    {
                                        let _ = args3.SetSavesInProfile(true);
                                    }
                                }
                            }
                        }
                        Ok(())
                    },
                ));
                let mut perm_token: i64 = 0;
                let _ = core.add_PermissionRequested(&perm_handler, &mut perm_token);
            }
        });
    }
    apply_cached_theme_to_window(window);
}
