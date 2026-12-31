import {
  derivePedagogicalCallout,
  encodeAudioBufferToWavBase64,
  extractSortStepVariables,
  getSyntaxTokenColor,
  tokenizeCodeLine,
} from '../code/algoCodeHighlight.ts';
import type { CodeLang } from '../code/algoCodeTemplates.ts';
import type { SortStep } from '../algorithms/algoGridAndSortEngine.ts';
import {
  type AmbientMusicStyle,
  collectGenericSceneAudioNotes,
  collectSortStepAudioNotes,
  collectSortVictoryAudioNotes,
  createSortAudioRecordStream,
  decodeAndMeasureVoiceClips,
  playSortStepSound,
  playSortVictorySweep,
  renderScheduledNotesOffline,
  type ScheduledAudioNote,
  type ScheduledVoiceCue,
  type SortSoundProfile,
  stopSortVictorySweep,
} from './algoSortAudio.ts';
import {
  resolveActiveCodeLine,
  type TrackedBarFrame,
  type UnifiedSortAlgo,
} from '../algorithms/algoSortSyncEngine.ts';

// ── 1. Formats, Qualities (1080p / 1440p / 4K), FPS (30/60/120) & Durations ──

export type VideoFormatId = 'reels_9_16' | 'insta_4_5' | 'square_1_1' | 'youtube_16_9';
export type VideoQualityId = 'hd_1080' | 'qhd_1440' | 'uhd_4k';
export type VideoFps = 30 | 60 | 120;

export const VIDEO_DURATIONS = [10, 15, 20, 30, 45, 60, 90] as const;

export interface VideoFormatSpec {
  id: VideoFormatId;
  label: string;
  badge: string;
  width: number;
  height: number;
  aspectCss: string;
}

export const VIDEO_FORMATS: Record<VideoFormatId, VideoFormatSpec> = {
  reels_9_16: {
    id: 'reels_9_16',
    label: '9:16 Vertical — Reels / TikTok / Shorts',
    badge: '1080×1920',
    width: 1080,
    height: 1920,
    aspectCss: '9 / 16',
  },
  insta_4_5: {
    id: 'insta_4_5',
    label: '4:5 Portrait — Post Instagram',
    badge: '1080×1350',
    width: 1080,
    height: 1350,
    aspectCss: '4 / 5',
  },
  square_1_1: {
    id: 'square_1_1',
    label: '1:1 Carré — Carrousel / Feed',
    badge: '1080×1080',
    width: 1080,
    height: 1080,
    aspectCss: '1 / 1',
  },
  youtube_16_9: {
    id: 'youtube_16_9',
    label: '16:9 Paysage — YouTube / Slides',
    badge: '1920×1080',
    width: 1920,
    height: 1080,
    aspectCss: '16 / 9',
  },
};

export interface VideoQualitySpec {
  id: VideoQualityId;
  label: string;
  short: string;
  scale: number;
  defaultBitrateMbps: number;
}

export const VIDEO_QUALITIES: Record<VideoQualityId, VideoQualitySpec> = {
  hd_1080: {
    id: 'hd_1080',
    label: '1080p Full HD (Rapide)',
    short: '1080p HD',
    scale: 1,
    defaultBitrateMbps: 16,
  },
  qhd_1440: {
    id: 'qhd_1440',
    label: '1440p 2K Ultra Net (Recommandé)',
    short: '1440p 2K',
    scale: 4 / 3,
    defaultBitrateMbps: 24,
  },
  uhd_4k: {
    id: 'uhd_4k',
    label: '2160p 4K Master (Netteté max)',
    short: '4K UHD',
    scale: 2,
    defaultBitrateMbps: 36,
  },
};

/** Returns even pixel dimensions (required by H.264 / VP9 hardware encoders). */
export function getVideoDimensions(format: VideoFormatId, quality: VideoQualityId): { width: number; height: number } {
  const base = VIDEO_FORMATS[format];
  const q = VIDEO_QUALITIES[quality];
  return {
    width: Math.round((base.width * q.scale) / 2) * 2,
    height: Math.round((base.height * q.scale) / 2) * 2,
  };
}

// ── 2. Video Color Palettes (8 Studio Themes + Custom Accent Color) ──────────

export type VideoThemeId =
  | 'notebook_sync'
  | 'cryptinel_red'
  | 'cyber_cyan'
  | 'royal_violet'
  | 'amber_gold'
  | 'mint_teal'
  | 'rose_magenta'
  | 'ocean_blue'
  | 'paper_light';

export interface VideoPalette {
  id: VideoThemeId;
  name: string;
  swatch: string;
  isLight: boolean;
  bg: string;
  cardBg: string;
  headerBg: string;
  border: string;
  text: string;
  codeText: string;
  mutedText: string;
  accent: string;
  accentSoft: string;
  accentBg: string;
  rangeBg: string;
  rangeBorder: string;
  secondary: string;
  secondaryBg: string;
  barIdle: string;
  barIdleBorder: string;
  barSorted: string;
  barCompare: string;
  barHeld: string;
}

export const VIDEO_THEMES: Record<VideoThemeId, VideoPalette> = {
  notebook_sync: {
    id: 'notebook_sync',
    name: 'Thème Logiciel',
    swatch: '#e5484d',
    isLight: false,
    bg: '#0b101b',
    cardBg: '#0f172a',
    headerBg: '#1e293b',
    border: '#334155',
    text: '#f8fafc',
    codeText: '#cbd5e1',
    mutedText: '#94a3b8',
    accent: '#e5484d',
    accentSoft: '#ff8a8a',
    accentBg: 'rgba(229, 72, 77, 0.22)',
    rangeBg: 'rgba(229, 72, 77, 0.06)',
    rangeBorder: 'rgba(229, 72, 77, 0.42)',
    secondary: '#38bdf8',
    secondaryBg: 'rgba(56, 189, 248, 0.22)',
    barIdle: '#334155',
    barIdleBorder: '#475569',
    barSorted: '#475569',
    barCompare: '#f8fafc',
    barHeld: '#2563eb',
  },
  cryptinel_red: {
    id: 'cryptinel_red',
    name: 'Rouge Signature',
    swatch: '#e5484d',
    isLight: false,
    bg: '#0a0c12',
    cardBg: '#0f131d',
    headerBg: '#151b28',
    border: '#1e293b',
    text: '#ffffff',
    codeText: '#dce6f2',
    mutedText: '#94a3b8',
    accent: '#e5484d',
    accentSoft: '#ff8a8a',
    accentBg: 'rgba(229, 72, 77, 0.22)',
    rangeBg: 'rgba(229, 72, 77, 0.06)',
    rangeBorder: 'rgba(229, 72, 77, 0.42)',
    secondary: '#60a5fa',
    secondaryBg: 'rgba(37, 99, 235, 0.25)',
    barIdle: '#334155',
    barIdleBorder: '#475569',
    barSorted: '#475569',
    barCompare: '#f8fafc',
    barHeld: '#2563eb',
  },
  cyber_cyan: {
    id: 'cyber_cyan',
    name: 'Cyber Cyan',
    swatch: '#06b6d4',
    isLight: false,
    bg: '#050c16',
    cardBg: '#0a1524',
    headerBg: '#0f1f34',
    border: '#1b314d',
    text: '#ffffff',
    codeText: '#dcebf7',
    mutedText: '#94a3b8',
    accent: '#06b6d4',
    accentSoft: '#67e8f9',
    accentBg: 'rgba(6, 182, 212, 0.22)',
    rangeBg: 'rgba(6, 182, 212, 0.06)',
    rangeBorder: 'rgba(6, 182, 212, 0.42)',
    secondary: '#38bdf8',
    secondaryBg: 'rgba(56, 189, 248, 0.22)',
    barIdle: '#1e3a5f',
    barIdleBorder: '#2d527e',
    barSorted: '#2c5377',
    barCompare: '#f8fafc',
    barHeld: '#f59e0b',
  },
  royal_violet: {
    id: 'royal_violet',
    name: 'Violet Royal',
    swatch: '#8b5cf6',
    isLight: false,
    bg: '#0a0716',
    cardBg: '#120e24',
    headerBg: '#1a1533',
    border: '#2d2552',
    text: '#ffffff',
    codeText: '#e2dff5',
    mutedText: '#a5a3c7',
    accent: '#8b5cf6',
    accentSoft: '#c4b5fd',
    accentBg: 'rgba(139, 92, 246, 0.24)',
    rangeBg: 'rgba(139, 92, 246, 0.06)',
    rangeBorder: 'rgba(139, 92, 246, 0.44)',
    secondary: '#38bdf8',
    secondaryBg: 'rgba(56, 189, 248, 0.22)',
    barIdle: '#2e2652',
    barIdleBorder: '#463b7a',
    barSorted: '#433875',
    barCompare: '#f8fafc',
    barHeld: '#ec4899',
  },
  amber_gold: {
    id: 'amber_gold',
    name: 'Or & Ambre',
    swatch: '#f59e0b',
    isLight: false,
    bg: '#100c06',
    cardBg: '#19130a',
    headerBg: '#241b0e',
    border: '#3b2d18',
    text: '#ffffff',
    codeText: '#f0e6d6',
    mutedText: '#b8a992',
    accent: '#f59e0b',
    accentSoft: '#fcd34d',
    accentBg: 'rgba(245, 158, 11, 0.22)',
    rangeBg: 'rgba(245, 158, 11, 0.06)',
    rangeBorder: 'rgba(245, 158, 11, 0.42)',
    secondary: '#38bdf8',
    secondaryBg: 'rgba(56, 189, 248, 0.2)',
    barIdle: '#3d301d',
    barIdleBorder: '#57452a',
    barSorted: '#574325',
    barCompare: '#fef3c7',
    barHeld: '#ef4444',
  },
  mint_teal: {
    id: 'mint_teal',
    name: 'Turquoise Pro',
    swatch: '#14b8a6',
    isLight: false,
    bg: '#061211',
    cardBg: '#0b1d1b',
    headerBg: '#112a27',
    border: '#1c403b',
    text: '#ffffff',
    codeText: '#d9efec',
    mutedText: '#94b5b0',
    accent: '#14b8a6',
    accentSoft: '#5eead4',
    accentBg: 'rgba(20, 184, 166, 0.22)',
    rangeBg: 'rgba(20, 184, 166, 0.06)',
    rangeBorder: 'rgba(20, 184, 166, 0.42)',
    secondary: '#38bdf8',
    secondaryBg: 'rgba(56, 189, 248, 0.2)',
    barIdle: '#1d3c39',
    barIdleBorder: '#2a5753',
    barSorted: '#295752',
    barCompare: '#f0fdfa',
    barHeld: '#f59e0b',
  },
  rose_magenta: {
    id: 'rose_magenta',
    name: 'Rose Magenta',
    swatch: '#ec4899',
    isLight: false,
    bg: '#130710',
    cardBg: '#1d0b18',
    headerBg: '#2a1023',
    border: '#441b39',
    text: '#ffffff',
    codeText: '#f3dce9',
    mutedText: '#c49cb9',
    accent: '#ec4899',
    accentSoft: '#f9a8d4',
    accentBg: 'rgba(236, 72, 153, 0.24)',
    rangeBg: 'rgba(236, 72, 153, 0.06)',
    rangeBorder: 'rgba(236, 72, 153, 0.42)',
    secondary: '#38bdf8',
    secondaryBg: 'rgba(56, 189, 248, 0.2)',
    barIdle: '#451f3c',
    barIdleBorder: '#632e57',
    barSorted: '#5c2a50',
    barCompare: '#fdf2f8',
    barHeld: '#8b5cf6',
  },
  ocean_blue: {
    id: 'ocean_blue',
    name: 'Bleu Cobalt',
    swatch: '#3b82f6',
    isLight: false,
    bg: '#070f1d',
    cardBg: '#0d192e',
    headerBg: '#142544',
    border: '#203864',
    text: '#ffffff',
    codeText: '#dce7f9',
    mutedText: '#93a8cc',
    accent: '#3b82f6',
    accentSoft: '#93c5fd',
    accentBg: 'rgba(59, 130, 246, 0.24)',
    rangeBg: 'rgba(59, 130, 246, 0.06)',
    rangeBorder: 'rgba(59, 130, 246, 0.44)',
    secondary: '#f59e0b',
    secondaryBg: 'rgba(245, 158, 11, 0.22)',
    barIdle: '#1e355e',
    barIdleBorder: '#2f4e87',
    barSorted: '#2c4a80',
    barCompare: '#f8fafc',
    barHeld: '#f59e0b',
  },
  paper_light: {
    id: 'paper_light',
    name: 'Clair / Tableau Cours',
    swatch: '#2563eb',
    isLight: true,
    bg: '#f1f5f9',
    cardBg: '#ffffff',
    headerBg: '#e2e8f0',
    border: '#cbd5e1',
    text: '#0f172a',
    codeText: '#1e293b',
    mutedText: '#475569',
    accent: '#2563eb',
    accentSoft: '#1d4ed8',
    accentBg: 'rgba(37, 99, 235, 0.14)',
    rangeBg: 'rgba(37, 99, 235, 0.06)',
    rangeBorder: 'rgba(37, 99, 235, 0.38)',
    secondary: '#e11d48',
    secondaryBg: 'rgba(225, 29, 72, 0.14)',
    barIdle: '#cbd5e1',
    barIdleBorder: '#94a3b8',
    barSorted: '#64748b',
    barCompare: '#0f172a',
    barHeld: '#e11d48',
  },
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(229, 72, 77, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function normalizeSolidHex(color: string | undefined, fallback: string): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return fallback;
}

function isLightHexColor(hex: string): boolean {
  const c = normalizeSolidHex(hex, '#0f172a').slice(1);
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 145;
}

export interface SoftwareThemePresetLike {
  appBg?: string;
  cardBg?: string;
  sidebarBg?: string;
  editorBg?: string;
  border?: string;
  heading?: string;
  text?: string;
  muted?: string;
  accent?: string;
  accentSoft?: string;
}

let activeSoftwarePalette: VideoPalette | null = null;

export function syncVideoThemeWithNotesPreset(preset?: SoftwareThemePresetLike | null): VideoPalette {
  if (!preset) return VIDEO_THEMES.notebook_sync;
  const bg = normalizeSolidHex(preset.editorBg || preset.appBg, '#0b101b');
  const cardBg = normalizeSolidHex(preset.cardBg || preset.appBg, bg);
  const headerBg = normalizeSolidHex(preset.sidebarBg || preset.cardBg, cardBg);
  const border = normalizeSolidHex(preset.border, isLightHexColor(bg) ? '#cbd5e1' : '#334155');
  const isLight = isLightHexColor(bg);
  const text = normalizeSolidHex(preset.heading || preset.text, isLight ? '#0f172a' : '#f8fafc');
  const codeText = normalizeSolidHex(preset.text, isLight ? '#1e293b' : '#cbd5e1');
  const mutedText = normalizeSolidHex(preset.muted, isLight ? '#475569' : '#94a3b8');
  const accent = normalizeSolidHex(preset.accent, '#e5484d');

  const synced: VideoPalette = {
    id: 'notebook_sync',
    name: 'Thème Logiciel',
    swatch: accent,
    isLight,
    bg,
    cardBg,
    headerBg,
    border,
    text,
    codeText,
    mutedText,
    accent,
    accentSoft: accent,
    accentBg: hexToRgba(accent, isLight ? 0.15 : 0.22),
    rangeBg: hexToRgba(accent, 0.06),
    rangeBorder: hexToRgba(accent, 0.42),
    secondary: isLight ? '#2563eb' : '#60a5fa',
    secondaryBg: isLight ? 'rgba(37, 99, 235, 0.14)' : 'rgba(56, 189, 248, 0.22)',
    barIdle: isLight ? '#cbd5e1' : '#334155',
    barIdleBorder: isLight ? '#94a3b8' : '#475569',
    barSorted: isLight ? '#64748b' : '#475569',
    barCompare: isLight ? '#0f172a' : '#f8fafc',
    barHeld: isLight ? '#e11d48' : '#2563eb',
  };
  VIDEO_THEMES.notebook_sync = synced;
  activeSoftwarePalette = synced;
  return synced;
}

export function getActiveNotesThemeCssVars(): {
  isLight: boolean;
  cssVars: Record<string, string>;
} {
  const p = activeSoftwarePalette ?? VIDEO_THEMES.notebook_sync;
  return {
    isLight: p.isLight,
    cssVars: {
      '--algo-bg': p.bg,
      '--algo-card': p.cardBg,
      '--algo-sidebar': p.headerBg,
      '--algo-border': p.border,
      '--algo-text': p.codeText,
      '--algo-heading': p.text,
      '--algo-muted': p.mutedText,
      '--algo-accent': p.accent,
      '--algo-accent-soft': p.accentBg,
      '--algo-code-bg': p.bg,
    },
  };
}

export function resolveVideoPalette(
  themeId: VideoThemeId,
  customAccentHex?: string,
  combineSoftwareTheme = false,
): VideoPalette {
  const chosen = VIDEO_THEMES[themeId] ?? VIDEO_THEMES.cryptinel_red;
  const sw = activeSoftwarePalette ?? VIDEO_THEMES.notebook_sync;
  const base: VideoPalette =
    combineSoftwareTheme && themeId !== 'notebook_sync'
      ? {
          ...sw,
          id: chosen.id,
          name: `${sw.name} + ${chosen.name}`,
          swatch: chosen.accent,
          accent: chosen.accent,
          accentSoft: chosen.accentSoft,
          accentBg: hexToRgba(chosen.accent, sw.isLight ? 0.15 : 0.22),
          rangeBg: hexToRgba(chosen.accent, 0.06),
          rangeBorder: hexToRgba(chosen.accent, 0.42),
          secondary: chosen.secondary,
          secondaryBg: chosen.secondaryBg,
        }
      : chosen;

  if (!customAccentHex || !/^#[0-9a-fA-F]{6}$/.test(customAccentHex)) {
    return base;
  }
  return {
    ...base,
    accent: customAccentHex,
    accentSoft: customAccentHex,
    accentBg: hexToRgba(customAccentHex, base.isLight ? 0.15 : 0.22),
    rangeBg: hexToRgba(customAccentHex, 0.06),
    rangeBorder: hexToRgba(customAccentHex, 0.42),
  };
}

// ── 3. Export Options, WebCodecs Detection & Safe Codec Selection ────────────

export type VideoEncodeMode = 'ffmpeg_studio' | 'webcodecs_mp4' | 'realtime_mp4' | 'realtime_vp9';

export interface BaseVideoExportOptions {
  format: VideoFormatId;
  quality: VideoQualityId;
  fps: VideoFps;
  bitrateMbps: number;
  targetDurationSec: number;
  theme: VideoThemeId;
  customAccent?: string;
  combineSoftwareTheme?: boolean;
  encodeMode?: VideoEncodeMode;
  includeIntroOutro?: boolean;
  includeCallouts?: boolean;
  includeVars?: boolean;
  includeAnimatedTable?: boolean;
  includeSound: boolean;
  soundProfile: SortSoundProfile;
  includeSubtitles?: boolean;
  includeVoiceover?: boolean;
  voiceId?: string;
  voiceSpeed?: number;
  ambientMusic?: AmbientMusicStyle;
  title: string;
  subtitle: string;
  watermark: string;
  lang?: 'fr' | 'en';
  introTag?: string;
}

export interface SortVideoExportOptions extends BaseVideoExportOptions {
  motionMode: 'physical' | 'instant';
  includeCode: boolean;
  codeLang: CodeLang;
}

export function detectWebCodecsSupport(): boolean {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
}

export function isTauriDesktopRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function detectTauriFfmpegStudio(): Promise<{
  available: boolean;
  version?: string;
  managedInstalled?: boolean;
}> {
  if (!isTauriDesktopRuntime()) return { available: false };
  try {
    const { algoStudioApi } = await import('../api.ts');
    const st = await algoStudioApi.getFfmpegStatus();
    return {
      available: Boolean(st?.available),
      version: st?.version,
      managedInstalled: Boolean(st?.managed_installed),
    };
  } catch {
    return { available: false };
  }
}

export async function installTauriFfmpegStudio(): Promise<{
  available: boolean;
  version?: string;
  error?: string;
}> {
  if (!isTauriDesktopRuntime()) {
    return { available: false, error: 'Téléchargement FFmpeg disponible dans l’application Desktop.' };
  }
  try {
    const { algoStudioApi } = await import('../api.ts');
    const st = await algoStudioApi.installFfmpeg();
    return { available: Boolean(st?.available), version: st?.version };
  } catch (err) {
    return { available: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Selects appropriate H.264 AVC levels for the requested pixel rate (width * height * fps).
 * Prevents Level 5.0 overflow at 1440p60 / 4K60 / 120fps.
 */
export function pickH264LevelCodecs(width: number, height: number, fps: number): string[] {
  const pxPerSec = width * height * fps;
  if (pxPerSec > 250_000_000) {
    // 4K60 or 2K120 → Level 5.2 (0x34)
    return ['avc1.640034', 'avc1.4d0034', 'avc1.42e034', 'avc1.640033'];
  }
  if (pxPerSec > 130_000_000) {
    // 2K60 or 1080p120 → Level 5.1 (0x33) / 5.2 (0x34)
    return ['avc1.640033', 'avc1.640034', 'avc1.4d0033', 'avc1.42e033'];
  }
  // 1080p30 / 1080p60 → Level 4.2 (0x2a) / 5.0 (0x32)
  return ['avc1.64002a', 'avc1.4d002a', 'avc1.42e02a', 'avc1.640032'];
}

/**
 * Reports active encoder capability for the UI badge.
 * Note: For MediaRecorder MP4 we intentionally avoid avc1.640032 (Windows MediaFoundation MFT
 * ignores high bitrate in MediaRecorder, outputs limited-range tv YUV and starves keyframe 0).
 */
export function detectSupportedVideoMime(mode?: VideoEncodeMode): {
  mimeType: string;
  ext: 'mp4' | 'webm';
  label: string;
} {
  const resolvedMode: VideoEncodeMode =
    mode ?? (detectWebCodecsSupport() ? 'webcodecs_mp4' : 'realtime_mp4');

  if (resolvedMode === 'ffmpeg_studio') {
    return {
      mimeType: 'video/mp4',
      ext: 'mp4',
      label: 'FFmpeg Studio Natif (x264 CRF 14 · Qualité Cinéma)',
    };
  }

  if (resolvedMode === 'webcodecs_mp4' && detectWebCodecsSupport()) {
    return {
      mimeType: 'video/mp4',
      ext: 'mp4',
      label: 'Master MP4 (WebCodecs · CBR Qualité · 0 perte)',
    };
  }

  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', ext: 'webm', label: 'WebM' };
  }

  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm'; label: string }> =
    resolvedMode === 'realtime_vp9'
      ? [
          { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM VP9 + Opus (Textes Ultra Nets)' },
          { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM VP8 + Opus' },
          { mimeType: 'video/webm', ext: 'webm', label: 'WebM' },
        ]
      : [
          { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4 H.264 Plein Contraste (PC Range)' },
          { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4', label: 'MP4 H.264 + AAC' },
          { mimeType: 'video/mp4', ext: 'mp4', label: 'MP4 natif' },
          { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM VP9 + Opus' },
          { mimeType: 'video/webm', ext: 'webm', label: 'WebM' },
        ];

  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch {}
  }
  return { mimeType: '', ext: 'webm', label: 'WebM (défaut)' };
}

export function easeOutCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - u, 3);
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

// ── 4. Shared Ultra-Crisp Video Shell (Header, KPI Chips, Progress, Watermark) ──

export interface VideoShellLayout {
  scale: number;
  pad: number;
  contentX: number;
  contentY: number;
  contentW: number;
  contentH: number;
  isLandscape: boolean;
}

export function drawVideoShell(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  meta: {
    title: string;
    subtitle: string;
    watermark: string;
    chips: Array<{ lbl: string; primary?: boolean; accent?: boolean }>;
    footerText: string;
    progress: number;
  },
): VideoShellLayout {
  const isLandscape = width > height;
  const scale = Math.min(width, height) / 1080;
  const pad = Math.round(46 * scale);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Solid crisp matte background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Top accent hairline stripe
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, width, Math.max(5, Math.round(7 * scale)));

  // Title & Subtitle
  const headerTop = pad + Math.round(14 * scale);
  ctx.fillStyle = palette.text;
  ctx.font = `800 ${Math.round(46 * scale)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(meta.title.slice(0, 44), pad, headerTop);

  ctx.fillStyle = palette.mutedText;
  ctx.font = `600 ${Math.round(23 * scale)}px ui-monospace, Consolas, monospace`;
  ctx.fillText(meta.subtitle.slice(0, 74), pad, headerTop + Math.round(58 * scale));

  // KPI Chips Row
  const kpiY = headerTop + Math.round(100 * scale);
  const kpiH = Math.round(42 * scale);
  let kpiX = pad;
  ctx.font = `700 ${Math.round(19 * scale)}px ui-monospace, Consolas, monospace`;
  for (const ch of meta.chips) {
    const lbl = ch.lbl.slice(0, 28);
    const tw = ctx.measureText(lbl).width;
    const bw = Math.round(tw + 28 * scale);
    if (kpiX + bw > width - pad) break;
    drawRoundedRect(ctx, kpiX, kpiY, bw, kpiH, Math.round(10 * scale));
    ctx.fillStyle = ch.primary ? palette.accent : ch.accent ? palette.accentBg : palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = ch.primary || ch.accent ? palette.accent : palette.border;
    ctx.lineWidth = Math.max(1.5, Math.round(1.5 * scale));
    ctx.stroke();

    ctx.fillStyle = ch.primary ? '#ffffff' : ch.accent ? palette.accentSoft : palette.text;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(lbl, kpiX + Math.round(14 * scale), kpiY + kpiH / 2 + 1);
    kpiX += bw + Math.round(12 * scale);
  }

  const contentY = kpiY + kpiH + Math.round(24 * scale);
  const footerH = Math.round(64 * scale);
  const contentH = Math.max(200, height - pad - footerH - contentY);
  const contentW = width - pad * 2;

  // Footer: Progress Bar + Step Detail + Watermark
  const footY = height - pad - Math.round(30 * scale);
  const barH = Math.max(5, Math.round(7 * scale));
  drawRoundedRect(ctx, pad, footY, contentW, barH, 4);
  ctx.fillStyle = palette.border;
  ctx.fill();

  const pClamped = Math.max(0, Math.min(1, meta.progress));
  drawRoundedRect(ctx, pad, footY, Math.max(10, Math.round(contentW * pClamped)), barH, 4);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  ctx.font = `600 ${Math.round(20 * scale)}px ui-monospace, Consolas, monospace`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.mutedText;
  ctx.fillText(meta.footerText.slice(0, isLandscape ? 92 : 56), pad, footY + Math.round(14 * scale));

  if (meta.watermark.trim()) {
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.accentSoft;
    ctx.fillText(meta.watermark.trim().slice(0, 34), width - pad, footY + Math.round(14 * scale));
  }

  return { scale, pad, contentX: pad, contentY, contentW, contentH, isLandscape };
}

// ── 5. Ultra-Sharp Sorting Video Frame Renderer ──────────────────────────────

export interface VideoFrameRenderInput {
  algo: UnifiedSortAlgo;
  step: SortStep;
  trackedFrame: TrackedBarFrame | undefined;
  codeLines: string[];
  maxAbs: number;
  stepIdx: number;
  totalSteps: number;
  subProgress: number;
  victoryHighlightUpTo: number;
  options: SortVideoExportOptions;
}

export function drawSortVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  input: VideoFrameRenderInput,
): void {
  const { algo, step, trackedFrame, codeLines, maxAbs, stepIdx, totalSteps, subProgress, victoryHighlightUpTo, options } =
    input;
  const palette = resolveVideoPalette(options.theme, options.customAccent, options.combineSoftwareTheme);
  const progress = totalSteps > 1 ? Math.min(1, (stepIdx + subProgress) / (totalSteps - 1)) : 1;

  const shell = drawVideoShell(ctx, width, height, palette, {
    title: options.title,
    subtitle: options.subtitle,
    watermark: options.watermark,
    chips: [
      { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
      { lbl: `COMP: ${step.comparisons}` },
      { lbl: `ÉCRIT: ${step.writes}`, accent: true },
      { lbl: step.action.toUpperCase(), primary: true },
    ],
    footerText: step.detail,
    progress,
  });

  const { scale, contentX, contentY, contentW, contentH, isLandscape } = shell;
  const gap = Math.round(24 * scale);

  let barsRect = { x: contentX, y: contentY, w: contentW, h: contentH };
  let codeRect: { x: number; y: number; w: number; h: number } | null = null;

  if (options.includeCode) {
    if (isLandscape) {
      const leftW = Math.round(contentW * 0.54);
      barsRect = { x: contentX, y: contentY, w: leftW, h: contentH };
      codeRect = { x: contentX + leftW + gap, y: contentY, w: contentW - leftW - gap, h: contentH };
    } else {
      const barsH = Math.round(contentH * (height / width > 1.45 ? 0.48 : 0.52));
      barsRect = { x: contentX, y: contentY, w: contentW, h: barsH };
      codeRect = { x: contentX, y: contentY + barsH + gap, w: contentW, h: contentH - barsH - gap };
    }
  }

  // Bars stage card
  drawRoundedRect(ctx, barsRect.x, barsRect.y, barsRect.w, barsRect.h, Math.round(20 * scale));
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
  ctx.stroke();

  const innerPadX = Math.round(28 * scale);
  const innerPadTop = Math.round(48 * scale);
  const innerPadBot = Math.round(48 * scale);
  const stageX = barsRect.x + innerPadX;
  const stageY = barsRect.y + innerPadTop;
  const stageW = barsRect.w - innerPadX * 2;
  const stageH = Math.max(80, barsRect.h - innerPadTop - innerPadBot);

  const n = step.array.length;
  if (n > 0) {
    const slotW = stageW / n;
    const barGap = Math.max(2, Math.min(12, Math.round(slotW * 0.14)));
    const barW = Math.max(6, Math.round(slotW - barGap));

    if (step.range) {
      const rx = Math.round(stageX + step.range[0] * slotW);
      const rw = Math.round((step.range[1] - step.range[0] + 1) * slotW);
      drawRoundedRect(ctx, rx, stageY - Math.round(6 * scale), rw, stageH + Math.round(12 * scale), Math.round(10 * scale));
      ctx.fillStyle = palette.rangeBg;
      ctx.fill();
      ctx.strokeStyle = palette.rangeBorder;
      ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
      ctx.stroke();
    }

    ctx.font = `600 ${Math.round(Math.min(20 * scale, Math.max(11 * scale, slotW * 0.34)))}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < n; i++) {
      const isAct = step.swapping.includes(i) || step.comparing.includes(i) || step.pivot === i;
      ctx.fillStyle = isAct ? palette.accentSoft : palette.mutedText;
      ctx.fillText(String(i), Math.round(stageX + i * slotW + slotW / 2), stageY + stageH + Math.round(10 * scale));
    }

    const eased = easeOutCubic(subProgress);
    const itemsToDraw =
      options.motionMode === 'physical' && trackedFrame
        ? trackedFrame.items
        : step.array.map((val, idx) => ({
            id: `bar-${idx}`,
            value: val,
            slot: idx,
            prevSlot: idx,
            moved: false,
            isHeld: false,
            liftPx: 0,
          }));

    const orderedDraw = [...itemsToDraw].sort((a, b) => Number(a.moved || a.isHeld) - Number(b.moved || b.isHeld));

    for (const item of orderedDraw) {
      const idx = item.slot;
      const interpSlot =
        options.motionMode === 'physical' && item.moved
          ? item.prevSlot + (item.slot - item.prevSlot) * eased
          : item.slot;
      const bx = Math.round(stageX + interpSlot * slotW + barGap / 2);

      const pct = Math.max(0.1, Math.abs(item.value) / Math.max(1, maxAbs));
      const bh = Math.round(pct * (stageH - Math.round(36 * scale)));

      const arcLift =
        options.motionMode === 'physical'
          ? item.isHeld
            ? -Math.round(26 * scale)
            : item.moved
            ? -Math.round(Math.sin(Math.PI * eased) * Math.abs(item.liftPx) * 1.6 * scale)
            : 0
          : 0;
      const by = Math.round(stageY + stageH - bh + arcLift);

      const isVictoryLit = victoryHighlightUpTo >= 0 && idx <= victoryHighlightUpTo;
      const isSwap = step.swapping.includes(idx) || (options.motionMode === 'physical' && item.moved);
      const isCmp = step.comparing.includes(idx);
      const isPivot = step.pivot === idx;
      const isSorted = step.sortedIndices.includes(idx);

      let fill = palette.barIdle;
      let stroke = palette.barIdleBorder;
      if (isVictoryLit || isSwap) {
        fill = palette.accent;
        stroke = palette.isLight ? palette.text : '#ffffff';
      } else if (item.isHeld) {
        fill = palette.barHeld;
        stroke = palette.isLight ? palette.text : '#ffffff';
      } else if (isPivot) {
        fill = palette.accent;
        stroke = palette.accentSoft;
      } else if (isCmp) {
        fill = palette.barCompare;
        stroke = palette.barCompare;
      } else if (isSorted) {
        fill = palette.barSorted;
        stroke = palette.mutedText;
      }

      drawRoundedRect(ctx, bx, by, barW, bh, Math.round(6 * scale));
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
      ctx.stroke();

      const valFont = Math.round(Math.min(24 * scale, Math.max(12 * scale, slotW * 0.4)));
      ctx.font = `700 ${valFont}px ui-monospace, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = isSwap || isVictoryLit ? palette.accentSoft : isCmp ? palette.text : item.isHeld ? palette.secondary : palette.text;
      ctx.fillText(String(item.value), Math.round(bx + barW / 2), by - Math.round(6 * scale));
    }
  }

  // Synchronized Code Panel
  if (codeRect) {
    const hi = resolveActiveCodeLine(algo, options.codeLang, step, codeLines);
    drawRoundedRect(ctx, codeRect.x, codeRect.y, codeRect.w, codeRect.h, Math.round(20 * scale));
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
    ctx.stroke();

    const cHeadH = Math.round(54 * scale);
    ctx.fillStyle = palette.headerBg;
    drawRoundedRect(ctx, codeRect.x + 2, codeRect.y + 2, codeRect.w - 4, cHeadH, Math.round(18 * scale));
    ctx.fill();

    const langBadge =
      algo === 'custom'
        ? 'MON CODE JS'
        : options.codeLang === 'js'
        ? 'JAVASCRIPT'
        : options.codeLang === 'cpp'
        ? 'C++'
        : options.codeLang === 'rust'
        ? 'RUST'
        : 'PYTHON';

    ctx.font = `700 ${Math.round(21 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.accentSoft;
    ctx.fillText(`▶  ${hi.phaseLabel.slice(0, isLandscape ? 42 : 48)}`, codeRect.x + Math.round(20 * scale), codeRect.y + cHeadH / 2 + 1);

    ctx.textAlign = 'right';
    ctx.fillStyle = palette.secondary;
    ctx.fillText(langBadge, codeRect.x + codeRect.w - Math.round(20 * scale), codeRect.y + cHeadH / 2 + 1);

    // Optional Live Variable Inspector Strip inside Code Card
    let varsStripH = 0;
    if (options.includeVars !== false) {
      const liveVars = extractSortStepVariables(algo, step, trackedFrame);
      if (liveVars.length > 0) {
        varsStripH = Math.round(42 * scale);
        const vy = codeRect.y + cHeadH + Math.round(8 * scale);
        let vx = codeRect.x + Math.round(16 * scale);
        ctx.font = `700 ${Math.round(15 * scale)}px "Cascadia Mono", Consolas, ui-monospace, monospace`;
        for (const v of liveVars) {
          const txt = `${v.name}=${v.value}`;
          const tw = ctx.measureText(txt).width;
          const bw = Math.round(tw + 18 * scale);
          if (vx + bw > codeRect.x + codeRect.w - Math.round(16 * scale)) break;
          drawRoundedRect(ctx, vx, vy, bw, Math.round(30 * scale), Math.round(7 * scale));
          ctx.fillStyle = v.highlight ? palette.accentBg : palette.headerBg;
          ctx.fill();
          ctx.strokeStyle = v.highlight ? palette.accent : palette.border;
          ctx.lineWidth = Math.max(1, Math.round(1.2 * scale));
          ctx.stroke();

          ctx.fillStyle = v.highlight ? palette.accentSoft : palette.codeText;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(txt, vx + Math.round(9 * scale), vy + Math.round(15 * scale) + 1);
          vx += bw + Math.round(8 * scale);
        }
      }
    }

    const bodyTop = codeRect.y + cHeadH + varsStripH + Math.round(12 * scale);
    const bodyH = codeRect.h - cHeadH - varsStripH - Math.round(24 * scale);
    const lineH = Math.round(30 * scale);
    const maxVisible = Math.max(5, Math.floor(bodyH / lineH));
    const activeLine0 = (hi.lineNumbers[0] ?? 1) - 1;
    let startLine = Math.max(0, activeLine0 - Math.floor(maxVisible / 2));
    if (startLine + maxVisible > codeLines.length) {
      startLine = Math.max(0, codeLines.length - maxVisible);
    }
    const endLine = Math.min(codeLines.length, startLine + maxVisible);

    const codeFont = `600 ${Math.round(19.5 * scale)}px "Cascadia Mono", Consolas, ui-monospace, monospace`;
    ctx.font = codeFont;
    ctx.textBaseline = 'middle';
    const syntaxLang: CodeLang = algo === 'custom' ? 'js' : options.codeLang;

    for (let i = startLine; i < endLine; i++) {
      const rowY = bodyTop + (i - startLine) * lineH;
      const lineNo = i + 1;
      const isAct = hi.lineNumbers.includes(lineNo);
      if (isAct) {
        ctx.fillStyle = palette.accentBg;
        ctx.fillRect(codeRect.x + 6, rowY, codeRect.w - 12, lineH);
        ctx.fillStyle = palette.accent;
        ctx.fillRect(codeRect.x + 6, rowY, Math.max(4, Math.round(5 * scale)), lineH);
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = isAct ? palette.accentSoft : palette.mutedText;
      ctx.fillText(`${isAct ? '▶' : ' '} ${lineNo}`, codeRect.x + Math.round(62 * scale), rowY + lineH / 2);

      // True token-by-token syntax highlighting on Canvas!
      const clipped = (codeLines[i] ?? '').slice(0, isLandscape ? 58 : 64);
      const tokens = tokenizeCodeLine(clipped, syntaxLang);
      let tx = codeRect.x + Math.round(78 * scale);
      const maxTx = codeRect.x + codeRect.w - Math.round(16 * scale);
      ctx.textAlign = 'left';
      for (const tok of tokens) {
        if (tx >= maxTx) break;
        ctx.fillStyle = getSyntaxTokenColor(tok.kind, palette.isLight, isAct, palette.codeText);
        ctx.fillText(tok.text, tx, rowY + lineH / 2);
        tx += ctx.measureText(tok.text).width;
      }
    }
  }

  // Optional floating pedagogical callout pill on highlight moments
  if (options.includeCallouts) {
    const callout = derivePedagogicalCallout(step.action, step.detail);
    if (callout) {
      drawPedagogicalCalloutOverlay(ctx, width, height, palette, callout);
    }
  }
}

// ── 5b. Intro Hook (1.4s), Pedagogical Callout Pill & Outro Summary Card ────

export function drawPedagogicalCalloutOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  calloutText: string,
): void {
  const scale = Math.min(width, height) / 1080;
  ctx.save();
  ctx.font = `800 ${Math.round(22 * scale)}px "Segoe UI", system-ui, sans-serif`;
  const txt = calloutText.slice(0, 42);
  const tw = ctx.measureText(txt).width;
  const bw = Math.round(tw + 38 * scale);
  const bh = Math.round(46 * scale);
  const bx = Math.round(width - Math.round(46 * scale) - bw);
  const by = Math.round(52 * scale);

  drawRoundedRect(ctx, bx, by, bw, bh, Math.round(12 * scale));
  ctx.fillStyle = palette.accent;
  ctx.fill();
  ctx.strokeStyle = palette.isLight ? palette.text : '#ffffff';
  ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, bx + bw / 2, by + bh / 2 + 1);
  ctx.restore();
}

function drawFittedCenteredText(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  cx: number,
  cy: number,
  maxWidth: number,
  weight: number,
  startPx: number,
  minPx: number,
  fontFamily: string,
): void {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) return;
  let px = Math.max(minPx, Math.round(startPx));
  ctx.font = `${weight} ${px}px ${fontFamily}`;
  let measured = ctx.measureText(clean).width;
  if (measured > maxWidth && px > minPx) {
    const est = Math.floor((px * maxWidth) / Math.max(1, measured));
    px = Math.max(minPx, Math.min(px - 1, est + 1));
    ctx.font = `${weight} ${px}px ${fontFamily}`;
    measured = ctx.measureText(clean).width;
    while (measured > maxWidth && px > minPx) {
      px -= 1;
      ctx.font = `${weight} ${px}px ${fontFamily}`;
      measured = ctx.measureText(clean).width;
    }
  }
  let textToDraw = clean;
  if (measured > maxWidth) {
    let end = clean.length;
    while (end > 4 && ctx.measureText(`${clean.slice(0, end).trimEnd()}…`).width > maxWidth) {
      end -= 1;
    }
    textToDraw = `${clean.slice(0, end).trimEnd()}…`;
  }
  ctx.fillText(textToDraw, cx, cy);
}

export function buildDefaultOutroSummary(options: BaseVideoExportOptions, totalSteps: number): string[] {
  const parts = options.subtitle
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  if (parts.length > 0) out.push(`Complexité : ${parts[0]}`);
  if (parts.length > 1) out.push(`Contexte : ${parts.slice(1).join(' · ')}`);
  out.push(`Exécution : Résolu en ${totalSteps} étape(s) clés`);
  out.push('Validation : Trace algorithmique vérifiée pas à pas');
  return out.slice(0, 4);
}

export function drawVideoIntroCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  options: BaseVideoExportOptions,
  ratio: number,
): void {
  const scale = Math.min(width, height) / 1080;
  const e = easeOutCubic(Math.min(1, ratio * 1.35));

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Top & bottom animated accent sweep bars
  const barW = Math.round(width * e);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, barW, Math.max(6, Math.round(10 * scale)));
  ctx.fillRect(width - barW, height - Math.max(6, Math.round(10 * scale)), barW, Math.max(6, Math.round(10 * scale)));

  const cy = Math.round(height * 0.45);
  const slideOffset = Math.round((1 - e) * 44 * scale);

  // Tag pill
  const tag =
    options.introTag?.trim() ||
    (options.lang === 'en' ? 'ALGORITHM LAB · NOTE-BOOK' : 'LABO ALGORITHMES · NOTE-BOOK');
  ctx.font = `800 ${Math.round(22 * scale)}px "Cascadia Mono", Consolas, monospace`;
  const tw = ctx.measureText(tag).width;
  const pillW = Math.round(tw + 40 * scale);
  const pillH = Math.round(48 * scale);
  drawRoundedRect(ctx, Math.round((width - pillW) / 2), cy - Math.round(130 * scale) + slideOffset, pillW, pillH, Math.round(12 * scale));
  ctx.fillStyle = palette.accentBg;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
  ctx.stroke();

  ctx.fillStyle = palette.accentSoft;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, width / 2, cy - Math.round(106 * scale) + slideOffset);

  // Main kinetic Title (auto-fitted, never chopped mid-word)
  ctx.fillStyle = palette.text;
  drawFittedCenteredText(
    ctx,
    options.title,
    width / 2,
    cy - Math.round(20 * scale) + slideOffset,
    width * 0.88,
    900,
    Math.round(60 * scale),
    Math.round(28 * scale),
    '"Segoe UI", system-ui, sans-serif',
  );

  // Animated underline bar
  const ulW = Math.round(Math.min(width * 0.62, 520 * scale) * e);
  drawRoundedRect(ctx, Math.round((width - ulW) / 2), cy + Math.round(34 * scale) + slideOffset, Math.max(12, ulW), Math.round(8 * scale), 4);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  // Subtitle / Complexity (auto-fitted, never chopped mid-word)
  ctx.fillStyle = palette.codeText;
  drawFittedCenteredText(
    ctx,
    options.subtitle,
    width / 2,
    cy + Math.round(88 * scale) + slideOffset,
    width * 0.88,
    600,
    Math.round(26 * scale),
    Math.round(15 * scale),
    '"Cascadia Mono", Consolas, monospace',
  );

  if (options.watermark.trim()) {
    ctx.font = `700 ${Math.round(22 * scale)}px "Cascadia Mono", Consolas, monospace`;
    ctx.fillStyle = palette.mutedText;
    ctx.fillText(options.watermark.trim(), width / 2, height - Math.round(70 * scale));
  }
}

export function drawVideoOutroCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  options: BaseVideoExportOptions,
  ratio: number,
  summaryLines: string[],
): void {
  const scale = Math.min(width, height) / 1080;
  const e = easeOutCubic(Math.min(1, ratio * 1.4));

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, width, Math.max(6, Math.round(8 * scale)));

  const lines = (summaryLines.length > 0 ? summaryLines : buildDefaultOutroSummary(options, 1))
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 4);

  const cardW = Math.round(Math.min(width * 0.88, 1260 * scale));
  const pillH = Math.round(82 * scale);
  const pillGap = Math.round(14 * scale);
  const headerH = Math.round(230 * scale);
  const footerH = options.watermark.trim() ? Math.round(74 * scale) : Math.round(32 * scale);
  const idealH = headerH + lines.length * pillH + Math.max(0, lines.length - 1) * pillGap + footerH;
  const cardH = Math.round(Math.min(height * 0.86, Math.max(440 * scale, idealH)));
  const cardX = Math.round((width - cardW) / 2);
  const cardY = Math.round((height - cardH) / 2 + (1 - e) * 30 * scale);
  const innerMaxW = cardW - Math.round(76 * scale);

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, Math.round(26 * scale));
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = Math.max(2, Math.round(3 * scale));
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Badge header
  ctx.font = `800 ${Math.round(22 * scale)}px "Cascadia Mono", Consolas, monospace`;
  ctx.fillStyle = palette.accentSoft;
  ctx.fillText(
    options.lang === 'en' ? 'SUMMARY RECAP' : 'FICHE RÉCAPITULATIVE',
    width / 2,
    cardY + Math.round(52 * scale),
  );

  // Algorithm title (auto-fitted)
  ctx.fillStyle = palette.text;
  drawFittedCenteredText(
    ctx,
    options.title,
    width / 2,
    cardY + Math.round(118 * scale),
    innerMaxW,
    900,
    Math.round(46 * scale),
    Math.round(24 * scale),
    '"Segoe UI", system-ui, sans-serif',
  );

  // Full complexity / graph subtitle (auto-fitted — never cuts words like "11 arê")
  ctx.fillStyle = palette.secondary;
  drawFittedCenteredText(
    ctx,
    options.subtitle,
    width / 2,
    cardY + Math.round(174 * scale),
    innerMaxW,
    600,
    Math.round(23 * scale),
    Math.round(14 * scale),
    '"Cascadia Mono", Consolas, monospace',
  );

  // Subtle divider line
  ctx.fillStyle = palette.border;
  ctx.fillRect(cardX + Math.round(44 * scale), cardY + Math.round(208 * scale), cardW - Math.round(88 * scale), Math.max(1, Math.round(1.5 * scale)));

  // Structured viewer-facing summary pills
  const pillX = cardX + Math.round(38 * scale);
  const pillW = cardW - Math.round(76 * scale);
  const availPillsH = cardH - headerH - footerH;
  const effPillH = lines.length > 0
    ? Math.min(pillH, Math.floor((availPillsH - Math.max(0, lines.length - 1) * pillGap) / lines.length))
    : pillH;

  lines.forEach((line, idx) => {
    const py = cardY + headerH + idx * (effPillH + pillGap);
    const isPrimary = idx === 0;

    drawRoundedRect(ctx, pillX, py, pillW, effPillH, Math.round(14 * scale));
    ctx.fillStyle = isPrimary ? palette.accentBg : palette.headerBg;
    ctx.fill();
    ctx.strokeStyle = isPrimary ? palette.accent : palette.border;
    ctx.lineWidth = Math.max(1.2, Math.round((isPrimary ? 2.2 : 1.5) * scale));
    ctx.stroke();

    // Crisp left accent bar inside each pill
    const stripW = Math.max(4, Math.round(5 * scale));
    drawRoundedRect(
      ctx,
      pillX + Math.round(10 * scale),
      py + Math.round(12 * scale),
      stripW,
      Math.max(12, effPillH - Math.round(24 * scale)),
      Math.round(3 * scale),
    );
    ctx.fillStyle = isPrimary ? palette.accent : palette.secondary;
    ctx.fill();

    const frSep = line.indexOf(' : ');
    const enSep = line.indexOf(': ');
    const hasFrSep = frSep > 0 && frSep <= 28;
    const hasEnSep = enSep > 0 && enSep <= 28;
    const sepIdx = hasFrSep ? frSep : hasEnSep ? enSep : -1;
    const sepLen = hasFrSep ? 3 : 2;
    const pillTextMaxW = pillW - Math.round(56 * scale);

    if (sepIdx > 0) {
      const label = line.slice(0, sepIdx).trim().toUpperCase();
      const value = line.slice(sepIdx + sepLen).trim();

      ctx.fillStyle = isPrimary ? palette.accentSoft : palette.mutedText;
      drawFittedCenteredText(
        ctx,
        label,
        width / 2,
        py + Math.round(effPillH * 0.3),
        pillTextMaxW,
        800,
        Math.round(15 * scale),
        Math.round(11 * scale),
        '"Cascadia Mono", Consolas, monospace',
      );

      ctx.fillStyle = palette.text;
      drawFittedCenteredText(
        ctx,
        value,
        width / 2,
        py + Math.round(effPillH * 0.68),
        pillTextMaxW,
        800,
        Math.round(23 * scale),
        Math.round(14 * scale),
        '"Segoe UI", system-ui, sans-serif',
      );
    } else {
      ctx.fillStyle = palette.text;
      drawFittedCenteredText(
        ctx,
        line,
        width / 2,
        py + Math.round(effPillH * 0.52),
        pillTextMaxW,
        700,
        Math.round(22 * scale),
        Math.round(14 * scale),
        '"Segoe UI", system-ui, sans-serif',
      );
    }
  });

  if (options.watermark.trim()) {
    ctx.font = `800 ${Math.round(22 * scale)}px "Cascadia Mono", Consolas, monospace`;
    ctx.fillStyle = palette.accentSoft;
    ctx.fillText(options.watermark.trim(), width / 2, cardY + cardH - Math.round(36 * scale));
  }
}

// ── 6. Universal Master WebCodecs MP4 + Fixed MediaRecorder Core ─────────────

export interface RecordedVideoResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  ext: 'mp4' | 'webm';
  durationSec: number;
  width: number;
  height: number;
  engineUsed: VideoEncodeMode;
  savedPath?: string;
}

export interface VoiceoverScriptCue {
  timeSec: number;
  text: string;
  maxDurationSec?: number;
  /** Optional explicit storyboard step index (0..N-1) so timeline locks each step to exact speech duration. */
  stepIndex?: number;
}

export interface StepTimingSlot {
  startSec: number;
  durationSec: number;
}

/**
 * Draws a TikTok/Reels-style word-by-word animated karaoke subtitle bar on Canvas.
 * Highlights the active word in a crisp accent pill synced cleanly to speechProgress (0..1)
 * with non-overlapping spacing so the active pill never covers adjacent letters.
 */
export function drawKaraokeSubtitleBar(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  maxWidth: number,
  text: string,
  speechProgress: number,
  palette: VideoPalette,
  scale: number,
  fontPx: number,
): void {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return;
  const words = clean.split(' ').filter(Boolean);
  if (words.length === 0) return;

  // Map speechProgress (0..1) proportionally to phonetic word length (+ brief punctuation weight)
  const weights = words.map((w) => {
    const base = Math.max(2, w.replace(/[^a-zA-Z0-9À-ÿ]/g, '').length + 1.2);
    const punct = /[,;:!?]$/.test(w) ? 2.2 : 0;
    return base + punct;
  });
  const totalW = weights.reduce((a, b) => a + b, 0);
  const clampedP = Math.max(0, Math.min(1, speechProgress));
  const finishedSpeaking = clampedP >= 0.995;

  let activeIdx = -1;
  if (!finishedSpeaking) {
    const targetW = Math.min(0.9999, clampedP) * totalW;
    let acc = 0;
    activeIdx = 0;
    for (let i = 0; i < weights.length; i++) {
      acc += weights[i];
      if (targetW < acc) {
        activeIdx = i;
        break;
      }
    }
  }

  ctx.save();
  let px = Math.max(Math.round(12 * scale), Math.round(fontPx));
  const minPx = Math.max(10, Math.round(11 * scale));
  const padX = Math.round(4.5 * scale);
  const padY = Math.round(3.5 * scale);
  // Ensure inter-word gap is always strictly wider than 2 * padX so the pill NEVER covers neighbor letters
  const wordGap = () => Math.max(ctx.measureText(' ').width + Math.round(4 * scale), Math.round(padX * 2 + 5 * scale));

  const measureLine = (tokens: string[]): number => {
    let w = 0;
    const sp = wordGap();
    for (let i = 0; i < tokens.length; i++) {
      w += ctx.measureText(tokens[i]).width + (i > 0 ? sp : 0);
    }
    return w;
  };

  // Fit cleanly into 1 or 2 lines inside maxWidth (leaving margin for outer pill padding)
  const safeMaxW = Math.max(80, maxWidth - padX * 2);
  let lines: Array<{ words: string[]; startIdx: number }> = [{ words, startIdx: 0 }];
  ctx.font = `800 ${px}px "Segoe UI", system-ui, sans-serif`;
  if (measureLine(words) > safeMaxW) {
    while (px > Math.round(fontPx * 0.84) && px > minPx && measureLine(words) > safeMaxW) {
      px -= 1;
      ctx.font = `800 ${px}px "Segoe UI", system-ui, sans-serif`;
    }
    if (measureLine(words) > safeMaxW && words.length >= 4) {
      const splitAt = Math.ceil(words.length / 2);
      const l1 = words.slice(0, splitAt);
      const l2 = words.slice(splitAt);
      lines = [
        { words: l1, startIdx: 0 },
        { words: l2, startIdx: splitAt },
      ];
      while (px > minPx && (measureLine(l1) > safeMaxW || measureLine(l2) > safeMaxW)) {
        px -= 1;
        ctx.font = `800 ${px}px "Segoe UI", system-ui, sans-serif`;
      }
    } else {
      while (px > minPx && measureLine(words) > safeMaxW) {
        px -= 1;
        ctx.font = `800 ${px}px "Segoe UI", system-ui, sans-serif`;
      }
    }
  }

  const lineH = Math.round(px * 1.44);
  const startY = centerY - ((lines.length - 1) * lineH) / 2;
  const sp = wordGap();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  lines.forEach((line, li) => {
    const ly = startY + li * lineH;
    const lw = measureLine(line.words);
    let x = centerX - lw / 2;
    line.words.forEach((word, wi) => {
      const globalIdx = line.startIdx + wi;
      const ww = ctx.measureText(word).width;
      const isActive = !finishedSpeaking && globalIdx === activeIdx;
      const isSpoken = finishedSpeaking || globalIdx < activeIdx;

      if (isActive) {
        drawRoundedRect(
          ctx,
          x - padX,
          ly - px * 0.58 - padY * 0.5,
          ww + padX * 2,
          px * 1.18 + padY,
          Math.round(7 * scale),
        );
        ctx.fillStyle = palette.accent;
        ctx.fill();
        ctx.fillStyle = '#ffffff';
      } else {
        ctx.fillStyle = isSpoken ? palette.text : palette.mutedText;
      }

      ctx.fillText(word, x, ly + 1);
      x += ww + sp;
    });
  });

  ctx.restore();
}

export interface UniversalRecordParams {
  filePrefix: string;
  totalSteps: number;
  options: BaseVideoExportOptions;
  renderFrame: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    stepIdx: number,
    subProgress: number,
    finaleRatio: number,
    palette: VideoPalette,
    speechProgress?: number,
  ) => void;
  getOutroSummary?: () => string[];
  onStepAudio?: (stepIdx: number, stepDurMs: number) => void;
  onFinaleAudio?: () => void;
  buildOfflineAudioNotes?: (
    sampledIndices: number[],
    stepDurMs: number,
    sortDurationMs: number,
    stepTimings?: StepTimingSlot[],
  ) => ScheduledAudioNote[];
  buildVoiceoverCues?: (
    sampledIndices: number[],
    stepDurMs: number,
    mainDurationMs: number,
  ) => VoiceoverScriptCue[];
  onProgress: (pct: number, statusLabel: string) => void;
  previewCanvas?: HTMLCanvasElement | null;
  signal: AbortSignal;
}

function buildSampledStepIndices(totalSteps: number, targetDurationSec: number): number[] {
  const maxPlaybackSteps = Math.max(30, Math.round(targetDurationSec * 22));
  const sampledIndices: number[] = [];
  if (totalSteps <= maxPlaybackSteps) {
    for (let i = 0; i < totalSteps; i++) sampledIndices.push(i);
  } else {
    for (let k = 0; k < maxPlaybackSteps - 1; k++) {
      sampledIndices.push(Math.floor((k / (maxPlaybackSteps - 1)) * (totalSteps - 1)));
    }
    sampledIndices.push(totalSteps - 1);
  }
  return sampledIndices;
}

async function pickBestVideoEncoderConfig(
  width: number,
  height: number,
  fps: number,
  bitrateBps: number,
): Promise<VideoEncoderConfig | null> {
  if (!detectWebCodecsSupport()) return null;
  const codecs = pickH264LevelCodecs(width, height, fps);

  const passes: Array<Partial<VideoEncoderConfig>> = [
    { bitrateMode: 'constant', latencyMode: 'quality' },
    { bitrateMode: 'variable', latencyMode: 'quality' },
    { bitrateMode: 'constant' },
    {},
  ];

  for (const pass of passes) {
    for (const codec of codecs) {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate: bitrateBps,
        framerate: fps,
        avc: { format: 'avc' },
        ...pass,
      };
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res.supported) return res.config ?? cfg;
      } catch {
        // Try next codec / profile cleanly
      }
    }
  }
  return null;
}

async function pickBestAudioEncoderConfig(): Promise<{
  config: AudioEncoderConfig;
  muxCodec: 'aac' | 'opus';
} | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;
  const tries: Array<{ config: AudioEncoderConfig; muxCodec: 'aac' | 'opus' }> = [
    {
      config: { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192_000 },
      muxCodec: 'aac',
    },
    {
      config: { codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 192_000 },
      muxCodec: 'opus',
    },
  ];
  for (const t of tries) {
    try {
      const sup = await AudioEncoder.isConfigSupported(t.config);
      if (sup.supported) return { config: sup.config ?? t.config, muxCodec: t.muxCodec };
    } catch {}
  }
  return null;
}

export interface VideoTimeline {
  introMs: number;
  mainMs: number;
  finaleMs: number;
  outroMs: number;
  totalMs: number;
  stepDurMs: number;
  /** Per-step start offsets inside mainMs (supports exact variable voice-locked steps). */
  stepStartsMs: number[];
  /** Per-step exact durations inside mainMs. */
  stepDurationsMs: number[];
  /** Optional exact speech windows inside each step for frame-locked karaoke highlighting. */
  stepVoiceWindows?: Array<{ leadInMs: number; speechMs: number }>;
  /** True when timeline was dynamically locked to measured voiceover clip durations. */
  voiceLocked?: boolean;
}

export function computeVideoTimeline(
  options: BaseVideoExportOptions,
  sampledLen: number,
): VideoTimeline {
  const count = Math.max(1, sampledLen);
  const totalMs = Math.max(4000, options.targetDurationSec * 1000);
  const useCards = Boolean(options.includeIntroOutro) && totalMs >= 7000;
  const introMs = useCards ? 1400 : 0;
  const outroMs = useCards ? 1600 : 0;
  const finaleMs = useCards ? 1000 : 1400;
  const mainMs = Math.max(2200, totalMs - introMs - finaleMs - outroMs);
  const stepDurMs = mainMs / count;
  const stepStartsMs = Array.from({ length: count }, (_, i) => i * stepDurMs);
  const stepDurationsMs = Array.from({ length: count }, () => stepDurMs);
  return { introMs, mainMs, finaleMs, outroMs, totalMs, stepDurMs, stepStartsMs, stepDurationsMs };
}

/**
 * Builds an Audio-First voice-locked timeline where every step duration matches
 * the exact silence-trimmed spoken clip duration + fixed crisp lead-in & pause.
 * Eliminates voice drift, mid-sentence clipping, chipmunk speedup, and long dead silences.
 */
export function buildVoiceLockedStepTimeline(params: {
  stepSpeechDurationsSec: number[];
  includeIntroOutro: boolean;
  introSpeechDurationSec?: number;
  leadInMs?: number;
  tailPauseMs?: number;
  minStepMs?: number;
}): VideoTimeline {
  const leadInMs = params.leadInMs ?? 100;
  const tailPauseMs = params.tailPauseMs ?? 240;
  const minStepMs = params.minStepMs ?? 1350;

  const introMs = params.includeIntroOutro
    ? params.introSpeechDurationSec && params.introSpeechDurationSec > 0.2
      ? Math.max(1150, Math.round(params.introSpeechDurationSec * 1000 + 340))
      : 1100
    : 0;
  const finaleMs = params.includeIntroOutro ? 350 : 650;
  const outroMs = params.includeIntroOutro ? 1700 : 0;

  const stepStartsMs: number[] = [];
  const stepDurationsMs: number[] = [];
  const stepVoiceWindows: Array<{ leadInMs: number; speechMs: number }> = [];

  let cursor = 0;
  for (const speechSec of params.stepSpeechDurationsSec) {
    const speechMs = Math.max(350, Math.round(speechSec * 1000));
    const durMs = Math.max(minStepMs, leadInMs + speechMs + tailPauseMs);
    stepStartsMs.push(cursor);
    stepDurationsMs.push(durMs);
    stepVoiceWindows.push({ leadInMs, speechMs });
    cursor += durMs;
  }

  const mainMs = Math.max(1500, cursor);
  const totalMs = introMs + mainMs + finaleMs + outroMs;
  const stepDurMs = mainMs / Math.max(1, stepDurationsMs.length);

  return {
    introMs,
    mainMs,
    finaleMs,
    outroMs,
    totalMs,
    stepDurMs,
    stepStartsMs,
    stepDurationsMs,
    stepVoiceWindows,
    voiceLocked: true,
  };
}

function locateStepAtElapsedMs(
  afterIntroMs: number,
  tl: VideoTimeline,
  sampledLen: number,
): { sPos: number; subProgress: number; speechProgress: number } {
  const n = Math.max(1, sampledLen);
  let sPos = n - 1;
  if (tl.stepStartsMs.length === n && tl.stepDurationsMs.length === n) {
    // Binary/linear scan over exact variable step starts
    let lo = 0;
    let hi = n - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (tl.stepStartsMs[mid] <= afterIntroMs) {
        sPos = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    const stepStart = tl.stepStartsMs[sPos];
    const stepDur = Math.max(1, tl.stepDurationsMs[sPos]);
    const stepElapsed = Math.max(0, afterIntroMs - stepStart);
    const subProgress = Math.max(0, Math.min(1, stepElapsed / stepDur));
    const vw = tl.stepVoiceWindows?.[sPos];
    const speechProgress = vw
      ? Math.max(0, Math.min(1, (stepElapsed - vw.leadInMs) / Math.max(1, vw.speechMs)))
      : subProgress;
    return { sPos, subProgress, speechProgress };
  }

  const rawPos = afterIntroMs / Math.max(1, tl.stepDurMs);
  sPos = Math.max(0, Math.min(n - 1, Math.floor(rawPos)));
  const subProgress = Math.max(0, Math.min(1, rawPos - sPos));
  return { sPos, subProgress, speechProgress: subProgress };
}

function paintComposedTimelineFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedMs: number,
  tl: VideoTimeline,
  sampledIndices: number[],
  params: UniversalRecordParams,
  palette: VideoPalette,
  outroLines: string[],
): { phase: 'intro' | 'main' | 'finale' | 'outro'; sPos: number; origIdx: number } {
  if (tl.introMs > 0 && elapsedMs < tl.introMs) {
    drawVideoIntroCard(ctx, width, height, palette, params.options, elapsedMs / tl.introMs);
    return { phase: 'intro', sPos: -1, origIdx: sampledIndices[0] };
  }
  const afterIntro = elapsedMs - tl.introMs;
  if (afterIntro < tl.mainMs) {
    const { sPos, subProgress, speechProgress } = locateStepAtElapsedMs(
      afterIntro,
      tl,
      sampledIndices.length,
    );
    const origIdx = sampledIndices[sPos];
    params.renderFrame(ctx, width, height, origIdx, subProgress, -1, palette, speechProgress);
    return { phase: 'main', sPos, origIdx };
  }
  const afterMain = afterIntro - tl.mainMs;
  if (afterMain < tl.finaleMs || tl.outroMs <= 0) {
    const finRatio = Math.max(0, Math.min(1, afterMain / Math.max(1, tl.finaleMs * 0.72)));
    const lastIdx = sampledIndices[sampledIndices.length - 1];
    params.renderFrame(ctx, width, height, lastIdx, 1, finRatio, palette, 1);
    return { phase: 'finale', sPos: sampledIndices.length - 1, origIdx: lastIdx };
  }
  const outroRatio = Math.max(0, Math.min(1, (afterMain - tl.finaleMs) / tl.outroMs));
  drawVideoOutroCard(ctx, width, height, palette, params.options, outroRatio, outroLines);
  return { phase: 'outro', sPos: sampledIndices.length - 1, origIdx: sampledIndices[sampledIndices.length - 1] };
}

function hasOfflineAudioEnabled(options: BaseVideoExportOptions): boolean {
  return Boolean(
    options.includeSound ||
      options.includeVoiceover ||
      (options.ambientMusic && options.ambientMusic !== 'none'),
  );
}

/**
 * Audio-First timeline & audio track synthesizer.
 * When Voice-Off is enabled: synthesizes all spoken cues FIRST, trims leading/trailing WAV silence,
 * locks every storyboard step (or duel timeline) to the exact real spoken duration, and mixes
 * SFX + 1.0x natural Voice-Off + Ambient Music (with ducking) into one frame-exact 48 kHz AudioBuffer.
 */
async function prepareSyncedTimelineAndAudio(
  params: UniversalRecordParams,
  sampledIndices: number[],
  progressPct: number,
): Promise<{ tl: VideoTimeline; audioBuffer: AudioBuffer | null }> {
  const { totalSteps, options, buildOfflineAudioNotes, buildVoiceoverCues, onProgress } = params;
  let tl = computeVideoTimeline(options, sampledIndices.length);

  if (!hasOfflineAudioEnabled(options)) {
    return { tl, audioBuffer: null };
  }

  let voiceCues: ScheduledVoiceCue[] | undefined;

  if (options.includeVoiceover && buildVoiceoverCues && isTauriDesktopRuntime()) {
    const scriptCues = buildVoiceoverCues(sampledIndices, tl.stepDurMs, tl.mainMs).filter(
      (c) => c.text.trim().length > 0,
    );
    if (scriptCues.length > 0) {
      const hasIntroTitle = Boolean(options.includeIntroOutro && options.title.trim().length > 0);
      const textsToSynth = hasIntroTitle
        ? [options.title.trim(), ...scriptCues.map((c) => c.text)]
        : scriptCues.map((c) => c.text);

      onProgress(
        progressPct,
        `Synthèse Voix-Off Neurale (${(options.lang ?? 'fr').toUpperCase()} · ${textsToSynth.length} séquences)…`,
      );

      try {
        const { algoStudioApi } = await import('../api.ts');
        const wavList = await algoStudioApi.synthesizeVoiceCues({
          cues: textsToSynth,
          lang: options.lang ?? 'fr',
          rate: 1,
          voiceId: options.voiceId ?? 'auto',
          speed: options.voiceSpeed ?? 1.08,
        });

        const measured = await decodeAndMeasureVoiceClips(wavList, 48000);
        const introClip = hasIntroTitle ? measured[0] : null;
        const stepClips = hasIntroTitle ? measured.slice(1) : measured;

        const isExactPerStep =
          scriptCues.length === sampledIndices.length &&
          stepClips.some((c) => c !== null);

        if (isExactPerStep) {
          // Storyboard / step-by-step mode: lock EVERY step to its exact trimmed speech duration!
          const stepDursSec = stepClips.map((clip, i) =>
            clip ? clip.trimmedDurationSec : Math.max(1.4, (scriptCues[i]?.maxDurationSec ?? 2.0)),
          );
          tl = buildVoiceLockedStepTimeline({
            stepSpeechDurationsSec: stepDursSec,
            includeIntroOutro: Boolean(options.includeIntroOutro),
            introSpeechDurationSec: introClip?.trimmedDurationSec,
          });

          voiceCues = [];
          if (introClip && tl.introMs > 0) {
            voiceCues.push({
              timeSec: 0.12,
              wavBase64: '',
              decodedBuffer: introClip.buffer,
              trimStartSec: introClip.trimStartSec,
              trimDurationSec: introClip.trimmedDurationSec,
            });
          }
          const introSec = tl.introMs / 1000;
          stepClips.forEach((clip, i) => {
            if (!clip) return;
            const leadInSec = (tl.stepVoiceWindows?.[i]?.leadInMs ?? 100) / 1000;
            voiceCues!.push({
              timeSec: introSec + tl.stepStartsMs[i] / 1000 + leadInSec,
              wavBase64: '',
              decodedBuffer: clip.buffer,
              trimStartSec: clip.trimStartSec,
              trimDurationSec: clip.trimmedDurationSec,
            });
          });
        } else if (stepClips.some((c) => c !== null)) {
          // Continuous / Duel mode (e.g., 3 narration acts across 120 virtual frames):
          // Auto-expand mainMs so cues play cleanly back-to-back with ZERO overlap and ZERO speedup!
          const introMs = options.includeIntroOutro
            ? introClip
              ? Math.max(1150, Math.round(introClip.trimmedDurationSec * 1000 + 340))
              : 1100
            : 0;
          const finaleMs = options.includeIntroOutro ? 350 : 650;
          const outroMs = options.includeIntroOutro ? 1700 : 0;

          const cueGapSec = 0.35;
          const neededSpokenSec = stepClips.reduce(
            (sum, clip) => sum + (clip ? clip.trimmedDurationSec + cueGapSec : 0),
            0.4,
          );
          const baseMainSec = Math.max(6, (options.targetDurationSec * 1000 - introMs - finaleMs - outroMs) / 1000);
          const finalMainMs = Math.round(Math.max(baseMainSec, neededSpokenSec + 0.5) * 1000);
          const count = Math.max(1, sampledIndices.length);
          const stepDurMs = finalMainMs / count;
          tl = {
            introMs,
            mainMs: finalMainMs,
            finaleMs,
            outroMs,
            totalMs: introMs + finalMainMs + finaleMs + outroMs,
            stepDurMs,
            stepStartsMs: Array.from({ length: count }, (_, i) => i * stepDurMs),
            stepDurationsMs: Array.from({ length: count }, () => stepDurMs),
            voiceLocked: true,
          };

          voiceCues = [];
          if (introClip && tl.introMs > 0) {
            voiceCues.push({
              timeSec: 0.12,
              wavBase64: '',
              decodedBuffer: introClip.buffer,
              trimStartSec: introClip.trimStartSec,
              trimDurationSec: introClip.trimmedDurationSec,
            });
          }

          const introSec = tl.introMs / 1000;
          const mainSec = tl.mainMs / 1000;
          // Place each duel cue at its proportional anchor, guaranteed non-overlapping
          let minNextSec = introSec + 0.15;
          stepClips.forEach((clip, idx) => {
            if (!clip) return;
            const ratio = scriptCues.length > 1 ? idx / scriptCues.length : 0;
            const idealSec = introSec + ratio * Math.max(1, mainSec - clip.trimmedDurationSec - 0.3);
            const startSec = Math.max(minNextSec, idealSec);
            voiceCues!.push({
              timeSec: startSec,
              wavBase64: '',
              decodedBuffer: clip.buffer,
              trimStartSec: clip.trimStartSec,
              trimDurationSec: clip.trimmedDurationSec,
            });
            minNextSec = startSec + clip.trimmedDurationSec + 0.28;
          });
        }
      } catch {
        voiceCues = undefined;
      }
    }
  }

  onProgress(
    progressPct,
    options.ambientMusic && options.ambientMusic !== 'none'
      ? 'Mixage SFX + Voix-Off + Ambiance sonore 48 kHz…'
      : 'Mixage audio WAV 48 kHz synchronisé…',
  );

  const stepTimings: StepTimingSlot[] = tl.stepStartsMs.map((stMs, i) => ({
    startSec: stMs / 1000,
    durationSec: (tl.stepDurationsMs[i] ?? tl.stepDurMs) / 1000,
  }));

  const rawNotes = options.includeSound
    ? buildOfflineAudioNotes
      ? buildOfflineAudioNotes(sampledIndices, tl.stepDurMs, tl.mainMs, stepTimings)
      : collectGenericSceneAudioNotes(sampledIndices, totalSteps, tl.stepDurMs, tl.mainMs)
    : [];
  const shiftedNotes =
    tl.introMs > 0
      ? rawNotes.map((n) => ({ ...n, timeSec: n.timeSec + tl.introMs / 1000 }))
      : rawNotes;

  const totalSec = tl.totalMs / 1000;
  const audioBuffer = await renderScheduledNotesOffline(shiftedNotes, totalSec, options.soundProfile, 48000, {
    ambientStyle: options.ambientMusic ?? 'none',
    voiceCues,
  });

  return { tl, audioBuffer };
}

/**
 * Native Tauri FFmpeg Studio encoder (libx264 CRF 14, -tune animation, full-range pc bt709, AAC 192k).
 * Streams lossless PNG batches over IPC directly into local ffmpeg and saves straight to Downloads.
 */
async function tryRecordUniversalFfmpegStudio(
  params: UniversalRecordParams,
): Promise<RecordedVideoResult | null> {
  const { filePrefix, totalSteps, options, onProgress, previewCanvas, signal } = params;
  if (typeof document === 'undefined' || !isTauriDesktopRuntime()) return null;

  const { algoStudioApi } = await import('../api.ts');
  const st = await algoStudioApi.getFfmpegStatus().catch(() => ({ available: false }));
  if (!st.available) return null;

  const { width, height } = getVideoDimensions(options.format, options.quality);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  const palette = resolveVideoPalette(options.theme, options.customAccent, options.combineSoftwareTheme);
  const sampledIndices = buildSampledStepIndices(totalSteps, options.targetDurationSec);

  // 1. Resolve Audio-First voice-locked timeline & pre-render sample-accurate stereo WAV audio
  const { tl, audioBuffer } = await prepareSyncedTimelineAndAudio(params, sampledIndices, 3);
  const totalSec = tl.totalMs / 1000;
  const totalFrames = Math.max(options.fps * 3, Math.round(totalSec * options.fps));
  const customOutro = params.getOutroSummary?.().filter((s) => s.trim().length > 0);
  const outroLines = customOutro && customOutro.length > 0
    ? customOutro
    : buildDefaultOutroSummary(options, totalSteps);

  const audioWavB64 = audioBuffer ? encodeAudioBufferToWavBase64(audioBuffer) : null;
  const roundedSec = Math.round(totalSec);
  const safeName = `${filePrefix}_${options.format}_${options.quality}_${options.fps}fps_${roundedSec}s_ffmpeg_crf14.mp4`;
  const sessionId = await algoStudioApi.startFfmpegSession({
    width,
    height,
    fps: options.fps,
    crf: 14,
    filename: safeName,
    audio_wav_b64: audioWavB64,
  });

  const previewCtx = previewCanvas ? previewCanvas.getContext('2d') : null;
  const mirrorPreview = () => {
    if (previewCanvas && previewCtx) {
      previewCtx.imageSmoothingEnabled = true;
      previewCtx.imageSmoothingQuality = 'high';
      previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      previewCtx.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);
    }
  };

  const batch: string[] = [];
  const batchSize = 6;

  try {
    for (let f = 0; f < totalFrames; f++) {
      if (signal.aborted) {
        await algoStudioApi.abortFfmpegSession(sessionId).catch(() => {});
        throw new Error('Export vidéo annulé.');
      }

      const elapsedMs = (f / options.fps) * 1000;
      paintComposedTimelineFrame(ctx, width, height, elapsedMs, tl, sampledIndices, params, palette, outroLines);
      batch.push(canvas.toDataURL('image/png'));

      if (batch.length >= batchSize || f === totalFrames - 1) {
        mirrorPreview();
        const toSend = batch.splice(0, batch.length);
        await algoStudioApi.pushFfmpegFrames(sessionId, toSend);
        const pct = Math.max(5, Math.min(94, Math.round(((f + 1) / totalFrames) * 94)));
        onProgress(pct, `FFmpeg x264 CRF 14 · ${width}×${height} @ ${options.fps}fps · Frame ${f + 1}/${totalFrames}…`);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress(96, 'Finalisation & écriture MP4 Fast-Start (FFmpeg)…');
    const fin = await algoStudioApi.finishFfmpegSession(sessionId);
    onProgress(100, `Sauvegardé dans ${fin.output_path}`);
    return {
      blob: new Blob([], { type: 'video/mp4' }),
      filename: fin.filename,
      mimeType: 'video/mp4',
      ext: 'mp4',
      durationSec: Math.round(totalSec * 10) / 10,
      width,
      height,
      engineUsed: 'ffmpeg_studio',
      savedPath: fin.output_path,
    };
  } catch (err) {
    await algoStudioApi.abortFfmpegSession(sessionId).catch(() => {});
    if (signal.aborted) throw err;
    throw err instanceof Error ? err : new Error(String(err));
  }
}

/**
 * Offline frame-exact Master MP4 encoder using WebCodecs VideoEncoder + AudioEncoder + mp4-muxer.
 * Zero dropped frames, exact 30/60/120 FPS CFR, real CBR 16–40 Mbps, crisp keyframe #0, fastStart MP4.
 */
async function tryRecordUniversalWebCodecsMp4(
  params: UniversalRecordParams,
): Promise<RecordedVideoResult | null> {
  const {
    filePrefix,
    totalSteps,
    options,
    onProgress,
    previewCanvas,
    signal,
  } = params;

  if (typeof document === 'undefined' || !detectWebCodecsSupport()) return null;

  const { width, height } = getVideoDimensions(options.format, options.quality);
  const bitrateBps = Math.max(8, Math.min(50, options.bitrateMbps)) * 1_000_000;

  const videoCfg = await pickBestVideoEncoderConfig(width, height, options.fps, bitrateBps);
  if (!videoCfg) return null;

  let audioChoice: { config: AudioEncoderConfig; muxCodec: 'aac' | 'opus' } | null = null;
  if (hasOfflineAudioEnabled(options)) {
    audioChoice = await pickBestAudioEncoderConfig();
    // If sound was explicitly requested but this platform lacks WebCodecs AudioEncoder,
    // gracefully fall back to MediaRecorder so audio is never silently dropped.
    if (!audioChoice) return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  const palette = resolveVideoPalette(options.theme, options.customAccent, options.combineSoftwareTheme);
  const sampledIndices = buildSampledStepIndices(totalSteps, options.targetDurationSec);
  const { tl, audioBuffer: preRenderedAudio } = await prepareSyncedTimelineAndAudio(params, sampledIndices, 3);
  const totalSec = tl.totalMs / 1000;
  const totalFrames = Math.max(options.fps * 3, Math.round(totalSec * options.fps));
  const frameDurUs = 1_000_000 / options.fps;
  const customOutro = params.getOutroSummary?.().filter((s) => s.trim().length > 0);
  const outroLines = customOutro && customOutro.length > 0
    ? customOutro
    : buildDefaultOutroSummary(options, totalSteps);

  const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
      frameRate: options.fps,
    },
    ...(audioChoice
      ? {
          audio: {
            codec: audioChoice.muxCodec,
            numberOfChannels: 2,
            sampleRate: 48000,
          },
        }
      : {}),
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encodeError: Error | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  try {
    videoEncoder.configure(videoCfg);
  } catch {
    videoEncoder.close();
    return null;
  }

  const previewCtx = previewCanvas ? previewCanvas.getContext('2d') : null;
  const mirrorPreview = () => {
    if (previewCanvas && previewCtx) {
      previewCtx.imageSmoothingEnabled = true;
      previewCtx.imageSmoothingQuality = 'high';
      previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      previewCtx.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);
    }
  };

  const previewStride = options.fps >= 120 ? 8 : 4;
  let lastProgressTs = 0;

  try {
    for (let f = 0; f < totalFrames; f++) {
      if (signal.aborted) {
        throw new Error('Export vidéo annulé.');
      }
      if (encodeError) throw encodeError;

      const elapsedMs = (f / options.fps) * 1000;
      paintComposedTimelineFrame(ctx, width, height, elapsedMs, tl, sampledIndices, params, palette, outroLines);

      // Throttle encoder queue to bound VRAM cleanly
      while (videoEncoder.encodeQueueSize > 8) {
        if (signal.aborted) throw new Error('Export vidéo annulé.');
        if (encodeError) throw encodeError;
        await new Promise((r) => setTimeout(r, 4));
      }

      const vf = new VideoFrame(canvas, {
        timestamp: Math.round(f * frameDurUs),
        duration: Math.round(frameDurUs),
      });
      const isKey = f === 0 || f % options.fps === 0;
      try {
        videoEncoder.encode(vf, { keyFrame: isKey });
      } finally {
        vf.close();
      }

      if (f % previewStride === 0 || f === totalFrames - 1) {
        mirrorPreview();
        const now = performance.now();
        if (now - lastProgressTs > 70 || f === totalFrames - 1) {
          lastProgressTs = now;
          const pct = Math.max(2, Math.min(89, Math.round(((f + 1) / totalFrames) * 89)));
          onProgress(
            pct,
            `Master MP4 ${width}×${height} @ ${options.fps}fps (${options.bitrateMbps}M) · Frame ${f + 1}/${totalFrames}…`,
          );
        }
        // Yield briefly to keep UI responsive and Cancel instant
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress(91, 'Finalisation du flux vidéo H.264 Master…');
    await videoEncoder.flush();
    videoEncoder.close();
    if (encodeError) throw encodeError;

    // Sample-accurate Offline Audio encoding (using the voice-locked pre-rendered stereo buffer)
    if (audioChoice && hasOfflineAudioEnabled(options)) {
      if (signal.aborted) throw new Error('Export vidéo annulé.');
      onProgress(94, 'Encodage audio AAC 48 kHz synchronisé…');
      const audioBuffer = preRenderedAudio;

      if (audioBuffer) {
        let audioErr: Error | null = null;
        const audioEncoder = new AudioEncoder({
          output: (chunk, meta) => {
            muxer.addAudioChunk(chunk, meta);
          },
          error: (err) => {
            audioErr = err instanceof Error ? err : new Error(String(err));
          },
        });
        try {
          audioEncoder.configure(audioChoice.config);

          const ch0 = audioBuffer.getChannelData(0);
          const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
          const totalSamples = audioBuffer.length;
          const chunkFrames = 4096;

          for (let offset = 0; offset < totalSamples; offset += chunkFrames) {
            if (signal.aborted) {
              throw new Error('Export vidéo annulé.');
            }
            if (audioErr) {
              throw audioErr;
            }
            const nFrames = Math.min(chunkFrames, totalSamples - offset);
            const planar = new Float32Array(nFrames * 2);
            planar.set(ch0.subarray(offset, offset + nFrames), 0);
            planar.set(ch1.subarray(offset, offset + nFrames), nFrames);

            const ad = new AudioData({
              format: 'f32-planar',
              sampleRate: 48000,
              numberOfFrames: nFrames,
              numberOfChannels: 2,
              timestamp: Math.round((offset / 48000) * 1_000_000),
              data: planar,
            });
            try {
              audioEncoder.encode(ad);
            } finally {
              ad.close();
            }

            while (audioEncoder.encodeQueueSize > 8) {
              if (signal.aborted) throw new Error('Export vidéo annulé.');
              if (audioErr) throw audioErr;
              await new Promise((r) => setTimeout(r, 2));
            }
          }

          await audioEncoder.flush();
          if (audioErr) throw audioErr;
        } finally {
          try {
            if (audioEncoder.state !== 'closed') audioEncoder.close();
          } catch {}
        }
      }
    }

    onProgress(99, 'Assemblage MP4 Fast-Start…');
    muxer.finalize();
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    const safeName = `${filePrefix}_${options.format}_${options.quality}_${options.fps}fps_${Math.round(totalSec)}s_master.mp4`;
    onProgress(100, `Master MP4 prêt (${safeName})`);
    return {
      blob,
      filename: safeName,
      mimeType: 'video/mp4',
      ext: 'mp4',
      durationSec: Math.round(totalSec * 10) / 10,
      width,
      height,
      engineUsed: 'webcodecs_mp4',
    };
  } catch (err) {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {}
    if (signal.aborted) throw err;
    // If encoder errored due to driver quirk, let caller fall back cleanly to MediaRecorder
    return null;
  }
}

/**
 * Fixed realtime MediaRecorder engine (for realtime_mp4 full-range PC H.264, realtime_vp9, or fallback).
 */
function recordUniversalMediaRecorder(
  params: UniversalRecordParams,
  preferredMode: 'realtime_mp4' | 'realtime_vp9',
): Promise<RecordedVideoResult> {
  const {
    filePrefix,
    totalSteps,
    options,
    onStepAudio,
    onFinaleAudio,
    onProgress,
    previewCanvas,
    signal,
  } = params;

  const { width, height } = getVideoDimensions(options.format, options.quality);
  const palette = resolveVideoPalette(options.theme, options.customAccent, options.combineSoftwareTheme);

  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
      reject(new Error('MediaRecorder indisponible dans cet environnement.'));
      return;
    }
    if (totalSteps <= 0) {
      reject(new Error('Aucune étape à enregistrer.'));
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      reject(new Error('Impossible d’initialiser le contexte Canvas 2D.'));
      return;
    }

    const sampledIndices = buildSampledStepIndices(totalSteps, options.targetDurationSec);
    const tl = computeVideoTimeline(options, sampledIndices.length);
    const customOutro = params.getOutroSummary?.().filter((s) => s.trim().length > 0);
    const outroLines = customOutro && customOutro.length > 0
      ? customOutro
      : buildDefaultOutroSummary(options, totalSteps);

    // Paint crisp frame 0 before starting MediaRecorder
    paintComposedTimelineFrame(ctx, width, height, 0, tl, sampledIndices, params, palette, outroLines);

    const videoStream = canvas.captureStream(options.fps);
    let audioHandle: { stream: MediaStream; cleanup: () => void } | null = null;
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    if (options.includeSound) {
      audioHandle = createSortAudioRecordStream();
      if (audioHandle) {
        tracks.push(...audioHandle.stream.getAudioTracks());
      }
    }

    const combinedStream = new MediaStream(tracks);
    const chunks: BlobPart[] = [];
    const bitrateBps = Math.max(8, Math.min(50, options.bitrateMbps)) * 1_000_000;

    // Avoid avc1.640032/avc1.64002a in MediaRecorder (Windows MFT ignores bitrate & uses TV range)
    const codecCandidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> =
      preferredMode === 'realtime_vp9'
        ? [
            { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
            { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
            { mimeType: 'video/webm', ext: 'webm' },
            { mimeType: '', ext: 'webm' },
          ]
        : [
            { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
            { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
            { mimeType: 'video/mp4', ext: 'mp4' },
            { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
            { mimeType: 'video/webm', ext: 'webm' },
            { mimeType: '', ext: 'webm' },
          ];

    let recorder: MediaRecorder | null = null;
    let chosenExt: 'mp4' | 'webm' = 'webm';
    let chosenMime = 'video/webm';

    for (const cand of codecCandidates) {
      if (cand.mimeType && !MediaRecorder.isTypeSupported(cand.mimeType)) continue;
      try {
        const recOpts = {
          ...(cand.mimeType ? { mimeType: cand.mimeType } : {}),
          videoBitsPerSecond: bitrateBps,
          videoBitrateMode: 'constant',
        } as MediaRecorderOptions;
        const rec = new MediaRecorder(combinedStream, recOpts);
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        rec.start(150);
        recorder = rec;
        chosenExt = cand.ext;
        chosenMime = rec.mimeType || cand.mimeType || 'video/webm';
        break;
      } catch {
        // Retry without videoBitrateMode if browser rejects it
        try {
          const rec = new MediaRecorder(combinedStream, {
            ...(cand.mimeType ? { mimeType: cand.mimeType } : {}),
            videoBitsPerSecond: bitrateBps,
          });
          rec.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) chunks.push(ev.data);
          };
          rec.start(150);
          recorder = rec;
          chosenExt = cand.ext;
          chosenMime = rec.mimeType || cand.mimeType || 'video/webm';
          break;
        } catch {}
      }
    }

    if (!recorder) {
      stopSortVictorySweep();
      if (audioHandle) {
        audioHandle.stream.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
        audioHandle.cleanup();
      }
      videoStream.getTracks().forEach((t) => t.stop());
      reject(new Error('Aucun codec MediaRecorder compatible trouvé.'));
      return;
    }

    const activeRecorder = recorder;
    let rafId = 0;
    let timerId = 0;
    let settled = false;

    const onAbort = () => {
      if (settled) return;
      try {
        if (activeRecorder.state !== 'inactive') activeRecorder.stop();
      } catch {}
    };
    signal.addEventListener('abort', onAbort, { once: true });

    const cleanupAll = () => {
      signal.removeEventListener('abort', onAbort);
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) window.clearInterval(timerId);
      stopSortVictorySweep();
      if (audioHandle) {
        audioHandle.stream.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
        audioHandle.cleanup();
      }
      videoStream.getTracks().forEach((t) => t.stop());
    };

    const failOnce = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanupAll();
      try {
        if (activeRecorder.state !== 'inactive') activeRecorder.stop();
      } catch {}
      reject(err);
    };

    const warmupMs = 180;
    const totalMs = tl.totalMs;
    const stepDurMs = tl.stepDurMs;

    activeRecorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanupAll();
      if (signal.aborted) {
        reject(new Error('Export vidéo annulé.'));
        return;
      }
      if (chunks.length === 0) {
        reject(new Error('Aucune donnée vidéo encodée (essayez en 1080p / 60 FPS).'));
        return;
      }
      const blob = new Blob(chunks, { type: chosenMime });
      const safeName = `${filePrefix}_${options.format}_${options.quality}_${options.fps}fps_${options.targetDurationSec}s.${chosenExt}`;
      resolve({
        blob,
        filename: safeName,
        mimeType: blob.type,
        ext: chosenExt,
        durationSec: Math.round((totalMs / 1000) * 10) / 10,
        width,
        height,
        engineUsed: preferredMode,
      });
    };

    activeRecorder.onerror = () => {
      failOnce(new Error('Erreur MediaRecorder lors de l’encodage vidéo.'));
    };

    const previewCtx = previewCanvas ? previewCanvas.getContext('2d') : null;
    const mirrorPreview = () => {
      if (previewCanvas && previewCtx) {
        previewCtx.imageSmoothingEnabled = true;
        previewCtx.imageSmoothingQuality = 'high';
        previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
        previewCtx.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);
      }
    };

    const startTime = performance.now();
    let lastSoundSampledIdx = -1;
    let finaleTriggered = false;
    let lastProgressReport = 0;

    const renderTick = () => {
      try {
        if (settled) return;
        if (signal.aborted) {
          if (activeRecorder.state !== 'inactive') activeRecorder.stop();
          return;
        }

        const rawElapsed = Math.max(0, performance.now() - startTime);
        if (rawElapsed < warmupMs) {
          paintComposedTimelineFrame(ctx, width, height, 0, tl, sampledIndices, params, palette, outroLines);
          mirrorPreview();
          if (options.fps <= 60) rafId = requestAnimationFrame(renderTick);
          return;
        }

        const elapsed = rawElapsed - warmupMs;

        if (elapsed >= totalMs) {
          paintComposedTimelineFrame(ctx, width, height, totalMs, tl, sampledIndices, params, palette, outroLines);
          mirrorPreview();
          onProgress(100, 'Finalisation du fichier vidéo…');
          if (activeRecorder.state !== 'inactive') activeRecorder.stop();
          return;
        }

        const frameState = paintComposedTimelineFrame(
          ctx,
          width,
          height,
          elapsed,
          tl,
          sampledIndices,
          params,
          palette,
          outroLines,
        );
        mirrorPreview();

        if (frameState.phase === 'main') {
          if (options.includeSound && onStepAudio && frameState.sPos !== lastSoundSampledIdx && frameState.origIdx > 0) {
            lastSoundSampledIdx = frameState.sPos;
            onStepAudio(frameState.origIdx, stepDurMs);
          }
          if (elapsed - lastProgressReport > 90) {
            lastProgressReport = elapsed;
            const pct = Math.max(2, Math.min(92, Math.round((elapsed / totalMs) * 100)));
            onProgress(
              pct,
              `Enregistrement ${width}×${height} @ ${options.fps}fps · Étape ${frameState.origIdx + 1}/${totalSteps} (${(elapsed / 1000).toFixed(1)}s)…`,
            );
          }
        } else if (frameState.phase === 'finale') {
          if (options.includeSound && onFinaleAudio && !finaleTriggered) {
            finaleTriggered = true;
            onFinaleAudio();
          }
          if (elapsed - lastProgressReport > 90) {
            lastProgressReport = elapsed;
            const pct = Math.max(92, Math.min(96, Math.round((elapsed / totalMs) * 100)));
            onProgress(pct, 'Finalisation & balayage final…');
          }
        } else if (elapsed - lastProgressReport > 90) {
          lastProgressReport = elapsed;
          const pct = Math.max(2, Math.min(99, Math.round((elapsed / totalMs) * 100)));
          onProgress(pct, frameState.phase === 'intro' ? 'Titre d’ouverture…' : 'Fiche récapitulative finale…');
        }

        if (options.fps <= 60) {
          rafId = requestAnimationFrame(renderTick);
        }
      } catch (err) {
        failOnce(err instanceof Error ? err : new Error(String(err)));
      }
    };

    if (options.fps >= 120) {
      timerId = window.setInterval(renderTick, Math.round(1000 / 120));
      renderTick();
    } else {
      rafId = requestAnimationFrame(renderTick);
    }
  });
}

export async function recordUniversalSceneVideo(
  params: UniversalRecordParams,
): Promise<RecordedVideoResult> {
  const mode: VideoEncodeMode =
    params.options.encodeMode ?? (detectWebCodecsSupport() ? 'webcodecs_mp4' : 'realtime_mp4');

  if (mode === 'ffmpeg_studio') {
    const ffRes = await tryRecordUniversalFfmpegStudio(params);
    if (ffRes) return ffRes;
    if (params.signal.aborted) throw new Error('Export vidéo annulé.');
    params.onProgress(2, 'FFmpeg indisponible — bascule sur Master MP4 WebCodecs…');
    const masterRes = await tryRecordUniversalWebCodecsMp4(params);
    if (masterRes) return masterRes;
    return recordUniversalMediaRecorder(params, 'realtime_mp4');
  }

  if (mode === 'webcodecs_mp4') {
    const masterRes = await tryRecordUniversalWebCodecsMp4(params);
    if (masterRes) return masterRes;
    if (params.signal.aborted) throw new Error('Export vidéo annulé.');
    params.onProgress(2, 'Bascule automatique sur MP4 Plein Contraste…');
    return recordUniversalMediaRecorder(params, 'realtime_mp4');
  }

  return recordUniversalMediaRecorder(params, mode);
}

/**
 * Convenience Sorting video recorder built directly on top of recordUniversalSceneVideo.
 */
export function recordSortVideo(params: {
  algo: UnifiedSortAlgo;
  steps: SortStep[];
  trackedFrames: TrackedBarFrame[];
  codeLines: string[];
  options: SortVideoExportOptions;
  outroSummary?: string[];
  onProgress: (pct: number, statusLabel: string) => void;
  previewCanvas?: HTMLCanvasElement | null;
  signal: AbortSignal;
}): Promise<RecordedVideoResult> {
  const { algo, steps, trackedFrames, codeLines, options, outroSummary, onProgress, previewCanvas, signal } = params;
  const baseArr = steps[0]?.array ?? [];
  const minVal = baseArr.length > 0 ? Math.min(...baseArr) : 0;
  const maxVal = baseArr.length > 0 ? Math.max(...baseArr) : 1;
  const maxAbs = Math.max(1, ...baseArr.map((v) => Math.abs(v)));

  return recordUniversalSceneVideo({
    filePrefix: `sort_${algo}`,
    totalSteps: steps.length,
    options,
    getOutroSummary: () => {
      if (outroSummary && outroSummary.length > 0) return outroSummary;
      const last = steps[steps.length - 1];
      return [
        `Résultat : Tableau trié (${baseArr.length} éléments · ${minVal} → ${maxVal})`,
        `Opérations : ${last?.comparisons ?? 0} comparaisons · ${last?.writes ?? 0} écritures`,
        `Étapes : ${steps.length} mouvements tracés`,
        'Vérification : Ordre croissant garanti ✓',
      ];
    },
    renderFrame: (ctx, w, h, stepIdx, subProgress, finaleRatio) => {
      const st = steps[stepIdx];
      const litUpTo = finaleRatio >= 0 ? Math.floor(finaleRatio * st.array.length) : -1;
      drawSortVideoFrame(ctx, w, h, {
        algo,
        step: st,
        trackedFrame: trackedFrames[stepIdx],
        codeLines,
        maxAbs,
        stepIdx,
        totalSteps: steps.length,
        subProgress,
        victoryHighlightUpTo: litUpTo,
        options,
      });
    },
    onStepAudio: (stepIdx, stepDurMs) => {
      const st = steps[stepIdx];
      if (st.action.toLowerCase() !== 'terminé') {
        playSortStepSound(
          st,
          minVal,
          maxVal,
          options.soundProfile,
          0.85,
          stepDurMs,
          trackedFrames[stepIdx]?.transfers.map((t) => t.value),
        );
      }
    },
    onFinaleAudio: () => {
      const last = steps[steps.length - 1];
      if (last) playSortVictorySweep(last.array, minVal, maxVal, options.soundProfile, 0.88);
    },
    buildOfflineAudioNotes: (sampledIndices, stepDurMs, sortDurationMs) => {
      const notes: ScheduledAudioNote[] = [];
      for (let s = 1; s < sampledIndices.length; s++) {
        const origIdx = sampledIndices[s];
        const st = steps[origIdx];
        if (!st) continue;
        notes.push(
          ...collectSortStepAudioNotes(
            st,
            (s * stepDurMs) / 1000,
            minVal,
            maxVal,
            stepDurMs,
            trackedFrames[origIdx]?.transfers.map((t) => t.value),
          ),
        );
      }
      const last = steps[steps.length - 1];
      if (last) {
        notes.push(...collectSortVictoryAudioNotes(last.array, sortDurationMs / 1000, minVal, maxVal));
      }
      return notes;
    },
    onProgress,
    previewCanvas,
    signal,
  });
}
