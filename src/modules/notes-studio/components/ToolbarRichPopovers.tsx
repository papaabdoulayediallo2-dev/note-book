import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  BookmarkPlus,
  CalendarClock,
  CaseSensitive,
  Columns2,
  Gauge,
  GitCommitHorizontal,
  Keyboard,
  ListCollapse,
  ListTree,
  MessageSquareWarning,
  Minus,
  Palette,
  Smile,
  Sparkles,
  StickyNote,
  Subscript,
  Superscript,
} from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { formatShortColorOpenTag } from '../utils/editorHelpers';

export const CALLOUT_PRESETS: Array<{
  variant: string;
  label: string;
  color: string;
  bg: string;
  sample: string;
}> = [
  { variant: 'INFO', label: 'Information', color: '#38bdf8', bg: 'rgba(56,189,248,0.12)', sample: 'Information importante à retenir.' },
  { variant: 'TIP', label: 'Astuce', color: '#10b981', bg: 'rgba(16,185,129,0.12)', sample: 'Astuce pratique ou raccourci utile.' },
  { variant: 'WARNING', label: 'Attention', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', sample: 'Point de vigilance avant exécution.' },
  { variant: 'DANGER', label: 'Critique', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', sample: 'Action irréversible ou erreur critique.' },
  { variant: 'SUCCESS', label: 'Validé', color: '#22c55e', bg: 'rgba(34,197,94,0.12)', sample: 'Étape vérifiée et validée.' },
  { variant: 'QUESTION', label: 'Question / FAQ', color: '#a855f7', bg: 'rgba(168,85,247,0.12)', sample: 'Question ouverte ou hypothèse à trancher.' },
];

const TEXT_COLORS = [
  { label: 'Rouge', hex: '#ef4444' },
  { label: 'Orange', hex: '#f97316' },
  { label: 'Ambre', hex: '#f59e0b' },
  { label: 'Vert', hex: '#10b981' },
  { label: 'Cyan', hex: '#06b6d4' },
  { label: 'Bleu', hex: '#3b82f6' },
  { label: 'Violet', hex: '#a855f7' },
  { label: 'Rose', hex: '#ec4899' },
];

const BADGE_PRESETS = [
  { label: 'OK', tone: 'green', hex: '#10b981' },
  { label: 'INFO', tone: 'blue', hex: '#3b82f6' },
  { label: 'EN COURS', tone: 'amber', hex: '#f59e0b' },
  { label: 'URGENT', tone: 'red', hex: '#ef4444' },
  { label: 'IDÉE', tone: 'purple', hex: '#a855f7' },
];

const QUICK_EMOJIS = [
  '✅', '⚠️', '❌', '🔥', '💡', '📌', '🧠', '🚀',
  '📝', '📊', '🔒', '🔑', '⚙️', '🎯', '📎', '⏳',
  '🏆', '✨', '🐛', '🔍', '💻', '🗄️', '📡', '📚',
  '🧪', '🎨', '🧩', '📈', '📅', '🔔', '🏷️', '🔗',
  '⚡', '💬', '👉', '⭐', '👍', '🎉', '🛑', '🛠️',
];

export type TextTransformKind = 'upper' | 'lower' | 'sort' | 'tasks' | 'number';

export interface ToolbarRichPopoversProps {
  theme: NotesThemePreset;
  disabled?: boolean;
  onOpenStickyModal: () => void;
  onInsertSnippet: (md: string) => void;
  onWrapInline?: (before: string, after: string, placeholder: string) => void;
  onTransformSelection?: (kind: TextTransformKind) => void;
}

export const ToolbarRichPopovers: React.FC<ToolbarRichPopoversProps> = ({
  theme,
  disabled = false,
  onOpenStickyModal,
  onInsertSnippet,
  onWrapInline,
  onTransformSelection,
}) => {
  type PopoverMenuKind = 'callout' | 'palette' | 'emoji' | 'transform' | 'blocks';
  const [openMenu, setOpenMenu] = useState<PopoverMenuKind | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 80, left: 16 });
  const [progressPct, setProgressPct] = useState(65);
  const [progressLabel, setProgressLabel] = useState('Avancement');
  const [customTextHex, setCustomTextHex] = useState('#e11d48');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);

  const toggleMenu = (kind: PopoverMenuKind, btn: HTMLButtonElement) => {
    if (openMenu === kind) {
      setOpenMenu(null);
      return;
    }
    const rect = btn.getBoundingClientRect();
    const estW = kind === 'palette' || kind === 'blocks' ? 296 : kind === 'transform' ? 216 : 264;
    const clampedLeft = Math.max(8, Math.min(window.innerWidth - estW - 8, rect.left));
    const top = Math.min(window.innerHeight - 160, rect.bottom + 6);
    setMenuPos({ top: Math.max(8, top), left: clampedLeft });
    setOpenMenu(kind);
  };

  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (rootRef.current?.contains(target) || portalRef.current?.contains(target)) return;
      setOpenMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const wrapOrInsert = (before: string, after: string, placeholder: string) => {
    if (onWrapInline) {
      onWrapInline(before, after, placeholder);
    } else {
      onInsertSnippet(`${before}${placeholder}${after}`);
    }
  };

  const insertTimestamp = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `📅 ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())} `;
    onInsertSnippet(stamp);
  };

  return (
    <div ref={rootRef} className="relative flex flex-wrap items-center gap-0.5 max-w-full">
      {/* Post-it coloré (coin plié) */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpenMenu(null);
          onOpenStickyModal();
        }}
        title="Ajouter des Post-its colorés (coin plié)"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{ color: '#eab308' }}
      >
        <StickyNote className="w-3.5 h-3.5" />
      </button>

      {/* Callouts / Encarts */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => toggleMenu('callout', e.currentTarget)}
        title="Encart Callout (Info, Astuce, Attention, Critique...)"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{
          color: openMenu === 'callout' ? theme.accent : theme.text,
          background: openMenu === 'callout' ? theme.accentSoft : 'transparent',
        }}
      >
        <MessageSquareWarning className="w-3.5 h-3.5" />
      </button>

      {/* Section pliable / Accordéon */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpenMenu(null);
          onInsertSnippet('\n+++ Détails à déplier\nContenu masquable ici...\n+++\n');
        }}
        title="Section pliable / Accordéon (+++ ... +++)"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{ color: theme.text }}
      >
        <ListCollapse className="w-3.5 h-3.5" />
      </button>

      {/* Séparateur horizontal --- */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpenMenu(null);
          onInsertSnippet('\n---\n');
        }}
        title="Ligne séparatrice (---)"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{ color: theme.text }}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>

      {/* Sommaire automatique [TOC] */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpenMenu(null);
          onInsertSnippet('\n[TOC]\n');
        }}
        title="Sommaire automatique cliquable ([TOC])"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{ color: theme.text }}
      >
        <ListTree className="w-3.5 h-3.5" />
      </button>

      {/* Exposant / Indice */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpenMenu(null);
          wrapOrInsert('<sup>', '</sup>', '2');
        }}
        title="Exposant (x²)"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{ color: theme.text }}
      >
        <Superscript className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpenMenu(null);
          wrapOrInsert('<sub>', '</sub>', 'i');
        }}
        title="Indice (H₂O)"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{ color: theme.text }}
      >
        <Subscript className="w-3.5 h-3.5" />
      </button>

      {/* Palette Couleur + Badges + Progression */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => toggleMenu('palette', e.currentTarget)}
        title="Couleur texte, Badges statut & Barre de progression"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{
          color: openMenu === 'palette' ? theme.accent : theme.text,
          background: openMenu === 'palette' ? theme.accentSoft : 'transparent',
        }}
      >
        <Palette className="w-3.5 h-3.5" />
      </button>

      {/* Horodatage instantané */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpenMenu(null);
          insertTimestamp();
        }}
        title="Insérer date et heure actuelles"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{ color: theme.text }}
      >
        <CalendarClock className="w-3.5 h-3.5" />
      </button>

      {/* Émojis rapides */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => toggleMenu('emoji', e.currentTarget)}
        title="Insérer un émoji ou symbole"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{
          color: openMenu === 'emoji' ? theme.accent : theme.text,
          background: openMenu === 'emoji' ? theme.accentSoft : 'transparent',
        }}
      >
        <Smile className="w-3.5 h-3.5" />
      </button>

      {/* Raccourci clavier [kbd:...] */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpenMenu(null);
          wrapOrInsert('[kbd:', ']', 'Ctrl+S');
        }}
        title="Badge touche clavier ([kbd:Ctrl+S])"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{ color: theme.text }}
      >
        <Keyboard className="w-3.5 h-3.5" />
      </button>

      {/* Note de bas de page [^1] */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpenMenu(null);
          onInsertSnippet('[^1]\n\n[^1]: Note ou source de référence.');
        }}
        title="Note de bas de page cliquable ([^1])"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{ color: theme.text }}
      >
        <BookmarkPlus className="w-3.5 h-3.5" />
      </button>

      {/* Blocs structurés avancés : 2 colonnes, Timeline, KPI, Réunion */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => toggleMenu('blocks', e.currentTarget)}
        title="Blocs structurés (2 colonnes, Chronologie, Cartes KPI, Réunion)"
        className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
        style={{
          color: openMenu === 'blocks' ? theme.accent : theme.text,
          background: openMenu === 'blocks' ? theme.accentSoft : 'transparent',
        }}
      >
        <Sparkles className="w-3.5 h-3.5" />
      </button>

      {/* Outils texte (si mode Markdown) */}
      {onTransformSelection && (
        <button
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => toggleMenu('transform', e.currentTarget)}
          title="Transformer / Trier la sélection"
          className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
          style={{
            color: openMenu === 'transform' ? theme.accent : theme.text,
            background: openMenu === 'transform' ? theme.accentSoft : 'transparent',
          }}
        >
          <CaseSensitive className="w-3.5 h-3.5" />
        </button>
      )}

      {openMenu && typeof document !== 'undefined' && createPortal(
        <div
          ref={portalRef}
          data-toolbar-popover={openMenu}
          style={{ position: 'fixed', top: menuPos.top, left: menuPos.left, zIndex: 9999 }}
        >
          {/* Popover Callouts */}
          {openMenu === 'callout' && (
            <div
              className="w-64 max-w-[calc(100vw-16px)] max-h-[70vh] overflow-y-auto rounded-xl border shadow-2xl p-2 space-y-1 text-xs"
              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
            >
              <div className="px-1.5 py-0.5 text-[10px] font-bold uppercase" style={{ color: theme.muted }}>
                Encarts visuels (Callout)
              </div>
              {CALLOUT_PRESETS.map((c) => (
                <button
                  key={c.variant}
                  type="button"
                  onClick={() => {
                    onInsertSnippet(`\n> [!${c.variant}] ${c.label}\n> ${c.sample}\n`);
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded-lg flex items-center justify-between hover:opacity-90 cursor-pointer border-l-2"
                  style={{ background: c.bg, borderColor: c.color }}
                >
                  <span className="font-semibold" style={{ color: c.color }}>{c.label}</span>
                  <span className="text-[10px] font-mono opacity-75">[!{c.variant}]</span>
                </button>
              ))}
            </div>
          )}

          {/* Popover Couleur + Badges + Progression */}
          {openMenu === 'palette' && (
            <div
              className="w-72 max-w-[calc(100vw-16px)] max-h-[70vh] overflow-y-auto rounded-xl border shadow-2xl p-2.5 space-y-2.5 text-xs"
              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
            >
              <div>
                <div className="text-[10px] font-bold uppercase mb-1.5" style={{ color: theme.muted }}>
                  Couleur de texte sur sélection
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {TEXT_COLORS.map((tc) => (
                    <button
                      key={tc.hex}
                      type="button"
                      title={tc.label}
                      onClick={() => {
                        wrapOrInsert(formatShortColorOpenTag(tc.hex), '}', 'texte coloré');
                        setOpenMenu(null);
                      }}
                      className="w-6 h-6 rounded-lg border cursor-pointer hover:scale-110 transition-transform"
                      style={{ background: tc.hex, borderColor: 'rgba(255,255,255,0.25)' }}
                    />
                  ))}
                  <label
                    title="Couleur personnalisée libre"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer hover:opacity-85"
                    style={{ borderColor: theme.border, background: theme.appBg }}
                  >
                    <input
                      type="color"
                      value={customTextHex}
                      onChange={(e) => {
                        const hex = e.target.value;
                        setCustomTextHex(hex);
                        wrapOrInsert(formatShortColorOpenTag(hex), '}', 'texte coloré');
                        setOpenMenu(null);
                      }}
                      className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                    />
                    <span>Libre</span>
                  </label>
                </div>
              </div>

              <div className="border-t pt-2" style={{ borderColor: theme.border }}>
                <div className="text-[10px] font-bold uppercase mb-1.5" style={{ color: theme.muted }}>
                  Badges de statut inline
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BADGE_PRESETS.map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={() => {
                        onInsertSnippet(`[badge:${b.label}|${b.tone}] `);
                        setOpenMenu(null);
                      }}
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white cursor-pointer hover:opacity-85"
                      style={{ background: b.hex }}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t pt-2 space-y-1.5" style={{ borderColor: theme.border }}>
                <div className="text-[10px] font-bold uppercase flex items-center gap-1" style={{ color: theme.muted }}>
                  <Gauge className="w-3 h-3" /> Barre de progression ({progressPct}%)
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={progressLabel}
                    onChange={(e) => setProgressLabel(e.target.value)}
                    placeholder="Libellé..."
                    className="flex-1 px-2 py-1 rounded border bg-transparent outline-none text-[11px]"
                    style={{ borderColor: theme.border }}
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={progressPct}
                    onChange={(e) => setProgressPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                    className="w-14 px-1.5 py-1 rounded border bg-transparent outline-none text-[11px]"
                    style={{ borderColor: theme.border }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onInsertSnippet(`\n[progress:${progressPct}|${progressLabel.trim() || 'Progression'}]\n`);
                      setOpenMenu(null);
                    }}
                    className="px-2 py-1 rounded text-white font-semibold cursor-pointer text-[11px]"
                    style={{ background: theme.accent }}
                  >
                    OK
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Popover Émojis */}
          {openMenu === 'emoji' && (
            <div
              className="w-64 max-w-[calc(100vw-16px)] max-h-[70vh] overflow-y-auto rounded-xl border shadow-2xl p-2"
              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
            >
              <div className="text-[10px] font-bold uppercase mb-1.5 px-1" style={{ color: theme.muted }}>
                Émojis &amp; Symboles rapides
              </div>
              <div className="grid grid-cols-8 gap-1">
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      onInsertSnippet(`${em} `);
                      setOpenMenu(null);
                    }}
                    className="p-1 rounded hover:bg-white/10 text-sm cursor-pointer text-center"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Popover Transformations texte */}
          {openMenu === 'transform' && onTransformSelection && (
            <div
              className="w-52 max-w-[calc(100vw-16px)] rounded-xl border shadow-2xl p-1.5 space-y-1 text-xs"
              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
            >
              {[
                { id: 'upper' as const, label: 'MAJUSCULES' },
                { id: 'lower' as const, label: 'minuscules' },
                { id: 'sort' as const, label: 'Trier les lignes A→Z' },
                { id: 'tasks' as const, label: 'Convertir en tâches [ ]' },
                { id: 'number' as const, label: 'Numéroter les lignes' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onTransformSelection(item.id);
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {/* Popover Blocs structurés avancés */}
          {openMenu === 'blocks' && (
            <div
              className="w-72 max-w-[calc(100vw-16px)] max-h-[70vh] overflow-y-auto rounded-xl border shadow-2xl p-2 space-y-1.5 text-xs"
              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
            >
              <div className="px-1 text-[10px] font-bold uppercase" style={{ color: theme.muted }}>
                Blocs de mise en page &amp; visualisation
              </div>
              <button
                type="button"
                onClick={() => {
                  onInsertSnippet('\n```columns\n### ✅ Avantages\n- Rapide et hors-ligne\n- Export interactif HTML/PDF\n===\n### ⚠️ Points de vigilance\n- Vérifier la sauvegarde ZIP\n- Valider les droits d\'accès\n```\n');
                  setOpenMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
              >
                <Columns2 className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
                <div>
                  <div className="font-semibold" style={{ color: theme.heading }}>Grille 2 Colonnes (Comparatif)</div>
                  <div className="text-[10px]" style={{ color: theme.muted }}>Pour / Contre, Avant / Après côte à côte</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onInsertSnippet('\n```timeline\nJ1 — Cadrage | Définition du périmètre | Atelier équipe produit\nJ3 — Prototype | Validation maquette interactive | Retours utilisateurs\nJ7 — Mise en production | Déploiement et monitoring | Checklist OK\n```\n');
                  setOpenMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
              >
                <GitCommitHorizontal className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
                <div>
                  <div className="font-semibold" style={{ color: theme.heading }}>Chronologie / Timeline</div>
                  <div className="text-[10px]" style={{ color: theme.muted }}>Étapes datées en frise verticale</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onInsertSnippet('\n```kpi\n99.95% | Disponibilité | +0.4%\n42 ms | Latence P95 | -18%\n128 | Tâches livrées | +24\n```\n');
                  setOpenMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
              >
                <BarChart3 className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
                <div>
                  <div className="font-semibold" style={{ color: theme.heading }}>Cartes KPI / Métriques</div>
                  <div className="text-[10px]" style={{ color: theme.muted }}>Indicateurs clés avec variation</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onInsertSnippet('\n## 📋 Compte-rendu de réunion\n- **Date :** 📅 2026-12-24 · **Statut :** [badge:EN COURS|blue]\n- **Objectif :** Point d\'avancement et arbitrage\n\n### Décisions clés\n> [!SUCCESS] Validé\n> Lancement du lot suivant confirmé.\n\n### Plan d\'action\n- [ ] Finaliser le livrable [kbd:Ctrl+S]\n- [ ] Partager l\'export HTML/PDF interactif\n');
                  setOpenMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
              >
                <Sparkles className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
                <div>
                  <div className="font-semibold" style={{ color: theme.heading }}>Bloc Compte-rendu complet</div>
                  <div className="text-[10px]" style={{ color: theme.muted }}>Date, badge, callout et actions cochables</div>
                </div>
              </button>
            </div>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
};
