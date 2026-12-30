import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  ExternalLink,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import {
  computeColumnSummary,
  extractDateBounds,
  formatCellText,
  resolveRowCellValue,
  type DbPropertyDef,
  type DbRow,
  type DbSavedView,
  type DbSummaryAgg,
  type NotionDatabase,
} from '../utils/relationalDbEngine';

interface DbViewsRendererProps {
  db: NotionDatabase;
  view: DbSavedView;
  rows: DbRow[];
  allDbs: NotionDatabase[];
  theme: NotesThemePreset;
  compact?: boolean;
  onUpdateCell: (rowId: string, propId: string, val: unknown) => void;
  onUpdateRowMeta?: (rowId: string, patch: Partial<Pick<DbRow, 'parentRowId' | 'dependsOnIds' | 'coverUrl'>>) => void;
  onAddRow: (initialCells?: Record<string, unknown>, parentRowId?: string | null) => void;
  onDeleteRow?: (rowId: string) => void;
  onUpdatePropertyMeta?: (propId: string, patch: Partial<DbPropertyDef>) => void;
}

const SUMMARY_CYCLE: DbSummaryAgg[] = ['none', 'count', 'sum', 'avg', 'pct_checked', 'unique', 'min', 'max'];

export const DbViewsRenderer: React.FC<DbViewsRendererProps> = ({
  db,
  view,
  rows,
  allDbs,
  theme,
  compact = false,
  onUpdateCell,
  onUpdateRowMeta,
  onAddRow,
  onDeleteRow,
  onUpdatePropertyMeta,
}) => {
  const [dragRowId, setDragRowId] = useState<string | null>(null);
  const [calCursor, setCalCursor] = useState<Date>(() => new Date());
  const [relPicker, setRelPicker] = useState<{ rowId: string; prop: DbPropertyDef } | null>(null);
  const [formCells, setFormCells] = useState<Record<string, unknown>>({});
  const [formSubmitted, setFormSubmitted] = useState(false);

  const visibleProps = useMemo(() => {
    const hidden = new Set(view.hiddenPropIds ?? []);
    return db.properties.filter((p) => !hidden.has(p.id));
  }, [db.properties, view.hiddenPropIds]);

  const titleProp = db.properties[0];

  const renderCellEditor = (row: DbRow, prop: DbPropertyDef) => {
    const val = resolveRowCellValue(row, prop, db, allDbs);

    if (prop.type === 'formula' || prop.type === 'rollup') {
      return (
        <span className="font-mono text-[11px]" style={{ color: theme.accent }}>
          {prop.type === 'rollup' && prop.rollupAgg === 'pct_done' ? `${val}%` : formatCellText(val)}
        </span>
      );
    }

    if (prop.type === 'checkbox') {
      return (
        <input
          type="checkbox"
          checked={Boolean(val)}
          onChange={(e) => onUpdateCell(row.id, prop.id, e.target.checked)}
          className="accent-rose-500 cursor-pointer"
        />
      );
    }

    if (prop.type === 'select' || prop.type === 'status') {
      const opts = prop.options?.length ? prop.options : ['À faire', 'En cours', 'En revue', 'Terminé'];
      return (
        <select
          value={String(val ?? opts[0] ?? '')}
          onChange={(e) => onUpdateCell(row.id, prop.id, e.target.value)}
          className="px-1.5 py-0.5 rounded border bg-transparent text-[11px] outline-none cursor-pointer max-w-full"
          style={{ borderColor: theme.border, background: theme.appBg }}
        >
          {opts.map((o) => (
            <option key={o} value={o} style={{ background: '#18181b', color: '#f4f4f5' }}>
              {o}
            </option>
          ))}
        </select>
      );
    }

    if (prop.type === 'multi_select') {
      const chosen = Array.isArray(val) ? val.map(String) : [];
      const opts = prop.options?.length ? prop.options : ['Frontend', 'Rust', 'SQL', 'Urgent'];
      return (
        <div className="flex flex-wrap items-center gap-1">
          {opts.map((opt) => {
            const active = chosen.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                onClick={() =>
                  onUpdateCell(
                    row.id,
                    prop.id,
                    active ? chosen.filter((x) => x !== opt) : [...chosen, opt],
                  )
                }
                className="px-1.5 py-0.2 rounded-full text-[10px] border cursor-pointer"
                style={{
                  background: active ? theme.accentSoft : 'transparent',
                  borderColor: active ? theme.accent : theme.border,
                  color: active ? theme.accent : theme.muted,
                }}
              >
                {opt}
              </button>
            );
          })}
        </div>
      );
    }

    if (prop.type === 'date') {
      return (
        <input
          type="date"
          value={String(val ?? '').slice(0, 10)}
          onChange={(e) => onUpdateCell(row.id, prop.id, e.target.value)}
          className="bg-transparent text-[11px] outline-none"
        />
      );
    }

    if (prop.type === 'date_range') {
      const { start, end } = extractDateBounds(val);
      return (
        <div className="flex items-center gap-1 text-[10px]">
          <input
            type="date"
            value={start}
            onChange={(e) => onUpdateCell(row.id, prop.id, { start: e.target.value, end: end || e.target.value })}
            className="bg-transparent outline-none w-[102px]"
          />
          <span>→</span>
          <input
            type="date"
            value={end}
            onChange={(e) => onUpdateCell(row.id, prop.id, { start: start || e.target.value, end: e.target.value })}
            className="bg-transparent outline-none w-[102px]"
          />
        </div>
      );
    }

    if (prop.type === 'relation') {
      const relIds = Array.isArray(val) ? val.map(String) : [];
      const targetDb = allDbs.find((d) => d.id === prop.relationDbId);
      const firstPropId = targetDb?.properties[0]?.id ?? 'id';
      const labels = relIds.map(
        (id) => formatCellText(targetDb?.rows.find((r) => r.id === id)?.cells[firstPropId]) || id.slice(0, 6),
      );
      return (
        <button
          type="button"
          onClick={() => setRelPicker({ rowId: row.id, prop })}
          className="px-1.5 py-0.5 rounded border text-[10px] hover:opacity-85 cursor-pointer truncate max-w-[160px]"
          style={{ borderColor: theme.border, background: theme.accentSoft, color: theme.accent }}
          title="Modifier les relations bidirectionnelles"
        >
          {labels.length > 0 ? labels.join(', ') : '+ Lier'}
        </button>
      );
    }

    if (prop.type === 'number') {
      return (
        <input
          type="number"
          value={val === undefined || val === null ? '' : String(val)}
          onChange={(e) => onUpdateCell(row.id, prop.id, e.target.value === '' ? '' : Number(e.target.value))}
          className="w-20 bg-transparent outline-none text-[11px] font-mono"
        />
      );
    }

    const inputType = prop.type === 'email' ? 'email' : prop.type === 'url' ? 'url' : prop.type === 'phone' ? 'tel' : 'text';
    return (
      <div className="flex items-center gap-1">
        <input
          type={inputType}
          value={String(val ?? '')}
          onChange={(e) => onUpdateCell(row.id, prop.id, e.target.value)}
          placeholder="—"
          className="w-full min-w-[90px] bg-transparent outline-none text-[11px]"
        />
        {prop.type === 'url' && typeof val === 'string' && /^https?:\/\//i.test(val) && (
          <a href={val} target="_blank" rel="noreferrer" style={{ color: theme.accent }} title={val}>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    );
  };

  // Ordered parent/child hierarchy for sub-items indentation
  const hierarchicalRows = useMemo(() => {
    const byParent = new Map<string, DbRow[]>();
    const rowSet = new Set(rows.map((r) => r.id));
    for (const r of rows) {
      const pid = r.parentRowId && rowSet.has(r.parentRowId) ? r.parentRowId : '__root__';
      const arr = byParent.get(pid) ?? [];
      arr.push(r);
      byParent.set(pid, arr);
    }
    const out: Array<{ row: DbRow; depth: number }> = [];
    const walk = (pid: string, depth: number) => {
      for (const r of byParent.get(pid) ?? []) {
        out.push({ row: r, depth });
        if (depth < 4) walk(r.id, depth + 1);
      }
    };
    walk('__root__', 0);
    return out;
  }, [rows]);

  return (
    <div className="relative">
      {/* 1. TABLE VIEW with Footer Summaries & Sub-items */}
      {view.kind === 'table' && (
        <div className="overflow-x-auto rounded-xl border" style={{ borderColor: theme.border }}>
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr style={{ background: theme.sidebarBg }}>
                {visibleProps.map((p) => (
                  <th key={p.id} className="px-2.5 py-2 border-b font-semibold whitespace-nowrap" style={{ borderColor: theme.border, color: theme.heading }}>
                    {p.name}
                    <span className="ml-1 text-[9px] opacity-55">({p.type})</span>
                  </th>
                ))}
                {!compact && onDeleteRow && <th className="w-16 px-2 py-2 border-b" style={{ borderColor: theme.border }} />}
              </tr>
            </thead>
            <tbody>
              {hierarchicalRows.map(({ row, depth }) => (
                <tr key={row.id} className="border-b hover:bg-white/[0.03]" style={{ borderColor: theme.border }}>
                  {visibleProps.map((p, idx) => (
                    <td key={p.id} className="px-2.5 py-1.5 border-r last:border-r-0 align-middle" style={{ borderColor: theme.border }}>
                      <div className="flex items-center gap-1" style={{ paddingLeft: idx === 0 ? `${depth * 14}px` : 0 }}>
                        {idx === 0 && depth > 0 && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                        {renderCellEditor(row, p)}
                      </div>
                    </td>
                  ))}
                  {!compact && onDeleteRow && (
                    <td className="px-1.5 py-1 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onAddRow({ [titleProp?.id ?? 'name']: 'Sous-élément' }, row.id)}
                        className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                        title="Ajouter un sous-élément imbriqué"
                      >
                        <CornerDownRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRow(row.id)}
                        className="p-1 text-rose-400 opacity-65 hover:opacity-100 cursor-pointer"
                        title="Supprimer cette ligne"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background: theme.sidebarBg }}>
                {visibleProps.map((p) => {
                  const summary = computeColumnSummary(rows, p, db, allDbs);
                  return (
                    <td key={p.id} className="px-2.5 py-1.5 text-[10px] font-semibold" style={{ color: theme.accent }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (!onUpdatePropertyMeta) return;
                          const cur = p.summaryAgg ?? 'none';
                          const next = SUMMARY_CYCLE[(SUMMARY_CYCLE.indexOf(cur) + 1) % SUMMARY_CYCLE.length];
                          onUpdatePropertyMeta(p.id, { summaryAgg: next });
                        }}
                        className="cursor-pointer hover:underline"
                        title="Cliquer pour changer le calcul en pied de colonne (Somme, Moyenne, % cochés, Uniques...)"
                      >
                        {summary || '+ Calcul'}
                      </button>
                    </td>
                  );
                })}
                {!compact && onDeleteRow && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* 2. KANBAN BOARD with HTML5 Drag-and-Drop & Sub-groups */}
      {view.kind === 'kanban' && (() => {
        const groupProp = db.properties.find((p) => p.id === view.groupByPropId)
          ?? db.properties.find((p) => p.type === 'status' || p.type === 'select')
          ?? titleProp;
        const columns = groupProp?.options?.length
          ? groupProp.options
          : Array.from(new Set(rows.map((r) => formatCellText(r.cells[groupProp?.id ?? '']) || 'Sans valeur')));
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {columns.map((col) => {
              const colRows = rows.filter(
                (r) => (formatCellText(r.cells[groupProp?.id ?? '']) || columns[0]) === col,
              );
              return (
                <div
                  key={col}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragRowId && groupProp) {
                      onUpdateCell(dragRowId, groupProp.id, col);
                      setDragRowId(null);
                    }
                  }}
                  className="rounded-xl border p-2.5 flex flex-col min-h-[220px]"
                  style={{ borderColor: theme.border, background: theme.appBg }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-xs" style={{ color: theme.heading }}>{col}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: theme.accentSoft, color: theme.accent }}>
                      {colRows.length}
                    </span>
                  </div>
                  <div className="space-y-2 flex-1">
                    {colRows.map((row) => (
                      <div
                        key={row.id}
                        draggable
                        onDragStart={() => setDragRowId(row.id)}
                        className="p-2.5 rounded-lg border cursor-grab active:cursor-grabbing space-y-1.5"
                        style={{ background: theme.cardBg, borderColor: theme.border }}
                      >
                        <div className="font-semibold text-xs" style={{ color: theme.heading }}>
                          {formatCellText(row.cells[titleProp?.id ?? '']) || 'Sans titre'}
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[10px] opacity-80">
                          {visibleProps.slice(1, 4).map((p) => (
                            <span key={p.id} className="px-1.5 py-0.5 rounded border" style={{ borderColor: theme.border }}>
                              {p.name}: {formatCellText(resolveRowCellValue(row, p, db, allDbs)) || '—'}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddRow(groupProp ? { [groupProp.id]: col } : {})}
                    className="mt-2 py-1 rounded-lg border border-dashed text-[11px] hover:opacity-85 cursor-pointer"
                    style={{ borderColor: theme.border, color: theme.accent }}
                  >
                    + Ajouter dans « {col} »
                  </button>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* 3. CALENDAR VIEW */}
      {view.kind === 'calendar' && (() => {
        const dateProp = db.properties.find((p) => p.id === view.datePropId)
          ?? db.properties.find((p) => p.type === 'date' || p.type === 'date_range');
        const yr = calCursor.getFullYear();
        const mo = calCursor.getMonth();
        const firstDay = new Date(yr, mo, 1);
        const startOffset = (firstDay.getDay() + 6) % 7;
        const daysInMonth = new Date(yr, mo + 1, 0).getDate();
        const cells: Array<number | null> = [
          ...Array.from({ length: startOffset }, () => null),
          ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
        ];
        while (cells.length % 7 !== 0) cells.push(null);

        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-bold text-xs capitalize" style={{ color: theme.heading }}>
                {calCursor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setCalCursor(new Date(yr, mo - 1, 1))} className="p-1 rounded border cursor-pointer" style={{ borderColor: theme.border }}>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => setCalCursor(new Date())} className="px-2 py-0.5 rounded border text-[10px] cursor-pointer" style={{ borderColor: theme.border }}>
                  Aujourd’hui
                </button>
                <button type="button" onClick={() => setCalCursor(new Date(yr, mo + 1, 1))} className="p-1 rounded border cursor-pointer" style={{ borderColor: theme.border }}>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-[10px]">
              {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d) => (
                <div key={d} className="text-center font-semibold py-1 opacity-70">{d}</div>
              ))}
              {cells.map((day, idx) => {
                if (!day) return <div key={`empty-${idx}`} className="h-20 rounded border opacity-25" style={{ borderColor: theme.border }} />;
                const ymd = `${yr}-${String(mo + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayRows = dateProp
                  ? rows.filter((r) => {
                      const b = extractDateBounds(r.cells[dateProp.id]);
                      return b.start && (b.start === ymd || (b.start <= ymd && ymd <= b.end));
                    })
                  : [];
                return (
                  <div key={ymd} className="h-20 rounded-lg border p-1 flex flex-col overflow-hidden" style={{ borderColor: theme.border, background: theme.appBg }}>
                    <div className="flex items-center justify-between text-[10px] mb-0.5">
                      <span className="font-semibold">{day}</span>
                      {dateProp && (
                        <button
                          type="button"
                          onClick={() => onAddRow({ [dateProp.id]: dateProp.type === 'date_range' ? { start: ymd, end: ymd } : ymd })}
                          className="opacity-40 hover:opacity-100 cursor-pointer"
                          title={`Ajouter le ${ymd}`}
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                    <div className="space-y-0.5 overflow-y-auto">
                      {dayRows.map((r) => (
                        <div key={r.id} className="px-1 py-0.5 rounded text-[9px] font-medium truncate" style={{ background: theme.accentSoft, color: theme.accent }}>
                          {formatCellText(r.cells[titleProp?.id ?? '']) || 'Élément'}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* 4. TIMELINE / GANTT VIEW with Dependencies & Sub-items */}
      {view.kind === 'timeline' && (() => {
        const startProp = db.properties.find((p) => p.id === view.datePropId)
          ?? db.properties.find((p) => p.type === 'date' || p.type === 'date_range');
        const endProp = db.properties.find((p) => p.id === view.endDatePropId) ?? startProp;

        const msPerDay = 86_400_000;
        const rowBars = hierarchicalRows.map(({ row, depth }, idx) => {
          const b1 = startProp ? extractDateBounds(row.cells[startProp.id]) : { start: '', end: '' };
          const b2 = endProp ? extractDateBounds(row.cells[endProp.id]) : b1;
          const sStr = b1.start || new Date().toISOString().slice(0, 10);
          const eStr = b2.end || b1.end || sStr;
          const sMs = Date.parse(sStr) || Date.now();
          const eMs = Math.max(sMs + msPerDay, Date.parse(eStr) || sMs + msPerDay);
          return { row, depth, idx, sStr, eStr, sMs, eMs };
        });

        const minMs = rowBars.length ? Math.min(...rowBars.map((b) => b.sMs)) - msPerDay : Date.now() - msPerDay;
        const maxMs = rowBars.length ? Math.max(...rowBars.map((b) => b.eMs)) + 2 * msPerDay : Date.now() + 14 * msPerDay;
        const spanMs = Math.max(7 * msPerDay, maxMs - minMs);
        const byIdBar = new Map(rowBars.map((b) => [b.row.id, b]));

        return (
          <div className="rounded-xl border p-3 overflow-x-auto" style={{ borderColor: theme.border, background: theme.appBg }}>
            <div className="text-[10px] mb-2 opacity-75">
              Timeline / Gantt — Cliquez « Lier dép. » sur une barre pour tracer une dépendance SVG entre tâches.
            </div>
            <div className="relative min-w-[680px]">
              {/* SVG Dependency Arrows */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 1000 ${Math.max(100, rowBars.length * 36)}`} preserveAspectRatio="none">
                {rowBars.flatMap((b) =>
                  (b.row.dependsOnIds ?? []).map((depId) => {
                    const pred = byIdBar.get(depId);
                    if (!pred) return null;
                    const x1 = 220 + ((pred.eMs - minMs) / spanMs) * 760;
                    const y1 = pred.idx * 36 + 18;
                    const x2 = 220 + ((b.sMs - minMs) / spanMs) * 760;
                    const y2 = b.idx * 36 + 18;
                    return (
                      <path
                        key={`${depId}-${b.row.id}`}
                        d={`M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`}
                        fill="none"
                        stroke={theme.accent}
                        strokeWidth={2}
                        strokeDasharray="4 2"
                      />
                    );
                  }),
                )}
              </svg>
              <div className="space-y-1.5 relative">
                {rowBars.map(({ row, depth, sMs, eMs, sStr, eStr }) => {
                  const leftPct = ((sMs - minMs) / spanMs) * 100;
                  const widthPct = Math.max(4, ((eMs - sMs) / spanMs) * 100);
                  return (
                    <div key={row.id} className="h-[30px] flex items-center gap-2 text-[11px]">
                      <div className="w-[210px] shrink-0 truncate font-medium flex items-center gap-1" style={{ paddingLeft: `${depth * 12}px` }}>
                        {depth > 0 && <CornerDownRight className="w-3 h-3 opacity-60 shrink-0" />}
                        <span className="truncate">{formatCellText(row.cells[titleProp?.id ?? '']) || 'Tâche'}</span>
                      </div>
                      <div className="flex-1 h-5 rounded relative" style={{ background: theme.cardBg }}>
                        <div
                          className="absolute top-0.5 bottom-0.5 rounded-md px-1.5 flex items-center justify-between text-[9px] font-semibold text-white overflow-hidden"
                          style={{ left: `${leftPct}%`, width: `${widthPct}%`, background: theme.accent }}
                          title={`${sStr} → ${eStr}`}
                        >
                          <span className="truncate">{sStr.slice(5)}</span>
                          {onUpdateRowMeta && rowBars.length > 1 && (
                            <select
                              value={row.dependsOnIds?.[0] ?? ''}
                              onChange={(e) =>
                                onUpdateRowMeta(row.id, {
                                  dependsOnIds: e.target.value ? [e.target.value] : [],
                                })
                              }
                              className="bg-black/30 text-[9px] rounded outline-none ml-1 max-w-[65px]"
                              title="Dépend de..."
                            >
                              <option value="">Dép.</option>
                              {rows
                                .filter((o) => o.id !== row.id)
                                .map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {formatCellText(o.cells[titleProp?.id ?? '']).slice(0, 14)}
                                  </option>
                                ))}
                            </select>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 5. GALLERY VIEW */}
      {view.kind === 'gallery' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {rows.map((row) => {
            const urlVal = db.properties.find((p) => p.type === 'url' || p.type === 'file');
            const mediaUrl = row.coverUrl || (urlVal ? String(row.cells[urlVal.id] ?? '') : '');
            const looksImage = /\.(png|jpe?g|webp|gif|svg)$/i.test(mediaUrl) || mediaUrl.startsWith('data:image');
            return (
              <div key={row.id} className="rounded-xl border overflow-hidden flex flex-col" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div className="h-24 flex items-center justify-center relative overflow-hidden" style={{ background: theme.sidebarBg }}>
                  {looksImage ? (
                    <img src={mediaUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-2xl opacity-70">{db.icon}</div>
                  )}
                </div>
                <div className="p-3 space-y-1.5">
                  <div className="font-bold text-xs truncate" style={{ color: theme.heading }}>
                    {formatCellText(row.cells[titleProp?.id ?? '']) || 'Sans titre'}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {visibleProps.slice(1, 5).map((p) => (
                      <span key={p.id} className="px-1.5 py-0.5 rounded text-[10px]" style={{ background: theme.cardBg, color: theme.muted }}>
                        {p.name}: <strong style={{ color: theme.text }}>{formatCellText(resolveRowCellValue(row, p, db, allDbs)) || '—'}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. LIST VIEW */}
      {view.kind === 'list' && (
        <div className="divide-y rounded-xl border" style={{ borderColor: theme.border, background: theme.appBg }}>
          {rows.map((row) => (
            <div key={row.id} className="px-3 py-2 flex items-center justify-between gap-3 text-xs hover:bg-white/[0.03]">
              <div className="flex items-center gap-2 min-w-0">
                <CheckSquare className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                <span className="font-semibold truncate" style={{ color: theme.heading }}>
                  {formatCellText(row.cells[titleProp?.id ?? '']) || 'Sans titre'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] shrink-0 opacity-80">
                {visibleProps.slice(1, 4).map((p) => (
                  <span key={p.id}>{formatCellText(resolveRowCellValue(row, p, db, allDbs)) || '—'}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 7. CHART VIEW (Bar / Line / Pie SVG) */}
      {view.kind === 'chart' && (() => {
        const gProp = db.properties.find((p) => p.id === view.chartGroupPropId)
          ?? db.properties.find((p) => p.type === 'status' || p.type === 'select')
          ?? titleProp;
        const vProp = db.properties.find((p) => p.id === view.chartValuePropId)
          ?? db.properties.find((p) => p.type === 'number' || p.type === 'rollup');
        const buckets = new Map<string, number>();
        for (const r of rows) {
          const k = formatCellText(gProp ? resolveRowCellValue(r, gProp, db, allDbs) : '') || 'Autre';
          const v = vProp ? Number(resolveRowCellValue(r, vProp, db, allDbs)) || 0 : 1;
          buckets.set(k, (buckets.get(k) ?? 0) + v);
        }
        const series = Array.from(buckets.entries());
        const maxV = Math.max(1, ...series.map(([, v]) => v));
        const totalV = Math.max(1, series.reduce((acc, [, v]) => acc + v, 0));
        const chartKind = view.chartKind ?? 'bar';
        const palette = [theme.accent, '#38bdf8', '#10b981', '#f59e0b', '#a855f7', '#ec4899'];

        return (
          <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: theme.border, background: theme.appBg }}>
            <div className="flex items-center justify-between text-xs font-semibold" style={{ color: theme.heading }}>
              <span>{gProp?.name} → {vProp ? vProp.name : 'Nombre d’éléments'} ({chartKind})</span>
            </div>
            {chartKind === 'bar' && (
              <div className="flex items-end gap-4 h-44 pt-4">
                {series.map(([label, val], idx) => (
                  <div key={label} className="flex-1 flex flex-col items-center h-full justify-end gap-1">
                    <span className="text-[10px] font-bold" style={{ color: theme.heading }}>{val}</span>
                    <div
                      className="w-full max-w-[54px] rounded-t-lg transition-all"
                      style={{ height: `${Math.max(8, (val / maxV) * 100)}%`, background: palette[idx % palette.length] }}
                    />
                    <span className="text-[10px] truncate max-w-full opacity-80">{label}</span>
                  </div>
                ))}
              </div>
            )}
            {chartKind === 'line' && series.length > 0 && (
              <svg viewBox="0 0 500 160" className="w-full h-44">
                <polyline
                  fill="none"
                  stroke={theme.accent}
                  strokeWidth={3}
                  points={series
                    .map(([, val], idx) => {
                      const x = series.length === 1 ? 250 : 30 + (idx / (series.length - 1)) * 440;
                      const y = 135 - (val / maxV) * 110;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
                {series.map(([label, val], idx) => {
                  const x = series.length === 1 ? 250 : 30 + (idx / (series.length - 1)) * 440;
                  const y = 135 - (val / maxV) * 110;
                  return (
                    <g key={label}>
                      <circle cx={x} cy={y} r={5} fill={theme.accent} />
                      <text x={x} y={155} textAnchor="middle" fill={theme.muted} fontSize="10">{label}</text>
                      <text x={x} y={y - 8} textAnchor="middle" fill={theme.heading} fontSize="10">{val}</text>
                    </g>
                  );
                })}
              </svg>
            )}
            {chartKind === 'pie' && (
              <div className="flex flex-wrap items-center gap-6">
                <svg viewBox="-1.2 -1.2 2.4 2.4" className="w-40 h-40">
                  {(() => {
                    let cum = 0;
                    return series.map(([label, val], idx) => {
                      const start = cum;
                      const frac = val / totalV;
                      cum += frac;
                      if (frac >= 0.999) {
                        return <circle key={label} r={1} fill={palette[idx % palette.length]} />;
                      }
                      const a0 = start * 2 * Math.PI - Math.PI / 2;
                      const a1 = cum * 2 * Math.PI - Math.PI / 2;
                      const x0 = Math.cos(a0);
                      const y0 = Math.sin(a0);
                      const x1 = Math.cos(a1);
                      const y1 = Math.sin(a1);
                      const large = frac > 0.5 ? 1 : 0;
                      return (
                        <path
                          key={label}
                          d={`M 0 0 L ${x0} ${y0} A 1 1 0 ${large} 1 ${x1} ${y1} Z`}
                          fill={palette[idx % palette.length]}
                        />
                      );
                    });
                  })()}
                </svg>
                <div className="space-y-1 text-xs">
                  {series.map(([label, val], idx) => (
                    <div key={label} className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-sm inline-block" style={{ background: palette[idx % palette.length] }} />
                      <span>{label}</span>
                      <span className="font-bold" style={{ color: theme.heading }}>{val} ({Math.round((val / totalV) * 100)}%)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* 8. NATIVE FORM VIEW */}
      {view.kind === 'form' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAddRow(formCells);
            setFormCells({});
            setFormSubmitted(true);
            window.setTimeout(() => setFormSubmitted(false), 2400);
          }}
          className="max-w-lg mx-auto rounded-xl border p-4 space-y-3"
          style={{ borderColor: theme.border, background: theme.appBg }}
        >
          <div className="font-bold text-sm" style={{ color: theme.heading }}>
            {db.icon} Formulaire — {db.name}
          </div>
          {db.properties
            .filter((p) => p.type !== 'formula' && p.type !== 'rollup' && p.type !== 'relation')
            .map((p) => (
              <div key={p.id} className="space-y-1">
                <label className="block text-[11px] font-semibold" style={{ color: theme.muted }}>{p.name}</label>
                {p.type === 'select' || p.type === 'status' ? (
                  <select
                    value={String(formCells[p.id] ?? p.options?.[0] ?? '')}
                    onChange={(e) => setFormCells((c) => ({ ...c, [p.id]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent text-xs outline-none"
                    style={{ borderColor: theme.border }}
                  >
                    {(p.options ?? ['À faire', 'En cours', 'Terminé']).map((o) => (
                      <option key={o} value={o} style={{ background: '#18181b', color: '#f4f4f5' }}>{o}</option>
                    ))}
                  </select>
                ) : p.type === 'checkbox' ? (
                  <input
                    type="checkbox"
                    checked={Boolean(formCells[p.id])}
                    onChange={(e) => setFormCells((c) => ({ ...c, [p.id]: e.target.checked }))}
                    className="accent-rose-500"
                  />
                ) : (
                  <input
                    type={p.type === 'number' ? 'number' : p.type === 'date' ? 'date' : p.type === 'email' ? 'email' : 'text'}
                    value={String(formCells[p.id] ?? '')}
                    onChange={(e) =>
                      setFormCells((c) => ({
                        ...c,
                        [p.id]: p.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent text-xs outline-none"
                    style={{ borderColor: theme.border }}
                  />
                )}
              </div>
            ))}
          <div className="flex items-center justify-between pt-2">
            {formSubmitted ? (
              <span className="text-[11px] font-semibold text-emerald-400">Ligne ajoutée à la base ✓</span>
            ) : <span />}
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{ background: theme.accent }}
            >
              <Send className="w-3.5 h-3.5" /> Soumettre
            </button>
          </div>
        </form>
      )}

      {/* Relation Picker Popover */}
      {relPicker && (() => {
        const targetDb = allDbs.find((d) => d.id === relPicker.prop.relationDbId);
        const curRow = rows.find((r) => r.id === relPicker.rowId);
        const chosen = Array.isArray(curRow?.cells[relPicker.prop.id])
          ? (curRow!.cells[relPicker.prop.id] as string[])
          : [];
        const tFirst = targetDb?.properties[0]?.id ?? '';
        return (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setRelPicker(null)}>
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-xl border p-4 space-y-2 text-xs"
              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
            >
              <div className="font-bold" style={{ color: theme.heading }}>
                Lier « {relPicker.prop.name} » ↔ {targetDb?.name ?? 'Base'}
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1">
                {targetDb?.rows.map((tr) => {
                  const linked = chosen.includes(tr.id);
                  return (
                    <label key={tr.id} className="flex items-center gap-2 p-1.5 rounded border cursor-pointer" style={{ borderColor: theme.border, background: linked ? theme.accentSoft : theme.appBg }}>
                      <input
                        type="checkbox"
                        checked={linked}
                        onChange={() => {
                          const next = linked ? chosen.filter((x) => x !== tr.id) : [...chosen, tr.id];
                          onUpdateCell(relPicker.rowId, relPicker.prop.id, next);
                        }}
                        className="accent-rose-500"
                      />
                      <span className="truncate">{formatCellText(tr.cells[tFirst]) || tr.id}</span>
                    </label>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={() => setRelPicker(null)} className="px-3 py-1 rounded-lg text-white cursor-pointer" style={{ background: theme.accent }}>
                  Terminer
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
