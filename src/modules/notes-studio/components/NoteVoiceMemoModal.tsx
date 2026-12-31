import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, Loader2, MapPin, Mic, Square, X } from 'lucide-react';
import { isTauriRuntime } from '@api/client';
import { notesApi } from '../api';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface NoteVoiceMemoModalProps {
  theme: NotesThemePreset;
  onSaveRecordedAudio?: (filename: string, wavDataUrl: string) => Promise<string | null>;
  onInsertTranscript: (markdownText: string) => void;
  onClose: () => void;
}

function downsampleTo16kHz(samples: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === 16000) return samples;
  const ratio = inputSampleRate / 16000;
  const newLen = Math.max(1, Math.round(samples.length / ratio));
  const result = new Float32Array(newLen);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < newLen) {
    const nextOffsetBuffer = Math.min(samples.length, Math.round((offsetResult + 1) * ratio));
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i += 1) {
      accum += samples[i];
      count += 1;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult += 1;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function encodeWav16kBase64(chunks: Float32Array[], sourceSampleRate: number): string {
  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  const pcmFloat = downsampleTo16kHz(merged, sourceSampleRate);
  const dataLen = pcmFloat.length * 2;
  const buffer = new ArrayBuffer(44 + dataLen);
  const view = new DataView(buffer);

  const writeAscii = (pos: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(pos + i, s.charCodeAt(i));
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataLen, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataLen, true);

  let bytePos = 44;
  for (let i = 0; i < pcmFloat.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, pcmFloat[i]));
    view.setInt16(bytePos, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    bytePos += 2;
  }

  const bytes = new Uint8Array(buffer);
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

export const NoteVoiceMemoModal: React.FC<NoteVoiceMemoModalProps> = ({
  theme,
  onSaveRecordedAudio,
  onInsertTranscript,
  onClose,
}) => {
  const [engineReady, setEngineReady] = useState(false);
  const [hasModel, setHasModel] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [installProgressMsg, setInstallProgressMsg] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [markerDraft, setMarkerDraft] = useState('');
  const [markers, setMarkers] = useState<Array<{ sec: number; label: string }>>([]);
  const [recordedWavDataUrl, setRecordedWavDataUrl] = useState<string | null>(null);
  const [language, setLanguage] = useState<'fr' | 'en' | 'auto'>('fr');
  const [wrapCallout, setWrapCallout] = useState(true);
  const [err, setErr] = useState('');

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const inDesktop = isTauriRuntime();

  const cleanupAudioGraph = () => {
    try {
      procRef.current?.disconnect();
    } catch {
      // ignore
    }
    procRef.current = null;
    try {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
    } catch {
      // ignore
    }
    audioCtxRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    try {
      speechRecRef.current?.stop();
    } catch {
      // ignore
    }
    speechRecRef.current = null;
  };

  const checkStatus = async () => {
    if (!inDesktop) return;
    try {
      const st = await notesApi.whisperGetStatus();
      setEngineReady(Boolean(st.engine_available));
      setHasModel((st.downloaded_models?.length ?? 0) > 0);
    } catch (e) {
      setErr(String(e));
    }
  };

  useEffect(() => {
    void checkStatus();
    return () => {
      cleanupAudioGraph();
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [recording]);

  const handleInstallWhisper = async () => {
    setBusy(true);
    setErr('');
    try {
      if (!engineReady) {
        setInstallProgressMsg('Téléchargement du moteur whisper-cli (~9 Mo)...');
        await notesApi.whisperDownloadEngine();
      }
      if (!hasModel) {
        setInstallProgressMsg('Téléchargement du modèle base (~142 Mo)...');
        await notesApi.whisperDownloadModel('base');
      }
      setInstallProgressMsg('');
      await checkStatus();
    } catch (e) {
      setInstallProgressMsg('');
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    setErr('');
    if (!inDesktop) {
      const SpeechCtor =
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
      if (typeof SpeechCtor === 'function') {
        const rec = new (SpeechCtor as new () => {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
          onerror: ((ev: { error: string }) => void) | null;
          start: () => void;
          stop: () => void;
        })();
        rec.lang = language === 'en' ? 'en-US' : 'fr-FR';
        rec.continuous = true;
        rec.interimResults = false;
        rec.onresult = (ev) => {
          let added = '';
          for (let i = 0; i < ev.results.length; i += 1) {
            if (ev.results[i].isFinal) added += `${ev.results[i][0].transcript} `;
          }
          if (added.trim()) setTranscript((p) => (p ? `${p} ${added.trim()}` : added.trim()));
        };
        rec.onerror = (ev) => setErr(`Reconnaissance vocale : ${ev.error}`);
        rec.start();
        speechRecRef.current = rec;
        setElapsedSec(0);
        setRecording(true);
        return;
      }
      setErr('Dictée locale Whisper disponible sur la version Desktop Tauri.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      chunksRef.current = [];
      processor.onaudioprocess = (ev) => {
        const ch = ev.inputBuffer.getChannelData(0);
        chunksRef.current.push(new Float32Array(ch));
      };
      source.connect(processor);
      processor.connect(ctx.destination);
      streamRef.current = stream;
      audioCtxRef.current = ctx;
      procRef.current = processor;
      setElapsedSec(0);
      setRecording(true);
    } catch (e) {
      cleanupAudioGraph();
      setErr(`Microphone inaccessible : ${String(e)}`);
    }
  };

  const handleStopAndTranscribe = async () => {
    setRecording(false);
    if (!inDesktop) {
      cleanupAudioGraph();
      return;
    }
    const sr = audioCtxRef.current?.sampleRate ?? 48000;
    const chunks = chunksRef.current;
    chunksRef.current = [];
    cleanupAudioGraph();

    if (chunks.length === 0) {
      setErr('Aucun flux audio capturé.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const wavB64 = encodeWav16kBase64(chunks, sr);
      setRecordedWavDataUrl(`data:audio/wav;base64,${wavB64}`);
      const res = await notesApi.whisperTranscribeWavB64(wavB64, language);
      setTranscript((prev) => (prev ? `${prev}\n${res.text}` : res.text));
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const addLiveTimestampMarker = () => {
    const lbl = markerDraft.trim() || `Point clé à ${formatMmSs(elapsedSec)}`;
    setMarkers((prev) => [...prev, { sec: elapsedSec, label: lbl }]);
    setMarkerDraft('');
  };

  const handleInsert = async () => {
    const clean = transcript.trim();
    if (!clean && markers.length === 0 && !recordedWavDataUrl) return;
    let attId: string | null = null;
    if (recordedWavDataUrl && onSaveRecordedAudio) {
      setBusy(true);
      try {
        const fname = `cours_audio_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.wav`;
        attId = await onSaveRecordedAudio(fname, recordedWavDataUrl);
      } finally {
        setBusy(false);
      }
    }
    const markerLines = markers.map((mk) => {
      const stamp = formatMmSs(mk.sec);
      return attId
        ? `- [⏱️ ${stamp} — ${mk.label}](#audio-ts=${attId}:${mk.sec})`
        : `- **⏱️ [${stamp}]** ${mk.label}`;
    });
    const parts: string[] = [];
    if (attId) {
      parts.push(`[🎙️ Écouter l'enregistrement audio (${formatMmSs(elapsedSec)})](#audio-ts=${attId}:0)`);
    }
    if (markerLines.length > 0) {
      parts.push(markerLines.join('\n'));
    }
    if (clean) {
      parts.push(clean);
    }
    const body = parts.join('\n\n');
    if (wrapCallout) {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const quoted = body.split(/\r?\n/).map((l) => `> ${l}`).join('\n');
      onInsertTranscript(`\n> [!INFO] Mémo vocal & Marqueurs (${stamp})\n${quoted}\n`);
    } else {
      onInsertTranscript(body);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl p-4 space-y-3 text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="flex items-center justify-between font-bold text-sm" style={{ color: theme.heading }}>
          <span className="inline-flex items-center gap-2">
            <Mic className="w-4 h-4" style={{ color: theme.accent }} />
            Mémo vocal &amp; Transcription locale (Whisper)
          </span>
          <button
            type="button"
            onClick={() => {
              cleanupAudioGraph();
              onClose();
            }}
            className="p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {inDesktop && (!engineReady || !hasModel) ? (
          <div className="p-3 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
            <div className="font-semibold" style={{ color: theme.heading }}>
              Whisper local requis pour transcrire hors-ligne
            </div>
            <p className="opacity-75">
              Installez le moteur local Whisper + le modèle compact (base) en 1 clic — aucune donnée audio n’est envoyée sur Internet.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleInstallWhisper()}
              className="px-3 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{ background: theme.accent }}
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {busy ? (installProgressMsg || 'Installation en cours...') : 'Installer Whisper + Modèle base'}
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.border }}>
            <div className="space-y-0.5">
              <div className="font-semibold" style={{ color: theme.heading }}>
                {recording ? `Enregistrement en cours (${elapsedSec} s)` : busy ? 'Transcription locale en cours...' : 'Prêt à enregistrer'}
              </div>
              <div className="text-[11px] opacity-65">
                {inDesktop ? 'Micro PC · Whisper hors-ligne' : 'Micro Web · Reconnaissance navigateur'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={language}
                disabled={recording || busy}
                onChange={(e) => setLanguage(e.target.value as 'fr' | 'en' | 'auto')}
                className="px-2 py-1.5 rounded-lg border text-[11px] outline-none"
                style={{ background: theme.cardBg, borderColor: theme.border, color: theme.heading }}
              >
                <option value="fr">Français</option>
                <option value="en">Anglais</option>
                <option value="auto">Auto</option>
              </select>
              {recording ? (
                <button
                  type="button"
                  onClick={() => void handleStopAndTranscribe()}
                  className="px-3 py-2 rounded-xl bg-rose-600 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" /> Arrêter &amp; Transcrire
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStart()}
                  className="px-3 py-2 rounded-xl text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{ background: theme.accent }}
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                  Enregistrer
                </button>
              )}
            </div>
          </div>
        )}

        {(recording || markers.length > 0) && (
          <div className="p-2.5 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={markerDraft}
                onChange={(e) => setMarkerDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addLiveTimestampMarker();
                  }
                }}
                placeholder={`Note du marqueur à ${formatMmSs(elapsedSec)} (ex: Signes de gravité)...`}
                className="flex-1 px-2.5 py-1 rounded-lg border bg-transparent outline-none"
                style={{ borderColor: theme.border, background: theme.cardBg }}
              />
              <button
                type="button"
                data-add-audio-marker="1"
                onClick={addLiveTimestampMarker}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-white font-semibold cursor-pointer shrink-0"
                style={{ background: theme.accent }}
              >
                <MapPin className="w-3 h-3" /> [{formatMmSs(elapsedSec)}]
              </button>
            </div>
            {markers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {markers.map((mk, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] font-mono"
                    style={{ borderColor: theme.accent, background: theme.accentSoft, color: theme.accent }}
                  >
                    ⏱️ {formatMmSs(mk.sec)} · {mk.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <textarea
          rows={5}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="La transcription apparaîtra ici (vous pouvez la relire ou corriger avant insertion)..."
          className="w-full p-2.5 rounded-xl border bg-transparent outline-none resize-y"
          style={{ borderColor: theme.border }}
        />

        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={wrapCallout}
            onChange={(e) => setWrapCallout(e.target.checked)}
          />
          <span>Insérer comme encart horodaté (« Mémo vocal »)</span>
        </label>

        {err && <div className="text-rose-400 text-[11px]">{err}</div>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              cleanupAudioGraph();
              onClose();
            }}
            className="px-3 py-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            Fermer
          </button>
          <button
            type="button"
            disabled={(!transcript.trim() && markers.length === 0 && !recordedWavDataUrl) || busy}
            onClick={() => {
              void handleInsert();
            }}
            className="px-3.5 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            style={{ background: theme.accent }}
          >
            <Check className="w-3.5 h-3.5" /> Insérer dans la note
          </button>
        </div>
      </div>
    </div>
  );
};
