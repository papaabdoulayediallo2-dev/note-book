import type { ArchIconId, SystemDesignScenario } from './algoSystemDesignTypes.ts';
import { inferTechLogoFromNode, TECH_LOGO_SVGS, type TechLogoId } from './algoTechSvgIcons.ts';

export type ArchIconStyle = 'anatomy_iso' | 'realistic_3d' | 'tech_svg' | 'neon';

export const ARCH_ICON_STYLE_LABELS: Record<ArchIconStyle, string> = {
  anatomy_iso: 'Isométrique 3D (Anatomy)',
  realistic_3d: '3D Ultra-Réaliste',
  tech_svg: 'Logos Tech & Cloud Pro',
  neon: 'Néon Vectoriel',
};

export type Icon3dKey =
  | 'server'
  | 'database'
  | 'cache'
  | 'queue'
  | 'laptop'
  | 'monitor'
  | 'mobile'
  | 'browser'
  | 'cloud'
  | 'shield'
  | 'lock'
  | 'lb'
  | 'docker'
  | 'code'
  | 'card'
  | 'proxy_hex'
  | 'user'
  | 'cart'
  | 'cdn'
  | 'control';

let icon3dUrlMap: Partial<Record<Icon3dKey, string>> = {};
const imgCache = new Map<string, HTMLImageElement>();
const imgReady = new Set<string>();
const loadListeners = new Set<() => void>();

export function register3dIconUrls(urls: Partial<Record<Icon3dKey, string>>): void {
  icon3dUrlMap = { ...icon3dUrlMap, ...urls };
}

export function onIconAssetLoaded(cb: () => void): () => void {
  loadListeners.add(cb);
  return () => {
    loadListeners.delete(cb);
  };
}

function notifyLoaded(): void {
  for (const cb of loadListeners) {
    try {
      cb();
    } catch {}
  }
}

const MAX_IMG_CACHE = 256;

function hashStringKey(value: string): string {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${value.length}:${(h >>> 0).toString(36)}`;
}

function getOrLoadImage(cacheKey: string, src: string): HTMLImageElement | null {
  if (typeof Image === 'undefined' || !src) return null;
  const existing = imgCache.get(cacheKey);
  if (existing) {
    return imgReady.has(cacheKey) && existing.naturalWidth > 0 ? existing : null;
  }
  if (imgCache.size >= MAX_IMG_CACHE) {
    const oldest = imgCache.keys().next().value;
    if (oldest !== undefined) {
      imgCache.delete(oldest);
      imgReady.delete(oldest);
    }
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    imgReady.add(cacheKey);
    notifyLoaded();
  };
  img.onerror = () => {
    imgCache.delete(cacheKey);
  };
  imgCache.set(cacheKey, img);
  img.src = src;
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function mapArchIconTo3dKey(icon: ArchIconId, label = '', sublabel = ''): Icon3dKey {
  const hay = `${label} ${sublabel}`.toLowerCase();
  if (/docker|conteneur|container|dockerfile|compose|image oci|pod|k8s|kube/.test(hay) && icon !== 'control' && icon !== 'lb') {
    return 'docker';
  }
  switch (icon) {
    case 'server': return 'server';
    case 'database': return 'database';
    case 'cache': return 'cache';
    case 'queue': return 'queue';
    case 'laptop': return 'laptop';
    case 'monitor': return 'monitor';
    case 'mobile': return 'mobile';
    case 'browser': return 'browser';
    case 'cloud': return 'cloud';
    case 'shield': return 'shield';
    case 'lock': return 'lock';
    case 'lb':
    case 'gateway': return 'lb';
    case 'code':
    case 'webhook': return 'code';
    case 'card': return 'card';
    case 'proxy_hex': return 'proxy_hex';
    case 'user': return 'user';
    case 'cart': return 'cart';
    case 'cdn':
    case 'dns': return 'cdn';
    case 'control':
    case 'worker': return 'control';
  }
}

export function getTechSvgDataUrl(logoId: TechLogoId): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(TECH_LOGO_SVGS[logoId])}`;
}

const DARK_INK_LOGOS = new Set<TechLogoId>([
  'github',
  'kafka',
  'rust',
  'aws',
  'bash',
  'helm',
  'mysql',
  'nextjs',
]);

/**
 * Synchronously retrieves the best ready-to-draw image for a node/device icon according to the chosen style.
 * Triggers lazy async loading on first access so live preview auto-repaints as soon as decoded.
 */
export function resolveCanvasIconImage(params: {
  style: ArchIconStyle;
  icon: ArchIconId;
  label?: string;
  sublabel?: string;
  techBadge?: string;
  nodeId?: string;
  customIcons?: Record<string, string>;
}): { img: HTMLImageElement; is3dTile: boolean; needsLightPad?: boolean } | null {
  const { style, icon, label = '', sublabel = '', techBadge, nodeId, customIcons } = params;

  // 1. User-uploaded custom PNG/SVG for this specific node always wins!
  if (nodeId && customIcons && customIcons[nodeId]) {
    const img = getOrLoadImage(`custom:${nodeId}:${hashStringKey(customIcons[nodeId])}`, customIcons[nodeId]);
    if (img) return { img, is3dTile: false };
  }

  if (style === 'neon' || style === 'anatomy_iso') return null;

  // 2. Official Tech & Cloud Pro SVG Logos (with graceful 3D hardware fallback for generic devices)
  if (style === 'tech_svg') {
    const techId = inferTechLogoFromNode(label, sublabel, techBadge, icon);
    if (techId) {
      const img = getOrLoadImage(`svg:${techId}`, getTechSvgDataUrl(techId));
      if (img) return { img, is3dTile: false, needsLightPad: DARK_INK_LOGOS.has(techId) };
    }
    const key3d = mapArchIconTo3dKey(icon, label, sublabel);
    const url3d = icon3dUrlMap[key3d];
    if (url3d) {
      const img = getOrLoadImage(`3d:${key3d}`, url3d);
      if (img) return { img, is3dTile: true };
    }
    return null;
  }

  // 3. 3D Ultra-Realistic Studio Hardware/Tech Assets
  const key3d = mapArchIconTo3dKey(icon, label, sublabel);
  const url3d = icon3dUrlMap[key3d];
  if (url3d) {
    const img = getOrLoadImage(`3d:${key3d}`, url3d);
    if (img) return { img, is3dTile: true };
  }
  return null;
}

/**
 * Preloads & decodes every 3D WebP / Official SVG / Custom icon used by a scenario before video recording starts.
 */
export async function preloadScenarioIcons(
  scenario: SystemDesignScenario,
  style: ArchIconStyle,
  customIcons?: Record<string, string>,
): Promise<void> {
  if (typeof Image === 'undefined' || style === 'neon' || style === 'anatomy_iso' || scenario.kind === 'anatomy_machine') {
    return;
  }
  const targets: Array<{ key: string; src: string }> = [];

  const queueFor = (icon: ArchIconId, label?: string, sublabel?: string, techBadge?: string, nodeId?: string) => {
    if (nodeId && customIcons?.[nodeId]) {
      targets.push({ key: `custom:${nodeId}:${hashStringKey(customIcons[nodeId])}`, src: customIcons[nodeId] });
      return;
    }
    if (style === 'tech_svg') {
      const techId = inferTechLogoFromNode(label ?? '', sublabel, techBadge, icon);
      if (techId) {
        targets.push({ key: `svg:${techId}`, src: getTechSvgDataUrl(techId) });
        return;
      }
    }
    const k3d = mapArchIconTo3dKey(icon, label, sublabel);
    const u3d = icon3dUrlMap[k3d];
    if (u3d) targets.push({ key: `3d:${k3d}`, src: u3d });
  };

  if (scenario.kind === 'storyboard') {
    for (const nd of scenario.nodes) {
      queueFor(nd.icon, nd.label, nd.sublabel, nd.techBadge, nd.id);
    }
  } else {
    queueFor(scenario.left.senderIcon, scenario.left.senderLabel, scenario.left.name, undefined, 'left_sender');
    queueFor(scenario.left.receiverIcon, scenario.left.receiverLabel, scenario.left.name, undefined, 'left_receiver');
    queueFor(scenario.right.senderIcon, scenario.right.senderLabel, scenario.right.name, undefined, 'right_sender');
    queueFor(scenario.right.receiverIcon, scenario.right.receiverLabel, scenario.right.name, undefined, 'right_receiver');
  }

  await Promise.all(
    targets.map(
      ({ key, src }) =>
        new Promise<void>((resolve) => {
          const ex = imgCache.get(key);
          if (ex && imgReady.has(key)) {
            resolve();
            return;
          }
          const img = ex ?? new Image();
          img.crossOrigin = 'anonymous';
          const done = () => {
            if (img.naturalWidth > 0) imgReady.add(key);
            resolve();
          };
          img.onload = done;
          img.onerror = () => resolve();
          imgCache.set(key, img);
          if (!ex) img.src = src;
          else if (img.complete) done();
        }),
    ),
  );
}
