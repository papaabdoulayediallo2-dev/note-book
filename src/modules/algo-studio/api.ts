import { isTauriRuntime, invokeCmd, type TauriCommandName } from '../../api/client.ts';
import type { PiperTtsStatus } from './mediaVideo/algoPiperVoiceClient.ts';

/** Typed command surface for optional `algo-studio` native helpers. */
export type AlgoStudioCommand =
  | 'algo_get_studio_mode'
  | 'algo_set_studio_mode'
  | 'algo_video_ffmpeg_abort'
  | 'algo_video_ffmpeg_finish'
  | 'algo_video_ffmpeg_install'
  | 'algo_video_ffmpeg_push_frames'
  | 'algo_video_ffmpeg_start'
  | 'algo_video_ffmpeg_status'
  | 'algo_video_tts_synthesize_cues'
  | 'piper_tts_delete_voice'
  | 'piper_tts_download_voice'
  | 'piper_tts_get_status'
  | 'piper_tts_install_engine'
  | 'piper_tts_preview_voice'
  | 'run_ai_text_action';

export function algoStudioCall<T = unknown>(
  command: AlgoStudioCommand & TauriCommandName,
  args?: object,
): Promise<T> {
  if (!isTauriRuntime()) {
    return Promise.reject(new Error('Commande native optionnelle non disponible en mode Web.'));
  }
  return invokeCmd<T>(command, args);
}

export interface FfmpegStartRequest {
  width: number;
  height: number;
  fps: number;
  crf: number;
  filename: string;
  audio_wav_b64: string | null;
}

export interface FfmpegFinishResult {
  output_path: string;
  filename: string;
  size_bytes: number;
}

export const algoStudioApi = {
  getFfmpegStatus: async (): Promise<{
    available: boolean;
    path?: string;
    version?: string;
    managed_installed?: boolean;
  }> => {
    try {
      return await algoStudioCall<{
        available: boolean;
        path?: string;
        version?: string;
        managed_installed?: boolean;
      }>('algo_video_ffmpeg_status');
    } catch {
      return { available: false };
    }
  },
  installFfmpeg: () =>
    algoStudioCall<{
      available: boolean;
      path?: string;
      version?: string;
      managed_installed?: boolean;
    }>('algo_video_ffmpeg_install'),
  startFfmpegSession: (req: FfmpegStartRequest) =>
    algoStudioCall<string>('algo_video_ffmpeg_start', { req }),
  pushFfmpegFrames: (sessionId: string, pngFramesB64: string[]) =>
    algoStudioCall<void>('algo_video_ffmpeg_push_frames', { sessionId, pngFramesB64 }),
  finishFfmpegSession: (sessionId: string) =>
    algoStudioCall<FfmpegFinishResult>('algo_video_ffmpeg_finish', { sessionId }),
  abortFfmpegSession: (sessionId: string) =>
    algoStudioCall<void>('algo_video_ffmpeg_abort', { sessionId }),
  synthesizeVoiceCues: (params: {
    cues: string[];
    lang: string;
    rate: number;
    voiceId: string;
    speed: number;
  }) => algoStudioCall<string[]>('algo_video_tts_synthesize_cues', params),
  getPiperStatus: async (): Promise<PiperTtsStatus> => {
    try {
      return await algoStudioCall<PiperTtsStatus>('piper_tts_get_status');
    } catch {
      return {
        engine_installed: false,
        engine_path: null,
        voices_dir: '',
        voices: [],
        installed_count: 0,
      };
    }
  },
  installPiperEngine: () => algoStudioCall<PiperTtsStatus>('piper_tts_install_engine'),
  downloadPiperVoice: (voiceId: string) =>
    algoStudioCall<PiperTtsStatus>('piper_tts_download_voice', { voiceId }),
  deletePiperVoice: (voiceId: string) =>
    algoStudioCall<PiperTtsStatus>('piper_tts_delete_voice', { voiceId }),
  previewPiperVoice: (voiceId: string, sampleText: string | null, speed: number) =>
    algoStudioCall<string>('piper_tts_preview_voice', { voiceId, sampleText, speed }),
  runAiTextAction: (params: { action: string; text: string; customPrompt: string }) =>
    algoStudioCall<{ result_text: string; provider: string; model: string }>(
      'run_ai_text_action',
      params,
    ),
};
