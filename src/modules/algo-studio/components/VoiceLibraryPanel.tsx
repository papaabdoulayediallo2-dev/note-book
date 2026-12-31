import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  HardDrive,
  Loader2,
  Mic,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { DownloadProgressBar, useMediaDownloadProgress } from '@shared';
import {
  deletePiperVoice,
  downloadPiperVoice,
  fetchPiperTtsStatus,
  installPiperEngine,
  type PiperTtsStatus,
  type PiperVoiceInfo,
  previewPiperVoice,
  resolveVoiceIdForLang,
  type VoiceSelectionPrefs,
} from '../mediaVideo/algoPiperVoiceClient';

export interface VoiceLibraryPanelProps {
  activeLang: 'fr' | 'en';
  prefs: VoiceSelectionPrefs;
  onChangePrefs: (next: VoiceSelectionPrefs) => void;
  sampleCaption?: string;
}

export const VoiceLibraryPanel: React.FC<VoiceLibraryPanelProps> = ({
  activeLang,
  prefs,
  onChangePrefs,
  sampleCaption,
}) => {
  const [status, setStatus] = useState<PiperTtsStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState<boolean>(true);
  const [langFilter, setLangFilter] = useState<'all' | 'fr' | 'en'>(activeLang);
  const [installingEngine, setInstallingEngine] = useState<boolean>(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [customSample, setCustomSample] = useState<string>('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mountedRef = useRef(true);
  const { byId: dlById, findByPrefix } = useMediaDownloadProgress();
  const piperEngineDl = dlById['piper:engine'];
  const piperVoiceDl = findByPrefix('piper:voice:');
  const activePiperDl = piperEngineDl ?? piperVoiceDl;
  const anyPiperBusy =
    installingEngine ||
    Boolean(downloadingId) ||
    Boolean(piperEngineDl?.active) ||
    Boolean(piperVoiceDl?.active);

  useEffect(() => {
    setLangFilter(activeLang);
  }, [activeLang]);

  const refresh = useCallback(async () => {
    setLoadingStatus(true);
    const st = await fetchPiperTtsStatus();
    if (!mountedRef.current) return;
    setStatus(st);
    setLoadingStatus(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();
    return () => {
      mountedRef.current = false;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [refresh]);

  const stopPreviewAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingId(null);
  };

  const handleInstallEngine = async () => {
    if (installingEngine) return;
    setInstallingEngine(true);
    setFeedback({ ok: true, text: 'Téléchargement du moteur Piper Windows (21 Mo)…' });
    try {
      const next = await installPiperEngine();
      setStatus(next);
      setFeedback({ ok: true, text: 'Moteur Piper Neural TTS installé localement ! Télécharge une voix ci-dessous.' });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setInstallingEngine(false);
    }
  };

  const handleDownloadVoice = async (voice: PiperVoiceInfo) => {
    if (downloadingId) return;
    setDownloadingId(voice.id);
    setFeedback({
      ok: true,
      text: `Téléchargement de la voix neurale ${voice.name} (~${voice.size_mb} Mo) depuis HuggingFace…`,
    });
    try {
      const next = await downloadPiperVoice(voice.id);
      setStatus(next);
      // Automatically select this newly installed voice for its language
      if (voice.lang === 'en') {
        onChangePrefs({ ...prefs, enVoiceId: voice.id });
      } else {
        onChangePrefs({ ...prefs, frVoiceId: voice.id });
      }
      setFeedback({
        ok: true,
        text: `Voix "${voice.name}" installée 100 % hors-ligne et activée pour ${voice.lang.toUpperCase()} !`,
      });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteVoice = async (voice: PiperVoiceInfo) => {
    stopPreviewAudio();
    try {
      const next = await deletePiperVoice(voice.id);
      setStatus(next);
      if (prefs.frVoiceId === voice.id) {
        onChangePrefs({ ...prefs, frVoiceId: 'auto' });
      } else if (prefs.enVoiceId === voice.id) {
        onChangePrefs({ ...prefs, enVoiceId: 'auto' });
      }
      setFeedback({ ok: true, text: `Modèle "${voice.name}" supprimé du disque.` });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    }
  };

  const handlePreviewVoice = async (voice: PiperVoiceInfo) => {
    if (playingId === voice.id) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();
    setPreviewingId(voice.id);
    setFeedback(null);
    try {
      const text = customSample.trim() || (voice.lang === activeLang ? sampleCaption : undefined);
      const dataUrl = await previewPiperVoice(voice.id, text, prefs.speed);
      if (!mountedRef.current) return;
      const audio = new Audio(dataUrl);
      audioRef.current = audio;
      setPlayingId(voice.id);
      audio.onended = () => setPlayingId((cur) => (cur === voice.id ? null : cur));
      audio.onerror = () => setPlayingId((cur) => (cur === voice.id ? null : cur));
      await audio.play();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setPreviewingId(null);
    }
  };

  const handleSelectVoice = (voice: PiperVoiceInfo) => {
    if (voice.lang === 'en') {
      onChangePrefs({ ...prefs, enVoiceId: voice.id });
    } else {
      onChangePrefs({ ...prefs, frVoiceId: voice.id });
    }
  };

  const filteredVoices = useMemo(() => {
    const all = status?.voices ?? [];
    if (langFilter === 'all') return all;
    return all.filter((v) => v.lang === langFilter);
  }, [status, langFilter]);

  const activeVoiceId = resolveVoiceIdForLang(prefs, activeLang);

  return (
    <div className="space-y-3 overflow-y-auto max-h-[590px] pr-1 font-mono text-[11px]">
      {/* Header Status Card */}
      <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white font-sans text-xs">
              Bibliothèque de Voix Neurales — Piper TTS (100 % Local &amp; Gratuit)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {status?.engine_installed ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600/20 border border-blue-500/50 text-blue-200 text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3 text-blue-400" />
                Piper prêt ({status.installed_count} voix)
              </span>
            ) : (
              <button
                type="button"
                disabled={anyPiperBusy || !status}
                onClick={handleInstallEngine}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#e5484d] hover:bg-[#d63d42] disabled:opacity-40 text-white font-bold text-[10.5px] cursor-pointer"
              >
                {installingEngine || piperEngineDl?.active ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Download className="w-3 h-3" />
                )}
                {piperEngineDl?.active && typeof piperEngineDl.percent === 'number'
                  ? `Piper (${Math.round(piperEngineDl.percent)}%)`
                  : 'Installer moteur Piper (21 Mo)'}
              </button>
            )}
            <button
              type="button"
              onClick={refresh}
              title="Actualiser les voix locales"
              className="p-1 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <p className="text-[10.5px] font-sans text-slate-400 leading-relaxed">
          Modèles ONNX open-source officiels (<code className="text-slate-200 font-mono">rhasspy/piper-voices</code>) :
          qualité voix neurale fluide sans aucun abonnement, sans quota et 100 % hors-ligne une fois téléchargés.
          Cliquez sur <strong>Télécharger</strong> sur une voix pour installer le moteur et le modèle en 1 clic.
        </p>

        {/* Controls: Language filter + Cadence Speed + Sample Test */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
          <div className="flex items-center gap-1">
            <span className="text-slate-400 text-[10px] mr-1">Langue :</span>
            {(
              [
                ['fr', 'Français (5)'],
                ['en', 'English (7)'],
                ['all', 'Toutes (12)'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setLangFilter(k)}
                className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                  langFilter === k
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-950 border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-[10px] whitespace-nowrap">Vitesse :</span>
            <input
              type="range"
              min={80}
              max={135}
              step={5}
              value={Math.round(prefs.speed * 100)}
              onChange={(e) => onChangePrefs({ ...prefs, speed: Number(e.target.value) / 100 })}
              className="flex-1 h-1.5 bg-slate-800 rounded-lg accent-[#e5484d] cursor-pointer"
            />
            <span className="text-white font-bold w-10 text-right">{prefs.speed.toFixed(2)}×</span>
          </div>
        </div>

        <input
          type="text"
          value={customSample}
          onChange={(e) => setCustomSample(e.target.value)}
          placeholder="Phrase de test personnalisée pour le bouton Écouter (optionnel)…"
          className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-white/10 text-slate-200 text-[10.5px]"
        />
      </div>

      <DownloadProgressBar progress={activePiperDl} />

      {feedback && (
        <div
          className={`p-2.5 rounded-lg border text-[10.5px] ${
            feedback.ok
              ? 'bg-slate-900 border-blue-500/40 text-blue-200'
              : 'bg-red-500/15 border-red-500/40 text-red-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!status && !loadingStatus ? (
        <div className="p-4 rounded-lg bg-slate-900 border border-white/10 text-slate-400 text-center">
          La bibliothèque locale Piper TTS est disponible dans l’application Desktop Note-Book.
        </div>
      ) : (
        <div className="space-y-1.5">
          {filteredVoices.map((voice) => {
            const isSelected =
              (voice.lang === 'en' ? prefs.enVoiceId : prefs.frVoiceId) === voice.id ||
              (activeVoiceId === 'auto' && voice.lang === activeLang && voice.installed && voice.recommended);
            const isDownloading = downloadingId === voice.id;
            const isPreviewLoading = previewingId === voice.id;
            const isPlaying = playingId === voice.id;

            return (
              <div
                key={voice.id}
                className={`p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
                  isSelected && voice.installed
                    ? 'bg-slate-900 border-[#e5484d]/70'
                    : 'bg-slate-900/60 border-white/10 hover:border-white/20'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-white font-sans text-xs">{voice.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-white/10 text-[9.5px] text-slate-300 uppercase">
                      {voice.locale}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-white/10 text-[9.5px] text-slate-400">
                      {voice.gender === 'female' ? 'Femme' : voice.gender === 'male' ? 'Homme' : 'Neutre'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-white/10 text-[9.5px] text-blue-300 uppercase">
                      {voice.quality}
                    </span>
                    {voice.recommended && (
                      <span className="px-1.5 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] text-[9.5px] font-bold">
                        Recommandée
                      </span>
                    )}
                    <span className="text-[9.5px] text-slate-500">{voice.size_mb} Mo</span>
                  </div>
                  <div className="text-[10.5px] font-sans text-slate-400">{voice.description}</div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {voice.installed ? (
                    <>
                      <button
                        type="button"
                        disabled={isPreviewLoading}
                        onClick={() => handlePreviewVoice(voice)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[10.5px] font-semibold cursor-pointer ${
                          isPlaying
                            ? 'bg-blue-600 border-blue-500 text-white'
                            : 'bg-slate-950 hover:bg-slate-800 border-white/15 text-slate-200'
                        }`}
                      >
                        {isPreviewLoading ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : isPlaying ? (
                          <Square className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3 text-blue-400" />
                        )}
                        {isPlaying ? 'Stop' : 'Écouter'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectVoice(voice)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[10.5px] font-bold cursor-pointer ${
                          (voice.lang === 'en' ? prefs.enVoiceId : prefs.frVoiceId) === voice.id
                            ? 'bg-[#e5484d] border-[#e5484d] text-white'
                            : 'bg-slate-950 hover:bg-slate-800 border-white/15 text-slate-300'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        {(voice.lang === 'en' ? prefs.enVoiceId : prefs.frVoiceId) === voice.id
                          ? 'Active'
                          : 'Choisir'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteVoice(voice)}
                        title="Supprimer ce modèle vocal du disque"
                        className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-[#ff8a8a] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={anyPiperBusy}
                      onClick={() => handleDownloadVoice(voice)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold text-[10.5px] cursor-pointer"
                    >
                      {isDownloading || dlById[`piper:voice:${voice.id}`]?.active ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          {typeof dlById[`piper:voice:${voice.id}`]?.percent === 'number'
                            ? `${Math.round(dlById[`piper:voice:${voice.id}`].percent ?? 0)}%`
                            : 'Téléchargement…'}
                        </>
                      ) : (
                        <>
                          <Download className="w-3 h-3" />
                          Télécharger ({voice.size_mb} Mo)
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {status?.voices_dir && (
        <div className="p-2 rounded bg-slate-900/50 border border-white/10 flex items-center justify-between gap-2 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1.5 truncate">
            <HardDrive className="w-3 h-3 shrink-0" />
            Dossier voix ONNX : <code className="text-slate-400 truncate">{status.voices_dir}</code>
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 text-slate-400">
            <Volume2 className="w-3 h-3 text-[#e5484d]" />
            22 kHz → mixé 48 kHz
          </span>
        </div>
      )}
    </div>
  );
};
