import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Film,
  Globe,
  Hash,
  ImagePlus,
  Layers,
  Link2,
  Loader2,
  Mic,
  MousePointer2,
  Move,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  StepBack,
  StepForward,
  Subtitles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import './archIcons3dAssets';
import { setLiveAlgoSnapshot } from '../algoLiveSnapshotStore';
import {
  type CarouselFormatId,
  type CarouselOutputMode,
  exportScenarioCarousel,
} from '../mediaVideo/algoCarouselExporter';
import {
  loadVoiceSelectionPrefs,
  resolveVoiceIdForLang,
  saveVoiceSelectionPrefs,
  type VoiceSelectionPrefs,
} from '../mediaVideo/algoPiperVoiceClient';
import {
  exportBatchSocialCopyCsv,
  generateSocialCopy,
} from '../mediaVideo/algoSocialCopyGenerator';
import {
  AMBIENT_MUSIC_LABELS,
  type AmbientMusicStyle,
} from '../mediaVideo/algoSortAudio';
import { localizeScenario } from '../systemDesign/algoSystemDesignI18n';
import {
  ARCH_ICON_STYLE_LABELS,
  type ArchIconStyle,
  onIconAssetLoaded,
  preloadScenarioIcons,
} from '../systemDesign/algoSystemDesignIconLoader';
import { BASE_SYSTEM_DESIGN_LIBRARY } from '../systemDesign/algoSystemDesignBase';
import { loadExtraSystemDesignPacks } from '../systemDesign/algoSystemDesignPackLoader';
import {
  buildSystemDesignOfflineAudioNotes,
  buildSystemDesignVoiceoverCues,
  computeStoryboardStageRect,
  drawSystemDesignVideoFrame,
  DUEL_VIRTUAL_STEPS,
  getScenarioTotalSteps,
  playSystemDesignLiveCue,
} from '../systemDesign/algoSystemDesignRenderer';
import {
  type AnatomyMachineScenario,
  type ArchColorToken,
  buildAiScenarioPrompt,
  CATEGORY_LABELS,
  type DuelScenario,
  parseScenarioBatchJson,
  type ScenarioLang,
  type StoryboardNode,
  type StoryboardScenario,
  synthesizeScenarioFromPrompt,
  type SystemDesignCategory,
  type SystemDesignScenario,
} from '../systemDesign/algoSystemDesignTypes';
import {
  type BaseVideoExportOptions,
  detectTauriFfmpegStudio,
  detectWebCodecsSupport,
  installTauriFfmpegStudio,
  recordUniversalSceneVideo,
  resolveVideoPalette,
  type StepTimingSlot,
  VIDEO_FORMATS,
  VIDEO_QUALITIES,
  VIDEO_THEMES,
  type VideoEncodeMode,
  type VideoFormatId,
  type VideoFps,
  type VideoPalette,
  type VideoQualityId,
  type VideoThemeId,
} from '../mediaVideo/algoVideoExporter';
import { useAlgoPlaybackShortcuts } from '../code/useAlgoPlaybackShortcuts';
import { UniversalVideoExportModal } from './UniversalVideoExportModal';
import { VoiceLibraryPanel } from './VoiceLibraryPanel';

const STORAGE_KEY = 'cryptinel.algoStudio.systemDesignCustom.v1';

type RightWorkbenchTab = 'visual' | 'generator' | 'voices' | 'social' | 'json' | 'batch';
type CanvasEditTool = 'preview' | 'move' | 'connect';

const VIRAL_IDEA_PROMPTS = [
  'Git Merge vs Git Rebase',
  'Dockerfile -> Image OCI -> Registry -> Kubernetes Pod',
  'Kafka vs RabbitMQ',
  'Client -> CDN -> API Gateway -> Redis -> Postgres',
  'Docker Compose vs Kubernetes',
  'OAuth 2.0 + Refresh Token Rotation',
  'GraphQL vs gRPC',
  'Stripe Webhook + Idempotency Key',
];

function loadSavedScenarios(): SystemDesignScenario[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = parseScenarioBatchJson(raw);
    return parsed.ok ? parsed.scenarios : [];
  } catch {
    return [];
  }
}

function persistSavedScenarios(list: SystemDesignScenario[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

export const SystemDesignStudioTab: React.FC = () => {
  // Language (FR by default for French audience, 1-click switch to EN!) & 3-Style Icon Pack (3D Ultra-Realistic default!)
  const [lang, setLang] = useState<ScenarioLang>('fr');
  const [iconStyle, setIconStyle] = useState<ArchIconStyle>('realistic_3d');
  const [customNodeIconsByScenario, setCustomNodeIconsByScenario] = useState<Record<string, Record<string, string>>>({});
  const [assetTick, setAssetTick] = useState<number>(0);

  const [extraPacks, setExtraPacks] = useState<SystemDesignScenario[]>([]);
  const [packsLoading, setPacksLoading] = useState<boolean>(true);
  const [customScenarios, setCustomScenarios] = useState<SystemDesignScenario[]>(() =>
    typeof window !== 'undefined' ? loadSavedScenarios() : [],
  );

  useEffect(() => {
    let alive = true;
    loadExtraSystemDesignPacks()
      .then((packs) => {
        if (!alive) return;
        setExtraPacks(packs);
        setPacksLoading(false);
      })
      .catch(() => {
        if (alive) setPacksLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const rawAllScenarios = useMemo(
    () => [...customScenarios, ...BASE_SYSTEM_DESIGN_LIBRARY, ...extraPacks],
    [customScenarios, extraPacks],
  );
  const allScenarios = useMemo(
    () => rawAllScenarios.map((sc) => localizeScenario(sc, lang)),
    [rawAllScenarios, lang],
  );
  const customIdSet = useMemo(() => new Set(customScenarios.map((s) => s.id)), [customScenarios]);

  // Library filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [catFilter, setCatFilter] = useState<
    SystemDesignCategory | 'all' | 'machines3d' | 'masterclass60' | 'custom'
  >('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'storyboard' | 'duel' | 'anatomy_machine'>('all');

  // Interactive 3D Camera controls (for Anatomy 3D Mechanical Machines)
  const [cameraAutoOrbit, setCameraAutoOrbit] = useState<boolean>(true);
  const [cameraAzimuth, setCameraAzimuth] = useState<number>(45);
  const [cameraElevation, setCameraElevation] = useState<number>(30);

  // Active scenario (editable copy, localized in FR by default!)
  const [scenario, setScenario] = useState<SystemDesignScenario>(() =>
    localizeScenario(BASE_SYSTEM_DESIGN_LIBRARY[0], 'fr'),
  );
  const [workbenchTab, setWorkbenchTab] = useState<RightWorkbenchTab>('visual');

  // Subscribe to async 3D WebP / Official SVG icon decodes so live Canvas repaints immediately
  useEffect(() => {
    return onIconAssetLoaded(() => {
      setAssetTick((t) => (t + 1) % 100000);
    });
  }, []);

  const activeCustomIcons = useMemo(
    () => customNodeIconsByScenario[scenario.id],
    [customNodeIconsByScenario, scenario.id],
  );

  const preloadKey = useMemo(() => {
    const customSig = activeCustomIcons
      ? Object.entries(activeCustomIcons)
          .map(([k, v]) => `${k}:${v.length}`)
          .sort()
          .join(',')
      : '';
    const nodeSig =
      scenario.kind === 'storyboard'
        ? scenario.nodes.map((nd) => `${nd.id}:${nd.icon}:${nd.label}:${nd.techBadge ?? ''}`).join('|')
        : scenario.kind;
    return `${scenario.id}::${iconStyle}::${nodeSig}::${customSig}`;
  }, [scenario, iconStyle, activeCustomIcons]);

  const scenarioPreloadRef = useRef(scenario);
  scenarioPreloadRef.current = scenario;

  // Preload active scenario icons only when scenario/icons signature actually changes (never on node drag coordinates)
  useEffect(() => {
    let cancelled = false;
    void preloadScenarioIcons(scenarioPreloadRef.current, iconStyle, activeCustomIcons).then(() => {
      if (!cancelled) setAssetTick((t) => (t + 1) % 100000);
    });
    return () => {
      cancelled = true;
    };
  }, [preloadKey, iconStyle, activeCustomIcons]);

  const handleToggleLang = (nextLang: ScenarioLang) => {
    if (nextLang === lang) return;
    setLang(nextLang);
    const matchingRaw = rawAllScenarios.find((s) => s.id === scenario.id);
    if (matchingRaw) {
      setScenario(localizeScenario(matchingRaw, nextLang));
    } else {
      setScenario((prev) => localizeScenario(prev, nextLang));
    }
  };

  const handleUploadNodeIcon = (nodeId: string, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      if (!dataUrl.startsWith('data:image/')) return;
      setCustomNodeIconsByScenario((prev) => ({
        ...prev,
        [scenario.id]: {
          ...(prev[scenario.id] ?? {}),
          [nodeId]: dataUrl,
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleClearNodeIcon = (nodeId: string) => {
    setCustomNodeIconsByScenario((prev) => {
      const cur = { ...(prev[scenario.id] ?? {}) };
      delete cur[nodeId];
      return { ...prev, [scenario.id]: cur };
    });
  };

  // Live stage playback
  const [playing, setPlaying] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0); // 0..1 continuous timeline
  const [speedMult, setSpeedMult] = useState<number>(1);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [previewSubtitles, setPreviewSubtitles] = useState<boolean>(true);
  const [previewFormat, setPreviewFormat] = useState<VideoFormatId>('reels_9_16');
  const [previewTheme, setPreviewTheme] = useState<VideoThemeId>('notebook_sync');
  const [combineSoftwareTheme, setCombineSoftwareTheme] = useState<boolean>(false);
  const [installingFfmpeg, setInstallingFfmpeg] = useState<boolean>(false);
  const [watermark, setWatermark] = useState<string>('Note-Book');

  // Interactive Canvas Drag & Drop / Link Editor state (Storyboard scenarios)
  const [canvasTool, setCanvasTool] = useState<CanvasEditTool>('preview');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectFromNodeId, setConnectFromNodeId] = useState<string | null>(null);
  const draggingNodeIdRef = useRef<string | null>(null);

  // Carousel PDF / PNG ZIP Exporter state
  const [carouselFormat, setCarouselFormat] = useState<CarouselFormatId>('insta_4_5');
  const [carouselBusy, setCarouselBusy] = useState<boolean>(false);
  const [carouselStatus, setCarouselStatus] = useState<string>('');

  // Social Copy Generator state
  const [selectedHookIdx, setSelectedHookIdx] = useState<number>(0);
  const [socialCopiedKey, setSocialCopiedKey] = useState<string>('');

  // Local Piper Neural Voice Library preferences
  const [voicePrefs, setVoicePrefs] = useState<VoiceSelectionPrefs>(() => loadVoiceSelectionPrefs());
  const handleUpdateVoicePrefs = useCallback((next: VoiceSelectionPrefs) => {
    setVoicePrefs(next);
    saveVoiceSelectionPrefs(next);
  }, []);

  // Single export modal
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);

  // Generator state
  const [genPrompt, setGenPrompt] = useState<string>('Kafka vs RabbitMQ');
  const [genKind, setGenKind] = useState<'auto' | 'storyboard' | 'duel'>('auto');
  const [genCategory, setGenCategory] = useState<SystemDesignCategory>('backend');
  const [genSteps, setGenSteps] = useState<number>(5);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [genMsg, setGenMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [promptCopied, setPromptCopied] = useState<boolean>(false);

  // JSON editor state
  const [jsonText, setJsonText] = useState<string>(() => JSON.stringify(BASE_SYSTEM_DESIGN_LIBRARY[0], null, 2));
  const [jsonFeedback, setJsonFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Batch export state
  const [batchSelectedIds, setBatchSelectedIds] = useState<string[]>(() => [
    BASE_SYSTEM_DESIGN_LIBRARY[0].id,
    BASE_SYSTEM_DESIGN_LIBRARY[1].id,
    BASE_SYSTEM_DESIGN_LIBRARY[2].id,
  ]);
  const [hasFfmpeg, setHasFfmpeg] = useState<boolean>(false);
  const [batchFormat, setBatchFormat] = useState<VideoFormatId>('reels_9_16');
  const [batchQuality, setBatchQuality] = useState<VideoQualityId>('qhd_1440');
  const [batchFps, setBatchFps] = useState<VideoFps>(60);
  const [batchEngine, setBatchEngine] = useState<VideoEncodeMode>(() =>
    detectWebCodecsSupport() ? 'webcodecs_mp4' : 'realtime_mp4',
  );
  const [batchIntroOutro, setBatchIntroOutro] = useState<boolean>(true);
  const [batchSound, setBatchSound] = useState<boolean>(true);
  const [batchSubtitles, setBatchSubtitles] = useState<boolean>(true);
  const [batchVoiceover, setBatchVoiceover] = useState<boolean>(false);
  const [batchAmbient, setBatchAmbient] = useState<AmbientMusicStyle>('none');
  const [batchRunning, setBatchRunning] = useState<boolean>(false);
  const [batchStatus, setBatchStatus] = useState<string>('');
  const [batchPct, setBatchPct] = useState<number>(0);
  const [batchResults, setBatchResults] = useState<Array<{ title: string; ok: boolean; detail: string }>>([]);
  const batchAbortRef = useRef<AbortController | null>(null);

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastCueIdxRef = useRef<number>(-1);

  useEffect(() => {
    detectTauriFfmpegStudio().then((r) => {
      setHasFfmpeg(r.available);
      if (r.available) setBatchEngine('ffmpeg_studio');
    });
  }, []);

  useEffect(() => {
    setJsonText(JSON.stringify(scenario, null, 2));
    setLiveAlgoSnapshot('system_design', {
      kind: 'system_design',
      scenario,
      iconStyle,
    });
  }, [scenario, iconStyle]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: allScenarios.length,
      machines3d: 0,
      masterclass60: 0,
      custom: customScenarios.length,
    };
    for (const sc of allScenarios) {
      counts[sc.category] = (counts[sc.category] ?? 0) + 1;
      if (sc.kind === 'anatomy_machine') counts.machines3d += 1;
      if (sc.defaultDurationSec >= 60) counts.masterclass60 += 1;
    }
    return counts;
  }, [allScenarios, customScenarios.length]);

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allScenarios.filter((sc, idx) => {
      if (catFilter === 'custom' && !customIdSet.has(sc.id)) return false;
      if (catFilter === 'machines3d' && sc.kind !== 'anatomy_machine') return false;
      if (catFilter === 'masterclass60' && sc.defaultDurationSec < 60) return false;
      if (
        catFilter !== 'all' &&
        catFilter !== 'custom' &&
        catFilter !== 'machines3d' &&
        catFilter !== 'masterclass60' &&
        sc.category !== catFilter
      ) {
        return false;
      }
      if (kindFilter !== 'all' && sc.kind !== kindFilter) return false;
      if (!q) return true;
      const raw = rawAllScenarios[idx];
      return (
        sc.title.toLowerCase().includes(q) ||
        sc.subtitle.toLowerCase().includes(q) ||
        sc.tags.some((t) => t.toLowerCase().includes(q)) ||
        (raw && raw.title.toLowerCase().includes(q)) ||
        (raw?.en?.title?.toLowerCase().includes(q) ?? false) ||
        (raw?.fr?.title?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allScenarios, rawAllScenarios, customIdSet, catFilter, kindFilter, searchQuery]);

  const selectScenario = (sc: SystemDesignScenario) => {
    setScenario(sc);
    setProgress(0);
    setPlaying(true);
    setSelectedNodeId(null);
    setConnectFromNodeId(null);
    setSelectedHookIdx(0);
    lastCueIdxRef.current = -1;
    setJsonFeedback(null);
  };

  const activeSocialCopy = useMemo(() => {
    const base = generateSocialCopy(scenario, lang);
    const chosenHook = base.hooks[selectedHookIdx] ?? base.hooks[0] ?? '';
    const customDesc = chosenHook
      ? base.description.replace(base.hooks[0] ?? '', chosenHook)
      : base.description;
    return {
      ...base,
      description: customDesc,
      fullCopy: `${base.title}\n\n${customDesc}\n\n${base.hashtags.join(' ')}`,
    };
  }, [scenario, lang, selectedHookIdx]);

  const handleCopySocial = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setSocialCopiedKey(key);
    window.setTimeout(() => setSocialCopiedKey(''), 1800);
  };

  const handleExportCarousel = async (output: CarouselOutputMode) => {
    if (carouselBusy) return;
    setCarouselBusy(true);
    setCarouselStatus('Préparation des icônes…');
    try {
      await preloadScenarioIcons(scenario, iconStyle, activeCustomIcons);
      const res = await exportScenarioCarousel({
        scenario,
        format: carouselFormat,
        output,
        theme: previewTheme,
        watermark,
        lang,
        renderOpts: {
          iconStyle,
          customNodeIcons: activeCustomIcons,
          cameraAzimuth: cameraAutoOrbit ? undefined : cameraAzimuth,
          cameraElevation: cameraAutoOrbit ? undefined : cameraElevation,
        },
        onProgress: (_pct, lbl) => setCarouselStatus(lbl),
      });
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setCarouselStatus(`${res.slideCount} slides exportées (${res.filename})`);
    } catch (err) {
      setCarouselStatus(`Erreur carrousel : ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCarouselBusy(false);
    }
  };

  const handleExportBatchSocialCsv = () => {
    const queue = allScenarios.filter((s) => batchSelectedIds.includes(s.id));
    const list = queue.length > 0 ? queue : [scenario];
    const csv = exportBatchSocialCopyCsv(list, lang);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cryptinel_social_copy_${lang}_${list.length}_scenarios.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  // Interactive Canvas Drag & Drop / Link Handlers (Storyboard)
  const canvasEventToStagePct = (ev: React.PointerEvent<HTMLCanvasElement>): { nx: number; ny: number } | null => {
    const canvas = stageCanvasRef.current;
    if (!canvas || scenario.kind !== 'storyboard') return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const cx = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    const curStepIdx = Math.min(scenario.steps.length - 1, Math.floor(progress * scenario.steps.length));
    const hasBottomViz = Boolean(scenario.steps[curStepIdx]?.bottomViz);
    const stage = computeStoryboardStageRect(canvas.width, canvas.height, hasBottomViz);
    const nx = Math.max(6, Math.min(94, Math.round(((cx - stage.stageX) / stage.stageW) * 100)));
    const ny = Math.max(6, Math.min(94, Math.round(((cy - stage.stageY) / stage.stageH) * 100)));
    return { nx, ny };
  };

  const findHitNodeId = (nx: number, ny: number): string | null => {
    if (scenario.kind !== 'storyboard') return null;
    let bestId: string | null = null;
    let bestDist = 14;
    for (const nd of scenario.nodes) {
      const d = Math.hypot(nd.x - nx, nd.y - ny);
      if (d < bestDist) {
        bestDist = d;
        bestId = nd.id;
      }
    }
    return bestId;
  };

  const handleCanvasPointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (canvasTool === 'preview' || scenario.kind !== 'storyboard') return;
    const pos = canvasEventToStagePct(ev);
    if (!pos) return;
    const hitId = findHitNodeId(pos.nx, pos.ny);

    if (canvasTool === 'move') {
      if (hitId) {
        setPlaying(false);
        setSelectedNodeId(hitId);
        draggingNodeIdRef.current = hitId;
        ev.currentTarget.setPointerCapture(ev.pointerId);
      } else {
        setSelectedNodeId(null);
      }
      return;
    }

    if (canvasTool === 'connect') {
      setPlaying(false);
      if (!hitId) {
        setConnectFromNodeId(null);
        return;
      }
      if (!connectFromNodeId) {
        setConnectFromNodeId(hitId);
        setSelectedNodeId(hitId);
      } else if (connectFromNodeId === hitId) {
        setConnectFromNodeId(null);
      } else {
        // Toggle edge between connectFromNodeId and hitId
        const sb = scenario as StoryboardScenario;
        const existingIdx = sb.edges.findIndex(
          (e) =>
            (e.from === connectFromNodeId && e.to === hitId) ||
            (e.from === hitId && e.to === connectFromNodeId),
        );
        const nextEdges =
          existingIdx >= 0
            ? sb.edges.filter((_, idx) => idx !== existingIdx)
            : [
                ...sb.edges,
                {
                  id: `e_${Date.now().toString(36).slice(-4)}`,
                  from: connectFromNodeId,
                  to: hitId,
                },
              ];
        setScenario({ ...sb, edges: nextEdges });
        setConnectFromNodeId(null);
        setSelectedNodeId(hitId);
      }
    }
  };

  const handleCanvasPointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const dragId = draggingNodeIdRef.current;
    if (!dragId || scenario.kind !== 'storyboard') return;
    const pos = canvasEventToStagePct(ev);
    if (!pos) return;
    setScenario((prev) => {
      if (prev.kind !== 'storyboard') return prev;
      return {
        ...prev,
        nodes: prev.nodes.map((nd) => (nd.id === dragId ? { ...nd, x: pos.nx, y: pos.ny } : nd)),
      };
    });
  };

  const handleCanvasPointerUp = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingNodeIdRef.current) {
      draggingNodeIdRef.current = null;
      try {
        ev.currentTarget.releasePointerCapture(ev.pointerId);
      } catch {}
    }
  };

  const handleAddCanvasNode = () => {
    if (scenario.kind !== 'storyboard') return;
    const sb = scenario as StoryboardScenario;
    const idx = sb.nodes.length + 1;
    const newNode: StoryboardNode = {
      id: `node_${Date.now().toString(36).slice(-4)}`,
      label: `Service ${idx}`,
      icon: 'server',
      x: Math.min(82, 22 + ((idx * 17) % 58)),
      y: Math.min(82, 24 + ((idx * 19) % 52)),
      color: 'blue',
      shape: 'box',
    };
    setScenario({ ...sb, nodes: [...sb.nodes, newNode] });
    setSelectedNodeId(newNode.id);
    setCanvasTool('move');
    setPlaying(false);
  };

  const saveCurrentToCustom = () => {
    const cleanId = scenario.id.startsWith('custom_') ? scenario.id : `custom_${scenario.id}_${Date.now().toString(36).slice(-4)}`;
    const toSave: SystemDesignScenario = { ...scenario, id: cleanId };
    setCustomScenarios((prev) => {
      const next = [toSave, ...prev.filter((x) => x.id !== cleanId)];
      persistSavedScenarios(next);
      return next;
    });
    setScenario(toSave);
    setGenMsg({ ok: true, text: `Sauvegardé dans Mes Scénarios (${toSave.title}).` });
  };

  const deleteCustomScenario = (id: string) => {
    setCustomScenarios((prev) => {
      const next = prev.filter((x) => x.id !== id);
      persistSavedScenarios(next);
      return next;
    });
    setBatchSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  // Smooth ~30 FPS React state commit loop (prevents 60-120fps full-tree re-render pressure while keeping smooth canvas motion)
  useEffect(() => {
    if (!playing || videoModalOpen || batchRunning) return;
    let rafId = 0;
    let lastTs = performance.now();
    let lastCommitTs = lastTs;
    let accumProgress = 0;
    const cycleMs = Math.max(6000, scenario.defaultDurationSec * 1000 * 0.72) / speedMult;

    const tick = (now: number) => {
      if (!document.hidden) {
        const dt = Math.min(80, Math.max(0, now - lastTs));
        accumProgress += dt / cycleMs;
        if (now - lastCommitTs >= 32 && accumProgress > 0) {
          const delta = accumProgress;
          accumProgress = 0;
          lastCommitTs = now;
          setProgress((prev) => {
            const next = prev + delta;
            return next >= 1 ? 0 : next;
          });
        }
      }
      lastTs = now;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speedMult, scenario.defaultDurationSec, videoModalOpen, batchRunning]);

  // Trigger live audio cues on storyboard / 3D machine step changes or duel milestones
  useEffect(() => {
    if (!soundEnabled || !playing || videoModalOpen || batchRunning) return;
    if (scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine') {
      const n = Math.max(1, scenario.steps.length);
      const idx = Math.min(n - 1, Math.floor(progress * n));
      if (idx !== lastCueIdxRef.current) {
        lastCueIdxRef.current = idx;
        playSystemDesignLiveCue(scenario.steps[idx]?.soundCue ?? 'send', 'classic');
      }
    } else {
      const bucket = Math.floor(progress * 16);
      if (bucket !== lastCueIdxRef.current) {
        lastCueIdxRef.current = bucket;
        playSystemDesignLiveCue(bucket === 15 ? 'success' : 'send', 'classic');
      }
    }
  }, [progress, soundEnabled, playing, scenario, videoModalOpen, batchRunning]);

  // Paint live stage Canvas
  const previewOpts: BaseVideoExportOptions = useMemo(
    () => ({
      format: previewFormat,
      quality: 'hd_1080',
      fps: 60,
      bitrateMbps: 24,
      encodeMode: 'webcodecs_mp4',
      includeIntroOutro: true,
      includeCallouts: true,
      includeSubtitles: previewSubtitles,
      targetDurationSec: scenario.defaultDurationSec,
      theme: previewTheme,
      combineSoftwareTheme,
      includeSound: soundEnabled,
      soundProfile: 'classic',
      title: scenario.title,
      subtitle: scenario.subtitle,
      watermark,
      lang,
      introTag: lang === 'en' ? 'SYSTEM DESIGN STUDIO · NOTE-BOOK' : 'STUDIO ARCHITECTURE · NOTE-BOOK',
    }),
    [previewFormat, previewTheme, combineSoftwareTheme, previewSubtitles, scenario.defaultDurationSec, scenario.title, scenario.subtitle, soundEnabled, watermark, lang],
  );

  useEffect(() => {
    const canvas = stageCanvasRef.current;
    if (!canvas) return;
    const spec = VIDEO_FORMATS[previewFormat];
    const cw = Math.round(spec.width * 0.55);
    const ch = Math.round(spec.height * 0.55);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = resolveVideoPalette(previewTheme, scenario.accentHex, combineSoftwareTheme);
    const rOpts = {
      iconStyle,
      customNodeIcons: activeCustomIcons,
      selectedNodeId: canvasTool !== 'preview' ? selectedNodeId : null,
      connectFromNodeId: canvasTool === 'connect' ? connectFromNodeId : null,
      cameraAzimuth: cameraAutoOrbit ? undefined : cameraAzimuth,
      cameraElevation: cameraAutoOrbit ? undefined : cameraElevation,
    };
    if (scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine') {
      const n = Math.max(1, scenario.steps.length);
      const raw = progress * n;
      const idx = Math.min(n - 1, Math.floor(raw));
      const sub = Math.max(0, Math.min(1, raw - idx));
      drawSystemDesignVideoFrame(ctx, cw, ch, palette, scenario, idx, sub, -1, previewOpts, rOpts);
    } else {
      const raw = progress * DUEL_VIRTUAL_STEPS;
      const idx = Math.min(DUEL_VIRTUAL_STEPS - 1, Math.floor(raw));
      const sub = Math.max(0, Math.min(1, raw - idx));
      drawSystemDesignVideoFrame(ctx, cw, ch, palette, scenario, idx, sub, -1, previewOpts, rOpts);
    }
  }, [
    progress,
    scenario,
    previewFormat,
    previewTheme,
    previewOpts,
    iconStyle,
    activeCustomIcons,
    assetTick,
    canvasTool,
    selectedNodeId,
    connectFromNodeId,
    cameraAutoOrbit,
    cameraAzimuth,
    cameraElevation,
  ]);

  const jumpStoryboardStep = useCallback(
    (delta: number) => {
      setPlaying(false);
      if (scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine') {
        const n = Math.max(1, scenario.steps.length);
        const cur = Math.min(n - 1, Math.floor(progress * n));
        const next = Math.max(0, Math.min(n - 1, cur + delta));
        setProgress((next + 0.55) / n);
      } else {
        setProgress((p) => Math.max(0, Math.min(0.99, p + delta * 0.08)));
      }
    },
    [scenario, progress],
  );

  useAlgoPlaybackShortcuts({
    onTogglePlay: () => setPlaying((p) => !p),
    onStepBack: () => jumpStoryboardStep(-1),
    onStepForward: () => jumpStoryboardStep(1),
    onReset: () => {
      setPlaying(false);
      setProgress(0);
    },
    enabled: !videoModalOpen && !batchRunning,
  });

  // Render & offline audio callbacks for UniversalVideoExportModal
  const renderExportFrame = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      stepIdx: number,
      subProgress: number,
      finaleRatio: number,
      palette: VideoPalette,
      options: BaseVideoExportOptions,
      speechProgress?: number,
    ) => {
      drawSystemDesignVideoFrame(ctx, width, height, palette, scenario, stepIdx, subProgress, finaleRatio, options, {
        iconStyle,
        customNodeIcons: activeCustomIcons,
        speechProgress,
        cameraAzimuth: cameraAutoOrbit ? undefined : cameraAzimuth,
        cameraElevation: cameraAutoOrbit ? undefined : cameraElevation,
      });
    },
    [scenario, iconStyle, activeCustomIcons, cameraAutoOrbit, cameraAzimuth, cameraElevation],
  );

  const handleBeforeSingleRecord = useCallback(async () => {
    await preloadScenarioIcons(scenario, iconStyle, activeCustomIcons);
  }, [scenario, iconStyle, activeCustomIcons]);

  const buildOfflineAudio = useCallback(
    (
      _sampledIndices: number[],
      _stepDurMs: number,
      mainDurationMs: number,
      stepTimings?: StepTimingSlot[],
    ) => buildSystemDesignOfflineAudioNotes(scenario, mainDurationMs, stepTimings),
    [scenario],
  );

  const buildVoiceoverCues = useCallback(
    (_sampledIndices: number[], _stepDurMs: number, mainDurationMs: number) =>
      buildSystemDesignVoiceoverCues(scenario, mainDurationMs, lang),
    [scenario, lang],
  );

  // Offline & AI Generators
  const handleOfflineGenerate = () => {
    const generated = synthesizeScenarioFromPrompt({
      prompt: genPrompt,
      preferredKind: genKind,
      category: genCategory,
      stepCount: genSteps,
      lang,
    });
    selectScenario(generated);
    setGenMsg({
      ok: true,
      text: `Scénario "${generated.title}" (${lang.toUpperCase()}) généré hors-ligne ! Tu peux l’ajuster, le sauvegarder ou l’exporter en 4K.`,
    });
  };

  const handleAiGenerate = async () => {
    if (!genPrompt.trim() || aiLoading) return;
    setAiLoading(true);
    setGenMsg(null);
    try {
      const { algoStudioApi } = await import('../api');
      const prompt = buildAiScenarioPrompt(genPrompt.trim(), genKind, lang);
      const res = await algoStudioApi.runAiTextAction({
        action: 'custom',
        text: genPrompt.trim(),
        customPrompt: prompt,
      });
      const parsed = parseScenarioBatchJson(res.result_text);
      if (!parsed.ok) {
        setGenMsg({ ok: false, text: `Réponse IA non conforme (${res.provider}/${res.model}) : ${parsed.error}` });
      } else {
        selectScenario(parsed.scenarios[0]);
        setGenMsg({
          ok: true,
          text: `Généré via IA (${res.provider} · ${res.model}) : "${parsed.scenarios[0].title}" !`,
        });
      }
    } catch (err) {
      setGenMsg({
        ok: false,
        text: `IA indisponible (${err instanceof Error ? err.message : String(err)}). Astuce : utilisez « Générer Hors-Ligne ».`,
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopySchemaPrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildAiScenarioPrompt(genPrompt || 'TON SUJET ICI', genKind, lang));
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 1600);
    } catch {}
  };

  // JSON apply & bulk file import/export
  const handleApplyJson = () => {
    const res = parseScenarioBatchJson(jsonText);
    if (!res.ok) {
      setJsonFeedback({ ok: false, text: res.error });
      return;
    }
    if (res.scenarios.length === 1) {
      selectScenario(res.scenarios[0]);
      setJsonFeedback({ ok: true, text: `Scénario "${res.scenarios[0].title}" appliqué sur la scène !` });
    } else {
      setCustomScenarios((prev) => {
        const map = new Map(prev.map((s) => [s.id, s]));
        for (const sc of res.scenarios) map.set(sc.id, sc);
        const next = Array.from(map.values());
        persistSavedScenarios(next);
        return next;
      });
      selectScenario(res.scenarios[0]);
      setBatchSelectedIds((prev) => Array.from(new Set([...res.scenarios.map((s) => s.id), ...prev])));
      setJsonFeedback({
        ok: true,
        text: `${res.scenarios.length} scénarios importés dans Mes Scénarios et prêts pour l’export par lot !`,
      });
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result ?? '');
      setJsonText(txt);
      const res = parseScenarioBatchJson(txt);
      if (!res.ok) {
        setJsonFeedback({ ok: false, text: res.error });
        return;
      }
      setCustomScenarios((prev) => {
        const map = new Map(prev.map((s) => [s.id, s]));
        for (const sc of res.scenarios) map.set(sc.id, sc);
        const next = Array.from(map.values());
        persistSavedScenarios(next);
        return next;
      });
      selectScenario(res.scenarios[0]);
      setBatchSelectedIds(res.scenarios.map((s) => s.id));
      setJsonFeedback({
        ok: true,
        text: `${res.scenarios.length} scénario(s) chargé(s) depuis ${file.name} !`,
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(scenario, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cryptinel_archi_${scenario.id}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Batch Mass Video Exporter (10, 30, 100+ videos sequentially!)
  const handleRunBatchExport = async () => {
    if (batchRunning) return;
    const queue = allScenarios.filter((s) => batchSelectedIds.includes(s.id));
    if (queue.length === 0) return;

    setBatchRunning(true);
    setBatchResults([]);
    setBatchPct(1);
    const ctrl = new AbortController();
    batchAbortRef.current = ctrl;

    for (let i = 0; i < queue.length; i++) {
      if (ctrl.signal.aborted) break;
      const sc = queue[i];
      const scCustomIcons = customNodeIconsByScenario[sc.id];
      setBatchStatus(`Vidéo ${i + 1}/${queue.length} [${lang.toUpperCase()}] : préchargement icônes ${sc.title}…`);
      await preloadScenarioIcons(sc, iconStyle, scCustomIcons);
      const opts: BaseVideoExportOptions = {
        format: batchFormat,
        quality: batchQuality,
        fps: batchFps,
        bitrateMbps: VIDEO_QUALITIES[batchQuality].defaultBitrateMbps,
        encodeMode: batchEngine,
        includeIntroOutro: batchIntroOutro,
        includeCallouts: true,
        includeSubtitles: batchSubtitles,
        includeVoiceover: batchVoiceover,
        voiceId: resolveVoiceIdForLang(voicePrefs, lang),
        voiceSpeed: voicePrefs.speed,
        ambientMusic: batchAmbient,
        targetDurationSec: sc.defaultDurationSec,
        theme: previewTheme,
        includeSound: batchSound,
        soundProfile: 'classic',
        title: sc.title,
        subtitle: sc.subtitle,
        watermark,
        lang,
        introTag: lang === 'en' ? 'SYSTEM DESIGN STUDIO · CRYPTINEL' : 'STUDIO ARCHITECTURE · CRYPTINEL',
      };
      try {
        const res = await recordUniversalSceneVideo({
          filePrefix: `archi_${sc.id}_${lang}`,
          totalSteps: getScenarioTotalSteps(sc),
          options: opts,
          getOutroSummary: () => sc.outroTakeaways,
          renderFrame: (ctx, w, h, sIdx, subP, finR, pal, speechP) => {
            drawSystemDesignVideoFrame(ctx, w, h, pal, sc, sIdx, subP, finR, opts, {
              iconStyle,
              customNodeIcons: scCustomIcons,
              speechProgress: speechP,
            });
          },
          buildOfflineAudioNotes: (_si, _sd, mainMs, stepTimings) =>
            buildSystemDesignOfflineAudioNotes(sc, mainMs, stepTimings),
          buildVoiceoverCues: (_si, _sd, mainMs) => buildSystemDesignVoiceoverCues(sc, mainMs, lang),
          onProgress: (p, lbl) => {
            const overall = Math.round(((i + p / 100) / queue.length) * 100);
            setBatchPct(Math.max(1, Math.min(99, overall)));
            setBatchStatus(`Vidéo ${i + 1}/${queue.length} (${sc.title}) · ${lbl}`);
          },
          signal: ctrl.signal,
        });

        if (!res.savedPath && res.blob.size > 0) {
          const url = URL.createObjectURL(res.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = res.filename;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        }

        setBatchResults((prev) => [
          ...prev,
          {
            title: sc.title,
            ok: true,
            detail: res.savedPath ?? `${res.filename} (${Math.round(res.blob.size / 1024)} Ko)`,
          },
        ]);
      } catch (err) {
        if (ctrl.signal.aborted) break;
        setBatchResults((prev) => [
          ...prev,
          { title: sc.title, ok: false, detail: err instanceof Error ? err.message : String(err) },
        ]);
      }
    }

    setBatchPct(ctrl.signal.aborted ? 0 : 100);
    setBatchStatus(
      ctrl.signal.aborted
        ? 'Export par lot annulé.'
        : `Lot terminé : ${queue.length} vidéo(s) traitée(s) !`,
    );
    setBatchRunning(false);
  };

  const activeStoryboardStep =
    scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine'
      ? Math.min(scenario.steps.length - 1, Math.floor(progress * scenario.steps.length))
      : 0;

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Studio Header & Quick Actions */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white text-sm">
              Studio Vidéo Architecture, Git, Docker &amp; Réseau
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-white/10 font-mono text-[10px] text-blue-300">
              {allScenarios.length} scénarios ({allScenarios.length * 2} vidéos FR+EN · {customScenarios.length} perso){packsLoading ? ' · chargement packs…' : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Bilingual FR / EN Switcher (FR default, EN preserved for international publishing!) */}
            <div className="inline-flex items-center rounded-lg bg-slate-900 border border-white/15 p-0.5 font-mono text-[10.5px]">
              <span className="px-1.5 text-slate-400 inline-flex items-center gap-1">
                <Globe className="w-3 h-3 text-blue-400" />
              </span>
              {(['fr', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleToggleLang(code)}
                  className={`px-2 py-1 rounded font-bold cursor-pointer ${
                    lang === code
                      ? 'bg-[#e5484d] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPreviewSubtitles((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-bold cursor-pointer ${
                previewSubtitles
                  ? 'bg-blue-600/25 border-blue-500 text-blue-200'
                  : 'bg-slate-900 border-white/10 text-slate-300 hover:text-white'
              }`}
              title="Sous-titres dynamiques karaoké mot-à-mot sur le Canvas"
            >
              <Subtitles className="w-3.5 h-3.5" />
              Karaoké : {previewSubtitles ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-bold cursor-pointer ${
                soundEnabled
                  ? 'bg-[#e5484d]/20 border-[#e5484d] text-[#ff8a8a]'
                  : 'bg-slate-900 border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Son : {soundEnabled ? 'ON' : 'OFF'}
            </button>
            <div className="inline-flex items-center rounded-lg bg-slate-900 border border-white/15 p-0.5 font-mono text-[10.5px]">
              <select
                value={carouselFormat}
                onChange={(e) => setCarouselFormat(e.target.value as CarouselFormatId)}
                disabled={carouselBusy}
                className="px-1.5 py-1 bg-transparent text-slate-300 text-[10px] outline-none"
                title="Format du Carrousel LinkedIn / Instagram"
              >
                <option value="insta_4_5" className="bg-slate-950">4:5</option>
                <option value="square_1_1" className="bg-slate-950">1:1</option>
              </select>
              <button
                type="button"
                disabled={carouselBusy}
                onClick={() => handleExportCarousel('pdf')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 text-slate-200 font-semibold cursor-pointer disabled:opacity-40"
                title="Exporter Carrousel LinkedIn (PDF HD multi-slides)"
              >
                {carouselBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileText className="w-3 h-3 text-[#e5484d]" />}
                Carrousel PDF
              </button>
              <button
                type="button"
                disabled={carouselBusy}
                onClick={() => handleExportCarousel('png_zip')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 text-slate-200 font-semibold cursor-pointer disabled:opacity-40"
                title="Exporter Carrousel Instagram (Archive ZIP PNG)"
              >
                <Download className="w-3 h-3 text-blue-400" />
                PNG .zip
              </button>
            </div>
            <button
              type="button"
              onClick={() => setWorkbenchTab('batch')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-blue-400" />
              Export en Lot ({batchSelectedIds.length})
            </button>
            <button
              type="button"
              onClick={() => setVideoModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white font-bold cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              Exporter Vidéo HD / 4K
            </button>
          </div>
        </div>

        {/* 4-Style Visual Pack Selector (Isometric 3D Anatomy + 3D Ultra-Realistic + Official Tech SVGs + Neon Vector) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
            <span className="inline-flex items-center gap-1 text-slate-400 mr-1">
              <Box className="w-3.5 h-3.5 text-[#e5484d]" />
              Style visuel :
            </span>
            {(['anatomy_iso', 'realistic_3d', 'tech_svg', 'neon'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setIconStyle(st)}
                className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                  iconStyle === st
                    ? 'bg-[#e5484d] border-[#e5484d] text-white'
                    : st === 'anatomy_iso'
                    ? 'bg-slate-900 border-blue-500/50 text-blue-200 hover:bg-slate-800 hover:text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {ARCH_ICON_STYLE_LABELS[st]}
              </button>
            ))}
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            {carouselStatus ? (
              <strong className="text-blue-300">{carouselStatus}</strong>
            ) : (
              <>
                Langue active : <strong className="text-white">{lang === 'fr' ? 'Français (FR)' : 'English (EN)'}</strong> · + import PNG/SVG par nœud dans l’Éditeur
              </>
            )}
          </span>
        </div>

        {/* Category & Search Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher : Git Rebase, Docker, Kubernetes, Kafka, Redis, TCP, OAuth, gRPC…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-white font-mono text-[11px]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 font-mono text-[10.5px]">
            {(
              [
                ['all', `Tous (${categoryCounts.all ?? 0})`],
                ['machines3d', `Machines 3D (${categoryCounts.machines3d ?? 0})`],
                ['masterclass60', `1 min (${categoryCounts.masterclass60 ?? 0})`],
                ['git_github', `Git & GitHub (${categoryCounts.git_github ?? 0})`],
                ['docker_k8s', `Docker & K8s (${categoryCounts.docker_k8s ?? 0})`],
                ['network', `Réseau (${categoryCounts.network ?? 0})`],
                ['backend', `Backend (${categoryCounts.backend ?? 0})`],
                ['api', `API (${categoryCounts.api ?? 0})`],
                ['frontend', `Frontend (${categoryCounts.frontend ?? 0})`],
                ['security', `Sécurité (${categoryCounts.security ?? 0})`],
                ['devops', `DevOps (${categoryCounts.devops ?? 0})`],
                ['custom', `Perso (${categoryCounts.custom ?? 0})`],
              ] as const
            ).map(([cid, clbl]) => (
              <button
                key={cid}
                type="button"
                onClick={() => setCatFilter(cid)}
                className={`px-2 py-1 rounded border cursor-pointer ${
                  catFilter === cid
                    ? cid === 'masterclass60' || cid === 'machines3d'
                      ? 'bg-[#e5484d] border-[#e5484d] text-white font-bold'
                      : 'bg-blue-600 border-blue-500 text-white font-bold'
                    : cid === 'machines3d'
                    ? 'bg-slate-900 border-blue-500/60 text-blue-200 hover:bg-slate-800 font-semibold'
                    : cid === 'masterclass60'
                    ? 'bg-slate-900 border-[#e5484d]/50 text-[#ff8a8a] hover:bg-slate-800 font-semibold'
                    : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {clbl}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 font-mono text-[10.5px]">
            {(
              [
                ['all', 'Tous styles'],
                ['anatomy_machine', 'Machine 3D'],
                ['storyboard', 'Storyboard 1/N'],
                ['duel', 'Duel 1v1'],
              ] as const
            ).map(([kid, klbl]) => (
              <button
                key={kid}
                type="button"
                onClick={() => setKindFilter(kid)}
                className={`px-2 py-1 rounded border cursor-pointer ${
                  kindFilter === kid
                    ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a] font-bold'
                    : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {klbl}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Scenario Catalog Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 max-h-44 overflow-y-auto pr-1">
          {filteredLibrary.map((sc) => {
            const active = sc.id === scenario.id;
            const isCustom = customIdSet.has(sc.id);
            return (
              <div
                key={sc.id}
                onClick={() => selectScenario(sc)}
                className={`p-2 rounded-lg border cursor-pointer transition-colors flex flex-col justify-between gap-1 ${
                  active
                    ? 'bg-[#e5484d]/20 border-[#e5484d] text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-mono text-[9.5px]">
                  <div className="flex items-center gap-1 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold ${
                        sc.kind === 'anatomy_machine'
                          ? 'bg-[#e5484d]/25 text-[#ff8a8a] border border-[#e5484d]/60'
                          : sc.kind === 'duel'
                          ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40'
                          : 'bg-slate-950 text-slate-300 border border-white/10'
                      }`}
                    >
                      {sc.kind === 'anatomy_machine'
                        ? `3D · 1/${sc.steps.length}`
                        : sc.kind === 'duel'
                        ? 'DUEL 1V1'
                        : `1/${sc.steps.length} ÉTAPES`}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold ${
                        sc.defaultDurationSec >= 60
                          ? 'bg-[#e5484d]/25 text-[#ff8a8a] border border-[#e5484d]/50'
                          : 'bg-slate-950 text-slate-400 border border-white/10'
                      }`}
                    >
                      {sc.defaultDurationSec}s
                    </span>
                  </div>
                  {isCustom && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        deleteCustomScenario(sc.id);
                      }}
                      title="Supprimer de Mes Scénarios"
                      className="text-slate-400 hover:text-[#ff8a8a] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="font-bold text-[11.5px] leading-tight truncate">{sc.title}</div>
                <div className="text-[10px] text-slate-400 truncate">{sc.subtitle}</div>
              </div>
            );
          })}
          {filteredLibrary.length === 0 && (
            <div className="col-span-full p-4 text-center font-mono text-slate-400">
              Aucun scénario trouvé. Utilise l’onglet « Créateur Infini » pour générer ce sujet en 1 clic !
            </div>
          )}
        </div>
      </div>

      {/* 2. Main Split Workspace: Live Video Stage (Left) + Visual/AI/JSON/Batch Workbench (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Live 60 FPS Preview & Transport */}
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
              {(Object.keys(VIDEO_FORMATS) as VideoFormatId[]).map((fid) => (
                <button
                  key={fid}
                  type="button"
                  onClick={() => setPreviewFormat(fid)}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    previewFormat === fid
                      ? 'bg-[#e5484d] border-[#e5484d] text-white font-bold'
                      : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {VIDEO_FORMATS[fid].label.split(' ')[0]}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
              <select
                value={previewTheme}
                onChange={(e) => setPreviewTheme(e.target.value as VideoThemeId)}
                className="px-2 py-1 rounded bg-slate-900 border border-white/10 text-white"
              >
                {(Object.keys(VIDEO_THEMES) as VideoThemeId[]).map((tid) => (
                  <option key={tid} value={tid}>
                    Thème : {VIDEO_THEMES[tid].name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setCombineSoftwareTheme((v) => !v)}
                className={`px-2 py-1 rounded border cursor-pointer ${
                  combineSoftwareTheme
                    ? 'bg-[#e5484d]/20 border-[#e5484d] text-[#ff8a8a]'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
                title="Combiner avec le thème du logiciel"
              >
                Combiner logiciel : {combineSoftwareTheme ? 'OUI' : 'NON'}
              </button>
              <input
                type="text"
                value={watermark}
                onChange={(e) => setWatermark(e.target.value)}
                placeholder="@watermark"
                className="w-32 px-2 py-1 rounded bg-slate-900 border border-white/10 text-white"
              />
            </div>
          </div>

          {/* Interactive 3D Camera Controls (Anatomy Mechanical Machines) */}
          {scenario.kind === 'anatomy_machine' && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 font-mono text-[10.5px]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1 text-blue-300 font-bold">
                  <Box className="w-3.5 h-3.5 text-[#e5484d]" />
                  Caméra 3D
                </span>
                <label className="inline-flex items-center gap-1.5 text-slate-300">
                  <span>Azimut {cameraAzimuth}°</span>
                  <input
                    type="range"
                    min={15}
                    max={75}
                    value={cameraAzimuth}
                    onChange={(e) => {
                      setCameraAutoOrbit(false);
                      setCameraAzimuth(Number(e.target.value));
                    }}
                    className="w-20 accent-[#e5484d] cursor-pointer"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-300">
                  <span>Élév. {cameraElevation}°</span>
                  <input
                    type="range"
                    min={18}
                    max={52}
                    value={cameraElevation}
                    onChange={(e) => {
                      setCameraAutoOrbit(false);
                      setCameraElevation(Number(e.target.value));
                    }}
                    className="w-20 accent-blue-500 cursor-pointer"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCameraAutoOrbit(true);
                  setCameraAzimuth(45);
                  setCameraElevation(30);
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
                  cameraAutoOrbit
                    ? 'bg-blue-600/25 border-blue-500 text-blue-200 font-bold'
                    : 'bg-slate-950 border-white/15 text-slate-300 hover:text-white'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                {cameraAutoOrbit ? 'Orbite Auto' : 'Réinitialiser Auto'}
              </button>
            </div>
          )}

          {/* Interactive Canvas Drag & Drop / Link Toolbar (Storyboard) */}
          {scenario.kind === 'storyboard' && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 font-mono text-[10.5px]">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['preview', 'Aperçu', MousePointer2],
                    ['move', 'Déplacer nœuds', Move],
                    ['connect', 'Relier 2 nœuds', Link2],
                  ] as const
                ).map(([toolId, lbl, ToolIcon]) => (
                  <button
                    key={toolId}
                    type="button"
                    onClick={() => {
                      setCanvasTool(toolId);
                      setConnectFromNodeId(null);
                      if (toolId !== 'preview') setPlaying(false);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-bold cursor-pointer ${
                      canvasTool === toolId
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-950 border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <ToolIcon className="w-3 h-3" />
                    {lbl}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleAddCanvasNode}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[#e5484d]" />
                  Nœud
                </button>
              </div>
              <span className="text-[10px] text-slate-400">
                {canvasTool === 'move'
                  ? 'Glisse directement un nœud sur le Canvas'
                  : canvasTool === 'connect'
                  ? connectFromNodeId
                    ? 'Clique sur le 2e nœud pour créer/supprimer le lien'
                    : 'Clique sur le 1er nœud à relier'
                  : 'Mode lecture temps réel'}
              </span>
            </div>
          )}

          <div className="flex-1 rounded-xl bg-slate-900 border border-white/10 p-3 flex items-center justify-center min-h-[460px]">
            <canvas
              ref={stageCanvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              className={`rounded-xl border border-white/15 shadow-xl max-h-[540px] max-w-full object-contain bg-slate-950 ${
                canvasTool === 'move'
                  ? 'cursor-grab active:cursor-grabbing'
                  : canvasTool === 'connect'
                  ? 'cursor-crosshair'
                  : ''
              }`}
              style={{ aspectRatio: VIDEO_FORMATS[previewFormat].aspectCss }}
            />
          </div>

          {/* Inline Selected Node Inspector when editing on Canvas */}
          {scenario.kind === 'storyboard' &&
            canvasTool !== 'preview' &&
            selectedNodeId &&
            (() => {
              const selNode = scenario.nodes.find((n) => n.id === selectedNodeId);
              if (!selNode) return null;
              return (
                <div className="p-2 rounded-lg bg-slate-900 border border-[#e5484d]/50 flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                  <span className="text-[#ff8a8a] font-bold">Nœud ({selNode.x}%, {selNode.y}%)</span>
                  <input
                    type="text"
                    value={selNode.label}
                    onChange={(e) => {
                      const sb = scenario as StoryboardScenario;
                      setScenario({
                        ...sb,
                        nodes: sb.nodes.map((n) => (n.id === selNode.id ? { ...n, label: e.target.value } : n)),
                      });
                    }}
                    className="flex-1 min-w-[110px] px-2 py-1 rounded bg-slate-950 border border-white/10 text-white"
                  />
                  <select
                    value={selNode.color}
                    onChange={(e) => {
                      const sb = scenario as StoryboardScenario;
                      setScenario({
                        ...sb,
                        nodes: sb.nodes.map((n) =>
                          n.id === selNode.id ? { ...n, color: e.target.value as ArchColorToken } : n,
                        ),
                      });
                    }}
                    className="px-1.5 py-1 rounded bg-slate-950 border border-white/10 text-slate-200"
                  >
                    {(['blue', 'cyan', 'violet', 'amber', 'lime', 'rose', 'red'] as ArchColorToken[]).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    value={selNode.shape ?? 'box'}
                    onChange={(e) => {
                      const sb = scenario as StoryboardScenario;
                      setScenario({
                        ...sb,
                        nodes: sb.nodes.map((n) =>
                          n.id === selNode.id ? { ...n, shape: e.target.value as 'box' | 'pill' | 'hex' } : n,
                        ),
                      });
                    }}
                    className="px-1.5 py-1 rounded bg-slate-950 border border-white/10 text-slate-200"
                  >
                    <option value="box">Boîte</option>
                    <option value="pill">Pilule</option>
                    <option value="hex">Hexagone</option>
                  </select>
                  {scenario.nodes.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const sb = scenario as StoryboardScenario;
                        const keptEdges = sb.edges.filter((e) => e.from !== selNode.id && e.to !== selNode.id);
                        const keptEdgeIds = new Set(keptEdges.map((e) => e.id));
                        setScenario({
                          ...sb,
                          nodes: sb.nodes.filter((n) => n.id !== selNode.id),
                          edges: keptEdges,
                          steps: sb.steps.map((st) => ({
                            ...st,
                            packets: st.packets?.filter((p) => keptEdgeIds.has(p.edgeId)),
                          })),
                        });
                        setSelectedNodeId(null);
                      }}
                      className="p-1 rounded bg-slate-950 border border-white/10 text-slate-400 hover:text-[#ff8a8a] cursor-pointer"
                      title="Supprimer ce nœud"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })()}

          {/* Transport Bar */}
          <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setProgress(0);
                  }}
                  className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpStoryboardStep(-1)}
                  className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  <StepBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : 'Lire'}
                </button>
                <button
                  type="button"
                  onClick={() => jumpStoryboardStep(1)}
                  className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  <StepForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setProgress(0.96);
                  }}
                  className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1 font-mono text-[10.5px]">
                {[0.5, 1, 1.5].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpeedMult(sp)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      speedMult === sp
                        ? 'bg-[#e5484d]/20 border-[#e5484d] text-[#ff8a8a] font-bold'
                        : 'bg-slate-950 border-white/10 text-slate-400'
                    }`}
                  >
                    {sp}×
                  </button>
                ))}
                <span className="ml-1 text-slate-300 font-bold">
                  {scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine'
                    ? `${activeStoryboardStep + 1}/${scenario.steps.length}`
                    : `${Math.round(progress * 100)}%`}
                </span>
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(progress * 1000)}
              onChange={(e) => {
                setPlaying(false);
                setProgress(Number(e.target.value) / 1000);
              }}
              className="w-full accent-[#e5484d] cursor-pointer"
            />

            {(scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine') && (
              <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                {scenario.steps.map((st, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setProgress((idx + 0.55) / scenario.steps.length);
                    }}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      idx === activeStoryboardStep
                        ? 'bg-[#e5484d] border-[#e5484d] text-white font-bold'
                        : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {idx + 1}/{scenario.steps.length} {st.badge}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: 4-Tab Workbench (Visual Editor / Infinite Generator / JSON / Batch) */}
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3 flex flex-col">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 pb-2.5 font-mono text-[11px]">
            {(
              [
                ['visual', 'Éditeur Visuel', SlidersHorizontal],
                ['generator', 'Créateur Infini', Wand2],
                ['voices', 'Voix IA', Mic],
                ['social', 'Post & Hooks', Hash],
                ['json', 'JSON & Import', Code2],
                ['batch', `Export Lot (${batchSelectedIds.length})`, Download],
              ] as const
            ).map(([tid, tlbl, Icon]) => (
              <button
                key={tid}
                type="button"
                onClick={() => setWorkbenchTab(tid)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${
                  workbenchTab === tid
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tlbl}
              </button>
            ))}
          </div>

          {/* SUB-TAB 1: VISUAL EDITOR */}
          {workbenchTab === 'visual' && (
            <div className="space-y-3 overflow-y-auto max-h-[590px] pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono">
                <div className="space-y-1">
                  <label className="text-[10.5px] text-slate-400">Titre principal</label>
                  <input
                    type="text"
                    value={scenario.title}
                    onChange={(e) => setScenario({ ...scenario, title: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10.5px] text-slate-400">Sous-titre</label>
                  <input
                    type="text"
                    value={scenario.subtitle}
                    onChange={(e) => setScenario({ ...scenario, subtitle: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10.5px] text-slate-400">Durée recommandée (sec)</label>
                  <input
                    type="number"
                    min={8}
                    max={90}
                    value={scenario.defaultDurationSec}
                    onChange={(e) =>
                      setScenario({
                        ...scenario,
                        defaultDurationSec: Math.max(8, Math.min(90, Number(e.target.value) || 20)),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10.5px] text-slate-400">Couleur bandeau titre</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={scenario.accentHex || '#f59e0b'}
                      onChange={(e) => setScenario({ ...scenario, accentHex: e.target.value })}
                      className="w-9 h-8 rounded border border-white/15 bg-slate-900 cursor-pointer"
                    />
                    <span className="text-slate-300">{scenario.accentHex || 'Auto thème'}</span>
                  </div>
                </div>
              </div>

              {scenario.kind === 'storyboard' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">Étapes du Storyboard ({scenario.steps.length})</span>
                    <button
                      type="button"
                      onClick={() => {
                        const sb = scenario as StoryboardScenario;
                        const nextSteps = [
                          ...sb.steps,
                          {
                            badge: `ÉTAPE ${sb.steps.length + 1}`,
                            caption: 'Nouvelle étape explicative',
                            soundCue: 'send' as const,
                          },
                        ];
                        setScenario({ ...sb, steps: nextSteps });
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-mono text-[10.5px] cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-[#e5484d]" />
                      Ajouter étape
                    </button>
                  </div>
                  <div className="space-y-2">
                    {scenario.steps.map((st, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-lg border space-y-1.5 font-mono text-[11px] ${
                          idx === activeStoryboardStep
                            ? 'bg-slate-900 border-[#e5484d]/60'
                            : 'bg-slate-900/60 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#ff8a8a] font-bold w-8">{idx + 1}/{scenario.steps.length}</span>
                          <input
                            type="text"
                            value={st.badge}
                            onChange={(e) => {
                              const next = scenario.steps.map((x, i) => (i === idx ? { ...x, badge: e.target.value } : x));
                              setScenario({ ...scenario, steps: next });
                            }}
                            className="flex-1 px-2 py-1 rounded bg-slate-950 border border-white/10 text-white font-bold"
                          />
                          <select
                            value={st.soundCue ?? 'send'}
                            onChange={(e) => {
                              const val = e.target.value as 'step' | 'send' | 'lock' | 'error' | 'retry' | 'success';
                              const next = scenario.steps.map((x, i) => (i === idx ? { ...x, soundCue: val } : x));
                              setScenario({ ...scenario, steps: next });
                            }}
                            className="px-1.5 py-1 rounded bg-slate-950 border border-white/10 text-slate-200 text-[10px]"
                          >
                            <option value="send">Son : Envoi</option>
                            <option value="step">Son : Clic</option>
                            <option value="lock">Son : Verrou TLS</option>
                            <option value="error">Son : Erreur</option>
                            <option value="retry">Son : Retry</option>
                            <option value="success">Son : Succès</option>
                          </select>
                          {scenario.steps.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = scenario.steps.filter((_, i) => i !== idx);
                                setScenario({ ...scenario, steps: next });
                              }}
                              className="p-1 rounded bg-slate-950 border border-white/10 text-slate-400 hover:text-[#ff8a8a] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={st.caption}
                          onChange={(e) => {
                            const next = scenario.steps.map((x, i) => (i === idx ? { ...x, caption: e.target.value } : x));
                            setScenario({ ...scenario, steps: next });
                          }}
                          placeholder="Légende explicative en bas de carte"
                          className="w-full px-2 py-1 rounded bg-slate-950 border border-white/10 text-slate-200"
                        />
                        {/* Animated Packet Chips (+ Add / Remove without touching JSON) */}
                        <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[10px]">
                          <span className="text-slate-400">Paquets :</span>
                          {(st.packets ?? []).map((pkt, pIdx) => {
                            const ed = scenario.edges.find((e) => e.id === pkt.edgeId);
                            const fromN = scenario.nodes.find((n) => n.id === ed?.from)?.label || ed?.from || pkt.edgeId;
                            const toN = scenario.nodes.find((n) => n.id === ed?.to)?.label || ed?.to || '';
                            return (
                              <span
                                key={pIdx}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-950 border border-white/15 text-slate-200"
                              >
                                <span className="text-blue-300 font-bold">{pkt.label || 'PKT'}</span>
                                <span className="text-slate-500">{fromN}→{toN}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = scenario.steps.map((x, i) =>
                                      i === idx
                                        ? { ...x, packets: (x.packets ?? []).filter((_, j) => j !== pIdx) }
                                        : x,
                                    );
                                    setScenario({ ...scenario, steps: next });
                                  }}
                                  className="text-slate-400 hover:text-[#ff8a8a] cursor-pointer"
                                  title="Supprimer ce paquet"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </span>
                            );
                          })}
                          {scenario.edges.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const edge = scenario.edges[idx % scenario.edges.length];
                                const next = scenario.steps.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        packets: [
                                          ...(x.packets ?? []),
                                          { edgeId: edge.id, label: 'REQ', color: 'cyan' as ArchColorToken },
                                        ],
                                      }
                                    : x,
                                );
                                setScenario({ ...scenario, steps: next });
                              }}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-blue-300 cursor-pointer"
                            >
                              <Plus className="w-2.5 h-2.5" />
                              Paquet
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : scenario.kind === 'anatomy_machine' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">
                      Étapes de la Machine 3D ({scenario.steps.length})
                    </span>
                    <span className="font-mono text-[10px] text-blue-300">
                      {scenario.machineId}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {scenario.steps.map((st, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-lg border space-y-1.5 font-mono text-[11px] ${
                          idx === activeStoryboardStep
                            ? 'bg-slate-900 border-[#e5484d]/60'
                            : 'bg-slate-900/60 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#ff8a8a] font-bold w-8">
                            {idx + 1}/{scenario.steps.length}
                          </span>
                          <input
                            type="text"
                            value={st.badge}
                            onChange={(e) => {
                              const mach = scenario as AnatomyMachineScenario;
                              const next = mach.steps.map((x, i) =>
                                i === idx ? { ...x, badge: e.target.value } : x,
                              );
                              setScenario({ ...mach, steps: next });
                            }}
                            className="flex-1 px-2 py-1 rounded bg-slate-950 border border-white/10 text-white font-bold"
                          />
                          <select
                            value={st.soundCue ?? 'send'}
                            onChange={(e) => {
                              const mach = scenario as AnatomyMachineScenario;
                              const val = e.target.value as 'step' | 'send' | 'lock' | 'error' | 'retry' | 'success';
                              const next = mach.steps.map((x, i) =>
                                i === idx ? { ...x, soundCue: val } : x,
                              );
                              setScenario({ ...mach, steps: next });
                            }}
                            className="px-1.5 py-1 rounded bg-slate-950 border border-white/10 text-slate-200 text-[10px]"
                          >
                            <option value="send">Son : Envoi</option>
                            <option value="step">Son : Clic</option>
                            <option value="lock">Son : Verrou</option>
                            <option value="error">Son : Erreur</option>
                            <option value="retry">Son : Retry</option>
                            <option value="success">Son : Succès</option>
                          </select>
                        </div>
                        <input
                          type="text"
                          value={st.caption}
                          onChange={(e) => {
                            const mach = scenario as AnatomyMachineScenario;
                            const next = mach.steps.map((x, i) =>
                              i === idx ? { ...x, caption: e.target.value } : x,
                            );
                            setScenario({ ...mach, steps: next });
                          }}
                          placeholder="Narration / sous-titre affiché"
                          className="w-full px-2 py-1 rounded bg-slate-950 border border-white/10 text-slate-200"
                        />
                        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                          <input
                            type="text"
                            value={st.readoutLabel ?? ''}
                            onChange={(e) => {
                              const mach = scenario as AnatomyMachineScenario;
                              const next = mach.steps.map((x, i) =>
                                i === idx ? { ...x, readoutLabel: e.target.value } : x,
                              );
                              setScenario({ ...mach, steps: next });
                            }}
                            placeholder="Label télémétrie (ex. JETONS)"
                            className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-slate-300"
                          />
                          <input
                            type="text"
                            value={st.readoutValue ?? ''}
                            onChange={(e) => {
                              const mach = scenario as AnatomyMachineScenario;
                              const next = mach.steps.map((x, i) =>
                                i === idx ? { ...x, readoutValue: e.target.value } : x,
                              );
                              setScenario({ ...mach, steps: next });
                            }}
                            placeholder="Valeur télémétrie (ex. 4/4)"
                            className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-blue-300 font-bold"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 font-mono text-[11px]">
                  {(['left', 'right'] as const).map((side) => {
                    const lane = (scenario as DuelScenario)[side];
                    return (
                      <div key={side} className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-2">
                        <div className="font-bold text-white">
                          Colonne {side === 'left' ? 'Gauche (A)' : 'Droite (B)'}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={lane.name}
                            onChange={(e) =>
                              setScenario({
                                ...(scenario as DuelScenario),
                                [side]: { ...lane, name: e.target.value },
                              })
                            }
                            placeholder="Nom (ex. UDP)"
                            className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-white font-bold"
                          />
                          <input
                            type="text"
                            value={lane.subtitle}
                            onChange={(e) =>
                              setScenario({
                                ...(scenario as DuelScenario),
                                [side]: { ...lane, subtitle: e.target.value },
                              })
                            }
                            placeholder="Sous-titre"
                            className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-slate-300"
                          />
                          <input
                            type="text"
                            value={lane.verdictTitle}
                            onChange={(e) =>
                              setScenario({
                                ...(scenario as DuelScenario),
                                [side]: { ...lane, verdictTitle: e.target.value },
                              })
                            }
                            placeholder="Verdict principal"
                            className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-white"
                          />
                          <input
                            type="text"
                            value={lane.verdictSub}
                            onChange={(e) =>
                              setScenario({
                                ...(scenario as DuelScenario),
                                [side]: { ...lane, verdictSub: e.target.value },
                              })
                            }
                            placeholder="Sous-verdict"
                            className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-slate-300"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1 pt-1">
                          <span className="text-[10px] text-slate-400 mr-1">Pertes simulées :</span>
                          {lane.packets.map((pkt, pIdx) => (
                            <button
                              key={pIdx}
                              type="button"
                              onClick={() => {
                                const nextPkts = lane.packets.map((x, j) =>
                                  j === pIdx ? { ...x, drop: !x.drop } : x,
                                );
                                setScenario({
                                  ...(scenario as DuelScenario),
                                  [side]: { ...lane, packets: nextPkts },
                                });
                              }}
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                                pkt.drop
                                  ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                                  : 'bg-slate-950 border-white/10 text-slate-300'
                              }`}
                            >
                              {pkt.label} {pkt.drop ? '✕' : '✓'}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  <div className="space-y-1">
                    <label className="text-[10.5px] text-slate-400">Bandeau de conclusion en bas</label>
                    <input
                      type="text"
                      value={(scenario as DuelScenario).bottomTakeaway}
                      onChange={(e) =>
                        setScenario({ ...(scenario as DuelScenario), bottomTakeaway: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-white"
                    />
                  </div>
                </div>
              )}

              {/* Custom PNG/SVG Node Icon Overrides (Storyboards & Duels only) */}
              {scenario.kind !== 'anatomy_machine' && (
              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-2 font-mono">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white font-bold text-[11px] inline-flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5 text-[#e5484d]" />
                    Icônes personnalisées par composant (PNG / SVG)
                  </span>
                  <span className="text-[10px] text-slate-400">{ARCH_ICON_STYLE_LABELS[iconStyle]}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10.5px]">
                  {(scenario.kind === 'storyboard'
                    ? scenario.nodes.map((nd) => ({ id: nd.id, name: nd.label || nd.id }))
                    : [
                        { id: 'left_sender', name: `${scenario.left.name} · ${scenario.left.senderLabel}` },
                        { id: 'left_receiver', name: `${scenario.left.name} · ${scenario.left.receiverLabel}` },
                        { id: 'right_sender', name: `${scenario.right.name} · ${scenario.right.senderLabel}` },
                        { id: 'right_receiver', name: `${scenario.right.name} · ${scenario.right.receiverLabel}` },
                      ]
                  ).map((item) => {
                    const customSrc = activeCustomIcons?.[item.id];
                    return (
                      <div
                        key={item.id}
                        className="px-2 py-1.5 rounded bg-slate-950 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {customSrc && (
                            <img
                              src={customSrc}
                              alt={item.name}
                              className="w-5 h-5 rounded object-contain bg-slate-900 border border-white/15 shrink-0"
                            />
                          )}
                          <span className="truncate text-slate-200">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <label className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-blue-300 cursor-pointer">
                            Importer
                            <input
                              type="file"
                              accept="image/png,image/svg+xml,image/webp,image/jpeg"
                              onChange={(e) => {
                                handleUploadNodeIcon(item.id, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                          {customSrc && (
                            <button
                              type="button"
                              onClick={() => handleClearNodeIcon(item.id)}
                              title="Réinitialiser icône"
                              className="p-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-[#ff8a8a] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

              {/* Outro Recap Lines */}
              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-1.5 font-mono">
                <div className="text-white font-bold text-[11px]">Fiche récapitulative finale (4 points clés)</div>
                {scenario.outroTakeaways.slice(0, 4).map((line, i) => (
                  <input
                    key={i}
                    type="text"
                    value={line}
                    onChange={(e) => {
                      const next = [...scenario.outroTakeaways];
                      next[i] = e.target.value;
                      setScenario({ ...scenario, outroTakeaways: next });
                    }}
                    className="w-full px-2 py-1 rounded bg-slate-950 border border-white/10 text-slate-200 text-[10.5px]"
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={saveCurrentToCustom}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Sauvegarder dans Mes Scénarios
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#e5484d]" />
                  Exporter .json
                </button>
              </div>
              {genMsg && (
                <div
                  className={`p-2 rounded-lg border font-mono text-[10.5px] ${
                    genMsg.ok
                      ? 'bg-slate-900 border-blue-500/40 text-blue-200'
                      : 'bg-red-500/15 border-red-500/40 text-red-200'
                  }`}
                >
                  {genMsg.text}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 2: INFINITE GENERATOR (OFFLINE + CRYPTINEL AI) */}
          {workbenchTab === 'generator' && (
            <div className="space-y-3 overflow-y-auto max-h-[590px] pr-1">
              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 text-slate-300 space-y-1">
                <div className="font-bold text-white">Crée des milliers de vidéos sur n’importe quel sujet tech</div>
                <p className="text-[11px] text-slate-400">
                  Saisis un duel (<code className="text-blue-300">X vs Y</code>) ou un pipeline (<code className="text-blue-300">Client -&gt; CDN -&gt; API -&gt; Redis -&gt; SQL</code>) puis génère instantanément hors-ligne ou via l’IA locale.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-300">Sujet ou architecture à animer</label>
                <textarea
                  rows={3}
                  value={genPrompt}
                  onChange={(e) => setGenPrompt(e.target.value)}
                  placeholder="Ex: Kafka vs RabbitMQ — ou — Client -> API Gateway -> Auth -> Microservice -> Postgres"
                  className="w-full p-2.5 rounded-lg bg-slate-900 border border-white/15 text-white font-mono text-[11px]"
                />
                <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                  {VIRAL_IDEA_PROMPTS.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => setGenPrompt(idea)}
                      className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
                    >
                      {idea}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="space-y-1">
                  <label className="text-slate-400 text-[10px]">Format visuel</label>
                  <select
                    value={genKind}
                    onChange={(e) => setGenKind(e.target.value as 'auto' | 'storyboard' | 'duel')}
                    className="w-full px-2 py-1.5 rounded bg-slate-900 border border-white/10 text-white"
                  >
                    <option value="auto">Auto (détecte vs)</option>
                    <option value="storyboard">Storyboard 1/N</option>
                    <option value="duel">Duel 1v1 Paquets</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-400 text-[10px]">Catégorie</label>
                  <select
                    value={genCategory}
                    onChange={(e) => setGenCategory(e.target.value as SystemDesignCategory)}
                    className="w-full px-2 py-1.5 rounded bg-slate-900 border border-white/10 text-white"
                  >
                    {(Object.keys(CATEGORY_LABELS) as SystemDesignCategory[]).map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-400 text-[10px]">Étapes (Storyboard)</label>
                  <input
                    type="number"
                    min={4}
                    max={8}
                    value={genSteps}
                    onChange={(e) => setGenSteps(Math.max(4, Math.min(8, Number(e.target.value) || 5)))}
                    className="w-full px-2 py-1.5 rounded bg-slate-900 border border-white/10 text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleOfflineGenerate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white font-bold cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Générer Instantanément (Hors-Ligne)
                </button>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAiGenerate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Générer via IA locale
                </button>
                <button
                  type="button"
                  onClick={handleCopySchemaPrompt}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold cursor-pointer"
                >
                  {promptCopied ? <Check className="w-3.5 h-3.5 text-blue-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {promptCopied ? 'Prompt copié !' : 'Copier Prompt JSON (ChatGPT/Gemini)'}
                </button>
              </div>

              {genMsg && (
                <div
                  className={`p-2.5 rounded-lg border font-mono text-[11px] ${
                    genMsg.ok
                      ? 'bg-slate-900 border-blue-500/40 text-blue-200'
                      : 'bg-red-500/15 border-red-500/40 text-red-200'
                  }`}
                >
                  {genMsg.text}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 3: LOCAL PIPER NEURAL VOICE LIBRARY */}
          {workbenchTab === 'voices' && (
            <VoiceLibraryPanel
              activeLang={lang}
              prefs={voicePrefs}
              onChangePrefs={handleUpdateVoicePrefs}
              sampleCaption={
                scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine'
                  ? scenario.steps[activeStoryboardStep]?.caption
                  : scenario.bottomTakeaway
              }
            />
          )}

          {/* SUB-TAB 4: SOCIAL COPY, VIRAL HOOKS & HASHTAGS GENERATOR */}
          {workbenchTab === 'social' && (
            <div className="space-y-3 overflow-y-auto max-h-[590px] pr-1 font-mono text-[11px]">
              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white font-sans text-xs">
                    Générateur Description, Hooks &amp; Hashtags ({lang.toUpperCase()})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopySocial('full', activeSocialCopy.fullCopy)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#e5484d] hover:bg-[#d63d42] text-white font-bold cursor-pointer text-[10.5px]"
                    >
                      {socialCopiedKey === 'full' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {socialCopiedKey === 'full' ? 'Copié' : 'Copier tout'}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportBatchSocialCsv}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-white/15 text-blue-300 font-semibold cursor-pointer text-[10.5px]"
                    >
                      <FileSpreadsheet className="w-3 h-3" />
                      CSV ({batchSelectedIds.length || 1})
                    </button>
                  </div>
                </div>

                {/* Viral Hooks */}
                <div className="space-y-1">
                  <div className="text-[10px] text-slate-400">3 Hooks d’accroche (clique pour sélectionner) :</div>
                  {activeSocialCopy.hooks.map((hk, hIdx) => (
                    <button
                      key={hIdx}
                      type="button"
                      onClick={() => setSelectedHookIdx(hIdx)}
                      className={`w-full text-left px-2.5 py-1.5 rounded border cursor-pointer text-[10.5px] ${
                        selectedHookIdx === hIdx
                          ? 'bg-blue-600/20 border-blue-500 text-white font-semibold'
                          : 'bg-slate-950 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="text-[#ff8a8a] font-bold mr-1.5">Hook #{hIdx + 1}</span>
                      {hk}
                    </button>
                  ))}
                </div>

                {/* Title */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Titre vidéo / carrousel :</span>
                    <button
                      type="button"
                      onClick={() => handleCopySocial('title', activeSocialCopy.title)}
                      className="text-blue-300 hover:text-white cursor-pointer"
                    >
                      {socialCopiedKey === 'title' ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                  <div className="px-2.5 py-1.5 rounded bg-slate-950 border border-white/10 text-white font-bold">
                    {activeSocialCopy.title}
                  </div>
                </div>

                {/* Full Description */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Description prête à publier (TikTok / Reels / Shorts / LinkedIn) :</span>
                    <button
                      type="button"
                      onClick={() => handleCopySocial('desc', activeSocialCopy.description)}
                      className="text-blue-300 hover:text-white cursor-pointer"
                    >
                      {socialCopiedKey === 'desc' ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                  <textarea
                    readOnly
                    rows={10}
                    value={activeSocialCopy.description}
                    className="w-full p-2.5 rounded bg-slate-950 border border-white/10 text-slate-200 text-[10.5px] leading-relaxed"
                  />
                </div>

                {/* Hashtags */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Hashtags ciblés ({activeSocialCopy.hashtags.length}) :</span>
                    <button
                      type="button"
                      onClick={() => handleCopySocial('tags', activeSocialCopy.hashtags.join(' '))}
                      className="text-blue-300 hover:text-white cursor-pointer"
                    >
                      {socialCopiedKey === 'tags' ? 'Copié' : 'Copier Hashtags'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {activeSocialCopy.hashtags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-blue-300 text-[10px]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SUB-TAB 4: JSON EDITOR & BULK IMPORT */}
          {workbenchTab === 'json' && (
            <div className="space-y-2.5 flex-1 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400 font-mono text-[10.5px]">
                  Colle 1 scénario JSON ou un tableau <code className="text-white">[scénario1, scénario2, …]</code> pour importer en masse.
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-blue-400" />
                    Importer .json
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyJson}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#e5484d] hover:bg-[#d63d42] text-white font-bold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Appliquer
                  </button>
                </div>
              </div>
              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                spellCheck={false}
                className="w-full flex-1 min-h-[420px] p-3 rounded-lg bg-slate-900 border border-white/15 text-slate-200 font-mono text-[10.5px] leading-relaxed"
              />
              {jsonFeedback && (
                <div
                  className={`p-2 rounded-lg border font-mono text-[11px] ${
                    jsonFeedback.ok
                      ? 'bg-slate-900 border-blue-500/40 text-blue-200'
                      : 'bg-red-500/15 border-red-500/40 text-red-200'
                  }`}
                >
                  {jsonFeedback.text}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 4: BATCH MASS RENDER QUEUE */}
          {workbenchTab === 'batch' && (
            <div className="space-y-3 overflow-y-auto max-h-[590px] pr-1">
              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white">File d’export vidéo en masse (Batch)</span>
                  <div className="flex items-center gap-1 font-mono text-[10px]">
                    <button
                      type="button"
                      disabled={batchRunning}
                      onClick={() => setBatchSelectedIds(filteredLibrary.map((s) => s.id))}
                      className="px-2 py-0.5 rounded bg-slate-950 border border-white/15 text-slate-200 cursor-pointer"
                    >
                      Tout filtre ({filteredLibrary.length})
                    </button>
                    <button
                      type="button"
                      disabled={batchRunning}
                      onClick={() => setBatchSelectedIds([])}
                      className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-slate-400 cursor-pointer"
                    >
                      Vider
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10.5px]">
                  <select
                    disabled={batchRunning}
                    value={batchFormat}
                    onChange={(e) => setBatchFormat(e.target.value as VideoFormatId)}
                    className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-white"
                  >
                    {(Object.keys(VIDEO_FORMATS) as VideoFormatId[]).map((f) => (
                      <option key={f} value={f}>{VIDEO_FORMATS[f].label.split('—')[0].trim()}</option>
                    ))}
                  </select>
                  <select
                    disabled={batchRunning}
                    value={batchQuality}
                    onChange={(e) => setBatchQuality(e.target.value as VideoQualityId)}
                    className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-white"
                  >
                    {(Object.keys(VIDEO_QUALITIES) as VideoQualityId[]).map((q) => (
                      <option key={q} value={q}>{VIDEO_QUALITIES[q].short}</option>
                    ))}
                  </select>
                  <select
                    disabled={batchRunning}
                    value={batchFps}
                    onChange={(e) => setBatchFps(Number(e.target.value) as VideoFps)}
                    className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-white"
                  >
                    <option value={30}>30 FPS</option>
                    <option value={60}>60 FPS</option>
                  </select>
                  <select
                    disabled={batchRunning}
                    value={batchEngine}
                    onChange={(e) => setBatchEngine(e.target.value as VideoEncodeMode)}
                    className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-white"
                  >
                    {hasFfmpeg && <option value="ffmpeg_studio">FFmpeg CRF 14</option>}
                    <option value="webcodecs_mp4">Master MP4</option>
                    <option value="realtime_mp4">MP4 Direct PC</option>
                  </select>
                  {!hasFfmpeg && (
                    <button
                      type="button"
                      disabled={batchRunning || installingFfmpeg}
                      onClick={async () => {
                        setInstallingFfmpeg(true);
                        const res = await installTauriFfmpegStudio();
                        setInstallingFfmpeg(false);
                        if (res.available) {
                          setHasFfmpeg(true);
                          setBatchEngine('ffmpeg_studio');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
                    >
                      {installingFfmpeg ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                      {installingFfmpeg ? 'FFmpeg…' : 'Installer FFmpeg'}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => setBatchSound((v) => !v)}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      batchSound ? 'bg-[#e5484d]/20 border-[#e5484d]/60 text-[#ff8a8a]' : 'bg-slate-950 border-white/10 text-slate-400'
                    }`}
                  >
                    Audio Sound On : {batchSound ? 'OUI' : 'NON'}
                  </button>
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => setBatchIntroOutro((v) => !v)}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      batchIntroOutro ? 'bg-[#e5484d]/20 border-[#e5484d]/60 text-[#ff8a8a]' : 'bg-slate-950 border-white/10 text-slate-400'
                    }`}
                  >
                    Intro + Fiche Fin : {batchIntroOutro ? 'OUI' : 'NON'}
                  </button>
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => setBatchSubtitles((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                      batchSubtitles ? 'bg-blue-600/25 border-blue-500 text-blue-200' : 'bg-slate-950 border-white/10 text-slate-400'
                    }`}
                  >
                    <Subtitles className="w-3 h-3" />
                    Karaoké : {batchSubtitles ? 'OUI' : 'NON'}
                  </button>
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => setBatchVoiceover((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                      batchVoiceover ? 'bg-[#e5484d]/20 border-[#e5484d] text-[#ff8a8a]' : 'bg-slate-950 border-white/10 text-slate-400'
                    }`}
                  >
                    <Mic className="w-3 h-3" />
                    Voix-Off : {batchVoiceover ? 'OUI' : 'NON'}
                  </button>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-950 border border-white/10 text-slate-200">
                    <Music className="w-3 h-3 text-slate-400" />
                    <select
                      disabled={batchRunning}
                      value={batchAmbient}
                      onChange={(e) => setBatchAmbient(e.target.value as AmbientMusicStyle)}
                      className="bg-transparent text-white outline-none text-[10px]"
                    >
                      {(Object.keys(AMBIENT_MUSIC_LABELS) as AmbientMusicStyle[]).map((k) => (
                        <option key={k} value={k} className="bg-slate-950">{AMBIENT_MUSIC_LABELS[k]}</option>
                      ))}
                    </select>
                  </span>
                  <span className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-blue-300">
                    {lang.toUpperCase()} · {ARCH_ICON_STYLE_LABELS[iconStyle]}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto font-mono text-[10.5px]">
                {allScenarios.map((sc) => {
                  const checked = batchSelectedIds.includes(sc.id);
                  return (
                    <label
                      key={sc.id}
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-2 cursor-pointer ${
                        checked ? 'bg-slate-900 border-blue-500/50 text-white' : 'bg-slate-900/50 border-white/10 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={batchRunning}
                        checked={checked}
                        onChange={() =>
                          setBatchSelectedIds((prev) =>
                            prev.includes(sc.id) ? prev.filter((x) => x !== sc.id) : [...prev, sc.id],
                          )
                        }
                        className="accent-[#e5484d]"
                      />
                      <span className="truncate flex-1">{sc.title}</span>
                      <span className="text-[9.5px] text-slate-500">{sc.defaultDurationSec}s</span>
                    </label>
                  );
                })}
              </div>

              {batchRunning && (
                <div className="p-3 rounded-lg bg-slate-900 border border-[#e5484d]/50 space-y-1.5 font-mono">
                  <div className="flex items-center justify-between text-slate-200">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e5484d] shrink-0" />
                      <span className="truncate">{batchStatus}</span>
                    </span>
                    <strong className="text-[#ff8a8a]">{batchPct}%</strong>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                    <div className="h-full bg-[#e5484d] transition-all duration-150" style={{ width: `${batchPct}%` }} />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {!batchRunning ? (
                  <button
                    type="button"
                    disabled={batchSelectedIds.length === 0}
                    onClick={handleRunBatchExport}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] disabled:opacity-40 text-white font-bold cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Exporter le lot ({batchSelectedIds.length} vidéos)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => batchAbortRef.current?.abort()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 border border-white/15 text-white font-bold cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Annuler le lot
                  </button>
                )}
                <button
                  type="button"
                  disabled={batchSelectedIds.length === 0}
                  onClick={handleExportBatchSocialCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-white/15 text-blue-300 font-semibold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Exporter CSV Légendes &amp; Hooks ({batchSelectedIds.length})
                </button>
              </div>

              {batchResults.length > 0 && (
                <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 space-y-1 max-h-36 overflow-y-auto font-mono text-[10px]">
                  {batchResults.map((r, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-slate-300">
                      <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${r.ok ? 'text-blue-400' : 'text-[#e5484d]'}`} />
                      <strong className="text-white">{r.title}</strong>
                      <span className="text-slate-400 truncate">— {r.detail}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Single Video HD/2K/4K Export Modal (with synchronized Sound On audio + rich Outro Recap!) */}
      <UniversalVideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        filePrefix={`archi_${scenario.id}_${lang}`}
        defaultTitle={scenario.title}
        defaultSubtitle={scenario.subtitle}
        defaultDurationSec={scenario.defaultDurationSec}
        totalSteps={getScenarioTotalSteps(scenario)}
        outroSummary={scenario.outroTakeaways}
        lang={lang}
        introTag={lang === 'en' ? 'SYSTEM DESIGN STUDIO · CRYPTINEL' : 'STUDIO ARCHITECTURE · CRYPTINEL'}
        beforeRecord={handleBeforeSingleRecord}
        renderFrame={renderExportFrame}
        buildOfflineAudioNotes={buildOfflineAudio}
        buildVoiceoverCues={buildVoiceoverCues}
        socialCopy={activeSocialCopy}
      />
    </div>
  );
};

export default SystemDesignStudioTab;
