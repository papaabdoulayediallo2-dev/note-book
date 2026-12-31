export type DbPropertyType =
  | 'text'
  | 'number'
  | 'select'
  | 'multi_select'
  | 'date'
  | 'date_range'
  | 'checkbox'
  | 'url'
  | 'email'
  | 'phone'
  | 'status'
  | 'file'
  | 'person'
  | 'relation'
  | 'rollup'
  | 'formula';

export type DbRollupAgg = 'count' | 'sum' | 'avg' | 'pct_done' | 'min' | 'max' | 'unique';
export type DbViewKind = 'table' | 'kanban' | 'calendar' | 'timeline' | 'gallery' | 'list' | 'chart' | 'form';
export type DbChartKind = 'bar' | 'line' | 'pie';
export type DbSummaryAgg = 'none' | 'count' | 'sum' | 'avg' | 'pct_checked' | 'unique' | 'min' | 'max';

export interface DbPropertyDef {
  id: string;
  name: string;
  type: DbPropertyType;
  options?: string[];
  relationDbId?: string;
  reversePropId?: string;
  rollupRelationPropId?: string;
  rollupTargetPropId?: string;
  rollupAgg?: DbRollupAgg;
  formulaExpr?: string;
  summaryAgg?: DbSummaryAgg;
}

export interface DbRow {
  id: string;
  parentRowId?: string | null;
  dependsOnIds?: string[];
  cells: Record<string, unknown>;
  coverUrl?: string | null;
  linkedNoteId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type DbFilterOp = 'contains' | 'equals' | 'not_equals' | 'gt' | 'lt' | 'is_checked' | 'is_empty';

export interface DbFilterRule {
  id: string;
  propId: string;
  op: DbFilterOp;
  value: string;
}

export interface DbFilterGroup {
  id: string;
  conjunction: 'AND' | 'OR';
  rules: DbFilterRule[];
  subGroups?: DbFilterGroup[];
}

export interface DbSortRule {
  propId: string;
  dir: 'asc' | 'desc';
}

export interface DbSavedView {
  id: string;
  name: string;
  kind: DbViewKind;
  groupByPropId?: string;
  subGroupByPropId?: string;
  datePropId?: string;
  endDatePropId?: string;
  chartKind?: DbChartKind;
  chartGroupPropId?: string;
  chartValuePropId?: string;
  calendarSpan?: 'month' | 'week';
  filterGroup?: DbFilterGroup;
  sorts?: DbSortRule[];
  hiddenPropIds?: string[];
}

export interface DbAutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  triggerPropId: string;
  triggerEquals: string;
  actionType: 'set_date_today' | 'set_prop' | 'notify';
  targetPropId?: string;
  targetValue?: string;
  notifyTitle?: string;
}

export interface NotionDatabase {
  id: string;
  name: string;
  icon: string;
  description?: string;
  properties: DbPropertyDef[];
  rows: DbRow[];
  views: DbSavedView[];
  automations: DbAutomationRule[];
  createdAt: string;
  updatedAt: string;
}

export const DB_PROPERTY_TYPE_LABELS: Array<{ type: DbPropertyType; label: string }> = [
  { type: 'text', label: 'Texte' },
  { type: 'number', label: 'Nombre' },
  { type: 'select', label: 'Sélection unique' },
  { type: 'multi_select', label: 'Multi-sélection' },
  { type: 'status', label: 'Statut' },
  { type: 'date', label: 'Date' },
  { type: 'date_range', label: 'Plage de dates' },
  { type: 'checkbox', label: 'Case à cocher' },
  { type: 'person', label: 'Personne' },
  { type: 'url', label: 'URL' },
  { type: 'email', label: 'Email' },
  { type: 'phone', label: 'Téléphone' },
  { type: 'file', label: 'Fichier' },
  { type: 'relation', label: 'Relation (autre base)' },
  { type: 'rollup', label: 'Rollup (agrégat)' },
  { type: 'formula', label: 'Formule calculée' },
];

export function formatCellText(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'boolean') return val ? '✓' : '';
  if (Array.isArray(val)) return val.join(', ');
  if (typeof val === 'object' && 'start' in (val as Record<string, unknown>)) {
    const r = val as { start?: string; end?: string };
    return r.end ? `${r.start ?? ''} → ${r.end}` : String(r.start ?? '');
  }
  return String(val);
}

function parseDateValueMs(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'object' && 'start' in (val as Record<string, unknown>)) {
    val = (val as { start?: string }).start;
  }
  const s = String(val).trim();
  if (!s) return null;
  const ms = Date.parse(s.length === 10 ? `${s}T00:00:00` : s);
  return Number.isFinite(ms) ? ms : null;
}

export function extractDateBounds(val: unknown): { start: string; end: string } {
  if (!val) return { start: '', end: '' };
  if (typeof val === 'object' && 'start' in (val as Record<string, unknown>)) {
    const r = val as { start?: string; end?: string };
    const start = String(r.start ?? '').slice(0, 10);
    return { start, end: String(r.end ?? start).slice(0, 10) };
  }
  const d = String(val).trim().slice(0, 10);
  return { start: d, end: d };
}

export function evaluateDbRollup(
  row: DbRow,
  prop: DbPropertyDef,
  allDbs: NotionDatabase[],
): unknown {
  const relIdsRaw = row.cells[prop.rollupRelationPropId ?? ''];
  const relIds = Array.isArray(relIdsRaw) ? relIdsRaw.map(String) : relIdsRaw ? [String(relIdsRaw)] : [];
  const relProp = prop.rollupRelationPropId
    ? allDbs.flatMap((d) => d.properties).find((p) => p.id === prop.rollupRelationPropId)
    : undefined;
  const targetDb = relProp?.relationDbId ? allDbs.find((d) => d.id === relProp.relationDbId) : undefined;
  if (!targetDb) return 0;

  const relatedRows = targetDb.rows.filter((r) => relIds.includes(r.id));
  const agg = prop.rollupAgg ?? 'count';
  if (agg === 'count') return relatedRows.length;
  if (relatedRows.length === 0) return 0;

  const targetPropId = prop.rollupTargetPropId ?? '';
  const values = relatedRows.map((r) => r.cells[targetPropId]);

  if (agg === 'pct_done') {
    const targetProp = targetDb.properties.find((p) => p.id === targetPropId);
    const done = values.filter((v) => {
      if (targetProp?.type === 'checkbox') return Boolean(v);
      const s = String(v ?? '').toLowerCase();
      return v === true || s === 'terminé' || s === 'done' || s === 'fait';
    }).length;
    return Math.round((done / relatedRows.length) * 100);
  }
  if (agg === 'unique') {
    return new Set(values.map(formatCellText).filter(Boolean)).size;
  }
  const nums = values
    .map((v) => Number(String(v ?? '').replace(',', '.')))
    .filter((n) => Number.isFinite(n));
  if (nums.length === 0) return 0;
  if (agg === 'sum') return Number(nums.reduce((a, b) => a + b, 0).toFixed(2));
  if (agg === 'avg') return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
  if (agg === 'min') return Math.min(...nums);
  if (agg === 'max') return Math.max(...nums);
  return relatedRows.length;
}

function splitFormulaArgs(raw: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      cur += ch;
      if (ch === quote && raw[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      args.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim() || args.length > 0) args.push(cur.trim());
  return args;
}

/** Evaluates Notion-style formulas cleanly without eval(): if, concat, dateBetween, progressBar, arithmetic. */
export function evaluateDbFormula(
  expr: string,
  row: DbRow,
  db: NotionDatabase,
  allDbs: NotionDatabase[],
  depth = 0,
): unknown {
  if (depth > 8) return '#RECURSION';
  const raw = expr.trim();
  if (!raw) return '';

  const getPropVal = (nameOrId: string): unknown => {
    const clean = nameOrId.trim().toLowerCase();
    const p = db.properties.find((x) => x.id.toLowerCase() === clean || x.name.toLowerCase() === clean);
    if (!p) return '';
    if (p.type === 'rollup') return evaluateDbRollup(row, p, allDbs);
    if (p.type === 'formula') return evaluateDbFormula(p.formulaExpr ?? '', row, db, allDbs, depth + 1);
    return row.cells[p.id] ?? '';
  };

  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    return raw.slice(1, -1);
  }
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) return Number(raw);

  const propCall = raw.match(/^prop\(\s*["']([^"']+)["']\s*\)$/i);
  if (propCall) return getPropVal(propCall[1]);

  if (raw === 'now()' || raw === 'today()') {
    return new Date().toISOString().slice(0, 10);
  }

  const fnMatch = raw.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\(([\s\S]*)\)$/);
  if (fnMatch) {
    const fn = fnMatch[1].toLowerCase();
    const args = splitFormulaArgs(fnMatch[2]);
    const evalArg = (i: number) => (args[i] !== undefined ? evaluateDbFormula(args[i], row, db, allDbs, depth + 1) : '');

    if (fn === 'concat') {
      return args.map((_, i) => formatCellText(evalArg(i))).join('');
    }
    if (fn === 'if') {
      const cond = evalArg(0);
      const truthy = Boolean(cond) && cond !== 'false' && cond !== 0;
      return truthy ? evalArg(1) : evalArg(2);
    }
    if (fn === 'len') {
      const v = evalArg(0);
      return Array.isArray(v) ? v.length : String(v ?? '').length;
    }
    if (fn === 'upper') return String(evalArg(0) ?? '').toUpperCase();
    if (fn === 'lower') return String(evalArg(0) ?? '').toLowerCase();
    if (fn === 'round') return Math.round(Number(evalArg(0)) || 0);
    if (fn === 'abs') return Math.abs(Number(evalArg(0)) || 0);
    if (fn === 'datebetween') {
      const msA = parseDateValueMs(evalArg(0));
      const msB = parseDateValueMs(evalArg(1));
      const unit = String(evalArg(2) || 'days').toLowerCase();
      if (msA === null || msB === null) return 0;
      const diffMs = msA - msB;
      if (unit.startsWith('hour')) return Math.round(diffMs / 3_600_000);
      return Math.round(diffMs / 86_400_000);
    }
    if (fn === 'progressbar') {
      const val = Number(evalArg(0)) || 0;
      const max = Math.max(1, Number(evalArg(1)) || 100);
      const pct = Math.max(0, Math.min(100, Math.round((val / max) * 100)));
      const filled = Math.round(pct / 10);
      return `${'█'.repeat(filled)}${'░'.repeat(10 - filled)} ${pct}%`;
    }
  }

  // Binary comparison & arithmetic (low precedence first)
  for (const op of ['==', '!=', '>=', '<=', '>', '<', '+', '-', '*', '/'] as const) {
    let d = 0;
    let q: string | null = null;
    for (let i = raw.length - op.length; i >= 1; i--) {
      const ch = raw[i];
      if (q) {
        if (ch === q && raw[i - 1] !== '\\') q = null;
        continue;
      }
      if (ch === '"' || ch === "'") {
        q = ch;
        continue;
      }
      if (ch === ')') d += 1;
      else if (ch === '(') d -= 1;
      else if (d === 0 && raw.slice(i, i + op.length) === op) {
        const left = evaluateDbFormula(raw.slice(0, i), row, db, allDbs, depth + 1);
        const right = evaluateDbFormula(raw.slice(i + op.length), row, db, allDbs, depth + 1);
        const ln = Number(left);
        const rn = Number(right);
        if (op === '==') return String(left) === String(right);
        if (op === '!=') return String(left) !== String(right);
        if (op === '>') return ln > rn;
        if (op === '<') return ln < rn;
        if (op === '>=') return ln >= rn;
        if (op === '<=') return ln <= rn;
        if (op === '+') {
          return Number.isFinite(ln) && Number.isFinite(rn) && typeof left !== 'string' && typeof right !== 'string'
            ? ln + rn
            : `${left ?? ''}${right ?? ''}`;
        }
        if (op === '-') return (Number.isFinite(ln) ? ln : 0) - (Number.isFinite(rn) ? rn : 0);
        if (op === '*') return (Number.isFinite(ln) ? ln : 0) * (Number.isFinite(rn) ? rn : 0);
        if (op === '/') return rn === 0 ? 0 : Number(((ln || 0) / rn).toFixed(2));
      }
    }
  }

  return getPropVal(raw);
}

export function resolveRowCellValue(
  row: DbRow,
  prop: DbPropertyDef,
  db: NotionDatabase,
  allDbs: NotionDatabase[],
): unknown {
  if (prop.type === 'rollup') return evaluateDbRollup(row, prop, allDbs);
  if (prop.type === 'formula') return evaluateDbFormula(prop.formulaExpr ?? '', row, db, allDbs);
  return row.cells[prop.id];
}

export function matchesDbFilterGroup(
  row: DbRow,
  group: DbFilterGroup | undefined,
  db: NotionDatabase,
  allDbs: NotionDatabase[],
): boolean {
  if (!group || (group.rules.length === 0 && (!group.subGroups || group.subGroups.length === 0))) {
    return true;
  }
  const propMap = new Map(db.properties.map((p) => [p.id, p]));
  const evalRule = (r: DbFilterRule): boolean => {
    const p = propMap.get(r.propId);
    if (!p) return true;
    const raw = resolveRowCellValue(row, p, db, allDbs);
    const txt = formatCellText(raw).toLowerCase();
    const target = r.value.trim().toLowerCase();
    switch (r.op) {
      case 'contains':
        return txt.includes(target);
      case 'equals':
        return txt === target;
      case 'not_equals':
        return txt !== target;
      case 'is_checked':
        return Boolean(raw);
      case 'is_empty':
        return txt.length === 0;
      case 'gt':
        return Number(raw) > Number(r.value);
      case 'lt':
        return Number(raw) < Number(r.value);
    }
  };

  const results: boolean[] = [
    ...group.rules.map(evalRule),
    ...(group.subGroups ?? []).map((sg) => matchesDbFilterGroup(row, sg, db, allDbs)),
  ];
  if (results.length === 0) return true;
  return group.conjunction === 'OR' ? results.some(Boolean) : results.every(Boolean);
}

export function queryDbRows(
  db: NotionDatabase,
  view: DbSavedView | undefined,
  allDbs: NotionDatabase[],
  search = '',
): DbRow[] {
  const sLc = search.trim().toLowerCase();
  const filtered = db.rows.filter((row) => {
    if (!matchesDbFilterGroup(row, view?.filterGroup, db, allDbs)) return false;
    if (!sLc) return true;
    return db.properties.some((p) => formatCellText(resolveRowCellValue(row, p, db, allDbs)).toLowerCase().includes(sLc));
  });

  const sorts = view?.sorts ?? [];
  if (sorts.length === 0) return filtered;

  const propMap = new Map(db.properties.map((p) => [p.id, p]));
  return [...filtered].sort((a, b) => {
    for (const s of sorts) {
      const p = propMap.get(s.propId);
      if (!p) continue;
      const va = resolveRowCellValue(a, p, db, allDbs);
      const vb = resolveRowCellValue(b, p, db, allDbs);
      let cmp = 0;
      if (p.type === 'number' || p.type === 'rollup') {
        cmp = (Number(va) || 0) - (Number(vb) || 0);
      } else if (p.type === 'checkbox') {
        cmp = Number(Boolean(va)) - Number(Boolean(vb));
      } else {
        cmp = formatCellText(va).localeCompare(formatCellText(vb), 'fr', { numeric: true, sensitivity: 'base' });
      }
      if (cmp !== 0) return s.dir === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
}

export function computeColumnSummary(
  rows: DbRow[],
  prop: DbPropertyDef,
  db: NotionDatabase,
  allDbs: NotionDatabase[],
): string {
  const agg = prop.summaryAgg ?? (prop.type === 'number' ? 'sum' : prop.type === 'checkbox' ? 'pct_checked' : 'none');
  if (agg === 'none') return '';
  if (agg === 'count') return `${rows.length} lignes`;
  const vals = rows.map((r) => resolveRowCellValue(r, prop, db, allDbs));
  if (agg === 'pct_checked') {
    if (rows.length === 0) return '0%';
    const yes = vals.filter(Boolean).length;
    return `${Math.round((yes / rows.length) * 100)}% cochés`;
  }
  if (agg === 'unique') {
    return `${new Set(vals.map(formatCellText).filter(Boolean)).size} uniques`;
  }
  const nums = vals.map((v) => Number(v)).filter((n) => Number.isFinite(n));
  if (nums.length === 0) return '—';
  if (agg === 'sum') return `Σ ${Number(nums.reduce((a, b) => a + b, 0).toFixed(2))}`;
  if (agg === 'avg') return `μ ${(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1)}`;
  if (agg === 'min') return `Min ${Math.min(...nums)}`;
  if (agg === 'max') return `Max ${Math.max(...nums)}`;
  return '';
}

export function syncBidirectionalRelation(
  dbs: NotionDatabase[],
  _sourceDbId: string,
  sourceRowId: string,
  relProp: DbPropertyDef,
  nextRelatedRowIds: string[],
): NotionDatabase[] {
  if (!relProp.relationDbId || !relProp.reversePropId) return dbs;
  const targetSet = new Set(nextRelatedRowIds);
  return dbs.map((db) => {
    if (db.id !== relProp.relationDbId) return db;
    return {
      ...db,
      rows: db.rows.map((r) => {
        const cur = Array.isArray(r.cells[relProp.reversePropId!])
          ? (r.cells[relProp.reversePropId!] as string[])
          : [];
        const has = cur.includes(sourceRowId);
        const shouldHave = targetSet.has(r.id);
        if (has === shouldHave) return r;
        const updated = shouldHave ? [...cur, sourceRowId] : cur.filter((id) => id !== sourceRowId);
        return { ...r, cells: { ...r.cells, [relProp.reversePropId!]: updated } };
      }),
    };
  });
}

export function applyDbAutomationsOnRowChange(
  db: NotionDatabase,
  prevRow: DbRow | undefined,
  nextRow: DbRow,
): { row: DbRow; notifications: Array<{ title: string; body: string }> } {
  let row = { ...nextRow, cells: { ...nextRow.cells } };
  const notifications: Array<{ title: string; body: string }> = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const rule of db.automations) {
    if (!rule.enabled) continue;
    const prevVal = formatCellText(prevRow?.cells[rule.triggerPropId]);
    const nextVal = formatCellText(row.cells[rule.triggerPropId]);
    if (nextVal.toLowerCase() === rule.triggerEquals.trim().toLowerCase() && prevVal !== nextVal) {
      if (rule.actionType === 'set_date_today' && rule.targetPropId) {
        row.cells[rule.targetPropId] = today;
      } else if (rule.actionType === 'set_prop' && rule.targetPropId) {
        row.cells[rule.targetPropId] = rule.targetValue ?? '';
      } else if (rule.actionType === 'notify') {
        const titleCell = formatCellText(row.cells[db.properties[0]?.id ?? 'title']) || 'Ligne modifiée';
        notifications.push({
          title: rule.notifyTitle || `Automatisation — ${db.name}`,
          body: `« ${titleCell} » → ${rule.triggerEquals}`,
        });
      }
    }
  }
  return { row, notifications };
}

export function createStarterDatabases(): NotionDatabase[] {
  const now = new Date().toISOString().slice(0, 19);
  const dOffset = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

  const projectsDb: NotionDatabase = {
    id: 'db_projets',
    name: 'Projets',
    icon: '🚀',
    description: 'Projets liés dynamiquement à la base Tâches via Relations, Rollups & Formules.',
    properties: [
      { id: 'p_name', name: 'Projet', type: 'text' },
      { id: 'p_status', name: 'Statut', type: 'status', options: ['À faire', 'En cours', 'En revue', 'Terminé'] },
      { id: 'p_owner', name: 'Responsable', type: 'person' },
      { id: 'p_dates', name: 'Période', type: 'date_range' },
      { id: 'p_budget', name: 'Budget €', type: 'number', summaryAgg: 'sum' },
      { id: 'p_tasks', name: 'Tâches liées', type: 'relation', relationDbId: 'db_taches', reversePropId: 't_project' },
      {
        id: 'p_done_pct',
        name: '% Terminé (Rollup)',
        type: 'rollup',
        rollupRelationPropId: 'p_tasks',
        rollupTargetPropId: 't_done',
        rollupAgg: 'pct_done',
      },
      {
        id: 'p_prog_bar',
        name: 'Progression',
        type: 'formula',
        formulaExpr: 'progressBar(prop("% Terminé (Rollup)"), 100)',
      },
    ],
    rows: [
      {
        id: 'prj_1',
        cells: {
          p_name: 'Refonte Notes Pro',
          p_status: 'En cours',
          p_owner: 'Vous',
          p_dates: { start: dOffset(-2), end: dOffset(10) },
          p_budget: 2400,
          p_tasks: ['tsk_1', 'tsk_2'],
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prj_2',
        cells: {
          p_name: 'Audit Oracle SQL',
          p_status: 'À faire',
          p_owner: 'Équipe Data',
          p_dates: { start: dOffset(3), end: dOffset(14) },
          p_budget: 1500,
          p_tasks: ['tsk_3'],
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
    views: [
      { id: 'pv_table', name: 'Tableau', kind: 'table', sorts: [] },
      { id: 'pv_kanban', name: 'Kanban', kind: 'kanban', groupByPropId: 'p_status' },
      { id: 'pv_timeline', name: 'Timeline', kind: 'timeline', datePropId: 'p_dates', endDatePropId: 'p_dates' },
      { id: 'pv_chart', name: 'Graphiques', kind: 'chart', chartKind: 'bar', chartGroupPropId: 'p_status', chartValuePropId: 'p_budget' },
    ],
    automations: [
      {
        id: 'auto_p1',
        name: 'Notifier quand projet terminé',
        enabled: true,
        triggerPropId: 'p_status',
        triggerEquals: 'Terminé',
        actionType: 'notify',
        notifyTitle: 'Projet terminé 🎉',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  const tasksDb: NotionDatabase = {
    id: 'db_taches',
    name: 'Tâches & Livrables',
    icon: '✅',
    description: 'Tâches typées avec dépendances, échéances, formulaires et synchronisation vers Projets.',
    properties: [
      { id: 't_name', name: 'Tâche', type: 'text' },
      { id: 't_status', name: 'Statut', type: 'status', options: ['À faire', 'En cours', 'En revue', 'Terminé'] },
      { id: 't_done', name: 'Fait', type: 'checkbox', summaryAgg: 'pct_checked' },
      { id: 't_tags', name: 'Étiquettes', type: 'multi_select', options: ['Frontend', 'Rust', 'SQL', 'Urgent'] },
      { id: 't_due', name: 'Échéance', type: 'date' },
      { id: 't_end', name: 'Fin', type: 'date' },
      { id: 't_hours', name: 'Heures', type: 'number', summaryAgg: 'sum' },
      { id: 't_email', name: 'Contact', type: 'email' },
      { id: 't_url', name: 'Lien', type: 'url' },
      { id: 't_project', name: 'Projet', type: 'relation', relationDbId: 'db_projets', reversePropId: 'p_tasks' },
    ],
    rows: [
      {
        id: 'tsk_1',
        cells: {
          t_name: 'Moteur formules & rollups',
          t_status: 'Terminé',
          t_done: true,
          t_tags: ['Rust', 'Frontend'],
          t_due: dOffset(-2),
          t_end: dOffset(1),
          t_hours: 6,
          t_email: 'dev@notebook.local',
          t_url: 'https://notebook.local',
          t_project: ['prj_1'],
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tsk_2',
        parentRowId: 'tsk_1',
        dependsOnIds: ['tsk_1'],
        cells: {
          t_name: 'Canvas infini & Embeds',
          t_status: 'En cours',
          t_done: false,
          t_tags: ['Frontend'],
          t_due: dOffset(1),
          t_end: dOffset(6),
          t_hours: 8,
          t_project: ['prj_1'],
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tsk_3',
        cells: {
          t_name: 'Optimiser requêtes PL/SQL',
          t_status: 'À faire',
          t_done: false,
          t_tags: ['SQL', 'Urgent'],
          t_due: dOffset(3),
          t_end: dOffset(8),
          t_hours: 5,
          t_project: ['prj_2'],
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
    views: [
      { id: 'tv_table', name: 'Tableau', kind: 'table', sorts: [] },
      { id: 'tv_kanban', name: 'Kanban', kind: 'kanban', groupByPropId: 't_status' },
      { id: 'tv_cal', name: 'Calendrier', kind: 'calendar', datePropId: 't_due', calendarSpan: 'month' },
      { id: 'tv_gantt', name: 'Timeline / Gantt', kind: 'timeline', datePropId: 't_due', endDatePropId: 't_end' },
      { id: 'tv_gal', name: 'Galerie', kind: 'gallery' },
      { id: 'tv_list', name: 'Liste', kind: 'list' },
      { id: 'tv_chart', name: 'Graphiques', kind: 'chart', chartKind: 'bar', chartGroupPropId: 't_status', chartValuePropId: 't_hours' },
      { id: 'tv_form', name: 'Formulaire', kind: 'form' },
    ],
    automations: [
      {
        id: 'auto_t1',
        name: 'Statut Terminé → Date fin = Aujourd\'hui',
        enabled: true,
        triggerPropId: 't_status',
        triggerEquals: 'Terminé',
        actionType: 'set_date_today',
        targetPropId: 't_end',
      },
      {
        id: 'auto_t2',
        name: 'Statut Terminé → Notification',
        enabled: true,
        triggerPropId: 't_status',
        triggerEquals: 'Terminé',
        actionType: 'notify',
        notifyTitle: 'Tâche terminée ✓',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  return [projectsDb, tasksDb];
}

export function createMedicalItemsTrackerDatabase(): NotionDatabase {
  const now = new Date().toISOString().slice(0, 19);
  const dOffset = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  return {
    id: `db_med_items_${Date.now().toString(36)}`,
    name: 'Suivi Items Médecine (R1 → R3)',
    icon: '🩺',
    description: 'Tableau Kanban & suivi des révisions par tours R1 / R2 / R3, discipline et score QCM.',
    properties: [
      { id: 'med_num', name: 'N° Item', type: 'text' },
      { id: 'med_title', name: 'Intitulé / Pathologie', type: 'text' },
      {
        id: 'med_disc',
        name: 'Discipline',
        type: 'select',
        options: ['Cardiologie', 'Pneumologie', 'Neurologie', 'Hépato-Gastro', 'Néphrologie', 'Endocrinologie', 'Urgences / Réa', 'Pédiatrie', 'Hématologie'],
      },
      {
        id: 'med_tour',
        name: 'Tour (R1→R3)',
        type: 'status',
        options: ['Non vu', 'R1 (Compréhension)', 'R2 (Consolidation)', 'R3 (Maîtrise)', 'Maîtrisé ✓'],
      },
      { id: 'med_rang', name: 'Rang', type: 'select', options: ['Rang A', 'Rang B', 'A + B'] },
      { id: 'med_qcm', name: 'Score QCM (%)', type: 'number', summaryAgg: 'avg' },
      { id: 'med_next', name: 'Prochaine révision', type: 'date' },
      { id: 'med_done', name: 'Fiche prête', type: 'checkbox', summaryAgg: 'pct_checked' },
    ],
    rows: [
      {
        id: 'med_r1',
        cells: {
          med_num: 'Item 339',
          med_title: 'Syndrome coronarien aigu (SCA ST+ / non ST+)',
          med_disc: 'Cardiologie',
          med_tour: 'R2 (Consolidation)',
          med_rang: 'A + B',
          med_qcm: 82,
          med_next: dOffset(2),
          med_done: true,
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'med_r2',
        cells: {
          med_num: 'Item 226',
          med_title: 'Thrombose veineuse profonde & Embolie pulmonaire',
          med_disc: 'Pneumologie',
          med_tour: 'R1 (Compréhension)',
          med_rang: 'Rang A',
          med_qcm: 65,
          med_next: dOffset(1),
          med_done: true,
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'med_r3',
        cells: {
          med_num: 'Item 332',
          med_title: 'État de choc & Sepsis / qSOFA',
          med_disc: 'Urgences / Réa',
          med_tour: 'R3 (Maîtrise)',
          med_rang: 'Rang A',
          med_qcm: 91,
          med_next: dOffset(6),
          med_done: true,
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'med_r4',
        cells: {
          med_num: 'Item 267',
          med_title: 'Troubles acido-basiques & hydro-électrolytiques',
          med_disc: 'Néphrologie',
          med_tour: 'Non vu',
          med_rang: 'A + B',
          med_qcm: 0,
          med_next: dOffset(0),
          med_done: false,
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
    views: [
      { id: 'mv_kanban', name: 'Kanban R1 → R3', kind: 'kanban', groupByPropId: 'med_tour' },
      { id: 'mv_table', name: 'Tableau complet', kind: 'table', sorts: [{ propId: 'med_qcm', dir: 'asc' }] },
      { id: 'mv_disc', name: 'Par Discipline', kind: 'kanban', groupByPropId: 'med_disc' },
      { id: 'mv_chart', name: 'Maîtrise QCM %', kind: 'chart', chartKind: 'bar', chartGroupPropId: 'med_disc', chartValuePropId: 'med_qcm' },
    ],
    automations: [
      {
        id: 'auto_med_1',
        name: 'Maîtrisé ✓ → Notification',
        enabled: true,
        triggerPropId: 'med_tour',
        triggerEquals: 'Maîtrisé ✓',
        actionType: 'notify',
        notifyTitle: 'Item maîtrisé ✓ — Prêt pour examen',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}
