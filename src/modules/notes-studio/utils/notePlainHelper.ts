export interface StickyColorPreset {
  id: 'yellow' | 'green' | 'blue' | 'pink' | 'orange' | 'purple';
  label: string;
  fill: string;
  stroke: string;
}

export const STICKY_COLOR_PRESETS: StickyColorPreset[] = [
  { id: 'yellow', label: 'Jaune', fill: '#fef08a', stroke: '#ca8a04' },
  { id: 'green', label: 'Menthe', fill: '#bbf7d0', stroke: '#16a34a' },
  { id: 'blue', label: 'Bleu', fill: '#bfdbfe', stroke: '#2563eb' },
  { id: 'pink', label: 'Rose', fill: '#fbcfe8', stroke: '#db2777' },
  { id: 'orange', label: 'Pêche', fill: '#fed7aa', stroke: '#ea580c' },
  { id: 'purple', label: 'Lavande', fill: '#e9d5ff', stroke: '#9333ea' },
];

export function resolveStickyPreset(colorId?: string): StickyColorPreset {
  const clean = (colorId || '').trim().toLowerCase();
  const aliasMap: Record<string, StickyColorPreset['id']> = {
    jaune: 'yellow',
    vert: 'green',
    menthe: 'green',
    mint: 'green',
    bleu: 'blue',
    rose: 'pink',
    orange: 'orange',
    peche: 'orange',
    pêche: 'orange',
    violet: 'purple',
    lavande: 'purple',
  };
  const resolved = aliasMap[clean] ?? clean;
  return STICKY_COLOR_PRESETS.find((c) => c.id === resolved) ?? STICKY_COLOR_PRESETS[0];
}

/** Lightweight client mirror of Rust `markdown_to_plain_text` for canvas/copy helpers. */
export function markdownToPlainText(md: string): string {
  return md
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/==([^=]+)==/g, '$1')
    .replace(/<u>([^<]+)<\/u>/g, '$1')
    .replace(/<sup>([^<]+)<\/sup>/g, '$1')
    .replace(/<sub>([^<]+)<\/sub>/g, '$1')
    .replace(/<kbd>([^<]+)<\/kbd>/g, '[$1]')
    .replace(/\[kbd:([^\]]+)\]/g, '[$1]')
    .replace(/\[\^([A-Za-z0-9_-]+)\]/g, '[$1]')
    .replace(/\[color:#[0-9a-fA-F]{3,6}\]([\s\S]*?)\[\/color\]/g, '$1')
    .replace(/\[badge:([^\]|]+)(?:\|[a-zA-Z]+)?\]/g, '[$1]')
    .replace(/\[progress:(\d{1,3})%?(?:\|([^\]]*))?\]/g, (_, pct, lbl) =>
      lbl ? `${lbl} (${pct}%)` : `${pct}%`,
    )
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
}
