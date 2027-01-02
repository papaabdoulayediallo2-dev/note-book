const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export type AppThemeId =
  | 'obsidian-crimson'
  | 'windows-dark'
  | 'windows-light'
  | 'bear-dark'
  | 'paper-light'
  | 'sepia'
  | 'nord'
  | 'oled-contrast'
  | 'darcula'
  | 'dracula'
  | 'monokai'
  | 'one-dark'
  | 'tokyo-night'
  | 'gruvbox-dark'
  | 'catppuccin-mocha'
  | 'solarized-light';

const STORAGE_KEY = 'notebook.appTheme';

export const APP_THEMES: Array<{
  id: AppThemeId;
  name: string;
  subtitle: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'bear-dark',
    name: 'Graphite Éditorial (Sombre)',
    subtitle: 'Graphite éditorial #16171B & Rouge #EF4444',
    swatches: ['#16171b', '#1e2026', '#ef4444'],
  },
  {
    id: 'paper-light',
    name: 'Papier Éditorial (Clair)',
    subtitle: 'Papier blanc pur #FFFFFF & Encre #1F2328',
    swatches: ['#f1f3f6', '#ffffff', '#dc2626'],
  },
  {
    id: 'sepia',
    name: 'Sépia Doux (Notes Lecture)',
    subtitle: 'Parchemin chaud #FAF6EE & Ambre #B45309',
    swatches: ['#ebe4d8', '#faf6ee', '#b45309'],
  },
  {
    id: 'nord',
    name: 'Nord Arctique (Notes)',
    subtitle: 'Polaires #242933 & Cyan Glacier #88C0D0',
    swatches: ['#242933', '#323946', '#88c0d0'],
  },
  {
    id: 'oled-contrast',
    name: 'Contraste OLED Pur (Notes)',
    subtitle: 'Noir absolu #000000 & Rose VIF #F43F5E',
    swatches: ['#000000', '#101016', '#f43f5e'],
  },
  {
    id: 'darcula',
    name: 'Darcula Classic (JetBrains)',
    subtitle: 'Gris IDE #2B2B2B & Ambre #CC7832',
    swatches: ['#2b2b2b', '#3c3f41', '#cc7832'],
  },
  {
    id: 'dracula',
    name: 'Dracula Official',
    subtitle: 'Nuit #282A36 & Violet Néon #BD93F9',
    swatches: ['#282a36', '#343746', '#bd93f9'],
  },
  {
    id: 'monokai',
    name: 'Monokai Pro',
    subtitle: 'Anthracite #272822 & Rose #F92672',
    swatches: ['#272822', '#32332c', '#f92672'],
  },
  {
    id: 'one-dark',
    name: 'One Dark Pro',
    subtitle: 'Ardoise #282C34 & Bleu Atom #61AFEF',
    swatches: ['#282c34', '#2c313c', '#61afef'],
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    subtitle: 'Indigo Nuit #1A1B26 & Bleu #7AA2F7',
    swatches: ['#1a1b26', '#24283b', '#7aa2f7'],
  },
  {
    id: 'gruvbox-dark',
    name: 'Gruvbox Dark',
    subtitle: 'Terre Chaude #282828 & Orange #FE8019',
    swatches: ['#282828', '#32302f', '#fe8019'],
  },
  {
    id: 'catppuccin-mocha',
    name: 'Catppuccin Mocha',
    subtitle: 'Pastel Nuit #1E1E2E & Mauve #CBA6F7',
    swatches: ['#1e1e2e', '#27273a', '#cba6f7'],
  },
  {
    id: 'solarized-light',
    name: 'Solarized Light',
    subtitle: 'Crème Solaire #FDF6E3 & Bleu #268BD2',
    swatches: ['#fdf6e3', '#eee8d5', '#268bd2'],
  },
  {
    id: 'obsidian-crimson',
    name: 'Obsidienne & Rouge',
    subtitle: 'Surface mate Obsidienne & Rouge Signature',
    swatches: ['#09090b', '#16161b', '#e5484d'],
  },
  {
    id: 'windows-dark',
    name: 'Gris Sobre (Sombre)',
    subtitle: 'Gris Mica #202020 & Bleu Acier #9EABAE',
    swatches: ['#202020', '#2b2b2b', '#9eabae'],
  },
  {
    id: 'windows-light',
    name: 'Pierre Sobre (Clair)',
    subtitle: 'Pierre douce #E4E2DC & Bleu Acier #9EABAE',
    swatches: ['#d9d7d0', '#e4e2dc', '#9eabae'],
  },
];

const ALL_THEME_IDS = new Set<string>(APP_THEMES.map((t) => t.id));

export function isValidAppTheme(val: string | null | undefined): val is AppThemeId {
  return typeof val === 'string' && ALL_THEME_IDS.has(val);
}

export function isLightAppTheme(theme: AppThemeId): boolean {
  return (
    theme === 'windows-light' ||
    theme === 'paper-light' ||
    theme === 'sepia' ||
    theme === 'solarized-light'
  );
}

export interface WindowChromeColors {
  bgHex: string;
  textHex: string;
  borderHex: string;
  isLight: boolean;
}

const CHROME_PALETTES: Record<AppThemeId, WindowChromeColors> = {
  'obsidian-crimson': { bgHex: '#0f0f12', textHex: '#f4f4f5', borderHex: '#e5484d', isLight: false },
  'windows-dark': { bgHex: '#202020', textHex: '#f3f3f3', borderHex: '#383838', isLight: false },
  'windows-light': { bgHex: '#e4e2dc', textHex: '#181816', borderHex: '#bebbb2', isLight: true },
  'bear-dark': { bgHex: '#1b1d22', textHex: '#e8eaed', borderHex: '#ef4444', isLight: false },
  'paper-light': { bgHex: '#f1f3f6', textHex: '#0f172a', borderHex: '#cbd5e1', isLight: true },
  sepia: { bgHex: '#ebe4d8', textHex: '#231a12', borderHex: '#b45309', isLight: true },
  nord: { bgHex: '#2e3440', textHex: '#eceff4', borderHex: '#88c0d0', isLight: false },
  'oled-contrast': { bgHex: '#050507', textHex: '#f8fafc', borderHex: '#f43f5e', isLight: false },
  darcula: { bgHex: '#2b2b2b', textHex: '#a9b7c6', borderHex: '#cc7832', isLight: false },
  dracula: { bgHex: '#282a36', textHex: '#f8f8f2', borderHex: '#bd93f9', isLight: false },
  monokai: { bgHex: '#272822', textHex: '#f8f8f2', borderHex: '#f92672', isLight: false },
  'one-dark': { bgHex: '#282c34', textHex: '#abb2bf', borderHex: '#61afef', isLight: false },
  'tokyo-night': { bgHex: '#1a1b26', textHex: '#c0caf5', borderHex: '#7aa2f7', isLight: false },
  'gruvbox-dark': { bgHex: '#282828', textHex: '#ebdbb2', borderHex: '#fe8019', isLight: false },
  'catppuccin-mocha': { bgHex: '#1e1e2e', textHex: '#cdd6f4', borderHex: '#cba6f7', isLight: false },
  'solarized-light': { bgHex: '#fdf6e3', textHex: '#586e75', borderHex: '#268bd2', isLight: true },
};

export function getThemeWindowChrome(theme: AppThemeId): WindowChromeColors {
  return CHROME_PALETTES[theme] ?? CHROME_PALETTES['bear-dark'];
}

type ChromeSyncListener = (theme: AppThemeId, colors: WindowChromeColors) => void;
let chromeSyncListener: ChromeSyncListener | null = null;

export function registerWindowChromeSync(fn: ChromeSyncListener): void {
  chromeSyncListener = fn;
  chromeSyncListener(getSavedAppTheme(), getThemeWindowChrome(getSavedAppTheme()));
}

export function notesThemeToAppTheme(notesThemeId?: string): AppThemeId {
  switch (notesThemeId) {
    case 'bear_dark':
      return 'bear-dark';
    case 'paper_light':
      return 'paper-light';
    case 'sepia':
      return 'sepia';
    case 'nord':
      return 'nord';
    case 'oled_contrast':
      return 'oled-contrast';
    case 'darcula':
      return 'darcula';
    case 'dracula':
      return 'dracula';
    case 'monokai':
      return 'monokai';
    case 'one_dark':
      return 'one-dark';
    case 'tokyo_night':
      return 'tokyo-night';
    case 'gruvbox_dark':
      return 'gruvbox-dark';
    case 'catppuccin_mocha':
      return 'catppuccin-mocha';
    case 'solarized_light':
      return 'solarized-light';
    default:
      return 'bear-dark';
  }
}

export function appThemeToNotesTheme(appTheme: AppThemeId): string | null {
  switch (appTheme) {
    case 'bear-dark':
    case 'obsidian-crimson':
    case 'windows-dark':
      return 'bear_dark';
    case 'paper-light':
    case 'windows-light':
      return 'paper_light';
    case 'sepia':
      return 'sepia';
    case 'nord':
      return 'nord';
    case 'oled-contrast':
      return 'oled_contrast';
    case 'darcula':
      return 'darcula';
    case 'dracula':
      return 'dracula';
    case 'monokai':
      return 'monokai';
    case 'one-dark':
      return 'one_dark';
    case 'tokyo-night':
      return 'tokyo_night';
    case 'gruvbox-dark':
      return 'gruvbox_dark';
    case 'catppuccin-mocha':
      return 'catppuccin_mocha';
    case 'solarized-light':
      return 'solarized_light';
    default:
      return null;
  }
}

export function getSavedAppTheme(): AppThemeId {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isValidAppTheme(saved)) return saved;
  } catch {
    // ignore
  }
  return 'bear-dark';
}

export function applyAppThemeDom(theme: AppThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = isLightAppTheme(theme) ? 'light' : 'dark';
  chromeSyncListener?.(theme, getThemeWindowChrome(theme));
}

export function setAppTheme(theme: AppThemeId, broadcast = true): AppThemeId {
  applyAppThemeDom(theme);
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore
  }
  if (broadcast && isTauriRuntime()) {
    import('@tauri-apps/api/event')
      .then(({ emit }) => emit('app-theme-changed', theme))
      .catch(() => {});
  }
  return theme;
}

let themeListenersRegistered = false;

export function initAppTheme(): AppThemeId {
  const initial = getSavedAppTheme();
  applyAppThemeDom(initial);

  if (themeListenersRegistered) return initial;
  themeListenersRegistered = true;

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (ev) => {
      if (ev.key === STORAGE_KEY && isValidAppTheme(ev.newValue)) {
        applyAppThemeDom(ev.newValue);
      }
    });
  }

  if (isTauriRuntime()) {
    import('@tauri-apps/api/event')
      .then(({ listen }) =>
        listen<string>('app-theme-changed', (ev) => {
          if (isValidAppTheme(ev.payload)) {
            applyAppThemeDom(ev.payload);
            try {
              window.localStorage.setItem(STORAGE_KEY, ev.payload);
            } catch {
              // ignore
            }
          }
        })
      )
      .catch(() => {});
  }

  return initial;
}
