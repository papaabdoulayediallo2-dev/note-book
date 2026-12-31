import type { Snippet, SnippetFormField, TextExpanderConfig } from '../types';
import type {
  BacklinkHit,
  BulkImportReport,
  CreateNoteInput,
  DocxBlock,
  ExternalDocContent,
  FolderPcFile,
  GistPublishResult,
  GithubUpdateCheckResult,
  GitSyncStatus,
  MountedDirNode,
  MountedFileItem,
  MountedFolderTree,
  NoteAttachment,
  NoteFolder,
  NoteRecord,
  NotesSearchQuery,
  NotesStudioConfig,
  NotesWorkspaceSnapshot,
  NoteTemplate,
  PageMetaInput,
  PptxSlideData,
  SaveNoteInput,
  SheetData,
  SyncedBlockRecord,
  SyncOperationResult,
  TagMeta,
  VaultSwitchReport,
  VaultSyncConfig,
} from '../modules/notes-studio/types';
import {
  expandSnippetTemplate,
  extractSnippetFormFields,
} from '../modules/notes-studio/utils/snippetExpand';
import {
  classifyBrowserFileKind,
  parseFrontmatterAndBody,
  parseZipFilesMapFromBuffer,
  pickBrowserDirectoryFiles,
  pickBrowserZipEntries,
  sanitizeFsName,
  stripNotionHexSuffix,
  type RawVaultEntry,
} from './webVaultHelpers';

const WORKSPACE_KEY = 'notebook.workspace.v1';
const SNIPPETS_KEY = 'notebook.snippets.v1';
const ATTACHMENTS_KEY = 'notebook.attachments.v1';
const SYNC_CONFIG_KEY = 'notebook.syncConfig.v1';

// Optional browser File System Access handle when user opens a real local .md folder in Chrome/Edge
let activeWebDirHandle: any = null;
const webDiskPathMap = new Map<string, string>();

interface BrowserMountedEntry {
  tree: MountedFolderTree;
  filesByPath: Map<string, Uint8Array>;
}
const browserMountedFolders: BrowserMountedEntry[] = [];
const browserMountedFiles: Array<{ item: MountedFileItem; bytes: Uint8Array }> = [];

async function pickBrowserSingleOrMultiFiles(): Promise<Array<{ name: string; ext: string; bytes: Uint8Array }>> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.onchange = async () => {
      const files = Array.from(input.files ?? []);
      if (files.length === 0) {
        reject('Sélection de fichier annulée.');
        return;
      }
      const res: Array<{ name: string; ext: string; bytes: Uint8Array }> = [];
      for (const f of files) {
        const buf = await f.arrayBuffer();
        const ext = f.name.includes('.') ? f.name.split('.').pop()!.toLowerCase() : '';
        res.push({ name: f.name, ext, bytes: new Uint8Array(buf) });
      }
      resolve(res);
    };
    input.click();
  });
}

function buildMountedTreeFromEntries(id: string, rootName: string, entries: RawVaultEntry[]): BrowserMountedEntry {
  const basePath = `web-mounted://${id}`;
  const filesByPath = new Map<string, Uint8Array>();
  const dirMap = new Map<string, MountedDirNode>();
  const root: MountedDirNode = { name: rootName, path: basePath, dirs: [], files: [] };
  dirMap.set('', root);

  const ensureDir = (segs: string[]): MountedDirNode => {
    let key = '';
    let cur = root;
    for (const seg of segs) {
      const nextKey = key ? `${key}/${seg}` : seg;
      let existing = dirMap.get(nextKey);
      if (!existing) {
        existing = { name: seg, path: `${basePath}/${nextKey}`, dirs: [], files: [] };
        dirMap.set(nextKey, existing);
        cur.dirs.push(existing);
      }
      cur = existing;
      key = nextKey;
    }
    return cur;
  };

  for (const e of entries) {
    const cleanSegs = e.segments.length > 1 ? e.segments.slice(1) : [];
    const parent = ensureDir(cleanSegs);
    const fullPath = `${parent.path}/${e.name}`;
    const ext = e.name.split('.').pop()?.toLowerCase() ?? '';
    parent.files.push({
      name: e.name,
      path: fullPath,
      ext,
      kind: classifyBrowserFileKind(ext),
      size_bytes: e.bytes.length,
    });
    filesByPath.set(fullPath, e.bytes);
  }

  return {
    tree: {
      id,
      name: rootName,
      path: basePath,
      added_at: nowIso(),
      exists: true,
      root,
    },
    filesByPath,
  };
}

async function decodeExternalDocWeb(path: string, bytes: Uint8Array): Promise<ExternalDocContent> {
  const name = path.split('/').pop() || 'document';
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const kind = classifyBrowserFileKind(ext);
  const dec = new TextDecoder('utf-8');

  if (ext === 'pdf') {
    return {
      path,
      name,
      ext,
      kind,
      size_bytes: bytes.length,
      data_url: `data:application/pdf;base64,${bytesToB64(bytes)}`,
      pdf_pages: [],
    };
  }
  if (kind === 'image') {
    const mime = ext === 'png' ? 'image/png' : ext === 'svg' ? 'image/svg+xml' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    return { path, name, ext, kind, size_bytes: bytes.length, data_url: `data:${mime};base64,${bytesToB64(bytes)}` };
  }
  if (kind === 'video' || kind === 'audio') {
    const mime = kind === 'video' ? `video/${ext === 'mov' ? 'quicktime' : ext}` : `audio/${ext === 'mp3' ? 'mpeg' : ext}`;
    return { path, name, ext, kind, size_bytes: bytes.length, data_url: `data:${mime};base64,${bytesToB64(bytes)}` };
  }
  if (ext === 'docx') {
    const files = await parseZipFilesMapFromBuffer(bytes);
    const xmlRaw = files.get('word/document.xml');
    if (!xmlRaw) throw 'word/document.xml introuvable.';
    const dom = new DOMParser().parseFromString(dec.decode(xmlRaw), 'application/xml');
    const blocks: DocxBlock[] = [];
    const paras = Array.from(dom.getElementsByTagName('w:p'));
    for (const p of paras) {
      const txt = Array.from(p.getElementsByTagName('w:t')).map((el) => el.textContent ?? '').join('').trim();
      if (!txt) continue;
      const styleEl = p.getElementsByTagName('w:pStyle')[0];
      const val = (styleEl?.getAttribute('w:val') ?? '').toLowerCase();
      if (val.includes('1') || val.includes('title')) blocks.push({ block_type: 'heading', level: 1, text: txt });
      else if (val.includes('2')) blocks.push({ block_type: 'heading', level: 2, text: txt });
      else if (val.includes('3')) blocks.push({ block_type: 'heading', level: 3, text: txt });
      else blocks.push({ block_type: 'paragraph', text: txt });
    }
    return { path, name, ext, kind, size_bytes: bytes.length, docx_blocks: blocks };
  }
  if (ext === 'pptx') {
    const files = await parseZipFilesMapFromBuffer(bytes);
    const slideKeys = Array.from(files.keys())
      .filter((k) => k.startsWith('ppt/slides/slide') && k.endsWith('.xml'))
      .sort((a, b) => Number(a.match(/(\d+)/)?.[1] ?? 0) - Number(b.match(/(\d+)/)?.[1] ?? 0));
    const slides: PptxSlideData[] = slideKeys.map((k, idx) => {
      const dom = new DOMParser().parseFromString(dec.decode(files.get(k)!), 'application/xml');
      const paras = Array.from(dom.getElementsByTagName('a:p'))
        .map((p) => Array.from(p.getElementsByTagName('a:t')).map((t) => t.textContent ?? '').join('').trim())
        .filter(Boolean);
      return {
        index: idx + 1,
        title: paras[0] ?? `Diapositive ${idx + 1}`,
        paragraphs: paras.slice(1),
        notes: '',
        images: [],
      };
    });
    return { path, name, ext, kind, size_bytes: bytes.length, pptx_slides: slides };
  }
  if (ext === 'xlsx') {
    const files = await parseZipFilesMapFromBuffer(bytes);
    const sstRaw = files.get('xl/sharedStrings.xml');
    const sst: string[] = [];
    if (sstRaw) {
      const sstDom = new DOMParser().parseFromString(dec.decode(sstRaw), 'application/xml');
      for (const si of Array.from(sstDom.getElementsByTagName('si'))) {
        sst.push(Array.from(si.getElementsByTagName('t')).map((t) => t.textContent ?? '').join(''));
      }
    }
    const sheetKeys = Array.from(files.keys()).filter((k) => k.startsWith('xl/worksheets/sheet') && k.endsWith('.xml'));
    const sheets: SheetData[] = sheetKeys.map((sk, idx) => {
      const dom = new DOMParser().parseFromString(dec.decode(files.get(sk)!), 'application/xml');
      const rows = Array.from(dom.getElementsByTagName('row')).slice(0, 250).map((r) =>
        Array.from(r.getElementsByTagName('c')).map((c) => {
          const t = c.getAttribute('t');
          const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
          if (t === 's') return sst[Number(v)] ?? '';
          if (t === 'inlineStr') return c.getElementsByTagName('t')[0]?.textContent ?? '';
          return v;
        }),
      );
      return { name: `Feuille ${idx + 1}`, rows };
    });
    return { path, name, ext, kind, size_bytes: bytes.length, sheets };
  }
  if (ext === 'csv' || ext === 'tsv') {
    const raw = dec.decode(bytes);
    const delim = ext === 'tsv' ? '\t' : raw.includes(';') ? ';' : ',';
    const rows = raw.split(/\r?\n/).slice(0, 300).map((l) => l.split(delim).map((c) => c.trim()));
    return { path, name, ext, kind, size_bytes: bytes.length, text_content: raw, sheets: [{ name, rows }] };
  }
  if (ext === 'odt') {
    const files = await parseZipFilesMapFromBuffer(bytes);
    const raw = files.get('content.xml');
    if (!raw) throw 'content.xml introuvable.';
    const dom = new DOMParser().parseFromString(dec.decode(raw), 'application/xml');
    const blocks: DocxBlock[] = [];
    const nodes = Array.from(dom.querySelectorAll('text\\:h, text\\:p, table\\:table, h, p'));
    for (const el of nodes) {
      const tag = el.tagName.toLowerCase();
      const txt = (el.textContent ?? '').trim();
      if (!txt) continue;
      if (tag.endsWith(':h')) blocks.push({ block_type: 'heading', level: 2, text: txt });
      else if (tag.endsWith(':p') && !el.closest('table\\:table')) blocks.push({ block_type: 'paragraph', text: txt });
    }
    if (blocks.length === 0) {
      for (const el of Array.from(dom.getElementsByTagName('*'))) {
        if (el.localName === 'h' || el.localName === 'p') {
          const t = (el.textContent ?? '').trim();
          if (t) blocks.push(el.localName === 'h' ? { block_type: 'heading', level: 2, text: t } : { block_type: 'paragraph', text: t });
        }
      }
    }
    return { path, name, ext, kind, size_bytes: bytes.length, docx_blocks: blocks };
  }
  if (ext === 'odp') {
    const files = await parseZipFilesMapFromBuffer(bytes);
    const raw = files.get('content.xml');
    if (!raw) throw 'content.xml introuvable.';
    const dom = new DOMParser().parseFromString(dec.decode(raw), 'application/xml');
    const pages = Array.from(dom.getElementsByTagName('*')).filter((el) => el.localName === 'page');
    const slides: PptxSlideData[] = pages.map((pg, idx) => {
      const lines = Array.from(pg.getElementsByTagName('*'))
        .filter((el) => el.localName === 'p' || el.localName === 'h')
        .map((el) => (el.textContent ?? '').trim())
        .filter(Boolean);
      return {
        index: idx + 1,
        title: lines[0] ?? `Diapositive ${idx + 1}`,
        paragraphs: lines.slice(1),
        notes: '',
        images: [],
      };
    });
    return { path, name, ext, kind, size_bytes: bytes.length, pptx_slides: slides };
  }
  if (ext === 'ods') {
    const files = await parseZipFilesMapFromBuffer(bytes);
    const raw = files.get('content.xml');
    if (!raw) throw 'content.xml introuvable.';
    const dom = new DOMParser().parseFromString(dec.decode(raw), 'application/xml');
    const tables = Array.from(dom.getElementsByTagName('*')).filter((el) => el.localName === 'table');
    const sheets: SheetData[] = tables.map((tbl, idx) => {
      const sname = tbl.getAttribute('table:name') || `Feuille ${idx + 1}`;
      const rows = Array.from(tbl.getElementsByTagName('*'))
        .filter((el) => el.localName === 'table-row')
        .slice(0, 250)
        .map((r) =>
          Array.from(r.getElementsByTagName('*'))
            .filter((c) => c.localName === 'table-cell')
            .slice(0, 40)
            .map((c) => (c.textContent ?? '').trim()),
        );
      return { name: sname, rows };
    });
    return { path, name, ext, kind, size_bytes: bytes.length, sheets };
  }
  if (ext === 'rtf') {
    const raw = dec.decode(bytes);
    const stripped = raw
      .replace(/\\par[d]?|\\line/g, '\n')
      .replace(/\\tab/g, '\t')
      .replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|pict)[\s\S]*?\}/g, '')
      .replace(/\\[a-z]+-?\d*\s?/g, '')
      .replace(/[{}]/g, '');
    const blocks: DocxBlock[] = stripped
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text) => ({ block_type: 'paragraph', text }));
    return { path, name, ext, kind, size_bytes: bytes.length, docx_blocks: blocks };
  }
  if (ext === 'xls' || ext === 'doc' || ext === 'ppt') {
    const raw = dec.decode(bytes);
    const lower = raw.toLowerCase();
    if (ext === 'xls' && lower.includes('<table')) {
      const dom = new DOMParser().parseFromString(raw, 'text/html');
      const rows = Array.from(dom.querySelectorAll('tr')).slice(0, 250).map((tr) =>
        Array.from(tr.querySelectorAll('th,td')).map((c) => (c.textContent ?? '').trim()),
      );
      if (rows.length > 0) return { path, name, ext, kind, size_bytes: bytes.length, sheets: [{ name, rows }] };
    }
    if (ext === 'doc' && (lower.includes('<html') || lower.includes('<body'))) {
      const dom = new DOMParser().parseFromString(raw, 'text/html');
      const blocks: DocxBlock[] = Array.from(dom.querySelectorAll('h1,h2,h3,p,li'))
        .map((el) => ({ block_type: 'paragraph' as const, text: (el.textContent ?? '').trim() }))
        .filter((b) => b.text.length > 0);
      if (blocks.length > 0) return { path, name, ext, kind, size_bytes: bytes.length, docx_blocks: blocks };
    }
    return {
      path,
      name,
      ext,
      kind,
      size_bytes: bytes.length,
      warning: `Utilisez l'application Desktop Note-Book pour le décodage binaire OLE2 complet de .${ext}.`,
    };
  }
  return { path, name, ext, kind, size_bytes: bytes.length, text_content: dec.decode(bytes) };
}

const DEFAULT_WEB_SYNC_CONFIG: VaultSyncConfig = {
  git_remote_url: '',
  git_branch: 'main',
  git_author_name: '',
  git_author_email: '',
  webdav_url: '',
  webdav_username: '',
  webdav_password: '',
  github_token: '',
  gist_public: false,
  last_sync_at: null,
  last_sync_status: null,
};

function loadWebSyncConfig(): VaultSyncConfig {
  try {
    const raw = window.localStorage.getItem(SYNC_CONFIG_KEY);
    if (raw) return { ...DEFAULT_WEB_SYNC_CONFIG, ...(JSON.parse(raw) as Partial<VaultSyncConfig>) };
  } catch {
    // ignore
  }
  return { ...DEFAULT_WEB_SYNC_CONFIG };
}

function saveWebSyncConfig(cfg: VaultSyncConfig): VaultSyncConfig {
  try {
    window.localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
  return cfg;
}

interface WebWorkspaceState {
  notes: NoteRecord[];
  folders: NoteFolder[];
  tag_metas: Record<string, TagMeta>;
  templates: NoteTemplate[];
  config: NotesStudioConfig;
  notion_databases: unknown[];
  synced_blocks: Record<string, SyncedBlockRecord>;
  canvases: unknown[];
}

const DEFAULT_CONFIG: NotesStudioConfig = {
  theme: 'bear_dark',
  font_body: 'Inter, system-ui, sans-serif',
  font_heading: 'Inter, system-ui, sans-serif',
  font_code: 'JetBrains Mono, Consolas, monospace',
  font_size_px: 15,
  line_height: 1.65,
  editor_width_px: 840,
  paragraph_spacing_px: 12,
  hide_markdown_in_reading: false,
  app_icon: 'feather',
  sort_by: 'updated_desc',
  auto_extract_tags: true,
  auto_lock_minutes: 0,
  git_sync_mirror: false,
  bear_smart_hide: false,
  show_line_numbers: true,
  word_autocomplete: true,
  auto_pairs_enabled: true,
  show_column_guide: false,
  highlight_active_line: false,
  typewriter_mode: false,
  split_scroll_sync: true,
};

function nowIso(): string {
  return new Date().toISOString();
}

function genId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function extractTags(content: string): string[] {
  const found = new Set<string>();
  const re = /(?:^|\s)#([a-zA-Z0-9_\-/À-ÿ]{1,48})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    found.add(m[1]);
  }
  return Array.from(found);
}

function extractWikiLinks(content: string): string[] {
  const found = new Set<string>();
  const re = /\[\[([^\]]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const raw = m[1].split('|')[0].split('#')[0].trim();
    if (raw) found.add(raw);
  }
  return Array.from(found);
}

function computeStats(note: NoteRecord, autoTags = true): NoteRecord {
  const words = note.content.trim() ? note.content.trim().split(/\s+/).length : 0;
  const char_count = note.content.length;
  const reading_minutes = Math.max(1, Math.round(words / 200));
  let todo_total = 0;
  let todo_done = 0;
  for (const line of note.content.split('\n')) {
    const t = line.trim();
    if (/^-\s+\[\s\]\s+/.test(t)) todo_total++;
    else if (/^-\s+\[[xX]\]\s+/.test(t)) {
      todo_total++;
      todo_done++;
    }
  }
  const tags = autoTags && !note.is_locked ? extractTags(note.content) : note.tags;
  return {
    ...note,
    tags,
    word_count: words,
    char_count,
    reading_minutes,
    todo_total,
    todo_done,
  };
}

function buildWelcomeNote(): NoteRecord {
  const ts = nowIso();
  const content = [
    '# Note-Book',
    '',
    '#guides/demarrage #productivite',
    '',
    '**Note-Book**, votre espace de notes Markdown, Wiki personnel, formules visuelles, bases de données et tableau blanc infini.',
    '',
    '## Fonctionnalités prêtes à tester',
    '- **Rédaction fluide** : mode **Direct (WYSIWYG)**, **Éditeur**, **Split** ou **Lecture**.',
    '- **Organisation** : Dossiers par projets/cours, `#tags/imbriqués`, `[[WikiLinks]]` et transclusion `![[Note#Section]]`.',
    '- **Maths & Diagrammes** : éditeur visuel sans connaître LaTeX (340+ symboles) et blocs Mermaid.',
    '- **Sécurité** : chiffrement **AES-256-GCM** individuel par mot de passe sur chaque note.',
    '',
    '```mermaid',
    'flowchart LR',
    '  A[Idée] --> B[Markdown & Direct]',
    '  B --> C[WikiLinks & Bases]',
    '  C --> D[Exports HTML / PDF / ZIP]',
    '```',
    '',
    '## Liste de tâches',
    '- [ ] Créer votre première note ou dossier',
    '- [ ] Tester la palette de commandes (`Ctrl+K` / `Cmd+K`)',
    '- [x] Prêt à écrire sans aucune installation requise',
  ].join('\n');

  return computeStats({
    id: 'note_welcome',
    title: 'Note-Book',
    content,
    tags: [],
    aliases: ['Accueil', 'Welcome'],
    parent_id: null,
    folder_id: null,
    icon: '📓',
    cover_url: null,
    cover_offset: null,
    comments: [],
    is_pinned: true,
    is_archived: false,
    is_trashed: false,
    is_read_only: false,
    is_journal: false,
    journal_date: null,
    direction: 'auto',
    view_mode: 'split',
    is_locked: false,
    word_goal: null,
    created_at: ts,
    updated_at: ts,
    word_count: 0,
    char_count: 0,
    reading_minutes: 1,
    todo_total: 0,
    todo_done: 0,
    attachments: [],
    link_previews: [],
    snapshots: [],
  });
}

function loadWorkspace(): WebWorkspaceState {
  try {
    const raw = window.localStorage.getItem(WORKSPACE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WebWorkspaceState>;
      return {
        notes: Array.isArray(parsed.notes) ? parsed.notes : [buildWelcomeNote()],
        folders: Array.isArray(parsed.folders) ? parsed.folders : [],
        tag_metas: parsed.tag_metas ?? {},
        templates: Array.isArray(parsed.templates) ? parsed.templates : [],
        config: { ...DEFAULT_CONFIG, ...(parsed.config ?? {}) },
        notion_databases: Array.isArray(parsed.notion_databases) ? parsed.notion_databases : [],
        synced_blocks: parsed.synced_blocks ?? {},
        canvases: Array.isArray(parsed.canvases) ? parsed.canvases : [],
      };
    }
  } catch {
    // ignore storage errors
  }
  const initial: WebWorkspaceState = {
    notes: [buildWelcomeNote()],
    folders: [],
    tag_metas: {},
    templates: [],
    config: DEFAULT_CONFIG,
    notion_databases: [],
    synced_blocks: {},
    canvases: [],
  };
  saveWorkspace(initial);
  return initial;
}

function saveWorkspace(state: WebWorkspaceState): void {
  try {
    window.localStorage.setItem(WORKSPACE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
  if (activeWebDirHandle) {
    void mirrorWorkspaceToWebDirHandle(activeWebDirHandle, state).catch(() => {});
  }
}

async function mirrorWorkspaceToWebDirHandle(dirHandle: any, ws: WebWorkspaceState): Promise<void> {
  const folderMap = new Map(ws.folders.map((f) => [f.id, f]));
  const getFolderSegs = (fid?: string | null): string[] => {
    const segs: string[] = [];
    const seen = new Set<string>();
    let cur = fid ?? null;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const f = folderMap.get(cur);
      if (!f) break;
      segs.unshift(sanitizeFsName(f.name));
      cur = f.parent_id ?? null;
    }
    return segs;
  };
  for (const n of ws.notes) {
    if (n.is_trashed || n.is_archived || n.is_locked) continue;
    let targetDir = dirHandle;
    for (const seg of getFolderSegs(n.folder_id)) {
      targetDir = await targetDir.getDirectoryHandle(seg, { create: true });
    }
    const fname = `${sanitizeFsName(n.title)}.md`;
    const fh = await targetDir.getFileHandle(fname, { create: true });
    const writable = await fh.createWritable();
    await writable.write(n.content);
    await writable.close();
  }
}

async function scanWebDirHandle(
  rootHandle: any,
  curHandle: any,
  segs: string[],
  out: RawVaultEntry[],
): Promise<void> {
  for await (const [name, handle] of curHandle.entries()) {
    if (name.startsWith('.') || name === 'node_modules' || name === 'target') continue;
    if (handle.kind === 'directory') {
      await scanWebDirHandle(rootHandle, handle, [...segs, name], out);
    } else if (handle.kind === 'file') {
      const f = await handle.getFile();
      out.push({ segments: segs, name, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
  }
}

function ingestBulkEntriesWeb(ws: WebWorkspaceState, entries: RawVaultEntry[], sourceLabel: string): BulkImportReport {
  let foldersCreated = 0;
  let notesImported = 0;
  let attachmentsImported = 0;
  const attStore = loadAttachmentStore();
  const assetLookup = new Map<string, { att: NoteAttachment; id: string }>();

  const ensureFolderChain = (segs: string[]): string | null => {
    let parentId: string | null = null;
    for (const seg of segs) {
      const clean = stripNotionHexSuffix(seg).trim();
      if (!clean) continue;
      const existing = ws.folders.find((f) => (f.parent_id ?? null) === parentId && f.name.toLowerCase() === clean.toLowerCase());
      if (existing) {
        parentId = existing.id;
      } else {
        const nf: NoteFolder = {
          id: genId('fld'),
          name: clean,
          parent_id: parentId,
          icon: '📁',
          color: '#ef4444',
          created_at: nowIso(),
        };
        ws.folders.push(nf);
        parentId = nf.id;
        foldersCreated++;
      }
    }
    return parentId;
  };

  for (const e of entries) {
    const ext = e.name.split('.').pop()?.toLowerCase() ?? '';
    const mime =
      ext === 'png' ? 'image/png' :
      ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' :
      ext === 'webp' ? 'image/webp' :
      ext === 'gif' ? 'image/gif' :
      ext === 'pdf' ? 'application/pdf' : null;
    if (!mime) continue;
    const attId = genId('att');
    const dataUrl = `data:${mime};base64,${bytesToB64(e.bytes)}`;
    attStore[attId] = dataUrl;
    const att: NoteAttachment = {
      id: attId,
      name: e.name,
      kind: ext === 'pdf' ? 'pdf' : 'image',
      mime,
      rel_path: dataUrl,
      size_bytes: e.bytes.length,
      ocr_text: '',
      sketch_strokes_json: null,
      created_at: nowIso(),
    };
    const key = e.segments.length ? `${e.segments.join('/')}/${e.name}` : e.name;
    assetLookup.set(key, { att, id: attId });
    attachmentsImported++;
  }
  saveAttachmentStore(attStore);

  const dec = new TextDecoder('utf-8');
  for (const e of entries) {
    const ext = e.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['md', 'markdown', 'txt', 'html', 'htm'].includes(ext)) continue;
    const raw = dec.decode(e.bytes);
    const stem = stripNotionHexSuffix(e.name.replace(/\.[^.]+$/, '') || 'Note');
    const parsed = parseFrontmatterAndBody(raw);
    let body = parsed.body;
    if (parsed.tags.length > 0) {
      const missing = parsed.tags.filter((t) => !body.toLowerCase().includes(`#${t}`)).map((t) => `#${t}`);
      if (missing.length > 0) body = `${missing.join(' ')}\n\n${body}`;
    }
    for (const [relKey, { id }] of assetLookup.entries()) {
      const baseName = relKey.split('/').pop() || relKey;
      const targetUrl = `note-asset://${id}`;
      body = body.split(`![[${relKey}]]`).join(`![${baseName}](${targetUrl})`);
      body = body.split(`![[${baseName}]]`).join(`![${baseName}](${targetUrl})`);
      body = body.split(`(${relKey})`).join(`(${targetUrl})`);
      body = body.split(`(./${relKey})`).join(`(${targetUrl})`);
      body = body.split(`(${baseName})`).join(`(${targetUrl})`);
    }
    const title = parsed.title || body.split('\n').find((l) => l.trim())?.replace(/^#+\s*/, '').slice(0, 80) || stem;
    const folderId = ensureFolderChain(e.segments);
    const noteAtIds = Array.from(assetLookup.values()).filter(({ id }) => body.includes(`note-asset://${id}`)).map(({ att }) => att);
    const ts = nowIso();
    const note = computeStats(
      {
        id: genId('note'),
        title,
        content: body,
        tags: [],
        aliases: parsed.aliases,
        parent_id: null,
        folder_id: folderId,
        icon: null,
        cover_url: null,
        cover_offset: null,
        comments: [],
        is_pinned: false,
        is_archived: false,
        is_trashed: false,
        is_read_only: false,
        is_journal: false,
        journal_date: null,
        direction: 'auto',
        view_mode: 'split',
        is_locked: false,
        word_goal: null,
        created_at: ts,
        updated_at: ts,
        word_count: 0,
        char_count: 0,
        reading_minutes: 1,
        todo_total: 0,
        todo_done: 0,
        attachments: noteAtIds,
        link_previews: [],
        snapshots: [],
      },
      ws.config.auto_extract_tags,
    );
    ws.notes.unshift(note);
    notesImported++;
  }
  saveWorkspace(ws);
  notifyWebUpdated();
  return {
    notes_imported: notesImported,
    folders_created: foldersCreated,
    attachments_imported: attachmentsImported,
    source_label: sourceLabel,
  };
}

function loadAttachmentStore(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(ATTACHMENTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveAttachmentStore(map: Record<string, string>): void {
  try {
    window.localStorage.setItem(ATTACHMENTS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

function loadSnippets(): Snippet[] {
  try {
    const raw = window.localStorage.getItem(SNIPPETS_KEY);
    if (raw) return JSON.parse(raw) as Snippet[];
  } catch {
    // ignore
  }
  const seed: Snippet[] = [
    {
      id: 'snip_sig',
      name: 'Signature rapide',
      keyword: ';sig',
      content: 'Cordialement,\nNote-Book · {{date}}',
      category: 'Général',
      auto_expand: true,
      usage_count: 0,
    },
  ];
  window.localStorage.setItem(SNIPPETS_KEY, JSON.stringify(seed));
  return seed;
}

function downloadBlob(filename: string, content: string | Blob, mime = 'text/plain;charset=utf-8'): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pickBrowserFile(accept: string): Promise<{ name: string; text?: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.onchange = () => {
      const f = inp.files?.[0];
      if (!f) {
        reject('Sélection annulée');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (f.type.startsWith('text/') || /\.(md|txt|html|htm|json)$/i.test(f.name)) {
          f.text()
            .then((text) => resolve({ name: f.name, text, dataUrl }))
            .catch(() => resolve({ name: f.name, dataUrl }));
        } else {
          resolve({ name: f.name, dataUrl });
        }
      };
      reader.onerror = () => reject('Lecture fichier impossible');
      reader.readAsDataURL(f);
    };
    inp.click();
  });
}

async function deriveWebAesKey(password: string, saltBytes: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  const saltCopy = new Uint8Array(saltBytes.length);
  saltCopy.set(saltBytes);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltCopy, iterations: 100_000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function encryptTextWeb(plaintext: string, password: string): Promise<{ cipher_b64: string; nonce_b64: string; salt_b64: string }> {
  if (password.length < 3) throw 'Le mot de passe doit contenir au moins 3 caractères.';
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveWebAesKey(password, salt);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, new TextEncoder().encode(plaintext));
  return {
    cipher_b64: bytesToB64(new Uint8Array(ct)),
    nonce_b64: bytesToB64(nonce),
    salt_b64: bytesToB64(salt),
  };
}

async function decryptTextWeb(note: NoteRecord, password: string): Promise<string> {
  if (!note.is_locked) return note.content;
  if (!note.cipher_b64 || !note.nonce_b64 || !note.salt_b64) throw 'Données chiffrées manquantes.';
  try {
    const key = await deriveWebAesKey(password, b64ToBytes(note.salt_b64));
    const nonce = b64ToBytes(note.nonce_b64);
    const nonceCopy = new Uint8Array(nonce.length);
    nonceCopy.set(nonce);
    const ct = b64ToBytes(note.cipher_b64);
    const ctCopy = new Uint8Array(ct.length);
    ctCopy.set(ct);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonceCopy }, key, ctCopy);
    return new TextDecoder().decode(plain);
  } catch {
    throw 'Mot de passe incorrect ou note corrompue.';
  }
}

const WEB_BUILTIN_TEMPLATES: NoteTemplate[] = [
  {
    id: 'tpl-math-physics',
    name: 'Fiche de révision Maths / Physique',
    category: 'Études & Sciences',
    description: 'Théorèmes, formules LaTeX, courbe interactive et exercices types.',
    is_builtin: true,
    content: "# Fiche de Révision — [Chapitre]\n\n#etudes/maths #sciences/fiches\n\n## Définitions & Théorèmes essentiels\n> [!IMPORTANT]\n> Énoncé exact du théorème à retenir.\n\nFormule clé : $$f(x) = \\int_{a}^{b} u(t)\\,dt$$\n\n```plot\nxmin=-3\nxmax=3\nderivative=true\nx^3 - 3*x\n```\n",
  },
  {
    id: 'tpl-lab-report',
    name: 'Compte-rendu de TP / Labo',
    category: 'Études & Sciences',
    description: 'Objectif, montage/circuit, tableau de mesures, incertitudes et conclusion.',
    is_builtin: true,
    content: "# Compte-rendu TP — [Titre]\n\n#etudes/tp #physique\n\n## 1. Objectif & Principe théorique\nDécrire le phénomène étudié.\n\n```circuit\n[V:5V] -- [R:1kΩ] -- [C:10µF] -- [GND]\n```\n\n| Essai | Grandeur X | Grandeur Y | Écart (%) |\n| --- | --- | --- | --- |\n| 1 | 1.0 | 2.4 | 1.2% |\n",
  },
  {
    id: 'tpl-sql-oracle',
    name: 'Fiche SQL & Oracle PL/SQL',
    category: 'Dev & Tech',
    description: 'Modèle relationnel ER Mermaid, requêtes SQL avancées et bloc PL/SQL.',
    is_builtin: true,
    content: "# Fiche SQL / Oracle — [Thème]\n\n#dev/sql #oracle\n\n```sql\nSELECT d.dname, COUNT(e.empno) AS nb_employes\nFROM dept d LEFT JOIN emp e ON e.deptno = d.deptno\nGROUP BY d.dname;\n```\n",
  },
  {
    id: 'tpl-calculus-study',
    name: 'Étude de fonction & Dérivées',
    category: 'Études & Sciences',
    description: "Plan complet d'analyse : domaine, limites, f', f'', variations et primitive.",
    is_builtin: true,
    content: "# Étude de la fonction — $f(x)$\n\n#etudes/analyse\n\n## 1. Domaine & Parité\n$$D_f = \\mathbb{R}$$\n\n## 2. Dérivées f'(x) & f''(x)\n*Ctrl+M → Calculatrice CAS complète → Étude complète.*\n",
  },
];

function makeSnapshot(ws: WebWorkspaceState): NotesWorkspaceSnapshot {
  const customOnly = ws.templates.filter((t) => !t.is_builtin);
  return {
    notes: ws.notes,
    folders: ws.folders,
    folder_files: (ws as unknown as { folder_files?: FolderPcFile[] }).folder_files ?? [],
    tag_metas: ws.tag_metas,
    templates: [...WEB_BUILTIN_TEMPLATES, ...customOnly],
    config: ws.config,
    data_dir: activeWebDirHandle ? `dossier-local://${activeWebDirHandle.name}` : 'navigateur://localStorage/note-book',
    external_md_mode: Boolean(activeWebDirHandle),
    recent_vaults: [],
    notion_databases: ws.notion_databases,
    synced_blocks: ws.synced_blocks,
    canvases: ws.canvases,
  };
}

const listeners = new Set<() => void>();
export function subscribeWebWorkspaceUpdated(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function notifyWebUpdated(): void {
  listeners.forEach((fn) => fn());
}

export async function runWebBackendCommand<T>(command: string, rawArgs?: object): Promise<T> {
  const args = (rawArgs ?? {}) as Record<string, any>;
  const ws = loadWorkspace();

  switch (command) {
    case 'notes_get_workspace':
      return makeSnapshot(ws) as T;

    case 'notes_search': {
      const q = (args.query ?? {}) as NotesSearchQuery;
      const text = (q.query ?? '').trim().toLowerCase();
      const hits = ws.notes.filter((n) => {
        if (q.section === 'trash') {
          if (!n.is_trashed) return false;
        } else if (q.section === 'archive') {
          if (!n.is_archived || n.is_trashed) return false;
        } else if (q.section === 'pinned') {
          if (!n.is_pinned || n.is_trashed) return false;
        } else if (q.section === 'todo') {
          if (n.is_trashed || n.todo_total === 0) return false;
        } else if (q.section === 'journal') {
          if (n.is_trashed || !n.is_journal) return false;
        } else if (q.section === 'untagged') {
          if (n.is_trashed || n.tags.length > 0) return false;
        } else if (n.is_trashed || n.is_archived) {
          return false;
        }
        if (q.tag_filter && !n.tags.some((t) => t === q.tag_filter || t.startsWith(`${q.tag_filter}/`))) {
          return false;
        }
        if (q.folder_filter === '__unfiled__' && n.folder_id) return false;
        if (q.folder_filter && q.folder_filter !== '__unfiled__' && n.folder_id !== q.folder_filter) {
          return false;
        }
        if (text) {
          return `${n.title}\n${n.content}\n${n.tags.join(' ')}`.toLowerCase().includes(text);
        }
        return true;
      });
      return hits as T;
    }

    case 'notes_create': {
      const inp = (args.input ?? {}) as CreateNoteInput;
      const ts = nowIso();
      const created = computeStats(
        {
          id: genId('note'),
          title: inp.title?.trim() || 'Nouvelle note',
          content: inp.content ?? '# Nouvelle note\n\n',
          tags: inp.tags ?? [],
          aliases: [],
          parent_id: inp.parent_id ?? null,
          folder_id: inp.folder_id ?? null,
          icon: null,
          cover_url: null,
          cover_offset: null,
          comments: [],
          is_pinned: false,
          is_archived: false,
          is_trashed: false,
          is_read_only: false,
          is_journal: Boolean(inp.is_journal),
          journal_date: inp.journal_date ?? null,
          direction: inp.direction ?? 'auto',
          view_mode: inp.view_mode ?? 'split',
          is_locked: false,
          word_goal: null,
          created_at: ts,
          updated_at: ts,
          word_count: 0,
          char_count: 0,
          reading_minutes: 1,
          todo_total: 0,
          todo_done: 0,
          attachments: [],
          link_previews: [],
          snapshots: [],
        },
        ws.config.auto_extract_tags,
      );
      ws.notes.unshift(created);
      saveWorkspace(ws);
      notifyWebUpdated();
      return created as T;
    }

    case 'notes_get_or_create_journal_today': {
      const todayIso = new Date().toISOString().slice(0, 10);
      const todayTitle = `Journal — ${todayIso}`;
      const existing = ws.notes.find(
        (n) => (n.journal_date === todayIso || n.title === todayTitle || n.title === `Journal - ${todayIso}`) && !n.is_trashed,
      );
      if (existing) return existing as T;

      const prevJournals = ws.notes
        .filter((n) => n.is_journal && !n.is_trashed && n.journal_date && n.journal_date < todayIso)
        .sort((a, b) => (b.journal_date || '').localeCompare(a.journal_date || ''));
      const latestPrev = prevJournals[0];
      const carriedTasks: string[] = [];
      const seenTasks = new Set<string>();
      if (latestPrev) {
        for (const line of latestPrev.content.split(/\r?\n/)) {
          const m = line.trim().match(/^[-*]\s+\[\s\]\s+(.+)$/);
          if (m && m[1].trim()) {
            const norm = `- [ ] ${m[1].trim()}`;
            if (!seenTasks.has(norm.toLowerCase())) {
              seenTasks.add(norm.toLowerCase());
              carriedTasks.push(norm);
            }
          }
        }
      }
      const carryoverBlock =
        carriedTasks.length > 0 && latestPrev?.journal_date
          ? `## Tâches reportées de la veille (${latestPrev.journal_date})\n${carriedTasks.join('\n')}\n\n`
          : '';
      return runWebBackendCommand<T>('notes_create', {
        input: {
          title: todayTitle,
          content: `# Journal du ${todayIso}\n\n#journal/quotidien\n\n${carryoverBlock}## Intentions du jour\n- [ ] Priorité #1\n\n## Notes & réflexions\n\n`,
          is_journal: true,
          journal_date: todayIso,
        },
      });
    }

    case 'notes_save': {
      const inp = (args.input ?? {}) as SaveNoteInput;
      const idx = ws.notes.findIndex((n) => n.id === inp.id);
      if (idx < 0) throw 'Note introuvable.';
      const cur = ws.notes[idx];
      const next = computeStats(
        {
          ...cur,
          title: inp.title.trim() || cur.title,
          content: cur.is_locked ? cur.content : inp.content,
          tags: inp.tags ?? cur.tags,
          is_pinned: inp.is_pinned ?? cur.is_pinned,
          is_archived: inp.is_archived ?? cur.is_archived,
          is_read_only: inp.is_read_only ?? cur.is_read_only,
          direction: inp.direction ?? cur.direction,
          view_mode: inp.view_mode ?? cur.view_mode,
          updated_at: nowIso(),
        },
        ws.config.auto_extract_tags,
      );
      ws.notes[idx] = next;
      saveWorkspace(ws);
      notifyWebUpdated();
      return next as T;
    }

    case 'notes_set_flags': {
      const idx = ws.notes.findIndex((n) => n.id === args.id);
      if (idx < 0) throw 'Note introuvable.';
      const cur = ws.notes[idx];
      const next = {
        ...cur,
        is_pinned: args.is_pinned ?? cur.is_pinned,
        is_archived: args.is_archived ?? cur.is_archived,
        is_trashed: args.is_trashed ?? cur.is_trashed,
        is_read_only: args.is_read_only ?? cur.is_read_only,
        updated_at: nowIso(),
      };
      ws.notes[idx] = next;
      saveWorkspace(ws);
      notifyWebUpdated();
      return next as T;
    }

    case 'notes_set_page_meta': {
      const inp = (args.input ?? {}) as PageMetaInput;
      const idx = ws.notes.findIndex((n) => n.id === inp.id);
      if (idx < 0) throw 'Note introuvable.';
      const cur = ws.notes[idx];
      const next: NoteRecord = {
        ...cur,
        parent_id: inp.clear_parent ? null : inp.parent_id !== undefined ? inp.parent_id : cur.parent_id,
        icon: inp.icon !== undefined ? inp.icon : cur.icon,
        cover_url: inp.cover_url !== undefined ? inp.cover_url : cur.cover_url,
        cover_offset: inp.cover_offset !== undefined ? inp.cover_offset : cur.cover_offset,
        comments: inp.comments !== undefined ? (inp.comments ?? []) : cur.comments,
        updated_at: nowIso(),
      };
      ws.notes[idx] = next;
      saveWorkspace(ws);
      notifyWebUpdated();
      return next as T;
    }

    case 'notes_create_folder': {
      const folder: NoteFolder = {
        id: genId('folder'),
        name: String(args.name || 'Nouveau dossier').trim() || 'Nouveau dossier',
        parent_id: args.parent_id ?? null,
        icon: String(args.icon || '📁'),
        color: String(args.color || '#64748b'),
        created_at: nowIso(),
      };
      ws.folders.push(folder);
      saveWorkspace(ws);
      notifyWebUpdated();
      return folder as T;
    }

    case 'notes_rename_folder': {
      const idx = ws.folders.findIndex((f) => f.id === args.id);
      if (idx < 0) throw 'Dossier introuvable.';
      const next: NoteFolder = {
        ...ws.folders[idx],
        name: String(args.name || ws.folders[idx].name).trim(),
        icon: args.icon !== undefined ? args.icon : ws.folders[idx].icon,
        color: args.color !== undefined ? args.color : ws.folders[idx].color,
      };
      ws.folders[idx] = next;
      saveWorkspace(ws);
      notifyWebUpdated();
      return next as T;
    }

    case 'notes_delete_folder': {
      const target = ws.folders.find((f) => f.id === args.id);
      const parentId = target?.parent_id ?? null;
      let updated = 0;
      ws.notes = ws.notes.map((n) => {
        if (n.folder_id === args.id) {
          updated++;
          return { ...n, folder_id: parentId };
        }
        return n;
      });
      ws.folders = ws.folders
        .filter((f) => f.id !== args.id)
        .map((f) => (f.parent_id === args.id ? { ...f, parent_id: parentId } : f));
      saveWorkspace(ws);
      notifyWebUpdated();
      return updated as T;
    }

    case 'notes_move_notes_to_folder': {
      const ids = new Set<string>(args.note_ids ?? []);
      let count = 0;
      ws.notes = ws.notes.map((n) => {
        if (ids.has(n.id)) {
          count++;
          return { ...n, folder_id: args.folder_id ?? null, updated_at: nowIso() };
        }
        return n;
      });
      saveWorkspace(ws);
      notifyWebUpdated();
      return count as T;
    }

    case 'notes_delete_permanently': {
      ws.notes = ws.notes.filter((n) => n.id !== args.id);
      saveWorkspace(ws);
      notifyWebUpdated();
      return undefined as T;
    }

    case 'notes_empty_trash': {
      const before = ws.notes.length;
      ws.notes = ws.notes.filter((n) => !n.is_trashed);
      saveWorkspace(ws);
      notifyWebUpdated();
      return (before - ws.notes.length) as T;
    }

    case 'notes_set_tag_meta': {
      const meta = args.meta as TagMeta;
      ws.tag_metas[meta.tag] = meta;
      saveWorkspace(ws);
      notifyWebUpdated();
      return meta as T;
    }

    case 'notes_rename_tag': {
      const oldTag = String(args.old_tag || '');
      const newTag = String(args.new_tag || '');
      let count = 0;
      if (oldTag && newTag) {
        const re = new RegExp(`#${oldTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
        ws.notes = ws.notes.map((n) => {
          if (!n.content.includes(`#${oldTag}`)) return n;
          count++;
          return computeStats({ ...n, content: n.content.replace(re, `#${newTag}`) }, ws.config.auto_extract_tags);
        });
        saveWorkspace(ws);
        notifyWebUpdated();
      }
      return count as T;
    }

    case 'notes_save_config': {
      ws.config = { ...ws.config, ...(args.config ?? {}) };
      saveWorkspace(ws);
      notifyWebUpdated();
      return ws.config as T;
    }

    case 'notes_get_backlinks': {
      const target = ws.notes.find((n) => n.id === args.note_id);
      if (!target) return [] as T;
      const needle = target.title.toLowerCase();
      const hits: BacklinkHit[] = ws.notes
        .filter((n) => !n.is_locked && n.id !== target.id && !n.is_trashed && extractWikiLinks(n.content).some((w) => w.toLowerCase() === needle))
        .map((n) => ({
          source_id: n.id,
          source_title: n.title,
          snippet: n.content.slice(0, 140),
        }));
      return hits as T;
    }

    case 'notes_lock': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      const cur = ws.notes[idx];
      if (cur.is_locked) throw 'Cette note est déjà chiffrée.';
      const enc = await encryptTextWeb(cur.content, String(args.password || ''));
      const locked: NoteRecord = {
        ...cur,
        ...enc,
        content: '',
        is_locked: true,
        updated_at: nowIso(),
      };
      ws.notes[idx] = locked;
      saveWorkspace(ws);
      notifyWebUpdated();
      return locked as T;
    }

    case 'notes_unlock': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      const cur = ws.notes[idx];
      const plaintext = await decryptTextWeb(cur, String(args.password || ''));
      if (args.permanent && cur.is_locked) {
        const unlocked = computeStats(
          {
            ...cur,
            content: plaintext,
            is_locked: false,
            cipher_b64: null,
            nonce_b64: null,
            salt_b64: null,
            updated_at: nowIso(),
          },
          ws.config.auto_extract_tags,
        );
        ws.notes[idx] = unlocked;
        saveWorkspace(ws);
        notifyWebUpdated();
        return { note: unlocked, plaintext } as T;
      }
      return { note: cur, plaintext } as T;
    }

    case 'notes_save_locked': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      const cur = ws.notes[idx];
      if (cur.is_locked) await decryptTextWeb(cur, String(args.password || ''));
      const enc = await encryptTextWeb(String(args.plaintext || ''), String(args.password || ''));
      const saved: NoteRecord = {
        ...cur,
        ...enc,
        title: String(args.title || cur.title).trim() || cur.title,
        content: '',
        is_locked: true,
        updated_at: nowIso(),
      };
      ws.notes[idx] = saved;
      saveWorkspace(ws);
      notifyWebUpdated();
      return saved as T;
    }

    case 'notes_add_attachment_data_url': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      const attId = genId('att');
      const name = String(args.name || 'croquis.png');
      const dataUrl = String(args.data_url || '');
      const kind: NoteAttachment['kind'] = args.sketch_strokes_json
        ? 'sketch'
        : name.toLowerCase().endsWith('.pdf')
        ? 'pdf'
        : dataUrl.startsWith('data:image/')
        ? 'image'
        : dataUrl.startsWith('data:video/')
        ? 'video'
        : 'file';
      const att: NoteAttachment = {
        id: attId,
        name,
        rel_path: dataUrl,
        mime: dataUrl.slice(5).split(';')[0] || 'application/octet-stream',
        kind,
        size_bytes: Math.round(dataUrl.length * 0.75),
        created_at: nowIso(),
        sketch_strokes_json: args.sketch_strokes_json ?? null,
        ocr_text: '',
      };
      const store = loadAttachmentStore();
      store[attId] = dataUrl;
      saveAttachmentStore(store);
      ws.notes[idx] = {
        ...ws.notes[idx],
        attachments: [...ws.notes[idx].attachments, att],
        updated_at: nowIso(),
      };
      saveWorkspace(ws);
      notifyWebUpdated();
      return { note: ws.notes[idx], attachment: att } as T;
    }

    case 'notes_add_attachment_file': {
      const picked = await pickBrowserFile('*/*');
      return runWebBackendCommand<T>('notes_add_attachment_data_url', {
        note_id: args.note_id,
        name: picked.name,
        data_url: picked.dataUrl,
      });
    }

    case 'notes_update_attachment_image': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      const store = loadAttachmentStore();
      store[String(args.attachment_id)] = String(args.data_url || '');
      saveAttachmentStore(store);
      let updatedAtt: NoteAttachment | undefined;
      ws.notes[idx] = {
        ...ws.notes[idx],
        attachments: ws.notes[idx].attachments.map((a) => {
          if (a.id !== args.attachment_id) return a;
          updatedAtt = {
            ...a,
            rel_path: String(args.data_url || ''),
            sketch_strokes_json: args.sketch_strokes_json ?? a.sketch_strokes_json,
          };
          return updatedAtt;
        }),
        updated_at: nowIso(),
      };
      saveWorkspace(ws);
      notifyWebUpdated();
      return { note: ws.notes[idx], attachment: updatedAtt } as T;
    }

    case 'notes_read_attachment_data_url': {
      const store = loadAttachmentStore();
      if (store[String(args.attachment_id)]) return store[String(args.attachment_id)] as T;
      const note = ws.notes.find((n) => n.id === args.note_id);
      const att = note?.attachments.find((a) => a.id === args.attachment_id);
      return (att?.rel_path ?? '') as T;
    }

    case 'notes_remove_attachment': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      const store = loadAttachmentStore();
      delete store[String(args.attachment_id)];
      saveAttachmentStore(store);
      ws.notes[idx] = {
        ...ws.notes[idx],
        attachments: ws.notes[idx].attachments.filter((a) => a.id !== args.attachment_id),
        updated_at: nowIso(),
      };
      saveWorkspace(ws);
      notifyWebUpdated();
      return ws.notes[idx] as T;
    }

    case 'notes_run_attachment_ocr': {
      const note = ws.notes.find((n) => n.id === args.note_id);
      if (!note) throw 'Note introuvable.';
      return { note, ocr_text: 'OCR natif disponible dans la version Desktop Tauri.' } as T;
    }

    case 'notes_scan_wia_attachment':
      throw 'Le scanner physique WIA nécessite la version Desktop Windows. Importez une image ou utilisez la webcam.';

    case 'notes_import_file': {
      const picked = await pickBrowserFile('.md,.txt,.html,.htm,.json');
      const title = picked.name.replace(/\.[^.]+$/, '') || 'Note importée';
      return runWebBackendCommand<T>('notes_create', {
        input: { title, content: picked.text ?? `# ${title}\n` },
      });
    }

    case 'notes_export_file': {
      const note = ws.notes.find((n) => n.id === args.note_id);
      if (!note) throw 'Note introuvable.';
      const fmt = String(args.format || 'markdown').toLowerCase();
      const body = String(args.plaintext_override ?? note.content);
      const safeTitle = (note.title || 'note').replace(/[^a-zA-Z0-9_-]+/g, '_');
      if (fmt === 'pdf' || fmt === 'pdf_normal' || fmt === 'pdf_interactive') {
        window.print();
        return `${safeTitle}.pdf (impression navigateur)` as T;
      }
      const ext = fmt === 'html' ? 'html' : fmt === 'text' ? 'txt' : fmt === 'rtf' ? 'rtf' : 'md';
      const payload =
        ext === 'html'
          ? `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${note.title}</title></head><body><pre style="font-family:sans-serif;white-space:pre-wrap">${body.replace(/</g, '&lt;')}</pre></body></html>`
          : body;
      downloadBlob(`${safeTitle}.${ext}`, payload);
      return `${safeTitle}.${ext}` as T;
    }

    case 'notes_save_jpg_export': {
      const safeTitle = String(args.title || 'note').replace(/[^a-zA-Z0-9_-]+/g, '_');
      const bytes = b64ToBytes(String(args.data_url || '').split(',')[1] || '');
      const bytesCopy = new Uint8Array(bytes.length);
      bytesCopy.set(bytes);
      downloadBlob(`${safeTitle}.jpg`, new Blob([bytesCopy], { type: 'image/jpeg' }));
      return `${safeTitle}.jpg` as T;
    }

    case 'notes_backup_workspace_zip': {
      const fname = `NoteBook_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      downloadBlob(fname, JSON.stringify(ws, null, 2), 'application/json;charset=utf-8');
      return fname as T;
    }

    case 'notes_export_wiki_book': {
      const md = ws.notes
        .filter((n) => !n.is_trashed && !n.is_locked)
        .map((n) => `# ${n.title}\n\n${n.content}`)
        .join('\n\n---\n\n');
      const fname = `NoteBook_Wiki_${new Date().toISOString().slice(0, 10)}.html`;
      downloadBlob(
        fname,
        `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Note-Book Wiki</title></head><body><pre style="font-family:sans-serif;white-space:pre-wrap">${md.replace(/</g, '&lt;')}</pre></body></html>`,
        'text/html;charset=utf-8',
      );
      return fname as T;
    }

    case 'notes_export_folder_booklet': {
      const p = (args ?? {}) as { title?: string; markdown?: string };
      const title = String(p.title || 'Livret');
      const md = String(p.markdown || '');
      const fname = `${title.replace(/[^\p{L}\p{N}_-]+/gu, '_')}_Livret.html`;
      downloadBlob(
        fname,
        `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${title.replace(/</g, '&lt;')}</title></head><body><pre style="font-family:sans-serif;white-space:pre-wrap">${md.replace(/</g, '&lt;')}</pre></body></html>`,
        'text/html;charset=utf-8',
      );
      return fname as T;
    }

    case 'notes_open_detached_window': {
      const idParam = args.note_id ? `&id=${encodeURIComponent(String(args.note_id))}` : '';
      window.open(`${window.location.pathname}?mode=notes_studio${idParam}`, '_blank', 'noopener');
      return 'web_tab' as T;
    }

    case 'notes_save_snapshot': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      const cur = ws.notes[idx];
      const rev = {
        id: genId('rev'),
        created_at: nowIso(),
        label: String(args.label || 'Instantané'),
        title: cur.title,
        content: cur.content,
        word_count: cur.word_count,
      };
      ws.notes[idx] = { ...cur, snapshots: [rev, ...(cur.snapshots ?? [])].slice(0, 20) };
      saveWorkspace(ws);
      notifyWebUpdated();
      return ws.notes[idx] as T;
    }

    case 'notes_restore_revision': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      const cur = ws.notes[idx];
      const rev = (cur.snapshots ?? []).find((r) => r.id === args.revision_id);
      if (!rev) throw 'Révision introuvable.';
      ws.notes[idx] = computeStats(
        { ...cur, title: rev.title, content: rev.content, updated_at: nowIso() },
        ws.config.auto_extract_tags,
      );
      saveWorkspace(ws);
      notifyWebUpdated();
      return ws.notes[idx] as T;
    }

    case 'notes_set_word_goal': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      ws.notes[idx] = { ...ws.notes[idx], word_goal: args.goal ?? null };
      saveWorkspace(ws);
      notifyWebUpdated();
      return ws.notes[idx] as T;
    }

    case 'notes_duplicate': {
      const orig = ws.notes.find((n) => n.id === args.note_id);
      if (!orig) throw 'Note introuvable.';
      return runWebBackendCommand<T>('notes_create', {
        input: {
          title: `${orig.title} (Copie)`,
          content: orig.content,
          folder_id: orig.folder_id,
          direction: orig.direction,
        },
      });
    }

    case 'notes_merge': {
      const ids: string[] = args.source_ids ?? [];
      const parts = ws.notes.filter((n) => ids.includes(n.id));
      return runWebBackendCommand<T>('notes_create', {
        input: {
          title: String(args.new_title || 'Note fusionnée'),
          content: parts.map((p) => `# ${p.title}\n\n${p.content}`).join('\n\n---\n\n'),
        },
      });
    }

    case 'notes_toggle_task_line': {
      const idx = ws.notes.findIndex((n) => n.id === args.note_id);
      if (idx < 0) throw 'Note introuvable.';
      const lines = ws.notes[idx].content.split('\n');
      const li = Number(args.line_index);
      if (lines[li]) {
        if (lines[li].includes('[ ]')) lines[li] = lines[li].replace('[ ]', '[x]');
        else if (lines[li].includes('[x]') || lines[li].includes('[X]')) lines[li] = lines[li].replace(/\[[xX]\]/, '[ ]');
      }
      ws.notes[idx] = computeStats(
        { ...ws.notes[idx], content: lines.join('\n'), updated_at: nowIso() },
        ws.config.auto_extract_tags,
      );
      saveWorkspace(ws);
      notifyWebUpdated();
      return ws.notes[idx] as T;
    }

    case 'notes_save_template': {
      const tpl: NoteTemplate = {
        id: genId('tpl'),
        name: String(args.name || 'Modèle'),
        category: String(args.category || 'Général'),
        description: String(args.description || ''),
        content: String(args.content || ''),
        is_builtin: false,
      };
      ws.templates.push(tpl);
      saveWorkspace(ws);
      notifyWebUpdated();
      return tpl as T;
    }

    case 'notes_delete_template': {
      ws.templates = ws.templates.filter((t) => t.id !== args.id);
      saveWorkspace(ws);
      notifyWebUpdated();
      return undefined as T;
    }

    case 'notes_save_notion_databases': {
      ws.notion_databases = Array.isArray(args.databases) ? args.databases : [];
      saveWorkspace(ws);
      notifyWebUpdated();
      return undefined as T;
    }

    case 'notes_save_synced_block': {
      const rec: SyncedBlockRecord = {
        id: String(args.id),
        title: String(args.title || 'Bloc synchronisé'),
        content: String(args.content || ''),
        updated_at: nowIso(),
      };
      ws.synced_blocks[rec.id] = rec;
      saveWorkspace(ws);
      notifyWebUpdated();
      return rec as T;
    }

    case 'notes_save_canvases': {
      ws.canvases = Array.isArray(args.canvases) ? args.canvases : [];
      saveWorkspace(ws);
      notifyWebUpdated();
      return undefined as T;
    }

    case 'notes_send_desktop_notification': {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(String(args.title || 'Note-Book'), { body: String(args.body || '') });
      }
      return undefined as T;
    }

    case 'notes_open_vault_folder': {
      const showPicker = (window as unknown as { showDirectoryPicker?: (opts?: unknown) => Promise<any> }).showDirectoryPicker;
      if (!showPicker) {
        throw 'Votre navigateur ne supporte pas showDirectoryPicker (utilisez Chrome/Edge ou l’app Desktop pour ouvrir un vrai dossier .md, ou utilisez « Importer un Dossier complet »).';
      }
      const dirHandle = await showPicker({ mode: 'readwrite' });
      activeWebDirHandle = dirHandle;
      webDiskPathMap.clear();
      const entries: RawVaultEntry[] = [];
      await scanWebDirHandle(dirHandle, dirHandle, [], entries);
      ws.notes = [];
      ws.folders = [];
      const rep = ingestBulkEntriesWeb(ws, entries, dirHandle.name || 'dossier');
      return {
        vault_dir: `dossier-local://${dirHandle.name}`,
        external_md_mode: true,
        notes_count: ws.notes.length,
        folders_count: ws.folders.length,
        imported_from_disk: rep.notes_imported,
      } satisfies VaultSwitchReport as T;
    }

    case 'notes_reset_default_vault': {
      activeWebDirHandle = null;
      webDiskPathMap.clear();
      notifyWebUpdated();
      return {
        vault_dir: 'navigateur://localStorage/note-book',
        external_md_mode: false,
        notes_count: ws.notes.length,
        folders_count: ws.folders.length,
        imported_from_disk: 0,
      } satisfies VaultSwitchReport as T;
    }

    case 'notes_reload_vault_from_disk': {
      if (!activeWebDirHandle) return 0 as T;
      const entries: RawVaultEntry[] = [];
      await scanWebDirHandle(activeWebDirHandle, activeWebDirHandle, [], entries);
      ws.notes = [];
      ws.folders = [];
      const rep = ingestBulkEntriesWeb(ws, entries, activeWebDirHandle.name || 'dossier');
      return rep.notes_imported as T;
    }

    case 'notes_import_vault_bulk': {
      const mode = String(args.mode || 'folder').toLowerCase();
      const wrapper = typeof args.folder_name === 'string' && args.folder_name.trim() ? args.folder_name.trim() : null;
      const picked = mode === 'zip' ? await pickBrowserZipEntries() : await pickBrowserDirectoryFiles();
      const adjusted = wrapper
        ? picked.entries.map((e) => ({
            ...e,
            segments: [wrapper, ...(e.segments.length > 1 ? e.segments.slice(1) : e.segments)],
          }))
        : picked.entries;
      return ingestBulkEntriesWeb(ws, adjusted, picked.rootName) as T;
    }

    case 'notes_get_sync_config':
      return loadWebSyncConfig() as T;

    case 'notes_save_sync_config':
      return saveWebSyncConfig((args.config ?? DEFAULT_WEB_SYNC_CONFIG) as VaultSyncConfig) as T;

    case 'notes_sync_git_status': {
      const cfg = loadWebSyncConfig();
      return {
        git_available: false,
        is_repo: false,
        repo_dir: 'navigateur://localStorage',
        branch: cfg.git_branch || 'main',
        remote_url: cfg.git_remote_url || '',
        changed_files: 0,
      } satisfies GitSyncStatus as T;
    }

    case 'notes_sync_git_run':
      throw 'La synchronisation CLI Git nécessite la version Desktop Tauri (ou ouvrez un dossier local et lancez git).';

    case 'notes_sync_webdav_push': {
      const cfg = args.config ? saveWebSyncConfig(args.config as VaultSyncConfig) : loadWebSyncConfig();
      const base = cfg.webdav_url.trim().replace(/\/+$/, '');
      if (!base) throw 'Configurez une URL WebDAV valide.';
      const headers: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8' };
      if (cfg.webdav_username.trim()) {
        headers.Authorization = `Basic ${btoa(`${cfg.webdav_username.trim()}:${cfg.webdav_password}`)}`;
      }
      const res = await fetch(`${base}/notebook_vault.json`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(ws, null, 2),
      });
      if (!res.ok) throw `WebDAV Push refusé (${res.status} ${res.statusText})`;
      const ts = nowIso();
      const msg = 'WebDAV Push navigateur réussi (notebook_vault.json)';
      saveWebSyncConfig({ ...cfg, last_sync_at: ts, last_sync_status: msg });
      return { ok: true, provider: 'webdav', message: msg, details: base, synced_at: ts } satisfies SyncOperationResult as T;
    }

    case 'notes_sync_webdav_pull': {
      const cfg = args.config ? saveWebSyncConfig(args.config as VaultSyncConfig) : loadWebSyncConfig();
      const base = cfg.webdav_url.trim().replace(/\/+$/, '');
      if (!base) throw 'Configurez une URL WebDAV valide.';
      const headers: Record<string, string> = {};
      if (cfg.webdav_username.trim()) {
        headers.Authorization = `Basic ${btoa(`${cfg.webdav_username.trim()}:${cfg.webdav_password}`)}`;
      }
      const res = await fetch(`${base}/notebook_vault.json`, { method: 'GET', headers });
      if (!res.ok) throw `WebDAV Pull impossible (${res.status} ${res.statusText})`;
      const remote = (await res.json()) as Partial<WebWorkspaceState>;
      let added = 0;
      let updated = 0;
      for (const rn of remote.notes ?? []) {
        const localIdx = ws.notes.findIndex((ln) => ln.id === rn.id);
        if (localIdx >= 0) {
          if (rn.updated_at > ws.notes[localIdx].updated_at) {
            ws.notes[localIdx] = computeStats(rn, ws.config.auto_extract_tags);
            updated++;
          }
        } else {
          ws.notes.push(computeStats(rn, ws.config.auto_extract_tags));
          added++;
        }
      }
      saveWorkspace(ws);
      notifyWebUpdated();
      const ts = nowIso();
      const msg = `WebDAV Pull OK (${added} ajoutée(s), ${updated} mise(s) à jour)`;
      saveWebSyncConfig({ ...cfg, last_sync_at: ts, last_sync_status: msg });
      return { ok: true, provider: 'webdav', message: msg, details: base, synced_at: ts } satisfies SyncOperationResult as T;
    }

    case 'notes_publish_github_gist': {
      const cfg = loadWebSyncConfig();
      const token = String(args.token || cfg.github_token || '').trim();
      if (!token) throw 'Renseignez un GitHub Personal Access Token (portée `gist`).';
      const targetNotes = args.note_id
        ? ws.notes.filter((n) => n.id === args.note_id)
        : ws.notes.filter((n) => !n.is_trashed && !n.is_locked).slice(0, 40);
      if (targetNotes.length === 0) throw 'Aucune note disponible à publier.';
      const files: Record<string, { content: string }> = {};
      for (const n of targetNotes) {
        files[`${sanitizeFsName(n.title)}.md`] = { content: n.content };
      }
      const res = await fetch('https://api.github.com/gists', {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          description: String(args.description || `Note-Book (${targetNotes.length} note(s))`),
          public: Boolean(args.is_public ?? cfg.gist_public),
          files,
        }),
      });
      if (!res.ok) throw `GitHub Gist HTTP ${res.status}`;
      const json = (await res.json()) as { id: string; html_url: string };
      saveWebSyncConfig({ ...cfg, github_token: token, last_sync_at: nowIso(), last_sync_status: `Gist : ${json.html_url}` });
      return {
        id: json.id,
        html_url: json.html_url,
        files_count: targetNotes.length,
        is_public: Boolean(args.is_public ?? cfg.gist_public),
      } satisfies GistPublishResult as T;
    }

    case 'list_snippets':
      return loadSnippets() as T;

    case 'save_snippet': {
      const list = loadSnippets();
      const s = args.snippet as Snippet;
      const idx = list.findIndex((x) => x.id === s.id);
      const next = idx >= 0 ? list.map((x, i) => (i === idx ? s : x)) : [...list, { ...s, id: s.id || genId('snip') }];
      window.localStorage.setItem(SNIPPETS_KEY, JSON.stringify(next));
      return next as T;
    }

    case 'delete_snippet': {
      const next = loadSnippets().filter((s) => s.id !== args.id);
      window.localStorage.setItem(SNIPPETS_KEY, JSON.stringify(next));
      return next as T;
    }

    case 'get_text_expander_config':
      return {
        enabled: true,
        trigger_mode: 'instant',
        char_delay_ms: 4,
        backspace_delay_ms: 4,
        paste_mode: 'auto',
        form_opacity: 94,
      } satisfies TextExpanderConfig as T;

    case 'expand_snippet_for_editor': {
      const s = loadSnippets().find((x) => x.id === args.id);
      if (!s) throw 'Raccourci introuvable.';
      const pendingFields = extractSnippetFormFields(s.content);
      const hasFormValues = args.form_values && typeof args.form_values === 'object';
      if (pendingFields.length > 0 && !hasFormValues) {
        return {
          snippet_name: s.name,
          expanded: s.content,
          raw_content: s.content,
          pending_fields: pendingFields,
        } as T;
      }
      let clip = '';
      if (/\{\{\s*(clipboard|clip_trim|clip_upper|clip_lower)\s*\}\}/i.test(s.content) && navigator.clipboard?.readText) {
        clip = await navigator.clipboard.readText().catch(() => '');
      }
      const expanded = expandSnippetTemplate(
        s.content,
        hasFormValues ? (args.form_values as Record<string, string>) : null,
        clip,
      );
      return {
        snippet_name: s.name,
        expanded,
        raw_content: s.content,
        pending_fields: [] as SnippetFormField[],
      } as T;
    }

    case 'copy_text_to_clipboard': {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(args.text ?? '')).catch(() => {});
      }
      return undefined as T;
    }

    case 'whisper_get_status':
      return { engine_available: false, downloaded_models: [], active_model: '' } as T;

    case 'whisper_start_dictation':
    case 'whisper_download_engine':
    case 'whisper_download_model':
    case 'whisper_transcribe_wav_b64':
      throw 'La dictée locale Whisper nécessite la version Desktop Tauri.';

    case 'whisper_stop_and_transcribe':
      return { text: '', duration_ms: 0 } as T;

    case 'notes_list_mounted_folders':
      return browserMountedFolders.map((m) => m.tree) as T;

    case 'notes_mount_external_folder': {
      const picked = await pickBrowserDirectoryFiles();
      const entry = buildMountedTreeFromEntries(genId('mnt'), picked.rootName, picked.entries);
      browserMountedFolders.push(entry);
      notifyWebUpdated();
      return browserMountedFolders.map((m) => m.tree) as T;
    }

    case 'notes_unmount_external_folder': {
      const idx = browserMountedFolders.findIndex((m) => m.tree.id === args.folder_id);
      if (idx >= 0) browserMountedFolders.splice(idx, 1);
      notifyWebUpdated();
      return browserMountedFolders.map((m) => m.tree) as T;
    }

    case 'notes_read_external_doc': {
      const targetPath = String(args.path || '');
      const single = browserMountedFiles.find((f) => f.item.path === targetPath);
      if (single) {
        return (await decodeExternalDocWeb(targetPath, single.bytes)) as T;
      }
      for (const m of browserMountedFolders) {
        const bytes = m.filesByPath.get(targetPath);
        if (bytes) {
          return (await decodeExternalDocWeb(targetPath, bytes)) as T;
        }
      }
      throw 'Fichier introuvable dans les dossiers/fichiers montés du navigateur.';
    }

    case 'notes_save_external_text_file': {
      const targetPath = String(args.path || '');
      const bytes = new TextEncoder().encode(String(args.content ?? ''));
      const single = browserMountedFiles.find((f) => f.item.path === targetPath);
      if (single) {
        single.bytes = bytes;
        return undefined as T;
      }
      for (const m of browserMountedFolders) {
        if (m.filesByPath.has(targetPath)) {
          m.filesByPath.set(targetPath, bytes);
          return undefined as T;
        }
      }
      throw 'Fichier introuvable.';
    }

    case 'notes_list_mounted_files':
      return browserMountedFiles.map((f) => f.item) as T;

    case 'notes_search_external_docs': {
      const q = String(args.query || '').trim().toLowerCase();
      if (q.length < 2) return [] as T;
      const out: Array<{ path: string; name: string; ext: string; kind: string; page_or_section: number; snippet: string }> = [];
      for (const f of browserMountedFiles) {
        if (f.item.name.toLowerCase().includes(q)) {
          out.push({ path: f.item.path, name: f.item.name, ext: f.item.ext, kind: String(f.item.kind), page_or_section: 1, snippet: `Fichier monté : ${f.item.name}` });
        }
      }
      for (const m of browserMountedFolders) {
        for (const [p, bytes] of m.filesByPath.entries()) {
          const fname = p.split('/').pop() || p;
          const ext = fname.split('.').pop()?.toLowerCase() || '';
          if (fname.toLowerCase().includes(q)) {
            out.push({ path: p, name: fname, ext, kind: classifyBrowserFileKind(ext), page_or_section: 1, snippet: `Fichier : ${fname}` });
          } else if (['md', 'txt', 'ts', 'tsx', 'js', 'py', 'sql', 'json', 'csv'].includes(ext) && bytes.length < 512 * 1024) {
            const txt = new TextDecoder().decode(bytes);
            const idx = txt.toLowerCase().indexOf(q);
            if (idx >= 0) {
              out.push({
                path: p,
                name: fname,
                ext,
                kind: classifyBrowserFileKind(ext),
                page_or_section: 1,
                snippet: txt.slice(Math.max(0, idx - 25), idx + 70).replace(/\s+/g, ' '),
              });
            }
          }
        }
      }
      return out.slice(0, 20) as T;
    }

    case 'notes_mount_external_files': {
      const picked = await pickBrowserSingleOrMultiFiles();
      for (const pf of picked) {
        const vPath = `web-file://${genId('wf')}/${pf.name}`;
        browserMountedFiles.push({
          item: {
            name: pf.name,
            path: vPath,
            ext: pf.ext,
            kind: classifyBrowserFileKind(pf.ext),
            size_bytes: pf.bytes.length,
          },
          bytes: pf.bytes,
        });
      }
      notifyWebUpdated();
      return browserMountedFiles.map((f) => f.item) as T;
    }

    case 'notes_unmount_external_file': {
      const targetPath = String(args.path || '');
      const idx = browserMountedFiles.findIndex((f) => f.item.path === targetPath);
      if (idx >= 0) browserMountedFiles.splice(idx, 1);
      notifyWebUpdated();
      return browserMountedFiles.map((f) => f.item) as T;
    }

    case 'notes_add_pc_files_to_folder': {
      const folderId = args.folder_id ? String(args.folder_id) : null;
      const picked = await pickBrowserSingleOrMultiFiles();
      const wsAny = ws as unknown as { folder_files?: FolderPcFile[] };
      const curList: FolderPcFile[] = Array.isArray(wsAny.folder_files) ? [...wsAny.folder_files] : [];
      for (const pf of picked) {
        const vPath = `web-file://${genId('wf')}/${pf.name}`;
        browserMountedFiles.push({
          item: {
            name: pf.name,
            path: vPath,
            ext: pf.ext,
            kind: classifyBrowserFileKind(pf.ext),
            size_bytes: pf.bytes.length,
          },
          bytes: pf.bytes,
        });
        curList.push({
          id: genId('pf'),
          folder_id: folderId && folderId !== '__unfiled__' ? folderId : null,
          name: pf.name,
          path: vPath,
          ext: pf.ext,
          kind: classifyBrowserFileKind(pf.ext),
          size_bytes: pf.bytes.length,
          added_at: new Date().toISOString(),
        });
      }
      wsAny.folder_files = curList;
      saveWorkspace(ws);
      notifyWebUpdated();
      return curList as T;
    }

    case 'notes_add_pc_file_data_url_to_folder': {
      const folderId = args.folder_id ? String(args.folder_id) : null;
      const filename = String(args.filename || 'fichier');
      const dataUrl = String(args.data_url || '');
      const b64 = dataUrl.split(',')[1] ?? '';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      const ext = (filename.split('.').pop() || '').toLowerCase();
      const vPath = `web-file://${genId('wf')}/${filename}`;
      browserMountedFiles.push({
        item: {
          name: filename,
          path: vPath,
          ext,
          kind: classifyBrowserFileKind(ext),
          size_bytes: bytes.length,
        },
        bytes,
      });
      const wsAny = ws as unknown as { folder_files?: FolderPcFile[] };
      const curList: FolderPcFile[] = Array.isArray(wsAny.folder_files) ? [...wsAny.folder_files] : [];
      curList.push({
        id: genId('pf'),
        folder_id: folderId && folderId !== '__unfiled__' ? folderId : null,
        name: filename,
        path: vPath,
        ext,
        kind: classifyBrowserFileKind(ext),
        size_bytes: bytes.length,
        added_at: new Date().toISOString(),
      });
      wsAny.folder_files = curList;
      saveWorkspace(ws);
      notifyWebUpdated();
      return curList as T;
    }

    case 'notes_move_pc_file_to_folder': {
      const fileId = String(args.file_id || '');
      const folderId = args.folder_id ? String(args.folder_id) : null;
      const wsAny = ws as unknown as { folder_files?: FolderPcFile[] };
      const curList: FolderPcFile[] = (Array.isArray(wsAny.folder_files) ? wsAny.folder_files : []).map((pf) =>
        pf.id === fileId
          ? { ...pf, folder_id: folderId && folderId !== '__unfiled__' ? folderId : null }
          : pf,
      );
      wsAny.folder_files = curList;
      saveWorkspace(ws);
      notifyWebUpdated();
      return curList as T;
    }

    case 'notes_remove_pc_file_from_folder': {
      const fileId = String(args.file_id || '');
      const wsAny = ws as unknown as { folder_files?: FolderPcFile[] };
      const curList: FolderPcFile[] = (Array.isArray(wsAny.folder_files) ? wsAny.folder_files : []).filter(
        (pf) => pf.id !== fileId,
      );
      wsAny.folder_files = curList;
      saveWorkspace(ws);
      notifyWebUpdated();
      return curList as T;
    }

    case 'notes_read_external_raw_b64': {
      const targetPath = String(args.path || '');
      let raw: Uint8Array | undefined = browserMountedFiles.find((f) => f.item.path === targetPath)?.bytes;
      if (!raw) {
        for (const m of browserMountedFolders) {
          raw = m.filesByPath.get(targetPath);
          if (raw) break;
        }
      }
      if (!raw) throw 'Fichier introuvable dans le navigateur.';
      let bin = '';
      for (let i = 0; i < raw.length; i += 0x8000) {
        bin += String.fromCharCode(...raw.subarray(i, i + 0x8000));
      }
      return btoa(bin) as T;
    }

    case 'notes_render_office_to_pdf':
      throw 'La conversion Office -> PDF nécessite la version Desktop Tauri.';

    case 'notes_check_github_update': {
      const current = '1.0.0';
      const resp = await fetch('https://api.github.com/repos/papaabdoulayediallo2-dev/note-book/releases/latest', {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (resp.status === 404) {
        return {
          current_version: current,
          latest_version: current,
          update_available: false,
          release_name: 'Aucune release publiée',
          release_notes: '',
          html_url: 'https://github.com/papaabdoulayediallo2-dev/note-book/releases',
          published_at: '',
          download_url: null,
          asset_name: null,
          asset_size: null,
        } satisfies GithubUpdateCheckResult as T;
      }
      if (!resp.ok) throw `GitHub Releases HTTP ${resp.status}`;
      const rel = (await resp.json()) as {
        tag_name: string;
        name?: string;
        body?: string;
        html_url: string;
        published_at?: string;
        assets?: Array<{ name: string; browser_download_url: string; size?: number }>;
      };
      const latest = (rel.tag_name || '').replace(/^v/i, '');
      const parseTuple = (v: string) =>
        v.split('-')[0].split('+')[0].split('.').map((x) => parseInt(x, 10) || 0);
      const a = parseTuple(current);
      const b = parseTuple(latest);
      let isNewer = false;
      for (let i = 0; i < 3; i++) {
        if ((b[i] ?? 0) !== (a[i] ?? 0)) {
          isNewer = (b[i] ?? 0) > (a[i] ?? 0);
          break;
        }
      }
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
      const targetExt = ua.includes('mac') ? '.dmg' : ua.includes('linux') ? '.appimage' : '.exe';
      const best = (rel.assets ?? []).find((x) => x.name.toLowerCase().endsWith(targetExt)) ?? rel.assets?.[0];
      return {
        current_version: current,
        latest_version: latest || current,
        update_available: isNewer,
        release_name: rel.name || rel.tag_name,
        release_notes: rel.body || '',
        html_url: rel.html_url,
        published_at: rel.published_at || '',
        download_url: best?.browser_download_url ?? null,
        asset_name: best?.name ?? null,
        asset_size: best?.size ?? null,
      } satisfies GithubUpdateCheckResult as T;
    }

    case 'notes_download_and_install_update': {
      const url = String(args.download_url || '');
      if (url && typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer');
      return url as T;
    }

    case 'notes_get_office_engine_status':
      return {
        available: false,
        engine_kind: 'none',
        engine_label: 'Mode Web (moteur autonome disponible sur Desktop)',
        managed_installed: false,
        managed_version: '',
        managed_path: '',
        downloading: false,
        progress_pct: 0,
        stage: 'idle',
        error: null,
      } as T;

    case 'notes_install_office_engine':
      throw new Error('Le téléchargement du moteur LibreOffice autonome nécessite l’application Desktop Note-Book.');

    case 'notes_remove_office_engine':
      return {
        available: false,
        engine_kind: 'none',
        engine_label: '',
        managed_installed: false,
        managed_version: '',
        managed_path: '',
        downloading: false,
        progress_pct: 0,
        stage: 'idle',
        error: null,
      } as T;

    case 'open_file_in_os':
    case 'reveal_in_explorer':
    case 'notes_fetch_link_preview':
    default:
      return undefined as T;
  }
}
