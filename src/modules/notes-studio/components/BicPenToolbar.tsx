import React, { useEffect, useState } from 'react';
import { Eraser, PenLine } from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

export const BIC_PEN_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Bic Rouge', hex: '#dc2626' },
  { label: 'Bic Bleu', hex: '#2563eb' },
  { label: 'Bic Vert', hex: '#16a34a' },
  { label: 'Bic Violet', hex: '#9333ea' },
  { label: 'Bic Orange', hex: '#ea580c' },
];

const CUSTOM_PEN_STORAGE_KEY = 'notebook_custom_bic_colors_v1';

function loadCustomPenColors(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_PEN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((c): c is string => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)).slice(0, 3)
      : [];
  } catch {
    return [];
  }
}

export interface BicPenToolbarProps {
  theme: NotesThemePreset;
  disabled?: boolean;
  activePenColor: string | null;
  onMouseDownPreserve?: () => void;
  onApplyColor: (hex: string) => void;
  onTogglePenMode: (hex: string) => void;
  onClearColor: () => void;
}

export const BicPenToolbar: React.FC<BicPenToolbarProps> = ({
  theme,
  disabled = false,
  activePenColor,
  onMouseDownPreserve,
  onApplyColor,
  onTogglePenMode,
  onClearColor,
}) => {
  const [customColors, setCustomColors] = useState<string[]>(() => loadCustomPenColors());
  const [pickerColor, setPickerColor] = useState<string>('#e11d48');

  useEffect(() => {
    if (activePenColor && /^#[0-9a-fA-F]{6}$/.test(activePenColor)) {
      setPickerColor(activePenColor);
    }
  }, [activePenColor]);

  const rememberCustomColor = (hex: string) => {
    const clean = hex.toLowerCase();
    if (BIC_PEN_PRESETS.some((p) => p.hex === clean)) return;
    setCustomColors((prev) => {
      const next = [clean, ...prev.filter((c) => c !== clean)].slice(0, 3);
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(CUSTOM_PEN_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  return (
    <div
      data-bic-pen-toolbar="1"
      className="inline-flex flex-wrap items-center gap-1 px-1.5 py-0.5 rounded-lg border"
      style={{
        borderColor: activePenColor ? activePenColor : theme.border,
        background: activePenColor ? `${activePenColor}18` : theme.appBg,
      }}
    >
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => {
          e.preventDefault();
          onMouseDownPreserve?.();
        }}
        onClick={() => onTogglePenMode(activePenColor || pickerColor)}
        title={
          activePenColor
            ? `Mode Stylo Bic actif (${activePenColor}) — Cliquer ou Échap pour repasser en encre normale`
            : 'Activer le Stylo Bic (écrire directement en couleur, ou colorer le mot/texte sélectionné)'
        }
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer disabled:opacity-40"
        style={{
          color: activePenColor || theme.text,
          background: activePenColor ? `${activePenColor}22` : 'transparent',
        }}
      >
        <PenLine className="w-3 h-3" style={{ color: activePenColor || theme.accent }} />
        <span>Bic</span>
      </button>

      {BIC_PEN_PRESETS.map((p) => {
        const isCurrent = activePenColor?.toLowerCase() === p.hex;
        return (
          <button
            key={p.hex}
            type="button"
            disabled={disabled}
            onMouseDown={(e) => {
              e.preventDefault();
              onMouseDownPreserve?.();
            }}
            onClick={() => onApplyColor(p.hex)}
            title={`${p.label} — Colorer la sélection ou activer l’écriture en ${p.label}`}
            className="w-3.5 h-3.5 rounded-full cursor-pointer transition-transform hover:scale-125 disabled:opacity-40 shrink-0"
            style={{
              backgroundColor: p.hex,
              boxShadow: isCurrent ? `0 0 0 2px ${theme.cardBg}, 0 0 0 3.5px ${p.hex}` : 'inset 0 0 0 1px rgba(255,255,255,0.28)',
            }}
          />
        );
      })}

      {customColors.map((hex) => {
        const isCurrent = activePenColor?.toLowerCase() === hex;
        return (
          <button
            key={hex}
            type="button"
            disabled={disabled}
            onMouseDown={(e) => {
              e.preventDefault();
              onMouseDownPreserve?.();
            }}
            onClick={() => onApplyColor(hex)}
            title={`Couleur personnalisée ${hex}`}
            className="w-3.5 h-3.5 rounded-full cursor-pointer transition-transform hover:scale-125 disabled:opacity-40 shrink-0"
            style={{
              backgroundColor: hex,
              boxShadow: isCurrent ? `0 0 0 2px ${theme.cardBg}, 0 0 0 3.5px ${hex}` : 'inset 0 0 0 1px rgba(255,255,255,0.28)',
            }}
          />
        );
      })}

      <label
        title="Choisir n’importe quelle couleur d’encre personnalisée"
        onMouseDown={() => onMouseDownPreserve?.()}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full border cursor-pointer overflow-hidden shrink-0 hover:scale-110 transition-transform"
        style={{
          borderColor: theme.border,
          background: 'conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #a855f7, #ec4899, #ef4444)',
        }}
      >
        <input
          type="color"
          data-bic-custom-color-picker="1"
          disabled={disabled}
          value={pickerColor}
          onInput={(e) => {
            setPickerColor((e.target as HTMLInputElement).value);
          }}
          onChange={(e) => {
            const hex = e.target.value;
            setPickerColor(hex);
            rememberCustomColor(hex);
            onApplyColor(hex);
          }}
          className="opacity-0 w-full h-full cursor-pointer"
        />
      </label>

      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => {
          e.preventDefault();
          onMouseDownPreserve?.();
        }}
        onClick={onClearColor}
        title="Encre normale / Effacer la couleur du texte sélectionné"
        className="p-0.5 rounded hover:opacity-85 cursor-pointer disabled:opacity-40"
        style={{ color: theme.muted }}
      >
        <Eraser className="w-3 h-3" />
      </button>
    </div>
  );
};
