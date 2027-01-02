import React, { useEffect, useState } from 'react';
import { Download, Palette, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { isTauriRuntime, notesThemeToAppTheme, setAppTheme } from '@shared';
import { notesApi } from '../api';
import type { NotesStudioConfig, OfficeEngineStatus } from '../types';
import {
  PAGE_FORMATS_CATALOG,
  PAPER_TEMPLATES_CATALOG,
  PAPER_TINTS_CATALOG,
  type PageFormatId,
  type PageLayoutMode,
  type PaperTemplateId,
  type PaperTintId,
} from '../utils/inkNotebookEngine';
import {
  APP_ICON_OPTIONS,
  BODY_FONT_OPTIONS,
  CODE_FONT_OPTIONS,
  NOTES_THEME_PRESETS,
  resolveNotesTheme,
} from '../utils/tagIconsCatalog';

interface NotesSettingsModalProps {
  config: NotesStudioConfig;
  externalMdMode?: boolean;
  onSave: (cfg: NotesStudioConfig) => Promise<void>;
  onOpenVaultSync?: () => void;
  onBackupZip?: () => void;
  onOpenMaintenance?: () => void;
  onCheckUpdates?: () => void;
  onClose: () => void;
}

export const NotesSettingsModal: React.FC<NotesSettingsModalProps> = ({
  config,
  externalMdMode,
  onSave,
  onOpenVaultSync,
  onBackupZip,
  onOpenMaintenance,
  onCheckUpdates,
  onClose,
}) => {
  const [draft, setDraft] = useState<NotesStudioConfig>(config);
  const [saving, setSaving] = useState(false);
  const [officeStatus, setOfficeStatus] = useState<OfficeEngineStatus | null>(null);
  const [officeBusy, setOfficeBusy] = useState(false);

  useEffect(() => {
    let disposed = false;
    notesApi
      .getOfficeEngineStatus()
      .then((st) => {
        if (!disposed) setOfficeStatus(st);
      })
      .catch(() => {});
    const unlistenPromise = notesApi.onOfficeEngineProgress((st) => {
      if (!disposed) {
        setOfficeStatus(st);
        if (!st.downloading) setOfficeBusy(false);
      }
    });
    return () => {
      disposed = true;
      unlistenPromise.then((u) => u()).catch(() => {});
    };
  }, []);

  const handleInstallEngine = async () => {
    if (officeBusy || officeStatus?.downloading) return;
    setOfficeBusy(true);
    try {
      const st = await notesApi.installOfficeEngine();
      setOfficeStatus(st);
    } catch (err) {
      setOfficeStatus((prev) => ({
        available: prev?.available ?? false,
        engine_kind: prev?.engine_kind ?? 'none',
        engine_label: prev?.engine_label ?? 'Erreur installation',
        managed_installed: prev?.managed_installed ?? false,
        managed_version: prev?.managed_version ?? '',
        managed_path: prev?.managed_path ?? '',
        downloading: false,
        progress_pct: 0,
        stage: 'error',
        error: String(err),
      }));
    } finally {
      setOfficeBusy(false);
    }
  };

  const handleRemoveEngine = async () => {
    if (officeBusy || officeStatus?.downloading) return;
    setOfficeBusy(true);
    try {
      const st = await notesApi.removeOfficeEngine();
      setOfficeStatus(st);
    } finally {
      setOfficeBusy(false);
    }
  };
  const theme = resolveNotesTheme(draft.theme);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setAppTheme(notesThemeToAppTheme(draft.theme), true);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Palette className="w-4 h-4" style={{ color: theme.accent }} />
            Apparence, Typographie & Espace de rédaction
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 min-h-0 overflow-y-auto space-y-5 text-xs">
          {/* Themes */}
          <div>
            <div className="font-semibold mb-2" style={{ color: theme.heading }}>
              Thème visuel (Clair · Sépia · Sombre · Darcula · Dracula · Monokai · Nord · OLED…)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {NOTES_THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, theme: preset.id }))}
                  className="p-2.5 rounded-xl border text-left cursor-pointer flex items-center gap-2.5"
                  style={{
                    background: preset.editorBg,
                    color: preset.text,
                    borderColor: draft.theme === preset.id ? preset.accent : preset.border,
                    boxShadow: draft.theme === preset.id ? `0 0 0 2px ${preset.accent}` : 'none',
                  }}
                >
                  <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ background: preset.accent }} />
                  <span className="font-medium truncate">{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Fonts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Police du texte</span>
              <select
                value={draft.font_body}
                onChange={(e) => setDraft((d) => ({ ...d, font_body: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                {BODY_FONT_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Police des titres</span>
              <select
                value={draft.font_heading}
                onChange={(e) => setDraft((d) => ({ ...d, font_heading: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                {BODY_FONT_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Police des blocs de code</span>
              <select
                value={draft.font_code}
                onChange={(e) => setDraft((d) => ({ ...d, font_code: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                {CODE_FONT_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Taille de police ({draft.font_size_px} px)</span>
              <input
                type="range"
                min={12}
                max={22}
                value={draft.font_size_px}
                onChange={(e) => setDraft((d) => ({ ...d, font_size_px: Number(e.target.value) }))}
                className="w-full accent-rose-500"
              />
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Hauteur de ligne ({draft.line_height.toFixed(2)})</span>
              <input
                type="range"
                min={130}
                max={215}
                step={5}
                value={Math.round(draft.line_height * 100)}
                onChange={(e) => setDraft((d) => ({ ...d, line_height: Number(e.target.value) / 100 }))}
                className="w-full accent-rose-500"
              />
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Largeur colonne texte ({draft.editor_width_px} px)</span>
              <input
                type="range"
                min={540}
                max={1140}
                step={20}
                value={draft.editor_width_px}
                onChange={(e) => setDraft((d) => ({ ...d, editor_width_px: Number(e.target.value) }))}
                className="w-full accent-rose-500"
              />
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Espacement paragraphes ({draft.paragraph_spacing_px} px)</span>
              <input
                type="range"
                min={4}
                max={28}
                step={2}
                value={draft.paragraph_spacing_px}
                onChange={(e) => setDraft((d) => ({ ...d, paragraph_spacing_px: Number(e.target.value) }))}
                className="w-full accent-rose-500"
              />
            </label>
          </div>

          {/* App Badge Icon & Toggles */}
          <div className="space-y-2">
            <div className="font-semibold" style={{ color: theme.heading }}>
              Icône de l’espace Notes Pro
            </div>
            <div className="flex flex-wrap gap-2">
              {APP_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, app_icon: opt.id }))}
                  className="px-3 py-1.5 rounded-lg border inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    background: draft.app_icon === opt.id ? theme.accentSoft : theme.appBg,
                    borderColor: draft.app_icon === opt.id ? theme.accent : theme.border,
                  }}
                >
                  <span>{opt.glyph}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={draft.hide_markdown_in_reading}
                onChange={(e) => setDraft((d) => ({ ...d, hide_markdown_in_reading: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Masquer la syntaxe Markdown en mode Lecture</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={Boolean(draft.bear_smart_hide)}
                onChange={(e) => setDraft((d) => ({ ...d, bear_smart_hide: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Masquage intelligent dans l’éditeur (ligne active seule en brut)</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={draft.show_line_numbers ?? true}
                onChange={(e) => setDraft((d) => ({ ...d, show_line_numbers: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Afficher les numéros de ligne dans l’éditeur</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={draft.word_autocomplete ?? true}
                onChange={(e) => setDraft((d) => ({ ...d, word_autocomplete: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Suggestions des mots déjà écrits &amp; raccourcis (Ctrl+Espace)</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={draft.auto_pairs_enabled ?? true}
                onChange={(e) => setDraft((d) => ({ ...d, auto_pairs_enabled: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Fermeture automatique (), [], {"{}"}, &quot;&quot;</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={Boolean(draft.highlight_active_line)}
                onChange={(e) => setDraft((d) => ({ ...d, highlight_active_line: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Surligner la ligne active dans l’éditeur</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={Boolean(draft.show_column_guide)}
                onChange={(e) => setDraft((d) => ({ ...d, show_column_guide: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Afficher le guide visuel colonne 80</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={Boolean(draft.typewriter_mode)}
                onChange={(e) => setDraft((d) => ({ ...d, typewriter_mode: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Mode focus actif (ligne centrée)</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={draft.split_scroll_sync ?? true}
                onChange={(e) => setDraft((d) => ({ ...d, split_scroll_sync: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Défilement synchronisé (Scroll Sync) en mode Split</span>
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Tri de la liste des notes</span>
              <select
                value={draft.sort_by}
                onChange={(e) => setDraft((d) => ({ ...d, sort_by: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                <option value="updated_desc">Modifiées récemment</option>
                <option value="created_desc">Créées récemment</option>
                <option value="title_asc">Alphabétique (A-Z)</option>
              </select>
            </label>
          </div>

          {/* Page Layout Mode & Paper Panoply Defaults */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t" style={{ borderColor: theme.border }}>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Affichage par défaut</span>
              <select
                value={draft.page_layout_mode ?? 'continuous'}
                onChange={(e) => setDraft((d) => ({ ...d, page_layout_mode: e.target.value as PageLayoutMode }))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                <option value="continuous">Défilement continu</option>
                <option value="paged">Mode Pages (Feuilles)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Format de feuille</span>
              <select
                value={draft.page_format ?? 'a4_portrait'}
                onChange={(e) => setDraft((d) => ({ ...d, page_format: e.target.value as PageFormatId }))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                {PAGE_FORMATS_CATALOG.map((f) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Type de page par défaut</span>
              <select
                value={draft.paper_template ?? 'blank'}
                onChange={(e) => setDraft((d) => ({ ...d, paper_template: e.target.value as PaperTemplateId }))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                {PAPER_TEMPLATES_CATALOG.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Teinte du papier</span>
              <select
                value={draft.paper_tint ?? 'theme'}
                onChange={(e) => setDraft((d) => ({ ...d, paper_tint: e.target.value as PaperTintId }))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                {PAPER_TINTS_CATALOG.map((pt) => (
                  <option key={pt.id} value={pt.id}>{pt.label}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Security Auto-Lock, Git Sync Mirror & Vault Maintenance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: theme.border }}>
            <label className="space-y-1">
              <span style={{ color: theme.muted }}>Verrouillage auto par inactivité</span>
              <select
                value={draft.auto_lock_minutes ?? 0}
                onChange={(e) => setDraft((d) => ({ ...d, auto_lock_minutes: Number(e.target.value) }))}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                <option value={0}>Désactivé</option>
                <option value={5}>Après 5 minutes</option>
                <option value={15}>Après 15 minutes</option>
                <option value={30}>Après 30 minutes</option>
                <option value={60}>Après 60 minutes</option>
              </select>
            </label>

            <label className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer self-end" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={Boolean(draft.git_sync_mirror)}
                onChange={(e) => setDraft((d) => ({ ...d, git_sync_mirror: e.target.checked }))}
                className="accent-rose-500"
              />
              <span>Miroir fichiers .md individuel (Sync Git / Syncthing / WebDAV)</span>
            </label>
          </div>

          {onOpenVaultSync && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div>
                <div className="font-semibold" style={{ color: theme.heading }}>
                  {externalMdMode ? 'Dossier .md actif · Coffre & Sync' : 'Coffre .md & Sync (Git / WebDAV / Gist)'}
                </div>
                <div className="text-[11px] opacity-70">Ouvrir un vrai dossier .md local, importer un coffre ZIP ou synchroniser</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVaultSync();
                }}
                className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer hover:opacity-85 shrink-0"
                style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
              >
                {externalMdMode ? 'Dossier .md · Sync' : 'Coffre .md & Sync'}
              </button>
            </div>
          )}

          {onBackupZip && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div>
                <div className="font-semibold" style={{ color: theme.heading }}>Sauvegarde carnet (.zip)</div>
                <div className="text-[11px] opacity-70">Exporter toutes vos notes, médias et réglages dans une archive ZIP portable (chiffrée en option)</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBackupZip();
                }}
                className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer hover:opacity-85 shrink-0"
                style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
              >
                Sauvegarde carnet (.zip)
              </button>
            </div>
          )}

          {onOpenMaintenance && (
            <div className="flex items-center justify-between p-3 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div>
                <div className="font-semibold" style={{ color: theme.heading }}>Nettoyage & Maintenance du coffre</div>
                <div className="text-[11px] opacity-70">Détecter liens cassés [[...]], pièces jointes non liées et notes doublons</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMaintenance();
                }}
                className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer hover:opacity-85"
                style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
              >
                Auditer le coffre
              </button>
            </div>
          )}

          <div className="p-3 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold" style={{ color: theme.heading }}>
                  Moteur Office autonome (LibreOffice portable)
                </div>
                <div className="text-[11px] opacity-75">
                  {officeStatus
                    ? officeStatus.available
                      ? `Actif : ${officeStatus.engine_label}${officeStatus.managed_version ? ` (v${officeStatus.managed_version})` : ''}`
                      : officeStatus.engine_label || 'Aucun moteur Office détecté sur cet ordinateur'
                    : 'Détection du moteur Office en cours...'}
                </div>
              </div>
              {isTauriRuntime() && (
                <div className="flex items-center gap-2 shrink-0">
                  {officeStatus?.managed_installed && !officeStatus.downloading && (
                    <button
                      type="button"
                      disabled={officeBusy}
                      onClick={handleRemoveEngine}
                      title="Supprimer le moteur LibreOffice téléchargé"
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50 flex items-center gap-1"
                      style={{ borderColor: theme.border, color: theme.text }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Supprimer
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={officeBusy || Boolean(officeStatus?.downloading)}
                    onClick={handleInstallEngine}
                    className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50 flex items-center gap-1.5"
                    style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
                  >
                    {officeStatus?.downloading || officeBusy ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        {officeStatus?.progress_pct ?? 0}%
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        {officeStatus?.managed_installed ? 'Mettre à jour' : 'Installer'}
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
            {officeStatus?.downloading && (
              <div className="space-y-1">
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: theme.border }}>
                  <div
                    className="h-full transition-all duration-200"
                    style={{ width: `${Math.max(0, Math.min(100, officeStatus.progress_pct))}%`, background: theme.accent }}
                  />
                </div>
                <div className="text-[10px] opacity-75">
                  {officeStatus.stage === 'resolving'
                    ? 'Recherche de la dernière version officielle LibreOffice...'
                    : officeStatus.stage === 'downloading'
                    ? `Téléchargement silencieux en cours (${officeStatus.progress_pct}%)...`
                    : officeStatus.stage === 'extracting'
                    ? `Extraction dans l’espace utilisateur sans droits administrateur (${officeStatus.progress_pct}%)...`
                    : 'Préparation...'}
                </div>
              </div>
            )}
            {officeStatus?.error && (
              <div className="text-[11px] text-rose-400">
                {officeStatus.error}
              </div>
            )}
          </div>

          {onCheckUpdates && (
            <div className="flex items-center justify-between p-3 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div>
                <div className="font-semibold" style={{ color: theme.heading }}>Mises à jour GitHub (Note-Book)</div>
                <div className="text-[11px] opacity-70">Vérifier s&apos;il existe une nouvelle release sur GitHub</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCheckUpdates();
                }}
                className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer hover:opacity-85"
                style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
              >
                Vérifier les mises à jour
              </button>
            </div>
          )}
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
            {saving ? 'Sauvegarde...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
};
