import React from 'react';
import {
  Brush,
  Crop,
  ExternalLink,
  FileText,
  Film,
  Paperclip,
  Pencil,
  ScanText,
  Trash2,
} from 'lucide-react';
import type { NoteAttachment } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface NoteAttachmentsStripProps {
  attachments: NoteAttachment[];
  attachmentUrls?: Record<string, string>;
  theme: NotesThemePreset;
  isReadOnly?: boolean;
  onLoadPreview?: (att: NoteAttachment) => void;
  onEditSketch?: (att: NoteAttachment) => void;
  onCropAttachment?: (att: NoteAttachment) => void;
  onRunOcr?: (att: NoteAttachment) => void;
  onOpenOs?: (att: NoteAttachment) => void;
  onRemoveAttachment?: (att: NoteAttachment) => void;
}

export const NoteAttachmentsStrip: React.FC<NoteAttachmentsStripProps> = ({
  attachments,
  attachmentUrls = {},
  theme,
  isReadOnly = false,
  onLoadPreview,
  onEditSketch,
  onCropAttachment,
  onRunOcr,
  onOpenOs,
  onRemoveAttachment,
}) => {
  if (attachments.length === 0) return null;

  return (
    <div
      className="px-4 py-2.5 border-t shrink-0 max-h-48 overflow-y-auto"
      style={{ borderColor: theme.border, background: theme.cardBg }}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: theme.muted }}>
          <Paperclip className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          Croquis & Pièces jointes ({attachments.length})
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {attachments.map((att) => {
          const isVisual = att.kind === 'image' || att.kind === 'sketch';
          const url = attachmentUrls[att.id];
          return (
            <div
              key={att.id}
              className="rounded-lg border p-2 flex flex-col gap-1.5"
              style={{ borderColor: theme.border, background: theme.editorBg }}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold" style={{ color: theme.heading }}>
                  {att.kind === 'sketch' ? (
                    <Brush className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                  ) : att.kind === 'pdf' ? (
                    <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                  ) : att.kind === 'video' ? (
                    <Film className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                  ) : (
                    <Paperclip className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                  )}
                  <span className="truncate" title={att.name}>{att.name}</span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {att.kind === 'sketch' && onEditSketch && !isReadOnly && (
                    <button
                      type="button"
                      onClick={() => onEditSketch(att)}
                      title="Modifier ce croquis"
                      className="p-1 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: theme.accent }}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                  {isVisual && onCropAttachment && !isReadOnly && (
                    <button
                      type="button"
                      onClick={() => onCropAttachment(att)}
                      title="Recadrer"
                      className="p-1 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: theme.muted }}
                    >
                      <Crop className="w-3 h-3" />
                    </button>
                  )}
                  {(isVisual || att.kind === 'pdf') && onRunOcr && (
                    <button
                      type="button"
                      onClick={() => onRunOcr(att)}
                      title="Extraire le texte OCR"
                      className="p-1 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: theme.muted }}
                    >
                      <ScanText className="w-3 h-3" />
                    </button>
                  )}
                  {onOpenOs && (
                    <button
                      type="button"
                      onClick={() => onOpenOs(att)}
                      title="Ouvrir dans Windows"
                      className="p-1 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: theme.muted }}
                    >
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                  {!isReadOnly && onRemoveAttachment && (
                    <button
                      type="button"
                      onClick={() => onRemoveAttachment(att)}
                      title="Supprimer"
                      className="p-1 rounded hover:text-rose-400 cursor-pointer"
                      style={{ color: theme.muted }}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {isVisual && url && (
                <img
                  src={url}
                  alt={att.name}
                  className="max-h-24 w-full object-contain rounded border"
                  style={{ borderColor: theme.border, background: theme.appBg }}
                />
              )}
              {isVisual && !url && onLoadPreview && (
                <button
                  type="button"
                  onClick={() => onLoadPreview(att)}
                  className="text-[10px] py-1 px-2 rounded border cursor-pointer"
                  style={{ borderColor: theme.border, color: theme.accent }}
                >
                  Afficher l’aperçu
                </button>
              )}
              {att.ocr_text && (
                <div
                  className="text-[10px] px-1.5 py-1 rounded truncate"
                  style={{ background: theme.appBg, color: theme.muted }}
                  title={att.ocr_text}
                >
                  OCR : {att.ocr_text}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
