import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Palette,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CodeLang } from '../code/algoCodeTemplates';
import type { SortStep } from '../algorithms/algoGridAndSortEngine';
import type { SortSoundProfile } from '../mediaVideo/algoSortAudio';
import type { TrackedBarFrame, UnifiedSortAlgo } from '../algorithms/algoSortSyncEngine';
import {
  buildDefaultOutroSummary,
  detectSupportedVideoMime,
  detectTauriFfmpegStudio,
  detectWebCodecsSupport,
  drawSortVideoFrame,
  drawVideoIntroCard,
  drawVideoOutroCard,
  getActiveNotesThemeCssVars,
  getVideoDimensions,
  installTauriFfmpegStudio,
  recordSortVideo,
  resolveVideoPalette,
  type SortVideoExportOptions,
  VIDEO_DURATIONS,
  VIDEO_FORMATS,
  VIDEO_QUALITIES,
  VIDEO_THEMES,
  type VideoEncodeMode,
  type VideoFormatId,
  type VideoFps,
  type VideoQualityId,
  type VideoThemeId,
} from '../mediaVideo/algoVideoExporter';

interface SortVideoExportModalProps {
  open: boolean;
  onClose: () => void;
  algo: UnifiedSortAlgo;
  algoName: string;
  algoComplexity: string;
  outroSummary?: string[];
  steps: SortStep[];
  trackedFrames: TrackedBarFrame[];
  getCodeLines: (lang: CodeLang) => string[];
  initialLang: CodeLang;
  initialMotion: 'physical' | 'instant';
  initialSoundProfile: SortSoundProfile;
}

import '../algoThemeAdapt.css';

const BITRATE_PRESETS = [10, 18, 28, 40] as const;

export const SortVideoExportModal: React.FC<SortVideoExportModalProps> = ({
  open,
  onClose,
  algo,
  algoName,
  algoComplexity,
  outroSummary,
  steps,
  trackedFrames,
  getCodeLines,
  initialLang,
  initialMotion,
  initialSoundProfile,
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
  const [includeVars, setIncludeVars] = useState<boolean>(true);
  const [format, setFormat] = useState<VideoFormatId>('reels_9_16');
  const [quality, setQuality] = useState<VideoQualityId>('qhd_1440');
  const [fps, setFps] = useState<VideoFps>(60);
  const [bitrateMbps, setBitrateMbps] = useState<number>(28);
  const [theme, setTheme] = useState<VideoThemeId>('notebook_sync');
  const [customAccent, setCustomAccent] = useState<string>('');
  const [combineSoftwareTheme, setCombineSoftwareTheme] = useState<boolean>(false);
  const [motionMode, setMotionMode] = useState<'physical' | 'instant'>(initialMotion);
  const [includeCode, setIncludeCode] = useState<boolean>(true);
  const [codeLang, setCodeLang] = useState<CodeLang>(initialLang);
  const [includeSound, setIncludeSound] = useState<boolean>(true);
  const [soundProfile, setSoundProfile] = useState<SortSoundProfile>(initialSoundProfile);
  const [targetDurationSec, setTargetDurationSec] = useState<number>(15);
  const [title, setTitle] = useState<string>(algoName);
  const [watermark, setWatermark] = useState<string>('Note-Book');

  const [recording, setRecording] = useState<boolean>(false);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [statusLabel, setStatusLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneInfo, setDoneInfo] = useState<{ filename: string; sizeKb: number; url: string; savedPath?: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    detectTauriFfmpegStudio().then((r) => setHasFfmpegNative(r.available));
  }, [open]);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const codecInfo = useMemo(() => detectSupportedVideoMime(encodeMode), [encodeMode]);
  const codeLines = useMemo(() => getCodeLines(codeLang), [getCodeLines, codeLang]);
  const dims = useMemo(() => getVideoDimensions(format, quality), [format, quality]);

  useEffect(() => {
    setTitle(algoName);
    setDoneInfo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setErrorMsg(null);
  }, [algoName, open]);

  useEffect(() => {
    return () => {
      if (doneInfo?.url) URL.revokeObjectURL(doneInfo.url);
    };
  }, [doneInfo?.url]);

  const options: SortVideoExportOptions = useMemo(
    () => ({
      format,
      quality,
      fps,
      bitrateMbps,
      encodeMode,
      includeIntroOutro,
      includeCallouts,
      includeVars,
      theme,
      customAccent: customAccent || undefined,
      combineSoftwareTheme,
      motionMode,
      includeCode,
      codeLang,
      includeSound,
      soundProfile,
      targetDurationSec: Math.max(5, Math.min(120, Math.round(targetDurationSec) || 15)),
      title: title || algoName,
      subtitle: algoComplexity,
      watermark,
    }),
    [
      format,
      quality,
      fps,
      bitrateMbps,
      encodeMode,
      includeIntroOutro,
      includeCallouts,
      includeVars,
      theme,
      customAccent,
      combineSoftwareTheme,
      motionMode,
      includeCode,
      codeLang,
      includeSound,
      soundProfile,
      targetDurationSec,
      title,
      algoName,
      algoComplexity,
      watermark,
    ],
  );

  // Live preview thumbnail whenever options change (paused during live recording mirror)
  useEffect(() => {
    if (!open || recording || steps.length === 0) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const spec = VIDEO_FORMATS[format];
    const pw = Math.round(spec.width * 0.5);
    const ph = Math.round(spec.height * 0.5);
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
          : buildDefaultOutroSummary(options, steps.length);
      drawVideoOutroCard(ctx, pw, ph, palette, options, 1, lines);
    } else {
      const previewIdx = Math.min(steps.length - 1, Math.max(0, Math.floor(steps.length * 0.35)));
      const maxAbs = Math.max(1, ...(steps[0]?.array ?? [1]).map((v) => Math.abs(v)));
      drawSortVideoFrame(ctx, pw, ph, {
        algo,
        step: steps[previewIdx],
        trackedFrame: trackedFrames[previewIdx],
        codeLines,
        maxAbs,
        stepIdx: previewIdx,
        totalSteps: steps.length,
        subProgress: 0.55,
        victoryHighlightUpTo: -1,
        options,
      });
    }
  }, [open, recording, format, options, algo, steps, trackedFrames, codeLines, previewPhase, outroSummary]);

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
    if (recording || steps.length === 0) return;
    setRecording(true);
    setErrorMsg(null);
    setDoneInfo(null);
    setProgressPct(1);
    setStatusLabel(`Initialisation ${dims.width}×${dims.height} @ ${fps} FPS…`);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      if (doneInfo?.url) URL.revokeObjectURL(doneInfo.url);
      const res = await recordSortVideo({
        algo,
        steps,
        trackedFrames,
        codeLines,
        options,
        outroSummary,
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
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-slate-900 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Film className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white text-sm">
              Studio Export Vidéo Tris — 1080p / 2K / 4K · 30–120 FPS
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
          {/* Left: Full Controls */}
          <div className="space-y-3.5">
            {/* 1. Format Picker */}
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

            {/* 2. Sharpness: Engine + Resolution + FPS + Bitrate */}
            <div className="p-3 rounded-xl bg-slate-900 border border-white/10 space-y-2">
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
                <button
                  type="button"
                  disabled={recording}
                  onClick={() => setIncludeVars((v) => !v)}
                  className={`px-2 py-1 rounded border font-semibold cursor-pointer ${
                    includeVars ? 'bg-blue-600/25 border-blue-500/60 text-blue-300' : 'bg-slate-950 border-white/10 text-slate-400'
                  }`}
                >
                  Variables live : {includeVars ? 'OUI' : 'NON'}
                </button>
              </div>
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
                          : 'bg-slate-950 border-white/10 text-slate-300'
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
                          : 'bg-slate-950 border-white/10 text-slate-300'
                      }`}
                    >
                      {mb}M
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Color Palette + Custom Accent + Software Theme Combine */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-300 inline-flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#e5484d]" />
                  3. Couleurs vidéo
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
                  <label className="text-slate-400">Libre :</label>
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
                      title="Réinitialiser"
                      className="p-1 rounded bg-slate-900 border border-white/10 text-slate-300 cursor-pointer"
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

            {/* 4. Bars + Code Sync */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="font-semibold text-slate-300">4. Style des barres</div>
                <div className="inline-flex w-full rounded-lg border border-white/15 overflow-hidden font-mono text-[10.5px]">
                  <button
                    type="button"
                    disabled={recording}
                    onClick={() => setMotionMode('physical')}
                    className={`flex-1 py-1.5 cursor-pointer ${
                      motionMode === 'physical' ? 'bg-[#e5484d] text-white font-bold' : 'bg-slate-900 text-slate-400'
                    }`}
                  >
                    Déplacement réel
                  </button>
                  <button
                    type="button"
                    disabled={recording}
                    onClick={() => setMotionMode('instant')}
                    className={`flex-1 py-1.5 cursor-pointer ${
                      motionMode === 'instant' ? 'bg-blue-600 text-white font-bold' : 'bg-slate-900 text-slate-400'
                    }`}
                  >
                    Instantané
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <div className="font-semibold text-slate-300">5. Code synchronisé</div>
                <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
                  <button
                    type="button"
                    disabled={recording}
                    onClick={() => setIncludeCode((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${
                      includeCode
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-900 border-white/15 text-slate-400'
                    }`}
                  >
                    {includeCode ? 'OUI' : 'NON'}
                  </button>
                  {includeCode && algo !== 'custom' && (
                    <select
                      disabled={recording}
                      value={codeLang}
                      onChange={(e) => setCodeLang(e.target.value as CodeLang)}
                      className="flex-1 px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white cursor-pointer"
                    >
                      <option value="python">Python</option>
                      <option value="js">JavaScript</option>
                      <option value="cpp">C++</option>
                      <option value="rust">Rust</option>
                    </select>
                  )}
                </div>
              </div>
            </div>

            {/* 5. Duration (10s..60s..1m30 + custom) & Sound */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-300">6. Durée cible (jusqu&apos;à 1m30)</span>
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
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                {VIDEO_DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={recording}
                    onClick={() => setTargetDurationSec(sec)}
                    className={`px-2 py-1.5 rounded-lg border font-bold cursor-pointer ${
                      targetDurationSec === sec
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {sec === 90 ? '1m30' : `${sec}s`}
                  </button>
                ))}
              </div>
            </div>

            {/* 6. Audio + Title + Watermark */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono">
              <div className="space-y-1">
                <label className="text-[11px] font-sans font-semibold text-slate-300">7. Son Instagram</label>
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
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-sans font-semibold text-slate-300">8. Titre</label>
                <input
                  type="text"
                  disabled={recording}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-sans font-semibold text-slate-300">9. @Watermark</label>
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
                  disabled={steps.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] disabled:opacity-40 text-white font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Enregistrer ({dims.width}×{dims.height} · {fps} FPS · {options.targetDurationSec === 90 ? '1m30' : `${options.targetDurationSec}s`} · .{codecInfo.ext})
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
                {steps.length} étapes · 2K/4K + {bitrateMbps} Mbps.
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
