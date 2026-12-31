import React, { useEffect, useRef, useState } from 'react';
import { Camera, Copy, Download, Globe, Lock, Table, Unlock, X } from 'lucide-react';
import type { NoteRecord } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

export const NoteLockModal: React.FC<{
  mode: 'lock' | 'unlock';
  noteTitle: string;
  theme: NotesThemePreset;
  onConfirm: (password: string, permanent?: boolean) => Promise<void>;
  onClose: () => void;
}> = ({ mode, noteTitle, theme, onConfirm, onClose }) => {
  const [pw, setPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [permanent, setPermanent] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'lock' && pw !== confirmPw) {
      setErr('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await onConfirm(pw, permanent);
      onClose();
    } catch (error) {
      setErr(String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl border shadow-2xl p-5 space-y-4 text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            {mode === 'lock' ? <Lock className="w-4 h-4" style={{ color: theme.accent }} /> : <Unlock className="w-4 h-4" style={{ color: theme.accent }} />}
            {mode === 'lock' ? `Chiffrer « ${noteTitle} »` : `Déverrouiller « ${noteTitle} »`}
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="password"
          autoFocus
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="Mot de passe AES-256-GCM..."
          className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
          style={{ borderColor: theme.border }}
        />

        {mode === 'lock' ? (
          <input
            type="password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            placeholder="Confirmer le mot de passe..."
            className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
            style={{ borderColor: theme.border }}
          />
        ) : (
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={permanent}
              onChange={(e) => setPermanent(e.target.checked)}
              className="accent-rose-500"
            />
            <span>Retirer définitivement le chiffrement de cette note</span>
          </label>
        )}

        {err && <div className="text-rose-400">{err}</div>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border cursor-pointer" style={{ borderColor: theme.border }}>
            Annuler
          </button>
          <button type="submit" disabled={busy || pw.length < 3} className="px-4 py-1.5 rounded-lg text-white font-semibold cursor-pointer disabled:opacity-40" style={{ background: theme.accent }}>
            {busy ? 'Traitement...' : mode === 'lock' ? 'Chiffrer la note' : 'Déverrouiller'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const NoteExportModal: React.FC<{
  note: NoteRecord;
  allTags?: string[];
  theme: NotesThemePreset;
  onExport: (format: string) => Promise<void>;
  onExportWikiBook?: (tagFilter: string | null, format: 'html_book' | 'pdf_book') => Promise<void>;
  onCopyLink: () => void;
  onClose: () => void;
}> = ({ note, allTags = [], theme, onExport, onExportWikiBook, onCopyLink, onClose }) => {
  const [busyFmt, setBusyFmt] = useState<string | null>(null);
  const [bookTag, setBookTag] = useState<string>('');
  const formats: Array<{ id: string; label: string; desc: string }> = [
    { id: 'md', label: 'Markdown (.md)', desc: 'Texte structuré brut standard' },
    { id: 'txt', label: 'Texte brut (.txt)', desc: 'Sans balisage Markdown' },
    { id: 'textbundle', label: 'TextBundle (.textbundle)', desc: 'Archive Markdown avec pièces jointes' },
    { id: 'rtf', label: 'Texte enrichi (.rtf)', desc: 'Compatible Word & WordPad' },
    { id: 'html', label: 'Page Web (.html)', desc: 'Interactive (recherche, tâches, Mermaid, maths)' },
    { id: 'pdf_normal', label: 'PDF Standard (.pdf)', desc: 'Document propre HD sans champs de formulaire' },
    { id: 'pdf_interactive', label: 'PDF Interactif (.pdf)', desc: 'Signets /Outlines + cases à cocher & notes AcroForm' },
    { id: 'docx', label: 'Microsoft Word (.docx)', desc: 'Archive OOXML native' },
    { id: 'epub', label: 'Livre numérique (.epub)', desc: 'Compatible liseuses & Apple Books' },
    { id: 'jpg', label: 'Image JPEG (.jpg)', desc: 'Rendu visuel haute définition' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Download className="w-4 h-4" style={{ color: theme.accent }} />
            Exporter & Partager — « {note.title} »
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between p-2.5 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.border }}>
            <div className="truncate mr-2">
              <div className="font-semibold" style={{ color: theme.heading }}>Lien direct de la note</div>
              <div className="font-mono text-[11px] opacity-70 truncate">notebook://note/{note.id}</div>
            </div>
            <button
              type="button"
              onClick={onCopyLink}
              className="px-3 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              style={{ background: theme.accent }}
            >
              <Copy className="w-3.5 h-3.5" /> Copier lien
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {formats.map((f) => (
              <button
                key={f.id}
                type="button"
                disabled={busyFmt !== null}
                onClick={async () => {
                  setBusyFmt(f.id);
                  try {
                    await onExport(f.id);
                  } finally {
                    setBusyFmt(null);
                  }
                }}
                className="p-3 rounded-xl border text-left hover:opacity-90 cursor-pointer disabled:opacity-45"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <div className="font-bold" style={{ color: theme.heading }}>
                  {busyFmt === f.id ? 'Export...' : f.label}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: theme.muted }}>{f.desc}</div>
              </button>
            ))}
          </div>

          {onExportWikiBook && (
            <div className="p-3 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.accent }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold" style={{ color: theme.heading }}>Export par lot / Livre Wiki complet</div>
                  <div className="text-[11px]" style={{ color: theme.muted }}>
                    Combine tout votre Wiki ou un #tag en un site HTML statique (avec graphe) ou un Livre PDF
                  </div>
                </div>
                <select
                  value={bookTag}
                  onChange={(e) => setBookTag(e.target.value)}
                  className="px-2 py-1 rounded-lg border outline-none cursor-pointer"
                  style={{ borderColor: theme.border, background: theme.cardBg, color: theme.text }}
                >
                  <option value="">Tout le Wiki</option>
                  {allTags.map((t) => (
                    <option key={t} value={t}>#{t}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyFmt !== null}
                  onClick={async () => {
                    setBusyFmt('html_book');
                    try {
                      await onExportWikiBook(bookTag || null, 'html_book');
                    } finally {
                      setBusyFmt(null);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
                  style={{ borderColor: theme.accent, color: theme.accent }}
                >
                  {busyFmt === 'html_book' ? 'Génération...' : 'Site Wiki HTML + Graphe'}
                </button>
                <button
                  type="button"
                  disabled={busyFmt !== null}
                  onClick={async () => {
                    setBusyFmt('pdf_book');
                    try {
                      await onExportWikiBook(bookTag || null, 'pdf_book');
                    } finally {
                      setBusyFmt(null);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg text-white font-semibold cursor-pointer"
                  style={{ background: theme.accent }}
                >
                  {busyFmt === 'pdf_book' ? 'Génération...' : 'Livre Wiki PDF'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const WebcamCaptureModal: React.FC<{
  theme: NotesThemePreset;
  onCapture: (dataUrl: string) => Promise<void>;
  onClose: () => void;
}> = ({ theme, onCapture, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((s) => {
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => setErr('Webcam indisponible ou permission refusée.'));
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const snap = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const cvs = document.createElement('canvas');
    cvs.width = v.videoWidth;
    cvs.height = v.videoHeight;
    cvs.getContext('2d')?.drawImage(v, 0, 0);
    await onCapture(cvs.toDataURL('image/png'));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border p-4 space-y-3 text-xs" style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}>
        <div className="flex items-center justify-between font-bold text-sm" style={{ color: theme.heading }}>
          <span className="inline-flex items-center gap-2"><Camera className="w-4 h-4" style={{ color: theme.accent }} /> Photo / Document Webcam</span>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        {err ? (
          <div className="p-6 text-center text-rose-400">{err}</div>
        ) : (
          <video ref={videoRef} autoPlay playsInline className="w-full rounded-xl bg-black max-h-72" />
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border cursor-pointer" style={{ borderColor: theme.border }}>Fermer</button>
          {!err && (
            <button type="button" onClick={snap} className="px-4 py-1.5 rounded-lg text-white font-semibold cursor-pointer" style={{ background: theme.accent }}>
              Capturer & joindre (+ OCR)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const TableInsertModal: React.FC<{
  theme: NotesThemePreset;
  onInsert: (mdTable: string) => void;
  onClose: () => void;
}> = ({ theme, onInsert, onClose }) => {
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(3);

  const build = () => {
    const hdr = `| ${Array.from({ length: cols }, (_, i) => `Titre ${i + 1}`).join(' | ')} |`;
    const sep = `| ${Array.from({ length: cols }, () => '---').join(' | ')} |`;
    const body = Array.from(
      { length: rows },
      (_, r) => `| ${Array.from({ length: cols }, (_, c) => `Donnée ${r * cols + c + 1}`).join(' | ')} |`,
    ).join('\n');
    onInsert(`\n${hdr}\n${sep}\n${body}\n`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border p-4 space-y-3 text-xs" style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}>
        <div className="flex items-center justify-between font-bold text-sm" style={{ color: theme.heading }}>
          <span className="inline-flex items-center gap-2"><Table className="w-4 h-4" style={{ color: theme.accent }} /> Insérer un tableau Markdown</span>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span>Colonnes ({cols})</span>
            <input type="number" min={1} max={10} value={cols} onChange={(e) => setCols(Math.max(1, Number(e.target.value)))} className="w-full px-2 py-1.5 rounded border bg-transparent" style={{ borderColor: theme.border }} />
          </label>
          <label className="space-y-1">
            <span>Lignes ({rows})</span>
            <input type="number" min={1} max={20} value={rows} onChange={(e) => setRows(Math.max(1, Number(e.target.value)))} className="w-full px-2 py-1.5 rounded border bg-transparent" style={{ borderColor: theme.border }} />
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border cursor-pointer" style={{ borderColor: theme.border }}>Annuler</button>
          <button type="button" onClick={build} className="px-4 py-1.5 rounded-lg text-white font-semibold cursor-pointer" style={{ background: theme.accent }}>Insérer</button>
        </div>
      </div>
    </div>
  );
};

export const WebLinkPreviewModal: React.FC<{
  theme: NotesThemePreset;
  onConfirm: (url: string) => Promise<void>;
  onClose: () => void;
}> = ({ theme, onConfirm, onClose }) => {
  const [url, setUrl] = useState('https://');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await onConfirm(url);
      onClose();
    } catch (error) {
      setErr(String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border p-4 space-y-3 text-xs" style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}>
        <div className="flex items-center justify-between font-bold text-sm" style={{ color: theme.heading }}>
          <span className="inline-flex items-center gap-2"><Globe className="w-4 h-4" style={{ color: theme.accent }} /> Aperçu visuel d’un lien Web</span>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <input
          type="url"
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
          className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
          style={{ borderColor: theme.border }}
        />
        {err && <div className="text-rose-400">{err}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border cursor-pointer" style={{ borderColor: theme.border }}>Annuler</button>
          <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-lg text-white font-semibold cursor-pointer" style={{ background: theme.accent }}>
            {busy ? 'Récupération...' : 'Ajouter la carte lien'}
          </button>
        </div>
      </form>
    </div>
  );
};
