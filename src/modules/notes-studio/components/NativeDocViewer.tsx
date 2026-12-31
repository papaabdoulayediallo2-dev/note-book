import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns,
  Download,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Highlighter,
  Link2,
  Presentation,
  RefreshCw,
  Save,
  Search,
  Send,
} from 'lucide-react';
import { init as initPptxPreview } from 'pptx-preview';
import { renderAsync as renderDocxPreview } from 'docx-preview';
import { isTauriRuntime } from '@api/client';
import { notesApi } from '../api';
import type { ExternalDocContent, OfficeEngineStatus } from '../types';
import { tokenizeCodeLine } from '../utils/markdownEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { PdfAnnotatorCanvas } from './PdfAnnotatorCanvas';
import { PptVisualSlideDeck } from './PptVisualSlideDeck';

interface NativeDocViewerProps {
  path: string;
  name: string;
  theme: NotesThemePreset;
  initialPage?: number | null;
  hasActiveNote?: boolean;
  isFocusedPane?: boolean;
  onFocusPane?: () => void;
  onOpenSideBySide?: () => void;
  onInsertMarkdownIntoNote?: (md: string) => void;
  onSendCaptureToNote?: (name: string, dataUrl: string, captionMarkdown: string) => Promise<void>;
  onSendCaptureToOcclusion?: (name: string, dataUrl: string) => void;
  onNotify: (msg: string) => void;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Ko`;
  return `${(n / (1024 * 1024)).toFixed(1)} Mo`;
}

function colIndexToLetter(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function b64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function base64PdfToBlobUrl(dataUrl: string): string | null {
  try {
    const b64 = dataUrl.split(',')[1] || '';
    const bytes = b64ToUint8Array(b64);
    return URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
  } catch {
    return dataUrl;
  }
}

const docContentCache = new Map<string, ExternalDocContent>();
const rawBytesCache = new Map<string, Uint8Array>();
const officePdfDataCache = new Map<string, string>();

export const NativeDocViewer: React.FC<NativeDocViewerProps> = ({
  path,
  name,
  theme,
  initialPage = null,
  hasActiveNote = false,
  isFocusedPane = false,
  onFocusPane,
  onOpenSideBySide,
  onInsertMarkdownIntoNote,
  onSendCaptureToNote,
  onSendCaptureToOcclusion,
  onNotify,
}) => {
  const [doc, setDoc] = useState<ExternalDocContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pdfMode, setPdfMode] = useState<'embed' | 'annotate' | 'text'>('embed');
  const [textHighlights, setTextHighlights] = useState<Array<{ id: string; page: number; quote: string }>>(() => {
    try {
      const raw = localStorage.getItem(`notebook_pdf_txthl_v1::${path}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`notebook_pdf_txthl_v1::${path}`);
      setTextHighlights(raw ? JSON.parse(raw) : []);
    } catch {
      setTextHighlights([]);
    }
  }, [path]);
  const saveTextHighlight = (pageNum: number, quote: string) => {
    const clean = quote.trim();
    if (!clean) return;
    setTextHighlights((prev) => {
      const next = [...prev, { id: `thl_${Date.now().toString(36)}`, page: pageNum, quote: clean }];
      try {
        localStorage.setItem(`notebook_pdf_txthl_v1::${path}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [currentPage, setCurrentPage] = useState<number>(initialPage && initialPage > 0 ? initialPage : 1);
  const [pptIncludeNotes, setPptIncludeNotes] = useState<boolean>(true);
  const [officePdfUrls, setOfficePdfUrls] = useState<{ slides: string | null; notes: string | null }>({
    slides: null,
    notes: null,
  });
  const [renderingOfficePdf, setRenderingOfficePdf] = useState(false);
  const [officePdfError, setOfficePdfError] = useState<string | null>(null);
  const [officeEngineStatus, setOfficeEngineStatus] = useState<OfficeEngineStatus | null>(null);
  const [pptxPreviewFailed, setPptxPreviewFailed] = useState(false);
  const [rawBytes, setRawBytes] = useState<Uint8Array | null>(null);
  const pptxPreviewHostRef = useRef<HTMLDivElement | null>(null);
  const docxPreviewHostRef = useRef<HTMLDivElement | null>(null);
  const officeRefreshCtxRef = useRef<{ path: string; kind?: string; includeNotes: boolean }>({
    path,
    includeNotes: pptIncludeNotes,
  });
  const [sheetIdx, setSheetIdx] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingText, setEditingText] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [savingText, setSavingText] = useState(false);

  const officePdfUrl = doc?.kind === 'ppt'
    ? (pptIncludeNotes ? officePdfUrls.notes : officePdfUrls.slides)
    : (officePdfUrls.slides ?? officePdfUrls.notes);

  officeRefreshCtxRef.current = { path, kind: doc?.kind, includeNotes: pptIncludeNotes };

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let disposed = false;
    notesApi
      .getOfficeEngineStatus()
      .then((st) => {
        if (!disposed) setOfficeEngineStatus(st);
      })
      .catch(() => {});
    const unlistenPromise = notesApi.onOfficeEngineProgress((st) => {
      if (!disposed) {
        setOfficeEngineStatus(st);
        const ctx = officeRefreshCtxRef.current;
        if (st.stage === 'ready' && st.available && (ctx.kind === 'ppt' || ctx.kind === 'word')) {
          officePdfDataCache.delete(`${ctx.path}::0`);
          officePdfDataCache.delete(`${ctx.path}::1`);
          fetchOfficialOfficePdf(ctx.path, ctx.kind === 'ppt' ? ctx.includeNotes : false, true);
        }
      }
    });
    return () => {
      disposed = true;
      unlistenPromise.then((u) => u()).catch(() => {});
    };
  }, []);

  const fetchOfficialOfficePdf = (targetPath: string, withNotes: boolean, forceRefresh = false) => {
    const cacheKey = `${targetPath}::${withNotes ? 1 : 0}`;
    if (!forceRefresh) {
      const cachedDataUrl = officePdfDataCache.get(cacheKey);
      if (cachedDataUrl) {
        const blob = base64PdfToBlobUrl(cachedDataUrl);
        if (blob) {
          setOfficePdfUrls((prev) => {
            const slot = withNotes ? 'notes' : 'slides';
            const old = prev[slot];
            if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
            return { ...prev, [slot]: blob };
          });
          setRenderingOfficePdf(false);
          return;
        }
      }
    }
    setOfficePdfError(null);
    setRenderingOfficePdf(true);
    notesApi
      .renderOfficeToPdf(targetPath, withNotes)
      .then((dataUrl) => {
        if (officePdfDataCache.size >= 16) {
          const oldest = officePdfDataCache.keys().next().value;
          if (oldest) officePdfDataCache.delete(oldest);
        }
        officePdfDataCache.set(cacheKey, dataUrl);
        const blob = base64PdfToBlobUrl(dataUrl);
        if (blob) {
          setOfficePdfUrls((prev) => {
            const slot = withNotes ? 'notes' : 'slides';
            const old = prev[slot];
            if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
            return { ...prev, [slot]: blob };
          });
        }
      })
      .catch((err) => {
        setOfficePdfError(String(err));
      })
      .finally(() => setRenderingOfficePdf(false));
  };

  const handleInstallOfficeEngine = async () => {
    if (!isTauriRuntime() || officeEngineStatus?.downloading) return;
    try {
      onNotify('Téléchargement du moteur LibreOffice autonome en cours...');
      const status = await notesApi.installOfficeEngine();
      setOfficeEngineStatus(status);
      if (status.available) {
        onNotify('Moteur LibreOffice autonome prêt — rendu officiel en cours...');
        if (doc?.kind === 'ppt' || doc?.kind === 'word') {
          fetchOfficialOfficePdf(path, doc.kind === 'ppt' ? pptIncludeNotes : false, true);
        }
      }
    } catch (err) {
      onNotify(`Erreur installation LibreOffice : ${String(err)}`);
    }
  };

  const renderOfficeEngineBanner = () => {
    if (!isTauriRuntime() || officePdfUrl || renderingOfficePdf) return null;
    const isDownloading = Boolean(officeEngineStatus?.downloading);
    const shouldOffer = isDownloading || Boolean(officePdfError) || (officeEngineStatus !== null && !officeEngineStatus.available);
    if (!shouldOffer) return null;
    const pct = Math.max(0, Math.min(100, officeEngineStatus?.progress_pct ?? 0));
    const stageText =
      officeEngineStatus?.stage === 'resolving'
        ? 'Recherche de la dernière version LibreOffice...'
        : officeEngineStatus?.stage === 'downloading'
        ? `Téléchargement du moteur LibreOffice (${pct}%)...`
        : officeEngineStatus?.stage === 'extracting'
        ? `Extraction silencieuse (${pct}%)...`
        : officeEngineStatus?.error
        ? `Erreur : ${officeEngineStatus.error}`
        : 'Aucun moteur Office détecté — installez LibreOffice autonome en 1 clic pour le rendu officiel.';
    return (
      <div
        className="px-3 py-1.5 border-b text-[11px] flex items-center justify-between gap-3 shrink-0"
        style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.heading }}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isDownloading ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" style={{ color: theme.accent }} />
          ) : (
            <Download className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
          )}
          <span className="truncate">{stageText}</span>
          {isDownloading && (
            <div className="w-28 h-1.5 rounded-full overflow-hidden shrink-0" style={{ background: theme.border }}>
              <div
                className="h-full transition-all duration-200"
                style={{ width: `${pct}%`, background: theme.accent }}
              />
            </div>
          )}
        </div>
        {!isDownloading && (
          <button
            type="button"
            onClick={handleInstallOfficeEngine}
            className="px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer hover:opacity-85 shrink-0 flex items-center gap-1.5"
            style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
          >
            <Download className="w-3 h-3" />
            Installer LibreOffice autonome
          </button>
        )}
      </div>
    );
  };

  const loadDoc = async (forceRefresh = false) => {
    setError(null);
    setPptxPreviewFailed(false);
    setSheetIdx(0);
    setSearchTerm('');
    setEditingText(false);
    if (forceRefresh) {
      docContentCache.delete(path);
      rawBytesCache.delete(path);
      officePdfDataCache.delete(`${path}::0`);
      officePdfDataCache.delete(`${path}::1`);
    }
    setOfficePdfUrls((prev) => {
      if (prev.slides && prev.slides.startsWith('blob:')) URL.revokeObjectURL(prev.slides);
      if (prev.notes && prev.notes.startsWith('blob:')) URL.revokeObjectURL(prev.notes);
      return { slides: null, notes: null };
    });
    const memDoc = forceRefresh ? undefined : docContentCache.get(path);
    setLoading(!memDoc);
    if (memDoc) {
      setDoc(memDoc);
      setTextDraft(memDoc.text_content ?? '');
    } else {
      setRawBytes(null);
    }
    try {
      const loaded = memDoc ?? (await notesApi.readExternalDoc(path));
      if (!memDoc) {
        if (docContentCache.size >= 24) {
          const oldest = docContentCache.keys().next().value;
          if (oldest) docContentCache.delete(oldest);
        }
        docContentCache.set(path, loaded);
      }
      setDoc(loaded);
      setTextDraft(loaded.text_content ?? '');

      const hasAnyNotes = Boolean(loaded.pptx_slides?.some((s) => Boolean(s.notes?.trim())));
      setPptIncludeNotes(hasAnyNotes);

      const ext = loaded.ext.toLowerCase();
      if (ext === 'pptx' || ext === 'docx') {
        const memBytes = forceRefresh ? undefined : rawBytesCache.get(path);
        if (memBytes) {
          setRawBytes(memBytes);
        } else {
          notesApi
            .readExternalRawB64(path)
            .then((b64) => {
              const decoded = b64ToUint8Array(b64);
              rawBytesCache.set(path, decoded);
              setRawBytes(decoded);
            })
            .catch(() => {});
        }
      }

      // Always render with official PowerPoint / Word / LibreOffice PDF engine on Desktop
      if (!path.startsWith('web-') && (loaded.kind === 'ppt' || loaded.kind === 'word')) {
        fetchOfficialOfficePdf(path, loaded.kind === 'ppt' ? hasAnyNotes : false, forceRefresh);
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePptNotes = (withNotes: boolean) => {
    setPptIncludeNotes(withNotes);
    if (path.startsWith('web-')) return;
    const cached = withNotes ? officePdfUrls.notes : officePdfUrls.slides;
    if (!cached) {
      fetchOfficialOfficePdf(path, withNotes);
    }
  };

  useEffect(() => {
    void loadDoc();
  }, [path]);

  useEffect(() => {
    if (initialPage && initialPage > 0) {
      setCurrentPage(initialPage);
      if (doc?.kind === 'excel' && doc.sheets && initialPage <= doc.sheets.length) {
        setSheetIdx(initialPage - 1);
      }
      if (doc?.kind === 'pdf' && pdfMode === 'text') {
        document.getElementById(`ext-pdf-page-${initialPage}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [initialPage, path, doc?.kind, pdfMode]);

  // Built-in OOXML renderer fallback while official Office PDF generates or when Office is absent
  useEffect(() => {
    const host = pptxPreviewHostRef.current;
    if (!host || !rawBytes || doc?.ext.toLowerCase() !== 'pptx' || officePdfUrl || pptIncludeNotes || pptxPreviewFailed) return;
    host.innerHTML = '';
    const w = Math.max(360, Math.min(host.clientWidth - 24 || 840, 980));
    const h = Math.round((w * 9) / 16);
    const previewer = initPptxPreview(host, { width: w, height: h, mode: 'list' });
    const buf = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength) as ArrayBuffer;
    previewer.preview(buf).catch(() => setPptxPreviewFailed(true));
    return () => {
      try {
        previewer.destroy();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [rawBytes, doc?.ext, officePdfUrl, pptIncludeNotes, pptxPreviewFailed]);

  useEffect(() => {
    const host = docxPreviewHostRef.current;
    if (!host || !rawBytes || doc?.ext.toLowerCase() !== 'docx' || officePdfUrl) return;
    host.innerHTML = '';
    const buf = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength) as ArrayBuffer;
    renderDocxPreview(buf, host, undefined, {
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: false,
      breakPages: true,
      useBase64URL: true,
    }).catch(() => {});
  }, [rawBytes, doc?.ext, officePdfUrl]);

  // Blob URL for PDF so Chromium/WebKit renders cleanly even for large base64 PDFs
  const pdfBlobUrl = useMemo(() => {
    if (!doc?.data_url || doc.kind !== 'pdf') return null;
    return base64PdfToBlobUrl(doc.data_url);
  }, [doc?.data_url, doc?.kind]);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl && pdfBlobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(pdfBlobUrl);
      }
    };
  }, [pdfBlobUrl]);

  const handleSaveTextFile = async () => {
    if (!doc) return;
    setSavingText(true);
    try {
      await notesApi.saveExternalTextFile(doc.path, textDraft);
      setDoc((cur) => (cur ? { ...cur, text_content: textDraft } : cur));
      setEditingText(false);
      onNotify(`Fichier « ${doc.name} » enregistré ✓`);
    } catch (e) {
      onNotify(String(e));
    } finally {
      setSavingText(false);
    }
  };

  const badgeInfo = useMemo(() => {
    const k = doc?.kind ?? '';
    switch (k) {
      case 'pdf':
        return { label: 'PDF', color: '#ef4444', icon: <FileText className="w-3.5 h-3.5 text-rose-400" /> };
      case 'word':
        return { label: doc?.ext.toUpperCase() || 'DOC', color: '#3b82f6', icon: <FileText className="w-3.5 h-3.5 text-blue-400" /> };
      case 'ppt':
        return { label: doc?.ext.toUpperCase() || 'PPT', color: '#f97316', icon: <Presentation className="w-3.5 h-3.5 text-orange-400" /> };
      case 'excel':
        return { label: doc?.ext.toUpperCase() || 'XLS', color: '#10b981', icon: <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> };
      case 'code':
      case 'markdown':
        return { label: doc?.ext.toUpperCase() || 'CODE', color: theme.accent, icon: <FileCode2 className="w-3.5 h-3.5" style={{ color: theme.accent }} /> };
      default:
        return { label: doc?.ext.toUpperCase() || 'FICHIER', color: theme.muted, icon: <FileText className="w-3.5 h-3.5 opacity-75" /> };
    }
  }, [doc, theme.accent, theme.muted]);

  const activeSheet = doc?.sheets?.[sheetIdx] ?? null;

  return (
    <div
      onMouseDown={onFocusPane}
      className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden"
      style={{
        background: theme.editorBg,
        color: theme.text,
        boxShadow: isFocusedPane ? `inset 0 2px 0 ${theme.accent}` : 'none',
      }}
    >
      {/* Header Bar (always stays on a single line) */}
      <div
        data-doc-viewer-header="1"
        className="px-2.5 py-1 border-b flex flex-nowrap items-center justify-between gap-2 text-xs shrink-0 min-w-0"
        style={{ background: theme.cardBg, borderColor: theme.border }}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
          <span className="shrink-0">{badgeInfo.icon}</span>
          <span className="font-bold truncate min-w-0" style={{ color: theme.heading }} title={doc ? `${path} (${formatBytes(doc.size_bytes)})` : path}>
            {name}
          </span>
          <span
            className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 whitespace-nowrap"
            style={{ background: 'rgba(148,163,184,0.16)', color: badgeInfo.color }}
          >
            {badgeInfo.label}
          </span>
          {doc && (
            <span className="hidden md:inline-block text-[10px] shrink-0 whitespace-nowrap" style={{ color: theme.muted }}>
              {formatBytes(doc.size_bytes)}
            </span>
          )}
        </div>

        <div className="flex flex-nowrap items-center gap-1 shrink-0 whitespace-nowrap">
          {doc?.kind === 'ppt' && !path.startsWith('web-') && (
            <div className="inline-flex items-center rounded-lg border p-0.5 text-[10px] shrink-0 whitespace-nowrap" style={{ borderColor: theme.border }}>
              <button
                type="button"
                onClick={() => handleTogglePptNotes(false)}
                className="px-1.5 py-0.5 rounded cursor-pointer whitespace-nowrap"
                style={{
                  background: !pptIncludeNotes ? theme.accentSoft : 'transparent',
                  color: !pptIncludeNotes ? theme.accent : theme.muted,
                }}
                title="Afficher les diapositives pleines sans les notes"
              >
                Sans notes
              </button>
              <button
                type="button"
                onClick={() => handleTogglePptNotes(true)}
                className="px-1.5 py-0.5 rounded cursor-pointer whitespace-nowrap"
                style={{
                  background: pptIncludeNotes ? theme.accentSoft : 'transparent',
                  color: pptIncludeNotes ? theme.accent : theme.muted,
                }}
                title="Afficher chaque diapositive avec sa page de notes / exercices"
              >
                Avec notes
              </button>
            </div>
          )}

          {doc?.kind === 'pdf' && (
            <div className="inline-flex items-center rounded-lg border p-0.5 text-[10px] shrink-0 whitespace-nowrap" style={{ borderColor: theme.border }}>
              <button
                type="button"
                onClick={() => setPdfMode('embed')}
                className="px-1.5 py-0.5 rounded cursor-pointer whitespace-nowrap"
                style={{
                  background: pdfMode === 'embed' ? theme.accentSoft : 'transparent',
                  color: pdfMode === 'embed' ? theme.accent : theme.muted,
                }}
              >
                Aperçu PDF
              </button>
              <button
                type="button"
                onClick={() => setPdfMode('annotate')}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded cursor-pointer whitespace-nowrap"
                style={{
                  background: pdfMode === 'annotate' ? theme.accentSoft : 'transparent',
                  color: pdfMode === 'annotate' ? theme.accent : theme.muted,
                }}
                title="Surligner ou encadrer une figure/formule et l'envoyer dans la note"
              >
                <Highlighter className="w-3 h-3" /> Annoter / Capturer
              </button>
              <button
                type="button"
                onClick={() => setPdfMode('text')}
                className="px-1.5 py-0.5 rounded cursor-pointer whitespace-nowrap"
                style={{
                  background: pdfMode === 'text' ? theme.accentSoft : 'transparent',
                  color: pdfMode === 'text' ? theme.accent : theme.muted,
                }}
              >
                Texte ({doc.pdf_pages?.length ?? 0} p.)
              </button>
            </div>
          )}

          {doc?.text_content !== undefined && doc?.text_content !== null && !['excel'].includes(doc.kind) && (
            editingText ? (
              <button
                type="button"
                disabled={savingText}
                onClick={() => { void handleSaveTextFile(); }}
                className="px-2 py-1 rounded-lg text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{ background: theme.accent }}
              >
                <Save className="w-3 h-3" /> Enregistrer
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditingText(true)}
                className="px-2 py-1 rounded-lg border text-[11px] cursor-pointer hover:bg-white/5"
                style={{ borderColor: theme.border }}
              >
                Éditer
              </button>
            )
          )}

          {doc && ['pdf', 'ppt', 'word', 'excel'].includes(doc.kind) && (
            <div
              data-doc-cite-controls="1"
              className="inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] shrink-0"
              style={{ borderColor: theme.border, background: theme.appBg }}
            >
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                title="Page / slide précédente"
                className="p-0.5 hover:opacity-80 cursor-pointer"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <span className="font-mono">
                {doc.kind === 'ppt' ? 'Slide' : doc.kind === 'excel' ? 'Feuille' : 'p.'}
              </span>
              <input
                type="number"
                min={1}
                value={doc.kind === 'excel' ? sheetIdx + 1 : currentPage}
                onChange={(e) => {
                  const val = Math.max(1, parseInt(e.target.value || '1', 10) || 1);
                  setCurrentPage(val);
                  if (doc.kind === 'excel' && doc.sheets && val <= doc.sheets.length) {
                    setSheetIdx(val - 1);
                  }
                }}
                className="w-10 text-center bg-transparent outline-none font-mono"
                title="Numéro de page / diapositive"
              />
              <button
                type="button"
                onClick={() => setCurrentPage((p) => p + 1)}
                title="Page / slide suivante"
                className="p-0.5 hover:opacity-80 cursor-pointer"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                data-cite-doc-page-btn="1"
                onClick={() => {
                  const pg = doc.kind === 'excel' ? sheetIdx + 1 : currentPage;
                  const refWiki = `[[${name}#page=${pg}]]`;
                  if (onInsertMarkdownIntoNote && hasActiveNote) {
                    onInsertMarkdownIntoNote(` ${refWiki} `);
                    onNotify(`Lien ajouté dans la note : ${refWiki}`);
                  } else {
                    void notesApi.copyText(refWiki).catch(() => {});
                    onNotify(`Lien copié : ${refWiki}`);
                  }
                }}
                title="Insérer un lien cliquable vers cette page dans la note active"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold cursor-pointer hover:opacity-90"
                style={{ background: theme.accentSoft, color: theme.accent }}
              >
                <Link2 className="w-3 h-3" /> Citer cette page
              </button>
            </div>
          )}

          {onOpenSideBySide && (
            <button
              type="button"
              onClick={onOpenSideBySide}
              title="Ouvrir côte à côte (Split)"
              className="p-1 rounded-lg border cursor-pointer hover:bg-white/5"
              style={{ borderColor: theme.border }}
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => { void loadDoc(true); }}
            title="Recharger le document depuis le disque"
            className="p-1 rounded-lg border cursor-pointer hover:bg-white/5"
            style={{ borderColor: theme.border }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {!path.startsWith('web-mounted://') && (
            <button
              type="button"
              onClick={() => { void notesApi.openFileInOs(path).catch((e) => onNotify(String(e))); }}
              title="Ouvrir avec l'application par défaut du système"
              className="p-1 rounded-lg border cursor-pointer hover:bg-white/5"
              style={{ borderColor: theme.border }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {loading ? (
          <div className="flex-1 flex items-center justify-center text-xs opacity-70">
            Chargement natif de « {name} »...
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2 text-xs">
            <div className="text-rose-400 font-semibold">{error}</div>
            {!path.startsWith('web-mounted://') && (
              <button
                type="button"
                onClick={() => { void notesApi.openFileInOs(path).catch((e) => onNotify(String(e))); }}
                className="px-3 py-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: theme.accent, color: theme.accent }}
              >
                Ouvrir avec l'application système
              </button>
            )}
          </div>
        ) : doc?.warning ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3 text-xs max-w-md mx-auto">
            <div className="opacity-85">{doc.warning}</div>
            {!path.startsWith('web-mounted://') && (
              <button
                type="button"
                onClick={() => { void notesApi.openFileInOs(path).catch((e) => onNotify(String(e))); }}
                className="px-3.5 py-2 rounded-xl text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ background: theme.accent }}
              >
                <ExternalLink className="w-3.5 h-3.5" /> Ouvrir dans l'application système
              </button>
            )}
          </div>
        ) : doc?.kind === 'pdf' ? (
          pdfMode === 'annotate' && doc.data_url ? (
            <PdfAnnotatorCanvas
              docKey={path}
              docName={name}
              pdfDataUrl={doc.data_url}
              currentPage={currentPage}
              onChangePage={setCurrentPage}
              hasActiveNote={hasActiveNote}
              onSendCaptureToNote={onSendCaptureToNote}
              onSendCaptureToOcclusion={onSendCaptureToOcclusion}
              onInsertMarkdownIntoNote={onInsertMarkdownIntoNote}
              onNotify={onNotify}
              theme={theme}
            />
          ) : pdfMode === 'embed' && pdfBlobUrl ? (
            <iframe
              key={`${pdfBlobUrl}-${currentPage}`}
              src={`${pdfBlobUrl}#page=${currentPage}&view=FitH&navpanes=0`}
              title={doc.name}
              className="w-full h-full min-w-0 min-h-0 flex-1 border-0 bg-zinc-900"
            />
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border flex-1 max-w-sm" style={{ borderColor: theme.border, background: theme.cardBg }}>
                  <Search className="w-3.5 h-3.5 opacity-60" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filtrer les pages PDF..."
                    className="bg-transparent outline-none text-xs w-full"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      const sel = window.getSelection()?.toString().trim() ?? '';
                      if (!sel) {
                        onNotify('Sélectionnez d’abord un passage de texte dans la page.');
                        return;
                      }
                      saveTextHighlight(currentPage, sel);
                      onNotify(`Passage surligné (page ${currentPage}) ✓`);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer"
                    style={{ borderColor: '#eab308', color: '#eab308', background: 'rgba(234,179,8,0.12)' }}
                  >
                    <Highlighter className="w-3 h-3" /> Surligner sélection
                  </button>
                  {hasActiveNote && onInsertMarkdownIntoNote && (
                    <button
                      type="button"
                      onClick={() => {
                        const sel = window.getSelection()?.toString().trim() ?? '';
                        if (!sel) {
                          onNotify('Sélectionnez d’abord un extrait de texte à envoyer.');
                          return;
                        }
                        saveTextHighlight(currentPage, sel);
                        const quoted = sel.split(/\r?\n/).map((l) => `> ${l}`).join('\n');
                        onInsertMarkdownIntoNote(`\n${quoted}\n> — [[${name}#page=${currentPage}]]\n`);
                        onNotify('Passage surligné et cité dans la note ✓');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white font-semibold cursor-pointer"
                      style={{ background: theme.accent }}
                    >
                      <Send className="w-3 h-3" /> Envoyer sélection → Note
                    </button>
                  )}
                </div>
              </div>
              {(doc.pdf_pages ?? [])
                .filter(([, t]) => !searchTerm.trim() || t.toLowerCase().includes(searchTerm.toLowerCase()))
                .map(([pageNum, text]) => {
                  const pageHls = textHighlights.filter((h) => h.page === pageNum);
                  return (
                    <div
                      key={pageNum}
                      id={`ext-pdf-page-${pageNum}`}
                      onMouseDown={() => setCurrentPage(pageNum)}
                      className="p-4 rounded-xl border space-y-2"
                      style={{ background: theme.cardBg, borderColor: currentPage === pageNum ? theme.accent : theme.border }}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: theme.accent }}>
                        <span>Page {pageNum}</span>
                        {pageHls.length > 0 && (
                          <span className="text-[10px] text-amber-400">{pageHls.length} surlignage(s)</span>
                        )}
                      </div>
                      {pageHls.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {pageHls.map((h) => (
                            <span
                              key={h.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-slate-900 font-medium"
                              style={{ background: '#fde047' }}
                            >
                              « {h.quote.slice(0, 80)}{h.quote.length > 80 ? '…' : ''} »
                            </span>
                          ))}
                        </div>
                      )}
                      <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed opacity-90 select-text">
                        {text || '(Page sans texte extractible — passez en mode Annoter / Capturer ou Aperçu PDF)'}
                      </pre>
                    </div>
                  );
                })}
            </div>
          )
        ) : doc?.kind === 'ppt' && doc.pptx_slides ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {officePdfUrl ? (
              <iframe
                key={`${officePdfUrl}-${currentPage}`}
                src={`${officePdfUrl}#page=${currentPage}&view=FitH&navpanes=0`}
                title={`${doc.name} (Rendu officiel PowerPoint)`}
                className="w-full h-full min-w-0 min-h-0 flex-1 border-0 bg-zinc-900"
              />
            ) : doc.ext.toLowerCase() === 'pptx' && !pptIncludeNotes && !pptxPreviewFailed ? (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
                {renderOfficeEngineBanner()}
                {renderingOfficePdf && (
                  <div
                    className="px-3 py-1 border-b text-[11px] flex items-center gap-2 shrink-0"
                    style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.accent }}
                  >
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Préparation du rendu officiel Microsoft PowerPoint (diapos masquées & pages de notes incluses)...
                  </div>
                )}
                <div
                  ref={pptxPreviewHostRef}
                  className="flex-1 min-h-0 min-w-0 overflow-auto p-4 flex flex-col items-center"
                  style={{ background: 'rgba(15, 23, 42, 0.45)' }}
                />
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {renderOfficeEngineBanner()}
                {renderingOfficePdf && (
                  <div
                    className="px-3 py-1 border-b text-[11px] flex items-center gap-2 shrink-0"
                    style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.accent }}
                  >
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Rendu officiel PowerPoint en cours (aperçu visuel autonome affiché ci-dessous)...
                  </div>
                )}
                <PptVisualSlideDeck
                  slides={doc.pptx_slides}
                  includeNotes={pptIncludeNotes}
                  theme={theme}
                  jumpSlide={currentPage}
                  notice={
                    !renderingOfficePdf && officePdfError
                      ? `Mode visuel autonome intégré (sans PowerPoint/LibreOffice)`
                      : null
                  }
                />
              </div>
            )}
          </div>
        ) : doc?.kind === 'word' && doc.docx_blocks ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {officePdfUrl ? (
              <iframe
                key={`${officePdfUrl}-${currentPage}`}
                src={`${officePdfUrl}#page=${currentPage}&view=FitH&navpanes=0`}
                title={`${doc.name} (Rendu officiel Word)`}
                className="w-full h-full min-w-0 min-h-0 flex-1 border-0 bg-zinc-900"
              />
            ) : doc.ext.toLowerCase() === 'docx' ? (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {renderOfficeEngineBanner()}
                {renderingOfficePdf && (
                  <div
                    className="px-3 py-1 border-b text-[11px] flex items-center gap-2 shrink-0"
                    style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.accent }}
                  >
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Préparation du rendu officiel Word...
                  </div>
                )}
                <div
                  ref={docxPreviewHostRef}
                  className="flex-1 min-h-0 min-w-0 overflow-auto p-4"
                  style={{ background: 'rgba(15, 23, 42, 0.38)' }}
                />
              </div>
            ) : renderingOfficePdf ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs opacity-80">
                <RefreshCw className="w-5 h-5 animate-spin" style={{ color: theme.accent }} />
                <div>Génération du rendu officiel Microsoft Word...</div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-5">
                {renderOfficeEngineBanner()}
                <div
                  className="max-w-3xl mx-auto rounded-2xl border p-6 space-y-3.5 shadow-lg"
                  style={{ background: theme.cardBg, borderColor: theme.border }}
                >
                  {doc.docx_blocks.length === 0 ? (
                    <div className="text-xs opacity-65 text-center py-8">Document Word vide.</div>
                  ) : (
                    doc.docx_blocks.map((blk, idx) => {
                      if (blk.block_type === 'heading') {
                        const cls =
                          blk.level === 1
                            ? 'text-xl font-bold pt-2'
                            : blk.level === 2
                            ? 'text-base font-bold pt-1.5'
                            : 'text-sm font-semibold pt-1';
                        return (
                          <div key={idx} className={cls} style={{ color: theme.heading }}>
                            {blk.text}
                          </div>
                        );
                      }
                      if (blk.block_type === 'table') {
                        return (
                          <div key={idx} className="overflow-x-auto rounded-xl border" style={{ borderColor: theme.border }}>
                            <table className="w-full text-xs border-collapse">
                              <tbody>
                                {blk.rows.map((row, ri) => (
                                  <tr key={ri} className="border-b" style={{ borderColor: theme.border, background: ri === 0 ? theme.sidebarBg : 'transparent' }}>
                                    {row.map((cell, ci) => (
                                      <td key={ci} className={`px-2.5 py-1.5 border-r last:border-r-0 ${ri === 0 ? 'font-bold' : ''}`} style={{ borderColor: theme.border }}>
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      }
                      if (blk.block_type === 'image') {
                        return (
                          <img
                            key={idx}
                            src={blk.data_url}
                            alt={blk.name}
                            className="max-h-80 rounded-xl border mx-auto"
                            style={{ borderColor: theme.border }}
                          />
                        );
                      }
                      return (
                        <p key={idx} className="text-sm leading-relaxed whitespace-pre-wrap">
                          {blk.text}
                        </p>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        ) : doc?.kind === 'excel' && doc.sheets ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="px-3 py-1.5 border-b flex items-center justify-between gap-2 shrink-0" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border flex-1 max-w-xs text-xs" style={{ borderColor: theme.border, background: theme.appBg }}>
                <Search className="w-3 h-3 opacity-60" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filtrer lignes..."
                  className="bg-transparent outline-none w-full"
                />
              </div>
              {activeSheet && (
                <span className="text-[10px] opacity-70">
                  {activeSheet.rows.length} ligne(s) × {activeSheet.rows[0]?.length ?? 0} col.
                </span>
              )}
            </div>

            {activeSheet && (
              <div className="flex-1 min-h-0 overflow-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-10" style={{ background: theme.cardBg }}>
                    <tr className="border-b" style={{ borderColor: theme.border }}>
                      <th className="px-2 py-1 text-[10px] font-mono opacity-60 border-r w-10 text-center" style={{ borderColor: theme.border }}>
                        #
                      </th>
                      {Array.from({ length: activeSheet.rows[0]?.length ?? 0 }, (_, ci) => (
                        <th key={ci} className="px-2.5 py-1 text-[10px] font-mono font-bold border-r text-left whitespace-nowrap" style={{ borderColor: theme.border, color: theme.accent }}>
                          {colIndexToLetter(ci)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeSheet.rows
                      .filter((r) => !searchTerm.trim() || r.some((c) => c.toLowerCase().includes(searchTerm.toLowerCase())))
                      .map((row, ri) => (
                        <tr key={ri} className="border-b hover:bg-white/5" style={{ borderColor: theme.border, background: ri === 0 ? theme.accentSoft : 'transparent' }}>
                          <td className="px-2 py-1 text-[10px] font-mono opacity-55 border-r text-center" style={{ borderColor: theme.border }}>
                            {ri + 1}
                          </td>
                          {row.map((cell, ci) => (
                            <td key={ci} className={`px-2.5 py-1 border-r whitespace-nowrap max-w-[260px] truncate ${ri === 0 ? 'font-bold' : ''}`} style={{ borderColor: theme.border }} title={cell}>
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {doc.sheets.length > 1 && (
              <div className="px-2 py-1 border-t flex items-center gap-1 overflow-x-auto shrink-0 text-[11px]" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
                {doc.sheets.map((sh, i) => (
                  <button
                    key={sh.name + i}
                    type="button"
                    onClick={() => setSheetIdx(i)}
                    className="px-2.5 py-1 rounded-md border cursor-pointer shrink-0 font-medium"
                    style={{
                      borderColor: i === sheetIdx ? theme.accent : theme.border,
                      background: i === sheetIdx ? theme.accentSoft : 'transparent',
                      color: i === sheetIdx ? theme.accent : theme.muted,
                    }}
                  >
                    {sh.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : doc?.kind === 'image' && doc.data_url ? (
          <div className="flex-1 min-h-0 overflow-auto p-6 flex items-center justify-center">
            <img src={doc.data_url} alt={doc.name} className="max-w-full max-h-full rounded-xl border object-contain shadow-lg" style={{ borderColor: theme.border }} />
          </div>
        ) : (doc?.kind === 'video' || doc?.kind === 'audio') && doc.data_url ? (
          <div className="flex-1 min-h-0 overflow-auto p-6 flex items-center justify-center">
            {doc.kind === 'video' ? (
              <video src={doc.data_url} controls className="max-w-full max-h-full rounded-xl border" style={{ borderColor: theme.border }} />
            ) : (
              <audio src={doc.data_url} controls className="w-full max-w-md" />
            )}
          </div>
        ) : editingText ? (
          <textarea
            value={textDraft}
            onChange={(e) => setTextDraft(e.target.value)}
            data-notes-editor="markdown"
            className="flex-1 w-full resize-none p-5 bg-transparent outline-none font-mono text-xs leading-relaxed"
            style={{ color: theme.text }}
          />
        ) : (
          <div className="flex-1 min-h-0 overflow-auto p-4 font-mono text-xs leading-relaxed">
            {(doc?.text_content ?? '').split('\n').map((line, li) => {
              const tokens = tokenizeCodeLine(line, doc?.ext || 'text');
              return (
                <div key={li} className="flex gap-3 hover:bg-white/5 px-1 rounded">
                  <span className="select-none opacity-35 w-8 text-right shrink-0">{li + 1}</span>
                  <span className="whitespace-pre-wrap break-all">
                    {tokens.map((tok, ti) => (
                      <span
                        key={ti}
                        style={{
                          color:
                            tok.type === 'keyword'
                              ? theme.accent
                              : tok.type === 'string'
                              ? '#10b981'
                              : tok.type === 'comment'
                              ? theme.muted
                              : tok.type === 'number'
                              ? '#f59e0b'
                              : theme.text,
                        }}
                      >
                        {tok.value}
                      </span>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
