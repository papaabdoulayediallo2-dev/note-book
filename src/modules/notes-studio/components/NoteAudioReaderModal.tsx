import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Pause, Play, Square, Volume2, X } from 'lucide-react';
import { openExternalUrl } from '@shared';
import { stripMarkdownForSpeech } from '../utils/editorHelpers';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface NoteAudioReaderModalProps {
  title: string;
  content: string;
  theme: NotesThemePreset;
  onClose: () => void;
}

export const NoteAudioReaderModal: React.FC<NoteAudioReaderModalProps> = ({
  title,
  content,
  theme,
  onClose,
}) => {
  const sentences = useMemo(() => stripMarkdownForSpeech(title, content), [title, content]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('');
  const [rate, setRate] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const activeRunRef = useRef(0);

  const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!hasSpeech) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (!selectedVoiceUri && list.length > 0) {
        const fr = list.find((v) => v.lang.toLowerCase().startsWith('fr')) ?? list[0];
        setSelectedVoiceUri(fr.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      window.speechSynthesis.cancel();
    };
  }, [hasSpeech]);

  const speakFrom = (startIndex: number, targetRate = rate, targetVoice = selectedVoiceUri) => {
    if (!hasSpeech || sentences.length === 0) return;
    window.speechSynthesis.cancel();
    const runId = ++activeRunRef.current;
    setPlaying(true);

    const speakNext = (idx: number) => {
      if (activeRunRef.current !== runId || idx >= sentences.length) {
        setPlaying(false);
        return;
      }
      setCurrentIdx(idx);
      const utt = new SpeechSynthesisUtterance(sentences[idx]);
      utt.rate = targetRate;
      const vObj = voices.find((v) => v.voiceURI === targetVoice);
      if (vObj) {
        utt.voice = vObj;
        utt.lang = vObj.lang;
      } else {
        utt.lang = 'fr-FR';
      }
      utt.onend = () => {
        if (activeRunRef.current === runId) speakNext(idx + 1);
      };
      utt.onerror = () => {
        if (activeRunRef.current === runId) setPlaying(false);
      };
      window.speechSynthesis.speak(utt);
    };

    speakNext(startIndex);
  };

  const handleStop = () => {
    activeRunRef.current += 1;
    if (hasSpeech) window.speechSynthesis.cancel();
    setPlaying(false);
    setCurrentIdx(0);
  };

  const handleInstallMoreVoices = () => {
    const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || navigator.userAgent);
    void openExternalUrl(
      isMac ? 'x-apple.systempreferences:com.apple.preference.universalaccess?Speaking' : 'ms-settings:speech',
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Volume2 className="w-4 h-4" style={{ color: theme.accent }} />
            Lecture Audio de la note (TTS)
          </div>
          <button
            type="button"
            onClick={() => {
              handleStop();
              onClose();
            }}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {!hasSpeech ? (
            <div className="p-3 rounded-xl border text-rose-400" style={{ borderColor: theme.border }}>
              La synthèse vocale système n&apos;est pas disponible dans cet environnement.
            </div>
          ) : (
            <>
              <div className="p-3 rounded-xl border space-y-1" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div className="flex items-center justify-between text-[11px]" style={{ color: theme.muted }}>
                  <span>Phrase {sentences.length === 0 ? 0 : currentIdx + 1} / {sentences.length}</span>
                  <span>{Math.round(((currentIdx + 1) / Math.max(1, sentences.length)) * 100)}%</span>
                </div>
                <div className="text-xs leading-relaxed min-h-[42px]" style={{ color: theme.heading }}>
                  {sentences[currentIdx] || '(Aucun texte lisible)'}
                </div>
              </div>

              <div className="flex items-center justify-center gap-2">
                {playing ? (
                  <button
                    type="button"
                    onClick={() => {
                      activeRunRef.current += 1;
                      window.speechSynthesis.cancel();
                      setPlaying(false);
                    }}
                    className="px-4 py-2 rounded-xl text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ background: theme.accent }}
                  >
                    <Pause className="w-4 h-4" /> Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={sentences.length === 0}
                    onClick={() => speakFrom(currentIdx)}
                    className="px-4 py-2 rounded-xl text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    style={{ background: theme.accent }}
                  >
                    <Play className="w-4 h-4" /> Écouter
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStop}
                  className="px-3 py-2 rounded-xl border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                  style={{ borderColor: theme.border, background: theme.appBg }}
                >
                  <Square className="w-3.5 h-3.5" /> Stop
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold" style={{ color: theme.muted }}>
                  Vitesse de lecture
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setRate(r);
                        if (playing) speakFrom(currentIdx, r, selectedVoiceUri);
                      }}
                      className="px-2.5 py-1 rounded-lg border font-mono cursor-pointer"
                      style={{
                        background: rate === r ? theme.accentSoft : theme.appBg,
                        borderColor: rate === r ? theme.accent : theme.border,
                        color: rate === r ? theme.accent : theme.text,
                      }}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold" style={{ color: theme.muted }}>
                    Voix disponibles ({voices.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleInstallMoreVoices}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold hover:opacity-80 cursor-pointer"
                    style={{ color: theme.accent }}
                    title="Ouvrir les paramètres système pour télécharger de nouvelles voix (français, anglais, etc.)"
                  >
                    <ExternalLink className="w-3 h-3" /> Télécharger plus de voix
                  </button>
                </div>
                <select
                  value={selectedVoiceUri}
                  onChange={(e) => {
                    const nextV = e.target.value;
                    setSelectedVoiceUri(nextV);
                    if (playing) speakFrom(currentIdx, rate, nextV);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl border outline-none"
                  style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                >
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
