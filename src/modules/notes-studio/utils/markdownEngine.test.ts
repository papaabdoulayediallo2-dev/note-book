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
  parseQcmBlock,
  serializeQcmBlock,
  setMarkdownTableColAlignment,
  slugifyHeading,
  sortMarkdownTableByColumn,
  toggleTaskAtLine,
  tokenizeCodeLine,
  updateFencedCodeBlockAtLine,
  updateImageBlockAtLine,
} from './markdownEngine.ts';
import {
  applyTemplateVariables,
  auditNotesVault,
  autoExtractFlashcardsFromCourse,
  buildFlashcardQuizOptions,
  exportFlashcardsToAnkiTsv,
  extractDueReminders,
  extractFlashcards,
  extractHighlightedSnippet,
  extractUncheckedTasksForCarryover,
  filterSlashCommands,
  matchesBooleanFuzzyText,
  parseAnkiTsvCsvToMarkdown,
  parseNoteProperties,
  resolveDynamicEmbed,
  resolveNoteByTitleOrAlias,
  scheduleFlashcardReview,
  setNoteProperty,
  SLASH_COMMAND_ITEMS,
  splitNoteIntoSlides,
} from './wikiFeatures.ts';
import {
  buildWordAutocompleteSuggestions,
  collectWordIndexFromText,
  extractWordTokenBeforeCursor,
  fuzzyMatchCandidate,
} from './wordAutocomplete.ts';
import {
  createDefaultMermaidBuilderState,
  generateMermaidCodeFromState,
  MERMAID_DIAGRAM_CATALOG,
} from './mermaidBuilderEngine.ts';
import {
  computeCodeBlockAutoIndentEnter,
  detectFencedCodeContextAtOffset,
  getCodeAutocompleteSuggestions,
  normalizeCodeLanguage,
  toggleCodeBlockComments,
  tokenizeCodeBlockLines,
} from './codeMirrorLanguages.ts';
import { DEVOPS_LESSONS_CATALOG } from './devopsLessonsCatalog.ts';
import {
  extractWordSpanAtOffset,
  mergeSpellSuggestions,
  transformTextCase,
} from '../../../shared/utils/textContextHelpers.ts';
import {
  buildFolderBookletMarkdown,
  findNotesReferencingWikiTitle,
  renameWikiLinksInMarkdown,
} from './vaultAutomationHelpers.ts';
import {
  computeArithmeticHornerWithSteps,
  computeProbabilityWithSteps,
} from './mathProbaArithCas.ts';
import {
  getActiveNotesThemeCssVars,
  resolveVideoPalette,
  syncVideoThemeWithNotesPreset,
} from '../../algo-studio/mediaVideo/algoVideoExporter.ts';
import { evalSafeMathVars } from './editorHelpers.ts';
import {
  applyDbAutomationsOnRowChange,
  computeColumnSummary,
  createMedicalItemsTrackerDatabase,
  createStarterDatabases,
  evaluateDbFormula,
  queryDbRows,
  syncBidirectionalRelation,
} from './relationalDbEngine.ts';
import { MEDICAL_TERMS_CATALOG } from './medicalDictionary.ts';
import {
  analyzeArterialBloodGas,
  BIOLOGICAL_CONSTANTS_CATALOG,
  calcCardiothoracicIndex,
  calcCorrectedSodiumAndAnionGap,
  calcEcgAnalysis,
  calcGlasgow,
  calcPediatricDose,
  calcPerfusionRate,
  calcRenalClearance,
  computeConcoursDiscordanceScore,
  parseDossierProgressifBlock,
  parseImageCompareBlock,
  parseOcclusionBlock,
  serializeDossierProgressifBlock,
  serializeImageCompareBlock,
  serializeOcclusionBlock,
} from './medicalSuiteEngine.ts';
import {
  analyzeBinaryNumber,
  buildTruthTableAndKarnaugh,
  computeCacheGeometry,
  evaluateInteractiveCircuit,
  simulateCpuPipeline,
} from './compArchEngine.ts';
import { computeVirtualWindow } from './listVirtualization.ts';
import {
  computeLinesPerPage,
  getPaperSurfaceCss,
  NOTEBOOK_COVERS_CATALOG,
  PAGE_FORMATS_CATALOG,
  PAPER_TEMPLATES_CATALOG,
  PAPER_TINTS_CATALOG,
  parseNotePageDirective,
  resolveEffectiveNotePageDirective,
  splitEditorLinesIntoWordPages,
  splitMarkdownIntoPages,
  stripNotePageDirective,
  upsertNotePageDirective,
} from './inkNotebookEngine.ts';
import { findStrokeIdsInsideLasso, snapStrokeToStraightLine, translateInkStrokes } from './inkEngine.ts';
import { INK_ELEMENTS_LIBRARY } from './elementsLibraryEngine.ts';
import { buildMultiPagePdfFromJpegs } from './pdfExportBuilder.ts';
import {
  BODY_FONT_OPTIONS,
  findBodyFontPreset,
  resolveBodyFontValue,
  resolveNotesTheme,
} from './tagIconsCatalog.ts';
import {
  balanceChemicalEquation,
  computeMolarMass,
  PERIODIC_ELEMENTS,
  solveChemistryEquilibrium,
} from './chemistryEngine.ts';
import { TAG_ICON_CATALOG } from './tagIconsCatalog.ts';
import { CODE_LANGUAGES_CATALOG } from './codeLanguagesCatalog.ts';
import {
  analyzeFunctionVariation,
  applyColorToMarkdownRange,
  applyFontToMarkdownRange,
  applyMultiCursorInput,
  buildEditorSegments,
  buildEditorSegmentsForRange,
  computeAutoIndentEnter,
  computeFenceStateBeforeLine,
  computeFoldableBlocks,
  computeFoldableSections,
  computeLcsDiff,
  evalSafeMathExpression,
  extractSelectionColorPayload,
  extractWeeklyAgenda,
  findNextOccurrence,
  mathExprToLatex,
  findWordAtOffset,
  handleAutoPairBackspace,
  handleAutoPairKey,
  hasInlineColorSyntax,
  MERMAID_TEMPLATES,
  pruneEmptyColorTags,
  pruneEmptyFontTags,
  spliceOpenSegment,
  stripColorInMarkdownRange,
  stripFontInMarkdownRange,
  stripMarkdownForSpeech,
  tokenizeColorBackdropSegments,
} from './editorHelpers.ts';
import { EXTRA_MATH_FORMULAS, SUPERIEUR_MATH_FORMULAS } from './mathFormulasCatalog.ts';
import { LATEX_SYMBOLS_CATALOG, LATEX_SYMBOL_CATEGORIES } from './latexSymbolsCatalog.ts';
import {
  analyzeContinuityAndDiffAtPoint,
  buildFunctionValueTable,
  computeAdvancedCasWithSteps,
  computeDerivativeWithSteps,
  computeEquationWithSteps,
  computeFullStudyWithSteps,
  computeIntegralWithSteps,
  computeLimitWithSteps,
  computeMatrixWithSteps,
} from './calculusStepsEngine.ts';
import {
  computeComplexCalcWithSteps,
  computeOdeWithSteps,
  computeSequenceWithSteps,
} from './mathCurriculumCas.ts';
import { MATH_LESSONS_CATALOG } from './mathLessonsCatalog.ts';
import { markdownToWysiwygHtml } from './wysiwygConvert.ts';
import {
  expandSnippetTemplate,
  extractSnippetFormFields,
  findSnippetTriggerMatch,
  formatSnippetLivePreview,
  isValidSnippetPrefixBoundary,
} from './snippetExpand.ts';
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
  for (const expected of [
    'obsidian-crimson',
    'windows-dark',
    'windows-light',
    'bear-dark',
    'paper-light',
    'sepia',
    'nord',
    'oled-contrast',
    'darcula',
    'dracula',
    'monokai',
    'one-dark',
    'tokyo-night',
    'gruvbox-dark',
    'catppuccin-mocha',
    'solarized-light',
  ]) {
    assert.ok(themeIds.has(expected as any), `Missing global AppThemeId '${expected}'`);
    assert.equal(isValidAppTheme(expected), true);
  }
  assert.equal(notesThemeToAppTheme('bear_dark'), 'bear-dark');
  assert.equal(notesThemeToAppTheme('paper_light'), 'paper-light');
  assert.equal(notesThemeToAppTheme('sepia'), 'sepia');
  assert.equal(notesThemeToAppTheme('nord'), 'nord');
  assert.equal(notesThemeToAppTheme('oled_contrast'), 'oled-contrast');
  assert.equal(notesThemeToAppTheme('darcula'), 'darcula');
  assert.equal(notesThemeToAppTheme('dracula'), 'dracula');
  assert.equal(notesThemeToAppTheme('monokai'), 'monokai');
  assert.equal(notesThemeToAppTheme('solarized_light'), 'solarized-light');

  assert.equal(isLightAppTheme('paper-light'), true);
  assert.equal(isLightAppTheme('sepia'), true);
  assert.equal(isLightAppTheme('windows-light'), true);
  assert.equal(isLightAppTheme('solarized-light'), true);
  assert.equal(isLightAppTheme('darcula'), false);
  assert.equal(isLightAppTheme('dracula'), false);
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
    interactiveExportSrc.includes('highlight_code_to_html') &&
    interactiveExportSrc.includes('tok-kw') &&
    mathMermaidHtmlSrc.includes('wrap_rendered_mermaid_svg'),
    'PDF/HTML export must embed pre-rendered official Mermaid SVGs and syntax-highlight fenced code blocks',
  );

  const editorSrcLineNums = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'),
    'utf8',
  );
  const settingsSrcLineNums = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSettingsModal.tsx'),
    'utf8',
  );
  const cmSurfaceSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/CodeMirrorSurface.tsx'),
    'utf8',
  );
  assert.ok(
    (editorSrcLineNums.includes('data-line-number-gutter={showLineNumbers') ||
      cmSurfaceSrc.includes('data-line-number-gutter={showLineNumbers')) &&
    editorSrcLineNums.includes('data-line-numbers-toggle="1"') &&
    settingsSrcLineNums.includes('show_line_numbers'),
    'NoteEditorPane and NotesSettingsModal must support toggleable line numbers',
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

test('Pro editor helpers (Ctrl+G, folding, auto-pairs, multi-cursor Ctrl+D), science blocks, TTS, agenda & LCS diff work cleanly', () => {
  // 1. Section folding + lossless segment splicing (ignoring # inside fenced code)
  const sampleLines = [
    '# Chapitre 1',
    'Ligne A',
    '```bash',
    '# Commentaire bash ignoré',
    '```',
    '## Sous-chapitre',
    'Détail B',
    '# Chapitre 2',
    'Fin C',
  ];
  const secs = computeFoldableSections(sampleLines);
  assert.equal(secs.length, 3);
  assert.equal(secs[0].headingLine, 0);
  assert.equal(secs[0].endLine, 6);

  const foldedSet = new Set<number>([0]);
  const segs = buildEditorSegments(sampleLines, foldedSet);
  assert.equal(segs.length, 2);
  assert.equal(segs[0].kind, 'folded');
  assert.equal(segs[1].kind, 'open');
  if (segs[1].kind === 'open') {
    const spliced = spliceOpenSegment(sampleLines.join('\n'), segs[1].startIdx, segs[1].lineCount, '# Chapitre 2\nFin Modifiée');
    assert.ok(spliced.includes('Détail B') && spliced.includes('Fin Modifiée'));
  }

  // Fold fenced blocks (algo, mermaid, plot, code) & LaTeX blocks with concise VS Code style summaries
  const blockFoldLines = [
    '# Cours Graphes',
    '```algo',
    '{"kind":"graph","algo":"dijkstra","sourceId":"A","targetId":"G"}',
    '```',
    'Texte normal',
    '```mermaid',
    'flowchart LR',
    '  A --> B',
    '```',
  ];
  const fBlocks = computeFoldableBlocks(blockFoldLines);
  assert.equal(fBlocks.length, 2);
  assert.equal(fBlocks[0].lang, 'algo');
  assert.ok(fBlocks[0].summary.includes('dijkstra') && fBlocks[0].summary.includes('A → G'));
  assert.equal(fBlocks[1].lang, 'mermaid');
  assert.equal(fBlocks[1].summary, 'flowchart LR');
  const foldedAlgoSegs = buildEditorSegments(blockFoldLines, new Set([1, 5]));
  assert.ok(foldedAlgoSegs.some((s) => s.kind === 'folded' && s.isBlock && s.blockLang === 'algo'));
  assert.ok(foldedAlgoSegs.some((s) => s.kind === 'folded' && s.isBlock && s.blockLang === 'mermaid'));

  // Per-page range folding keeps multi-page cards intact when a block/heading is collapsed inside a page
  const page1Segs = buildEditorSegmentsForRange(blockFoldLines, 0, 4, new Set([1]));
  assert.equal(page1Segs.length, 3);
  assert.equal(page1Segs[0].kind, 'open');
  assert.equal(page1Segs[1].kind, 'folded');
  assert.equal(page1Segs[2].kind, 'open');
  const page2Segs = buildEditorSegmentsForRange(blockFoldLines, 5, 8, new Set([1]));
  assert.equal(page2Segs.length, 1);
  assert.equal(page2Segs[0].kind, 'open');

  // 2. Auto-pairs, smart backspace & auto-indent
  const wrapped = handleAutoPairKey('hello world', 6, 11, '"');
  assert.equal(wrapped?.content, 'hello "world"');
  const inserted = handleAutoPairKey('foo ', 4, 4, '(');
  assert.equal(inserted?.content, 'foo ()');
  assert.equal(inserted?.nextSelStart, 5);
  const backspaced = handleAutoPairBackspace('foo ()', 5, 5);
  assert.equal(backspaced?.content, 'foo ');
  const apostropheSkipped = handleAutoPairKey("l", 1, 1, "'");
  assert.equal(apostropheSkipped, null);
  const indented = computeAutoIndentEnter('  - [ ] Tâche 1', 15, 15);
  assert.equal(indented.content, '  - [ ] Tâche 1\n  - [ ] ');

  // 3. Ctrl+D multi-cursor word finding & simultaneous edit
  const textMulti = 'let alpha = alpha + alpha;';
  const w0 = findWordAtOffset(textMulti, 5);
  assert.deepEqual(w0, { start: 4, end: 9 });
  const w1 = findNextOccurrence(textMulti, 'alpha', [w0!]);
  assert.deepEqual(w1, { start: 12, end: 17 });
  const multiRes = applyMultiCursorInput(textMulti, [w0!, w1!], { type: 'insert', value: 'beta' });
  assert.equal(multiRes.content, 'let beta = beta + alpha;');

  // 4. LCS Diff (side-by-side & unified)
  const diff = computeLcsDiff('a\nb\nc', 'a\nb2\nc\nd');
  assert.ok(diff.removedCount === 1 && diff.addedCount === 2);
  assert.ok(diff.sideBySide.some((r) => r.kind === 'changed' && r.leftText === 'b' && r.rightText === 'b2'));

  // 5. Safe math expression evaluator (without eval) + speech cleanup + Mermaid templates
  assert.ok(Math.abs((evalSafeMathExpression('sin(pi / 2) + x^2', 3) ?? 0) - 10) < 1e-6);
  assert.equal(evalSafeMathExpression('1 / (x - 2)', 2), null);
  const spoken = stripMarkdownForSpeech('Mon Cours', '## Intro\n- [ ] Lire **vite** [[Autre|le chapitre]].');
  assert.ok(spoken[0]?.includes('Mon Cours.') && spoken[1]?.includes('Lire vite le chapitre.'));
  assert.ok(MERMAID_TEMPLATES.length >= 6);

  // 6. Weekly Agenda extraction (@today & @remind)
  const fakeNote = {
    id: 'n1',
    title: 'Planning',
    content: '- [ ] Fait aujourd hui @today\n- [ ] Hier @remind(2020-01-01 09:00)\n- [ ] Libre',
    folder_id: null,
    tags: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    is_pinned: false,
    is_trashed: false,
    is_archived: false,
    is_locked: false,
    is_read_only: false,
    is_journal: false,
    direction: 'auto',
    view_mode: 'split',
    word_count: 10,
    char_count: 60,
    reading_minutes: 1,
    todo_total: 3,
    todo_done: 0,
    attachments: [],
    link_previews: [],
    snapshots: [],
  };
  const agenda = extractWeeklyAgenda([fakeNote], new Date('2026-05-10T10:00:00Z'));
  assert.equal(agenda.find((t) => t.text.includes('aujourd'))?.bucket, 'today');
  assert.equal(agenda.find((t) => t.text.includes('Hier'))?.bucket, 'overdue');
  assert.equal(agenda.find((t) => t.text.includes('Libre'))?.bucket, 'unscheduled');

  // 7. Wire checks on NoteEditorPane, ScienceRenderers, MathMermaidRenderer, GlobalTasksModal, VersionHistoryModal, NoteAudioReaderModal
  const editorSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'), 'utf8');
  const viewSrcStatus = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'), 'utf8');
  assert.ok(
    editorSrc.includes('data-goto-line-bar="1"') &&
    viewSrcStatus.includes('data-editor-statusbar="1"') &&
    viewSrcStatus.includes('useState(false)') &&
    editorSrc.includes('highlightActiveLine') &&
    editorSrc.includes('data-column-guide="80"') &&
    editorSrc.includes('MermaidBuilderModal') &&
    editorSrc.includes('typewriterMode'),
    'NoteEditorPane and NotesStudioView missing Ctrl+G, unified status bar, optional active line highlight, column guide, typewriter mode, or Mermaid templates',
  );

  const rendererSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteMarkdownRenderer.tsx'), 'utf8');
  const sciSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/ScienceRenderers.tsx'), 'utf8');
  const mmdSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/MathMermaidRenderer.tsx'), 'utf8');
  const formulaModalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/MathFormulaBuilderModal.tsx'), 'utf8');
  assert.ok(
    rendererSrc.includes('MathPlotBlockView') &&
    rendererSrc.includes('VariationTableBlockView') &&
    rendererSrc.includes('CircuitDiagramBlockView') &&
    sciSrc.includes('evalSafeMathExpression') &&
    sciSrc.includes('markerEnd=') &&
    mmdSrc.includes('\\ce') &&
    mmdSrc.includes('image/svg+xml') &&
    formulaModalSrc.includes('data-formula-science-tab="1"') &&
    formulaModalSrc.includes('data-auto-variation-panel="1"') &&
    formulaModalSrc.includes('data-variation-symbol-bar="1"') &&
    formulaModalSrc.includes('data-fx-math-keyboard="1"') &&
    formulaModalSrc.includes('data-function-preview-card="1"') &&
    formulaModalSrc.includes('data-calculus-solver-panel="1"') &&
    formulaModalSrc.includes('data-calculus-steps-preview="1"') &&
    formulaModalSrc.includes('data-calculus-full-keyboard="1"') &&
    formulaModalSrc.includes('SafeMathPreviewBoundary'),
    'Science renderers, textbook SVG variation table, mhchem \\ce, Mermaid SVG/PNG export, and formula science tab must be wired',
  );

  // Extended safe evaluator (implicit mul, -x^2 precedence, French/Unicode math functions) & LaTeX formatting
  assert.equal(evalSafeMathExpression('-x^2 + 4x', 2), 4);
  assert.equal(evalSafeMathExpression('-x^2', -3), -9);
  assert.equal(evalSafeMathExpression('2(x+1)(x-1)', 3), 16);
  assert.equal(evalSafeMathExpression('√(4 - x²) + |x|', 0), 2);
  assert.ok(Math.abs((evalSafeMathExpression('arctan(1) + sh(0) + ln(e)', 0) ?? 0) - (Math.PI / 4 + 1)) < 1e-6);
  assert.ok(mathExprToLatex('(x^2 + 1)/(x - 1)').includes('\\frac'));

  // Automatic calculus variation analysis for polynomials, poles, ln(x)/x, bounded roots, exterior gaps & abs corners
  const varCubic = analyzeFunctionVariation('x^3 - 3*x', '-∞', '+∞');
  assert.ok(varCubic && varCubic.xLine === '-∞, -1, 1, +∞');
  assert.equal(varCubic.signLine, '+, 0, -, 0, +');
  assert.equal(varCubic.fxLine, '-∞, ↗, 2, ↘, -2, ↗, +∞');
  assert.equal(varCubic.domainLabel, 'ℝ');
  assert.equal(varCubic.parityLabel, 'impaire');

  const varNegQuad = analyzeFunctionVariation('-x² + 4x', '-∞', '+∞');
  assert.ok(varNegQuad && varNegQuad.xLine === '-∞, 2, +∞' && varNegQuad.fxLine.includes('4'));

  const varPole = analyzeFunctionVariation('1/x', '-∞', '+∞');
  assert.ok(varPole && varPole.signLine.includes('||') && varPole.fxLine.includes('||'));
  assert.ok(varPole.domainLabel.includes('0'));

  const varLnOverX = analyzeFunctionVariation('ln(x)/x', '-∞', '+∞');
  assert.ok(varLnOverX && varLnOverX.xLine === '0, e, +∞' && varLnOverX.domainLabel.includes('0'));

  const varHalfCircle = analyzeFunctionVariation('√(4 - x²)', '-∞', '+∞');
  assert.ok(varHalfCircle && varHalfCircle.xLine === '-2, 0, 2' && varHalfCircle.domainLabel === '[-2, 2]');

  const varGap = analyzeFunctionVariation('sqrt(x^2 - 4)', '-∞', '+∞');
  assert.ok(varGap && varGap.signLine.includes('///') && varGap.domainLabel.includes('∪'));

  const varAbs = analyzeFunctionVariation('|x^2 - 4|', '-∞', '+∞');
  assert.ok(varAbs && varAbs.xLine.includes('-2') && varAbs.xLine.includes('0') && varAbs.xLine.includes('2'));

  // Nerdamer CAS step-by-step Limits & Primitives/Integrals engine
  const limSin = computeLimitWithSteps('sin(x)/x', '0', 'both');
  assert.ok(limSin && limSin.resultText === '1' && limSin.steps.length >= 3);
  assert.ok(limSin.indeterminateForm === '0 / 0');

  const limExpInf = computeLimitWithSteps('(1+1/x)^x', '+∞', 'both');
  assert.ok(limExpInf && limExpInf.resultText === 'e');

  const intIpp = computeIntegralWithSteps('x*e^x');
  assert.ok(intIpp && intIpp.steps.some((s) => s.title.includes('parties')) && intIpp.antiderivativeLatex.includes('e^{x}'));

  const intPartfrac = computeIntegralWithSteps('(2*x+3)/(x^2-1)');
  assert.ok(intPartfrac && intPartfrac.steps.some((s) => s.title.includes('éléments simples')) && intPartfrac.antiderivativeLatex.includes('\\ln'));

  const intDef = computeIntegralWithSteps('sin(x)', { lower: '0', upper: 'pi' });
  assert.ok(intDef && intDef.isDefinite && intDef.definiteValueText === '2');

  // Derivatives f'(x), f''(x), f^(3)(x), tangent line, product/quotient steps & Full Study
  const drvCubic = computeDerivativeWithSteps('x^3 - 3*x', 3, '1');
  assert.ok(
    drvCubic &&
    drvCubic.secondDerivativeText === '6*x' &&
    drvCubic.nthDerivativeText === '6' &&
    drvCubic.criticalPointsLatex?.includes('1') &&
    drvCubic.inflectionPointsLatex === '0' &&
    drvCubic.tangentLineLatex?.includes('y ='),
  );

  const drvQuot = computeDerivativeWithSteps('(x^2+1)/(x-1)', 2, '0');
  assert.ok(drvQuot && drvQuot.steps.some((s) => s.title.includes('quotient u / v')));

  const fullStudy = computeFullStudyWithSteps('x^3 - 3*x');
  assert.ok(
    fullStudy &&
    fullStudy.domainLabel === 'ℝ' &&
    fullStudy.secondDerivativeLatex.includes('6') &&
    fullStudy.variationCode?.includes('↗') &&
    fullStudy.markdownSnippet.includes('Étude complète'),
  );

  // Incomplete syntax safety (e.g. typing '^', 'x^', 'x^(' live must never throw)
  for (const partial of ['^', 'x^', '^2', 'x^^2', 'x^(', '()', '/', '|', '2*']) {
    assert.doesNotThrow(() => evalSafeMathExpression(partial, 1));
    assert.doesNotThrow(() => mathExprToLatex(partial));
    assert.doesNotThrow(() => analyzeFunctionVariation(partial));
    assert.doesNotThrow(() => computeLimitWithSteps(partial, '0'));
    assert.doesNotThrow(() => computeDerivativeWithSteps(partial, 2, '0'));
    assert.doesNotThrow(() => computeIntegralWithSteps(partial));
    assert.doesNotThrow(() => computeFullStudyWithSteps(partial));
    assert.doesNotThrow(() => computeEquationWithSteps(partial));
    assert.doesNotThrow(() => computeMatrixWithSteps(partial));
    assert.doesNotThrow(() => computeAdvancedCasWithSteps(partial, 'taylor'));
  }

  // Equations, Linear Systems, Matrices, Taylor, Laplace & Value Tables
  const eqQuad = computeEquationWithSteps('2*x^2 - 5*x + 2 = 0');
  assert.ok(eqQuad && eqQuad.discriminantLatex === '9' && eqQuad.canonicalFormLatex);

  const eqSys = computeEquationWithSteps('2*x + y = 5\nx - y = 1');
  assert.ok(eqSys && eqSys.isSystem && eqSys.solutionsText.includes('x = 2') && eqSys.solutionsText.includes('y = 1'));

  const matRes = computeMatrixWithSteps('1, 2\n3, 4', '2, 0\n1, 2');
  assert.ok(matRes && matRes.detLatex === '-2' && matRes.traceLatex === '5' && matRes.inverseLatex && matRes.productLatex);

  const dlSin = computeAdvancedCasWithSteps('sin(x)', 'taylor', { center: '0', order: 5 });
  assert.ok(dlSin && dlSin.resultLatex.includes('120'));

  const lapRes = computeAdvancedCasWithSteps('t^2*e^(-3*t)', 'laplace', { varName: 't' });
  assert.ok(lapRes && lapRes.resultLatex.includes('s+3'));

  const valTbl = computeAdvancedCasWithSteps('x^2', 'table', { tMin: 0, tMax: 2, tStep: 1 });
  assert.ok(valTbl && valTbl.markdownTable?.includes('| 2 | 4 |'));

  // Science SVG export, Deep Links, Doc Search, Rich DOCX, Templates, Global ErrorBoundary & Code-Splitting
  const interactiveExportSrc2 = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/notes_studio/interactive_export.rs'), 'utf8');
  const libSrc2 = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/lib.rs'), 'utf8');
  const apiSrc2 = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/api.ts'), 'utf8');
  const webStoreSrc2 = fs.readFileSync(path.join(ROOT_DIR, 'src/api/webStore.ts'), 'utf8');
  assert.ok(
    sciSrc.includes('preRenderScienceSvgs') &&
    sciSrc.includes('parsePlotSpec') &&
    interactiveExportSrc2.includes('__sci_') &&
    viewSrcStatus.includes('preRenderScienceSvgs') &&
    viewSrcStatus.includes('NotesPaneSafeBoundary') &&
    viewSrcStatus.includes('React.lazy'),
  );
  const nativeDocSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NativeDocViewer.tsx'), 'utf8');
  const cmdPalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesCommandPalette.tsx'), 'utf8');
  const expImpSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/notes_studio/export_import.rs'), 'utf8');
  const modRsSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/notes_studio/mod.rs'), 'utf8');
  const docsRsSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/notes_studio/docs_viewer.rs'), 'utf8');
  const viteCfgSrc = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
  const appRootSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');
  assert.ok(
    nativeDocSrc.includes('data-cite-doc-page-btn="1"') &&
    cmdPalSrc.includes('searchExternalDocs') &&
    docsRsSrc.includes('search_external_documents') &&
    libSrc2.includes('notes_search_external_docs') &&
    apiSrc2.includes('notes_search_external_docs') &&
    webStoreSrc2.includes('notes_search_external_docs') &&
    expImpSrc.includes('write_rich_docx_from_markdown') &&
    modRsSrc.includes('tpl-math-physics') &&
    modRsSrc.includes('tpl-sql-oracle') &&
    viteCfgSrc.includes('codeSplitting') &&
    appRootSrc.includes('GlobalAppErrorBoundary'),
  );

  const ttsSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteAudioReaderModal.tsx'), 'utf8');
  const tasksSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/GlobalTasksModal.tsx'), 'utf8');
  const histSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/VersionHistoryModal.tsx'), 'utf8');
  assert.ok(
    ttsSrc.includes('speechSynthesis') &&
    tasksSrc.includes('extractWeeklyAgenda') &&
    histSrc.includes('computeLcsDiff'),
    'TTS Audio Reader, Weekly Agenda Tasks, and LCS Diff Version History must be wired',
  );

  // Polar/Parametric/3D/Chart + Full Study differentiability & value table
  assert.ok(Math.abs((evalSafeMathVars('x^2 + y^2', { x: 3, y: 4 }) ?? 0) - 25) < 1e-6);
  assert.ok(Math.abs((evalSafeMathVars('2*(1+cos(theta))', { theta: 0 }) ?? 0) - 4) < 1e-6);
  const absStudy = computeFullStudyWithSteps('|x^2 - 4|', 'x', { xmin: -4, xmax: 4 });
  assert.ok(
    absStudy &&
    absStudy.differentiabilitySummary.includes('anguleux') &&
    absStudy.valueTable.length >= 9 &&
    absStudy.detailedDerivativeSteps.length >= 1,
    'Full study must compute differentiability details and value table',
  );

  // Cloze flashcards, QCM choices, Anki TSV import/export, and Slide speaker notes
  const clozeCards = extractFlashcards([
    {
      id: 'n_cloze',
      title: 'Cours Analyse',
      folder_id: null,
      content: 'La dérivée de ln(x) vaut {{1/x}} sur R*+.\ne^0 :: 1\ncos(0) :: 1\nsin(0) :: 0',
      tags: [],
      is_pinned: false,
      is_archived: false,
      is_trashed: false,
      is_read_only: false,
      is_journal: false,
      direction: 'auto',
      view_mode: 'split',
      is_locked: false,
      created_at: '',
      updated_at: '',
      attachments: [],
    } as any,
  ]);
  assert.ok(clozeCards.some((c) => c.kind === 'cloze' && c.answer === '1/x' && c.question.includes('[____]')));
  const qcmOpts = buildFlashcardQuizOptions(clozeCards[0], clozeCards, 4);
  assert.equal(qcmOpts.length, 4);
  assert.ok(qcmOpts.includes(clozeCards[0].answer));
  const ankiTsv = exportFlashcardsToAnkiTsv(clozeCards);
  const parsedAnki = parseAnkiTsvCsvToMarkdown(ankiTsv);
  assert.equal(parsedAnki.length, clozeCards.length);

  const presenterSlides = splitNoteIntoSlides('## Intro\nContenu visible\n<!-- note: Parler du théorème ici -->', 'Titre');
  assert.ok(
    presenterSlides.length === 1 &&
    presenterSlides[0].speakerNotes?.includes('théorème') &&
    !presenterSlides[0].markdown.includes('Parler du théorème'),
  );

  // Check Science 3D/Chart, PDF Annotator, Excel/CSV DB Import, and Canvas SVG/PNG/Outline
  const dbModalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesDatabaseModal.tsx'), 'utf8');
  const canvasModalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/InfiniteCanvasModal.tsx'), 'utf8');
  const pdfAnnSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/PdfAnnotatorCanvas.tsx'), 'utf8');
  const slideModalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteSlideshowModal.tsx'), 'utf8');
  assert.ok(
    sciSrc.includes('Plot3DBlockView') &&
    sciSrc.includes('DataChartBlockView') &&
    sciSrc.includes('__sci_plot3d__') &&
    sciSrc.includes('__sci_chart__') &&
    dbModalSrc.includes('parseSpreadsheetBytes') &&
    dbModalSrc.includes('buildDatabaseFromSheet') &&
    canvasModalSrc.includes('buildCanvasSvgExport') &&
    canvasModalSrc.includes('buildCanvasMarkdownOutline') &&
    pdfAnnSrc.includes('pdfjs-dist') &&
    slideModalSrc.includes('speakerNotes'),
  );

  // Custom-step value table, continuity & differentiability at x0, complex numbers, sequences, ODEs & lessons
  const steppedTbl = buildFunctionValueTable('x^2', 0, 2, { step: 0.5 });
  assert.equal(steppedTbl.rows.length, 5);
  assert.equal(steppedTbl.rows[1].x, '0.5');
  assert.equal(steppedTbl.rows[1].fx, '0.25');

  const contAbs = analyzeContinuityAndDiffAtPoint('|x^2 - 4|', '2', 'x');
  assert.ok(
    contAbs &&
    contAbs.isContinuous &&
    !contAbs.isDifferentiable &&
    contAbs.geometricInterpretation.includes('anguleux'),
  );
  const contSq = analyzeContinuityAndDiffAtPoint('x^2', '1', 'x');
  assert.ok(contSq && contSq.isContinuous && contSq.isDifferentiable && contSq.tangentLatex);

  const cpxSingle = computeComplexCalcWithSteps({ subMode: 'single', z1Raw: '5 + 12*i', powerN: 2, rootN: 3 });
  assert.ok(cpxSingle && cpxSingle.steps.length >= 4 && cpxSingle.summaryLatex.includes('13'));
  const cpxQuad = computeComplexCalcWithSteps({
    subMode: 'quadratic',
    z1Raw: '',
    coefA: '1',
    coefB: '5 + i',
    coefC: '6 + 7*i',
  });
  assert.ok(cpxQuad && cpxQuad.steps.some((s) => s.tex?.includes('-4') || s.tex?.includes('i')));
  const cpxTr = computeComplexCalcWithSteps({
    subMode: 'transform',
    z1Raw: '',
    transformA: '-1 + i',
    transformB: '-1 - 2*i',
  });
  assert.ok(cpxTr && cpxTr.summaryLatex.includes('Similitude directe'));

  const seqAG = computeSequenceWithSteps({
    mode: 'arith_geom',
    pIndex: 0,
    uP: 2,
    rOrQ: 2 / 3,
    bConst: 1,
    nTarget: 6,
  });
  assert.ok(seqAG && seqAG.limitLatex.includes('3') && seqAG.terms.length >= 6);

  const odeRes = computeOdeWithSteps({
    order: 2,
    a: 1,
    b: -2,
    c: 1,
    rhsConst: 0,
    x0: 0,
    y0: 3,
    dy0: 4,
  });
  assert.ok(odeRes && odeRes.generalLatex.includes('Ax + B'));

  assert.equal(MATH_LESSONS_CATALOG.length, 6);
  const mathRendererSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/MathMermaidRenderer.tsx'), 'utf8');
  const mathHtmlRsSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/notes_studio/math_mermaid_html.rs'), 'utf8');
  assert.ok(
    mathRendererSrc.includes("'\\\\dfrac'") &&
    mathRendererSrc.includes("'\\\\displaystyle'") &&
    mathRendererSrc.includes("'\\\\operatorname'") &&
    mathHtmlRsSrc.includes('"\\\\dfrac"') &&
    mathHtmlRsSrc.includes('"\\\\displaystyle"') &&
    viewSrcStatus.includes('MathLessonsModal') &&
    fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesRightToolsDrawer.tsx'), 'utf8').includes('onOpenLessons'),
  );
});

test('flashcard blocks and inline cloze deletions render cleanly with LaTeX and metadata guards', () => {
  const sample = [
    'statut:: À faire',
    'Quelle est la dérivée de $x^2$ ? :: $2x$',
    'La dérivée de $\\ln(x)$ est {{1/x}} sur $]0,+\\infty[$.',
    'Q: Primitive de $e^x$ ?',
    'R: $e^x + C$',
    'Date du jour : {{date}}',
  ].join('\n');

  const blocks = parseMarkdownBlocks(sample);
  assert.equal(blocks[0].type, 'paragraph');
  assert.equal(blocks[1].type, 'flashcard');
  if (blocks[1].type === 'flashcard') {
    assert.ok(blocks[1].question.some((s) => s.kind === 'math' && s.tex === 'x^2'));
    assert.ok(blocks[1].answer.some((s) => s.kind === 'math' && s.tex === '2x'));
  }

  assert.equal(blocks[2].type, 'paragraph');
  if (blocks[2].type === 'paragraph') {
    const cloze = blocks[2].segments.find((s) => s.kind === 'cloze');
    assert.ok(cloze && cloze.kind === 'cloze' && cloze.answer === '1/x');
  }

  assert.equal(blocks[3].type, 'flashcard');
  assert.equal(blocks[4].type, 'paragraph');
  if (blocks[4].type === 'paragraph') {
    assert.equal(blocks[4].segments.some((s) => s.kind === 'cloze'), false);
  }

  const inlineNested = parseInlineMarkdown('Résultat : {{c1::$\\frac{1}{x}$}} et {{c2::2x}}');
  const clozes = inlineNested.filter((s) => s.kind === 'cloze');
  assert.equal(clozes.length, 2);
  if (clozes[0].kind === 'cloze' && clozes[1].kind === 'cloze') {
    assert.equal(clozes[0].answer, '$\\frac{1}{x}$');
    assert.equal(clozes[1].answer, '2x');
  }

  const extracted = extractFlashcards([
    {
      id: 'n-fc',
      title: 'Révision',
      content: [
        'statut:: En cours',
        'Quelle est la dérivée de $x^2$ ? :: $2x$',
        'La dérivée est {{\\frac{1}{x}}} et {{c1::2x}}.',
      ].join('\n'),
      tags: [],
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
      word_count: 10,
      char_count: 50,
      reading_minutes: 1,
      todo_total: 0,
      todo_done: 0,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  ]);
  assert.equal(extracted.length, 3);
  assert.equal(extracted[0].kind, 'qa');
  assert.equal(extracted[1].kind, 'cloze');
  assert.equal(extracted[1].answer, '\\frac{1}{x}');
  assert.equal(extracted[2].kind, 'cloze');
  assert.equal(extracted[2].answer, '2x');

  const qcmMd = serializeQcmBlock([
    {
      question: 'Quelle est la dérivée de $\\ln(x)$ ?',
      options: [
        { text: '$\\ln(x)$', isCorrect: false },
        { text: '$\\frac{1}{x}$', isCorrect: true },
        { text: '$e^x$', isCorrect: false },
      ],
      multiple: false,
      explanation: 'Dérivée usuelle sur ]0,+∞[.',
    },
    {
      question: 'Quelles fonctions sont paires ?',
      options: [
        { text: '$\\cos(x)$', isCorrect: true },
        { text: '$x^2$', isCorrect: true },
        { text: '$\\sin(x)$', isCorrect: false },
      ],
      multiple: true,
    },
  ]);
  assert.ok(qcmMd.startsWith('```qcm') && qcmMd.includes('- [x] $\\frac{1}{x}$'));

  const qcmBlocks = parseMarkdownBlocks(qcmMd);
  assert.equal(qcmBlocks[0].type, 'code');
  if (qcmBlocks[0].type === 'code') {
    const parsedQcm = parseQcmBlock(qcmBlocks[0].code);
    assert.equal(parsedQcm.length, 2);
    assert.equal(parsedQcm[0].multiple, false);
    assert.equal(parsedQcm[0].explanation, 'Dérivée usuelle sur ]0,+∞[.');
    assert.equal(parsedQcm[1].multiple, true);
    assert.equal(parsedQcm[1].options.filter((o) => o.isCorrect).length, 2);
  }

  const qcmExtracted = extractFlashcards([
    {
      id: 'n-qcm',
      title: 'QCM Analyse',
      content: qcmMd,
      tags: [],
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
      word_count: 10,
      char_count: 50,
      reading_minutes: 1,
      todo_total: 0,
      todo_done: 0,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  ]);
  assert.equal(qcmExtracted.length, 2);
  assert.equal(qcmExtracted[0].kind, 'qcm');
  assert.deepEqual(buildFlashcardQuizOptions(qcmExtracted[0], qcmExtracted), [
    '$\\ln(x)$',
    '$\\frac{1}{x}$',
    '$e^x$',
  ]);
  assert.equal(filterSlashCommands('qcm').some((c) => c.id === 'qcm'), true);

  const rendererSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteMarkdownRenderer.tsx'), 'utf8');
  assert.ok(rendererSrc.includes('QcmBlockView') && !rendererSrc.includes('dark:text-slate-100'));
});

test('Primitive.pdf lesson, area between two curves, probability/arithmetic CAS, auto-extract, template vars & daily carryover', () => {
  // 1. 6e leçon Maths : Primitive.pdf
  assert.equal(MATH_LESSONS_CATALOG.length, 6);
  const primLesson = MATH_LESSONS_CATALOG.find((l) => l.pdfFilename === 'Primitive.pdf');
  assert.ok(primLesson && primLesson.markdown.includes('\\cos^2 x') && primLesson.markdown.includes('area=-1..2'));

  // 2. Aire entre deux courbes : int_{-1}^{2} |(x+2) - x^2| dx = 9/2 = 4.5
  const plotSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/ScienceRenderers.tsx'), 'utf8');
  assert.ok(plotSrc.includes('betweenTwoCurves') && plotSrc.includes('buildPlotAreaPolygonPath'));

  // 3. Solveur Probabilités & Dénombrement
  const binRes = computeProbabilityWithSteps({ subMode: 'binomial', n: 10, p: 0.5, k: 5, a: 4, b: 6 });
  assert.ok(binRes && binRes.summaryLatex.includes('E(X)=5') && (binRes.binomialBars?.length ?? 0) === 11);
  const normRes = computeProbabilityWithSteps({ subMode: 'normal', mu: 0, sigma: 1, a: -1, b: 1 });
  assert.ok(normRes && normRes.summaryLatex.includes('0.6827') && (normRes.normalCurve?.points.length ?? 0) > 50);
  const combRes = computeProbabilityWithSteps({ subMode: 'combinatorics', n: 6, k: 2 });
  assert.ok(combRes && combRes.summaryLatex.includes('15'));
  const treeRes = computeProbabilityWithSteps({ subMode: 'tree', pA: 0.4, pBgivenA: 0.8, pBgivenNotA: 0.1 });
  assert.ok(treeRes && treeRes.treeMermaid?.includes('flowchart LR'));

  // 4. Arithmétique & Division d'Horner
  const hornerRes = computeArithmeticHornerWithSteps({
    subMode: 'horner',
    polyInput: 'x^3 - 6*x^2 + 11*x - 6',
    x0: 2,
  });
  assert.ok(hornerRes?.hornerTable && hornerRes.hornerTable.remainder === 0);
  assert.deepEqual(hornerRes.hornerTable.quotientCoeffs, [1, -4, 3]);
  assert.ok(hornerRes.steps.some((s) => s.tex?.includes('{2;\\; 1;\\; 3}') || s.tex?.includes('1;\\; 3')));

  const euclidRes = computeArithmeticHornerWithSteps({ subMode: 'euclid', a: 168, b: 120, c: 24 });
  assert.ok(euclidRes && euclidRes.summaryLatex.includes('= 24'));
  const congRes = computeArithmeticHornerWithSteps({ subMode: 'congruence', a: 2, b: 1, modN: 10, powerK: 10 });
  assert.ok(congRes && congRes.summaryLatex.includes('2^{10}'));

  // 5. Extraction automatique de flashcards depuis un cours
  const autoCards = autoExtractFlashcardsFromCourse(
    '# Limites & Primitives\n- **Bijection** : Application injective et surjective entre deux ensembles.\n$$\\cos^2(x) = \\frac{1+\\cos(2x)}{2}$$\nOn appelle **asymptote** une droite dont la courbe se rapproche à l’infini.',
  );
  assert.ok(autoCards.length >= 3);
  assert.ok(autoCards.some((c) => c.kind === 'qa' && c.markdown.includes('::')));
  assert.ok(autoCards.some((c) => c.kind === 'cloze' && c.markdown.includes('{{asymptote}}')));

  // 6. Variables de modèles & Report Daily Notes
  const expanded = applyTemplateVariables('Date={{date}} Fr={{date_fr}} H={{heure}} Dir={{dossier}} T={{titre}}', {
    folderName: 'Maths',
    title: 'Cours 1',
    now: new Date(2026, 11, 31, 9, 45),
  });
  assert.equal(expanded, 'Date=2026-12-31 Fr=31/12/2026 H=09:45 Dir=Maths T=Cours 1');

  const carried = extractUncheckedTasksForCarryover(
    [
      {
        id: 'j-yest',
        title: 'Journal — 2026-12-30',
        content: '- [x] Fait\n- [ ] Finir exos Primitive\n- [ ] Relire Horner',
        tags: [],
        is_pinned: false,
        is_archived: false,
        is_trashed: false,
        is_read_only: false,
        is_journal: true,
        journal_date: '2026-12-30',
        direction: 'auto',
        view_mode: 'split',
        is_locked: false,
        attachments: [],
        link_previews: [],
        word_count: 5,
        char_count: 20,
        reading_minutes: 1,
        todo_total: 3,
        todo_done: 1,
        created_at: '2026-12-30T08:00:00Z',
        updated_at: '2026-12-30T08:00:00Z',
      },
    ],
    '2026-12-31',
  );
  assert.equal(carried.prevDate, '2026-12-30');
  assert.deepEqual(carried.tasks, ['- [ ] Finir exos Primitive', '- [ ] Relire Horner']);

  // 7. Bouton Leçons Maths & Labo Algorithmes (barre d'outils Σ / éditeur + modale thématisée)
  const sidebarSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSidebar.tsx'), 'utf8');
  const rightDrawerSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesRightToolsDrawer.tsx'), 'utf8');
  const editorPaneSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'), 'utf8');
  const wysiwygSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteWysiwygEditor.tsx'), 'utf8');
  const algoViewSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/algo-studio/views/AlgoStudioView.tsx'), 'utf8');
  const notesViewSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'), 'utf8');
  assert.ok(sidebarSrc.includes('data-sidebar-lessons-btn') && sidebarSrc.includes('data-sidebar-algo-btn') && rightDrawerSrc.includes('PomodoroStudyWidget'));
  assert.ok(
    editorPaneSrc.includes('notebook:open-algo-studio') &&
    wysiwygSrc.includes('notebook:open-algo-studio') &&
    notesViewSrc.includes('AlgoStudioView') &&
    algoViewSrc.includes('algoThemeAdapt.css') &&
    algoViewSrc.includes('notebook:insert-algo-markdown'),
  );

  // 8. Blocs ```algo interactifs (pas d'image PNG statique) dans les notes
  const rendererSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteMarkdownRenderer.tsx'),
    'utf8',
  );
  const blockViewSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/AlgoBlockView.tsx'),
    'utf8',
  );
  const snapshotStoreSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/algo-studio/algoLiveSnapshotStore.ts'),
    'utf8',
  );
  const sdTabSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/algo-studio/components/SystemDesignStudioTab.tsx'),
    'utf8',
  );
  assert.ok(
    rendererSrc.includes("langLc === 'algo'") &&
    rendererSrc.includes('<AlgoBlockView') &&
    blockViewSrc.includes('renderStepperControls') &&
    blockViewSrc.includes("payload.kind === 'system_design'") &&
    snapshotStoreSrc.includes("kind: 'system_design'") &&
    sdTabSrc.includes("setLiveAlgoSnapshot('system_design'") &&
    !algoViewSrc.includes("canvas.toDataURL('image/png')"),
  );

  const sampleAlgoMd = [
    '```algo',
    JSON.stringify({
      kind: 'sort',
      algo: 'quick',
      values: [5, 2, 9, 1],
    }),
    '```',
  ].join('\n');
  const algoBlocks = parseMarkdownBlocks(sampleAlgoMd);
  assert.ok(algoBlocks.some((b) => b.type === 'code' && b.lang === 'algo'));
  const algoHtml = markdownToWysiwygHtml(sampleAlgoMd);
  assert.ok(algoHtml.includes('data-algo-block=') && algoHtml.includes('&quot;sort&quot;'));
  assert.ok(SLASH_COMMAND_ITEMS.some((c) => c.id === 'algo'));

  // 9. Popovers barre d'outils & Mermaid toujours visibles via Portal (jamais coupés par scroll / overflow-hidden)
  const popoversSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/ToolbarRichPopovers.tsx'),
    'utf8',
  );
  assert.ok(
    popoversSrc.includes('createPortal') && popoversSrc.includes('data-toolbar-popover'),
  );
  const mermaidBuilderModalSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/MermaidBuilderModal.tsx'),
    'utf8',
  );
  assert.ok(
    editorPaneSrc.includes('MermaidBuilderModal') &&
    wysiwygSrc.includes('MermaidBuilderModal') &&
    mermaidBuilderModalSrc.includes('data-mermaid-builder-modal="1"') &&
    mermaidBuilderModalSrc.includes('MERMAID_TEMPLATES'),
  );

  // 10. Studio Vidéo FFmpeg 1-clic, combinaison thème logiciel & déplacement réel des tris dans les notes
  const rustFfmpegSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/commands/algo_video_studio.rs'),
    'utf8',
  );
  const libRsSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/lib.rs'), 'utf8');
  assert.ok(
    rustFfmpegSrc.includes('algo_video_ffmpeg_install') &&
    rustFfmpegSrc.includes('algo_video_ffmpeg_start') &&
    libRsSrc.includes('commands::algo_video_studio::algo_video_ffmpeg_install'),
  );

  const uniModalSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/algo-studio/components/UniversalVideoExportModal.tsx'),
    'utf8',
  );
  const sortModalSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/algo-studio/components/SortVideoExportModal.tsx'),
    'utf8',
  );
  assert.ok(
    uniModalSrc.includes('data-install-ffmpeg-btn') &&
    uniModalSrc.includes('data-combine-theme-btn') &&
    sortModalSrc.includes('data-install-ffmpeg-btn') &&
    sortModalSrc.includes('data-combine-theme-btn'),
  );

  // Vérification combinaison thème vidéo + thème Note-Book actif (clair/sombre)
  const synced = syncVideoThemeWithNotesPreset({
    appBg: '#fafaf9',
    editorBg: '#ffffff',
    cardBg: '#f5f5f4',
    heading: '#18181b',
    text: '#27272a',
    muted: '#71717a',
    accent: '#0d9488',
  });
  assert.equal(synced.isLight, true);
  assert.equal(synced.bg, '#ffffff');
  assert.equal(synced.accent, '#0d9488');
  const combined = resolveVideoPalette('cyber_cyan', undefined, true);
  assert.equal(combined.isLight, true);
  assert.equal(combined.bg, '#ffffff');
  assert.equal(combined.accent, '#06b6d4');

  // Déplacement réel vs instantané pour les tris insérés dans une note
  const sortTabSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/algo-studio/components/SortingStudioTab.tsx'),
    'utf8',
  );
  assert.ok(
    snapshotStoreSrc.includes("motionMode?: 'physical' | 'instant'") &&
    sortTabSrc.includes('motionMode: barMotionMode') &&
    blockViewSrc.includes('buildTrackedSortFrames') &&
    blockViewSrc.includes('data-sort-stage="physical"') &&
    blockViewSrc.includes('data-sort-motion-btn="physical"'),
  );

  // 11. Modales Export Vidéo thématisées Note-Book + Édition directe & glisser-déposer par nœud/composant dans AlgoBlockView
  const cssMeta = getActiveNotesThemeCssVars();
  assert.equal(cssMeta.isLight, true);
  assert.equal(cssMeta.cssVars['--algo-bg'], '#ffffff');
  assert.equal(cssMeta.cssVars['--algo-accent'], '#0d9488');
  const battleModalSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/algo-studio/components/BattleVideoExportModal.tsx'),
    'utf8',
  );
  assert.ok(
    uniModalSrc.includes('data-algo-studio-root="1"') &&
    sortModalSrc.includes('data-algo-studio-root="1"') &&
    battleModalSrc.includes('data-algo-studio-root="1"'),
  );

  const sampleWithAlgo = ['# Cours Graphes', '', '```algo', '{"kind":"graph","algo":"dijkstra"}', '```', '', 'Fin'].join('\n');
  const replacedAlgo = updateFencedCodeBlockAtLine(
    sampleWithAlgo,
    2,
    '{"kind":"graph","algo":"dijkstra","edited":true}',
  );
  assert.ok(
    replacedAlgo.includes('# Cours Graphes') &&
    replacedAlgo.includes('{"kind":"graph","algo":"dijkstra","edited":true}') &&
    replacedAlgo.endsWith('Fin'),
  );
  assert.ok(
    blockViewSrc.includes('data-graph-add-node') &&
    blockViewSrc.includes('data-graph-add-edge') &&
    blockViewSrc.includes('data-sd-editor-bar') &&
    blockViewSrc.includes('nodeDragRef') &&
    blockViewSrc.includes('sdNodeDragRef') &&
    rendererSrc.includes('onUpdateCodeBlock') &&
    notesViewSrc.includes('updateFencedCodeBlockAtLine'),
  );

  // 12. Bouton Plein écran dans la barre supérieure + permissions Tauri
  const capDefault = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/capabilities/default.json'), 'utf8'),
  ) as { permissions: string[] };
  assert.ok(
    capDefault.permissions.includes('core:window:allow-set-fullscreen') &&
    capDefault.permissions.includes('core:window:allow-is-fullscreen') &&
    notesViewSrc.includes('data-fullscreen-toggle') &&
    notesViewSrc.includes('data-sidebar-toggle') &&
    notesViewSrc.includes('prevPanelsBeforeFsRef') &&
    notesViewSrc.includes('setAppWindowFullscreen'),
  );

  // 13. Aucune mention visible de concurrents / autres marques dans l'interface utilisateur
  const settingsSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSettingsModal.tsx'),
    'utf8',
  );
  const flashModalSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteFlashcardsModal.tsx'),
    'utf8',
  );
  const vaultModalSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/VaultAndSyncModal.tsx'),
    'utf8',
  );
  assert.ok(
    !editorPaneSrc.includes('Bear Hide') &&
    !settingsSrc.includes('Masquage intelligent Bear') &&
    !notesViewSrc.includes('Mode Blocs Notion') &&
    !rendererSrc.includes('Vue liée Notion') &&
    !flashModalSrc.includes('Import Anki') &&
    !vaultModalSrc.includes('façon Obsidian'),
  );

  // 14. Formulaire flottant translucide pour raccourcis à champs ({{Nom}}, {{iso_date}}, Opacité, Aperçu formaté)
  const formFields = extractSnippetFormFields('{{Nom}} — {{Notes:multi}} — {{iso_date}}');
  assert.equal(formFields.length, 2);
  assert.equal(formFields[0].key, 'nom');
  assert.equal(formFields[0].multiline, false);
  assert.equal(formFields[1].key, 'notes');
  assert.equal(formFields[1].multiline, true);

  const expandedSnippet = expandSnippetTemplate('{{Nom}} · {{iso_date}}', { nom: 'Alice' });
  assert.ok(expandedSnippet.startsWith('Alice · ') && /\d{4}-\d{2}-\d{2}/.test(expandedSnippet));
  const livePrev = formatSnippetLivePreview('{{Nom}} · {{date}}', { nom: 'Alice' });
  assert.ok(livePrev.startsWith('Alice · ') && /\d{2}\/\d{2}\/\d{4}/.test(livePrev));

  const snippetModalSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteSnippetQuickModal.tsx'),
    'utf8',
  );
  const rustSnippetsSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/commands/snippets_and_os.rs'),
    'utf8',
  );
  assert.ok(
    snippetModalSrc.includes('data-snippet-form-hud') &&
    !snippetModalSrc.includes('data-snippet-opacity-slider') &&
    snippetModalSrc.includes('data-snippet-live-preview') &&
    snippetModalSrc.includes('Aperçu formaté') &&
    rustSnippetsSrc.includes('extract_form_fields_from_template'),
  );

  // 15. Auto-complétion inline des mots déjà écrits et raccourcis (prefix + fuzzy + popup au curseur)
  const tokRu = extractWordTokenBeforeCursor('bonjour ru', false);
  assert.ok(tokRu && tokRu.token === 'ru' && tokRu.isSnippetPrefix === false);
  const tokSlashSnip = extractWordTokenBeforeCursor('bonjour \\tr', false);
  assert.ok(tokSlashSnip && tokSlashSnip.token === '\\tr' && tokSlashSnip.isSnippetPrefix === true);
  assert.equal(extractWordTokenBeforeCursor('tag #ru', false), null);
  assert.equal(extractWordTokenBeforeCursor('lien [[ru', false), null);

  const sampleText = 'run runs rust Run Rust Recurse pull_request et encore ru';
  const noteIdx = collectWordIndexFromText(sampleText, { start: sampleText.length - 2, end: sampleText.length });
  assert.ok(!noteIdx.has('ru'), 'le préfixe en cours de frappe ne doit pas être compté seul');
  assert.ok(noteIdx.has('run') && noteIdx.has('pull_request') && noteIdx.has('Recurse'));

  const fuzzyPull = fuzzyMatchCandidate('ru', 'pull_request');
  assert.ok(fuzzyPull && fuzzyPull.matchedIndices.length === 2);
  assert.equal(fuzzyPull.matchedIndices[0], 5);
  assert.equal(fuzzyPull.matchedIndices[1], 8);

  const wordSuggs = buildWordAutocompleteSuggestions({
    query: 'ru',
    noteWords: noteIdx,
    snippets: [
      {
        id: 's1',
        name: 'Rust block',
        keyword: '\\rust',
        content: '```rust\n```',
        category: 'Code',
        auto_expand: true,
      },
    ],
    maxResults: 10,
  });
  const suggLabels = wordSuggs.map((s) => s.label);
  assert.ok(suggLabels.includes('run') && suggLabels.includes('rust') && suggLabels.includes('pull_request'));
  assert.ok(suggLabels.indexOf('run') < suggLabels.indexOf('pull_request'));

  const acPopupSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/AutocompletePopup.tsx'),
    'utf8',
  );
  const wysiwygAcSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteWysiwygEditor.tsx'),
    'utf8',
  );
  const notesModRsSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/notes_studio/mod.rs'),
    'utf8',
  );
  assert.ok(
    acPopupSrc.includes('data-notes-autocomplete-popup') &&
    editorPaneSrc.includes('triggerManualWordAutocomplete') &&
    editorPaneSrc.includes('applyWordSuggestion') &&
    wysiwygAcSrc.includes('detectWysiwygWord') &&
    wysiwygAcSrc.includes('applyWysiwygWordSuggestion') &&
    settingsSrc.includes('word_autocomplete') &&
    notesModRsSrc.includes('word_autocomplete'),
  );

  // 16. Menu contextuel clic droit : orthographe native, casse MAJ/min/Titre et sélection CSS sans bleu
  const spanRes = extractWordSpanAtOffset('Resolution de problemes', 4);
  assert.ok(spanRes && spanRes.word === 'Resolution' && spanRes.start === 0 && spanRes.end === 10);
  const spanMid = extractWordSpanAtOffset('Resolution de problemes', 18);
  assert.ok(spanMid && spanMid.word === 'problemes');

  assert.equal(transformTextCase('résolution de problèmes', 'upper'), 'RÉSOLUTION DE PROBLÈMES');
  assert.equal(transformTextCase('RÉSOLUTION', 'lower'), 'résolution');
  assert.equal(transformTextCase('résolution de problèmes', 'title'), 'Résolution De Problèmes');

  const mergedSpell = mergeSpellSuggestions([], 'Resolution');
  assert.ok(mergedSpell.includes('Résolution'));

  const ctxMenuSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/shared/components/NativeTextContextMenu.tsx'),
    'utf8',
  );
  const indexCssSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/index.css'),
    'utf8',
  );
  const spellRsSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/commands/spellcheck.rs'),
    'utf8',
  );
  assert.ok(
    ctxMenuSrc.includes('data-spell-suggestion') &&
    ctxMenuSrc.includes('data-case-transform') &&
    ctxMenuSrc.includes('handleIgnoreOrAddSpellWord') &&
    indexCssSrc.includes('::selection') &&
    spellRsSrc.includes('spellcheck_word_suggestions') &&
    spellRsSrc.includes('ISpellCheckerFactory'),
  );

  // 17. Améliorations globales Note-Book : WikiLink Rename, Livret Dossier, Scroll Sync, Parité Repli, Drag & Drop, Config persistée & CAS
  const notesSrcSample = [
    {
      id: 'n1',
      title: 'Cours Algèbre',
      content: 'Voir [[Analyse Réelle]] et [[Analyse Réelle#Limites|Les limites]].\n```\n[[Analyse Réelle]]\n```',
      folder_id: 'f_math',
      is_trashed: false,
      is_locked: false,
    },
    {
      id: 'n2',
      title: 'Analyse Réelle',
      content: '# Analyse Réelle\n\nContenu théorique.',
      folder_id: 'f_math',
      is_trashed: false,
      is_locked: false,
    },
  ] as any[];

  const refsFound = findNotesReferencingWikiTitle(notesSrcSample, 'Analyse Réelle', 'n2');
  assert.equal(refsFound.length, 1);
  assert.equal(refsFound[0].id, 'n1');

  const renamedRes = renameWikiLinksInMarkdown(notesSrcSample[0].content, 'Analyse Réelle', 'Analyse Moderne');
  assert.equal(renamedRes.replacements, 2);
  assert.ok(renamedRes.content.includes('[[Analyse Moderne]]'));
  assert.ok(renamedRes.content.includes('[[Analyse Moderne#Limites|Les limites]]'));
  assert.ok(renamedRes.content.includes('```\n[[Analyse Réelle]]\n```'));

  const bookletMd = buildFolderBookletMarkdown('Mathématiques', notesSrcSample, true);
  assert.ok(
    bookletMd.includes('# Mathématiques') &&
    bookletMd.includes('## Table des matières') &&
    bookletMd.includes('## 1. Cours Algèbre') &&
    bookletMd.includes('## 2. Analyse Réelle'),
  );

  // Dedicated calculusStepsEngine unit checks
  const limRes = computeLimitWithSteps('(x^2 - 4)/(x - 2)', '2', 'both', 'x');
  assert.ok(limRes && limRes.resultText.includes('4') && limRes.steps.length >= 2);
  const drvRes = computeDerivativeWithSteps('x^3 + 2*x', 1, '', 'x');
  assert.ok(drvRes && drvRes.firstDerivativeText.includes('3') && drvRes.steps.length >= 1);
  const intRes = computeIntegralWithSteps('2*x', undefined, 'x');
  assert.ok(intRes && intRes.antiderivativeText.includes('x^2'));
  const eqRes = computeEquationWithSteps('x^2 - 5*x + 6 = 0', 'x');
  assert.ok(eqRes && eqRes.solutionsText.includes('2') && eqRes.solutionsText.includes('3'));
  const matRes = computeMatrixWithSteps('1 2\n3 4');
  assert.ok(matRes && (matRes.detLatex ?? '').includes('-2'));
  const valTbl = buildFunctionValueTable('x^2', -2, 2, { step: 1 });
  assert.equal(valTbl.rows.length, 5);

  const rendererLazySrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteMarkdownRenderer.tsx'),
    'utf8',
  );
  const itemCtxSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/ItemContextMenu.tsx'),
    'utf8',
  );
  const vaultRsSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src-tauri/src/notes_studio/vault.rs'),
    'utf8',
  );
  assert.ok(
    notesViewSrc.includes('data-split-scroll-sync') &&
    notesViewSrc.includes('data-wikilink-rename-banner') &&
    notesViewSrc.includes('handleDropFilesToActiveNote') &&
    notesViewSrc.includes('handleExportFolderBooklet') &&
    editorPaneSrc.includes('handleSharedKeyDown') &&
    editorPaneSrc.includes('useDeferredValue') &&
    editorPaneSrc.includes('data-editor-drop-overlay') &&
    rendererLazySrc.includes('React.lazy') &&
    itemCtxSrc.includes('data-export-folder-booklet') &&
    vaultRsSrc.includes('is_external_disk_conflict') &&
    settingsSrc.includes('split_scroll_sync'),
  );
});

test('Suite Médecine : Image Occlusion SM-2, Discordances, Dossiers Progressifs, Clinique & Dictionnaire', () => {
  // 1. Image Occlusion roundtrip + SM-2 extraction
  const occMd = serializeOcclusionBlock({
    title: 'Valves cardiaques',
    image: 'attachment:heart_01',
    mode: 'hide_all_guess_one',
    boxes: [
      { id: 'b1', xPct: 12, yPct: 30, wPct: 18, hPct: 8, label: 'Valve mitrale', hint: 'Cœur gauche' },
      { id: 'b2', xPct: 55, yPct: 40, wPct: 15, hPct: 7, label: 'Valve tricuspide' },
    ],
  });
  const parsedOcc = parseOcclusionBlock(occMd.replace(/^```occlusion\n/, '').replace(/\n```$/, ''));
  assert.ok(parsedOcc && parsedOcc.boxes.length === 2);
  assert.equal(parsedOcc.boxes[0].label, 'Valve mitrale');
  assert.equal(parsedOcc.boxes[0].hint, 'Cœur gauche');

  // 2. Concours Discordances grading
  assert.deepEqual(computeConcoursDiscordanceScore([0, 2], [0, 2], 5), { discordances: 0, points: 1 });
  assert.deepEqual(computeConcoursDiscordanceScore([0], [0, 2], 5), { discordances: 1, points: 0.5 });
  assert.deepEqual(computeConcoursDiscordanceScore([0, 1], [0, 2], 5), { discordances: 2, points: 0.2 });
  assert.deepEqual(computeConcoursDiscordanceScore([0, 1, 3], [0, 2], 5), { discordances: 3, points: 0 });

  // 3. QCM per-option rationale (:: Justification)
  const qcmRaw = [
    'Q: Signes d’OAP cardiogénique ?',
    '- [x] Orthopnée :: Dyspnée majorée en décubitus',
    '- [ ] Bradycardie :: Tachycardie réflexe habituelle',
    'Explication: Insuffisance ventriculaire gauche aiguë.',
  ].join('\n');
  const qcmParsed = parseQcmBlock(qcmRaw);
  assert.equal(qcmParsed.length, 1);
  assert.equal(qcmParsed[0].options[0].rationale, 'Dyspnée majorée en décubitus');
  assert.ok(serializeQcmBlock(qcmParsed).includes(':: Dyspnée majorée en décubitus'));

  // 4. Dossier Progressif parser & SM-2 extraction
  const dpBody = [
    'title=DP Dyspnée aiguë',
    'vignette=Homme 70 ans tabagique.',
    '[Q1]',
    'Question: Quel(s) examen(s) en urgence ?',
    '- [x] GDS artériels :: Quantifie hypoxie',
    '- [ ] Épreuve d’effort :: Contre-indiquée',
    '[Q2]',
    'Question: Oxygénothérapie cible sur BPCO ?',
    '- [x] 88–92% :: Éviter hypercapnie',
    '- [ ] 100% haut débit :: Risque d’hypercapnie',
  ].join('\n');
  const dpParsed = parseDossierProgressifBlock(dpBody);
  assert.ok(dpParsed && dpParsed.questions.length === 2);
  assert.equal(dpParsed.questions[0].label, 'Q1');
  assert.equal(dpParsed.questions[1].options[0].rationale, 'Éviter hypercapnie');

  const medNote = {
    id: 'med1',
    title: 'Cardio Item 339',
    content: `${occMd}\n\n\`\`\`dp\n${dpBody}\n\`\`\``,
    tags: ['medecine'],
    is_pinned: false,
    is_archived: false,
    is_trashed: false,
    is_read_only: false,
    is_locked: false,
    is_journal: false,
    view_mode: 'split' as const,
    word_count: 30,
    char_count: 150,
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
  const extractedMedCards = extractFlashcards([medNote]);
  assert.equal(extractedMedCards.filter((c) => c.kind === 'occlusion').length, 2);
  assert.equal(extractedMedCards.filter((c) => c.kind === 'qcm').length, 2);

  // 5. Clinical calculators, Blood Gas Analyzer & Biological Constants
  const gcs = calcGlasgow(2, 2, 3);
  assert.equal(gcs.total, 7);
  assert.ok(gcs.interpretation.includes('Coma'));
  const renal = calcRenalClearance({ age: 60, weightKg: 70, creatUmol: 90, sex: 'M' });
  assert.ok(renal.cockcroftMlMin > 50 && renal.ckdEpi2021 > 50);
  const iono = calcCorrectedSodiumAndAnionGap({ na: 132, cl: 96, hco3: 14, glucoseMmol: 25.5 });
  assert.equal(iono.naCorrected, 138);
  assert.equal(iono.anionGap, 22);
  const gds = analyzeArterialBloodGas({ ph: 7.25, paco2: 26, hco3: 12, na: 138, cl: 102 });
  assert.equal(gds.primaryDisorder, 'Acidose métabolique');
  assert.ok(gds.compensation.includes('Winter'));
  assert.ok(BIOLOGICAL_CONSTANTS_CATALOG.length >= 15);

  // 6. Medical dictionary + autocomplete + spellcheck diacritics
  assert.ok(MEDICAL_TERMS_CATALOG.length >= 100);
  const medSug = buildWordAutocompleteSuggestions({
    query: 'tach',
    isSnippetPrefix: false,
    noteWords: new Map(),
    maxResults: 10,
  });
  assert.ok(medSug.some((s) => s.label === 'tachycardie'));
  const medSpell = mergeSpellSuggestions([], 'hemoglobine');
  assert.ok(medSpell.includes('hémoglobine'));

  // 7. Medical Kanban R1->R3, Mermaid templates & Rust templates
  const trackerDb = createMedicalItemsTrackerDatabase();
  assert.ok(trackerDb.views.some((v) => v.kind === 'kanban'));
  assert.ok(MERMAID_TEMPLATES.some((t) => t.id === 'med_diag_tree'));
  assert.ok(MERMAID_TEMPLATES.some((t) => t.id === 'med_sauv'));

  const modRsSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/notes_studio/mod.rs'), 'utf8');
  const viewSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'), 'utf8');
  const rendererSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteMarkdownRenderer.tsx'), 'utf8');
  const pdfCanvasSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/PdfAnnotatorCanvas.tsx'), 'utf8');
  assert.ok(
    modRsSrc.includes('tpl-med-item') &&
    modRsSrc.includes('tpl-med-pharma') &&
    modRsSrc.includes('tpl-med-soap') &&
    modRsSrc.includes('tpl-med-dp') &&
    viewSrc.includes('MedicalStudioModal') &&
    viewSrc.includes('ImageOcclusionModal') &&
    rendererSrc.includes('OcclusionBlockView') &&
    rendererSrc.includes('DossierProgressifBlockView') &&
    pdfCanvasSrc.includes('onSendCaptureToOcclusion'),
  );

  // 18. Fichiers réels du PC dans les dossiers créés (Sidebar + Context Menu + Drag & Drop)
  const sidebarSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSidebar.tsx'),
    'utf8',
  );
  const itemCtxMenuSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/ItemContextMenu.tsx'),
    'utf8',
  );
  const apiSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/api.ts'),
    'utf8',
  );
  assert.ok(
    sidebarSrc.includes('data-folder-drop-id') &&
    sidebarSrc.includes('data-folder-upload-btn') &&
    sidebarSrc.includes('renderFolderPcFileRow') &&
    itemCtxMenuSrc.includes('data-add-pc-files-folder') &&
    itemCtxMenuSrc.includes("target.kind === 'pc_file'") &&
    viewSrc.includes('handleAddPcFilesToFolder') &&
    viewSrc.includes('onDragDropEvent') &&
    apiSrc.includes('notes_add_pc_files_to_folder'),
  );

  // 19. Compléments Médecine v1.2.3 : Générateur DP + ECG, Occlusion ré-éditable & groupes, Heatmap SM-2, Audio horodaté, Annexe PDF/DOCX & Atelier Chimie
  const serializedDp = serializeDossierProgressifBlock({
    title: 'DP Neurologie',
    vignette: 'Patiente de 32 ans avec déficit hémicorporel brutal.',
    questions: [
      {
        question: 'Quel examen en urgence ?',
        options: [
          { text: 'IRM cérébrale avec séquences diffusion', isCorrect: true, rationale: 'Référence AVC < 4h30' },
          { text: 'EEG en urgence', isCorrect: false, rationale: 'Non prioritaire' },
        ],
        explanation: 'Ne pas retarder la thrombolyse.',
      },
    ],
  });
  const dpRoundtrip = parseDossierProgressifBlock(serializedDp.replace(/^```dp\n/, '').replace(/\n```$/, ''));
  assert.ok(dpRoundtrip && dpRoundtrip.questions.length === 1 && dpRoundtrip.questions[0].options[0].rationale === 'Référence AVC < 4h30');

  const ecg = calcEcgAnalysis({ rrLargeBoxes: 3, qtMs: 360, leadI: 'pos', leadAvf: 'pos', sex: 'M' });
  assert.equal(ecg.bpm, 100);
  assert.ok(ecg.qtcBazettMs >= 460 && ecg.axisInterpretation.includes('normal'));

  const occGrouped = serializeOcclusionBlock({
    title: 'Reins',
    image: 'attachment:kidneys',
    mode: 'hide_all_guess_one',
    boxes: [
      { id: '1', xPct: 10, yPct: 20, wPct: 10, hPct: 10, label: 'Rein droit', group: 'c1' },
      { id: '2', xPct: 70, yPct: 20, wPct: 10, hPct: 10, label: 'Rein gauche', group: 'c1' },
    ],
  });
  const parsedGrp = parseOcclusionBlock(occGrouped.replace(/^```occlusion\n/, '').replace(/\n```$/, ''));
  assert.ok(parsedGrp && parsedGrp.boxes[0].group === 'c1' && parsedGrp.boxes[1].group === 'c1');

  assert.equal(PERIODIC_ELEMENTS.length, 118);
  const mmWater = computeMolarMass('H2O');
  assert.ok(Math.abs(mmWater.molarMass - 18.015) < 0.02);
  const mmComplex = computeMolarMass('CuSO4·5H2O');
  assert.ok(mmComplex.molarMass > 249 && mmComplex.molarMass < 250.5);
  const phBuf = solveChemistryEquilibrium({ mode: 'buffer', concA: 0.1, concB: 0.1, pka: 4.75 });
  assert.equal(phBuf.value, 4.75);
  const bal = balanceChemicalEquation('Fe + O2 -> Fe2O3');
  assert.equal(bal.balancedText, '4 Fe + 3 O2 -> 2 Fe2O3');

  const occViewSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/OcclusionBlockView.tsx'),
    'utf8',
  );
  const flashSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteFlashcardsModal.tsx'),
    'utf8',
  );
  const voiceSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteVoiceMemoModal.tsx'),
    'utf8',
  );
  assert.ok(
    occViewSrc.includes('data-edit-occlusion-btn') &&
    flashSrc.includes('data-weak-cards-btn') &&
    flashSrc.includes('heatmapMap') &&
    voiceSrc.includes('data-add-audio-marker') &&
    rendererSrc.includes('data-audio-timestamp-btn') &&
    viewSrc.includes('data-audio-timestamp-player'),
  );

  // 20. Médecine Examen Blanc /20, Pédiatrie/Perfusion, Comparateur Radio/ECG, CompArch & Virtualisation
  const circuitRes = evaluateInteractiveCircuit(
    [
      { kind: 'IN', val: 'A=1' },
      { kind: 'IN', val: 'B=0' },
      { kind: 'XOR', val: '' },
      { kind: 'LED', val: '' },
    ],
    {},
  );
  assert.equal(circuitRes.nodeStates[2], 1);
  const toggledCircuit = evaluateInteractiveCircuit(
    [
      { kind: 'IN', val: 'A=1' },
      { kind: 'IN', val: 'B=0' },
      { kind: 'XOR', val: '' },
      { kind: 'LED', val: '' },
    ],
    { '1:B=0': 1 },
  );
  assert.equal(toggledCircuit.nodeStates[2], 0);

  const rcEval = evaluateInteractiveCircuit(
    [
      { kind: 'V', val: '12V' },
      { kind: 'R', val: '1kΩ' },
      { kind: 'C', val: '10µF' },
      { kind: 'GND', val: '' },
    ],
    {},
  );
  assert.ok(rcEval.analogSummary.some((s) => s.includes('τ =')) && rcEval.analogSummary.some((s) => s.includes('f_c =')));

  const binRes = analyzeBinaryNumber('-42', 8);
  assert.equal(binRes.twosComplementBin, '11010110');
  assert.ok(binRes.ieee754 && binRes.ieee754.signBit === '1');

  const kmapRes = buildTruthTableAndKarnaugh(3, undefined, '(A AND B) OR (NOT A AND C)');
  assert.ok(kmapRes.rows.length === 8 && kmapRes.simplifiedSop.length > 0 && kmapRes.mintermIds.length === 4);

  const pipeFwd = simulateCpuPipeline(['LW R1, 0(R2)', 'ADD R3, R1, R4', 'SUB R5, R3, R6'], true);
  const pipeNoFwd = simulateCpuPipeline(['LW R1, 0(R2)', 'ADD R3, R1, R4', 'SUB R5, R3, R6'], false);
  assert.ok(pipeFwd.totalCycles < pipeNoFwd.totalCycles && pipeFwd.hazardsCount >= 1);

  const cacheGeo = computeCacheGeometry({
    addressBits: 32,
    cacheBytes: 4096,
    blockBytes: 64,
    ways: 4,
    hitTimeNs: 1,
    missRatePct: 5,
    missPenaltyNs: 40,
  });
  assert.equal(cacheGeo.tagBits + cacheGeo.indexBits + cacheGeo.offsetBits, 32);
  assert.equal(cacheGeo.amatNs, 3);

  const ped = calcPediatricDose({ weightKg: 14, mgPerKgPerDay: 80, dosesPerDay: 3, concMgPerMl: 50 });
  assert.equal(ped.dailyMg, 1120);
  const perf = calcPerfusionRate({
    volumeMl: 50,
    durationHours: 10,
    dropFactorGttPerMl: 20,
    syringeTotalMg: 50,
    targetDoseMcgKgMin: 0.2,
    weightKg: 70,
  });
  assert.equal(perf.mlPerHour, 5);
  assert.ok(perf.pseMlPerHour && Math.abs(perf.pseMlPerHour - 0.84) < 0.02);

  const ict = calcCardiothoracicIndex({ mlRightPx: 40, mlLeftPx: 90, thoracicWidthPx: 250 });
  assert.equal(ict.ict, 0.52);
  assert.equal(ict.cardiomegaly, true);

  const cmpMd = serializeImageCompareBlock({
    title: 'Radio Thorax',
    leftLabel: 'Normal',
    rightLabel: 'OAP',
    leftImage: 'attachment:norm',
    rightImage: 'attachment:oap',
    caption: 'Surcharge vasculaire hilaire',
  });
  const cmpParsed = parseImageCompareBlock(cmpMd.replace(/^```compare\n/, '').replace(/\n```$/, ''));
  assert.ok(cmpParsed && cmpParsed.leftImage === 'attachment:norm' && cmpParsed.rightLabel === 'OAP');

  const wikiSug = buildWordAutocompleteSuggestions({
    query: 'insuf',
    noteWords: new Map(),
    noteLinks: [{ id: 'n1', title: 'Insuffisance rénale aiguë', aliases: ['IRA'] }],
  });
  assert.ok(wikiSug.some((item) => item.kind === 'wikilink' && item.insertText === '[[Insuffisance rénale aiguë]]'));

  const smallWin = computeVirtualWindow({ totalCount: 30, itemHeight: 94, scrollTop: 0, viewportHeight: 560 });
  assert.equal(smallWin.isVirtualized, false);
  const bigWin = computeVirtualWindow({ totalCount: 1200, itemHeight: 94, scrollTop: 4700, viewportHeight: 560 });
  assert.ok(bigWin.isVirtualized && bigWin.startIdx > 40 && bigWin.endIdx - bigWin.startIdx < 25 && bigWin.topSpacerPx > 0);

  const formulaModalSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/MathFormulaBuilderModal.tsx'),
    'utf8',
  );
  const medicalModalSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/MedicalStudioModal.tsx'),
    'utf8',
  );
  const listColSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesListColumn.tsx'),
    'utf8',
  );
  const sidebarSrcVirt = fs.readFileSync(
    path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSidebar.tsx'),
    'utf8',
  );
  assert.ok(
    formulaModalSrc.includes('Pipeline CPU (IF..WB)') &&
    formulaModalSrc.includes('Mémoire Cache & AMAT') &&
    medicalModalSrc.includes('calcCardiothoracicIndex') &&
    medicalModalSrc.includes('calcPediatricDose') &&
    medicalModalSrc.includes('calcPerfusionRate') &&
    flashSrc.includes('availableExamFolders') &&
    flashSrc.includes('audioLoopActive') &&
    rendererSrc.includes('ImageCompareBlockView') &&
    listColSrc.includes('computeVirtualWindow') &&
    sidebarSrcVirt.includes('computeVirtualWindow'),
  );
});

test('Paged Mode, 14 Page Types Panoply, Ink Notebook Engines & Multi-Page PDF Builder work cleanly', () => {
  assert.ok(PAPER_TEMPLATES_CATALOG.length >= 14);
  assert.equal(PAGE_FORMATS_CATALOG.length, 5);
  assert.equal(PAPER_TINTS_CATALOG.length, 5);

  const darkTheme = resolveNotesTheme('bear_dark');
  const seyesCss = getPaperSurfaceCss('seyes', 'cream', darkTheme);
  assert.equal(seyesCss.backgroundColor, '#fbf6e8');
  assert.ok(seyesCss.backgroundImage.includes('linear-gradient'));
  assert.equal(seyesCss.isLightPaper, true);

  const cornellCss = getPaperSurfaceCss('cornell', 'white', darkTheme);
  assert.equal(cornellCss.backgroundColor, '#ffffff');
  assert.ok(cornellCss.backgroundImage.includes('176px'));

  const withDir = upsertNotePageDirective('# Cours Cardio\nContenu', {
    mode: 'paged',
    format: 'a4_portrait',
    template: 'seyes',
    tint: 'cream',
  });
  const parsedDir = parseNotePageDirective(withDir);
  assert.equal(parsedDir.mode, 'paged');
  assert.equal(parsedDir.format, 'a4_portrait');
  assert.equal(parsedDir.template, 'seyes');
  assert.equal(parsedDir.tint, 'cream');

  const paged = splitMarkdownIntoPages(
    `${withDir}\n<!-- pagebreak -->\n## Deuxième feuille\nSuite du cours.`,
    'a4_portrait',
  );
  assert.equal(paged.length, 2);
  assert.ok(paged[0].includes('Cours Cardio') && paged[1].includes('Deuxième feuille'));

  // Atomic fence preservation: ```plot, ```variation, ```mermaid, and $$ math blocks must never split across pages
  const fenceBugReproMd = [
    ...Array.from({ length: 24 }, (_, i) => `Ligne intro ${i + 1}`),
    '```mermaid',
    'flowchart TD',
    '  A --> B',
    '  B --> C',
    '  C --> D',
    '  D --> E',
    '```',
    '',
    '```plot',
    'xmin=-6',
    'xmax=7',
    'ymax=7',
    'cos(x)',
    '0.2*x^2 - 1',
    '```',
    '',
    '```variation',
    'x: -∞, 0, +∞',
    "f'(x): -, 0, +",
    'f(x): +∞, ↘, 0, ↗, +∞',
    '```',
  ].join('\n');
  const fenceSafePages = splitMarkdownIntoPages(fenceBugReproMd, 'a4_portrait', true, 36, 80);
  assert.ok(fenceSafePages.length >= 2);
  for (const pgMd of fenceSafePages) {
    const parsedPg = parseMarkdownBlocks(pgMd);
    // No orphaned empty closing fence should create a stray empty code block
    const emptyTextCode = parsedPg.filter((b) => b.type === 'code' && b.lang === '' && b.code.trim() === '');
    assert.equal(emptyTextCode.length, 0);
  }
  const combinedParsed = fenceSafePages.flatMap((pgMd) => parseMarkdownBlocks(pgMd));
  assert.ok(combinedParsed.some((b) => b.type === 'mermaid'));
  assert.ok(combinedParsed.some((b) => b.type === 'code' && b.lang === 'plot' && b.code.includes('cos(x)')));
  assert.ok(combinedParsed.some((b) => b.type === 'code' && b.lang === 'variation' && b.code.includes('f(x)')));

  // Word-style automatic pagination (default true) splits evenly across fixed-capacity pages; manual mode (false) keeps 1 page
  const longLines = Array.from({ length: 95 }, (_, i) => `Ligne de cours numéro ${i + 1}\n`).join('\n');
  const manualPaged = splitMarkdownIntoPages(longLines, 'a5_notebook', false);
  assert.equal(manualPaged.length, 1);
  const autoPaged = splitMarkdownIntoPages(longLines, 'a5_notebook');
  assert.ok(autoPaged.length >= 3);
  assert.ok(Math.abs(autoPaged[0].split(/\r?\n/).length - autoPaged[1].split(/\r?\n/).length) <= 18);

  // Word-style editor slices match linesPerPage cap and round-trip faithfully
  const raw95 = Array.from({ length: 95 }, (_, i) => `Ligne éditeur ${i + 1}`).join('\n');
  const capPerPage = computeLinesPerPage('a5_notebook', 24);
  const edWordPages = splitEditorLinesIntoWordPages({
    content: raw95,
    formatId: 'a5_notebook',
    exactLineHeightPx: 24,
    fontSizePx: 15,
    leftPadPx: 24,
  });
  assert.ok(edWordPages.length >= 3);
  assert.ok(edWordPages[1].endLine - edWordPages[1].startLine + 1 <= capPerPage);
  assert.equal(edWordPages.map((p) => p.text).join('\n'), raw95);

  // 3 blank lines between Ligne A and Ligne B => 1 from <p> marginBottom + 2 from spacer block
  const blankParsed = parseMarkdownBlocks('Ligne A\n\n\n\nLigne B');
  assert.ok(blankParsed.some((b) => b.type === 'spacer' && b.lines === 2));

  // Expanded page types (22+), realistic covers (8), and handwriting fonts (9+ cursive/pen styles)
  assert.ok(PAPER_TEMPLATES_CATALOG.length >= 22);
  assert.ok(NOTEBOOK_COVERS_CATALOG.length >= 8);
  assert.ok(BODY_FONT_OPTIONS.filter((f) => f.isHandwriting).length >= 9);
  assert.ok(resolveBodyFontValue('hand_ink').includes('Ink Free'));

  const dirWithCover = upsertNotePageDirective('# Cours', {
    mode: 'paged',
    font: 'hand_bille',
    size: 17,
    cover: 'leather_bordeaux',
    coverSub: 'Cardiologie S2',
  });
  const parsedCov = parseNotePageDirective(dirWithCover);
  assert.equal(parsedCov.font, 'hand_bille');
  assert.equal(parsedCov.size, 17);
  assert.equal(parsedCov.cover, 'leather_bordeaux');
  assert.equal(parsedCov.coverSub, 'Cardiologie S2');
  assert.equal(stripNotePageDirective(dirWithCover), '# Cours');
  assert.equal(resolveEffectiveNotePageDirective('missing-id', dirWithCover).font, 'hand_bille');

  // Ink Engine helpers (lasso, line snap, translate)
  const strokes = [
    { id: 's1', tool: 'pen' as const, color: '#2563eb', width: 3, points: [{ x: 20, y: 20 }, { x: 40, y: 40 }] },
    { id: 's2', tool: 'pen' as const, color: '#2563eb', width: 3, points: [{ x: 300, y: 300 }, { x: 320, y: 320 }] },
  ];
  const lassoHits = findStrokeIdsInsideLasso(strokes, [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ]);
  assert.deepEqual(lassoHits, ['s1']);
  const snapped = snapStrokeToStraightLine([{ x: 0, y: 0 }, { x: 10, y: 5 }, { x: 50, y: 50 }]);
  assert.equal(snapped.length, 2);
  const moved = translateInkStrokes(strokes, new Set(['s1']), 15, -5);
  assert.equal(moved[0].points[0].x, 35);
  assert.equal(moved[1].points[0].x, 300);

  assert.ok(INK_ELEMENTS_LIBRARY.length >= 9);

  // Offline multi-page PDF generator
  const dummyJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdfOut = buildMultiPagePdfFromJpegs([
    { jpegBytes: dummyJpg, widthPt: 595, heightPt: 842, pixelWidth: 794, pixelHeight: 1123 },
    { jpegBytes: dummyJpg, widthPt: 595, heightPt: 842, pixelWidth: 794, pixelHeight: 1123 },
  ]);
  const pdfText = new TextDecoder().decode(pdfOut);
  assert.ok(pdfText.startsWith('%PDF-1.4') && pdfText.includes('/Count 2') && pdfText.trim().endsWith('%%EOF'));

  // Styled Bic Pen ultra-short syntax ({r:...}, {#hex:...}) + legacy [color:#hex]...[/color] support
  const selColorRes = applyColorToMarkdownRange('Un mot important ici', 7, 16, '#dc2626');
  assert.equal(selColorRes.mode, 'wrapped');
  assert.equal(selColorRes.content, 'Un mot {r:important} ici');
  const wordColorRes = applyColorToMarkdownRange('Bonjour monde', 3, 3, '#2563eb');
  assert.equal(wordColorRes.mode, 'word');
  assert.equal(wordColorRes.content, '{b:Bonjour} monde');
  const replaceColorRes = applyColorToMarkdownRange(wordColorRes.content, 3, 10, '#16a34a');
  assert.equal(replaceColorRes.content, '{v:Bonjour} monde');
  const splitColorRes = applyColorToMarkdownRange(wordColorRes.content, 5, 8, '#16a34a');
  assert.equal(splitColorRes.content, '{b:Bo}{v:njo}{b:ur} monde');
  const strippedRes = stripColorInMarkdownRange(replaceColorRes.content, 6, 6);
  assert.equal(strippedRes.content, 'Bonjour monde');

  const customHexRes = applyColorToMarkdownRange('Cœur', 2, 2, '#e11d48');
  assert.equal(customHexRes.content, '{#e11d48:Cœur}');
  const parsedShortInline = parseInlineMarkdown('{r:important} et {#e11d48:libre} et [color:#2563eb]ancien[/color]');
  assert.ok(parsedShortInline.some((s) => s.kind === 'color' && s.hex === '#dc2626'));
  assert.ok(parsedShortInline.some((s) => s.kind === 'color' && s.hex === '#e11d48'));
  assert.ok(parsedShortInline.some((s) => s.kind === 'color' && s.hex === '#2563eb'));

  assert.equal(hasInlineColorSyntax('Bonjour {r:rouge}'), true);
  const backdropLine = 'Un {r:mot} et [color:#2563eb]bleu[/color]';
  const backdropSegs = tokenizeColorBackdropSegments(backdropLine);
  assert.equal(backdropSegs.map((s) => s.text).join(''), backdropLine);
  assert.ok(backdropSegs.some((s) => s.kind === 'colored' && s.color === '#dc2626' && s.text === 'mot'));
  assert.ok(backdropSegs.some((s) => s.kind === 'colored' && s.color === '#2563eb' && s.text === 'bleu'));

  // Wiring checks across UI & Rust
  const viewSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/views/NotesStudioView.tsx'), 'utf8');
  const rendererSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteMarkdownRenderer.tsx'), 'utf8');
  const wysiwygSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteWysiwygEditor.tsx'), 'utf8');
  const inkModalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/InkNotebookModal.tsx'), 'utf8');
  const pagePickerSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/PageStylePickerModal.tsx'), 'utf8');
  const editorPaneSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NoteEditorPane.tsx'), 'utf8');
  const rustModSrc = fs.readFileSync(path.join(ROOT_DIR, 'src-tauri/src/notes_studio/mod.rs'), 'utf8');
  assert.ok(
    viewSrc.includes('data-page-mode-toggle="1"') &&
    viewSrc.includes('data-page-style-btn="1"') &&
    viewSrc.includes('data-quick-font-select="1"') &&
    viewSrc.includes('data-ink-notebook-btn="1"') &&
    rendererSrc.includes('data-notes-paged-container="1"') &&
    rendererSrc.includes('RuledGridSnapBlock') &&
    rendererSrc.includes('NotebookCoverCard') &&
    wysiwygSrc.includes('effectiveLayoutMode') &&
    editorPaneSrc.includes('data-editor-page-sheet') &&
    editorPaneSrc.includes('data-editor-page-card') &&
    editorPaneSrc.includes('data-editor-page-end') &&
    editorPaneSrc.includes('getPaperSurfaceCss') &&
    inkModalSrc.includes('data-ink-notebook-modal="1"') &&
    pagePickerSrc.includes('data-page-style-modal="1"') &&
    rustModSrc.includes('paper_template'),
  );

  // Stylo Bic multi-page targeting, zero-tag CodeMirror 6 Decorations, color picker selection preservation & theme sync
  const cmSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/CodeMirrorSurface.tsx'), 'utf8');
  const midFenceState = computeFenceStateBeforeLine(
    ['# H', '```rust', 'let x = 1;', '```', 'let prose = 2; {r:rouge}'],
    3,
  );
  assert.equal(midFenceState.inFence, true);
  assert.equal(midFenceState.fenceLang, 'rust');
  const afterFenceState = computeFenceStateBeforeLine(
    ['# H', '```rust', 'let x = 1;', '```', 'let prose = 2; {r:rouge}'],
    4,
  );
  assert.equal(afterFenceState.inFence, false);

  // Colored selection copy/paste preservation + empty {r:} auto-pruning
  const copySample = 'Texte {r:important rouge} fin';
  const subCopy = extractSelectionColorPayload(copySample, 9, 18); // 'important' inside {r:important rouge}
  assert.equal(subCopy.markdown, '{r:important}');
  assert.equal(subCopy.plain, 'important');
  assert.ok(subCopy.html.includes('data-bic-color="#dc2626"'));
  assert.equal(pruneEmptyColorTags('a\n{r:}\n{b:}\n[color:#dc2626][/color]\nb'), 'a\n\n\n\nb');
  assert.equal(parseInlineMarkdown('A {r:} B').some((s) => s.kind === 'text' && s.text.includes('{r:}')), false);

  assert.ok(
    editorPaneSrc.includes('capturePreservedBicSelection') &&
    editorPaneSrc.includes('CodeMirrorSurface') &&
    editorPaneSrc.includes('computeFenceStateBeforeLine') &&
    !editorPaneSrc.includes('foldedHeadings.size === 0') &&
    editorPaneSrc.includes('data-fold-blocks-btn="1"') &&
    cmSrc.includes('Decoration.replace({})') &&
    cmSrc.includes('initialFenceState') &&
    cmSrc.includes('data-fold-gutter-btn') &&
    editorPaneSrc.includes('if (activeFoldSegRef.current?.el?.isConnected)') &&
    !editorPaneSrc.includes('if (foldedHeadings.size > 0 && activeFoldSegRef.current?.el?.isConnected)') &&
    wysiwygSrc.includes('if (!inner.trim()) return inner;') &&
    wysiwygSrc.includes('return `{${shortMap[hexLower] ?? hexLower}:${inner}}`;') &&
    viewSrc.includes('setAppTheme(notesThemeToAppTheme(snapshot.config.theme))'),
  );

  // Éditeur visuel Mermaid complet : génération pour les 31 types de diagrammes + câblage Workflow
  assert.equal(MERMAID_DIAGRAM_CATALOG.length, 31);
  const expectedHeaders: Record<string, string> = {
    flowchart: 'flowchart ',
    sequence: 'sequenceDiagram',
    er: 'erDiagram',
    class: 'classDiagram',
    state: 'stateDiagram-v2',
    gantt: 'gantt',
    mindmap: 'mindmap',
    pie: 'pie',
    journey: 'journey',
    timeline: 'timeline',
    quadrant: 'quadrantChart',
    git: 'gitGraph',
    kanban: 'kanban',
    xychart: 'xychart-beta',
    radar: 'radar-beta',
    sankey: 'sankey-beta',
    architecture: 'architecture-beta',
    c4: 'C4Context',
    block: 'block-beta',
    packet: 'packet-beta',
    requirement: 'requirementDiagram',
    treemap: 'treemap-beta',
    venn: 'venn-beta',
    ishikawa: 'ishikawa-beta',
    treeview: 'treeView-beta',
    usecase: 'usecase',
    agentflow: 'agentflow ',
    eventmodeling: 'eventmodeling',
    wardley: 'wardley-beta',
    cynefin: 'cynefin',
    railroad: 'railroad',
  };
  for (const meta of MERMAID_DIAGRAM_CATALOG) {
    const st = createDefaultMermaidBuilderState(meta.kind);
    const code = generateMermaidCodeFromState(st);
    assert.ok(
      code.startsWith(expectedHeaders[meta.kind]),
      `Generated Mermaid code for ${meta.kind} should start with ${expectedHeaders[meta.kind]}`,
    );
  }
  const mermaidModalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/MermaidBuilderModal.tsx'), 'utf8');
  assert.ok(
    mermaidModalSrc.includes('data-mermaid-builder-modal="1"') &&
    mermaidModalSrc.includes('data-mermaid-insert-btn="1"') &&
    mermaidModalSrc.includes('MermaidBlockView') &&
    editorPaneSrc.includes('MermaidBuilderModal') &&
    editorPaneSrc.includes('setShowMermaidBuilder(true)') &&
    wysiwygSrc.includes('MermaidBuilderModal') &&
    wysiwygSrc.includes('setShowMermaidBuilder(true)'),
  );

  // CodeMirror multi-langages (Oracle SQL/PLSQL, Python, Rust, C++, etc.) + IDE Modal
  assert.equal(normalizeCodeLanguage('py'), 'python');
  assert.equal(normalizeCodeLanguage('Oracle-SQL'), 'oracle');
  assert.equal(normalizeCodeLanguage('pl/sql'), 'plsql');
  assert.equal(normalizeCodeLanguage('rs'), 'rust');

  const oracleTokens = tokenizeCodeBlockLines(
    ['/* multi', 'line comment */', 'SELECT NVL(v_total, 0) FROM dual WHERE :NEW.id = 1;'],
    'oracle',
  );
  assert.equal(oracleTokens[0][0]?.type, 'comment');
  assert.equal(oracleTokens[1][0]?.type, 'comment');
  assert.ok(oracleTokens[2].some((t) => t.type === 'keyword' && t.value === 'SELECT'));
  assert.ok(oracleTokens[2].some((t) => t.type === 'builtin' && t.value === 'NVL'));
  assert.ok(oracleTokens[2].some((t) => t.type === 'meta' && t.value === ':NEW'));

  const pyTokens = tokenizeCodeBlockLines(
    ['"""doc', 'end"""', '@dataclass', 'def calc(x: int):', '    return enumerate(x)'],
    'python',
  );
  assert.equal(pyTokens[0][0]?.type, 'string');
  assert.equal(pyTokens[1][0]?.type, 'string');
  assert.ok(pyTokens[2].some((t) => t.type === 'meta' && t.value === '@dataclass'));
  assert.ok(pyTokens[3].some((t) => t.type === 'keyword' && t.value === 'def'));
  assert.ok(pyTokens[4].some((t) => t.type === 'builtin' && t.value === 'enumerate'));

  const fencedDoc = '# Note\n```oracle\nDECLARE\n  v_emp_count NUMBER := 0;\nBEGIN\n  DBMS\nEND;\n```\nFin';
  const insideIdx = fencedDoc.indexOf('DBMS') + 4;
  const ctxOracle = detectFencedCodeContextAtOffset(fencedDoc, insideIdx);
  assert.ok(ctxOracle && ctxOracle.canonicalLang === 'oracle');
  assert.equal(detectFencedCodeContextAtOffset(fencedDoc, fencedDoc.length - 1), null);
  assert.equal(detectFencedCodeContextAtOffset('```mermaid\nflowchart TD\nA-->B\n```', 18), null);

  const oraComps = getCodeAutocompleteSuggestions('oracle', 'DBMS', ctxOracle!.blockCode);
  assert.ok(oraComps.some((c) => c.label.includes('DBMS_OUTPUT')));
  const oraLocal = getCodeAutocompleteSuggestions('oracle', 'v_emp', ctxOracle!.blockCode);
  assert.ok(oraLocal.some((c) => c.kindBadge === 'VAR' && c.label === 'v_emp_count'));

  const oraCommented = toggleCodeBlockComments('SELECT 1 FROM dual;', 0, 6, 'oracle');
  assert.equal(oraCommented.content, '-- SELECT 1 FROM dual;');
  assert.equal(toggleCodeBlockComments(oraCommented.content, 0, 6, 'oracle').content, 'SELECT 1 FROM dual;');
  const pyCommented = toggleCodeBlockComments('print(1)', 0, 4, 'python');
  assert.equal(pyCommented.content, '# print(1)');

  const pyEnter = computeCodeBlockAutoIndentEnter('def f():', 8, 8, 'python');
  assert.equal(pyEnter.content, 'def f():\n  ');
  const oraEnter = computeCodeBlockAutoIndentEnter('BEGIN', 5, 5, 'plsql');
  assert.equal(oraEnter.content, 'BEGIN\n  ');

  const updatedBlock = updateFencedCodeBlockAtLine('Texte\n```sql\nSELECT 1;\n```\nFin', 1, 'SELECT 2 FROM dual;', 'oracle');
  assert.equal(updatedBlock, 'Texte\n```oracle\nSELECT 2 FROM dual;\n```\nFin');

  const codeModalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/CodeBlockEditorModal.tsx'), 'utf8');
  assert.ok(
    codeModalSrc.includes('data-codemirror-ide-modal="1"') &&
    codeModalSrc.includes('createCodeMirrorLanguageSupport') &&
    cmSrc.includes('bracketMatching') &&
    cmSrc.includes('tokenizeCodeBlockLines') &&
    rendererSrc.includes('data-open-codemirror-btn="1"') &&
    editorPaneSrc.includes('data-editor-codemirror-pill="1"') &&
    editorPaneSrc.includes('CodeBlockEditorModal'),
  );

  // Alignement cases à cocher sur papier ligné + Formation complète Docker & CI/CD (12 modules)
  assert.ok(
    rendererSrc.includes("className={isRuledPaper ? '' : 'space-y-1.5'}") &&
    rendererSrc.includes('minHeight: `${exactLineHeightPx}px`, lineHeight: `${exactLineHeightPx}px`') &&
    !rustModSrc.includes('\n  - [ ] Ouvrir une note dans une fenêtre détachée séparée'),
  );

  assert.equal(DEVOPS_LESSONS_CATALOG.length, 12);
  assert.equal(DEVOPS_LESSONS_CATALOG.filter((l) => l.track === 'docker').length, 5);
  assert.equal(DEVOPS_LESSONS_CATALOG.filter((l) => l.track === 'cicd').length, 7);
  for (const lesson of DEVOPS_LESSONS_CATALOG) {
    assert.ok(lesson.markdown.length > 2500, `Lesson ${lesson.id} must be exhaustive, not a summary`);
    assert.ok(lesson.tags.length >= 3);
  }
  const allDevopsMd = DEVOPS_LESSONS_CATALOG.map((l) => l.markdown).join('\n');
  assert.ok(
    allDevopsMd.includes('docker run') &&
    allDevopsMd.includes('docker compose up') &&
    allDevopsMd.includes('docker buildx build') &&
    allDevopsMd.includes('HEALTHCHECK') &&
    allDevopsMd.includes('actions/checkout') &&
    allDevopsMd.includes('gitlab-runner') &&
    allDevopsMd.includes('kubectl rollout undo') &&
    allDevopsMd.includes('trivy image'),
  );

  const devopsModalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/DevopsLessonsModal.tsx'), 'utf8');
  const sidebarSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/NotesSidebar.tsx'), 'utf8');
  const actionsSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/utils/notesStudioActions.ts'), 'utf8');
  assert.ok(
    devopsModalSrc.includes('data-devops-lessons-modal="1"') &&
    devopsModalSrc.includes('data-devops-import-all-btn="1"') &&
    sidebarSrc.includes('data-sidebar-devops-lessons-btn="1"') &&
    actionsSrc.includes('importAllDevopsLessonsToFolder') &&
    viewSrc.includes('DevopsLessonsModal') &&
    viewSrc.includes('setShowDevopsLessonsModal(true)'),
  );

  // Catalogue élargi de 35+ polices + changement de police par mot/sélection sans changer toute la note
  assert.ok(BODY_FONT_OPTIONS.length >= 35);
  assert.ok(findBodyFontPreset('hand_pacifico')?.value.includes('Pacifico'));
  assert.ok(findBodyFontPreset('playfair')?.category === 'serif');

  const fontSelRes = applyFontToMarkdownRange('Un mot stylé ici', 3, 6, 'hand_pacifico');
  assert.equal(fontSelRes.mode, 'wrapped');
  assert.equal(fontSelRes.content, 'Un [font:hand_pacifico]mot[/font] stylé ici');

  // Curseur dans un mot sans sélection explicite -> cible tout le mot automatiquement
  const fontWordRes = applyFontToMarkdownRange('Bonjour monde', 3, 3, 'hand_caveat');
  assert.equal(fontWordRes.mode, 'word');
  assert.equal(fontWordRes.content, '[font:hand_caveat]Bonjour[/font] monde');

  // Re-styler ou retirer la police d'un mot
  const fontStripRes = stripFontInMarkdownRange(fontWordRes.content, 22, 22);
  assert.equal(fontStripRes.content, 'Bonjour monde');
  assert.equal(pruneEmptyFontTags('a[font:playfair][/font]b{f:lora:}c'), 'abc');

  // Parsing Markdown + combinaison Couleur Bic + Police locale sur un même mot
  const inlineFontSegs = parseInlineMarkdown('[font:hand_pacifico]Salut[/font] {r:[font:hand_caveat]Urgent[/font]}');
  assert.ok(inlineFontSegs.some((s) => s.kind === 'font' && s.fontId === 'hand_pacifico'));
  const comboSeg = inlineFontSegs.find((s) => s.kind === 'color');
  assert.ok(comboSeg && comboSeg.kind === 'color' && comboSeg.children.some((c) => c.kind === 'font' && c.fontId === 'hand_caveat'));

  const fontHtml = markdownToWysiwygHtml('Texte [font:playfair]Titre[/font] normal');
  assert.ok(fontHtml.includes('data-font-id="playfair"') && fontHtml.includes('Playfair Display'));

  const wordFontSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/modules/notes-studio/components/WordFontToolbar.tsx'), 'utf8');
  assert.ok(
    wordFontSrc.includes('data-word-font-toolbar="1"') &&
    wordFontSrc.includes('data-word-font-popover="1"') &&
    cmSrc.includes('collectLineFontMatches') &&
    rendererSrc.includes('data-font-id={seg.fontId}') &&
    editorPaneSrc.includes('WordFontToolbar') &&
    wysiwygSrc.includes('WordFontToolbar') &&
    wysiwygSrc.includes('el.dataset.fontId'),
  );
});

