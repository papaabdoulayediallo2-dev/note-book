import {
  HighlightStyle,
  StreamLanguage,
  syntaxHighlighting,
} from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { tags } from '@lezer/highlight';
import { CODE_LANGUAGES_CATALOG } from './codeLanguagesCatalog.ts';

const LANGUAGE_ALIASES: Record<string, string> = {
  py: 'python',
  python3: 'python',
  ora: 'oracle',
  oraclesql: 'oracle',
  'oracle-sql': 'oracle',
  'pl/sql': 'plsql',
  'sql*plus': 'sqlplus',
  postgresql: 'postgres',
  pg: 'postgres',
  pgsql: 'postgres',
  mariadb: 'mysql',
  mssql: 'tsql',
  sqlserver: 'tsql',
  ts: 'typescript',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  rs: 'rust',
  'c++': 'cpp',
  cxx: 'cpp',
  cc: 'cpp',
  hpp: 'cpp',
  h: 'c',
  'c#': 'csharp',
  cs: 'csharp',
  kt: 'kotlin',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  ps1: 'powershell',
  pwsh: 'powershell',
  bat: 'cmd',
  yml: 'yaml',
  docker: 'dockerfile',
  tf: 'terraform',
  hcl: 'terraform',
  tex: 'latex',
  md: 'markdown',
  rb: 'ruby',
  ex: 'elixir',
  exs: 'elixir',
  hs: 'haskell',
  ml: 'ocaml',
  asm: 'assembly',
  x86: 'assembly',
  arm: 'assembly',
  verilog: 'vhdl',
  systemverilog: 'vhdl',
  octave: 'matlab',
  svg: 'xml',
  patch: 'diff',
  env: 'ini',
};

const SQL_FAMILY = new Set([
  'oracle',
  'plsql',
  'sqlplus',
  'sql',
  'postgres',
  'mysql',
  'tsql',
  'sqlite',
  'db2',
  'snowflake',
  'bigquery',
  'hive',
  'cypher',
]);

const HASH_COMMENT_LANGS = new Set([
  'python',
  'ruby',
  'bash',
  'powershell',
  'yaml',
  'toml',
  'makefile',
  'cmake',
  'dockerfile',
  'r',
  'perl',
  'julia',
  'elixir',
  'nginx',
  'terraform',
]);

const PERCENT_COMMENT_LANGS = new Set(['latex', 'matlab']);
const SEMI_COMMENT_LANGS = new Set(['assembly', 'ini']);
const DOUBLE_DASH_COMMENT_LANGS = new Set(['lua', 'haskell', 'vhdl']);

const ORACLE_SQL_KEYWORDS = new Set([
  'select', 'from', 'where', 'join', 'inner', 'left', 'right', 'outer', 'full', 'cross', 'natural',
  'on', 'using', 'group', 'by', 'order', 'asc', 'desc', 'nulls', 'first', 'last', 'having',
  'limit', 'offset', 'fetch', 'next', 'rows', 'only', 'insert', 'into', 'values', 'update',
  'set', 'delete', 'truncate', 'merge', 'matched', 'create', 'replace', 'alter', 'drop', 'table',
  'view', 'materialized', 'index', 'sequence', 'synonym', 'tablespace', 'constraint', 'primary',
  'foreign', 'unique', 'check', 'references', 'cascade', 'as', 'is', 'and', 'or', 'not', 'null',
  'in', 'exists', 'between', 'like', 'ilike', 'escape', 'distinct', 'with', 'recursive', 'union',
  'intersect', 'minus', 'except', 'all', 'case', 'when', 'then', 'else', 'end', 'over',
  'partition', 'returning', 'bulk', 'collect', 'forall', 'declare', 'begin', 'exception',
  'others', 'raise', 'pragma', 'autonomous_transaction', 'cursor', 'open', 'close', 'loop',
  'while', 'for', 'reverse', 'exit', 'continue', 'if', 'elsif', 'procedure', 'function',
  'return', 'package', 'body', 'trigger', 'before', 'after', 'instead', 'of', 'each', 'row',
  'commit', 'rollback', 'savepoint', 'grant', 'revoke', 'connect', 'start', 'prior', 'nocycle',
  'within', 'spool', 'prompt', 'define', 'accept', 'whenever', 'sqlerror', 'exec', 'execute',
  'show', 'errors', 'off', 'linesize', 'pagesize', 'serveroutput', 'size', 'unlimited', 'verify',
  'feedback', 'heading', 'explain', 'plan', 'analyze', 'default', 'enable', 'disable', 'autocommit',
  'match', 'optional', 'detach', 'top',
]);

const ORACLE_SQL_TYPES = new Set([
  'varchar', 'varchar2', 'nvarchar2', 'char', 'nchar', 'number', 'numeric', 'decimal', 'integer',
  'int', 'smallint', 'bigint', 'pls_integer', 'binary_integer', 'binary_float', 'binary_double',
  'float', 'real', 'date', 'timestamp', 'interval', 'clob', 'nclob', 'blob', 'bfile', 'raw',
  'rowid', 'urowid', 'boolean', 'sys_refcursor', 'ref', 'record', 'xmltype', 'json', 'jsonb',
  'text', 'serial', 'bigserial', 'uuid', 'bytea', 'datetime',
]);

const ORACLE_SQL_BUILTINS = new Set([
  'dual', 'rownum', 'sysdate', 'systimestamp', 'current_date', 'current_timestamp', 'user',
  'level', 'dbms_output', 'put_line', 'utl_file', 'dbms_sql', 'dbms_lob', 'dbms_lock',
  'raise_application_error', 'sqlcode', 'sqlerrm', 'no_data_found', 'too_many_rows',
  'dup_val_on_index', 'zero_divide', 'invalid_cursor', 'nvl', 'nvl2', 'coalesce', 'nullif',
  'decode', 'to_char', 'to_date', 'to_timestamp', 'to_number', 'cast', 'extract', 'trunc',
  'round', 'ceil', 'floor', 'mod', 'abs', 'substr', 'instr', 'length', 'trim', 'ltrim', 'rtrim',
  'upper', 'lower', 'initcap', 'lpad', 'rpad', 'regexp_like', 'regexp_replace', 'regexp_substr',
  'listagg', 'wm_concat', 'count', 'sum', 'avg', 'min', 'max', 'row_number', 'rank',
  'dense_rank', 'lag', 'lead', 'first_value', 'last_value', 'ntile', 'date_trunc', 'string_agg',
  'coalesce', 'flatten', 'parse_json', 'months_between', 'add_months', 'last_day', 'next_day',
]);

const PYTHON_KEYWORDS = new Set([
  'def', 'async', 'await', 'class', 'return', 'yield', 'if', 'elif', 'else', 'for', 'in', 'while',
  'break', 'continue', 'pass', 'try', 'except', 'finally', 'raise', 'assert', 'with', 'as',
  'import', 'from', 'global', 'nonlocal', 'lambda', 'del', 'match', 'case', 'and', 'or', 'not',
  'is', 'True', 'False', 'None',
]);

const PYTHON_TYPES = new Set([
  'int', 'float', 'str', 'bool', 'bytes', 'bytearray', 'list', 'dict', 'set', 'frozenset',
  'tuple', 'object', 'type', 'Optional', 'Union', 'Any', 'Callable', 'Iterable', 'Iterator',
  'Sequence', 'Mapping', 'Dict', 'List', 'Set', 'Tuple', 'Literal', 'Self', 'Protocol',
  'Exception', 'ValueError', 'TypeError', 'KeyError', 'IndexError', 'RuntimeError',
  'FileNotFoundError', 'StopIteration', 'DataFrame', 'Series', 'ndarray', 'Tensor',
]);

const PYTHON_BUILTINS = new Set([
  'print', 'len', 'range', 'enumerate', 'zip', 'map', 'filter', 'sorted', 'reversed', 'sum',
  'min', 'max', 'abs', 'round', 'pow', 'divmod', 'any', 'all', 'isinstance', 'issubclass',
  'hasattr', 'getattr', 'setattr', 'delattr', 'callable', 'id', 'hash', 'repr', 'ascii', 'chr',
  'ord', 'hex', 'bin', 'oct', 'format', 'input', 'open', 'iter', 'next', 'super', 'property',
  'staticmethod', 'classmethod', 'vars', 'dir', 'globals', 'locals', 'eval', 'exec', 'compile',
  'np', 'pd', 'plt', 'self', 'cls',
]);

const GENERAL_KEYWORDS = new Set([
  'fn', 'pub', 'let', 'mut', 'const', 'static', 'struct', 'enum', 'impl', 'trait', 'match', 'if',
  'elif', 'else', 'for', 'while', 'loop', 'do', 'return', 'yield', 'async', 'await', 'use', 'mod',
  'crate', 'where', 'unsafe', 'move', 'ref', 'dyn', 'function', 'func', 'def', 'sub', 'proc',
  'export', 'import', 'from', 'require', 'include', 'type', 'interface', 'class', 'extends',
  'implements', 'protocol', 'data', 'val', 'var', 'final', 'public', 'private', 'protected',
  'abstract', 'override', 'virtual', 'readonly', 'new', 'delete', 'sizeof', 'typeof', 'instanceof',
  'keyof', 'in', 'of', 'as', 'is', 'try', 'catch', 'finally', 'throw', 'throws', 'switch', 'case',
  'default', 'break', 'continue', 'true', 'false', 'null', 'nil', 'undefined', 'void', 'echo',
  'print', 'puts', 'local', 'then', 'end', 'begin', 'done', 'fi', 'esac', 'then', 'module',
  'entity', 'contract', 'pragma', 'resource', 'provider', 'variable', 'output', 'defer', 'go',
  'chan', 'select', 'range', 'package', 'namespace', 'using', 'template', 'typename', 'auto',
]);

const GENERAL_TYPES = new Set([
  'void', 'int', 'long', 'short', 'char', 'float', 'double', 'bool', 'boolean', 'string', 'String',
  'str', 'usize', 'isize', 'u8', 'u16', 'u32', 'u64', 'i8', 'i16', 'i32', 'i64', 'f32', 'f64',
  'size_t', 'uint8_t', 'uint16_t', 'uint32_t', 'uint64_t', 'int32_t', 'int64_t', 'Vec', 'Option',
  'Result', 'Box', 'Rc', 'Arc', 'HashMap', 'HashSet', 'BTreeMap', 'Some', 'None', 'Ok', 'Err',
  'Promise', 'Array', 'Record', 'Map', 'Set', 'Object', 'Number', 'Boolean', 'Error', 'any',
  'unknown', 'never', 'int8', 'int16', 'int32', 'int64', 'uint', 'byte', 'rune', 'List',
  'ArrayList', 'Integer', 'Double', 'Float', 'System', 'React', 'FC',
]);

const GENERAL_BUILTINS = new Set([
  'console', 'Math', 'JSON', 'Date', 'Intl', 'document', 'window', 'fetch', 'useState',
  'useEffect', 'useMemo', 'useCallback', 'useRef', 'println', 'eprintln', 'format', 'vec',
  'panic', 'assert', 'assert_eq', 'printf', 'scanf', 'malloc', 'free', 'memcpy', 'strlen',
  'std', 'cout', 'cin', 'endl', 'grep', 'awk', 'sed', 'curl', 'find', 'xargs', 'docker',
  'cargo', 'npm', 'git', 'kubectl', 'FROM', 'WORKDIR', 'COPY', 'RUN', 'ENV', 'CMD', 'ENTRYPOINT',
  'EXPOSE', 'ARG', 'LABEL', 'Get-ChildItem', 'Write-Host', 'Where-Object', 'Select-Object',
]);

export function normalizeCodeLanguage(rawLang?: string | null): string {
  const clean = (rawLang || '').trim().toLowerCase();
  if (!clean) return 'text';
  return LANGUAGE_ALIASES[clean] ?? clean;
}

export function getCodeLanguageLabel(rawLang?: string | null): string {
  const canonical = normalizeCodeLanguage(rawLang);
  const hit = CODE_LANGUAGES_CATALOG.find((item) => item.id === canonical);
  if (hit) return hit.label;
  if (!rawLang || canonical === 'text') return 'Texte';
  return canonical.toUpperCase();
}

export function getCodeCommentToken(rawLang?: string | null): string {
  const lang = normalizeCodeLanguage(rawLang);
  if (SQL_FAMILY.has(lang) || DOUBLE_DASH_COMMENT_LANGS.has(lang)) return '-- ';
  if (HASH_COMMENT_LANGS.has(lang)) return '# ';
  if (PERCENT_COMMENT_LANGS.has(lang)) return '% ';
  if (SEMI_COMMENT_LANGS.has(lang)) return '; ';
  if (lang === 'html' || lang === 'xml' || lang === 'vue' || lang === 'svelte') return '<!-- ';
  return '// ';
}

export interface CodeSyntaxToken {
  type:
    | 'plain'
    | 'keyword'
    | 'type'
    | 'builtin'
    | 'string'
    | 'number'
    | 'comment'
    | 'meta'
    | 'operator'
    | 'tag';
  value: string;
}

interface LineScanState {
  inBlockComment: boolean;
  pyTripleQuote: '"""' | "'''" | null;
  inHtmlComment: boolean;
}

function scanSingleCodeLine(
  line: string,
  lang: string,
  state: LineScanState,
): { tokens: CodeSyntaxToken[]; nextState: LineScanState } {
  const canonical = normalizeCodeLanguage(lang);
  const isSql = SQL_FAMILY.has(canonical);
  const isPython = canonical === 'python';
  const isHash = HASH_COMMENT_LANGS.has(canonical);
  const isPercent = PERCENT_COMMENT_LANGS.has(canonical);
  const isSemi = SEMI_COMMENT_LANGS.has(canonical);
  const isDoubleDash = isSql || DOUBLE_DASH_COMMENT_LANGS.has(canonical);
  const isHtmlLike = ['html', 'xml', 'vue', 'svelte', 'jsx', 'tsx'].includes(canonical);
  const isSlashComment =
    !isSql && !isPython && !isHash && !isPercent && !isSemi && !DOUBLE_DASH_COMMENT_LANGS.has(canonical);

  const tokens: CodeSyntaxToken[] = [];
  let inBlockComment = state.inBlockComment;
  let pyTripleQuote = state.pyTripleQuote;
  let inHtmlComment = state.inHtmlComment;
  let i = 0;

  while (i < line.length) {
    if (inBlockComment) {
      const endIdx = line.indexOf('*/', i);
      if (endIdx === -1) {
        tokens.push({ type: 'comment', value: line.slice(i) });
        break;
      }
      tokens.push({ type: 'comment', value: line.slice(i, endIdx + 2) });
      i = endIdx + 2;
      inBlockComment = false;
      continue;
    }

    if (inHtmlComment) {
      const endIdx = line.indexOf('-->', i);
      if (endIdx === -1) {
        tokens.push({ type: 'comment', value: line.slice(i) });
        break;
      }
      tokens.push({ type: 'comment', value: line.slice(i, endIdx + 3) });
      i = endIdx + 3;
      inHtmlComment = false;
      continue;
    }

    if (pyTripleQuote) {
      const endIdx = line.indexOf(pyTripleQuote, i);
      if (endIdx === -1) {
        tokens.push({ type: 'string', value: line.slice(i) });
        break;
      }
      tokens.push({ type: 'string', value: line.slice(i, endIdx + 3) });
      i = endIdx + 3;
      pyTripleQuote = null;
      continue;
    }

    if (line.startsWith('/*')) {
      // check from current offset
    }
    if (line.startsWith('/*', i)) {
      const endIdx = line.indexOf('*/', i + 2);
      if (endIdx === -1) {
        tokens.push({ type: 'comment', value: line.slice(i) });
        inBlockComment = true;
        break;
      }
      tokens.push({ type: 'comment', value: line.slice(i, endIdx + 2) });
      i = endIdx + 2;
      continue;
    }

    if (line.startsWith('<!--', i)) {
      const endIdx = line.indexOf('-->', i + 4);
      if (endIdx === -1) {
        tokens.push({ type: 'comment', value: line.slice(i) });
        inHtmlComment = true;
        break;
      }
      tokens.push({ type: 'comment', value: line.slice(i, endIdx + 3) });
      i = endIdx + 3;
      continue;
    }

    if (
      (isSlashComment && line.startsWith('//', i)) ||
      (isHash && line[i] === '#') ||
      (isDoubleDash && line.startsWith('--', i)) ||
      (isPercent && line[i] === '%') ||
      (isSemi && line[i] === ';')
    ) {
      tokens.push({ type: 'comment', value: line.slice(i) });
      break;
    }

    // Python triple-quoted strings (including prefixed f""", r""", b""")
    if (isPython) {
      const pyTriM = line.slice(i).match(/^(?:[fFrRbBuU]{0,2})("""|''')/);
      if (pyTriM) {
        const delim = pyTriM[1] as '"""' | "'''";
        const openLen = pyTriM[0].length;
        const endIdx = line.indexOf(delim, i + openLen);
        if (endIdx === -1) {
          tokens.push({ type: 'string', value: line.slice(i) });
          pyTripleQuote = delim;
          break;
        }
        tokens.push({ type: 'string', value: line.slice(i, endIdx + 3) });
        i = endIdx + 3;
        continue;
      }
    }

    // Oracle q'[...]' quote syntax
    if (isSql && (line[i] === 'q' || line[i] === 'Q') && line[i + 1] === "'") {
      const openDelim = line[i + 2];
      const closeMap: Record<string, string> = { '[': ']', '(': ')', '{': '}', '<': '>' };
      const closeDelim = closeMap[openDelim] ?? openDelim;
      if (openDelim) {
        const endIdx = line.indexOf(`${closeDelim}'`, i + 3);
        const end = endIdx === -1 ? line.length : endIdx + 2;
        tokens.push({ type: 'string', value: line.slice(i, end) });
        i = end;
        continue;
      }
    }

    // Python string prefixes + standard quotes
    const pyPrefixStr = isPython && /^[fFrRbBuU]$/.test(line[i]) && (line[i + 1] === '"' || line[i + 1] === "'");
    if (pyPrefixStr || line[i] === '"' || line[i] === "'" || line[i] === '`') {
      const qIdx = pyPrefixStr ? i + 1 : i;
      const q = line[qIdx];
      let j = qIdx + 1;
      while (j < line.length) {
        if (isSql && q === "'" && line[j] === "'" && line[j + 1] === "'") {
          j += 2;
          continue;
        }
        if (line[j] === '\\' && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === q) {
          j += 1;
          break;
        }
        j += 1;
      }
      tokens.push({ type: 'string', value: line.slice(i, j) });
      i = j;
      continue;
    }

    // Decorators, Rust attributes, C/C++ preprocessor, SQL*Plus substitution/bind vars, LaTeX commands
    if (canonical === 'latex' && line[i] === '\\') {
      const m = line.slice(i).match(/^\\[A-Za-z@]+\*?/);
      if (m) {
        tokens.push({ type: 'keyword', value: m[0] });
        i += m[0].length;
        continue;
      }
    }

    if ((canonical === 'c' || canonical === 'cpp') && line[i] === '#') {
      const m = line.slice(i).match(/^#\s*[a-zA-Z_]+/);
      if (m) {
        tokens.push({ type: 'meta', value: m[0] });
        i += m[0].length;
        continue;
      }
    }

    if (canonical === 'rust' && line.startsWith('#[', i)) {
      const endAttr = line.indexOf(']', i + 2);
      const end = endAttr === -1 ? line.length : endAttr + 1;
      tokens.push({ type: 'meta', value: line.slice(i, end) });
      i = end;
      continue;
    }

    if (isSql && (line[i] === ':' || line[i] === '&')) {
      const bm = line.slice(i).match(/^[:&]{1,2}[A-Za-z_][A-Za-z0-9_$#]*/);
      if (bm) {
        tokens.push({ type: 'meta', value: bm[0] });
        i += bm[0].length;
        continue;
      }
    }

    if (isSql && line[i] === '%') {
      const attrM = line.slice(i).match(/^%(?:TYPE|ROWTYPE|FOUND|NOTFOUND|ROWCOUNT|ISOPEN|BULK_EXCEPTIONS)\b/i);
      if (attrM) {
        tokens.push({ type: 'type', value: attrM[0] });
        i += attrM[0].length;
        continue;
      }
    }

    if (line[i] === '@' && (isPython || canonical === 'java' || canonical === 'typescript' || canonical === 'kotlin')) {
      const dm = line.slice(i).match(/^@[A-Za-z_][A-Za-z0-9_.]*/);
      if (dm) {
        tokens.push({ type: 'meta', value: dm[0] });
        i += dm[0].length;
        continue;
      }
    }

    if ((canonical === 'bash' || canonical === 'powershell' || canonical === 'php') && line[i] === '$') {
      const vm = line.slice(i).match(/^\$(?:\{[A-Za-z0-9_:-]+\}|[A-Za-z_][A-Za-z0-9_]*)/);
      if (vm) {
        tokens.push({ type: 'meta', value: vm[0] });
        i += vm[0].length;
        continue;
      }
    }

    // HTML / JSX / XML tags
    if (isHtmlLike && line[i] === '<') {
      const tm = line.slice(i).match(/^<\/?[A-Za-z][A-Za-z0-9_.:-]*/);
      if (tm) {
        tokens.push({ type: 'tag', value: tm[0] });
        i += tm[0].length;
        continue;
      }
    }

    // Numbers
    const numM = line.slice(i).match(/^(?:0x[0-9a-fA-F_]+|0b[01_]+|0o[0-7_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?)\b/);
    if (numM && (i === 0 || !/[A-Za-z0-9_]/.test(line[i - 1]))) {
      tokens.push({ type: 'number', value: numM[0] });
      i += numM[0].length;
      continue;
    }

    // Identifiers & keywords / types / builtins
    const wordM = line.slice(i).match(/^[A-Za-z_][A-Za-z0-9_$#]*!?/);
    if (wordM) {
      const raw = wordM[0];
      const lower = raw.toLowerCase();
      const base = raw.endsWith('!') ? raw.slice(0, -1) : raw;
      let type: CodeSyntaxToken['type'] = 'plain';

      if (isSql) {
        if (ORACLE_SQL_KEYWORDS.has(lower)) type = 'keyword';
        else if (ORACLE_SQL_TYPES.has(lower)) type = 'type';
        else if (ORACLE_SQL_BUILTINS.has(lower)) type = 'builtin';
      } else if (isPython) {
        if (PYTHON_KEYWORDS.has(raw)) type = 'keyword';
        else if (PYTHON_TYPES.has(raw)) type = 'type';
        else if (PYTHON_BUILTINS.has(raw) || (/^__.*__$/.test(raw))) type = 'builtin';
        else if (/^[A-Z][A-Za-z0-9_]*$/.test(raw)) type = 'type';
      } else {
        if (GENERAL_KEYWORDS.has(raw) || GENERAL_KEYWORDS.has(lower)) type = 'keyword';
        else if (GENERAL_TYPES.has(raw)) type = 'type';
        else if (
          GENERAL_BUILTINS.has(raw) ||
          GENERAL_BUILTINS.has(base) ||
          raw.endsWith('!')
        ) {
          type = 'builtin';
        } else if (/^[A-Z][A-Za-z0-9_]*$/.test(raw) && !/^[A-Z0-9_]+$/.test(raw)) {
          type = 'type';
        } else {
          // Highlight function calls foo(...)
          const after = line.slice(i + raw.length);
          if (/^\s*\(/.test(after)) type = 'builtin';
        }
      }

      tokens.push({ type, value: raw });
      i += raw.length;
      continue;
    }

    // Multi-char operators
    const opM = line.slice(i).match(/^(?::=|=>|->|::|\|\||&&|!==|===|!=|==|<=|>=|<>|\.\.|[+\-*/%=<>!&|^~?:])/);
    if (opM) {
      tokens.push({ type: 'operator', value: opM[0] });
      i += opM[0].length;
      continue;
    }

    tokens.push({ type: 'plain', value: line[i] });
    i += 1;
  }

  return {
    tokens,
    nextState: { inBlockComment, pyTripleQuote, inHtmlComment },
  };
}

export function tokenizeCodeBlockLines(lines: string[], lang: string): CodeSyntaxToken[][] {
  let state: LineScanState = {
    inBlockComment: false,
    pyTripleQuote: null,
    inHtmlComment: false,
  };
  return lines.map((line) => {
    const res = scanSingleCodeLine(line, lang, state);
    state = res.nextState;
    return res.tokens;
  });
}

/**
 * CodeMirror 6 StreamLanguage + theme-synced HighlightStyle for any of the 70+ languages.
 */
export function createCodeMirrorLanguageSupport(
  rawLang: string,
  isLightSurface: boolean,
): Extension[] {
  const canonical = normalizeCodeLanguage(rawLang);
  const commentTok = getCodeCommentToken(canonical).trim();

  const langParser = StreamLanguage.define<{ state: LineScanState }>({
    startState() {
      return {
        state: {
          inBlockComment: false,
          pyTripleQuote: null,
          inHtmlComment: false,
        },
      };
    },
    token(stream, st) {
      if (stream.sol()) {
        // fast scan happens token-by-token along the line using scanSingleCodeLine cache-free
      }
      const rest = stream.string.slice(stream.pos);
      const ws = rest.match(/^\s+/);
      if (ws) {
        stream.pos += ws[0].length;
        return null;
      }
      const res = scanSingleCodeLine(rest, canonical, st.state);
      const first = res.tokens[0];
      if (!first) {
        stream.next();
        return null;
      }
      // Advance by exact first token; re-evaluate state carefully when token hits end of line
      stream.pos += first.value.length;
      if (stream.eol()) {
        const fullRes = scanSingleCodeLine(stream.string, canonical, st.state);
        st.state = fullRes.nextState;
      }
      switch (first.type) {
        case 'keyword': return 'keyword';
        case 'type': return 'typeName';
        case 'builtin': return 'variableName.special';
        case 'string': return 'string';
        case 'number': return 'number';
        case 'comment': return 'comment';
        case 'meta': return 'meta';
        case 'operator': return 'operator';
        case 'tag': return 'tagName';
        default: return null;
      }
    },
    languageData: {
      commentTokens: commentTok === '<!--'
        ? { block: { open: '<!--', close: '-->' } }
        : {
            line: commentTok,
            block: { open: '/*', close: '*/' },
          },
      closeBrackets: { brackets: ['(', '[', '{', '"', "'", '`'] },
    },
  });

  const palette = isLightSurface
    ? {
        keyword: '#a21caf',
        type: '#0e7490',
        builtin: '#b45309',
        string: '#b91c1c',
        number: '#047857',
        comment: '#4d7c0f',
        meta: '#4338ca',
        operator: '#334155',
        tag: '#0369a1',
      }
    : {
        keyword: '#c586c0',
        type: '#4ec9b0',
        builtin: '#dcdcaa',
        string: '#ce9178',
        number: '#b5cea8',
        comment: '#6a9955',
        meta: '#9cdcfe',
        operator: '#d4d4d4',
        tag: '#569cd6',
      };

  const style = HighlightStyle.define([
    { tag: tags.keyword, color: palette.keyword, fontWeight: '600' },
    { tag: tags.typeName, color: palette.type },
    { tag: tags.special(tags.variableName), color: palette.builtin },
    { tag: tags.string, color: palette.string },
    { tag: tags.number, color: palette.number },
    { tag: tags.comment, color: palette.comment, fontStyle: 'italic' },
    { tag: tags.meta, color: palette.meta },
    { tag: tags.operator, color: palette.operator },
    { tag: tags.tagName, color: palette.tag, fontWeight: '600' },
  ]);

  return [langParser, syntaxHighlighting(style)];
}

export interface FencedCodeContext {
  rawLang: string;
  canonicalLang: string;
  label: string;
  openFenceLineIdx: number;
  closeFenceLineIdx: number | null;
  bodyStartOffset: number;
  bodyEndOffset: number;
  blockCode: string;
  localOffset: number;
}

const SKIP_VISUAL_LANGS = new Set([
  'mermaid',
  'algo',
  'plot',
  'variation',
  'circuit',
  'chart',
  'qcm',
  'dp',
  'occlusion',
]);

export function detectFencedCodeContextAtOffset(
  content: string,
  offset: number,
  options?: { includeVisualBlocks?: boolean },
): FencedCodeContext | null {
  const safeOffset = Math.max(0, Math.min(content.length, offset));
  const lines = content.split(/\r?\n/);
  const lineStarts: number[] = [];
  let pos = 0;
  for (let i = 0; i < lines.length; i += 1) {
    lineStarts.push(pos);
    pos += lines[i].length + 1;
  }

  // Locate current line index
  let curLine = lines.length - 1;
  for (let i = 0; i < lines.length; i += 1) {
    const end = lineStarts[i] + lines[i].length;
    if (safeOffset <= end) {
      curLine = i;
      break;
    }
  }

  let openIdx = -1;
  let fenceChar = '';
  let fenceLen = 0;
  let rawLang = '';

  for (let i = 0; i <= curLine; i += 1) {
    const tr = lines[i].trimStart();
    const fm = tr.match(/^(`{3,}|~{3,})(.*)$/);
    if (fm) {
      if (openIdx === -1) {
        openIdx = i;
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
        rawLang = fm[2].trim().split(/\s+/)[0]?.toLowerCase() || '';
      } else if (
        fm[1][0] === fenceChar &&
        fm[1].length >= fenceLen &&
        tr.slice(fm[1].length).trim() === ''
      ) {
        if (i === curLine) return null; // Cursor is on the closing fence line itself
        openIdx = -1;
        rawLang = '';
      }
    }
  }

  if (openIdx === -1 || curLine === openIdx) return null;

  const canonicalLang = normalizeCodeLanguage(rawLang);
  if (!options?.includeVisualBlocks && SKIP_VISUAL_LANGS.has(canonicalLang)) {
    return null;
  }

  let closeIdx: number | null = null;
  for (let i = openIdx + 1; i < lines.length; i += 1) {
    const tr = lines[i].trimStart();
    const fm = tr.match(/^(`{3,}|~{3,})(.*)$/);
    if (
      fm &&
      fm[1][0] === fenceChar &&
      fm[1].length >= fenceLen &&
      tr.slice(fm[1].length).trim() === ''
    ) {
      closeIdx = i;
      break;
    }
  }

  const bodyStartOffset = Math.min(content.length, lineStarts[openIdx] + lines[openIdx].length + 1);
  const bodyEndOffset =
    closeIdx !== null
      ? Math.max(bodyStartOffset, lineStarts[closeIdx] - 1)
      : content.length;

  const blockCode = content.slice(bodyStartOffset, bodyEndOffset);
  return {
    rawLang: rawLang || 'text',
    canonicalLang,
    label: getCodeLanguageLabel(rawLang),
    openFenceLineIdx: openIdx,
    closeFenceLineIdx: closeIdx,
    bodyStartOffset,
    bodyEndOffset,
    blockCode,
    localOffset: Math.max(0, safeOffset - bodyStartOffset),
  };
}

export function toggleCodeBlockComments(
  text: string,
  selStart: number,
  selEnd: number,
  rawLang: string,
): { content: string; nextSelStart: number; nextSelEnd: number } {
  const token = getCodeCommentToken(rawLang);
  const tokenTrim = token.trimEnd();
  const s0 = Math.max(0, Math.min(selStart, text.length));
  const e0 = Math.max(s0, Math.min(selEnd, text.length));
  const blockStart = s0 === 0 ? 0 : text.lastIndexOf('\n', s0 - 1) + 1;
  const effEnd = e0 > s0 && text[e0 - 1] === '\n' ? e0 - 1 : e0;
  const rawEnd = text.indexOf('\n', effEnd);
  const blockEnd = rawEnd === -1 ? text.length : rawEnd;

  const selectedBlock = text.slice(blockStart, blockEnd);
  const lines = selectedBlock.split('\n');
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  const allCommented =
    nonEmpty.length > 0 && nonEmpty.every((l) => l.trimStart().startsWith(tokenTrim));

  let firstLineDelta = 0;
  let totalDelta = 0;

  const nextLines = lines.map((line, idx) => {
    if (!line.trim()) return line;
    const indentM = line.match(/^(\s*)/);
    const indent = indentM ? indentM[1] : '';
    const body = line.slice(indent.length);
    if (allCommented) {
      let stripped = body.startsWith(token)
        ? body.slice(token.length)
        : body.startsWith(tokenTrim)
          ? body.slice(tokenTrim.length)
          : body;
      if (tokenTrim === '<!--' && stripped.endsWith(' -->')) {
        stripped = stripped.slice(0, -4);
      }
      const nextLine = indent + stripped;
      const delta = nextLine.length - line.length;
      if (idx === 0) firstLineDelta = delta;
      totalDelta += delta;
      return nextLine;
    }
    const nextLine =
      tokenTrim === '<!--'
        ? `${indent}<!-- ${body} -->`
        : `${indent}${token}${body}`;
    const delta = nextLine.length - line.length;
    if (idx === 0) firstLineDelta = delta;
    totalDelta += delta;
    return nextLine;
  });

  const nextBlock = nextLines.join('\n');
  const nextContent = text.slice(0, blockStart) + nextBlock + text.slice(blockEnd);
  return {
    content: nextContent,
    nextSelStart: Math.max(blockStart, Math.min(nextContent.length, s0 + firstLineDelta)),
    nextSelEnd: Math.max(blockStart, Math.min(nextContent.length, e0 + totalDelta)),
  };
}

export function computeCodeBlockAutoIndentEnter(
  text: string,
  selStart: number,
  selEnd: number,
  rawLang: string,
  tabSize = 2,
): { content: string; nextCaret: number } {
  const s = Math.max(0, Math.min(selStart, text.length));
  const e = Math.max(s, Math.min(selEnd, text.length));
  const lineStart = s === 0 ? 0 : text.lastIndexOf('\n', s - 1) + 1;
  const beforeCursorOnLine = text.slice(lineStart, s);
  const indentMatch = beforeCursorOnLine.match(/^(\s*)/);
  const baseIndent = indentMatch ? indentMatch[1] : '';
  const indentUnitStr = ' '.repeat(Math.max(2, tabSize));
  const trimmed = beforeCursorOnLine.trimEnd();
  const canonical = normalizeCodeLanguage(rawLang);
  const isSql = SQL_FAMILY.has(canonical);
  const nextChar = text[e] ?? '';
  const prevChar = trimmed.slice(-1);

  // Cursor between {} or () or [] -> split into 3 lines nicely
  if (
    s === e &&
    ((prevChar === '{' && nextChar === '}') ||
      (prevChar === '(' && nextChar === ')') ||
      (prevChar === '[' && nextChar === ']'))
  ) {
    const inner = `${baseIndent}${indentUnitStr}`;
    const ins = `\n${inner}\n${baseIndent}`;
    const nextContent = text.slice(0, s) + ins + text.slice(e);
    return { content: nextContent, nextCaret: s + 1 + inner.length };
  }

  let extra = '';
  if (
    trimmed.endsWith('{') ||
    trimmed.endsWith('(') ||
    trimmed.endsWith('[') ||
    (canonical === 'python' && trimmed.endsWith(':')) ||
    (canonical === 'yaml' && trimmed.endsWith(':')) ||
    (isSql && /\b(?:BEGIN|DECLARE|THEN|LOOP|ELSE|ELSIF|EXCEPTION|IS|AS)$/i.test(trimmed))
  ) {
    extra = indentUnitStr;
  }

  const nextIndent = baseIndent + extra;
  const nextContent = text.slice(0, s) + '\n' + nextIndent + text.slice(e);
  return { content: nextContent, nextCaret: s + 1 + nextIndent.length };
}

export function indentCodeBlockLines(
  text: string,
  selStart: number,
  selEnd: number,
  unindent: boolean,
  tabSize = 2,
): { content: string; nextSelStart: number; nextSelEnd: number } {
  const s = Math.max(0, Math.min(selStart, text.length));
  const e = Math.max(s, Math.min(selEnd, text.length));
  const pad = ' '.repeat(Math.max(2, tabSize));

  if (!unindent && s === e) {
    const nextContent = text.slice(0, s) + pad + text.slice(e);
    return { content: nextContent, nextSelStart: s + pad.length, nextSelEnd: s + pad.length };
  }

  const blockStart = s === 0 ? 0 : text.lastIndexOf('\n', s - 1) + 1;
  const effEnd = e > s && text[e - 1] === '\n' ? e - 1 : e;
  const rawEnd = text.indexOf('\n', effEnd);
  const blockEnd = rawEnd === -1 ? text.length : rawEnd;
  const lines = text.slice(blockStart, blockEnd).split('\n');

  let firstDelta = 0;
  let totalDelta = 0;
  const nextLines = lines.map((line, idx) => {
    if (unindent) {
      let removeCount = 0;
      if (line.startsWith('\t')) removeCount = 1;
      else {
        while (removeCount < tabSize && line[removeCount] === ' ') removeCount += 1;
      }
      const nextLine = line.slice(removeCount);
      if (idx === 0) firstDelta = -removeCount;
      totalDelta -= removeCount;
      return nextLine;
    }
    const nextLine = pad + line;
    if (idx === 0) firstDelta = pad.length;
    totalDelta += pad.length;
    return nextLine;
  });

  const nextContent = text.slice(0, blockStart) + nextLines.join('\n') + text.slice(blockEnd);
  return {
    content: nextContent,
    nextSelStart: Math.max(blockStart, s + firstDelta),
    nextSelEnd: Math.max(blockStart, e + totalDelta),
  };
}

export interface CodeCompletionCandidate {
  id: string;
  label: string;
  insertText: string;
  kindBadge: 'SNIP' | 'KW' | 'FN' | 'TYPE' | 'VAR';
  detail: string;
  matchedIndices: number[];
}

export interface CodeSnippetTemplate {
  id: string;
  label: string;
  code: string;
  detail: string;
}

const ORACLE_COMPLETIONS: Array<Omit<CodeCompletionCandidate, 'id' | 'matchedIndices'>> = [
  { label: 'SELECT ... FROM ... WHERE', insertText: 'SELECT col1, col2\nFROM nom_table\nWHERE condition = 1\nORDER BY col1;', kindBadge: 'SNIP', detail: 'Requête SELECT Oracle' },
  { label: 'DECLARE ... BEGIN ... EXCEPTION', insertText: 'DECLARE\n  v_count NUMBER := 0;\nBEGIN\n  SELECT COUNT(*) INTO v_count FROM dual;\n  DBMS_OUTPUT.PUT_LINE(\'Count = \' || v_count);\nEXCEPTION\n  WHEN OTHERS THEN\n    ROLLBACK;\n    RAISE;\nEND;\n/', kindBadge: 'SNIP', detail: 'Bloc anonyme PL/SQL' },
  { label: 'CREATE OR REPLACE PROCEDURE', insertText: 'CREATE OR REPLACE PROCEDURE p_nom(\n  p_id IN NUMBER\n) IS\nBEGIN\n  NULL;\nEND p_nom;\n/', kindBadge: 'SNIP', detail: 'Procédure stockée Oracle' },
  { label: 'CREATE OR REPLACE FUNCTION', insertText: 'CREATE OR REPLACE FUNCTION f_nom(\n  p_val IN NUMBER\n) RETURN NUMBER IS\nBEGIN\n  RETURN p_val;\nEND f_nom;\n/', kindBadge: 'SNIP', detail: 'Fonction PL/SQL' },
  { label: 'CREATE OR REPLACE TRIGGER', insertText: 'CREATE OR REPLACE TRIGGER trg_nom\nBEFORE INSERT OR UPDATE ON nom_table\nFOR EACH ROW\nBEGIN\n  :NEW.updated_at := SYSDATE;\nEND;\n/', kindBadge: 'SNIP', detail: 'Trigger :NEW / :OLD' },
  { label: 'CURSOR ... FOR LOOP', insertText: 'FOR rec IN (\n  SELECT id, nom FROM nom_table\n) LOOP\n  DBMS_OUTPUT.PUT_LINE(rec.id || \' - \' || rec.nom);\nEND LOOP;', kindBadge: 'SNIP', detail: 'Boucle curseur implicite' },
  { label: 'MERGE INTO ... USING', insertText: 'MERGE INTO cible t\nUSING source s\nON (t.id = s.id)\nWHEN MATCHED THEN\n  UPDATE SET t.valeur = s.valeur\nWHEN NOT MATCHED THEN\n  INSERT (id, valeur) VALUES (s.id, s.valeur);', kindBadge: 'SNIP', detail: 'Upsert Oracle MERGE' },
  { label: 'DBMS_OUTPUT.PUT_LINE', insertText: 'DBMS_OUTPUT.PUT_LINE(\'Message\');', kindBadge: 'FN', detail: 'Affichage console PL/SQL' },
  { label: 'RAISE_APPLICATION_ERROR', insertText: 'RAISE_APPLICATION_ERROR(-20001, \'Erreur métier\');', kindBadge: 'FN', detail: 'Exception personnalisée (-20000..-20999)' },
  { label: 'BULK COLLECT INTO', insertText: 'BULK COLLECT INTO ', kindBadge: 'KW', detail: 'Chargement tableau PL/SQL' },
  { label: 'NVL(expr, fallback)', insertText: 'NVL(expr, 0)', kindBadge: 'FN', detail: 'Remplace NULL (Oracle)' },
  { label: 'NVL2(expr, notNull, ifNull)', insertText: 'NVL2(expr, val1, val2)', kindBadge: 'FN', detail: 'Branchement NULL / NON NULL' },
  { label: 'COALESCE(a, b, c)', insertText: 'COALESCE(a, b, c)', kindBadge: 'FN', detail: 'Premier non-NULL SQL' },
  { label: 'DECODE(col, v1, r1, def)', insertText: 'DECODE(col, 1, \'Un\', \'Autre\')', kindBadge: 'FN', detail: 'Switch Oracle SQL' },
  { label: 'TO_DATE(str, fmt)', insertText: 'TO_DATE(\'2027-01-15\', \'YYYY-MM-DD\')', kindBadge: 'FN', detail: 'Conversion chaîne → DATE' },
  { label: 'TO_CHAR(val, fmt)', insertText: 'TO_CHAR(SYSDATE, \'YYYY-MM-DD HH24:MI:SS\')', kindBadge: 'FN', detail: 'Formatage date / nombre' },
  { label: 'LISTAGG(...) WITHIN GROUP', insertText: 'LISTAGG(col, \', \') WITHIN GROUP (ORDER BY col)', kindBadge: 'FN', detail: 'Agrégation texte Oracle' },
  { label: 'OVER (PARTITION BY ...)', insertText: 'OVER (PARTITION BY grp ORDER BY val DESC)', kindBadge: 'FN', detail: 'Fonction analytique / fenêtre' },
  { label: 'CONNECT BY PRIOR', insertText: 'START WITH parent_id IS NULL\nCONNECT BY PRIOR id = parent_id', kindBadge: 'KW', detail: 'Requête hiérarchique Oracle' },
  { label: 'SET SERVEROUTPUT ON', insertText: 'SET SERVEROUTPUT ON SIZE UNLIMITED\nSET LINESIZE 200 PAGESIZE 50', kindBadge: 'SNIP', detail: 'Configuration SQL*Plus' },
  { label: 'VARCHAR2(255)', insertText: 'VARCHAR2(255)', kindBadge: 'TYPE', detail: 'Chaîne variable Oracle' },
  { label: 'NUMBER(10, 2)', insertText: 'NUMBER(10, 2)', kindBadge: 'TYPE', detail: 'Décimal Oracle' },
  { label: 'PLS_INTEGER', insertText: 'PLS_INTEGER', kindBadge: 'TYPE', detail: 'Entier natif rapide PL/SQL' },
  { label: 'SYS_REFCURSOR', insertText: 'SYS_REFCURSOR', kindBadge: 'TYPE', detail: 'Curseur dynamique' },
  { label: 'SYSDATE', insertText: 'SYSDATE', kindBadge: 'FN', detail: 'Date/heure système Oracle' },
  { label: 'SYSTIMESTAMP', insertText: 'SYSTIMESTAMP', kindBadge: 'FN', detail: 'Horodatage haute précision' },
  { label: 'ROWNUM', insertText: 'ROWNUM', kindBadge: 'FN', detail: 'Numéro de ligne Oracle' },
  { label: 'DUAL', insertText: 'DUAL', kindBadge: 'TYPE', detail: 'Table factice Oracle 1 ligne' },
  { label: '%TYPE', insertText: '%TYPE', kindBadge: 'TYPE', detail: 'Type ancré sur colonne' },
  { label: '%ROWTYPE', insertText: '%ROWTYPE', kindBadge: 'TYPE', detail: 'Type ancré sur ligne' },
  { label: 'PRAGMA AUTONOMOUS_TRANSACTION;', insertText: 'PRAGMA AUTONOMOUS_TRANSACTION;', kindBadge: 'KW', detail: 'Transaction autonome (logs)' },
];

const PYTHON_COMPLETIONS: Array<Omit<CodeCompletionCandidate, 'id' | 'matchedIndices'>> = [
  { label: 'def fonction(params) -> type:', insertText: 'def fonction(param: int) -> int:\n    return param * 2', kindBadge: 'SNIP', detail: 'Définir une fonction typée' },
  { label: 'async def nom():', insertText: 'async def fetch_data() -> None:\n    pass', kindBadge: 'SNIP', detail: 'Coroutine asynchrone' },
  { label: 'class Nom:', insertText: 'class Modele:\n    def __init__(self, nom: str) -> None:\n        self.nom = nom', kindBadge: 'SNIP', detail: 'Classe Python + __init__' },
  { label: 'if __name__ == "__main__":', insertText: 'if __name__ == "__main__":\n    main()', kindBadge: 'SNIP', detail: 'Point d’entrée script' },
  { label: 'for idx, item in enumerate(...):', insertText: 'for idx, item in enumerate(items):\n    print(f"{idx}: {item}")', kindBadge: 'SNIP', detail: 'Boucle avec index' },
  { label: 'for i in range(n):', insertText: 'for i in range(10):\n    ', kindBadge: 'SNIP', detail: 'Boucle compteur' },
  { label: 'with open(...) as f:', insertText: 'with open("fichier.txt", "r", encoding="utf-8") as f:\n    contenu = f.read()', kindBadge: 'SNIP', detail: 'Lecture fichier sûre' },
  { label: 'try / except Exception as e:', insertText: 'try:\n    pass\nexcept Exception as exc:\n    print(f"Erreur: {exc}")', kindBadge: 'SNIP', detail: 'Gestion d’exception' },
  { label: 'match val: case ...:', insertText: 'match statut:\n    case 200:\n        print("OK")\n    case _:\n        print("Autre")', kindBadge: 'SNIP', detail: 'Pattern matching (3.10+)' },
  { label: '@dataclass', insertText: 'from dataclasses import dataclass\n\n@dataclass\nclass Element:\n    id: int\n    nom: str', kindBadge: 'SNIP', detail: 'Dataclass immuable/propre' },
  { label: 'print(f"...")', insertText: 'print(f"")', kindBadge: 'FN', detail: 'Sortie f-string' },
  { label: 'enumerate(iterable)', insertText: 'enumerate()', kindBadge: 'FN', detail: 'Paires (index, valeur)' },
  { label: 'isinstance(obj, type)', insertText: 'isinstance(obj, str)', kindBadge: 'FN', detail: 'Vérification de type' },
  { label: 'sorted(items, key=lambda x: ...)', insertText: 'sorted(items, key=lambda x: x)', kindBadge: 'FN', detail: 'Tri fonctionnel' },
  { label: 'import numpy as np', insertText: 'import numpy as np', kindBadge: 'SNIP', detail: 'Calcul matriciel NumPy' },
  { label: 'import pandas as pd', insertText: 'import pandas as pd', kindBadge: 'SNIP', detail: 'Analyse tabulaire Pandas' },
  { label: 'Optional[T]', insertText: 'Optional[str]', kindBadge: 'TYPE', detail: 'Valeur ou None' },
];

const RUST_COMPLETIONS: Array<Omit<CodeCompletionCandidate, 'id' | 'matchedIndices'>> = [
  { label: 'fn name(...) -> Result<T, E>', insertText: 'pub fn solve(input: &str) -> Result<String, String> {\n    Ok(input.to_string())\n}', kindBadge: 'SNIP', detail: 'Fonction retournant Result' },
  { label: 'pub struct + impl', insertText: 'pub struct Item {\n    pub id: u64,\n}\n\nimpl Item {\n    pub fn new(id: u64) -> Self {\n        Self { id }\n    }\n}', kindBadge: 'SNIP', detail: 'Structure + constructeur' },
  { label: 'match expr { ... }', insertText: 'match val {\n    Some(v) => v,\n    None => return None,\n}', kindBadge: 'SNIP', detail: 'Filtrage par motif exhaustif' },
  { label: '#[derive(Debug, Clone)]', insertText: '#[derive(Debug, Clone)]', kindBadge: 'KW', detail: 'Dérivations de traits' },
  { label: 'println!("{:?}", val);', insertText: 'println!("{:?}", val);', kindBadge: 'FN', detail: 'Macro d’affichage debug' },
  { label: 'Vec<T>', insertText: 'Vec::new()', kindBadge: 'TYPE', detail: 'Tableau dynamique tas' },
  { label: 'HashMap<K, V>', insertText: 'HashMap::new()', kindBadge: 'TYPE', detail: 'Table de hachage' },
];

const JS_TS_COMPLETIONS: Array<Omit<CodeCompletionCandidate, 'id' | 'matchedIndices'>> = [
  { label: 'export function name()', insertText: 'export function solve(input: string): string {\n  return input.trim();\n}', kindBadge: 'SNIP', detail: 'Fonction exportée' },
  { label: 'export interface Name', insertText: 'export interface Item {\n  id: string;\n  label: string;\n}', kindBadge: 'SNIP', detail: 'Interface TypeScript' },
  { label: 'async function + try/catch', insertText: 'async function loadData(url: string) {\n  try {\n    const res = await fetch(url);\n    return await res.json();\n  } catch (err) {\n    console.error(err);\n  }\n}', kindBadge: 'SNIP', detail: 'Requête fetch async' },
  { label: 'console.log(...)', insertText: 'console.log()', kindBadge: 'FN', detail: 'Log console' },
  { label: 'useEffect(() => ..., [])', insertText: 'useEffect(() => {\n  \n}, []);', kindBadge: 'FN', detail: 'Hook React effet' },
  { label: 'useState<T>(init)', insertText: 'const [state, setState] = useState(null);', kindBadge: 'FN', detail: 'État React' },
];

const C_JAVA_COMPLETIONS: Array<Omit<CodeCompletionCandidate, 'id' | 'matchedIndices'>> = [
  { label: 'public static void main', insertText: 'public static void main(String[] args) {\n    System.out.println("OK");\n}', kindBadge: 'SNIP', detail: 'Point d’entrée Java' },
  { label: 'int main(void)', insertText: '#include <stdio.h>\n\nint main(void) {\n    printf("OK\\n");\n    return 0;\n}', kindBadge: 'SNIP', detail: 'Programme C' },
  { label: 'for (int i = 0; i < n; i++)', insertText: 'for (int i = 0; i < n; i++) {\n    \n}', kindBadge: 'SNIP', detail: 'Boucle indexée' },
  { label: 'try / catch', insertText: 'try {\n    \n} catch (Exception e) {\n    e.printStackTrace();\n}', kindBadge: 'SNIP', detail: 'Capture exception' },
];

const SHELL_COMPLETIONS: Array<Omit<CodeCompletionCandidate, 'id' | 'matchedIndices'>> = [
  { label: 'if [ ... ]; then ... fi', insertText: 'if [ -f "$FILE" ]; then\n  echo "Existe"\nfi', kindBadge: 'SNIP', detail: 'Condition fichier Bash' },
  { label: 'for f in *.ext; do', insertText: 'for f in *; do\n  echo "$f"\ndone', kindBadge: 'SNIP', detail: 'Boucle fichiers Shell' },
  { label: 'set -euo pipefail', insertText: 'set -euo pipefail', kindBadge: 'KW', detail: 'Mode strict Bash' },
  { label: 'Get-ChildItem | Where-Object', insertText: 'Get-ChildItem -Recurse | Where-Object { $_.Length -gt 0 }', kindBadge: 'SNIP', detail: 'Pipeline PowerShell' },
];

function getBaseCatalogForLang(canonical: string): Array<Omit<CodeCompletionCandidate, 'id' | 'matchedIndices'>> {
  if (SQL_FAMILY.has(canonical)) return ORACLE_COMPLETIONS;
  if (canonical === 'python') return PYTHON_COMPLETIONS;
  if (canonical === 'rust') return RUST_COMPLETIONS;
  if (['typescript', 'javascript', 'tsx', 'jsx'].includes(canonical)) return JS_TS_COMPLETIONS;
  if (['bash', 'powershell', 'dockerfile'].includes(canonical)) return SHELL_COMPLETIONS;
  if (['c', 'cpp', 'java', 'csharp', 'kotlin', 'go', 'php'].includes(canonical)) return C_JAVA_COMPLETIONS;
  return [...ORACLE_COMPLETIONS.slice(0, 2), ...PYTHON_COMPLETIONS.slice(0, 2), ...JS_TS_COMPLETIONS.slice(0, 2)];
}

export function getCodeQuickSnippets(rawLang: string): CodeSnippetTemplate[] {
  const canonical = normalizeCodeLanguage(rawLang);
  return getBaseCatalogForLang(canonical)
    .filter((item) => item.kindBadge === 'SNIP' || item.kindBadge === 'FN')
    .slice(0, 7)
    .map((item, idx) => ({
      id: `${canonical}-${idx}`,
      label: item.label.length > 26 ? `${item.label.slice(0, 24)}…` : item.label,
      code: item.insertText,
      detail: item.detail,
    }));
}

function collectKeywordTokensForLang(canonical: string): string[] {
  if (SQL_FAMILY.has(canonical)) {
    return [...ORACLE_SQL_KEYWORDS, ...ORACLE_SQL_TYPES, ...ORACLE_SQL_BUILTINS].map((w) => w.toUpperCase());
  }
  if (canonical === 'python') {
    return [...PYTHON_KEYWORDS, ...PYTHON_TYPES, ...PYTHON_BUILTINS];
  }
  return [...GENERAL_KEYWORDS, ...GENERAL_TYPES, ...GENERAL_BUILTINS];
}

function fuzzyScoreCode(query: string, target: string): number[] | null {
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  if (!q) return [];
  const sub = t.indexOf(q);
  if (sub !== -1) {
    return Array.from({ length: q.length }, (_, k) => sub + k);
  }
  const indices: number[] = [];
  let qi = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti += 1) {
    if (t[ti] === q[qi]) {
      indices.push(ti);
      qi += 1;
    }
  }
  return qi === q.length ? indices : null;
}

export function extractCodeTokenBeforeCursor(textBeforeCursor: string): {
  token: string;
  startIdx: number;
} | null {
  const m = textBeforeCursor.match(/([:%&@]?[A-Za-z_][A-Za-z0-9_$.]{0,40})$/);
  if (!m) return null;
  return {
    token: m[1],
    startIdx: textBeforeCursor.length - m[1].length,
  };
}

export function getCodeAutocompleteSuggestions(
  rawLang: string,
  query: string,
  blockText: string,
  maxResults = 12,
): CodeCompletionCandidate[] {
  const canonical = normalizeCodeLanguage(rawLang);
  const q = query.trim();
  const seen = new Set<string>();
  const scored: Array<{ item: CodeCompletionCandidate; score: number }> = [];

  const pushItem = (
    item: Omit<CodeCompletionCandidate, 'id' | 'matchedIndices'>,
    priorityBoost: number,
  ) => {
    const key = item.label.toLowerCase();
    if (seen.has(key)) return;
    const hit = fuzzyScoreCode(q, item.label) ?? fuzzyScoreCode(q, item.insertText);
    if (!hit) return;
    seen.add(key);
    const startsWithBoost = item.label.toLowerCase().startsWith(q.toLowerCase()) ? 120 : 0;
    const exactContigBoost = hit.length > 0 && hit[hit.length - 1] - hit[0] === hit.length - 1 ? 45 : 0;
    scored.push({
      item: {
        ...item,
        id: `${item.kindBadge}:${item.label}`,
        matchedIndices: fuzzyScoreCode(q, item.label) ?? [],
      },
      score: priorityBoost + startsWithBoost + exactContigBoost - item.label.length * 0.25,
    });
  };

  for (const base of getBaseCatalogForLang(canonical)) {
    pushItem(base, base.kindBadge === 'SNIP' ? 85 : 95);
  }

  // Local identifiers inside the same code block
  const localIds = blockText.match(/\b[A-Za-z_][A-Za-z0-9_]{2,40}\b/g) ?? [];
  for (const sym of new Set(localIds)) {
    if (q && sym.toLowerCase() === q.toLowerCase()) continue;
    pushItem(
      {
        label: sym,
        insertText: sym,
        kindBadge: 'VAR',
        detail: 'Symbole du bloc',
      },
      88,
    );
  }

  for (const kw of collectKeywordTokensForLang(canonical)) {
    pushItem(
      {
        label: kw,
        insertText: kw,
        kindBadge: 'KW',
        detail: getCodeLanguageLabel(canonical),
      },
      60,
    );
  }

  scored.sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label));
  return scored.slice(0, maxResults).map((entry) => entry.item);
}
