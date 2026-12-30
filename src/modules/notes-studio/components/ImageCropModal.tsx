import React, { useEffect, useState } from 'react';
import { Crop, RotateCw, Save, X } from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface ImageCropModalProps {
  imageName: string;
  sourceDataUrl: string;
  theme: NotesThemePreset;
  onSave: (newDataUrl: string) => Promise<void>;
  onClose: () => void;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageName,
  sourceDataUrl,
  theme,
  onSave,
  onClose,
}) => {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [maxWidth, setMaxWidth] = useState<number>(1200);
  const [rotateDeg, setRotateDeg] = useState<number>(0);
  const [cropTop, setCropTop] = useState(0);
  const [cropBottom, setCropBottom] = useState(0);
  const [cropLeft, setCropLeft] = useState(0);
  const [cropRight, setCropRight] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string>(sourceDataUrl);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setImgEl(img);
    img.src = sourceDataUrl;
  }, [sourceDataUrl]);

  useEffect(() => {
    if (!imgEl) return;
    const sw = imgEl.naturalWidth;
    const sh = imgEl.naturalHeight;
    const sx = Math.round((cropLeft / 100) * sw);
    const sy = Math.round((cropTop / 100) * sh);
    const cw = Math.max(16, Math.round(sw * ((100 - cropLeft - cropRight) / 100)));
    const ch = Math.max(16, Math.round(sh * ((100 - cropTop - cropBottom) / 100)));

    const rotated = rotateDeg % 180 !== 0;
    const baseW = rotated ? ch : cw;
    const baseH = rotated ? cw : ch;
    const ratio = maxWidth > 0 && baseW > maxWidth ? maxWidth / baseW : 1;
    const outW = Math.max(16, Math.round(baseW * ratio));
    const outH = Math.max(16, Math.round(baseH * ratio));

    const cvs = document.createElement('canvas');
    cvs.width = outW;
    cvs.height = outH;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((rotateDeg * Math.PI) / 180);
    const drawW = rotated ? outH : outW;
    const drawH = rotated ? outW : outH;
    ctx.drawImage(imgEl, sx, sy, cw, ch, -drawW / 2, -drawH / 2, drawW, drawH);
    setPreviewUrl(cvs.toDataURL('image/png'));
  }, [imgEl, maxWidth, rotateDeg, cropTop, cropBottom, cropLeft, cropRight]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(previewUrl);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Crop className="w-4 h-4" style={{ color: theme.accent }} />
            Redimensionner & recadrer — {imageName}
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 min-h-0 overflow-y-auto space-y-4">
          <div className="flex justify-center bg-black/30 rounded-xl p-3 border" style={{ borderColor: theme.border }}>
            <img src={previewUrl} alt="Aperçu recadrage" className="max-h-64 object-contain rounded" />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Largeur max (redimensionnement)</span>
              <select
                value={maxWidth}
                onChange={(e) => setMaxWidth(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <option value={0}>Originale</option>
                <option value={1600}>1600 px (HD)</option>
                <option value={1200}>1200 px (Standard)</option>
                <option value={800}>800 px (Compact)</option>
                <option value={480}>480 px (Miniature)</option>
              </select>
            </label>

            <div className="space-y-1">
              <span className="block" style={{ color: theme.muted }}>Rotation</span>
              <button
                type="button"
                onClick={() => setRotateDeg((r) => (r + 90) % 360)}
                className="w-full px-2.5 py-1.5 rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <RotateCw className="w-3.5 h-3.5" /> Pivoter +90° ({rotateDeg}°)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              { label: `Rogner haut (${cropTop}%)`, val: cropTop, set: setCropTop, max: Math.max(0, 45 - cropBottom) },
              { label: `Rogner bas (${cropBottom}%)`, val: cropBottom, set: setCropBottom, max: Math.max(0, 45 - cropTop) },
              { label: `Rogner gauche (${cropLeft}%)`, val: cropLeft, set: setCropLeft, max: Math.max(0, 45 - cropRight) },
              { label: `Rogner droite (${cropRight}%)`, val: cropRight, set: setCropRight, max: Math.max(0, 45 - cropLeft) },
            ].map((s) => (
              <label key={s.label} className="space-y-1">
                <span style={{ color: theme.muted }}>{s.label}</span>
                <input
                  type="range"
                  min={0}
                  max={s.max}
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="w-full accent-rose-500"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="px-4 py-3 border-t flex justify-end gap-2" style={{ borderColor: theme.border }}>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            style={{ background: theme.accent }}
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Application...' : 'Enregistrer l’image'}
          </button>
        </div>
      </div>
    </div>
  );
};
