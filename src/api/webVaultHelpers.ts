// Helpers navigateur pour lecture/ecriture de coffres .md locaux (File System Access API),
// import massif Dossier / ZIP (DecompressionStream deflate-raw), et normalisation Notion/Obsidian.

export interface RawVaultEntry {
  segments: string[];
  name: string;
  bytes: Uint8Array;
}

const SKIP_DIRS = new Set(['.git', '.obsidian', '.notebook', '.trash', 'node_modules', 'target', '__macosx']);

export function sanitizeFsName(raw: string): string {
  const cleaned = raw.replace(/[\\/:*?"<>|\0]/g, '_').replace(/^\.+|\.+$/g, '').trim();
  return (cleaned || 'Note').slice(0, 90);
}

export function stripNotionHexSuffix(raw: string): string {
  const trimmed = raw.trim();
  const m = trimmed.match(/^(.*)\s([0-9a-fA-F]{32})$/);
  return m && m[1].trim() ? m[1].trim() : trimmed;
}

export function parseFrontmatterAndBody(raw: string): {
  title?: string;
  tags: string[];
  aliases: string[];
  body: string;
} {
  const normalized = raw.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  let title: string | undefined;
  const tags: string[] = [];
  const aliases: string[] = [];
  let bodyStart = 0;

  if (lines[0]?.trim() === '---') {
    let endIdx = -1;
    for (let i = 1; i < lines.length; i++) {
      if (lines[i]?.trim() === '---') {
        endIdx = i;
        break;
      }
    }
    if (endIdx > 0) {
      bodyStart = endIdx + 1;
      let listKey: 'tags' | 'aliases' | null = null;
      for (let i = 1; i < endIdx; i++) {
        const t = lines[i].trim();
        if (t.startsWith('- ') && listKey === 'tags') {
          const val = t.slice(2).replace(/^['"]|['"]$/g, '').replace(/^#/, '').trim().toLowerCase();
          if (val && !tags.includes(val)) tags.push(val);
          continue;
        }
        if (t.startsWith('- ') && listKey === 'aliases') {
          const val = t.slice(2).replace(/^['"]|['"]$/g, '').trim();
          if (val && !aliases.includes(val)) aliases.push(val);
          continue;
        }
        listKey = null;
        const colon = t.indexOf(':');
        if (colon < 0) continue;
        const kl = t.slice(0, colon).trim().toLowerCase();
        const vr = t.slice(colon + 1).trim();
        if (kl === 'title') {
          const clean = vr.replace(/^['"]|['"]$/g, '').trim();
          if (clean) title = clean;
        } else if (kl === 'tags' || kl === 'tag') {
          if (!vr) {
            listKey = 'tags';
          } else {
            for (const part of vr.replace(/^\[|\]$/g, '').split(',')) {
              const v = part.trim().replace(/^['"]|['"]$/g, '').replace(/^#/, '').toLowerCase();
              if (v && !tags.includes(v)) tags.push(v);
            }
          }
        } else if (kl === 'aliases' || kl === 'alias') {
          if (!vr) {
            listKey = 'aliases';
          } else {
            for (const part of vr.replace(/^\[|\]$/g, '').split(',')) {
              const v = part.trim().replace(/^['"]|['"]$/g, '');
              if (v && !aliases.includes(v)) aliases.push(v);
            }
          }
        }
      }
    }
  }

  const body = bodyStart > 0 ? lines.slice(bodyStart).join('\n').replace(/^\n+/, '') : normalized;
  return { title, tags, aliases, body };
}

export async function pickBrowserDirectoryFiles(): Promise<{ rootName: string; entries: RawVaultEntry[] }> {
  return new Promise((resolve, reject) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    (inp as HTMLInputElement & { webkitdirectory?: boolean }).webkitdirectory = true;
    inp.multiple = true;
    inp.onchange = async () => {
      const files = Array.from(inp.files ?? []);
      if (files.length === 0) {
        reject('Import dossier annulé.');
        return;
      }
      const firstRel = files[0].webkitRelativePath || files[0].name;
      const rootName = stripNotionHexSuffix(firstRel.split('/')[0] || 'Coffre');
      const entries: RawVaultEntry[] = [];
      for (const f of files) {
        const rel = (f.webkitRelativePath || f.name).replace(/\\/g, '/');
        const parts = rel.split('/').filter(Boolean);
        if (parts.some((p) => SKIP_DIRS.has(p.toLowerCase()))) continue;
        const name = parts[parts.length - 1] ?? f.name;
        const segments = parts.slice(0, -1).map(stripNotionHexSuffix);
        const bytes = new Uint8Array(await f.arrayBuffer());
        entries.push({ segments, name, bytes });
      }
      resolve({ rootName, entries });
    };
    inp.click();
  });
}

export async function parseZipFilesMapFromBuffer(buf: Uint8Array): Promise<Map<string, Uint8Array>> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const decoder = new TextDecoder('utf-8');

  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw 'Archive ZIP invalide ou corrompue.';
  }

  const totalEntries = dv.getUint16(eocdOffset + 10, true);
  let cdOffset = dv.getUint32(eocdOffset + 16, true);
  const out = new Map<string, Uint8Array>();

  for (let idx = 0; idx < totalEntries; idx++) {
    if (cdOffset + 46 > buf.length || dv.getUint32(cdOffset, true) !== 0x02014b50) break;
    const compressionMethod = dv.getUint16(cdOffset + 10, true);
    const compSize = dv.getUint32(cdOffset + 20, true);
    const nameLen = dv.getUint16(cdOffset + 28, true);
    const extraLen = dv.getUint16(cdOffset + 30, true);
    const commentLen = dv.getUint16(cdOffset + 32, true);
    const localHdrOffset = dv.getUint32(cdOffset + 42, true);
    const rawName = decoder.decode(buf.subarray(cdOffset + 46, cdOffset + 46 + nameLen)).replace(/\\/g, '/');
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (!rawName || rawName.endsWith('/') || rawName.includes('..')) continue;
    if (localHdrOffset + 30 > buf.length || dv.getUint32(localHdrOffset, true) !== 0x04034b50) continue;
    const lNameLen = dv.getUint16(localHdrOffset + 26, true);
    const lExtraLen = dv.getUint16(localHdrOffset + 28, true);
    const dataStart = localHdrOffset + 30 + lNameLen + lExtraLen;
    const compressed = buf.subarray(dataStart, dataStart + compSize);

    let uncompressed: Uint8Array;
    if (compressionMethod === 0) {
      uncompressed = compressed.slice();
    } else if (compressionMethod === 8 && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const copy = new Uint8Array(compressed.length);
      copy.set(compressed);
      const stream = new Blob([copy]).stream().pipeThrough(ds);
      const ab = await new Response(stream).arrayBuffer();
      uncompressed = new Uint8Array(ab);
    } else {
      continue;
    }

    out.set(rawName, uncompressed);
  }
  return out;
}

export async function pickBrowserZipEntries(): Promise<{ rootName: string; entries: RawVaultEntry[] }> {
  const file = await new Promise<File>((resolve, reject) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.zip';
    inp.onchange = () => {
      const f = inp.files?.[0];
      if (!f) reject('Import ZIP annulé.');
      else resolve(f);
    };
    inp.click();
  });

  const buf = new Uint8Array(await file.arrayBuffer());
  const rootName = stripNotionHexSuffix(file.name.replace(/\.zip$/i, ''));
  const fileMap = await parseZipFilesMapFromBuffer(buf);
  const entries: RawVaultEntry[] = [];

  for (const [rawName, bytes] of fileMap.entries()) {
    const parts = rawName.split('/').filter(Boolean);
    if (parts.length === 0 || parts.some((p) => SKIP_DIRS.has(p.toLowerCase()))) continue;
    const name = parts[parts.length - 1];
    const segments = [rootName, ...parts.slice(0, -1).map(stripNotionHexSuffix)];
    entries.push({ segments, name, bytes });
  }

  return { rootName, entries };
}

export function classifyBrowserFileKind(ext: string): string {
  const lc = ext.toLowerCase();
  if (lc === 'pdf') return 'pdf';
  if (['docx', 'doc', 'odt', 'rtf'].includes(lc)) return 'word';
  if (['pptx', 'ppt', 'odp'].includes(lc)) return 'ppt';
  if (['xlsx', 'xls', 'ods', 'csv', 'tsv'].includes(lc)) return 'excel';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(lc)) return 'image';
  if (['mp4', 'webm', 'mov', 'mkv', 'avi'].includes(lc)) return 'video';
  if (['mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(lc)) return 'audio';
  if (['md', 'markdown'].includes(lc)) return 'markdown';
  if (['rs', 'ts', 'tsx', 'js', 'jsx', 'py', 'sql', 'json', 'yaml', 'yml', 'toml', 'html', 'htm', 'css', 'c', 'cpp', 'java', 'go', 'sh'].includes(lc)) return 'code';
  if (['txt', 'log', 'ini', 'conf'].includes(lc)) return 'text';
  return 'other';
}

