import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns,
  CopyPlus,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Maximize2,
  Minimize2,
  PanelLeft,
  Presentation,
  RefreshCw,
  Save,
  Search,
} from 'lucide-react';
import { init as initPptxPreview } from 'pptx-preview';
import { renderAsync as renderDocxPreview } from 'docx-preview';
import { notesApi } from '../api';
import type { ExternalDocContent, PptxSlideData } from '../types';
import { tokenizeCodeLine } from '../utils/markdownEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface NativeDocViewerProps {
  path: string;
  name: string;
  theme: NotesThemePreset;
  hasActiveNote?: boolean;
  isFocusedPane?: boolean;
  onFocusPane?: () => void;
  onOpenSideBySide?: () => void;
  onInsertMarkdownIntoNote?: (md: string) => void;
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

const PptSlideCanvas: React.FC<{
  slide: PptxSlideData;
  widthPx: number;
  accentColor: string;
}> = ({ slide, widthPx, accentColor }) => {
  const aspect = slide.aspect_ratio && slide.aspect_ratio > 0 ? slide.aspect_ratio : 16 / 9;
  const virtualW = 960;
  const virtualH = Math.round(virtualW / aspect);
  const scale = Math.max(0.08, widthPx / virtualW);
  const renderW = Math.max(60, Math.round(widthPx));
  const renderH = Math.max(40, Math.round(widthPx / aspect));
  const hasElements = Array.isArray(slide.elements) && slide.elements.length > 0;

  return (
    <div
      style={{
        width: renderW,
        height: renderH,
        position: 'relative',
        overflow: 'hidden',
        background: slide.bg_css || '#ffffff',
      }}
      className="select-text"
    >
      <div
        style={{
          width: virtualW,
          height: virtualH,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          position: 'relative',
          background: slide.bg_css || '#ffffff',
          color: '#1e293b',
          fontFamily: 'Segoe UI, Calibri, Inter, system-ui, sans-serif',
        }}
      >
        {hasElements ? (
          slide.elements!.map((el, idx) => {
            const boxStyle: React.CSSProperties = {
              position: 'absolute',
              left: `${el.x_pct}%`,
              top: `${el.y_pct}%`,
              width: `${el.w_pct}%`,
              height: `${el.h_pct}%`,
              boxSizing: 'border-box',
              background: el.fill || 'transparent',
              border: el.stroke ? `1.5px solid ${el.stroke}` : undefined,
              overflow: 'hidden',
            };

            if (el.kind === 'image' && el.image_url) {
              return (
                <div key={idx} style={boxStyle}>
                  <img
                    src={el.image_url}
                    alt={`Slide ${slide.index} object ${idx + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </div>
              );
            }

            if (el.kind === 'table' && el.table_rows) {
              return (
                <div key={idx} style={{ ...boxStyle, overflow: 'auto' }}>
                  <table
                    style={{
                      width: '100%',
                      height: '100%',
                      borderCollapse: 'collapse',
                      fontSize: '13px',
                      color: '#0f172a',
                    }}
                  >
                    <tbody>
                      {el.table_rows.map((row, ri) => (
                        <tr
                          key={ri}
                          style={{
                            background: ri === 0 ? accentColor : ri % 2 === 1 ? '#f8fafc' : '#ffffff',
                            color: ri === 0 ? '#ffffff' : '#0f172a',
                            fontWeight: ri === 0 ? 700 : 400,
                          }}
                        >
                          {row.map((cell, ci) => (
                            <td
                              key={ci}
                              style={{
                                border: '1px solid #cbd5e1',
                                padding: '6px 8px',
                                verticalAlign: 'middle',
                              }}
                            >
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

            return (
              <div
                key={idx}
                style={{
                  ...boxStyle,
                  padding: '6px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent:
                    el.valign === 'middle'
                      ? 'center'
                      : el.valign === 'bottom'
                        ? 'flex-end'
                        : 'flex-start',
                }}
              >
                {el.text_paragraphs.map((p, pi) => (
                  <div
                    key={pi}
                    style={{
                      textAlign: (p.align as React.CSSProperties['textAlign']) || 'left',
                      paddingLeft: `${(p.level || 0) * 18}px`,
                      marginBottom: '4px',
                      lineHeight: 1.25,
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent:
                        p.align === 'center'
                          ? 'center'
                          : p.align === 'right'
                            ? 'flex-end'
                            : 'flex-start',
                      gap: '6px',
                    }}
                  >
                    {p.bullet && (
                      <span style={{ color: accentColor, fontWeight: 700, flexShrink: 0 }}>•</span>
                    )}
                    <span>
                      {p.runs.map((r, ri) => (
                        <span
                          key={ri}
                          style={{
                            fontSize: `${Math.round((r.font_size_pt || 16) * 1.25)}px`,
                            fontWeight: r.bold ? 700 : 400,
                            fontStyle: r.italic ? 'italic' : 'normal',
                            textDecoration: r.underline ? 'underline' : 'none',
                            color: r.color || '#1e293b',
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {r.text}
                        </span>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            );
          })
        ) : (
          /* Authentic PowerPoint Slide Master Fallback for .ppt / .odp / Web */
          <div style={{ width: '100%', height: '100%', position: 'relative', background: '#ffffff', color: '#0f172a' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '8px', background: accentColor }} />
            <div
              style={{
                position: 'absolute',
                left: '56px',
                right: '56px',
                top: '42px',
                borderBottom: '2px solid #e2e8f0',
                paddingBottom: '12px',
              }}
            >
              <div style={{ fontSize: '32px', fontWeight: 700, color: '#0f172a', lineHeight: 1.15 }}>
                {slide.title}
              </div>
            </div>
            <div
              style={{
                position: 'absolute',
                left: '56px',
                right: slide.images.length > 0 ? '400px' : '56px',
                top: '132px',
                bottom: '44px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {slide.paragraphs.map((p, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '19px', lineHeight: 1.35, color: '#334155' }}>
                  <span style={{ color: accentColor, fontWeight: 700 }}>▸</span>
                  <span>{p}</span>
                </div>
              ))}
            </div>
            {slide.images.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  right: '44px',
                  top: '132px',
                  width: '330px',
                  bottom: '44px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {slide.images.slice(0, 3).map((src, idx) => (
                  <img
                    key={idx}
                    src={src}
                    alt={`Slide ${slide.index} visual ${idx + 1}`}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '6px' }}
                  />
                ))}
              </div>
            )}
            <div style={{ position: 'absolute', right: '28px', bottom: '14px', fontSize: '12px', color: '#64748b', fontWeight: 600 }}>
              {slide.index}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const NativeDocViewer: React.FC<NativeDocViewerProps> = ({
  path,
  name,
  theme,
  hasActiveNote = false,
  isFocusedPane = false,
  onFocusPane,
  onOpenSideBySide,
  onInsertMarkdownIntoNote,
  onNotify,
}) => {
  const [doc, setDoc] = useState<ExternalDocContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pdfMode, setPdfMode] = useState<'embed' | 'text'>('embed');
  const [pptMode, setPptMode] = useState<'official_pdf' | 'pptx_preview' | 'slides'>('slides');
  const [wordMode, setWordMode] = useState<'official_pdf' | 'docx_preview' | 'blocks'>('blocks');
  const [officePdfUrl, setOfficePdfUrl] = useState<string | null>(null);
  const [renderingOfficePdf, setRenderingOfficePdf] = useState(false);
  const [rawBytes, setRawBytes] = useState<Uint8Array | null>(null);
  const pptxPreviewHostRef = useRef<HTMLDivElement | null>(null);
  const docxPreviewHostRef = useRef<HTMLDivElement | null>(null);
  const [showThumbnails, setShowThumbnails] = useState(true);
  const [pptFullscreen, setPptFullscreen] = useState(false);
  const pptStageRef = useRef<HTMLDivElement | null>(null);
  const [pptStageWidth, setPptStageWidth] = useState(720);
  const [slideIdx, setSlideIdx] = useState(0);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingText, setEditingText] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [savingText, setSavingText] = useState(false);

  const loadDoc = async () => {
    setLoading(true);
    setError(null);
    setSlideIdx(0);
    setSheetIdx(0);
    setSearchTerm('');
    setEditingText(false);
    setRawBytes(null);
    setOfficePdfUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    try {
      const loaded = await notesApi.readExternalDoc(path);
      setDoc(loaded);
      setTextDraft(loaded.text_content ?? '');

      const ext = loaded.ext.toLowerCase();
      if (ext === 'pptx') {
        setPptMode('pptx_preview');
      } else {
        setPptMode('slides');
      }
      if (ext === 'docx') {
        setWordMode('docx_preview');
      } else {
        setWordMode('blocks');
      }

      if (ext === 'pptx' || ext === 'docx') {
        notesApi
          .readExternalRawB64(path)
          .then((b64) => {
            setRawBytes(b64ToUint8Array(b64));
          })
          .catch(() => {});
      }

      // Auto-upgrade to official PowerPoint / Word / LibreOffice rendering on Desktop
      if (!path.startsWith('web-') && (loaded.kind === 'ppt' || loaded.kind === 'word')) {
        setRenderingOfficePdf(true);
        notesApi
          .renderOfficeToPdf(path)
          .then((dataUrl) => {
            const blob = base64PdfToBlobUrl(dataUrl);
            if (blob) {
              setOfficePdfUrl((prev) => {
                if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
                return blob;
              });
              if (loaded.kind === 'ppt') setPptMode('official_pdf');
              if (loaded.kind === 'word') setWordMode('official_pdf');
            }
          })
          .catch(() => {
            // Silently keep pptx-preview / docx-preview / native canvas if Office/LibreOffice isn't installed
          })
          .finally(() => setRenderingOfficePdf(false));
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDoc();
  }, [path]);

  // Mount pptx-preview official OOXML renderer when in pptx_preview mode
  useEffect(() => {
    const host = pptxPreviewHostRef.current;
    if (!host || !rawBytes || doc?.ext.toLowerCase() !== 'pptx' || pptMode !== 'pptx_preview') return;
    let cancelled = false;
    host.innerHTML = '';
    const w = Math.max(360, Math.min(host.clientWidth - 24 || 840, 980));
    const h = Math.round((w * 9) / 16);
    const previewer = initPptxPreview(host, { width: w, height: h, mode: 'list' });
    const buf = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength) as ArrayBuffer;
    previewer.preview(buf).catch(() => {
      if (!cancelled) setPptMode('slides');
    });
    return () => {
      cancelled = true;
      try {
        previewer.destroy();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [rawBytes, doc?.ext, pptMode]);

  // Mount docx-preview official Word renderer when in docx_preview mode
  useEffect(() => {
    const host = docxPreviewHostRef.current;
    if (!host || !rawBytes || doc?.ext.toLowerCase() !== 'docx' || wordMode !== 'docx_preview') return;
    let cancelled = false;
    host.innerHTML = '';
    const buf = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength) as ArrayBuffer;
    renderDocxPreview(buf, host, undefined, {
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: false,
      breakPages: true,
      useBase64URL: true,
    }).catch(() => {
      if (!cancelled) setWordMode('blocks');
    });
    return () => {
      cancelled = true;
    };
  }, [rawBytes, doc?.ext, wordMode]);

  // Measure PPT main stage to keep exact 16:9 / 4:3 PowerPoint proportional scaling
  useEffect(() => {
    const el = pptStageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const aspect = doc?.pptx_slides?.[slideIdx]?.aspect_ratio || 16 / 9;
      const availW = Math.max(200, rect.width - 40);
      const availH = Math.max(160, rect.height - 40);
      const fitW = Math.min(availW, availH * aspect, 1080);
      setPptStageWidth(Math.max(180, Math.floor(fitW)));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc?.kind, doc?.pptx_slides, slideIdx, showThumbnails, pptMode]);

  useEffect(() => {
    if (!pptFullscreen) return;
    const total = doc?.pptx_slides?.length ?? 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPptFullscreen(false);
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        setSlideIdx((i) => Math.min(Math.max(0, total - 1), i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setSlideIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pptFullscreen, doc?.pptx_slides?.length]);

  const handleOpenOfficePdfView = async (targetKind: 'ppt' | 'word') => {
    if (officePdfUrl) {
      if (targetKind === 'ppt') setPptMode('official_pdf');
      else setWordMode('official_pdf');
      return;
    }
    setRenderingOfficePdf(true);
    try {
      const dataUrl = await notesApi.renderOfficeToPdf(path);
      const blob = base64PdfToBlobUrl(dataUrl);
      if (blob) {
        setOfficePdfUrl(blob);
        if (targetKind === 'ppt') setPptMode('official_pdf');
        else setWordMode('official_pdf');
      }
    } catch (e) {
      onNotify(String(e));
    } finally {
      setRenderingOfficePdf(false);
    }
  };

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

  const sendSnippetToNoteOrClipboard = async (md: string, label: string) => {
    if (onInsertMarkdownIntoNote && hasActiveNote) {
      onInsertMarkdownIntoNote(md);
      onNotify(`${label} inséré dans la note active ✓`);
    } else {
      await notesApi.copyText(md);
      onNotify(`${label} copié dans le presse-papiers ✓`);
    }
  };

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
        return { label: `WORD .${doc?.ext.toUpperCase()}`, color: '#3b82f6', icon: <FileText className="w-3.5 h-3.5 text-blue-400" /> };
      case 'ppt':
        return { label: `POWERPOINT .${doc?.ext.toUpperCase()}`, color: '#f97316', icon: <Presentation className="w-3.5 h-3.5 text-orange-400" /> };
      case 'excel':
        return { label: `EXCEL .${doc?.ext.toUpperCase()}`, color: '#10b981', icon: <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> };
      case 'code':
      case 'markdown':
        return { label: doc?.ext.toUpperCase() || 'CODE', color: theme.accent, icon: <FileCode2 className="w-3.5 h-3.5" style={{ color: theme.accent }} /> };
      default:
        return { label: doc?.ext.toUpperCase() || 'FICHIER', color: theme.muted, icon: <FileText className="w-3.5 h-3.5 opacity-75" /> };
    }
  }, [doc, theme.accent, theme.muted]);

  const activeSlide = doc?.pptx_slides?.[slideIdx] ?? null;
  const activeSheet = doc?.sheets?.[sheetIdx] ?? null;

  const copyCurrentExtract = () => {
    if (!doc) return;
    if (doc.kind === 'ppt' && activeSlide) {
      const md = [
        `## ${activeSlide.title}`,
        ...activeSlide.paragraphs.map((p) => `- ${p}`),
        activeSlide.notes ? `\n> **Notes présentateur :** ${activeSlide.notes}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      void sendSnippetToNoteOrClipboard(md, `Diapo ${activeSlide.index}`);
      return;
    }
    if (doc.kind === 'excel' && activeSheet && activeSheet.rows.length > 0) {
      const header = activeSheet.rows[0] || [];
      const cols = Math.max(1, header.length);
      const padRow = (r: string[]) =>
        `| ${Array.from({ length: cols }, (_, i) => (r[i] ?? '').replace(/\|/g, '\\|')).join(' | ')} |`;
      const mdLines = [
        `### ${doc.name} — ${activeSheet.name}`,
        padRow(header),
        `| ${Array.from({ length: cols }, () => '---').join(' | ')} |`,
        ...activeSheet.rows.slice(1, 50).map(padRow),
      ];
      void sendSnippetToNoteOrClipboard(mdLines.join('\n'), `Tableau « ${activeSheet.name} »`);
      return;
    }
    if (doc.kind === 'word' && doc.docx_blocks) {
      const md = doc.docx_blocks
        .map((b) => {
          if (b.block_type === 'heading') return `${'#'.repeat(b.level)} ${b.text}`;
          if (b.block_type === 'paragraph') return b.text;
          if (b.block_type === 'table' && b.rows.length > 0) {
            const cols = b.rows[0].length;
            const head = `| ${b.rows[0].join(' | ')} |`;
            const sep = `| ${Array.from({ length: cols }, () => '---').join(' | ')} |`;
            const body = b.rows.slice(1).map((r) => `| ${r.join(' | ')} |`).join('\n');
            return `${head}\n${sep}\n${body}`;
          }
          return '';
        })
        .filter(Boolean)
        .join('\n\n');
      void sendSnippetToNoteOrClipboard(md, 'Contenu Word');
      return;
    }
    if (doc.kind === 'pdf' && doc.pdf_pages) {
      const txt = doc.pdf_pages.map(([p, t]) => `### Page ${p}\n${t}`).join('\n\n');
      void sendSnippetToNoteOrClipboard(txt, 'Texte PDF');
      return;
    }
    if (doc.text_content) {
      void sendSnippetToNoteOrClipboard(doc.text_content, 'Contenu texte');
    }
  };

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
      {/* Header Bar */}
      <div
        className="px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
        style={{ background: theme.cardBg, borderColor: theme.border }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {badgeInfo.icon}
          <span className="font-bold truncate max-w-[220px]" style={{ color: theme.heading }} title={path}>
            {name}
          </span>
          <span
            className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0"
            style={{ background: 'rgba(148,163,184,0.16)', color: badgeInfo.color }}
          >
            {badgeInfo.label}
          </span>
          {doc && (
            <span className="text-[10px] shrink-0" style={{ color: theme.muted }}>
              {formatBytes(doc.size_bytes)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {doc?.kind === 'pdf' && (
            <div className="inline-flex rounded-lg border p-0.5 text-[10px]" style={{ borderColor: theme.border }}>
              <button
                type="button"
                onClick={() => setPdfMode('embed')}
                className="px-2 py-0.5 rounded cursor-pointer"
                style={{
                  background: pdfMode === 'embed' ? theme.accentSoft : 'transparent',
                  color: pdfMode === 'embed' ? theme.accent : theme.muted,
                }}
              >
                Aperçu PDF
              </button>
              <button
                type="button"
                onClick={() => setPdfMode('text')}
                className="px-2 py-0.5 rounded cursor-pointer"
                style={{
                  background: pdfMode === 'text' ? theme.accentSoft : 'transparent',
                  color: pdfMode === 'text' ? theme.accent : theme.muted,
                }}
              >
                Texte ({doc.pdf_pages?.length ?? 0} p.)
              </button>
            </div>
          )}

          {doc && (doc.kind === 'ppt' || doc.kind === 'word' || doc.kind === 'excel' || doc.kind === 'pdf' || doc.text_content) && (
            <button
              type="button"
              onClick={copyCurrentExtract}
              title={hasActiveNote ? 'Copier cet extrait directement dans votre note active' : 'Copier l’extrait dans le presse-papiers'}
              className="px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
            >
              <CopyPlus className="w-3 h-3" />
              <span>{hasActiveNote ? 'Vers Note' : 'Copier'}</span>
            </button>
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

          {onOpenSideBySide && (
            <button
              type="button"
              onClick={onOpenSideBySide}
              title="Ouvrir côte à côte (Split VS Code)"
              className="p-1 rounded-lg border cursor-pointer hover:bg-white/5"
              style={{ borderColor: theme.border }}
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => { void loadDoc(); }}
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
          pdfMode === 'embed' && pdfBlobUrl ? (
            <iframe
              src={`${pdfBlobUrl}#view=FitH&navpanes=0`}
              title={doc.name}
              className="w-full h-full min-w-0 min-h-0 flex-1 border-0 bg-zinc-900"
            />
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border max-w-sm" style={{ borderColor: theme.border, background: theme.cardBg }}>
                <Search className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filtrer les pages PDF..."
                  className="bg-transparent outline-none text-xs w-full"
                />
              </div>
              {(doc.pdf_pages ?? [])
                .filter(([, t]) => !searchTerm.trim() || t.toLowerCase().includes(searchTerm.toLowerCase()))
                .map(([pageNum, text]) => (
                  <div key={pageNum} className="p-4 rounded-xl border space-y-1.5" style={{ background: theme.cardBg, borderColor: theme.border }}>
                    <div className="text-[11px] font-bold" style={{ color: theme.accent }}>
                      Page {pageNum}
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed opacity-90">
                      {text || '(Page sans texte extractible — passez en mode Aperçu PDF)'}
                    </pre>
                  </div>
                ))}
            </div>
          )
        ) : doc?.kind === 'ppt' && doc.pptx_slides ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* PowerPoint Controls Ribbon */}
            <div className="px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowThumbnails((v) => !v)}
                  className="p-1 rounded border cursor-pointer hover:bg-white/5"
                  style={{ borderColor: showThumbnails ? theme.accent : theme.border, color: showThumbnails ? theme.accent : theme.muted }}
                  title="Afficher / masquer les miniatures des diapositives"
                >
                  <PanelLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={slideIdx <= 0}
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  className="px-2 py-1 rounded border cursor-pointer disabled:opacity-35 inline-flex items-center gap-1"
                  style={{ borderColor: theme.border }}
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Préc.
                </button>
                <span className="font-mono font-semibold px-1.5">
                  Diapo {slideIdx + 1} / {doc.pptx_slides.length}
                </span>
                <button
                  type="button"
                  disabled={slideIdx >= doc.pptx_slides.length - 1}
                  onClick={() => setSlideIdx((i) => Math.min((doc.pptx_slides?.length ?? 1) - 1, i + 1))}
                  className="px-2 py-1 rounded border cursor-pointer disabled:opacity-35 inline-flex items-center gap-1"
                  style={{ borderColor: theme.border }}
                >
                  Suiv. <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setPptFullscreen(true)}
                  className="px-2 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-white/5"
                  style={{ borderColor: theme.border, color: theme.heading }}
                  title="Lancer le Diaporama en plein écran (Échap pour quitter)"
                >
                  <Maximize2 className="w-3 h-3" style={{ color: theme.accent }} /> Diaporama
                </button>
                {!path.startsWith('web-') && (
                  <div className="inline-flex rounded-lg border p-0.5 text-[10px]" style={{ borderColor: theme.border }}>
                    {(officePdfUrl || renderingOfficePdf) && (
                      <button
                        type="button"
                        disabled={renderingOfficePdf}
                        onClick={() => { void handleOpenOfficePdfView('ppt'); }}
                        className="px-2 py-0.5 rounded cursor-pointer disabled:opacity-60"
                        style={{
                          background: pptMode === 'official_pdf' ? theme.accentSoft : 'transparent',
                          color: pptMode === 'official_pdf' ? theme.accent : theme.muted,
                        }}
                        title="Rendu officiel Microsoft PowerPoint / LibreOffice"
                      >
                        {renderingOfficePdf ? 'Rendu Office...' : 'Rendu Officiel'}
                      </button>
                    )}
                    {doc.ext.toLowerCase() === 'pptx' && (
                      <button
                        type="button"
                        onClick={() => setPptMode('pptx_preview')}
                        className="px-2 py-0.5 rounded cursor-pointer"
                        style={{
                          background: pptMode === 'pptx_preview' ? theme.accentSoft : 'transparent',
                          color: pptMode === 'pptx_preview' ? theme.accent : theme.muted,
                        }}
                        title="Moteur OOXML intégré (pptx-preview)"
                      >
                        Aperçu PPTX
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPptMode('slides')}
                      className="px-2 py-0.5 rounded cursor-pointer"
                      style={{
                        background: pptMode === 'slides' ? theme.accentSoft : 'transparent',
                        color: pptMode === 'slides' ? theme.accent : theme.muted,
                      }}
                    >
                      Diapos & Notes
                    </button>
                    {!officePdfUrl && !renderingOfficePdf && (
                      <button
                        type="button"
                        onClick={() => { void handleOpenOfficePdfView('ppt'); }}
                        className="px-2 py-0.5 rounded cursor-pointer"
                        style={{ color: theme.muted }}
                        title="Forcer conversion PowerPoint / LibreOffice locale"
                      >
                        Office PDF
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {pptMode === 'official_pdf' && officePdfUrl ? (
              <iframe
                src={`${officePdfUrl}#view=FitH&navpanes=0`}
                title={`${doc.name} (Office PDF)`}
                className="w-full h-full min-w-0 min-h-0 flex-1 border-0 bg-zinc-900"
              />
            ) : pptMode === 'pptx_preview' && doc.ext.toLowerCase() === 'pptx' ? (
              <div
                ref={pptxPreviewHostRef}
                className="flex-1 min-h-0 min-w-0 overflow-auto p-4 flex flex-col items-center"
                style={{ background: 'rgba(15, 23, 42, 0.45)' }}
              />
            ) : (
              <div className="flex-1 min-h-0 flex overflow-hidden">
                {/* PowerPoint Left Thumbnail Filmstrip */}
                {showThumbnails && (
                  <div
                    className="w-40 shrink-0 min-h-0 overflow-y-auto border-r p-2 space-y-2.5"
                    style={{ background: theme.sidebarBg, borderColor: theme.border }}
                  >
                    {doc.pptx_slides.map((s, idx) => {
                      const isCur = idx === slideIdx;
                      return (
                        <button
                          key={s.index}
                          type="button"
                          onClick={() => setSlideIdx(idx)}
                          className="w-full text-left flex items-start gap-1.5 group cursor-pointer"
                          title={s.title}
                        >
                          <span
                            className="text-[10px] font-mono w-4 text-right shrink-0 pt-1"
                            style={{ color: isCur ? theme.accent : theme.muted, fontWeight: isCur ? 700 : 400 }}
                          >
                            {idx + 1}
                          </span>
                          <div
                            className="flex-1 min-w-0 rounded overflow-hidden shadow transition-all"
                            style={{
                              outline: isCur ? `2px solid ${theme.accent}` : `1px solid ${theme.border}`,
                            }}
                          >
                            <PptSlideCanvas slide={s} widthPx={122} accentColor={theme.accent} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* PowerPoint Main Slide Canvas + Bottom Presenter Notes */}
                <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                  {activeSlide && (
                    <>
                      <div
                        ref={pptStageRef}
                        className="flex-1 min-h-0 overflow-auto flex items-center justify-center p-5"
                        style={{ background: 'rgba(15, 23, 42, 0.45)' }}
                      >
                        <div
                          className="rounded-lg shadow-2xl overflow-hidden border"
                          style={{ borderColor: 'rgba(255,255,255,0.14)' }}
                        >
                          <PptSlideCanvas
                            slide={activeSlide}
                            widthPx={pptStageWidth}
                            accentColor={theme.accent}
                          />
                        </div>
                      </div>

                      {activeSlide.notes && (
                        <div
                          className="border-t px-4 py-2 text-xs max-h-28 overflow-y-auto shrink-0 space-y-0.5"
                          style={{ background: theme.sidebarBg, borderColor: theme.border }}
                        >
                          <div className="font-bold text-[10px] uppercase tracking-wider" style={{ color: theme.accent }}>
                            Notes du présentateur — Diapo {activeSlide.index}
                          </div>
                          <div className="whitespace-pre-wrap opacity-90">{activeSlide.notes}</div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Fullscreen Slideshow Overlay */}
            {pptFullscreen && activeSlide && (
              <div className="fixed inset-0 z-[9999] bg-black flex flex-col items-center justify-center p-6">
                <div className="rounded-xl overflow-hidden shadow-2xl">
                  <PptSlideCanvas
                    slide={activeSlide}
                    widthPx={
                      typeof window !== 'undefined'
                        ? Math.min(window.innerWidth - 64, (window.innerHeight - 110) * (activeSlide.aspect_ratio || 16 / 9))
                        : 1024
                    }
                    accentColor={theme.accent}
                  />
                </div>
                <div className="mt-4 flex items-center gap-3 px-4 py-1.5 rounded-full bg-zinc-900/90 border border-white/15 text-xs text-white">
                  <button
                    type="button"
                    disabled={slideIdx <= 0}
                    onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                    className="px-2 py-0.5 rounded hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono">
                    {slideIdx + 1} / {doc.pptx_slides.length}
                  </span>
                  <button
                    type="button"
                    disabled={slideIdx >= doc.pptx_slides.length - 1}
                    onClick={() => setSlideIdx((i) => Math.min((doc.pptx_slides?.length ?? 1) - 1, i + 1))}
                    className="px-2 py-0.5 rounded hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPptFullscreen(false)}
                    className="ml-2 px-2.5 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Minimize2 className="w-3.5 h-3.5" /> Quitter (Échap)
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : doc?.kind === 'word' && doc.docx_blocks ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {(!path.startsWith('web-') || doc.ext.toLowerCase() === 'docx') && (
              <div className="px-3 py-1.5 border-b flex items-center justify-between gap-2 text-xs shrink-0" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
                <span className="text-[11px] opacity-75">
                  {wordMode === 'official_pdf'
                    ? 'Rendu officiel Word / Office'
                    : wordMode === 'docx_preview'
                      ? 'Mise en page Word intégrée'
                      : 'Texte structuré'}
                </span>
                <div className="inline-flex rounded-lg border p-0.5 text-[10px]" style={{ borderColor: theme.border }}>
                  {(officePdfUrl || renderingOfficePdf) && (
                    <button
                      type="button"
                      disabled={renderingOfficePdf}
                      onClick={() => { void handleOpenOfficePdfView('word'); }}
                      className="px-2 py-0.5 rounded cursor-pointer disabled:opacity-60"
                      style={{
                        background: wordMode === 'official_pdf' ? theme.accentSoft : 'transparent',
                        color: wordMode === 'official_pdf' ? theme.accent : theme.muted,
                      }}
                    >
                      {renderingOfficePdf ? 'Rendu Office...' : 'Rendu Officiel'}
                    </button>
                  )}
                  {doc.ext.toLowerCase() === 'docx' && (
                    <button
                      type="button"
                      onClick={() => setWordMode('docx_preview')}
                      className="px-2 py-0.5 rounded cursor-pointer"
                      style={{
                        background: wordMode === 'docx_preview' ? theme.accentSoft : 'transparent',
                        color: wordMode === 'docx_preview' ? theme.accent : theme.muted,
                      }}
                    >
                      Pages Word
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setWordMode('blocks')}
                    className="px-2 py-0.5 rounded cursor-pointer"
                    style={{
                      background: wordMode === 'blocks' ? theme.accentSoft : 'transparent',
                      color: wordMode === 'blocks' ? theme.accent : theme.muted,
                    }}
                  >
                    Texte structuré
                  </button>
                </div>
              </div>
            )}

            {wordMode === 'official_pdf' && officePdfUrl ? (
              <iframe
                src={`${officePdfUrl}#view=FitH&navpanes=0`}
                title={`${doc.name} (Word PDF)`}
                className="w-full h-full min-w-0 min-h-0 flex-1 border-0 bg-zinc-900"
              />
            ) : wordMode === 'docx_preview' && doc.ext.toLowerCase() === 'docx' ? (
              <div
                ref={docxPreviewHostRef}
                className="flex-1 min-h-0 min-w-0 overflow-auto p-4"
                style={{ background: 'rgba(15, 23, 42, 0.38)' }}
              />
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-5">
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
