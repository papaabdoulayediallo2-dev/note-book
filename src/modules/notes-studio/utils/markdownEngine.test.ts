import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  appendMarkdownTableFormulaRow,
  buildHierarchicalTagTree,
  computeWindowResize,
  duplicateMarkdownLines,
  evaluateTableCellFormula,
  extractHeadingsToc,
  extractNoteBlockMarkdown,
  extractNoteSectionMarkdown,
  extractTasks,
  formatNoteImageMarkdown,
  hasRtlCharacters,
  isCursorInMarkdownTable,
  moveMarkdownLines,
  moveTaskLine,
  mutateMarkdownTable,
  parseInlineMarkdown,
  parseMarkdownBlocks,
  parseMarkdownImageLine,
  setMarkdownTableColAlignment,
  slugifyHeading,
  sortMarkdownTableByColumn,
  toggleTaskAtLine,
  tokenizeCodeLine,
  updateImageBlockAtLine,
} from './markdownEngine.ts';
import {
  auditNotesVault,
  extractDueReminders,
  extractFlashcards,
  extractHighlightedSnippet,
  filterSlashCommands,
  matchesBooleanFuzzyText,
  parseNoteProperties,
  resolveDynamicEmbed,
  resolveNoteByTitleOrAlias,
  scheduleFlashcardReview,
  setNoteProperty,
  splitNoteIntoSlides,
} from './wikiFeatures.ts';
import {
  applyDbAutomationsOnRowChange,
  computeColumnSummary,
  createStarterDatabases,
  evaluateDbFormula,
  queryDbRows,
  syncBidirectionalRelation,
} from './relationalDbEngine.ts';
import { TAG_ICON_CATALOG } from './tagIconsCatalog.ts';
import { CODE_LANGUAGES_CATALOG } from './codeLanguagesCatalog.ts';
import { EXTRA_MATH_FORMULAS, SUPERIEUR_MATH_FORMULAS } from './mathFormulasCatalog.ts';
import { LATEX_SYMBOLS_CATALOG, LATEX_SYMBOL_CATEGORIES } from './latexSymbolsCatalog.ts';
import { markdownToWysiwygHtml } from './wysiwygConvert.ts';
import { findSnippetTriggerMatch, isValidSnippetPrefixBoundary } from './snippetExpand.ts';
import {
  APP_THEMES,
  getThemeWindowChrome,
  isLightAppTheme,
  isValidAppTheme,
  notesThemeToAppTheme,
} from '../../../shared/utils/appTheme.ts';
import {
  parseFrontmatterAndBody,
  stripNotionHexSuffix,
} from '../../../api/webVaultHelpers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../../../..');

test('Notes Markdown engine parses headings, tables, math, mermaid, tasks, tags and WikiLinks', () => {
  const sample = [
    '# Guide Architecture',
    '',
    '#travail/rust #multi mot#',
    '',
    '**Gras**, *italique*, ~~barré~~, <u>souligné</u>, ==surligné== et [[Cible#Section|Mon Lien]].',
    '',
    'Formule inline $E = mc^2$ puis bloc :',
    '$$',
    '\\frac{a}{b} = \\sqrt{c}',
    '$$',
    '',
    '- [ ] Tâche A',
    '  - [x] Sous-tâche B',
    '',
    '| Col1 | Col2 |',
    '| --- | --- |',
    '| Valeur | OK |',
    '',
    '```mermaid',
    'flowchart LR',
    '  A[Note] --> B[Wiki]',
    '```',
  ].join('\n');

  const blocks = parseMarkdownBlocks(sample);
  assert.ok(blocks.some((b) => b.type === 'heading' && b.level === 1));
  assert.ok(blocks.some((b) => b.type === 'math' && b.tex.includes('\\frac{a}{b}')));
  assert.ok(blocks.some((b) => b.type === 'table' && b.headers.length === 2));
  assert.ok(blocks.some((b) => b.type === 'mermaid'));

  const inline = parseInlineMarkdown('Voir ==important== et [[Cible#Sec|Alias]] #rust #projets/dev #mon wiki#');
  assert.ok(inline.some((s) => s.kind === 'highlight'));
  assert.ok(
    inline.some(
      (s) => s.kind === 'wikilink' && s.target === 'Cible' && s.section === 'Sec' && s.alias === 'Alias',
    ),
  );
  assert.ok(inline.some((s) => s.kind === 'tag' && s.tag === 'rust'));
  assert.ok(inline.some((s) => s.kind === 'tag' && s.tag === 'projets/dev'));
  assert.ok(inline.some((s) => s.kind === 'tag' && s.tag === 'mon wiki'));

  const toc = extractHeadingsToc(sample);
  assert.equal(toc.length, 1);
  assert.equal(toc[0].id, slugifyHeading('Guide Architecture'));

  const tasks = extractTasks(sample);
  assert.equal(tasks.length, 2);
  assert.equal(tasks[0].checked, false);
  assert.equal(tasks[1].checked, true);
  assert.equal(tasks[1].indent, 1);

  const toggled = toggleTaskAtLine(sample, tasks[0].lineIndex);
  assert.equal(extractTasks(toggled)[0].checked, true);

  const reordered = moveTaskLine(toggled, tasks[1].lineIndex, 'up');
  assert.ok(reordered.includes('Sous-tâche B'));
});

test('Notes engine RTL detection, code highlighter, tag tree & 250+ tag icons catalog', () => {
  assert.equal(hasRtlCharacters('مرحبا بكم'), true);
  assert.equal(hasRtlCharacters('Bonjour Note-Book'), false);

  const toks = tokenizeCodeLine('pub fn hello() { let x = 42; }', 'rust');
  assert.ok(toks.some((t) => t.type === 'keyword' && t.value === 'fn'));
  assert.ok(toks.some((t) => t.type === 'number' && t.value === '42'));

  assert.ok(TAG_ICON_CATALOG.length >= 250, `Expected >= 250 icons, got ${TAG_ICON_CATALOG.length}`);

  const tree = buildHierarchicalTagTree(
    [
      {
        id: '1',
        title: 'N1',
        content: '',
        tags: ['travail/projets', 'travail/clients'],
        is_pinned: false,
        is_archived: false,
        is_trashed: false,
        is_read_only: false,
        is_journal: false,
        direction: 'auto',
        view_mode: 'split',
        is_locked: false,
        attachments: [],
        link_previews: [],
        word_count: 0,
        char_count: 0,
        reading_minutes: 0,
        todo_total: 0,
        todo_done: 0,
        created_at: '2026-12-23T00:00:00',
        updated_at: '2026-12-23T00:00:00',
      },
    ],
    {},
  );
  assert.equal(tree.length, 1);
  assert.equal(tree[0].segment, 'travail');
  assert.equal(tree[0].totalCount, 2);
  assert.equal(tree[0].children.length, 2);
});

test('Oracle SQL, PL/SQL and SQL*Plus dialects exist in catalog and highlight properly', () => {
  const ids = new Set(CODE_LANGUAGES_CATALOG.map((l) => l.id));
  for (const required of ['oracle', 'plsql', 'sqlplus', 'tsql', 'db2', 'snowflake', 'bigquery', 'hive', 'prisma']) {
    assert.ok(ids.has(required), `Missing SQL/DB language id '${required}' in CODE_LANGUAGES_CATALOG`);
  }

  const plsqlToks = tokenizeCodeLine(
    "DECLARE v_total NUMBER := 0; BEGIN SELECT NVL(COUNT(*), 0) INTO v_total FROM dual WHERE ROWNUM <= 10; DBMS_OUTPUT.PUT_LINE('OK'); END;",
    'plsql',
  );
  const plsqlKeywords = plsqlToks.filter((t) => t.type === 'keyword').map((t) => t.value.toUpperCase());
  for (const kw of ['DECLARE', 'BEGIN', 'SELECT', 'NVL', 'FROM', 'DUAL', 'WHERE', 'ROWNUM', 'DBMS_OUTPUT', 'END']) {
    assert.ok(plsqlKeywords.includes(kw), `Expected PL/SQL keyword '${kw}' to be highlighted`);
  }

  const plusToks = tokenizeCodeLine('SET SERVEROUTPUT ON; SPOOL export_northwind.log; PROMPT Terminé', 'sqlplus');
  const plusKeywords = plusToks.filter((t) => t.type === 'keyword').map((t) => t.value.toUpperCase());
  for (const kw of ['SET', 'SERVEROUTPUT', 'SPOOL', 'PROMPT']) {
    assert.ok(plusKeywords.includes(kw), `Expected SQL*Plus keyword '${kw}' to be highlighted`);
  }
});

test('Direct WYSIWYG HTML converter renders headings, checklists, tables, math, WikiLinks and PL/SQL code blocks', () => {
  const md = [
    '# Rapport Direct',
    '',
    'Texte **gras** et [[WikiNote#Section]] #oracle/sql',
    '',
    '- [ ] À faire',
    '- [x] Terminé',
    '',
    '| Col | Val |',
    '| --- | --- |',
    '| A | 42 |',
    '',
    '$$',
    '\\int_0^1 x^2\\,dx',
    '$$',
    '',
    '```plsql',
    'SELECT * FROM dual;',
    '```',
  ].join('\n');

  const html = markdownToWysiwygHtml(md);
  assert.ok(html.includes('<h1>Rapport Direct</h1>'));
  assert.ok(html.includes('<strong>gras</strong>'));
  assert.ok(html.includes('data-wikilink="WikiNote#Section"'));
  assert.ok(html.includes('data-tag="oracle/sql"'));
  assert.ok(html.includes('data-task-item="1"'));
  assert.ok(html.includes('checked="checked"'));
  assert.ok(html.includes('<table><thead><tr><th>Col</th><th>Val</th></tr></thead>'));
  assert.ok(html.includes('data-math-block="\\int_0^1 x^2\\,dx"'));
  assert.ok(html.includes('data-code-lang="plsql"'));
  assert.ok(html.includes('SELECT * FROM dual;'));
});

test('Supérieur (Prépa / Fac) visual formula catalog has >= 25 valid interactive formulas', () => {
  assert.ok(
    SUPERIEUR_MATH_FORMULAS.length >= 25,
    `Expected >= 25 Supérieur formulas, got ${SUPERIEUR_MATH_FORMULAS.length}`,
  );
  for (const tpl of SUPERIEUR_MATH_FORMULAS) {
    assert.equal(tpl.category, 'Supérieur (Prépa / Fac)');
    assert.ok(tpl.fields.length >= 1, `${tpl.id} must have >= 1 editable field`);
    const defaults = Object.fromEntries(tpl.fields.map((f) => [f.key, f.defaultValue]));
    const tex = tpl.buildTex(defaults);
    assert.ok(tex.trim().length > 4, `${tpl.id} produced empty TeX`);
    const custom = Object.fromEntries(tpl.fields.map((f) => [f.key, 'X']));
    const customTex = tpl.buildTex(custom);
    assert.ok(customTex.includes('X'), `${tpl.id} ignored custom field substitution`);
  }
});

test('All Notes themes are exposed globally across Note-Book themes with valid mapping', () => {
  const themeIds = new Set(APP_THEMES.map((t) => t.id));
  for (const expected of ['obsidian-crimson', 'windows-dark', 'windows-light', 'bear-dark', 'paper-light', 'sepia', 'nord', 'oled-contrast']) {
    assert.ok(themeIds.has(expected as any), `Missing global AppThemeId '${expected}'`);
    assert.equal(isValidAppTheme(expected), true);
  }
  assert.equal(notesThemeToAppTheme('bear_dark'), 'bear-dark');
  assert.equal(notesThemeToAppTheme('paper_light'), 'paper-light');
  assert.equal(notesThemeToAppTheme('sepia'), 'sepia');
  assert.equal(notesThemeToAppTheme('nord'), 'nord');
  assert.equal(notesThemeToAppTheme('oled_contrast'), 'oled-contrast');

  assert.equal(isLightAppTheme('paper-light'), true);
  assert.equal(isLightAppTheme('sepia'), true);
  assert.equal(isLightAppTheme('windows-light'), true);
  assert.equal(isLightAppTheme('bear-dark'), false);
  assert.equal(isLightAppTheme('nord'), false);
  assert.equal(isLightAppTheme('oled-contrast'), false);

  for (const t of APP_THEMES) {
    const chrome = getThemeWindowChrome(t.id);
    assert.match(chrome.bgHex, /^#[0-9a-fA-F]{6}$/);
    assert.match(chrome.textHex, /^#[0-9a-fA-F]{6}$/);
    assert.match(chrome.borderHex, /^#[0-9a-fA-F]{6}$/);
    assert.equal(chrome.isLight, isLightAppTheme(t.id));
  }
});

test('Notes Studio Tauri commands enforce rename_all="snake_case" and match api.ts parameter keys 1-to-1', () => {
  const rustPath = path.join(ROOT_DIR, 'src-tauri/src/commands/notes_studio.rs');
  const apiPath = path.join(ROOT_DIR, 'src/modules/notes-studio/api.ts');
  const rustSrc = fs.readFileSync(rustPath, 'utf8');
  const apiSrc = fs.readFileSync(apiPath, 'utf8');

  // 1. Parse all #[tauri::command...] pub async fn notes_* functions and their params
  const rustCmdRegex = /#\[tauri::command([^\]]*)\]\s*pub\s+(?:async\s+)?fn\s+(notes_[a-z0-9_]+)\s*\(([\s\S]*?)\)\s*->/g;
  const rustCommands = new Map<string, { attr: string; params: Set<string> }>();
  let m: RegExpExecArray | null;
  while ((m = rustCmdRegex.exec(rustSrc)) !== null) {
    const [, attr, fnName, rawParams] = m;
    assert.ok(
      attr.includes('rename_all') && attr.includes('snake_case'),
      `Rust command ${fnName} MUST have #[tauri::command(rename_all = "snake_case")], got #[tauri::command${attr}]`,
    );
    const params = new Set<string>();
    for (const part of rawParams.split(',')) {
      const cleaned = part.trim();
      if (!cleaned) continue;
      const identMatch = cleaned.match(/^([a-zA-Z0-9_]+)\s*:/);
      if (identMatch) {
        params.add(identMatch[1]);
      }
    }
    rustCommands.set(fnName, { attr, params });
  }
  assert.ok(rustCommands.size >= 30, `Expected >= 30 notes_* commands in Rust, found ${rustCommands.size}`);

  // 2. Verify every notesCall(..., 'notes_*', { ... }) literal payload keys exist in the Rust command signature
  const callRegex = /notesCall<[^>]+>\(\s*'(notes_[a-z0-9_]+)'\s*,\s*\{([\s\S]*?)\}\s*\)/g;
  while ((m = callRegex.exec(apiSrc)) !== null) {
    const [, cmdName, body] = m;
    const spec = rustCommands.get(cmdName);
    assert.ok(spec, `api.ts calls unregistered/unparsed command '${cmdName}'`);
    for (const rawField of body.split(',')) {
      const trimmed = rawField.trim();
      if (!trimmed) continue;
      const keyMatch = trimmed.match(/^([a-zA-Z0-9_]+)(?:\s*:|\s*$)/);
      if (keyMatch) {
        const key = keyMatch[1];
        assert.ok(
          spec.params.has(key),
          `api.ts sends key '${key}' to '${cmdName}', but Rust params are: [${Array.from(spec.params).join(', ')}]`,
        );
      }
    }
  }
});

test('Detached Notes window uses native OS titlebar (Snap Layouts) with no duplicate HTML bar', () => {
  const capSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/capabilities/default.json'), 'utf8');
  const cap = JSON.parse(capSrc) as { windows: string[]; permissions: string[] };
  assert.ok(cap.windows.includes('notes_*'), 'default.json must grant permissions to notes_* detached windows');
  for (const perm of [
    'core:window:allow-set-title',
    'core:window:allow-minimize',
    'core:window:allow-toggle-maximize',
    'core:window:allow-close',
  ]) {
    assert.ok(cap.permissions.includes(perm), `Missing Tauri ACL permission '${perm}' in default.json`);
  }

  const rustSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/commands/notes_studio.rs'), 'utf8');
  assert.ok(rustSrc.includes('.decorations(true)'), 'Detached Notes window must use native .decorations(true)');

  const viewSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'), 'utf8');
  assert.equal(
    viewSrc.includes('<DetachedWindowControls'),
    false,
    'NotesStudioView must not render a duplicate second titlebar when using OS native decorations',
  );
});

test('Sticky notes (folded post-its), callouts, toggles, TOC, badges, progress & colors parse and convert cleanly', () => {
  const sample = [
    '[TOC]',
    '',
    '```sticky green,yellow',
    'Première idée...',
    '===',
    '[pink] Deuxième carte',
    '```',
    '',
    '> [!WARNING] Point critique',
    '> Vérifier les sauvegardes avant déploiement.',
    '',
    '+++ Détails techniques',
    'Contenu pliable interne',
    '+++',
    '',
    'Texte avec H<sub>2</sub>O, x<sup>2</sup>, [color:#ef4444]rouge[/color], [badge:URGENT|red] et [progress:75|Migration].',
  ].join('\n');

  const blocks = parseMarkdownBlocks(sample);
  assert.ok(blocks.some((b) => b.type === 'toc'));
  const sticky = blocks.find((b) => b.type === 'sticky');
  assert.ok(sticky && sticky.type === 'sticky');
  assert.equal(sticky.items.length, 2);
  assert.equal(sticky.items[0].color, 'green');
  assert.equal(sticky.items[0].text, 'Première idée...');
  assert.equal(sticky.items[1].color, 'pink');
  assert.equal(sticky.items[1].text, 'Deuxième carte');

  const callout = blocks.find((b) => b.type === 'callout');
  assert.ok(callout && callout.type === 'callout');
  assert.equal(callout.variant, 'WARNING');
  assert.equal(callout.title, 'Point critique');

  const toggle = blocks.find((b) => b.type === 'toggle');
  assert.ok(toggle && toggle.type === 'toggle');
  assert.equal(toggle.summary, 'Détails techniques');
  assert.ok(toggle.body.includes('Contenu pliable interne'));

  const inline = parseInlineMarkdown('H<sub>2</sub>O x<sup>2</sup> [color:#ef4444]alerte[/color] [badge:OK|green] [progress:80|Build]');
  assert.ok(inline.some((s) => s.kind === 'sub'));
  assert.ok(inline.some((s) => s.kind === 'sup'));
  assert.ok(inline.some((s) => s.kind === 'color' && s.hex === '#ef4444'));
  assert.ok(inline.some((s) => s.kind === 'badge' && s.label === 'OK' && s.tone === 'green'));
  assert.ok(inline.some((s) => s.kind === 'progress' && s.percent === 80 && s.label === 'Build'));

  const html = markdownToWysiwygHtml(sample);
  assert.ok(html.includes('data-toc-block="1"'));
  assert.ok(html.includes('data-sticky-group="1"'));
  assert.ok(html.includes('data-sticky-color="green"'));
  assert.ok(html.includes('data-sticky-color="pink"'));
  assert.ok(html.includes('data-callout-block="1"'));
  assert.ok(html.includes('data-toggle-block="1"'));
  assert.ok(html.includes('data-color-hex="#ef4444"'));
  assert.ok(html.includes('data-badge-label="URGENT"'));
  assert.ok(html.includes('data-progress-pct="75"'));
});

test('Keyboard badges, footnotes, columns, timeline, KPI cards & global Note-Book chrome sync work cleanly', () => {
  const richSample = [
    'Appuyer sur [kbd:Ctrl+S] pour enregistrer[^1].',
    '',
    '```columns',
    'Pour : hors-ligne',
    '===',
    'Contre : aucun',
    '```',
    '',
    '```timeline',
    'J1 | Prototype | Base complète',
    'J2 | Export PDF | AcroForm + Signets',
    '```',
    '',
    '```kpi',
    '100% | Local | +10%',
    '```',
    '',
    '[^1]: Sauvegarde atomique chiffrée.',
  ].join('\n');

  const blocks = parseMarkdownBlocks(richSample);
  const cols = blocks.find((b) => b.type === 'columns');
  assert.ok(cols && cols.type === 'columns' && cols.panes.length === 2);

  const tl = blocks.find((b) => b.type === 'timeline');
  assert.ok(tl && tl.type === 'timeline' && tl.items.length === 2);

  const kpi = blocks.find((b) => b.type === 'kpi');
  assert.ok(kpi && kpi.type === 'kpi' && kpi.items[0].value === '100%');

  const fnDef = blocks.find((b) => b.type === 'footnoteDef');
  assert.ok(fnDef && fnDef.type === 'footnoteDef' && fnDef.id === '1');

  const inline = parseInlineMarkdown('Raccourci [kbd:Ctrl+S] et note[^1]');
  assert.ok(inline.some((s) => s.kind === 'kbd' && s.keys.join('+') === 'Ctrl+S'));
  assert.ok(inline.some((s) => s.kind === 'footnoteRef' && s.id === '1'));

  const html = markdownToWysiwygHtml(richSample);
  assert.ok(html.includes('data-kbd-raw="Ctrl+S"'));
  assert.ok(html.includes('data-fn-ref="1"'));
  assert.ok(html.includes('data-columns-block="1"'));
  assert.ok(html.includes('data-timeline-block="1"'));
  assert.ok(html.includes('data-kpi-block="1"'));
  assert.ok(html.includes('data-fn-def="1"'));

  const appSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('syncWindowThemeChrome'), 'App.tsx must sync OS titlebar theme chrome');
  assert.ok(appSrc.includes('setAppWindowTitle'), 'App.tsx must update dynamic OS titlebar title');
  assert.ok(appSrc.includes('initAppTheme'), 'App.tsx must initialize global/Notes themes');
});

test('mutateMarkdownTable targets cursor table, appends bottom/right with defaults, and deletes exact cursor row/col', () => {
  const twoTables = [
    '# Doc',
    '',
    '| T1A | T1B |',
    '| --- | --- |',
    '| X1 | X2 |',
    '',
    'Texte entre deux tableaux',
    '',
    '| Nom | Role | Note |',
    '| :--- | ---: | :--- |',
    '| Alice | Admin | R1 |',
    '| Bob | User | R2 |',
    '| Charlie | Dev | R3 |',
  ].join('\n');

  // Cursor outside tables must return null and never touch the first table
  assert.equal(isCursorInMarkdownTable(twoTables, twoTables.indexOf('entre deux')), false);
  assert.equal(mutateMarkdownTable(twoTables, twoTables.indexOf('entre deux'), 'add_row'), null);

  // Cursor on row 0 ("Alice") of Table 2 -> add_row MUST append at the bottom of Table 2 only!
  const aliceIdx = twoTables.indexOf('Alice');
  assert.equal(isCursorInMarkdownTable(twoTables, aliceIdx), true);
  const addedRow = mutateMarkdownTable(twoTables, aliceIdx, 'add_row');
  assert.ok(addedRow);
  const linesAfterAddRow = addedRow.content.split('\n');
  // Table 1 stays untouched
  assert.equal(linesAfterAddRow[4], '| X1 | X2 |');
  assert.equal(linesAfterAddRow[5], '');
  // New row appended at very bottom of Table 2 with default visible text
  assert.equal(linesAfterAddRow[linesAfterAddRow.length - 1], '| Donnée 10 | Donnée 11 | Donnée 12 |');

  // Deleting row where cursor is placed ("Bob", middle row) removes specifically Bob
  const bobIdx = twoTables.indexOf('Bob');
  const removedBob = mutateMarkdownTable(twoTables, bobIdx, 'del_row');
  assert.ok(removedBob);
  assert.ok(!removedBob.content.includes('Bob'));
  assert.ok(removedBob.content.includes('Alice') && removedBob.content.includes('Charlie'));
  assert.ok(removedBob.content.includes('| X1 | X2 |'));

  // Cursor on col 0 ("Nom") of Table 2 -> add_col MUST append at the far right of Table 2 only!
  const nomIdx = twoTables.indexOf('Nom');
  const addedCol = mutateMarkdownTable(twoTables, nomIdx, 'add_col');
  assert.ok(addedCol);
  assert.ok(addedCol.content.includes('| T1A | T1B |'));
  assert.ok(!addedCol.content.includes('| T1A | T1B | Titre'));
  assert.ok(addedCol.content.includes('| Nom | Role | Note | Titre 4 |'));
  assert.ok(addedCol.content.includes('| Alice | Admin | R1 | Donnée 4 |'));

  // Cursor on middle col ("Admin") -> del_col deletes specifically column 1 ("Role")
  const adminIdx = twoTables.indexOf('Admin');
  const removedCol = mutateMarkdownTable(twoTables, adminIdx, 'del_col');
  assert.ok(removedCol);
  assert.ok(removedCol.content.includes('| Nom | Note |'));
  assert.ok(removedCol.content.includes('| Alice | R1 |'));
  assert.ok(removedCol.content.includes('| T1A | T1B |'));

  // Minimum 1 row & 1 column guard
  const minTable = ['| Titre 1 |', '| --- |', '| Donnée 1 |'].join('\n');
  assert.equal(mutateMarkdownTable(minTable, minTable.indexOf('Donnée 1'), 'del_row')?.content, minTable);
  assert.equal(mutateMarkdownTable(minTable, minTable.indexOf('Donnée 1'), 'del_col')?.content, minTable);

  // TableInsertModal uses visible Titre / Donnée defaults
  const modalsSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteExtrasModals.tsx'),
    'utf8',
  );
  assert.ok(modalsSrc.includes('Titre ${i + 1}') && modalsSrc.includes('Donnée ${'));

  // NoteWysiwygEditor never falls back to the first table querySelector
  const wysiwygSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteWysiwygEditor.tsx'),
    'utf8',
  );
  assert.ok(!wysiwygSrc.includes("root.querySelector('table td, table th')"));
  assert.ok(wysiwygSrc.includes('tbody.appendChild(tr)') && wysiwygSrc.includes('headRow.appendChild(th)'));

  const editorPaneSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'),
    'utf8',
  );
  assert.ok(editorPaneSrc.includes('mutateMarkdownTable') && editorPaneSrc.includes('isCursorInMarkdownTable'));
});

test('Notes Pro text snippets engine expands \\email / ;sig cleanly and decouples from PopClip hooks', () => {
  const sampleSnippets = [
    {
      id: 's1',
      name: 'Email',
      keyword: '\\email',
      content: 'prenom.nom@gmail.com',
      category: 'Contact',
      auto_expand: true,
    },
    {
      id: 's2',
      name: 'Mail court',
      keyword: '\\mail',
      content: 'court@mail.com',
      category: 'Contact',
      auto_expand: true,
    },
    {
      id: 's3',
      name: 'Mail pro',
      keyword: '\\mailpro',
      content: 'pro@entreprise.fr',
      category: 'Contact',
      auto_expand: true,
    },
  ];

  // Valid boundary vs Windows path exclusion
  assert.equal(isValidSnippetPrefixBoundary('\\email', undefined), true);
  assert.equal(isValidSnippetPrefixBoundary('\\email', ' '), true);
  assert.equal(isValidSnippetPrefixBoundary('\\email', ':'), false);

  const m1 = findSnippetTriggerMatch('Contact : \\email', sampleSnippets, 'instant', false);
  assert.ok(m1 && m1.snippet.id === 's1' && m1.replaceLen === 6);

  // Reject inside Windows path C:\email
  assert.equal(findSnippetTriggerMatch('C:\\email', sampleSnippets, 'instant', false), null);

  // Prefix-shadowed \mail waits for delimiter in instant mode, expands on delimiter
  assert.equal(findSnippetTriggerMatch('\\mail', sampleSnippets, 'instant', false), null);
  const m2Delim = findSnippetTriggerMatch('\\mail', sampleSnippets, 'instant', true);
  assert.ok(m2Delim && m2Delim.snippet.id === 's2');

  // Longer prefix \mailpro expands immediately
  const m3 = findSnippetTriggerMatch('\\mailpro', sampleSnippets, 'instant', false);
  assert.ok(m3 && m3.snippet.id === 's3');

  // Delimiter mode waits until Space/Tab/Enter
  assert.equal(findSnippetTriggerMatch('\\email', sampleSnippets, 'delimiter', false), null);
  const mDelim = findSnippetTriggerMatch('\\email', sampleSnippets, 'delimiter', true);
  assert.ok(mDelim && mDelim.snippet.id === 's1');

  // Both editors wire NoteSnippetQuickModal + useNotesTextExpander
  const editorSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'),
    'utf8',
  );
  const wysiwygSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteWysiwygEditor.tsx'),
    'utf8',
  );
  assert.ok(editorSrc.includes('NoteSnippetQuickModal') && editorSrc.includes('useNotesTextExpander'));
  assert.ok(wysiwygSrc.includes('NoteSnippetQuickModal') && wysiwygSrc.includes('useNotesTextExpander'));

  // Standalone backend (Rust + Web fallback) exposes expand_snippet_for_editor
  const snippetsRs = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/commands/snippets_and_os.rs'), 'utf8');
  const webStoreTs = fs.readFileSync(path.join(ROOT_DIR, 'src/api/webStore.ts'), 'utf8');
  assert.ok(snippetsRs.includes('expand_snippet_for_editor') && webStoreTs.includes('expand_snippet_for_editor'));
});

test('Expanded math formula library and full LaTeX symbol editor catalog are valid and wired', () => {
  assert.ok(SUPERIEUR_MATH_FORMULAS.length >= 30);
  assert.ok(EXTRA_MATH_FORMULAS.length >= 35);
  for (const tpl of [...EXTRA_MATH_FORMULAS, ...SUPERIEUR_MATH_FORMULAS]) {
    const defaults = Object.fromEntries(tpl.fields.map((f) => [f.key, f.defaultValue]));
    const tex = tpl.buildTex(defaults);
    assert.ok(tex.trim().length > 0, `Formula ${tpl.id} produced empty LaTeX`);
  }

  assert.ok(LATEX_SYMBOLS_CATALOG.length >= 180, `Expected >= 180 LaTeX symbols, got ${LATEX_SYMBOLS_CATALOG.length}`);
  const symIds = new Set<string>();
  const cats = new Set<string>();
  for (const s of LATEX_SYMBOLS_CATALOG) {
    assert.ok(!symIds.has(s.id), `Duplicate symbol id ${s.id}`);
    symIds.add(s.id);
    cats.add(s.category);
    assert.ok(s.display.length > 0 && s.tex.length > 0);
  }
  assert.equal(cats.size, LATEX_SYMBOL_CATEGORIES.length - 1);

  const builderSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/MathFormulaBuilderModal.tsx'),
    'utf8',
  );
  assert.ok(builderSrc.includes('LatexFreeFormulaEditor') && builderSrc.includes('EXTRA_MATH_FORMULAS'));
});

test('Extended LaTeX symbols catalog (340+), Transclusion, Smart Tables & Wiki features work', () => {
  // 1. Expanded LaTeX catalog >= 340 symbols
  assert.ok(
    LATEX_SYMBOLS_CATALOG.length >= 340,
    `Expected >= 340 LaTeX symbols, got ${LATEX_SYMBOLS_CATALOG.length}`,
  );
  const sampleCmds = ['\\ket{\\psi}', '\\bra{\\phi}', '\\mathcal{A}', '\\mathfrak{g}', '\\cancel{x}', '\\xrightarrow{f}'];
  for (const cmd of sampleCmds) {
    assert.ok(
      LATEX_SYMBOLS_CATALOG.some((s) => s.tex.includes(cmd.split('{')[0])),
      `Missing expanded LaTeX symbol for ${cmd}`,
    );
  }

  // 2. Transclusion parsing & section extractor
  const srcMd = '# Intro\nLigne A\n\n## Détails\nContenu précis\n\n## Autre\nReste\n';
  const extractedSec = extractNoteSectionMarkdown(srcMd, 'Détails') ?? '';
  assert.ok(extractedSec.includes('Contenu précis') && !extractedSec.includes('## Autre'));
  const transBlocks = parseMarkdownBlocks('![[Spec API#Détails]]');
  assert.ok(
    transBlocks.some(
      (b) => b.type === 'transclusion' && b.target === 'Spec API' && b.section === 'Détails',
    ),
  );

  // 3. Smart Table: alignment, sort & =SUM() formula evaluation
  const tblMd = [
    '| Article | Montant |',
    '| --- | --- |',
    '| Serveur | 300 |',
    '| Câble | 50 |',
  ].join('\n');
  const cursorInCol2 = tblMd.indexOf('300');
  const aligned = setMarkdownTableColAlignment(tblMd, cursorInCol2, 'right');
  assert.ok(aligned && aligned.content.includes('| --- | ---: |'));

  const withSum = appendMarkdownTableFormulaRow(aligned.content, cursorInCol2, 'SUM');
  assert.ok(withSum && withSum.content.includes('=SUM()'));

  const sortedAsc = sortMarkdownTableByColumn(withSum.content, 0, 1, 'asc');
  const cableIdx = sortedAsc.indexOf('Câble');
  const serveurIdx = sortedAsc.indexOf('Serveur');
  const sumIdx = sortedAsc.indexOf('=SUM()');
  assert.ok(cableIdx > 0 && cableIdx < serveurIdx && serveurIdx < sumIdx, 'Numeric sort keeps =SUM() pinned at bottom');

  const parsedTbl = parseMarkdownBlocks(sortedAsc).find((b) => b.type === 'table');
  assert.ok(parsedTbl && parsedTbl.type === 'table' && parsedTbl.rawRows);
  assert.equal(parsedTbl.alignments?.[1], 'right');
  assert.equal(evaluateTableCellFormula('=SUM()', 1, parsedTbl.rawRows!, 2), '350');
  assert.equal(evaluateTableCellFormula('=AVG()', 1, parsedTbl.rawRows!, 2), '175');

  // 4. Properties (Kanban/Table), Flashcards SM-2, Slideshow, Slash Menu, Boolean/Fuzzy Search & Vault Audit
  const propMd = setNoteProperty('# Fiche\n\nstatut:: À faire\n\nQuestion A :: Réponse A\n---\n## Slide 2\nSuite', 'priorite', 'Haute');
  const props = parseNoteProperties(propMd);
  assert.equal(props.status, 'À faire');
  assert.equal(props.priority, 'Haute');

  const fakeNote = {
    id: 'n1',
    title: 'Note A',
    content: propMd + '\n[[Note Inexistante]]',
    tags: ['dev'],
    is_pinned: false,
    is_archived: false,
    is_trashed: false,
    is_read_only: false,
    is_locked: false,
    is_journal: false,
    view_mode: 'split' as const,
    word_count: 10,
    char_count: 60,
    reading_minutes: 1,
    todo_done: 0,
    todo_total: 0,
    direction: 'auto' as const,
    attachments: [],
    link_previews: [],
    revisions: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
  const cards = extractFlashcards([fakeNote]);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].question, 'Question A');
  assert.equal(cards[0].answer, 'Réponse A');
  const prog = scheduleFlashcardReview(undefined, 3);
  assert.ok(prog.intervalDays >= 3 && prog.repetitions === 1);

  const slides = splitNoteIntoSlides(propMd, 'Note A');
  assert.equal(slides.length, 2);

  assert.ok(filterSlashCommands('mermaid').some((s) => s.id === 'mermaid'));
  const archNote = { ...fakeNote, content: 'Architecture Rust modulaire' };
  const pyNote = { ...fakeNote, content: 'Architecture Python' };
  assert.equal(matchesBooleanFuzzyText(archNote, 'rust AND NOT python'), true);
  assert.equal(matchesBooleanFuzzyText(pyNote, 'rust OR "architecture python"'), true);
  assert.equal(matchesBooleanFuzzyText(archNote, 'archtecture'), true); // bounded fuzzy
  const snippet = extractHighlightedSnippet(fakeNote, 'Question');
  assert.ok(snippet && snippet.match.toLowerCase().includes('question'));

  const audit = auditNotesVault([fakeNote]);
  assert.equal(audit.brokenLinks.length, 1);
  assert.equal(audit.brokenLinks[0].target, 'Note Inexistante');

  // 5. All new UI components and Rust commands are wired in NotesStudioView + api.ts
  const viewSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'),
    'utf8',
  );
  for (const sym of [
    'NotesDatabaseModal',
    'NotesCommandPalette',
    'NoteSlideshowModal',
    'NoteVoiceMemoModal',
    'NoteFlashcardsModal',
    'VaultMaintenanceModal',
    'workspaceTabs',
    'vaultLockedOverlay',
    'showBackupZipModal',
  ]) {
    assert.ok(viewSrc.includes(sym), `NotesStudioView missing '${sym}'`);
  }
});

test('Notion Relational DBs, Formulas, Rollups, Bidirectional Relations, Embeds, Synced Blocks, Block-IDs, Aliases & Canvas work', () => {
  // 1. Starter linked DBs: Formulas + Rollups + Bidirectional Relation sync + Filter/Sort + Footer Summary + Automations
  const dbs = createStarterDatabases();
  const projects = dbs[0];
  const tasks = dbs[1];
  const pctProp = projects.properties.find((p) => p.type === 'rollup')!;
  const progProp = projects.properties.find((p) => p.type === 'formula')!;
  assert.ok(pctProp && progProp);

  // Project prj_1 has tsk_1 (done=true) and tsk_2 (done=false) -> 50% Rollup + progress bar
  const formulaOut = String(evaluateDbFormula(progProp.formulaExpr!, projects.rows[0], projects, dbs));
  assert.ok(formulaOut.includes('50%'), `Expected 50% in progress formula, got ${formulaOut}`);

  // Date diff formula & conditional
  assert.equal(evaluateDbFormula('dateBetween("2026-05-10", "2026-05-03", "days")', projects.rows[0], projects, dbs), 7);
  assert.equal(evaluateDbFormula('if(10 > 5, concat("OK-", 2), "NO")', projects.rows[0], projects, dbs), 'OK-2');

  // Bidirectional relation sync: add tsk_3 to prj_1 -> tsk_3's t_project reflects prj_1
  const pTasksProp = projects.properties.find((p) => p.id === 'p_tasks')!;
  const syncedDbs = syncBidirectionalRelation(dbs, projects.id, 'prj_1', pTasksProp, ['tsk_1', 'tsk_2', 'tsk_3']);
  const syncedTask3 = syncedDbs[1].rows.find((r) => r.id === 'tsk_3')!;
  assert.ok((syncedTask3.cells['t_project'] as string[]).includes('prj_1'));

  // Footer summary + query filter
  assert.ok(computeColumnSummary(projects.rows, projects.properties.find((p) => p.id === 'p_budget')!, projects, dbs).includes('3900'));
  const filteredTasks = queryDbRows(
    tasks,
    {
      id: 'vf',
      name: 'Urgent',
      kind: 'table',
      filterGroup: { id: 'fg', conjunction: 'AND', rules: [{ id: 'r1', propId: 't_tags', op: 'contains', value: 'SQL' }] },
      sorts: [{ propId: 't_hours', dir: 'desc' }],
    },
    dbs,
  );
  assert.equal(filteredTasks.length, 1);

  // Automations: status Terminé -> sets end date & emits notification
  const autoRes = applyDbAutomationsOnRowChange(
    tasks,
    tasks.rows[1],
    { ...tasks.rows[1], cells: { ...tasks.rows[1].cells, t_status: 'Terminé' } },
  );
  assert.equal(String(autoRes.row.cells['t_end']).length, 10);
  assert.equal(autoRes.notifications.length, 1);

  // 2. Block-ID transclusion (^id-bloc), Aliases lookup, Embeds, Synced Blocks, Action Buttons, Reminders
  const blockContent = 'Premier paragraphe\nDéfinition exacte du moteur ^def-moteur\nSuite';
  assert.equal(extractNoteBlockMarkdown(blockContent, 'def-moteur'), 'Définition exacte du moteur');
  assert.equal(extractNoteSectionMarkdown(blockContent, '^def-moteur'), 'Définition exacte du moteur');

  const mdSpecial = [
    ':::synced s1 Mon Bloc',
    'Ligne synchro',
    ':::',
    '[embed:https://www.youtube.com/watch?v=abc123XYZ]',
    '[db-view:db_taches|tv_kanban]',
    '[action-btn:+ Tâche|add_task|- [ ] Action] et @remind(2026-12-30 10:30)',
  ].join('\n');
  const parsedSpecial = parseMarkdownBlocks(mdSpecial);
  assert.ok(parsedSpecial.some((b) => b.type === 'syncedBlock' && b.blockId === 's1'));
  assert.ok(parsedSpecial.some((b) => b.type === 'embed' && b.url.includes('youtube.com')));
  assert.ok(parsedSpecial.some((b) => b.type === 'linkedDbView' && b.dbId === 'db_taches'));

  const yt = resolveDynamicEmbed('https://www.youtube.com/watch?v=abc123XYZ');
  assert.equal(yt.provider, 'YouTube');
  assert.equal(yt.embedUrl, 'https://www.youtube.com/embed/abc123XYZ');
  const figma = resolveDynamicEmbed('https://www.figma.com/file/xyz/Design');
  assert.equal(figma.provider, 'Figma');

  const aliasNote = {
    id: 'al1',
    title: 'Spécification Technique',
    aliases: ['Spec', 'PRD v2'],
    content: '@remind(2026-12-30 10:30) Revoir le schéma',
    tags: [],
    is_pinned: false,
    is_archived: false,
    is_trashed: false,
    is_read_only: false,
    is_locked: false,
    is_journal: false,
    view_mode: 'split' as const,
    word_count: 5,
    char_count: 35,
    reading_minutes: 1,
    todo_done: 0,
    todo_total: 0,
    direction: 'auto' as const,
    attachments: [],
    link_previews: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
  assert.equal(resolveNoteByTitleOrAlias([aliasNote], 'PRD v2')?.id, 'al1');
  assert.equal(extractDueReminders([aliasNote]).length, 1);

  // 3. Notion Block Editor, Canvas & Comments wired in NotesStudioView
  const viewSrc2 = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'),
    'utf8',
  );
  for (const sym of [
    'NotionBlockEditor',
    'InfiniteCanvasModal',
    'NoteCommentsDrawer',
    'handleCreateSubpageForNote',
    'handleRunActionButton',
    'dueReminders',
  ]) {
    assert.ok(viewSrc2.includes(sym), `NotesStudioView missing '${sym}'`);
  }

  // 4. Direct WYSIWYG converter handles math preview + all Notion/Obsidian blocks without 'undefined'
  const directHtml = markdownToWysiwygHtml(
    [
      'Formule $$\\int_{0}^{1} x^2 \\, dx = \\frac{1}{3}$$',
      '',
      '![[Target#Section]]',
      '[embed:https://www.youtube.com/watch?v=abc]',
      ':::synced sb2 Titre',
      'Corps sync',
      ':::',
      '[db-view:db_taches|tv_table]',
      '[action-btn:Go|add_task|- [ ] Faire] et @remind(2026-12-30 10:30)',
    ].join('\n'),
  );
  assert.ok(!directHtml.includes('undefined'), 'Direct WYSIWYG HTML must never output undefined');
  assert.ok(directHtml.includes('data-transclusion-raw') && directHtml.includes('data-embed-url'));
  assert.ok(directHtml.includes('data-synced-id') && directHtml.includes('data-dbview-raw'));
  assert.ok(directHtml.includes('data-action-label') && directHtml.includes('data-remind-raw'));

  // 5. Trailing table gets exit paragraph in Direct HTML + Word-style image blocks roundtrip
  const trailingTableHtml = markdownToWysiwygHtml('| A | B |\n| --- | --- |\n| 1 | 2 |');
  assert.ok(trailingTableHtml.endsWith('<p><br/></p>'), 'Trailing table must append an exit paragraph');

  const imgMd = formatNoteImageMarkdown({
    alt: 'schema.png',
    src: 'attachment:att_123',
    widthPct: 50,
    align: 'right',
    wrap: 'float-right',
    x: 40,
    y: -15,
  });
  const parsedImg = parseMarkdownImageLine(imgMd);
  assert.ok(parsedImg && parsedImg.widthPct === 50 && parsedImg.wrap === 'float-right');

  const movedImgMd = updateImageBlockAtLine(imgMd, 0, { wrap: 'free', x: 120, y: 45 });
  const parsedMoved = parseMarkdownImageLine(movedImgMd);
  assert.ok(parsedMoved && parsedMoved.wrap === 'free' && parsedMoved.x === 120 && parsedMoved.y === 45);

  const imgHtml = markdownToWysiwygHtml(movedImgMd, { att_123: 'data:image/png;base64,AAA' });
  assert.ok(imgHtml.includes('data-note-image="1"') && imgHtml.includes('data:image/png;base64,AAA'));
  assert.ok(imgHtml.includes('data-resize-dir="nw"') && imgHtml.includes('data-resize-dir="se"') && imgHtml.includes('data-resize-dir="n"'));

  // 5b. Window-style 8-handle resize geometry & height persistence
  const hResized = computeWindowResize({
    dir: 's',
    dx: 0,
    dy: 60,
    origWidthPct: 50,
    origHeightPx: null,
    origRenderedW: 360,
    origRenderedH: 200,
    containerWidth: 720,
    origX: 0,
    origY: 0,
    wrap: 'inline',
  });
  assert.equal(hResized.widthPct, 50);
  assert.equal(hResized.heightPx, 260);

  const leftEdgeResized = computeWindowResize({
    dir: 'w',
    dx: -72,
    dy: 0,
    origWidthPct: 50,
    origHeightPx: 260,
    origRenderedW: 360,
    origRenderedH: 260,
    containerWidth: 720,
    origX: 100,
    origY: 20,
    wrap: 'free',
  });
  assert.equal(leftEdgeResized.widthPct, 60);
  assert.equal(leftEdgeResized.heightPx, 260);
  assert.equal(leftEdgeResized.x, 28);

  const withHeightMd = formatNoteImageMarkdown({
    alt: 'schema',
    src: 'attachment:att_123',
    widthPct: 60,
    heightPx: 260,
    align: 'center',
    wrap: 'inline',
    x: 0,
    y: 0,
  });
  const parsedWithHeight = parseMarkdownImageLine(withHeightMd);
  assert.ok(parsedWithHeight && parsedWithHeight.widthPct === 60 && parsedWithHeight.heightPx === 260);
  const directWithHeightHtml = markdownToWysiwygHtml(withHeightMd, { att_123: 'data:image/png;base64,AAA' });
  assert.ok(directWithHeightHtml.includes('data-img-h="260"') && directWithHeightHtml.includes('height:260px'));

  // 6. Clean TOC headings (strips inline color/badge/markdown) & editors keep full writing space without bottom strip
  const cleanToc = extractHeadingsToc('## Tableau & [color:#3b82f6]Blocs de Code[/color]');
  assert.equal(cleanToc[0]?.text, 'Tableau & Blocs de Code');
  const wysiwygSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteWysiwygEditor.tsx'),
    'utf8',
  );
  const editorPaneSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'),
    'utf8',
  );
  assert.equal(wysiwygSrc.includes('<NoteAttachmentsStrip'), false);
  assert.equal(editorPaneSrc.includes('<NoteAttachmentsStrip'), false);

  // 7. Course folders wiring in NotesSidebar, NotesListColumn & NotesStudioView
  const listColSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesListColumn.tsx'),
    'utf8',
  );
  const sidebarSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSidebar.tsx'),
    'utf8',
  );
  const studioViewSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'),
    'utf8',
  );
  assert.ok(listColSrc.includes('onCreateFolder') && listColSrc.includes('onMoveNotesToFolder'));
  assert.ok(sidebarSrc.includes('Dossiers (') && sidebarSrc.includes('renderFolderTree'));
  assert.ok(studioViewSrc.includes('handleCreateFolder') && studioViewSrc.includes('handleMoveNotesToFolder'));
});

test('External .md folder vault, Notion/Obsidian frontmatter & bulk import + Git/WebDAV/Gist sync commands are wired', () => {
  assert.equal(
    stripNotionHexSuffix('Architecture API a1b2c3d4e5f678901234567890abcdef'),
    'Architecture API',
  );
  assert.equal(stripNotionHexSuffix('Note normale'), 'Note normale');

  const parsed = parseFrontmatterAndBody(
    '---\ntitle: "Cours Oracle"\ntags: [sql/oracle, #bdd]\naliases:\n  - SQLPro\n---\n\nContenu principal',
  );
  assert.equal(parsed.title, 'Cours Oracle');
  assert.deepEqual(parsed.tags, ['sql/oracle', 'bdd']);
  assert.deepEqual(parsed.aliases, ['SQLPro']);
  assert.equal(parsed.body, 'Contenu principal');

  const webStoreSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/api/webStore.ts'), 'utf8');
  for (const cmd of [
    'notes_open_vault_folder',
    'notes_reset_default_vault',
    'notes_reload_vault_from_disk',
    'notes_import_vault_bulk',
    'notes_get_sync_config',
    'notes_save_sync_config',
    'notes_sync_git_status',
    'notes_sync_git_run',
    'notes_sync_webdav_push',
    'notes_sync_webdav_pull',
    'notes_publish_github_gist',
  ]) {
    assert.ok(webStoreSrc.includes(`case '${cmd}'`), `Missing web fallback for ${cmd}`);
  }
});

test('Multi-tab split workspace, folder file explorer & native PDF/Office doc viewer are wired', () => {
  const cmdsRs = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/commands/notes_studio.rs'), 'utf8');
  const libRs = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/lib.rs'), 'utf8');
  const webStoreSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/api/webStore.ts'), 'utf8');

  for (const cmd of [
    'notes_list_mounted_folders',
    'notes_mount_external_folder',
    'notes_unmount_external_folder',
    'notes_list_mounted_files',
    'notes_mount_external_files',
    'notes_unmount_external_file',
    'notes_read_external_doc',
    'notes_read_external_raw_b64',
    'notes_save_external_text_file',
    'notes_render_office_to_pdf',
  ]) {
    assert.ok(cmdsRs.includes(`fn ${cmd}(`), `Rust command missing: ${cmd}`);
    assert.ok(libRs.includes(cmd), `lib.rs handler registration missing: ${cmd}`);
    assert.ok(webStoreSrc.includes(`case '${cmd}'`), `webStore fallback missing: ${cmd}`);
  }

  const viewerSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NativeDocViewer.tsx'),
    'utf8',
  );
  assert.ok(viewerSrc.includes('pdf_pages') && viewerSrc.includes('docx_blocks'));
  assert.ok(viewerSrc.includes('pptx_slides') && viewerSrc.includes('sheets'));
  assert.ok(viewerSrc.includes('pptx-preview') && viewerSrc.includes('docx-preview'));
  assert.ok(!viewerSrc.includes('Diapos & Notes'), 'Manual Diapos & Notes toggle must stay removed');
  assert.ok(!viewerSrc.includes('Vers Note'), 'Vers Note button must stay removed');

  const resizerSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/PaneResizer.tsx'),
    'utf8',
  );
  assert.ok(resizerSrc.includes("'vertical' | 'horizontal'") && resizerSrc.includes('cursor-row-resize'));

  const sidebarSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSidebar.tsx'),
    'utf8',
  );
  assert.ok(sidebarSrc.includes('folderNotes') && sidebarSrc.includes('mountedFolders'));
  assert.ok(sidebarSrc.includes('Docs externes') && sidebarSrc.includes('onOpenExternalDoc'));

  const viewSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'),
    'utf8',
  );
  assert.ok(!viewSrc.includes('<NotesListColumn'), 'Middle NotesListColumn panel must remain removed');
  assert.ok(viewSrc.includes('NativeDocViewer') && viewSrc.includes('paneSplitLayout'));
  assert.ok(viewSrc.includes("'single'") && viewSrc.includes("'cols'") && viewSrc.includes("'rows'"));

  const docsViewerRs = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/notes_studio/docs_viewer.rs'),
    'utf8',
  );
  for (const fnName of [
    'parse_doc_blocks',
    'parse_ppt_slides',
    'parse_xls_sheets',
    'parse_odt_blocks',
    'parse_odp_slides',
    'parse_spreadsheet_via_calamine',
    'parse_rtf_to_blocks',
  ]) {
    assert.ok(docsViewerRs.includes(fnName), `docs_viewer.rs missing native decoder ${fnName}`);
  }
  assert.ok(!docsViewerRs.includes('convertissez-les en .docx'), 'Legacy conversion blocker message must be removed');
  assert.ok(docsViewerRs.includes('SlideShowTransition.Hidden = 0') && docsViewerRs.includes('ExportAsFixedFormat'));

  for (const updCmd of ['notes_check_github_update', 'notes_download_and_install_update']) {
    assert.ok(cmdsRs.includes(`fn ${updCmd}(`), `Rust update command missing: ${updCmd}`);
    assert.ok(libRs.includes(updCmd), `lib.rs missing updater command: ${updCmd}`);
    assert.ok(webStoreSrc.includes(`case '${updCmd}'`), `webStore fallback missing: ${updCmd}`);
  }
  assert.ok(viewSrc.includes('NotesUpdateModal') && viewSrc.includes('runGithubUpdateCheck'));
});

test('Alt+Shift+ArrowDown/ArrowUp duplicates current line or selected lines and wires editors', () => {
  const downSingle = duplicateMarkdownLines('alpha\nbeta\ngamma', 7, 7, 'down');
  assert.equal(downSingle.content, 'alpha\nbeta\nbeta\ngamma');
  assert.equal(downSingle.nextSelStart, 12);
  assert.equal(downSingle.nextSelEnd, 12);

  const upSingle = duplicateMarkdownLines('alpha\nbeta\ngamma', 7, 7, 'up');
  assert.equal(upSingle.content, 'alpha\nbeta\nbeta\ngamma');
  assert.equal(upSingle.nextSelStart, 7);
  assert.equal(upSingle.nextSelEnd, 7);

  const downEmptyTop = duplicateMarkdownLines('\nabc', 0, 0, 'down');
  assert.equal(downEmptyTop.content, '\n\nabc');
  assert.equal(downEmptyTop.nextSelStart, 1);

  const downMulti = duplicateMarkdownLines('l1\nl2\nl3\nl4', 3, 9, 'down');
  assert.equal(downMulti.content, 'l1\nl2\nl3\nl2\nl3\nl4');
  assert.equal(downMulti.nextSelStart, 9);
  assert.equal(downMulti.nextSelEnd, 15);

  const mdEditorSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'),
    'utf8',
  );
  const directEditorSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteWysiwygEditor.tsx'),
    'utf8',
  );
  assert.ok(mdEditorSrc.includes('duplicateMarkdownLines') && mdEditorSrc.includes('e.altKey') && mdEditorSrc.includes("e.key === 'ArrowDown'"));
  assert.ok(directEditorSrc.includes('e.altKey') && directEditorSrc.includes('e.shiftKey') && directEditorSrc.includes('cloneNode(true)'));

  // Title scrolls inside editor scroll container + no red focus-visible ring on notes editors/title
  const titleIdx = mdEditorSrc.indexOf('placeholder="Titre de la note..."');
  const scrollIdx = mdEditorSrc.lastIndexOf('overflow-y-auto', titleIdx);
  assert.ok(scrollIdx !== -1 && scrollIdx < titleIdx, 'Title input in NoteEditorPane must sit inside overflow-y-auto so title scrolls with note body');
  const cssSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('[data-notes-editor]:focus-visible') && cssSrc.includes('box-shadow: none !important'));
});

test('Alt+ArrowUp/ArrowDown moves lines cleanly and sidebar footer moved into Settings modal', () => {
  const upMid = moveMarkdownLines('one\ntwo\nthree', 5, 5, 'up');
  assert.equal(upMid.moved, true);
  assert.equal(upMid.content, 'two\none\nthree');
  assert.equal(upMid.nextSelStart, 1);

  const upTop = moveMarkdownLines('one\ntwo\nthree', 1, 1, 'up');
  assert.equal(upTop.moved, false);
  assert.equal(upTop.content, 'one\ntwo\nthree');

  const downMid = moveMarkdownLines('one\ntwo\nthree', 5, 5, 'down');
  assert.equal(downMid.moved, true);
  assert.equal(downMid.content, 'one\nthree\ntwo');
  assert.equal(downMid.nextSelStart, 11);

  const downMulti = moveMarkdownLines('one\ntwo\nthree', 0, 8, 'down');
  assert.equal(downMulti.moved, true);
  assert.equal(downMulti.content, 'three\none\ntwo');
  assert.equal(downMulti.nextSelStart, 6);
  assert.equal(downMulti.nextSelEnd, 13);

  const downEnd = moveMarkdownLines('one\ntwo', 5, 5, 'down');
  assert.equal(downEnd.moved, false);

  const mdEditorSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'),
    'utf8',
  );
  assert.ok(mdEditorSrc.includes('moveMarkdownLines'));

  const sidebarSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSidebar.tsx'),
    'utf8',
  );
  assert.equal(sidebarSrc.includes('Sauvegarde carnet (.zip)'), false, 'Sauvegarde carnet (.zip) must be moved out of sidebar');
  assert.equal(sidebarSrc.includes('Coffre .md & Sync'), false, 'Coffre .md & Sync must be moved out of sidebar');

  const settingsSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSettingsModal.tsx'),
    'utf8',
  );
  assert.ok(settingsSrc.includes('Sauvegarde carnet (.zip)') && settingsSrc.includes('Coffre .md & Sync'));
});

test('Editor formatting toolbar is collapsible and header tools live in right drawer', () => {
  const mdEditorSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'),
    'utf8',
  );
  const directEditorSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteWysiwygEditor.tsx'),
    'utf8',
  );
  assert.ok(mdEditorSrc.includes('useEditorToolbarExpanded') && mdEditorSrc.includes('data-editor-toolbar-toggle="markdown"'));
  assert.ok(directEditorSrc.includes('useEditorToolbarExpanded') && directEditorSrc.includes('data-editor-toolbar-toggle="wysiwyg"'));

  const drawerSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesRightToolsDrawer.tsx'),
    'utf8',
  );
  for (const expected of ['Nouvelle note', 'Importer', 'Modèles', 'Graphe', 'Tâches', 'Kanban', 'Canvas', 'Coffre', 'Flashcards']) {
    assert.ok(drawerSrc.includes(expected), `NotesRightToolsDrawer missing '${expected}'`);
  }

  const studioViewSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'),
    'utf8',
  );
  assert.ok(studioViewSrc.includes('NotesRightToolsDrawer') && studioViewSrc.includes('data-right-tools-toggle="1"'));
  assert.equal(studioViewSrc.includes('<FilePlus2'), false, 'Nouvelle note pill must live in right tools drawer rather than crowding top header');
  assert.ok(studioViewSrc.includes('min-w-[60px]') && !studioViewSrc.includes('min-w-[200px]'), 'Header search bar must shrink cleanly before wrapping');
  assert.ok(studioViewSrc.includes('data-header-tabs="1"') && studioViewSrc.indexOf('data-header-tabs="1"') < studioViewSrc.indexOf('</header>'), 'Tabs and split switcher must sit inside top header bar');
  assert.ok(studioViewSrc.includes('data-split-direct-toggle="1"') && !studioViewSrc.includes('Résultat — Aperçu interactif'), 'Split preview must use floating toggle instead of full-width sub-bar');

  const docViewerSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NativeDocViewer.tsx'),
    'utf8',
  );
  assert.ok(
    docViewerSrc.includes('data-doc-viewer-header="1"') && docViewerSrc.includes('flex-nowrap items-center justify-between'),
    'NativeDocViewer header bar must stay on a single line',
  );
  assert.ok(
    docViewerSrc.includes('officePdfDataCache') && docViewerSrc.includes('docContentCache'),
    'NativeDocViewer must cache parsed docs & office PDFs in memory for instant reopening',
  );
  const rustDocsViewerSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/notes_studio/docs_viewer.rs'),
    'utf8',
  );
  assert.equal(
    rustDocsViewerSrc.includes('Add-Type -'),
    false,
    'docs_viewer.rs must avoid slow Add-Type C# compilation when calling PowerPoint COM',
  );
  assert.ok(
    rustDocsViewerSrc.includes('PrintOptions.Ranges.Add') && rustDocsViewerSrc.includes('0xEFu8'),
    'docs_viewer.rs must pass valid COM PrintRange object and UTF-8 BOM to PowerShell',
  );
  assert.ok(
    rustDocsViewerSrc.includes('parse_ppt_slides_visual') && docViewerSrc.includes('PptVisualSlideDeck'),
    'Standalone pure-Rust/React PPT visual slide deck must render without Office or LibreOffice',
  );
});

test('Managed autonomous LibreOffice engine installer is wired end-to-end across Rust and UI', () => {
  const officeEngineSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/notes_studio/office_engine.rs'),
    'utf8',
  );
  for (const sym of [
    'resolve_latest_libreoffice_download',
    'get_managed_soffice_path',
    'isolated_lo_profile_dir',
    'notebook://office-engine-progress',
    'install_managed_office_engine',
    'remove_managed_office_engine',
  ]) {
    assert.ok(officeEngineSrc.includes(sym), `office_engine.rs missing '${sym}'`);
  }

  const rustDocsViewerSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/notes_studio/docs_viewer.rs'),
    'utf8',
  );
  assert.ok(
    rustDocsViewerSrc.includes('get_managed_soffice_path') &&
      rustDocsViewerSrc.includes('-env:UserInstallation=file:///') &&
      rustDocsViewerSrc.includes('impress_pdf_Export') &&
      rustDocsViewerSrc.includes('ExportNotesPages') &&
      rustDocsViewerSrc.includes('ExportOnlyNotesPages') &&
      rustDocsViewerSrc.includes('sanitize_impress_odp_notes_file') &&
      rustDocsViewerSrc.includes('v7_'),
    'docs_viewer.rs must prioritize managed portable soffice with isolated profile, impress_pdf_Export notes flags, and ODP notes sanitizer',
  );

  const mermaidSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/MathMermaidRenderer.tsx'),
    'utf8',
  );
  assert.ok(
    mermaidSrc.includes('data-mermaid-pan-viewport="1"') &&
      mermaidSrc.includes('dragStartRef') &&
      mermaidSrc.includes("from 'mermaid'") &&
      mermaidSrc.includes('.render(renderId') &&
      mermaidSrc.includes('preRenderMermaidSvgs'),
    'MermaidBlockView must use official mermaid engine with interactive drag-to-pan, zoom controls, and pre-rendered export support',
  );

  const interactiveExportSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/notes_studio/interactive_export.rs'),
    'utf8',
  );
  const mathMermaidHtmlSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/notes_studio/math_mermaid_html.rs'),
    'utf8',
  );
  assert.ok(
    interactiveExportSrc.includes('build_interactive_html_with_mermaids') &&
      mathMermaidHtmlSrc.includes('wrap_rendered_mermaid_svg'),
    'PDF/HTML export must embed pre-rendered official Mermaid SVGs instead of relying only on simplified Rust fallback',
  );

  const libSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/lib.rs'), 'utf8');
  const webStoreSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/api/webStore.ts'), 'utf8');
  const apiSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/api.ts'), 'utf8');
  for (const cmd of [
    'notes_get_office_engine_status',
    'notes_install_office_engine',
    'notes_remove_office_engine',
  ]) {
    assert.ok(libSrc.includes(cmd), `lib.rs missing '${cmd}'`);
    assert.ok(webStoreSrc.includes(cmd), `webStore.ts missing '${cmd}'`);
    assert.ok(apiSrc.includes(cmd), `api.ts missing '${cmd}'`);
  }

  const docViewerSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NativeDocViewer.tsx'),
    'utf8',
  );
  assert.ok(
    docViewerSrc.includes('handleInstallOfficeEngine') && docViewerSrc.includes('Installer LibreOffice autonome'),
    'NativeDocViewer must provide 1-click portable LibreOffice install action',
  );

  const settingsSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSettingsModal.tsx'),
    'utf8',
  );
  assert.ok(
    settingsSrc.includes('Moteur Office autonome (LibreOffice portable)') && settingsSrc.includes('handleInstallEngine') && settingsSrc.includes('handleRemoveEngine'),
    'NotesSettingsModal must expose managed LibreOffice status, install/update and removal controls',
  );
});

