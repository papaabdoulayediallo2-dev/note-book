import { isTauriDesktopRuntime } from './algoVideoExporter.ts';

export interface PiperVoiceInfo {
  id: string;
  name: string;
  lang: 'fr' | 'en' | string;
  locale: string;
  gender: 'female' | 'male' | 'neutral' | string;
  quality: 'high' | 'medium' | 'low' | 'custom' | string;
  size_mb: number;
  description: string;
  recommended: boolean;
  installed: boolean;
  custom: boolean;
}

export interface PiperTtsStatus {
  engine_installed: boolean;
  engine_path: string | null;
  voices_dir: string;
  voices: PiperVoiceInfo[];
  installed_count: number;
}

export interface VoiceSelectionPrefs {
  frVoiceId: string;
  enVoiceId: string;
  speed: number;
}

const VOICE_PREFS_KEY = 'cryptinel.algoStudio.piperVoicePrefs.v1';

const DEFAULT_PREFS: VoiceSelectionPrefs = {
  frVoiceId: 'auto',
  enVoiceId: 'auto',
  speed: 1.08,
};

export function loadVoiceSelectionPrefs(): VoiceSelectionPrefs {
  try {
    if (typeof window === 'undefined') return DEFAULT_PREFS;
    const raw = window.localStorage.getItem(VOICE_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<VoiceSelectionPrefs>;
    return {
      frVoiceId: typeof parsed.frVoiceId === 'string' && parsed.frVoiceId ? parsed.frVoiceId : 'auto',
      enVoiceId: typeof parsed.enVoiceId === 'string' && parsed.enVoiceId ? parsed.enVoiceId : 'auto',
      speed:
        typeof parsed.speed === 'number' && Number.isFinite(parsed.speed)
          ? Math.max(0.75, Math.min(1.45, parsed.speed))
          : 1.08,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveVoiceSelectionPrefs(prefs: VoiceSelectionPrefs): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify(prefs));
    }
  } catch {}
}

export function resolveVoiceIdForLang(prefs: VoiceSelectionPrefs, lang: 'fr' | 'en'): string {
  return lang === 'en' ? prefs.enVoiceId : prefs.frVoiceId;
}

export async function fetchPiperTtsStatus(): Promise<PiperTtsStatus | null> {
  if (!isTauriDesktopRuntime()) return null;
  try {
    const { algoStudioApi } = await import('../api.ts');
    return await algoStudioApi.getPiperStatus();
  } catch {
    return null;
  }
}

export async function installPiperEngine(): Promise<PiperTtsStatus> {
  const { algoStudioApi } = await import('../api.ts');
  return algoStudioApi.installPiperEngine();
}

export async function downloadPiperVoice(voiceId: string): Promise<PiperTtsStatus> {
  const { algoStudioApi } = await import('../api.ts');
  return algoStudioApi.downloadPiperVoice(voiceId);
}

export async function deletePiperVoice(voiceId: string): Promise<PiperTtsStatus> {
  const { algoStudioApi } = await import('../api.ts');
  return algoStudioApi.deletePiperVoice(voiceId);
}

export async function previewPiperVoice(
  voiceId: string,
  sampleText?: string,
  speed = 1.08,
): Promise<string> {
  const { algoStudioApi } = await import('../api.ts');
  return algoStudioApi.previewPiperVoice(voiceId, sampleText?.trim() || null, speed);
}
