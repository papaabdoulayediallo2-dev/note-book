import React, { useEffect, useRef, useState } from 'react';
import { Check, EyeOff, ImagePlus, Layers, Trash2, Upload, X } from 'lucide-react';
import type { NoteRecord } from '../types';
import {
  parseOcclusionBlock,
  serializeOcclusionBlock,
  type OcclusionBox,
  type OcclusionMode,
} from '../utils/medicalSuiteEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface ImageOcclusionModalProps {
  activeNote: NoteRecord | null;
  initialImage?: { name: string; dataUrl: string } | null;
  initialEdit?: { code: string; lineIndex: number; resolvedSrc: string } | null;
  theme: NotesThemePreset;
  onInsertOcclusionBlock: (
    filename: string,
    dataUrl: string | null,
    occlusionMarkdown: string,
  ) => Promise<void>;
  onUpdateOcclusionBlock?: (lineIndex: number, nextCodeBody: string) => void;
  onClose: () => void;
}

export const ImageOcclusionModal: React.FC<ImageOcclusionModalProps> = ({
  activeNote,
  initialImage,
  initialEdit,
  theme,
  onInsertOcclusionBlock,
  onUpdateOcclusionBlock,
  onClose,
}) => {
  const parsedEdit = initialEdit ? parseOcclusionBlock(initialEdit.code) : null;
  const [title, setTitle] = useState(parsedEdit?.title || 'Planche Anatomique');
  const [imageName, setImageName] = useState(initialImage?.name || 'anatomie.png');
  const [imageDataUrl, setImageDataUrl] = useState(initialEdit?.resolvedSrc || initialImage?.dataUrl || '');
  const [existingImageRef] = useState<string>(parsedEdit?.image || '');
  const [mode, setMode] = useState<OcclusionMode>(parsedEdit?.mode || 'hide_all_guess_one');
  const [boxes, setBoxes] = useState<OcclusionBox[]>(parsedEdit?.boxes || []);
  const [selectedId, setSelectedId] = useState<string | null>(parsedEdit?.boxes[0]?.id ?? null);
  const [dragRect, setDragRect] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [movingBox, setMovingBox] = useState<{
    id: string;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialImage?.dataUrl) {
      setImageDataUrl(initialImage.dataUrl);
      setImageName(initialImage.name || 'capture_anatomie.png');
    }
  }, [initialImage]);

  const handleUploadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageName(file.name);
        setBoxes([]);
        setSelectedId(null);
        const stem = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        if (stem) setTitle(stem);
      }
    };
    reader.readAsDataURL(file);
  };

  const finalizeDrag = () => {
    if (!dragRect || !stageRef.current) {
      setDragRect(null);
      return;
    }
    const wBox = stageRef.current.clientWidth;
    const hBox = stageRef.current.clientHeight;
    const left = Math.max(0, Math.min(dragRect.x0, dragRect.x1));
    const top = Math.max(0, Math.min(dragRect.y0, dragRect.y1));
    const width = Math.abs(dragRect.x1 - dragRect.x0);
    const height = Math.abs(dragRect.y1 - dragRect.y0);
    setDragRect(null);

    if (wBox <= 0 || hBox <= 0 || width < 12 || height < 12) return;

    const newBox: OcclusionBox = {
      id: `occ_${Date.now().toString(36)}_${boxes.length + 1}`,
      xPct: Number(((left / wBox) * 100).toFixed(2)),
      yPct: Number(((top / hBox) * 100).toFixed(2)),
      wPct: Number(((width / wBox) * 100).toFixed(2)),
      hPct: Number(((height / hBox) * 100).toFixed(2)),
      label: `Structure #${boxes.length + 1}`,
    };
    setBoxes((prev) => [...prev, newBox]);
    setSelectedId(newBox.id);
  };

  const handleSaveAndInsert = async () => {
    if ((!imageDataUrl && !existingImageRef) || boxes.length === 0) return;
    setSaving(true);
    try {
      if (initialEdit && existingImageRef && onUpdateOcclusionBlock) {
        const fenced = serializeOcclusionBlock({
          title: title.trim() || 'Planche Anatomique',
          image: existingImageRef,
          mode,
          boxes,
        });
        const innerBody = fenced.replace(/^```occlusion\n/, '').replace(/\n```$/, '');
        onUpdateOcclusionBlock(initialEdit.lineIndex, innerBody);
        onClose();
        return;
      }
      const placeholderMd = serializeOcclusionBlock({
        title: title.trim() || 'Planche Anatomique',
        image: '__ATT_SRC__',
        mode,
        boxes,
      });
      await onInsertOcclusionBlock(imageName, imageDataUrl, placeholderMd);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const selectedBox = boxes.find((b) => b.id === selectedId) ?? null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
      <div
        className="w-full max-w-5xl h-[88vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Header */}
        <div
          className="px-4 py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4" style={{ color: theme.accent }} />
            <span className="font-bold text-sm" style={{ color: theme.heading }}>
              Image Occlusion — Anatomie, Histologie &amp; Schémas
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) handleUploadFile(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border, background: theme.appBg, color: theme.heading }}
            >
              <Upload className="w-3.5 h-3.5" /> Importer une image
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Workspace */}
        <div className="flex-1 min-h-0 flex max-md:flex-col overflow-hidden">
          {/* Left Stage */}
          <div className="flex-1 min-h-0 overflow-auto p-4 flex flex-col items-center justify-center bg-black/35">
            {!imageDataUrl ? (
              <div
                className="w-full max-w-md rounded-2xl border-2 border-dashed p-8 text-center space-y-3"
                style={{ borderColor: theme.border, background: theme.appBg }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) handleUploadFile(file);
                }}
              >
                <ImagePlus className="w-10 h-10 mx-auto" style={{ color: theme.accent }} />
                <div className="font-bold text-sm" style={{ color: theme.heading }}>
                  Déposez une planche d&apos;anatomie ou une radio
                </div>
                <p className="opacity-75">
                  Tracez ensuite des rectangles sur les légendes à cacher. Chaque cache deviendra automatiquement une carte de révision SM-2.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl text-white font-semibold cursor-pointer"
                  style={{ background: theme.accent }}
                >
                  Choisir une image
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-w-full">
                <div className="text-center text-[11px]" style={{ color: theme.muted }}>
                  Cliquez et glissez sur l&apos;image pour tracer un cache numéroté (#1, #2…)
                </div>
                <div
                  ref={stageRef}
                  className="relative select-none cursor-crosshair rounded-lg overflow-hidden border shadow-xl inline-block"
                  style={{ borderColor: theme.border, maxWidth: '100%' }}
                  onMouseDown={(e) => {
                    if (!stageRef.current) return;
                    const r = stageRef.current.getBoundingClientRect();
                    const x = e.clientX - r.left;
                    const y = e.clientY - r.top;
                    setDragRect({ x0: x, y0: y, x1: x, y1: y });
                  }}
                  onMouseMove={(e) => {
                    if (movingBox && stageRef.current) {
                      const wBox = stageRef.current.clientWidth || 1;
                      const hBox = stageRef.current.clientHeight || 1;
                      const dxPct = ((e.clientX - movingBox.startX) / wBox) * 100;
                      const dyPct = ((e.clientY - movingBox.startY) / hBox) * 100;
                      setBoxes((prev) =>
                        prev.map((bx) =>
                          bx.id === movingBox.id
                            ? {
                                ...bx,
                                xPct: Math.max(0, Math.min(100 - bx.wPct, Number((movingBox.origXPct + dxPct).toFixed(2)))),
                                yPct: Math.max(0, Math.min(100 - bx.hPct, Number((movingBox.origYPct + dyPct).toFixed(2)))),
                              }
                            : bx,
                        ),
                      );
                      return;
                    }
                    if (!dragRect || !stageRef.current) return;
                    const r = stageRef.current.getBoundingClientRect();
                    setDragRect((prev) =>
                      prev ? { ...prev, x1: e.clientX - r.left, y1: e.clientY - r.top } : null,
                    );
                  }}
                  onMouseUp={() => {
                    if (movingBox) {
                      setMovingBox(null);
                      return;
                    }
                    finalizeDrag();
                  }}
                  onMouseLeave={() => {
                    setMovingBox(null);
                    if (dragRect) finalizeDrag();
                  }}
                >
                  <img
                    src={imageDataUrl}
                    alt={title}
                    className="max-h-[62vh] w-auto block pointer-events-none"
                  />
                  {boxes.map((box, idx) => {
                    const isSel = box.id === selectedId;
                    return (
                      <div
                        key={box.id}
                        onMouseDown={(ev) => {
                          ev.stopPropagation();
                          setSelectedId(box.id);
                          setMovingBox({
                            id: box.id,
                            startX: ev.clientX,
                            startY: ev.clientY,
                            origXPct: box.xPct,
                            origYPct: box.yPct,
                          });
                        }}
                        className="absolute flex items-center justify-center rounded cursor-move"
                        style={{
                          left: `${box.xPct}%`,
                          top: `${box.yPct}%`,
                          width: `${box.wPct}%`,
                          height: `${box.hPct}%`,
                          background: isSel ? 'rgba(245,158,11,0.78)' : `${theme.accent}cc`,
                          border: isSel ? '2px solid #ffffff' : '2px solid rgba(255,255,255,0.8)',
                        }}
                      >
                        <span className="px-1.5 py-0.5 rounded bg-black/65 text-white font-mono text-[11px] font-bold">
                          #{idx + 1}{box.group ? `·${box.group}` : ''}
                        </span>
                      </div>
                    );
                  })}
                  {dragRect && (
                    <div
                      className="absolute pointer-events-none"
                      style={{
                        left: Math.min(dragRect.x0, dragRect.x1),
                        top: Math.min(dragRect.y0, dragRect.y1),
                        width: Math.abs(dragRect.x1 - dragRect.x0),
                        height: Math.abs(dragRect.y1 - dragRect.y0),
                        border: `2px dashed ${theme.accent}`,
                        background: `${theme.accent}33`,
                      }}
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar: Zones & Properties */}
          <div
            className="w-80 max-md:w-full border-l max-md:border-l-0 max-md:border-t p-3.5 flex flex-col gap-3 overflow-y-auto shrink-0"
            style={{ background: theme.sidebarBg, borderColor: theme.border }}
          >
            <div className="space-y-1">
              <label className="font-semibold text-[11px]" style={{ color: theme.heading }}>
                Titre de la planche
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                style={{ borderColor: theme.border, background: theme.appBg }}
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-[11px]" style={{ color: theme.heading }}>
                Mode d&apos;occlusion SM-2
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMode('hide_all_guess_one')}
                  className="px-2 py-1.5 rounded-lg border text-[10.5px] font-semibold cursor-pointer"
                  style={{
                    borderColor: mode === 'hide_all_guess_one' ? theme.accent : theme.border,
                    background: mode === 'hide_all_guess_one' ? theme.accentSoft : theme.appBg,
                    color: mode === 'hide_all_guess_one' ? theme.accent : theme.muted,
                  }}
                >
                  <EyeOff className="w-3 h-3 inline mr-1" />
                  Tout cacher, 1 cible
                </button>
                <button
                  type="button"
                  onClick={() => setMode('hide_one')}
                  className="px-2 py-1.5 rounded-lg border text-[10.5px] font-semibold cursor-pointer"
                  style={{
                    borderColor: mode === 'hide_one' ? theme.accent : theme.border,
                    background: mode === 'hide_one' ? theme.accentSoft : theme.appBg,
                    color: mode === 'hide_one' ? theme.accent : theme.muted,
                  }}
                >
                  Cacher 1 seule zone
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="font-bold text-[11.5px]" style={{ color: theme.heading }}>
                Zones masquées ({boxes.length})
              </span>
              {boxes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBoxes([]);
                    setSelectedId(null);
                  }}
                  className="text-[10.5px] text-rose-400 hover:underline cursor-pointer"
                >
                  Tout effacer
                </button>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
              {boxes.length === 0 ? (
                <div className="p-3 rounded-lg border text-[11px] opacity-75" style={{ borderColor: theme.border, background: theme.appBg }}>
                  Aucune zone tracée. Tracez des rectangles sur les légendes de votre schéma.
                </div>
              ) : (
                boxes.map((b, idx) => (
                  <div
                    key={b.id}
                    onClick={() => setSelectedId(b.id)}
                    className="p-2 rounded-lg border space-y-1.5 cursor-pointer"
                    style={{
                      borderColor: selectedBox?.id === b.id ? theme.accent : theme.border,
                      background: theme.appBg,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[11px]" style={{ color: theme.accent }}>
                        Cache #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setBoxes((prev) => prev.filter((x) => x.id !== b.id));
                        }}
                        className="text-rose-400 hover:opacity-80 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={b.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBoxes((prev) => prev.map((x) => (x.id === b.id ? { ...x, label: val } : x)));
                      }}
                      placeholder="Réponse exacte (ex: Valvule mitrale)"
                      className="w-full px-2 py-1 rounded border bg-transparent outline-none text-[11.5px]"
                      style={{ borderColor: theme.border }}
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={b.hint || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBoxes((prev) => prev.map((x) => (x.id === b.id ? { ...x, hint: val || undefined } : x)));
                        }}
                        placeholder="Indice optionnel..."
                        className="flex-1 min-w-0 px-2 py-1 rounded border bg-transparent outline-none text-[11px] opacity-85"
                        style={{ borderColor: theme.border }}
                      />
                      <input
                        type="text"
                        value={b.group || ''}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\|/g, '').trim();
                          setBoxes((prev) => prev.map((x) => (x.id === b.id ? { ...x, group: val || undefined } : x)));
                        }}
                        placeholder="Grp c1"
                        title="Groupement de caches (ex: c1 pour révéler plusieurs zones liées ensemble)"
                        className="w-16 px-2 py-1 rounded border bg-transparent outline-none text-[11px] font-mono"
                        style={{ borderColor: theme.border }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              disabled={!activeNote || (!imageDataUrl && !existingImageRef) || boxes.length === 0 || saving}
              onClick={() => {
                void handleSaveAndInsert();
              }}
              className="w-full py-2.5 rounded-xl text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              style={{ background: theme.accent }}
            >
              <Check className="w-4 h-4" />
              {saving
                ? 'Enregistrement…'
                : initialEdit
                  ? `Mettre à jour (${boxes.length} cache${boxes.length > 1 ? 's' : ''})`
                  : `Insérer (${boxes.length} carte${boxes.length > 1 ? 's' : ''} SM-2)`}
            </button>
            {!activeNote && (
              <div className="text-[10.5px] text-rose-400 text-center">
                Ouvrez d&apos;abord une note pour insérer l&apos;Image Occlusion.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
