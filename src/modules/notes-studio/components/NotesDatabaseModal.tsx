import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BarChart3,
  Calendar,
  Database,
  Download,
  FileSpreadsheet,
  Filter,
  GanttChart,
  Kanban,
  LayoutGrid,
  Link2,
  List,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Table2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { isTauriRuntime } from '@api/client';
import { notesApi } from '../api';
import type { NoteRecord } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import {
  applyDbAutomationsOnRowChange,
  createStarterDatabases,
  DB_PROPERTY_TYPE_LABELS,
  formatCellText,
  queryDbRows,
  syncBidirectionalRelation,
  type DbAutomationRule,
  type DbFilterGroup,
  type DbFilterOp,
  type DbPropertyDef,
  type DbPropertyType,
  type DbRow,
  type DbSavedView,
  type DbViewKind,
  type NotionDatabase,
} from '../utils/relationalDbEngine';
import { parseNoteProperties, setNoteProperty } from '../utils/wikiFeatures';
import { DbViewsRenderer } from './DbViewsRenderer';

interface NotesDatabaseModalProps {
  notes: NoteRecord[];
  databases?: NotionDatabase[];
  theme: NotesThemePreset;
  onSaveDatabases?: (next: NotionDatabase[]) => Promise<void>;
  onInsertLinkedView?: (snippet: string) => void;
  onNotify?: (msg: string) => void;
  onSelectNote: (note: NoteRecord) => void;
  onUpdateNoteContent: (note: NoteRecord, nextContent: string) => Promise<void>;
  onCreateNoteWithProp: (status: string) => Promise<void>;
  onClose: () => void;
}

const VIEW_KIND_OPTIONS: Array<{ kind: DbViewKind; label: string; icon: React.ReactNode }> = [
  { kind: 'table', label: 'Tableau', icon: <Table2 className="w-3.5 h-3.5" /> },
  { kind: 'kanban', label: 'Kanban', icon: <Kanban className="w-3.5 h-3.5" /> },
  { kind: 'calendar', label: 'Calendrier', icon: <Calendar className="w-3.5 h-3.5" /> },
  { kind: 'timeline', label: 'Timeline / Gantt', icon: <GanttChart className="w-3.5 h-3.5" /> },
  { kind: 'gallery', label: 'Galerie', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { kind: 'list', label: 'Liste', icon: <List className="w-3.5 h-3.5" /> },
  { kind: 'chart', label: 'Graphiques', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { kind: 'form', label: 'Formulaire', icon: <Sparkles className="w-3.5 h-3.5" /> },
];

function parseDelimitedSpreadsheetText(raw: string): string[][] {
  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const sample = lines[0];
  const sep = sample.includes('\t') ? '\t' : sample.includes(';') ? ';' : ',';

  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  return lines.map(parseLine);
}

function buildDatabaseFromSheet(sheetName: string, rows: string[][]): NotionDatabase | null {
  if (rows.length === 0) return null;
  const header = rows[0].map((h, idx) => h.trim() || `Colonne ${idx + 1}`);
  const dataRows = rows.slice(1).filter((r) => r.some((c) => c.trim() !== ''));
  const now = new Date().toISOString();

  const properties: DbPropertyDef[] = header.map((name, cIdx) => {
    const vals = dataRows.map((r) => (r[cIdx] ?? '').trim()).filter(Boolean);
    const id = `p_${cIdx}_${Date.now().toString(36).slice(-3)}`;
    if (cIdx > 0 && vals.length > 0 && vals.every((v) => /^-?\d+(?:[.,]\d+)?$/.test(v))) {
      return { id, name, type: 'number', summaryAgg: 'sum' };
    }
    if (vals.length > 0 && vals.every((v) => /^(true|false|oui|non|yes|no|✓|0|1)$/i.test(v))) {
      return { id, name, type: 'checkbox', summaryAgg: 'pct_checked' };
    }
    if (vals.length > 0 && vals.every((v) => /^\d{4}-\d{2}-\d{2}/.test(v))) {
      return { id, name, type: 'date' };
    }
    const uniq = Array.from(new Set(vals));
    if (cIdx > 0 && uniq.length >= 2 && uniq.length <= 10 && vals.length >= uniq.length * 1.3) {
      return { id, name, type: 'select', options: uniq };
    }
    return { id, name, type: 'text' };
  });

  const firstSelect = properties.find((p) => p.type === 'select' || p.type === 'status');
  const firstDate = properties.find((p) => p.type === 'date');
  const firstNum = properties.find((p) => p.type === 'number');

  const dbRows: DbRow[] = dataRows.map((rawRow, rIdx) => {
    const cells: Record<string, unknown> = {};
    properties.forEach((prop, cIdx) => {
      const rawVal = (rawRow[cIdx] ?? '').trim();
      if (prop.type === 'number') {
        const n = parseFloat(rawVal.replace(',', '.'));
        cells[prop.id] = Number.isFinite(n) ? n : 0;
      } else if (prop.type === 'checkbox') {
        cells[prop.id] = /^(true|oui|yes|✓|1)$/i.test(rawVal);
      } else {
        cells[prop.id] = rawVal;
      }
    });
    return {
      id: `r_${Date.now().toString(36)}_${rIdx}`,
      cells,
      createdAt: now,
      updatedAt: now,
    };
  });

  const views: DbSavedView[] = [
    { id: `v_tbl_${Date.now().toString(36)}`, name: 'Tableau', kind: 'table' },
  ];
  if (firstSelect) {
    views.push({ id: `v_kb_${Date.now().toString(36)}`, name: 'Kanban', kind: 'kanban', groupByPropId: firstSelect.id });
  }
  if (firstDate) {
    views.push({ id: `v_cal_${Date.now().toString(36)}`, name: 'Calendrier', kind: 'calendar', datePropId: firstDate.id });
  }
  if (firstSelect || firstNum) {
    views.push({
      id: `v_ch_${Date.now().toString(36)}`,
      name: 'Graphique',
      kind: 'chart',
      chartKind: 'bar',
      chartGroupPropId: firstSelect?.id ?? properties[0]?.id,
      chartValuePropId: firstNum?.id,
    });
  }

  return {
    id: `db_imp_${Date.now().toString(36)}`,
    name: sheetName.replace(/\.[^.]+$/, ''),
    icon: '📊',
    properties,
    rows: dbRows,
    views,
    automations: [],
    createdAt: now,
    updatedAt: now,
  };
}

export const NotesDatabaseModal: React.FC<NotesDatabaseModalProps> = ({
  notes,
  databases,
  theme,
  onSaveDatabases,
  onInsertLinkedView,
  onNotify,
  onSelectNote,
  onUpdateNoteContent,
  onCreateNoteWithProp,
  onClose,
}) => {
  const [localDbs, setLocalDbs] = useState<NotionDatabase[]>(() =>
    databases && databases.length > 0 ? databases : createStarterDatabases(),
  );
  const dbs = databases && databases.length > 0 ? databases : localDbs;

  const commitDbs = (next: NotionDatabase[]) => {
    setLocalDbs(next);
    if (onSaveDatabases) {
      onSaveDatabases(next).catch(() => {});
    }
  };

  const [scope, setScope] = useState<'relational' | 'notes_props'>('relational');
  const fileImportRef = useRef<HTMLInputElement | null>(null);
  const [importingSheet, setImportingSheet] = useState(false);
  const [activeDbId, setActiveDbId] = useState<string>(dbs[0]?.id ?? 'db_projets');
  const activeDb = useMemo(
    () => dbs.find((d) => d.id === activeDbId) ?? dbs[0],
    [dbs, activeDbId],
  );
  const [activeViewId, setActiveViewId] = useState<string>(activeDb?.views[0]?.id ?? '');
  const activeView = useMemo(
    () => activeDb?.views.find((v) => v.id === activeViewId) ?? activeDb?.views[0],
    [activeDb, activeViewId],
  );

  const [search, setSearch] = useState('');
  const [panel, setPanel] = useState<'none' | 'props' | 'filters' | 'sorts' | 'automations'>('none');
  const [dragNoteId, setDragNoteId] = useState<string | null>(null);

  // Add Property draft
  const [newPropName, setNewPropName] = useState('');
  const [newPropType, setNewPropType] = useState<DbPropertyType>('text');
  const [newFormulaExpr, setNewFormulaExpr] = useState('concat("★ ", prop("Nom"))');
  const [newRelDbId, setNewRelDbId] = useState<string>(dbs[1]?.id ?? dbs[0]?.id ?? '');

  const visibleRows = useMemo(
    () => (activeDb ? queryDbRows(activeDb, activeView, dbs, search) : []),
    [activeDb, activeView, dbs, search],
  );

  const patchActiveDb = (updater: (db: NotionDatabase) => NotionDatabase) => {
    if (!activeDb) return;
    commitDbs(dbs.map((d) => (d.id === activeDb.id ? updater(d) : d)));
  };

  const patchActiveView = (updater: (v: DbSavedView) => DbSavedView) => {
    if (!activeDb || !activeView) return;
    patchActiveDb((db) => ({
      ...db,
      views: db.views.map((v) => (v.id === activeView.id ? updater(v) : v)),
    }));
  };

  const handleUpdateCell = (rowId: string, propId: string, val: unknown) => {
    if (!activeDb) return;
    const prop = activeDb.properties.find((p) => p.id === propId);
    const prevRow = activeDb.rows.find((r) => r.id === rowId);
    const rawNext: DbRow = prevRow
      ? {
          ...prevRow,
          cells: { ...prevRow.cells, [propId]: val },
          updatedAt: new Date().toISOString().slice(0, 19),
        }
      : {
          id: rowId,
          cells: { [propId]: val },
          createdAt: new Date().toISOString().slice(0, 19),
          updatedAt: new Date().toISOString().slice(0, 19),
        };

    const { row: automatedRow, notifications } = applyDbAutomationsOnRowChange(activeDb, prevRow, rawNext);
    for (const notif of notifications) {
      onNotify?.(`${notif.title} — ${notif.body}`);
    }

    let updatedDbs = dbs.map((d) =>
      d.id === activeDb.id
        ? { ...d, rows: d.rows.map((r) => (r.id === rowId ? automatedRow : r)) }
        : d,
    );

    if (prop?.type === 'relation' && Array.isArray(val)) {
      updatedDbs = syncBidirectionalRelation(updatedDbs, activeDb.id, rowId, prop, val.map(String));
    }
    commitDbs(updatedDbs);
  };

  const handleAddRow = (initialCells: Record<string, unknown> = {}, parentRowId: string | null = null) => {
    if (!activeDb) return;
    const now = new Date().toISOString().slice(0, 19);
    const firstId = activeDb.properties[0]?.id ?? 'name';
    const newRow: DbRow = {
      id: `row_${Math.random().toString(36).slice(2, 9)}`,
      parentRowId,
      cells: { [firstId]: 'Nouvel élément', ...initialCells },
      createdAt: now,
      updatedAt: now,
    };
    patchActiveDb((db) => ({ ...db, rows: [...db.rows, newRow] }));
  };

  const addNewDatabase = () => {
    const id = `db_${Date.now().toString(36)}`;
    const now = new Date().toISOString().slice(0, 19);
    const fresh: NotionDatabase = {
      id,
      name: `Base ${dbs.length + 1}`,
      icon: '🗂️',
      properties: [
        { id: 'c_title', name: 'Nom', type: 'text' },
        { id: 'c_status', name: 'Statut', type: 'status', options: ['À faire', 'En cours', 'Terminé'] },
        { id: 'c_date', name: 'Date', type: 'date' },
        { id: 'c_done', name: 'Validé', type: 'checkbox' },
      ],
      rows: [],
      views: [
        { id: 'v_tbl', name: 'Tableau', kind: 'table' },
        { id: 'v_kb', name: 'Kanban', kind: 'kanban', groupByPropId: 'c_status' },
        { id: 'v_cal', name: 'Calendrier', kind: 'calendar', datePropId: 'c_date' },
      ],
      automations: [],
      createdAt: now,
      updatedAt: now,
    };
    commitDbs([...dbs, fresh]);
    setActiveDbId(id);
    setActiveViewId('v_tbl');
  };

  const notesRows = useMemo(
    () =>
      notes
        .filter((n) => !n.is_trashed && !n.is_archived)
        .map((n) => ({ note: n, props: parseNoteProperties(n.content) }))
        .filter((x) => !search.trim() || x.note.title.toLowerCase().includes(search.toLowerCase())),
    [notes, search],
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
      <div
        className="w-full max-w-6xl h-[89vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Top Modal Bar */}
        <div className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0" style={{ borderColor: theme.border, background: theme.sidebarBg }}>
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4" style={{ color: theme.accent }} />
            <span className="font-bold text-sm" style={{ color: theme.heading }}>Bases de données &amp; Tableaux Wiki</span>
            <div className="flex rounded-lg border p-0.5 ml-2" style={{ borderColor: theme.border }}>
              <button
                type="button"
                onClick={() => setScope('relational')}
                className="px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer"
                style={{
                  background: scope === 'relational' ? theme.accentSoft : 'transparent',
                  color: scope === 'relational' ? theme.accent : theme.muted,
                }}
              >
                Bases relationnelles ({dbs.length})
              </button>
              <button
                type="button"
                onClick={() => setScope('notes_props')}
                className="px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer"
                style={{
                  background: scope === 'notes_props' ? theme.accentSoft : 'transparent',
                  color: scope === 'notes_props' ? theme.accent : theme.muted,
                }}
              >
                Notes #Tags ({notesRows.length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border" style={{ borderColor: theme.border, background: theme.appBg }}>
              <Search className="w-3.5 h-3.5 opacity-60" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer lignes..."
                className="bg-transparent outline-none text-xs w-36"
              />
            </div>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {scope === 'relational' && activeDb ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Database Tabs + Controls */}
            <div className="px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0" style={{ borderColor: theme.border }}>
              <div className="flex items-center gap-1.5 flex-wrap">
                {dbs.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setActiveDbId(d.id);
                      setActiveViewId(d.views[0]?.id ?? '');
                    }}
                    className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
                    style={{
                      background: d.id === activeDb.id ? theme.accentSoft : theme.appBg,
                      borderColor: d.id === activeDb.id ? theme.accent : theme.border,
                      color: d.id === activeDb.id ? theme.accent : theme.text,
                    }}
                  >
                    {d.icon} {d.name} ({d.rows.length})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={addNewDatabase}
                  className="px-2 py-1 rounded-lg border border-dashed text-[11px] hover:opacity-85 cursor-pointer"
                  style={{ borderColor: theme.border, color: theme.accent }}
                >
                  + Nouvelle base
                </button>
                <input
                  ref={fileImportRef}
                  type="file"
                  accept=".csv,.tsv,.xlsx,.xls,.ods"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setImportingSheet(true);
                    try {
                      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
                      let sheets: Array<{ name: string; rows: string[][] }> = [];
                      if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
                        const txt = await file.text();
                        sheets = [{ name: file.name, rows: parseDelimitedSpreadsheetText(txt) }];
                      } else if (isTauriRuntime()) {
                        const buf = await file.arrayBuffer();
                        const bytes = new Uint8Array(buf);
                        let bin = '';
                        const chunk = 0x8000;
                        for (let i = 0; i < bytes.length; i += chunk) {
                          bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
                        }
                        sheets = await notesApi.parseSpreadsheetBytes(file.name, btoa(bin));
                      } else {
                        onNotify?.('L’import Excel binaire (.xlsx) nécessite l’app Desktop ; utilisez un .csv/.tsv sur le Web.');
                        return;
                      }
                      const first = sheets.find((s) => s.rows.length > 0);
                      if (!first) {
                        onNotify?.('Aucune donnée exploitable trouvée dans ce fichier.');
                        return;
                      }
                      const createdDb = buildDatabaseFromSheet(
                        sheets.length > 1 ? `${file.name.replace(/\.[^.]+$/, '')} — ${first.name}` : file.name,
                        first.rows,
                      );
                      if (!createdDb) return;
                      commitDbs([...dbs, createdDb]);
                      setActiveDbId(createdDb.id);
                      setActiveViewId(createdDb.views[0]?.id ?? '');
                      onNotify?.(`Table « ${createdDb.name} » importée (${createdDb.rows.length} ligne(s)) ✓`);
                    } catch (err) {
                      onNotify?.(String(err));
                    } finally {
                      setImportingSheet(false);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={importingSheet}
                  onClick={() => fileImportRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 hover:opacity-85 cursor-pointer"
                  style={{ borderColor: theme.border, color: '#10b981' }}
                  title="Importer un fichier .csv, .tsv, .xlsx, .xls ou .ods en base filtrable"
                >
                  <Upload className="w-3 h-3" /> {importingSheet ? 'Import…' : 'Importer CSV / Excel'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {onInsertLinkedView && activeView && (
                  <button
                    type="button"
                    onClick={() => {
                      onInsertLinkedView(`[db-view:${activeDb.id}|${activeView.id}]`);
                      onNotify?.(`Vue liée « ${activeDb.name} — ${activeView.name} » insérée dans la note.`);
                    }}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    style={{ borderColor: theme.accent, background: theme.accentSoft, color: theme.accent }}
                  >
                    <Link2 className="w-3 h-3" /> Insérer Vue liée
                  </button>
                )}
                {onInsertLinkedView && (
                  <button
                    type="button"
                    onClick={() => {
                      const props = activeDb.properties;
                      const header = `| ${props.map((p) => p.name.replace(/\|/g, '\\|')).join(' | ')} |`;
                      const sep = `| ${props.map(() => '---').join(' | ')} |`;
                      const body = activeDb.rows.slice(0, 60).map((r) =>
                        `| ${props.map((p) => formatCellText(r.cells[p.id]).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')).join(' | ')} |`,
                      );
                      onInsertLinkedView(`\n### ${activeDb.name}\n\n${[header, sep, ...body].join('\n')}\n`);
                      onNotify?.('Tableau Markdown inséré dans la note active ✓');
                    }}
                    className="px-2 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                    style={{ borderColor: theme.border }}
                    title="Convertir cette base en tableau Markdown dans la note"
                  >
                    <FileSpreadsheet className="w-3 h-3" /> Tableau MD
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const escCsv = (v: string) => `"${v.replace(/"/g, '""')}"`;
                    const hdr = activeDb.properties.map((p) => escCsv(p.name)).join(';');
                    const lines = activeDb.rows.map((r) =>
                      activeDb.properties.map((p) => escCsv(formatCellText(r.cells[p.id]))).join(';'),
                    );
                    const csv = `\uFEFF${[hdr, ...lines].join('\n')}`;
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${activeDb.name.replace(/[^A-Za-z0-9À-ÿ_-]+/g, '_')}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    onNotify?.(`Export CSV « ${activeDb.name}.csv » téléchargé ✓`);
                  }}
                  className="px-2 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                  style={{ borderColor: theme.border }}
                  title="Exporter les lignes en .csv (compatible Excel)"
                >
                  <Download className="w-3 h-3" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => setPanel((p) => (p === 'props' ? 'none' : 'props'))}
                  className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: panel === 'props' ? theme.accent : theme.border }}
                >
                  <Settings2 className="w-3 h-3" /> Propriétés
                </button>
                <button
                  type="button"
                  onClick={() => setPanel((p) => (p === 'filters' ? 'none' : 'filters'))}
                  className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: panel === 'filters' ? theme.accent : theme.border }}
                >
                  <Filter className="w-3 h-3" /> Filtres ET/OU
                </button>
                <button
                  type="button"
                  onClick={() => setPanel((p) => (p === 'sorts' ? 'none' : 'sorts'))}
                  className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: panel === 'sorts' ? theme.accent : theme.border }}
                >
                  <ArrowUpDown className="w-3 h-3" /> Tris
                </button>
                <button
                  type="button"
                  onClick={() => setPanel((p) => (p === 'automations' ? 'none' : 'automations'))}
                  className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: panel === 'automations' ? theme.accent : theme.border, color: theme.accent }}
                >
                  <Zap className="w-3 h-3" /> Automatisations ({activeDb.automations.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleAddRow({})}
                  className="px-3 py-1 rounded-lg text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ background: theme.accent }}
                >
                  <Plus className="w-3.5 h-3.5" /> Ligne
                </button>
              </div>
            </div>

            {/* Saved View Tabs */}
            <div className="px-4 py-1.5 border-b flex flex-wrap items-center gap-1.5 shrink-0" style={{ borderColor: theme.border, background: theme.appBg }}>
              {activeDb.views.map((v) => {
                const iconMeta = VIEW_KIND_OPTIONS.find((x) => x.kind === v.kind);
                const active = activeView?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setActiveViewId(v.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer border"
                    style={{
                      background: active ? theme.cardBg : 'transparent',
                      borderColor: active ? theme.accent : 'transparent',
                      color: active ? theme.heading : theme.muted,
                    }}
                  >
                    {iconMeta?.icon}
                    {v.name}
                  </button>
                );
              })}

              <select
                value=""
                onChange={(e) => {
                  const kind = e.target.value as DbViewKind;
                  if (!kind) return;
                  const meta = VIEW_KIND_OPTIONS.find((x) => x.kind === kind)!;
                  const id = `v_${Date.now().toString(36)}`;
                  patchActiveDb((db) => ({
                    ...db,
                    views: [...db.views, { id, name: meta.label, kind }],
                  }));
                  setActiveViewId(id);
                }}
                className="px-2 py-0.5 rounded border text-[11px] bg-transparent cursor-pointer"
                style={{ borderColor: theme.border, color: theme.accent }}
              >
                <option value="">+ Vue</option>
                {VIEW_KIND_OPTIONS.map((o) => (
                  <option key={o.kind} value={o.kind} style={{ background: '#18181b', color: '#f4f4f5' }}>
                    {o.label}
                  </option>
                ))}
              </select>

              {activeView?.kind === 'chart' && (
                <select
                  value={activeView.chartKind ?? 'bar'}
                  onChange={(e) => patchActiveView((v) => ({ ...v, chartKind: e.target.value as 'bar' | 'line' | 'pie' }))}
                  className="ml-auto px-2 py-0.5 rounded border text-[11px] bg-transparent"
                  style={{ borderColor: theme.border }}
                >
                  <option value="bar" style={{ background: '#18181b', color: '#f4f4f5' }}>Histogramme</option>
                  <option value="line" style={{ background: '#18181b', color: '#f4f4f5' }}>Courbe</option>
                  <option value="pie" style={{ background: '#18181b', color: '#f4f4f5' }}>Camembert</option>
                </select>
              )}
            </div>

            {/* Configurator Drawer (Schema / Filters / Sorts / Automations) */}
            {panel !== 'none' && (
              <div className="px-4 py-3 border-b space-y-2 shrink-0" style={{ borderColor: theme.border, background: theme.sidebarBg }}>
                {panel === 'props' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">Nouvelle colonne :</span>
                    <input
                      type="text"
                      value={newPropName}
                      onChange={(e) => setNewPropName(e.target.value)}
                      placeholder="Nom de propriété..."
                      className="px-2 py-1 rounded border bg-transparent outline-none"
                      style={{ borderColor: theme.border }}
                    />
                    <select
                      value={newPropType}
                      onChange={(e) => setNewPropType(e.target.value as DbPropertyType)}
                      className="px-2 py-1 rounded border bg-transparent"
                      style={{ borderColor: theme.border }}
                    >
                      {DB_PROPERTY_TYPE_LABELS.map((t) => (
                        <option key={t.type} value={t.type} style={{ background: '#18181b', color: '#f4f4f5' }}>{t.label}</option>
                      ))}
                    </select>
                    {newPropType === 'formula' && (
                      <input
                        type="text"
                        value={newFormulaExpr}
                        onChange={(e) => setNewFormulaExpr(e.target.value)}
                        placeholder='ex: if(prop("Validé"), "OK", "En cours")'
                        className="px-2 py-1 rounded border bg-transparent font-mono w-64"
                        style={{ borderColor: theme.border }}
                      />
                    )}
                    {newPropType === 'relation' && (
                      <select
                        value={newRelDbId}
                        onChange={(e) => setNewRelDbId(e.target.value)}
                        className="px-2 py-1 rounded border bg-transparent"
                        style={{ borderColor: theme.border }}
                      >
                        {dbs.map((d) => (
                          <option key={d.id} value={d.id} style={{ background: '#18181b', color: '#f4f4f5' }}>Lier → {d.name}</option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPropName.trim()) return;
                        const pid = `prop_${Date.now().toString(36)}`;
                        const newProp: DbPropertyDef = {
                          id: pid,
                          name: newPropName.trim(),
                          type: newPropType,
                          options: newPropType === 'select' || newPropType === 'multi_select' || newPropType === 'status'
                            ? ['À faire', 'En cours', 'Terminé']
                            : undefined,
                          formulaExpr: newPropType === 'formula' ? newFormulaExpr : undefined,
                          relationDbId: newPropType === 'relation' ? newRelDbId : undefined,
                        };
                        patchActiveDb((db) => ({ ...db, properties: [...db.properties, newProp] }));
                        setNewPropName('');
                      }}
                      className="px-3 py-1 rounded text-white font-semibold cursor-pointer"
                      style={{ background: theme.accent }}
                    >
                      Ajouter colonne
                    </button>
                  </div>
                )}

                {panel === 'filters' && activeView && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span>Combiner les filtres avec :</span>
                      <select
                        value={activeView.filterGroup?.conjunction ?? 'AND'}
                        onChange={(e) =>
                          patchActiveView((v) => ({
                            ...v,
                            filterGroup: {
                              id: v.filterGroup?.id ?? 'fg1',
                              conjunction: e.target.value as 'AND' | 'OR',
                              rules: v.filterGroup?.rules ?? [],
                            },
                          }))
                        }
                        className="px-2 py-0.5 rounded border bg-transparent"
                        style={{ borderColor: theme.border }}
                      >
                        <option value="AND" style={{ background: '#18181b', color: '#f4f4f5' }}>ET (toutes)</option>
                        <option value="OR" style={{ background: '#18181b', color: '#f4f4f5' }}>OU (au moins une)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          patchActiveView((v) => {
                            const fg: DbFilterGroup = v.filterGroup ?? { id: 'fg1', conjunction: 'AND', rules: [] };
                            return {
                              ...v,
                              filterGroup: {
                                ...fg,
                                rules: [
                                  ...fg.rules,
                                  { id: `r_${Date.now()}`, propId: activeDb.properties[0]?.id ?? '', op: 'contains', value: '' },
                                ],
                              },
                            };
                          })
                        }
                        className="px-2 py-0.5 rounded text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        + Règle
                      </button>
                    </div>
                    {(activeView.filterGroup?.rules ?? []).map((rule) => (
                      <div key={rule.id} className="flex items-center gap-1.5">
                        <select
                          value={rule.propId}
                          onChange={(e) =>
                            patchActiveView((v) => ({
                              ...v,
                              filterGroup: {
                                ...v.filterGroup!,
                                rules: v.filterGroup!.rules.map((r) => (r.id === rule.id ? { ...r, propId: e.target.value } : r)),
                              },
                            }))
                          }
                          className="px-1.5 py-0.5 rounded border bg-transparent"
                          style={{ borderColor: theme.border }}
                        >
                          {activeDb.properties.map((p) => (
                            <option key={p.id} value={p.id} style={{ background: '#18181b', color: '#f4f4f5' }}>{p.name}</option>
                          ))}
                        </select>
                        <select
                          value={rule.op}
                          onChange={(e) =>
                            patchActiveView((v) => ({
                              ...v,
                              filterGroup: {
                                ...v.filterGroup!,
                                rules: v.filterGroup!.rules.map((r) => (r.id === rule.id ? { ...r, op: e.target.value as DbFilterOp } : r)),
                              },
                            }))
                          }
                          className="px-1.5 py-0.5 rounded border bg-transparent"
                          style={{ borderColor: theme.border }}
                        >
                          <option value="contains" style={{ background: '#18181b', color: '#f4f4f5' }}>contient</option>
                          <option value="equals" style={{ background: '#18181b', color: '#f4f4f5' }}>égal à</option>
                          <option value="not_equals" style={{ background: '#18181b', color: '#f4f4f5' }}>différent de</option>
                          <option value="gt" style={{ background: '#18181b', color: '#f4f4f5' }}>&gt;</option>
                          <option value="lt" style={{ background: '#18181b', color: '#f4f4f5' }}>&lt;</option>
                          <option value="is_checked" style={{ background: '#18181b', color: '#f4f4f5' }}>coché</option>
                          <option value="is_empty" style={{ background: '#18181b', color: '#f4f4f5' }}>est vide</option>
                        </select>
                        <input
                          type="text"
                          value={rule.value}
                          onChange={(e) =>
                            patchActiveView((v) => ({
                              ...v,
                              filterGroup: {
                                ...v.filterGroup!,
                                rules: v.filterGroup!.rules.map((r) => (r.id === rule.id ? { ...r, value: e.target.value } : r)),
                              },
                            }))
                          }
                          placeholder="Valeur..."
                          className="px-2 py-0.5 rounded border bg-transparent"
                          style={{ borderColor: theme.border }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            patchActiveView((v) => ({
                              ...v,
                              filterGroup: {
                                ...v.filterGroup!,
                                rules: v.filterGroup!.rules.filter((r) => r.id !== rule.id),
                              },
                            }))
                          }
                          className="text-rose-400 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {panel === 'sorts' && activeView && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span>Trier par :</span>
                    <select
                      value={activeView.sorts?.[0]?.propId ?? ''}
                      onChange={(e) =>
                        patchActiveView((v) => ({
                          ...v,
                          sorts: e.target.value ? [{ propId: e.target.value, dir: v.sorts?.[0]?.dir ?? 'asc' }] : [],
                        }))
                      }
                      className="px-2 py-0.5 rounded border bg-transparent"
                      style={{ borderColor: theme.border }}
                    >
                      <option value="" style={{ background: '#18181b', color: '#f4f4f5' }}>Aucun tri</option>
                      {activeDb.properties.map((p) => (
                        <option key={p.id} value={p.id} style={{ background: '#18181b', color: '#f4f4f5' }}>{p.name}</option>
                      ))}
                    </select>
                    <select
                      value={activeView.sorts?.[0]?.dir ?? 'asc'}
                      onChange={(e) =>
                        patchActiveView((v) => ({
                          ...v,
                          sorts: v.sorts?.[0]?.propId ? [{ propId: v.sorts[0].propId, dir: e.target.value as 'asc' | 'desc' }] : [],
                        }))
                      }
                      className="px-2 py-0.5 rounded border bg-transparent"
                      style={{ borderColor: theme.border }}
                    >
                      <option value="asc" style={{ background: '#18181b', color: '#f4f4f5' }}>Croissant</option>
                      <option value="desc" style={{ background: '#18181b', color: '#f4f4f5' }}>Décroissant</option>
                    </select>
                  </div>
                )}

                {panel === 'automations' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Règles déclencheur → action :</span>
                      <button
                        type="button"
                        onClick={() => {
                          const statusP = activeDb.properties.find((p) => p.type === 'status' || p.type === 'select') ?? activeDb.properties[0];
                          const dateP = activeDb.properties.find((p) => p.type === 'date');
                          const rule: DbAutomationRule = {
                            id: `auto_${Date.now()}`,
                            name: 'Quand Statut = Terminé → Date Aujourd’hui',
                            enabled: true,
                            triggerPropId: statusP?.id ?? '',
                            triggerEquals: 'Terminé',
                            actionType: dateP ? 'set_date_today' : 'notify',
                            targetPropId: dateP?.id,
                            notifyTitle: `Notification — ${activeDb.name}`,
                          };
                          patchActiveDb((db) => ({ ...db, automations: [...db.automations, rule] }));
                        }}
                        className="px-2 py-0.5 rounded text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        + Règle
                      </button>
                    </div>
                    {activeDb.automations.map((a) => (
                      <div key={a.id} className="flex items-center justify-between px-2 py-1 rounded border" style={{ borderColor: theme.border }}>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={a.enabled}
                            onChange={() =>
                              patchActiveDb((db) => ({
                                ...db,
                                automations: db.automations.map((x) => (x.id === a.id ? { ...x, enabled: !x.enabled } : x)),
                              }))
                            }
                            className="accent-rose-500"
                          />
                          <span>{a.name}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => patchActiveDb((db) => ({ ...db, automations: db.automations.filter((x) => x.id !== a.id) }))}
                          className="text-rose-400 cursor-pointer"
                        >
                          Supprimer
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Main Synced Database View */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              {activeView && (
                <DbViewsRenderer
                  db={activeDb}
                  view={activeView}
                  rows={visibleRows}
                  allDbs={dbs}
                  theme={theme}
                  onUpdateCell={handleUpdateCell}
                  onUpdateRowMeta={(rowId, patch) =>
                    patchActiveDb((db) => ({
                      ...db,
                      rows: db.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
                    }))
                  }
                  onAddRow={handleAddRow}
                  onDeleteRow={(rowId) =>
                    patchActiveDb((db) => ({ ...db, rows: db.rows.filter((r) => r.id !== rowId) }))
                  }
                  onUpdatePropertyMeta={(propId, patch) =>
                    patchActiveDb((db) => ({
                      ...db,
                      properties: db.properties.map((p) => (p.id === propId ? { ...p, ...patch } : p)),
                    }))
                  }
                />
              )}
            </div>
          </div>
        ) : (
          /* Quick Notes-with-Properties Kanban fallback */
          <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {['À faire', 'En cours', 'En revue', 'Terminé'].map((col) => {
              const colItems = notesRows.filter((r) => r.props.status === col);
              return (
                <div
                  key={col}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (!dragNoteId) return;
                    const note = notes.find((n) => n.id === dragNoteId);
                    if (note && !note.is_locked && !note.is_read_only) {
                      void onUpdateNoteContent(note, setNoteProperty(note.content, 'statut', col));
                    }
                    setDragNoteId(null);
                  }}
                  className="rounded-xl border p-2.5 flex flex-col"
                  style={{ background: theme.appBg, borderColor: theme.border }}
                >
                  <div className="font-bold mb-2 flex justify-between">
                    <span>{col}</span>
                    <span style={{ color: theme.accent }}>{colItems.length}</span>
                  </div>
                  <div className="space-y-1.5 flex-1">
                    {colItems.map(({ note }) => (
                      <div
                        key={note.id}
                        draggable={!note.is_locked}
                        onDragStart={() => setDragNoteId(note.id)}
                        onClick={() => { onSelectNote(note); onClose(); }}
                        className="p-2 rounded-lg border cursor-pointer"
                        style={{ background: theme.cardBg, borderColor: theme.border }}
                      >
                        <div className="font-semibold truncate">{note.title || 'Sans titre'}</div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => { void onCreateNoteWithProp(col); }}
                    className="mt-2 py-1 rounded border border-dashed text-[11px] cursor-pointer"
                    style={{ borderColor: theme.border, color: theme.accent }}
                  >
                    + Note
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
