import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Copy,
  Download,
  Film,
  Loader2,
  Mic,
  Music,
  Palette,
  RotateCcw,
  Sparkles,
  Square,
  Subtitles,
  Table2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  downloadPiperVoice,
  fetchPiperTtsStatus,
  loadVoiceSelectionPrefs,
  type PiperTtsStatus,
  resolveVoiceIdForLang,
  saveVoiceSelectionPrefs,
  type VoiceSelectionPrefs,
} from '../mediaVideo/algoPiperVoiceClient';
import {
  AMBIENT_MUSIC_LABELS,
  type AmbientMusicStyle,
  type ScheduledAudioNote,
  type SortSoundProfile,
} from '../mediaVideo/algoSortAudio';
import {
  playGenericStepChime,
  playGenericVictoryChime,
} from '../mediaVideo/algoUniversalVideoRenderers';
import {
  type BaseVideoExportOptions,
  buildDefaultOutroSummary,
  detectSupportedVideoMime,
  detectTauriFfmpegStudio,
  detectWebCodecsSupport,
  drawVideoIntroCard,
  drawVideoOutroCard,
  getActiveNotesThemeCssVars,
  getVideoDimensions,
  installTauriFfmpegStudio,
  recordUniversalSceneVideo,
  resolveVideoPalette,
  type StepTimingSlot,
  VIDEO_DURATIONS,
  VIDEO_FORMATS,
  VIDEO_QUALITIES,
  VIDEO_THEMES,
  type VideoEncodeMode,
  type VideoFormatId,
  type VideoFps,
  type VideoPalette,
  type VideoQualityId,
  type VideoThemeId,
  type VoiceoverScriptCue,
} from '../mediaVideo/algoVideoExporter';
import '../algoThemeAdapt.css';

export interface SocialCopyPayload {
  title: string;
  hooks: string[];
  description: string;
  hashtags: string[];
  fullCopy: string;
}

export interface UniversalVideoExportModalProps {
  open: boolean;
  onClose: () => void;
  filePrefix: string;
  defaultTitle: string;
  defaultSubtitle: string;
  defaultDurationSec?: number;
  totalSteps: number;
  outroSummary?: string[];
  lang?: 'fr' | 'en';
  introTag?: string;
  supportsAnimatedTable?: boolean;
  beforeRecord?: () => Promise<void>;
  renderFrame: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    stepIdx: number,
    subProgress: number,
    finaleRatio: number,
    palette: VideoPalette,
    options: BaseVideoExportOptions,
    speechProgress?: number,
  ) => void;
  onStepAudio?: (stepIdx: number, stepDurMs: number, profile: SortSoundProfile) => void;
  onFinaleAudio?: (profile: SortSoundProfile) => void;
  buildOfflineAudioNotes?: (
    sampledIndices: number[],
    stepDurMs: number,
    mainDurationMs: number,
    stepTimings?: StepTimingSlot[],
  ) => ScheduledAudioNote[];
  buildVoiceoverCues?: (
    sampledIndices: number[],
    stepDurMs: number,
    mainDurationMs: number,
  ) => VoiceoverScriptCue[];
  socialCopy?: SocialCopyPayload;
}

const BITRATE_PRESETS = [10, 18, 28, 40] as const;

export const UniversalVideoExportModal: React.FC<UniversalVideoExportModalProps> = ({
  open,
  onClose,
  filePrefix,
  defaultTitle,
  defaultSubtitle,
  defaultDurationSec,
  totalSteps,
  outroSummary,
  lang,
  introTag,
  supportsAnimatedTable = false,
  beforeRecord,
  renderFrame,
  onStepAudio,
  onFinaleAudio,
  buildOfflineAudioNotes,
  buildVoiceoverCues,
  socialCopy,
}) => {
  const [previewPhase, setPreviewPhase] = useState<'main' | 'intro' | 'outro'>('main');
  const hasWebCodecs = useMemo(() => detectWebCodecsSupport(), []);
  const [hasFfmpegNative, setHasFfmpegNative] = useState<boolean>(false);
  const [installingFfmpeg, setInstallingFfmpeg] = useState<boolean>(false);
  const [ffmpegInstallMsg, setFfmpegInstallMsg] = useState<string | null>(null);
  const [encodeMode, setEncodeMode] = useState<VideoEncodeMode>(() =>
    detectWebCodecsSupport() ? 'webcodecs_mp4' : 'realtime_mp4',
  );
  const [includeIntroOutro, setIncludeIntroOutro] = useState<boolean>(true);
  const [includeCallouts, setIncludeCallouts] = useState<boolean>(true);
  const [includeAnimatedTable, setIncludeAnimatedTable] = useState<boolean>(true);
  const [includeSubtitles, setIncludeSubtitles] = useState<boolean>(true);
  const [includeVoiceover, setIncludeVoiceover] = useState<boolean>(false);
  const [ambientMusic, setAmbientMusic] = useState<AmbientMusicStyle>('none');
  const [voicePrefs, setVoicePrefs] = useState<VoiceSelectionPrefs>(() => loadVoiceSelectionPrefs());
  const [piperStatus, setPiperStatus] = useState<PiperTtsStatus | null>(null);
  const [quickInstallingVoice, setQuickInstallingVoice] = useState<boolean>(false);
  const [copiedSocial, setCopiedSocial] = useState<boolean>(false);
  const [format, setFormat] = useState<VideoFormatId>('reels_9_16');
  const [quality, setQuality] = useState<VideoQualityId>('qhd_1440');
  const [fps, setFps] = useState<VideoFps>(60);
  const [bitrateMbps, setBitrateMbps] = useState<number>(28);
  const [targetDurationSec, setTargetDurationSec] = useState<number>(defaultDurationSec ?? 20);
  const [theme, setTheme] = useState<VideoThemeId>('notebook_sync');
  const [customAccent, setCustomAccent] = useState<string>('');
  const [combineSoftwareTheme, setCombineSoftwareTheme] = useState<boolean>(false);
  const [includeSound, setIncludeSound] = useState<boolean>(true);
  const [soundProfile, setSoundProfile] = useState<SortSoundProfile>('classic');
  const [title, setTitle] = useState<string>(defaultTitle);
  const [watermark, setWatermark] = useState<string>('Note-Book');

  const [recording, setRecording] = useState<boolean>(false);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [statusLabel, setStatusLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneInfo, setDoneInfo] = useState<{ filename: string; sizeKb: number; url: string; savedPath?: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    detectTauriFfmpegStudio().then((r) => setHasFfmpegNative(r.available));
    setVoicePrefs(loadVoiceSelectionPrefs());
    fetchPiperTtsStatus().then((st) => setPiperStatus(st));
  }, [open]);

  const activeLang: 'fr' | 'en' = lang === 'en' ? 'en' : 'fr';
  const activeVoiceId = resolveVoiceIdForLang(voicePrefs, activeLang);
  const installedVoicesForLang = useMemo(
    () => (piperStatus?.voices ?? []).filter((v) => v.installed && v.lang === activeLang),
    [piperStatus, activeLang],
  );

  const handleModalVoiceChange = (nextId: string) => {
    const nextPrefs: VoiceSelectionPrefs =
      activeLang === 'en' ? { ...voicePrefs, enVoiceId: nextId } : { ...voicePrefs, frVoiceId: nextId };
    setVoicePrefs(nextPrefs);
    saveVoiceSelectionPrefs(nextPrefs);
  };

  const handleModalSpeedChange = (nextSpeed: number) => {
    const nextPrefs = { ...voicePrefs, speed: nextSpeed };
    setVoicePrefs(nextPrefs);
    saveVoiceSelectionPrefs(nextPrefs);
  };

  const handleQuickInstallRecommendedVoice = async () => {
    if (quickInstallingVoice) return;
    const recId = activeLang === 'en' ? 'en_US-ryan-high' : 'fr_FR-siwis-medium';
    setQuickInstallingVoice(true);
    setErrorMsg(null);
    try {
      const nextSt = await downloadPiperVoice(recId);
      setPiperStatus(nextSt);
      handleModalVoiceChange(recId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setQuickInstallingVoice(false);
    }
  };

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const codecInfo = useMemo(() => detectSupportedVideoMime(encodeMode), [encodeMode]);
  const dims = useMemo(() => getVideoDimensions(format, quality), [format, quality]);

  useEffect(() => {
    setTitle(defaultTitle);
    if (defaultDurationSec) setTargetDurationSec(defaultDurationSec);
    setDoneInfo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setErrorMsg(null);
  }, [defaultTitle, defaultDurationSec, open]);

  useEffect(() => {
    return () => {
      if (doneInfo?.url) URL.revokeObjectURL(doneInfo.url);
    };
  }, [doneInfo?.url]);

  const options: BaseVideoExportOptions = useMemo(
    () => ({
      format,
      quality,
      fps,
      bitrateMbps,
      encodeMode,
      includeIntroOutro,
      includeCallouts,
      includeAnimatedTable: supportsAnimatedTable ? includeAnimatedTable : false,
      includeSubtitles,
      includeVoiceover,
      voiceId: activeVoiceId,
      voiceSpeed: voicePrefs.speed,
      ambientMusic,
      targetDurationSec: Math.max(5, Math.min(120, Math.round(targetDurationSec) || 15)),
      theme,
      customAccent: customAccent || undefined,
      combineSoftwareTheme,
      includeSound,
      soundProfile,
      title: title || defaultTitle,
      subtitle: defaultSubtitle,
      watermark,
      lang,
      introTag,
    }),
    [
      format,
      quality,
      fps,
      bitrateMbps,
      encodeMode,
      includeIntroOutro,
      includeCallouts,
      supportsAnimatedTable,
      includeAnimatedTable,
      includeSubtitles,
      includeVoiceover,
      activeVoiceId,
      voicePrefs.speed,
      ambientMusic,
      targetDurationSec,
      theme,
      customAccent,
      combineSoftwareTheme,
      includeSound,
      soundProfile,
      title,
      defaultTitle,
      defaultSubtitle,
      watermark,
      lang,
      introTag,
    ],
  );

  // Instant live preview whenever any setting changes (paused while recording so live mirror takes over)
  useEffect(() => {
    if (!open || recording || totalSteps <= 0) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const base = VIDEO_FORMATS[format];
    const pw = Math.round(base.width * 0.5);
    const ph = Math.round(base.height * 0.5);
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = resolveVideoPalette(options.theme, options.customAccent, options.combineSoftwareTheme);
    if (previewPhase === 'intro') {
      drawVideoIntroCard(ctx, pw, ph, palette, options, 1);
    } else if (previewPhase === 'outro') {
      const lines =
        outroSummary && outroSummary.length > 0
          ? outroSummary
          : buildDefaultOutroSummary(options, totalSteps);
      drawVideoOutroCard(ctx, pw, ph, palette, options, 1, lines);
    } else {
      const previewIdx = Math.min(totalSteps - 1, Math.max(0, Math.floor(totalSteps * 0.55)));
      renderFrame(ctx, pw, ph, previewIdx, 0.5, -1, palette, options);
    }
  }, [open, recording, format, options, totalSteps, renderFrame, previewPhase, outroSummary]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!open) return null;

  const handleSelectQuality = (q: VideoQualityId) => {
    setQuality(q);
    setBitrateMbps(VIDEO_QUALITIES[q].defaultBitrateMbps);
  };

  const handleStartRecord = async () => {
    if (recording || totalSteps <= 0) return;
    setRecording(true);
    setErrorMsg(null);
    setDoneInfo(null);
    setProgressPct(1);
    setStatusLabel(`Initialisation ${dims.width}×${dims.height} @ ${fps} FPS…`);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      if (doneInfo?.url) URL.revokeObjectURL(doneInfo.url);
      if (beforeRecord) {
        setStatusLabel('Préchargement des icônes 3D / Logos HD…');
        await beforeRecord();
      }
      const res = await recordUniversalSceneVideo({
        filePrefix,
        totalSteps,
        options,
        getOutroSummary: outroSummary && outroSummary.length > 0 ? () => outroSummary : undefined,
        renderFrame: (ctx, w, h, stepIdx, subProgress, finaleRatio, palette, speechProgress) => {
          renderFrame(ctx, w, h, stepIdx, subProgress, finaleRatio, palette, options, speechProgress);
        },
        onStepAudio: (stepIdx, stepDurMs) => {
          if (onStepAudio) {
            onStepAudio(stepIdx, stepDurMs, options.soundProfile);
          } else {
            playGenericStepChime(stepIdx, totalSteps, options.soundProfile, stepDurMs);
          }
        },
        onFinaleAudio: () => {
          if (onFinaleAudio) {
            onFinaleAudio(options.soundProfile);
          } else {
            playGenericVictoryChime(options.soundProfile);
          }
        },
        buildOfflineAudioNotes,
        buildVoiceoverCues,
        previewCanvas: previewCanvasRef.current,
        onProgress: (pct, lbl) => {
          setProgressPct(pct);
          setStatusLabel(lbl);
        },
        signal: ctrl.signal,
      });

      if (res.savedPath) {
        setDoneInfo({
          filename: res.filename,
          sizeKb: 0,
          url: '',
          savedPath: res.savedPath,
        });
        setStatusLabel(`Sauvegardé en FFmpeg x264 CRF 14 (${res.savedPath})`);
      } else {
        const url = URL.createObjectURL(res.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = res.filename;
        a.click();

        setDoneInfo({
          filename: res.filename,
          sizeKb: Math.round(res.blob.size / 1024),
          url,
        });
        setStatusLabel(`Vidéo exportée (${res.filename})`);
      }
    } catch (err) {
      if (!ctrl.signal.aborted) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      } else {
        setStatusLabel('Enregistrement annulé.');
      }
    } finally {
      setRecording(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setRecording(false);
  };

  const activePalette = resolveVideoPalette(theme, customAccent || undefined, combineSoftwareTheme);
  const { isLight: modalIsLight, cssVars: modalCssVars } = getActiveNotesThemeCssVars();

  const modalContent = (
    <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div
        data-algo-studio-root="1"
        data-algo-light={modalIsLight ? '1' : '0'}
        style={modalCssVars as React.CSSProperties}
        className="w-full max-w-6xl rounded-2xl bg-slate-950 border border-white/15 shadow-2xl overflow-hidden text-xs"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-900 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Film className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white text-sm">
              Studio Export Vidéo HD / 2K / 4K — Universel
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 font-mono text-[10px] text-blue-300">
              {dims.width}×{dims.height} · {fps} FPS · {bitrateMbps} Mbps
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 font-mono text-[10px] text-slate-300">
              {codecInfo.label}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (recording) handleCancel();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5 max-h-[84vh] overflow-y-auto">
          {/* Left Controls */}
          <div className="space-y-4">
            {/* 1. Format */}
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-300">1. Format vidéo (Téléphone &amp; Réseaux)</div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[10.5px]">
                {(Object.keys(VIDEO_FORMATS) as VideoFormatId[]).map((fid) => {
                  const sp = VIDEO_FORMATS[fid];
                  const active = format === fid;
                  const fDims = getVideoDimensions(fid, quality);
                  return (
                    <button
                      key={fid}
                      type="button"
                      disabled={recording}
                      onClick={() => setFormat(fid)}
                      className={`p-2 rounded-lg border text-left cursor-pointer ${
                        active
                          ? 'bg-[#e5484d]/20 border-[#e5484d] text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="font-bold">{sp.label.split('—')[0].trim()}</div>
                      <div className="text-[9.5px] text-slate-400 mt-0.5">
                        {sp.label.split('—')[1]?.trim()} · {fDims.width}×{fDims.height}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Sharpness (Engine + Resolution + FPS + Bitrate) */}
            <div className="p-3 rounded-xl bg-slate-900 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#e5484d]" />
                  2. Moteur &amp; Netteté (Master MP4 · 2K/4K · 60/120 FPS)
                </span>
                <span className="font-mono text-[10px] text-blue-300">0 image perdue</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                {(
                  [
                    ['ffmpeg_studio', 'FFmpeg x264 CRF14', !hasFfmpegNative],
                    ['webcodecs_mp4', 'Master MP4', !hasWebCodecs],
                    ['realtime_mp4', 'MP4 Direct PC', false],
                    ['realtime_vp9', 'WebM VP9', false],
                  ] as const
                ).map(([mid, mlbl, dis]) => (
                  <button
                    key={mid}
                    type="button"
                    disabled={recording || dis}
                    onClick={() => setEncodeMode(mid)}
                    title={mid === 'ffmpeg_studio' && !hasFfmpegNative ? 'Téléchargez FFmpeg ci-dessous en 1 clic pour activer CRF 14' : mlbl}
                    className={`px-2 py-1.5 rounded-lg border font-bold cursor-pointer disabled:opacity-35 ${
                      encodeMode === mid
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-950 border-white/10 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {mlbl}
                  </button>
                ))}
              </div>
              {!hasFfmpegNative && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/10 font-mono text-[10px]">
                  <span className="text-slate-300">
                    {ffmpegInstallMsg || 'FFmpeg absent — téléchargez-le en 1 clic pour l’export x264 CRF 14.'}
                  </span>
                  <button
                    type="button"
                    data-install-ffmpeg-btn="1"
                    disabled={recording || installingFfmpeg}
                    onClick={async () => {
                      setInstallingFfmpeg(true);
                      setFfmpegInstallMsg('Téléchargement et extraction FFmpeg en cours…');
                      const res = await installTauriFfmpegStudio();
                      setInstallingFfmpeg(false);
                      if (res.available) {
                        setHasFfmpegNative(true);
                        setEncodeMode('ffmpeg_studio');
                        setFfmpegInstallMsg(res.version ? `FFmpeg installé : ${res.version}` : 'FFmpeg installé !');
                      } else {
                        setFfmpegInstallMsg(res.error || 'Échec du téléchargement FFmpeg.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {installingFfmpeg ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                    {installingFfmpeg ? 'Installation…' : 'Télécharger FFmpeg'}
                  </button>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <button
                  type="button"
                  disabled={recording}
                  onClick={() => setIncludeIntroOutro((v) => !v)}
                  className={`px-2 py-1 rounded border font-semibold cursor-pointer ${
                    includeIntroOutro ? 'bg-[#e5484d]/20 border-[#e5484d]/60 text-[#ff8a8a]' : 'bg-slate-950 border-white/10 text-slate-400'
                  }`}
                >
                  Intro + Fiche fin : {includeIntroOutro ? 'OUI' : 'NON'}
                </button>
                <button
                  type="button"
                  disabled={recording}
                  onClick={() => setIncludeCallouts((v) => !v)}
                  className={`px-2 py-1 rounded border font-semibold cursor-pointer ${
                    includeCallouts ? 'bg-[#e5484d]/20 border-[#e5484d]/60 text-[#ff8a8a]' : 'bg-slate-950 border-white/10 text-slate-400'
                  }`}
                >
                  Bulles clés : {includeCallouts ? 'OUI' : 'NON'}
                </button>
                {supportsAnimatedTable && (
                  <button
                    type="button"
                    disabled={recording}
                    onClick={() => setIncludeAnimatedTable((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold cursor-pointer ${
                      includeAnimatedTable
                        ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                        : 'bg-slate-950 border-white/10 text-slate-400'
                    }`}
                    title="Affiche le tableau d'itérations animé en bas de la vidéo qui se remplit ligne par ligne"
                  >
                    <Table2 className="w-3 h-3" />
                    Tableau animé : {includeAnimatedTable ? 'OUI' : 'NON'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={recording}
                  onClick={() => setIncludeSubtitles((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold cursor-pointer ${
                    includeSubtitles ? 'bg-blue-600/25 border-blue-500/70 text-blue-200' : 'bg-slate-950 border-white/10 text-slate-400'
                  }`}
                >
                  <Subtitles className="w-3 h-3" />
                  Sous-titres Karaoké : {includeSubtitles ? 'OUI' : 'NON'}
                </button>
                {buildVoiceoverCues && (
                  <button
                    type="button"
                    disabled={recording}
                    onClick={() =>
                      setIncludeVoiceover((prev) => {
                        const next = !prev;
                        if (next && (encodeMode === 'realtime_mp4' || encodeMode === 'realtime_vp9')) {
                          setEncodeMode(hasFfmpegNative ? 'ffmpeg_studio' : 'webcodecs_mp4');
                        }
                        return next;
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold cursor-pointer ${
                      includeVoiceover ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]' : 'bg-slate-950 border-white/10 text-slate-400'
                    }`}
                  >
                    <Mic className="w-3 h-3" />
                    Voix-Off ({activeLang.toUpperCase()}) : {includeVoiceover ? 'OUI' : 'NON'}
                  </button>
                )}
              </div>

              {buildVoiceoverCues && includeVoiceover && (
                <div className="p-2 rounded-lg bg-slate-950 border border-white/10 flex flex-wrap items-center gap-2 font-mono text-[10px]">
                  <span className="text-slate-400">Voix Neurale :</span>
                  <select
                    disabled={recording}
                    value={activeVoiceId}
                    onChange={(e) => handleModalVoiceChange(e.target.value)}
                    className="flex-1 min-w-[140px] px-2 py-1 rounded bg-slate-900 border border-white/15 text-white"
                  >
                    <option value="auto">
                      Auto ({installedVoicesForLang.length > 0 ? `Piper: ${installedVoicesForLang[0].name}` : 'Windows secours'})
                    </option>
                    {installedVoicesForLang.map((v) => (
                      <option key={v.id} value={v.id}>
                        Piper · {v.name} ({v.quality})
                      </option>
                    ))}
                    <option value="windows_sapi">Windows SAPI5 (secours)</option>
                  </select>
                  <select
                    disabled={recording}
                    value={String(voicePrefs.speed)}
                    onChange={(e) => handleModalSpeedChange(Number(e.target.value))}
                    className="px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white"
                    title="Vitesse de narration"
                  >
                    <option value="0.95">0.95×</option>
                    <option value="1">1.00×</option>
                    <option value="1.08">1.08×</option>
                    <option value="1.15">1.15×</option>
                    <option value="1.25">1.25×</option>
                  </select>
                  {piperStatus && installedVoicesForLang.length === 0 && (
                    <button
                      type="button"
                      disabled={recording || quickInstallingVoice}
                      onClick={handleQuickInstallRecommendedVoice}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold cursor-pointer"
                    >
                      {quickInstallingVoice ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Download className="w-3 h-3" />
                      )}
                      {quickInstallingVoice
                        ? 'Installation…'
                        : activeLang === 'en'
                          ? 'Installer Ryan HD'
                          : 'Installer Siwis FR'}
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-1.5 font-mono text-[10.5px]">
                {(Object.keys(VIDEO_QUALITIES) as VideoQualityId[]).map((qid) => {
                  const q = VIDEO_QUALITIES[qid];
                  const active = quality === qid;
                  return (
                    <button
                      key={qid}
                      type="button"
                      disabled={recording}
                      onClick={() => handleSelectQuality(qid)}
                      className={`px-2 py-1.5 rounded-lg border font-bold cursor-pointer ${
                        active
                          ? 'bg-[#e5484d] border-[#e5484d] text-white'
                          : 'bg-slate-950 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {q.short}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[10.5px]">
                <div className="flex items-center gap-1">
                  <span className="text-slate-400 mr-1">FPS :</span>
                  {([30, 60, 120] as VideoFps[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      disabled={recording}
                      onClick={() => setFps(f)}
                      className={`flex-1 py-1 rounded border font-bold cursor-pointer ${
                        fps === f
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-slate-950 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-slate-400 mr-1">Débit :</span>
                  {BITRATE_PRESETS.map((mb) => (
                    <button
                      key={mb}
                      type="button"
                      disabled={recording}
                      onClick={() => setBitrateMbps(mb)}
                      className={`flex-1 py-1 rounded border font-bold cursor-pointer ${
                        bitrateMbps === mb
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-slate-950 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {mb}M
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Palette & Custom Accent Color + Software Theme Combination */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-300 inline-flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#e5484d]" />
                  3. Thème de couleurs vidéo
                </span>
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    data-combine-theme-btn="1"
                    disabled={recording}
                    onClick={() => setCombineSoftwareTheme((v) => !v)}
                    className={`px-2 py-1 rounded border font-semibold cursor-pointer ${
                      combineSoftwareTheme
                        ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                        : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                    }`}
                    title="Fusionne le fond/cartes du thème actif du logiciel avec la couleur d’accent choisie"
                  >
                    Combiner thème logiciel : {combineSoftwareTheme ? 'OUI' : 'NON'}
                  </button>
                  <label className="text-slate-400">Accent libre :</label>
                  <input
                    type="color"
                    disabled={recording}
                    value={customAccent || activePalette.accent}
                    onChange={(e) => setCustomAccent(e.target.value)}
                    className="w-6 h-6 rounded border border-white/20 bg-slate-900 cursor-pointer"
                  />
                  {customAccent && (
                    <button
                      type="button"
                      disabled={recording}
                      onClick={() => setCustomAccent('')}
                      title="Réinitialiser la couleur d’accent du thème"
                      className="p-1 rounded bg-slate-900 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                {(Object.keys(VIDEO_THEMES) as VideoThemeId[]).map((tid) => {
                  const th = VIDEO_THEMES[tid];
                  const active = theme === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      disabled={recording}
                      onClick={() => {
                        setTheme(tid);
                        setCustomAccent('');
                      }}
                      className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 text-left cursor-pointer ${
                        active
                          ? 'bg-slate-800 border-white/60 text-white font-bold'
                          : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: th.swatch }}
                      />
                      <span className="truncate">{th.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Duration (auto-locked to exact voiceover timing when Voice-Off is ON!) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-300">
                  4. Durée {includeVoiceover ? '(verrouillée sur la Voix-Off)' : '(jusqu’à 1m30 et +)'}
                </span>
                {!includeVoiceover && (
                  <div className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                    <span>Perso :</span>
                    <input
                      type="number"
                      min={5}
                      max={120}
                      disabled={recording}
                      value={targetDurationSec}
                      onChange={(e) => setTargetDurationSec(Math.max(5, Math.min(120, Number(e.target.value) || 15)))}
                      className="w-14 px-1.5 py-0.5 rounded bg-slate-900 border border-white/15 text-white text-center"
                    />
                    <span>s</span>
                  </div>
                )}
              </div>
              {includeVoiceover ? (
                <div className="p-2.5 rounded-lg bg-slate-900 border border-blue-500/40 text-[10.5px] font-mono text-blue-200 leading-relaxed">
                  Synchronisation Audio-First active : chaque étape adapte automatiquement sa durée à la vraie longueur parlée de la voix neurale (+ courte pause fixe de 0,24 s). Zéro décalage, zéro coupure et sous-titres karaoké calés au mot près.
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                  {VIDEO_DURATIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={recording}
                      onClick={() => setTargetDurationSec(sec)}
                      className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${
                        targetDurationSec === sec
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {sec === 90 ? '1m30' : `${sec}s`}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 5. Audio + Title + Watermark */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono">
              <div className="space-y-1">
                <label className="text-[11px] font-sans font-semibold text-slate-300">5. Audio</label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={recording}
                    onClick={() => setIncludeSound((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border font-bold cursor-pointer ${
                      includeSound
                        ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                        : 'bg-slate-900 border-white/15 text-slate-400'
                    }`}
                  >
                    {includeSound ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                  {includeSound && (
                    <select
                      disabled={recording}
                      value={soundProfile}
                      onChange={(e) => setSoundProfile(e.target.value as SortSoundProfile)}
                      className="flex-1 min-w-0 px-1.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white text-[10px]"
                    >
                      <option value="classic">Classique</option>
                      <option value="retro">8-bit</option>
                      <option value="marimba">Marimba</option>
                    </select>
                  )}
                </div>
                <div className="flex items-center gap-1 pt-1">
                  <Music className="w-3 h-3 text-slate-400 shrink-0" />
                  <select
                    disabled={recording}
                    value={ambientMusic}
                    onChange={(e) => setAmbientMusic(e.target.value as AmbientMusicStyle)}
                    className="flex-1 min-w-0 px-1.5 py-1 rounded-lg bg-slate-900 border border-white/15 text-white text-[10px]"
                    title="Piste d'ambiance mixée hors-ligne avec ducking automatique"
                  >
                    {(Object.keys(AMBIENT_MUSIC_LABELS) as AmbientMusicStyle[]).map((k) => (
                      <option key={k} value={k}>
                        {AMBIENT_MUSIC_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-sans font-semibold text-slate-300">6. Titre</label>
                <input
                  type="text"
                  disabled={recording}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-sans font-semibold text-slate-300">7. @Watermark</label>
                <input
                  type="text"
                  disabled={recording}
                  value={watermark}
                  onChange={(e) => setWatermark(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-200 font-mono">
                {errorMsg}
              </div>
            )}

            {doneInfo && (
              <div className="p-2.5 rounded-lg bg-slate-900 border border-blue-500/40 text-blue-200 font-mono flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>
                    {doneInfo.savedPath ? (
                      <>
                        Enregistré (FFmpeg CRF 14) : <strong>{doneInfo.savedPath}</strong>
                      </>
                    ) : (
                      <>
                        Prêt : <strong>{doneInfo.filename}</strong> ({doneInfo.sizeKb} Ko)
                      </>
                    )}
                  </span>
                </span>
                {doneInfo.url && (
                  <a
                    href={doneInfo.url}
                    download={doneInfo.filename}
                    className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-sans font-semibold text-[11px]"
                  >
                    Télécharger
                  </a>
                )}
                {socialCopy && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(socialCopy.fullCopy).catch(() => {});
                      setCopiedSocial(true);
                      window.setTimeout(() => setCopiedSocial(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-sans font-semibold text-[11px] cursor-pointer"
                  >
                    <Copy className="w-3 h-3 text-[#e5484d]" />
                    {copiedSocial ? 'Légende copiée' : 'Copier Hook + Hashtags'}
                  </button>
                )}
              </div>
            )}

            {recording && (
              <div className="p-3 rounded-lg bg-slate-900 border border-[#e5484d]/50 space-y-2 font-mono">
                <div className="flex items-center justify-between text-slate-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e5484d]" />
                    {statusLabel}
                  </span>
                  <strong className="text-[#ff8a8a]">{progressPct}%</strong>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                  <div className="h-full bg-[#e5484d] transition-all duration-150" style={{ width: `${progressPct}%` }} />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!recording ? (
                <button
                  type="button"
                  onClick={handleStartRecord}
                  disabled={totalSteps <= 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] disabled:opacity-40 text-white font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Enregistrer ({dims.width}×{dims.height} · {fps} FPS · {includeVoiceover ? 'Durée auto voix' : options.targetDurationSec === 90 ? '1m30' : `${options.targetDurationSec}s`} · .{codecInfo.ext})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-bold cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  Annuler
                </button>
              )}
              <span className="text-[10.5px] text-slate-400 font-mono">
                {totalSteps} étapes · 1440p/4K + {bitrateMbps} Mbps = textes ultra nets.
              </span>
            </div>
          </div>

          {/* Right: Live Preview */}
          <div className="rounded-xl bg-slate-900 border border-white/10 p-4 flex flex-col items-center justify-center gap-2.5">
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-mono text-slate-400">
                {recording ? 'Enregistrement en direct…' : 'Aperçu temps réel'} ({dims.width}×{dims.height} · {VIDEO_THEMES[theme].name})
              </div>
              {!recording && (
                <div className="flex items-center gap-1 font-mono text-[10px]">
                  {(
                    [
                      ['main', 'Animation'],
                      ['intro', 'Intro'],
                      ['outro', 'Fiche fin'],
                    ] as const
                  ).map(([pid, plbl]) => (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setPreviewPhase(pid)}
                      className={`px-2 py-0.5 rounded border font-semibold cursor-pointer ${
                        previewPhase === pid
                          ? 'bg-[#e5484d] border-[#e5484d] text-white'
                          : 'bg-slate-950 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {plbl}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="w-full flex items-center justify-center">
              <canvas
                ref={previewCanvasRef}
                className="rounded-xl border border-white/15 shadow-lg max-h-[560px] max-w-full object-contain bg-slate-950"
                style={{ aspectRatio: VIDEO_FORMATS[format].aspectCss }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
