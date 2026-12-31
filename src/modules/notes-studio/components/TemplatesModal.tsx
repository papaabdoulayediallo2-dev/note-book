import React, { useMemo, useState } from 'react';
import { FilePlus2, LayoutTemplate, Plus, Trash2, X } from 'lucide-react';
import type { NoteTemplate } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface TemplatesModalProps {
  templates: NoteTemplate[];
  activeTitle: string;
  activeContent: string;
  canSaveActive: boolean;
  theme: NotesThemePreset;
  onCreateFromTemplate: (tpl: NoteTemplate) => Promise<void>;
  onInsertTemplateIntoCurrent: (tpl: NoteTemplate) => void;
  onSaveCurrentAsTemplate: (args: {
    name: string;
    category: string;
    description: string;
    content: string;
  }) => Promise<void>;
  onDeleteCustomTemplate: (id: string) => Promise<void>;
  onClose: () => void;
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  templates,
  activeTitle,
  activeContent,
  canSaveActive,
  theme,
  onCreateFromTemplate,
  onInsertTemplateIntoCurrent,
  onSaveCurrentAsTemplate,
  onDeleteCustomTemplate,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id ?? '');
  const [saveMode, setSaveMode] = useState(false);
  const [tplName, setTplName] = useState(activeTitle || 'Mon modèle');
  const [tplCategory, setTplCategory] = useState('Mes modèles');
  const [tplDesc, setTplDesc] = useState('Modèle réutilisable créé depuis Notes Pro.');
  const [busy, setBusy] = useState(false);

  const selected = useMemo(
    () => templates.find((t) => t.id === selectedId) ?? templates[0] ?? null,
    [templates, selectedId],
  );

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSaveCurrentAsTemplate({
        name: tplName,
        category: tplCategory,
        description: tplDesc,
        content: activeContent,
      });
      setSaveMode(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <LayoutTemplate className="w-4 h-4" style={{ color: theme.accent }} />
            Bibliothèque de Modèles ({templates.length})
          </div>
          <div className="flex items-center gap-2">
            {canSaveActive && (
              <button
                type="button"
                onClick={() => setSaveMode((s) => !s)}
                className="px-2.5 py-1 rounded-lg border font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{ borderColor: theme.accent, color: theme.accent }}
              >
                <Plus className="w-3.5 h-3.5" />
                {saveMode ? 'Voir les modèles' : 'Enregistrer la note active comme modèle'}
              </button>
            )}
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {saveMode ? (
          <form onSubmit={handleSaveCustom} className="p-5 space-y-3">
            <div className="font-bold text-sm" style={{ color: theme.heading }}>
              Créer un modèle personnalisé depuis « {activeTitle} »
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span style={{ color: theme.muted }}>Nom du modèle</span>
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
                  style={{ borderColor: theme.border }}
                />
              </label>
              <label className="space-y-1">
                <span style={{ color: theme.muted }}>Catégorie</span>
                <input
                  type="text"
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
                  style={{ borderColor: theme.border }}
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span style={{ color: theme.muted }}>Description</span>
              <input
                type="text"
                value={tplDesc}
                onChange={(e) => setTplDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
                style={{ borderColor: theme.border }}
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSaveMode(false)}
                className="px-3 py-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: theme.border }}
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 rounded-lg text-white font-semibold cursor-pointer"
                style={{ background: theme.accent }}
              >
                {busy ? 'Sauvegarde...' : 'Enregistrer le modèle'}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <div
              className="w-64 shrink-0 border-r overflow-y-auto p-2 space-y-1.5"
              style={{ background: theme.sidebarBg, borderColor: theme.border }}
            >
              {templates.map((tpl) => {
                const active = tpl.id === selected?.id;
                return (
                  <div
                    key={tpl.id}
                    className="group flex items-start gap-1.5 p-2.5 rounded-xl border cursor-pointer"
                    style={{
                      background: active ? theme.accentSoft : theme.cardBg,
                      borderColor: active ? theme.accent : theme.border,
                    }}
                    onClick={() => setSelectedId(tpl.id)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-semibold uppercase" style={{ color: theme.accent }}>
                        {tpl.category}
                      </div>
                      <div className="font-bold truncate" style={{ color: theme.heading }}>
                        {tpl.name}
                      </div>
                      <div className="text-[11px] line-clamp-2 mt-0.5" style={{ color: theme.muted }}>
                        {tpl.description}
                      </div>
                    </div>
                    {!tpl.is_builtin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCustomTemplate(tpl.id);
                        }}
                        className="opacity-60 hover:text-rose-400 p-1 cursor-pointer"
                        title="Supprimer ce modèle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex-1 min-w-0 flex flex-col" style={{ background: theme.editorBg }}>
              {selected ? (
                <>
                  <div className="flex-1 min-h-0 overflow-y-auto p-4">
                    <div className="font-bold text-base mb-1" style={{ color: theme.heading }}>
                      {selected.name}
                    </div>
                    <div className="text-xs mb-3" style={{ color: theme.muted }}>
                      {selected.description}
                    </div>
                    <div
                      className="mb-3 px-2.5 py-1.5 rounded-lg border text-[11px]"
                      style={{ background: theme.accentSoft, borderColor: `${theme.accent}44`, color: theme.accent }}
                    >
                      Variables auto-remplacées à l&apos;insertion : <code className="font-mono">{'{{date}}'}</code>, <code className="font-mono">{'{{date_fr}}'}</code>, <code className="font-mono">{'{{heure}}'}</code>, <code className="font-mono">{'{{dossier}}'}</code>, <code className="font-mono">{'{{titre}}'}</code>
                    </div>
                    <pre
                      className="p-3 rounded-xl border whitespace-pre-wrap text-xs font-mono leading-relaxed"
                      style={{ background: theme.codeBg, borderColor: theme.border, color: theme.text }}
                    >
                      {selected.content}
                    </pre>
                  </div>
                  <div
                    className="px-4 py-3 border-t flex justify-end gap-2 shrink-0"
                    style={{ borderColor: theme.border, background: theme.cardBg }}
                  >
                    {canSaveActive && (
                      <button
                        type="button"
                        onClick={() => {
                          onInsertTemplateIntoCurrent(selected);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg border font-medium cursor-pointer"
                        style={{ borderColor: theme.border }}
                      >
                        Insérer dans la note ouverte
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onCreateFromTemplate(selected);
                          onClose();
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-4 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ background: theme.accent }}
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      Créer une nouvelle note
                    </button>
                  </div>
                </>
              ) : (
                <div className="p-8 text-center opacity-60">Aucun modèle disponible.</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
