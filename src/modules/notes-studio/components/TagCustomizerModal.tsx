import React, { useMemo, useState } from 'react';
import { Pin, Save, Search, X } from 'lucide-react';
import type { TagMeta } from '../types';
import {
  TAG_COLOR_PALETTE,
  TAG_ICON_CATALOG,
  type NotesThemePreset,
} from '../utils/tagIconsCatalog';

interface TagCustomizerModalProps {
  tag: string;
  initialMeta?: TagMeta;
  theme: NotesThemePreset;
  onSaveMeta: (meta: TagMeta) => Promise<void>;
  onRenameTag: (oldTag: string, newTag: string) => Promise<void>;
  onClose: () => void;
}

export const TagCustomizerModal: React.FC<TagCustomizerModalProps> = ({
  tag,
  initialMeta,
  theme,
  onSaveMeta,
  onRenameTag,
  onClose,
}) => {
  const [iconQuery, setIconQuery] = useState('');
  const [icon, setIcon] = useState(initialMeta?.icon ?? 'hash');
  const [color, setColor] = useState(initialMeta?.color ?? '#ef4444');
  const [pinned, setPinned] = useState(initialMeta?.pinned ?? false);
  const [renameTarget, setRenameTarget] = useState(tag);
  const [busy, setBusy] = useState(false);

  const filteredIcons = useMemo(() => {
    const q = iconQuery.trim().toLowerCase();
    if (!q) return TAG_ICON_CATALOG;
    return TAG_ICON_CATALOG.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.id.toLowerCase().includes(q),
    );
  }, [iconQuery]);

  const handleSave = async () => {
    setBusy(true);
    try {
      const cleanNew = renameTarget.trim().toLowerCase();
      let finalTag = tag;
      if (cleanNew && cleanNew !== tag.toLowerCase()) {
        await onRenameTag(tag, cleanNew);
        finalTag = cleanNew;
      }
      await onSaveMeta({ tag: finalTag, icon, color, pinned });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
          <div className="font-bold text-sm" style={{ color: theme.heading }}>
            Personnaliser #{tag} ({TAG_ICON_CATALOG.length} icônes)
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 min-h-0 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Renommer ce tag partout</span>
              <input
                type="text"
                value={renameTarget}
                onChange={(e) => setRenameTarget(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                style={{ borderColor: theme.border }}
              />
            </label>
            <div className="space-y-1">
              <span className="block" style={{ color: theme.muted }}>Accès rapide barre latérale</span>
              <button
                type="button"
                onClick={() => setPinned((p) => !p)}
                className="w-full px-3 py-1.5 rounded-lg border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: pinned ? theme.accentSoft : theme.appBg,
                  borderColor: pinned ? theme.accent : theme.border,
                  color: pinned ? theme.accent : theme.text,
                }}
              >
                <Pin className="w-3.5 h-3.5" />
                {pinned ? 'Tag épinglé en favori' : 'Épingler ce tag'}
              </button>
            </div>
          </div>

          <div>
            <div className="text-xs mb-1.5" style={{ color: theme.muted }}>
              Couleur du tag
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TAG_COLOR_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className="w-6 h-6 rounded-full border-2 cursor-pointer"
                  style={{
                    background: c,
                    borderColor: color === c ? '#ffffff' : 'transparent',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border" style={{ background: theme.appBg, borderColor: theme.border }}>
              <Search className="w-3.5 h-3.5" style={{ color: theme.muted }} />
              <input
                type="text"
                value={iconQuery}
                onChange={(e) => setIconQuery(e.target.value)}
                placeholder="Rechercher parmi 270 icônes (ex: code, livre, budget, rust, sport...)"
                className="w-full bg-transparent text-xs outline-none"
              />
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-60 overflow-y-auto p-1">
              {filteredIcons.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIcon(item.id)}
                  title={`${item.label} (${item.category})`}
                  className="flex flex-col items-center justify-center p-2 rounded-lg border cursor-pointer hover:opacity-90"
                  style={{
                    background: icon === item.id ? theme.accentSoft : theme.appBg,
                    borderColor: icon === item.id ? theme.accent : theme.border,
                  }}
                >
                  <span className="text-base">{item.glyph}</span>
                  <span className="text-[9px] truncate w-full text-center opacity-70">{item.label}</span>
                </button>
              ))}
            </div>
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
            disabled={busy}
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            style={{ background: theme.accent }}
          >
            <Save className="w-3.5 h-3.5" />
            {busy ? 'Enregistrement...' : 'Appliquer'}
          </button>
        </div>
      </div>
    </div>
  );
};
