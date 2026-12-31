import {
  drawSystemDesignVideoFrame,
  type SystemDesignRenderOptions,
} from '../systemDesign/algoSystemDesignRenderer.ts';
import type { SystemDesignScenario } from '../systemDesign/algoSystemDesignTypes.ts';
import {
  type BaseVideoExportOptions,
  drawVideoIntroCard,
  drawVideoOutroCard,
  resolveVideoPalette,
  type VideoThemeId,
} from './algoVideoExporter.ts';

// ── 1. Zero-Dependency Pure-TS Uncompressed ZIP Archive Builder (CRC-32) ─────

const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntryInput {
  name: string;
  bytes: Uint8Array;
}

/**
 * Builds a standard PKZIP (Store / method 0) archive in pure TypeScript with valid CRC-32.
 * Ideal for lossless PNG slide bundles (PNG is already deflate-compressed).
 */
export function buildZipArchive(entries: ZipEntryInput[]): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const data = entry.bytes;
    const crc = computeCrc32(data);
    const size = data.length;

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Compression: store
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0x5421, true); // Mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central dir signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // Compression: store
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length + data.length;
  }

  const centralDirOffset = offset;
  let centralDirSize = 0;
  for (const c of centralParts) centralDirSize += c.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // End of central dir signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, centralDirOffset, true);
  ev.setUint16(20, 0, true);

  const totalLen = centralDirOffset + centralDirSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of localParts) {
    out.set(p, pos);
    pos += p.length;
  }
  for (const c of centralParts) {
    out.set(c, pos);
    pos += c.length;
  }
  out.set(eocd, pos);
  return out;
}

// ── 2. Zero-Dependency Valid PDF 1.4 Multi-Page Image Builder (LinkedIn PDF) ─

export interface PdfJpegPage {
  widthPx: number;
  heightPx: number;
  jpegBytes: Uint8Array;
}

/**
 * Wraps high-resolution JPEG slide buffers into a standards-compliant multi-page PDF 1.4 file
 * (ready for direct upload as a LinkedIn Document Carousel or printable report).
 */
export function buildMultiPagePdfFromJpegs(pages: PdfJpegPage[]): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // 1-indexed object offsets; slot 0 is free head
  let cursor = 0;

  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    cursor += b.length;
  };
  const pushStr = (s: string) => pushBytes(enc.encode(s));

  // Header + binary comment
  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Object layout:
  // 1: Catalog
  // 2: Pages
  // For each page i (0..N-1):
  //   imgObj  = 3 + i * 3
  //   cntObj  = 4 + i * 3
  //   pageObj = 5 + i * 3
  const pageObjIds: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageObjIds.push(5 + i * 3);
  }

  // Obj 1: Catalog
  offsets.push(cursor);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets.push(cursor);
  pushStr(
    `2 0 obj\n<< /Type /Pages /Count ${pages.length} /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] >>\nendobj\n`,
  );

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const imgObj = 3 + i * 3;
    const cntObj = 4 + i * 3;
    const pageObj = 5 + i * 3;
    // Scale px to PDF points (72 DPI standard, keep exact aspect ratio around 600pt width)
    const ptW = Math.round(p.widthPx * 0.5 * 100) / 100;
    const ptH = Math.round(p.heightPx * 0.5 * 100) / 100;

    // Image XObject
    offsets.push(cursor);
    pushStr(
      `${imgObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.widthPx} /Height ${p.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(p.jpegBytes);
    pushStr('\nendstream\nendobj\n');

    // Page Content Stream
    const streamStr = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
    const streamBytes = enc.encode(streamStr);
    offsets.push(cursor);
    pushStr(`${cntObj} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
    pushBytes(streamBytes);
    pushStr('endstream\nendobj\n');

    // Page Object
    offsets.push(cursor);
    pushStr(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${imgObj} 0 R >> >> /Contents ${cntObj} 0 R >>\nendobj\n`,
    );
  }

  const xrefOffset = cursor;
  const totalObjs = offsets.length;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(cursor);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

// ── 3. Carousel Slide Generator (Cover + Steps 1/N..N/N + Outro Recap) ──────

export type CarouselFormatId = 'insta_4_5' | 'square_1_1';
export type CarouselOutputMode = 'pdf' | 'png_zip';

function canvasToBytes(canvas: HTMLCanvasElement, mime: 'image/png' | 'image/jpeg', quality = 0.94): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Impossible de générer l’image de la slide.'));
          return;
        }
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      },
      mime,
      quality,
    );
  });
}

export async function exportScenarioCarousel(params: {
  scenario: SystemDesignScenario;
  format: CarouselFormatId;
  output: CarouselOutputMode;
  theme: VideoThemeId;
  watermark: string;
  lang: 'fr' | 'en';
  renderOpts?: SystemDesignRenderOptions;
  onProgress?: (pct: number, label: string) => void;
}): Promise<{ blob: Blob; filename: string; slideCount: number }> {
  const { scenario, format, output, theme, watermark, lang, renderOpts, onProgress } = params;
  const width = 1080;
  const height = format === 'insta_4_5' ? 1350 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Contexte Canvas 2D indisponible.');

  const palette = resolveVideoPalette(theme);
  const baseOpts: BaseVideoExportOptions = {
    format,
    quality: 'hd_1080',
    fps: 60,
    bitrateMbps: 24,
    targetDurationSec: scenario.defaultDurationSec,
    theme,
    includeIntroOutro: true,
    includeCallouts: true,
    includeSubtitles: false,
    includeSound: false,
    soundProfile: 'classic',
    title: scenario.title,
    subtitle: scenario.subtitle,
    watermark,
    lang,
    introTag: lang === 'fr' ? 'CARROUSEL ARCHITECTURE' : 'ARCHITECTURE CAROUSEL',
  };

  type SlideJob = { filename: string; draw: () => void };
  const jobs: SlideJob[] = [];

  // Slide 01: Cover Card
  jobs.push({
    filename: '01_cover.png',
    draw: () => drawVideoIntroCard(ctx, width, height, palette, baseOpts, 1),
  });

  if (scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine') {
    scenario.steps.forEach((st, idx) => {
      const slug = st.badge.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24) || `step_${idx + 1}`;
      jobs.push({
        filename: `${String(idx + 2).padStart(2, '0')}_${slug}.png`,
        draw: () =>
          drawSystemDesignVideoFrame(ctx, width, height, palette, scenario, idx, 0.72, -1, baseOpts, renderOpts),
      });
    });
  } else {
    // Duel: 4 crisp keyframe stages (Handshake/Start, Lane 1 peak, Lane 2 peak, Final Verdict)
    const milestones = [
      { name: '02_phase_1.png', stepIdx: 22 },
      { name: '03_phase_2.png', stepIdx: 54 },
      { name: '04_phase_3.png', stepIdx: 90 },
      { name: '05_verdict.png', stepIdx: 119 },
    ];
    for (const m of milestones) {
      jobs.push({
        filename: m.name,
        draw: () =>
          drawSystemDesignVideoFrame(
            ctx,
            width,
            height,
            palette,
            scenario,
            m.stepIdx,
            0.9,
            m.stepIdx >= 119 ? 1 : -1,
            baseOpts,
            renderOpts,
          ),
      });
    }
  }

  // Final Slide: Recap Card
  const outroLines =
    scenario.outroTakeaways.length > 0
      ? scenario.outroTakeaways
      : [
          `${lang === 'fr' ? 'Architecture' : 'Architecture'} : ${scenario.title}`,
          `${lang === 'fr' ? 'Catégorie' : 'Category'} : ${scenario.subtitle}`,
        ];
  jobs.push({
    filename: `${String(jobs.length + 1).padStart(2, '0')}_recap.png`,
    draw: () => drawVideoOutroCard(ctx, width, height, palette, baseOpts, 1, outroLines),
  });

  const safeId = scenario.id.replace(/[^a-zA-Z0-9_-]+/g, '_');

  if (output === 'png_zip') {
    const entries: ZipEntryInput[] = [];
    for (let i = 0; i < jobs.length; i++) {
      onProgress?.(Math.round(((i + 1) / jobs.length) * 90), `Rendu slide PNG ${i + 1}/${jobs.length}…`);
      jobs[i].draw();
      const bytes = await canvasToBytes(canvas, 'image/png');
      entries.push({ name: jobs[i].filename, bytes });
    }
    onProgress?.(96, 'Assemblage de l’archive ZIP…');
    const zipBytes = buildZipArchive(entries);
    const blob = new Blob([zipBytes as unknown as BlobPart], { type: 'application/zip' });
    const filename = `${safeId}_carrousel_${lang}_${format}.zip`;
    onProgress?.(100, `Carrousel PNG prêt (${jobs.length} slides)`);
    return { blob, filename, slideCount: jobs.length };
  }

  const pages: PdfJpegPage[] = [];
  for (let i = 0; i < jobs.length; i++) {
    onProgress?.(Math.round(((i + 1) / jobs.length) * 90), `Rendu slide PDF ${i + 1}/${jobs.length}…`);
    jobs[i].draw();
    const jpegBytes = await canvasToBytes(canvas, 'image/jpeg', 0.94);
    pages.push({ widthPx: width, heightPx: height, jpegBytes });
  }
  onProgress?.(96, 'Assemblage du Carrousel PDF LinkedIn…');
  const pdfBytes = buildMultiPagePdfFromJpegs(pages);
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  const filename = `${safeId}_carrousel_${lang}_${format}.pdf`;
  onProgress?.(100, `Carrousel PDF prêt (${jobs.length} slides)`);
  return { blob, filename, slideCount: jobs.length };
}
