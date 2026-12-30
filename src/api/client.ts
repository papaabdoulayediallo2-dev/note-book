import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { openUrl } from '@tauri-apps/plugin-opener';
import { runWebBackendCommand, subscribeWebWorkspaceUpdated } from './webStore';

export type TauriCommandName = string;

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function invokeCmd<T = unknown>(
  command: TauriCommandName,
  args?: object,
): Promise<T> {
  if (isTauriRuntime()) {
    return invoke<T>(command, args as Record<string, unknown> | undefined);
  }
  return runWebBackendCommand<T>(command, args);
}

export async function listenEvent<T = unknown>(
  eventName: string,
  handler: (event: { payload: T }) => void,
): Promise<UnlistenFn> {
  if (isTauriRuntime()) {
    return listen<T>(eventName, handler);
  }
  if (eventName === 'notes-studio-updated') {
    return subscribeWebWorkspaceUpdated(() => handler({ payload: undefined as T }));
  }
  return () => {};
}

export async function syncWindowThemeChrome(
  chrome: {
    bgHex: string;
    textHex: string;
    borderHex: string;
    isLight: boolean;
  },
  _windowLabel?: string,
): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke('set_window_theme_chrome', {
    bg_hex: chrome.bgHex,
    text_hex: chrome.textHex,
    border_hex: chrome.borderHex,
    is_light: chrome.isLight,
  }).catch(() => {});
}

export async function setAppWindowTitle(title: string): Promise<void> {
  if (typeof document !== 'undefined') {
    document.title = title;
  }
  if (!isTauriRuntime()) return;
  await getCurrentWindow().setTitle(title).catch(() => {});
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriRuntime()) {
    try {
      await openUrl(url);
      return;
    } catch {
      // fall through to browser open
    }
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
