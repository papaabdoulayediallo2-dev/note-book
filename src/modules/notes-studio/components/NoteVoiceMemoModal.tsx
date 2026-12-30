import React, { useEffect, useState } from 'react';
import { Check, Download, Loader2, Mic, Square, X } from 'lucide-react';
import { notesApi } from '../api';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface NoteVoiceMemoModalProps {
  theme: NotesThemePreset;
  onInsertTranscript: (markdownText: string) => void;
  onClose: () => void;
}

export const NoteVoiceMemoModal: React.FC<NoteVoiceMemoModalProps> = ({
  theme,
  onInsertTranscript,
  onClose,
}) => {
  const [engineReady, setEngineReady] = useState(false);
  const [hasModel, setHasModel] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [wrapCallout, setWrapCallout] = useState(true);
  const [err, setErr] = useState('');

  const checkStatus = async () => {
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
      if (!engineReady) await notesApi.whisperDownloadEngine();
      if (!hasModel) await notesApi.whisperDownloadModel('base');
      await checkStatus();
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    setErr('');
    try {
      await notesApi.whisperStart('pc');
      setElapsedSec(0);
      setRecording(true);
    } catch (e) {
      setErr(String(e));
    }
  };

  const handleStopAndTranscribe = async () => {
    setBusy(true);
    setRecording(false);
    setErr('');
    try {
      const res = await notesApi.whisperStopAndTranscribe();
      setTranscript((prev) => (prev ? `${prev}\n${res.text}` : res.text));
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleInsert = () => {
    const clean = transcript.trim();
    if (!clean) return;
    if (wrapCallout) {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const quoted = clean.split(/\r?\n/).map((l) => `> ${l}`).join('\n');
      onInsertTranscript(`\n> [!INFO] Mémo vocal (${stamp})\n${quoted}\n`);
    } else {
      onInsertTranscript(clean);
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
            Mémo vocal & Transcription locale (Whisper)
          </span>
          <button
            type="button"
            onClick={() => {
              if (recording) void notesApi.whisperCancel();
              onClose();
            }}
            className="p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {(!engineReady || !hasModel) ? (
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
              {busy ? 'Installation en cours...' : 'Installer Whisper + Modèle base'}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between p-3 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.border }}>
            <div className="space-y-0.5">
              <div className="font-semibold" style={{ color: theme.heading }}>
                {recording ? `Enregistrement en cours (${elapsedSec} s)` : busy ? 'Transcription locale en cours...' : 'Prêt à enregistrer'}
              </div>
              <div className="text-[11px] opacity-65">Micro PC · Whisper hors-ligne</div>
            </div>
            {recording ? (
              <button
                type="button"
                onClick={() => void handleStopAndTranscribe()}
                className="px-3 py-2 rounded-xl bg-rose-600 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" /> Arrêter & Transcrire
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
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border cursor-pointer" style={{ borderColor: theme.border }}>
            Fermer
          </button>
          <button
            type="button"
            disabled={!transcript.trim()}
            onClick={handleInsert}
            className="px-4 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            style={{ background: theme.accent }}
          >
            <Check className="w-3.5 h-3.5" /> Insérer dans la note
          </button>
        </div>
      </div>
    </div>
  );
};
