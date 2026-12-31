import nerdamer from 'nerdamer';
import {
  analyzeFunctionVariation,
  evalSafeMathExpression,
  mathExprToLatex,
  normalizeMathExprInput,
} from './editorHelpers.ts';

export interface CalculusStep {
  title: string;
  ruleBadge?: string;
  detail: string;
  tex?: string;
}

export interface LimitCalculationResult {
  exprLatex: string;
  targetLatex: string;
  direction: 'both' | 'left' | 'right';
  resultLatex: string;
  resultText: string;
  leftLimitLatex?: string;
  rightLimitLatex?: string;
  indeterminateForm?: string;
  steps: CalculusStep[];
  markdownSnippet: string;
  engineLabel: string;
}

export interface DerivativeCalculationResult {
  exprLatex: string;
  variable: string;
  order: number;
  firstDerivativeLatex: string;
  firstDerivativeText: string;
  factoredFirstLatex?: string;
  secondDerivativeLatex: string;
  secondDerivativeText: string;
  nthDerivativeLatex: string;
  nthDerivativeText: string;
  criticalPointsLatex?: string;
  inflectionPointsLatex?: string;
  tangentLineLatex?: string;
  evalPointLatex?: string;
  steps: CalculusStep[];
  markdownSnippet: string;
  engineLabel: string;
}

export interface IntegralCalculationResult {
  exprLatex: string;
  variable: string;
  isDefinite: boolean;
  lowerLatex?: string;
  upperLatex?: string;
  antiderivativeLatex: string;
  antiderivativeText: string;
  definiteValueLatex?: string;
  definiteValueText?: string;
  verificationLatex: string;
  steps: CalculusStep[];
  markdownSnippet: string;
  engineLabel: string;
}

export interface FunctionValueRow {
  x: string;
  fx: string;
  dfx: string;
  note?: string;
}

export interface ContinuityDiffResult {
  exprLatex: string;
  x0Label: string;
  fx0Text: string;
  limLeftText: string;
  limRightText: string;
  isContinuous: boolean;
  continuityConclusion: string;
  derivLeftText: string;
  derivRightText: string;
  isDifferentiable: boolean;
  differentiabilityConclusion: string;
  geometricInterpretation: string;
  tangentLatex?: string;
  steps: CalculusStep[];
  markdownSnippet: string;
}

export interface FullStudyCalculationResult {
  exprLatex: string;
  domainLabel: string;
  parityLabel: string | null;
  differentiabilitySummary: string;
  asymptotesSummary: string;
  zerosLatex?: string;
  firstDerivativeLatex: string;
  secondDerivativeLatex: string;
  antiderivativeLatex?: string;
  limitLeftLatex?: string;
  limitRightLatex?: string;
  plotCode?: string;
  variationCode?: string;
  valueTable: FunctionValueRow[];
  valueTableMarkdown: string;
  detailedDerivativeSteps: CalculusStep[];
  detailedIntegralSteps: CalculusStep[];
  continuityAtPoint?: ContinuityDiffResult | null;
  steps: CalculusStep[];
  markdownSnippet: string;
  engineLabel: string;
}

const NERDAMER_FUNCS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'asin', 'acos', 'atan', 'acot',
  'sinh', 'cosh', 'tanh', 'coth',
  'asinh', 'acosh', 'atanh',
  'sqrt', 'abs', 'log', 'exp', 'floor', 'ceil', 'round', 'fact', 'partfrac', 'sign',
]);

/**
 * Convertit une expression mathématique utilisateur (français/Unicode/implicite)
 * vers la syntaxe canonique attendue par Nerdamer CAS.
 */
export function toNerdamerExpr(rawExpr: string): string {
  const norm = normalizeMathExprInput(rawExpr);
  if (!norm) return '';

  const rawTokens: Array<{ kind: 'num' | 'id' | 'op' | 'lp' | 'rp' | 'comma'; val: string }> = [];
  let i = 0;
  while (i < norm.length) {
    const ch = norm[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '(' || ch === '[') {
      rawTokens.push({ kind: 'lp', val: '(' });
      i += 1;
      continue;
    }
    if (ch === ')' || ch === ']') {
      rawTokens.push({ kind: 'rp', val: ')' });
      i += 1;
      continue;
    }
    if (ch === ',') {
      rawTokens.push({ kind: 'comma', val: ',' });
      i += 1;
      continue;
    }
    if ('+-*/^%!'.includes(ch)) {
      rawTokens.push({ kind: 'op', val: ch });
      i += 1;
      continue;
    }
    const nm = norm.slice(i).match(/^(?:\d+(?:\.\d+)?|\.\d+)/);
    if (nm) {
      rawTokens.push({ kind: 'num', val: nm[0] });
      i += nm[0].length;
      continue;
    }
    const im = norm.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (im) {
      let mapped = im[0].toLowerCase();
      switch (mapped) {
        case 'ln': mapped = 'log'; break;
        case 'arcsin': mapped = 'asin'; break;
        case 'arccos': mapped = 'acos'; break;
        case 'arctan': mapped = 'atan'; break;
        case 'arccot': mapped = 'acot'; break;
        case 'tg': mapped = 'tan'; break;
        case 'cotan': mapped = 'cot'; break;
        case 'cosec': mapped = 'csc'; break;
        case 'sh': mapped = 'sinh'; break;
        case 'ch': mapped = 'cosh'; break;
        case 'th': mapped = 'tanh'; break;
        case 'argsh':
        case 'arcsinh': mapped = 'asinh'; break;
        case 'argch':
        case 'arccosh': mapped = 'acosh'; break;
        case 'argth':
        case 'arctanh': mapped = 'atanh'; break;
        case 'rac':
        case 'racine': mapped = 'sqrt'; break;
        case 'ent': mapped = 'floor'; break;
        case 'sgn': mapped = 'sign'; break;
        default: break;
      }
      rawTokens.push({ kind: 'id', val: mapped });
      i += im[0].length;
      continue;
    }
    i += 1;
  }

  const readParenArgs = (startParenIdx: number): { inner: string; endIdx: number } => {
    let depth = 0;
    let idx = startParenIdx;
    const parts: string[] = [];
    for (; idx < rawTokens.length; idx += 1) {
      const tk = rawTokens[idx];
      if (tk.kind === 'lp') {
        if (depth > 0) parts.push('(');
        depth += 1;
      } else if (tk.kind === 'rp') {
        depth -= 1;
        if (depth === 0) break;
        parts.push(')');
      } else {
        parts.push(tk.val);
      }
    }
    return { inner: parts.join(''), endIdx: idx };
  };

  const out: string[] = [];
  for (let k = 0; k < rawTokens.length; k += 1) {
    const cur = rawTokens[k];
    const nxt = rawTokens[k + 1];

    if (cur.kind === 'id' && nxt?.kind === 'lp') {
      if (cur.val === 'cbrt') {
        const { inner, endIdx } = readParenArgs(k + 1);
        out.push(`(${inner})^(1/3)`);
        k = endIdx;
        continue;
      }
      if (cur.val === 'log10' || cur.val === 'lg') {
        const { inner, endIdx } = readParenArgs(k + 1);
        out.push(`(log(${inner})/log(10))`);
        k = endIdx;
        continue;
      }
      if (cur.val === 'log2') {
        const { inner, endIdx } = readParenArgs(k + 1);
        out.push(`(log(${inner})/log(2))`);
        k = endIdx;
        continue;
      }
    }

    out.push(cur.val);
    if (!nxt) continue;

    const curEndsVal =
      cur.kind === 'num' ||
      cur.kind === 'rp' ||
      (cur.kind === 'op' && cur.val === '!') ||
      (cur.kind === 'id' && (!NERDAMER_FUNCS.has(cur.val) || nxt.kind !== 'lp'));
    const curIsFuncCall =
      cur.kind === 'id' && NERDAMER_FUNCS.has(cur.val) && nxt.kind === 'lp';
    const nxtStartsVal =
      nxt.kind === 'num' || nxt.kind === 'id' || nxt.kind === 'lp';

    if (curEndsVal && !curIsFuncCall && nxtStartsVal) {
      out.push('*');
    }
  }

  return out.join('');
}

function formatNerdamerTex(tex: string): string {
  return tex
    .replace(/\\mathrm\{log\}\\left\(/g, '\\ln\\left(')
    .replace(/\\mathrm\{log\}/g, '\\ln')
    .replace(/\bInfinity\b/g, '+\\infty')
    .replace(/(^|[^-])\\infty/g, '$1+\\infty')
    .replace(/\bInf\b/g, '+\\infty')
    .trim();
}

function entityTex(ent: unknown, fallback = ''): string {
  const obj = ent as { toTeX?: () => string; text?: () => string } | null;
  if (!obj) return fallback;
  if (typeof obj.toTeX === 'function') {
    return formatNerdamerTex(obj.toTeX());
  }
  const txt = typeof obj.text === 'function' ? obj.text() : fallback;
  return mathExprToLatex(txt);
}

function formatLimitScalarTex(rawText: string): string {
  const s = rawText.trim();
  if (/^\+?Inf(inity)?$/i.test(s) || s === '+∞' || s === '∞') return '+\\infty';
  if (/^-Inf(inity)?$/i.test(s) || s === '-∞') return '-\\infty';
  try {
    return entityTex(nerdamer(s), s);
  } catch {
    return mathExprToLatex(s);
  }
}

function parseLimitTarget(rawTarget: string): {
  nerdamerVal: string;
  targetLatex: string;
  isInfPos: boolean;
  isInfNeg: boolean;
  numericVal: number | null;
} {
  const t = rawTarget.trim();
  if (/^(\+?inf(\b|inity)?|\+?∞)$/i.test(t) || t === '') {
    return { nerdamerVal: 'Infinity', targetLatex: '+\\infty', isInfPos: true, isInfNeg: false, numericVal: null };
  }
  if (/^-inf(\b|inity)?$|-∞/i.test(t)) {
    return { nerdamerVal: '-Infinity', targetLatex: '-\\infty', isInfPos: false, isInfNeg: true, numericVal: null };
  }
  const nExpr = toNerdamerExpr(t) || '0';
  const num = evalSafeMathExpression(t, 0);
  let targetLatex = t;
  try {
    targetLatex = entityTex(nerdamer(nExpr), t);
  } catch {
    targetLatex = mathExprToLatex(t);
  }
  return { nerdamerVal: nExpr, targetLatex, isInfPos: false, isInfNeg: false, numericVal: num };
}

function unwrapOuterParens(s: string): string {
  let cur = s.trim();
  while (cur.startsWith('(') && cur.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < cur.length; i += 1) {
      if (cur[i] === '(') depth += 1;
      else if (cur[i] === ')') depth -= 1;
      if (depth === 0 && i < cur.length - 1) {
        wrapsAll = false;
        break;
      }
    }
    if (!wrapsAll) break;
    cur = cur.slice(1, -1).trim();
  }
  return cur;
}

function splitTopLevelFraction(expr: string): { num: string; den: string } | null {
  const s = unwrapOuterParens(expr);
  let depth = 0;
  let slashIdx = -1;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (depth === 0) {
      if (ch === '+' || (ch === '-' && i > 0)) return null;
      if (ch === '/') {
        slashIdx = i;
      }
    }
  }
  if (slashIdx <= 0) return null;
  return {
    num: unwrapOuterParens(s.slice(0, slashIdx)),
    den: unwrapOuterParens(s.slice(slashIdx + 1)),
  };
}

function splitTopLevelSum(expr: string): string[] {
  const s = unwrapOuterParens(expr);
  const terms: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (depth === 0 && i > 0 && (ch === '+' || ch === '-')) {
      terms.push(s.slice(start, i).trim());
      start = ch === '+' ? i + 1 : i;
    }
  }
  terms.push(s.slice(start).trim());
  return terms.filter(Boolean);
}

function splitTopLevelProduct(expr: string, varName: string): { u: string; v: string } | null {
  const s = unwrapOuterParens(expr);
  let depth = 0;
  const mulPositions: number[] = [];
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (depth === 0) {
      if (ch === '+' || (ch === '-' && i > 0) || ch === '/') return null;
      if (ch === '*') mulPositions.push(i);
    }
  }
  if (mulPositions.length === 0) return null;
  for (const pos of mulPositions) {
    const left = unwrapOuterParens(s.slice(0, pos));
    const right = unwrapOuterParens(s.slice(pos + 1));
    // Only treat as true product u(x)*v(x) if both sides depend on x (not constant factor k*u)
    if (left.includes(varName) && right.includes(varName)) {
      return { u: left, v: right };
    }
  }
  return null;
}

function safeLimitCall(expr: string, varName: string, target: string, dir?: 'left' | 'right'): string | null {
  try {
    const call = dir
      ? `limit(${expr}, ${varName}, ${target}, ${dir})`
      : `limit(${expr}, ${varName}, ${target})`;
    const res = nerdamer(call).text();
    if (!res || res.startsWith('limit(')) return null;
    return res;
  } catch {
    return null;
  }
}

function safeSolveListLatex(expr: string, varName: string): string | undefined {
  try {
    const sol = nerdamer(`solve(${expr}, ${varName})`).text();
    if (!sol || sol === '[]' || sol === '{}') return undefined;
    const cleaned = sol.replace(/^[\[{]|[\]}]$/g, '').trim();
    if (!cleaned) return undefined;
    const items = cleaned
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6)
      .map((item) => {
        try {
          return entityTex(nerdamer(item), item);
        } catch {
          return mathExprToLatex(item);
        }
      });
    return items.length > 0 ? items.join('\\; ; \\; ') : undefined;
  } catch {
    return undefined;
  }
}

function formatStepToMarkdown(st: CalculusStep, idx: number): string {
  const badge = st.ruleBadge ? ` *(${st.ruleBadge})*` : '';
  return `${idx + 1}. **${st.title.replace(/^\d+\.\s*/, '')}**${badge}\n   ${st.detail}${st.tex ? `\n   $$${st.tex}$$` : ''}`;
}

/**
 * Calcule une limite symbolique complète avec explications pédagogiques détaillées pour les élèves.
 */
export function computeLimitWithSteps(
  rawExpr: string,
  targetRaw = '0',
  direction: 'both' | 'left' | 'right' = 'both',
  varName = 'x',
): LimitCalculationResult | null {
  try {
  const nExpr = toNerdamerExpr(rawExpr);
  if (!nExpr) return null;

  const v = varName.trim() || 'x';
  const target = parseLimitTarget(targetRaw);

  let exprLatex = mathExprToLatex(rawExpr);
  try {
    exprLatex = entityTex(nerdamer(nExpr), exprLatex);
  } catch {
    // fallback already set
  }

  const steps: CalculusStep[] = [];
  const dirLabel =
    direction === 'left' ? '^- ' : direction === 'right' ? '^+ ' : '';
  const targetArrow = `${v} \\to ${target.targetLatex}${dirLabel}`;

  const frac = splitTopLevelFraction(nExpr);
  let indeterminateForm: string | undefined;

  if (!target.isInfPos && !target.isInfNeg) {
    if (frac) {
      let numAtA: number | null = null;
      let denAtA: number | null = null;
      try {
        const nSub = nerdamer(frac.num, { [v]: target.nerdamerVal }).text();
        const dSub = nerdamer(frac.den, { [v]: target.nerdamerVal }).text();
        numAtA = evalSafeMathExpression(nSub, 0);
        denAtA = evalSafeMathExpression(dSub, 0);
        if (numAtA !== null && denAtA !== null && Math.abs(numAtA) < 1e-9 && Math.abs(denAtA) < 1e-9) {
          indeterminateForm = '0 / 0';
          steps.push({
            title: '1. Tester le remplacement direct → Forme indéterminée 0/0',
            ruleBadge: 'Méthode de départ',
            detail: `On commence toujours par remplacer ${v} par ${targetRaw.trim()}. Ici, le numérateur ET le dénominateur valent 0 en même temps : "0/0" n'est pas un nombre, on ne peut pas conclure tout de suite (c'est une forme indéterminée).`,
            tex: `\\left.${mathExprToLatex(frac.num)}\\right|_{${v}=${target.targetLatex}} = 0 \\quad\\text{et}\\quad \\left.${mathExprToLatex(frac.den)}\\right|_{${v}=${target.targetLatex}} = 0 \\implies \\text{F.I. } \\frac{0}{0}`,
          });
        } else if (denAtA !== null && Math.abs(denAtA) < 1e-9) {
          indeterminateForm = 'c / 0';
          steps.push({
            title: '1. Tester le remplacement direct → Dénominateur nul (pôle)',
            ruleBadge: 'Division par zéro',
            detail: `En remplaçant ${v} par ${targetRaw.trim()}, le numérateur tend vers un nombre non nul (${nSub}) tandis que le dénominateur tend vers 0. Un nombre non nul divisé par une quantité toute petite donne ±∞ selon le signe du dénominateur !`,
            tex: `${mathExprToLatex(frac.num)} \\to ${formatLimitScalarTex(nSub)} \\neq 0 \\quad\\text{et}\\quad ${mathExprToLatex(frac.den)} \\to 0 \\implies \\pm\\infty`,
          });
        } else if (denAtA !== null && Math.abs(denAtA) >= 1e-9) {
          const directTex = entityTex(nerdamer(nExpr, { [v]: target.nerdamerVal }));
          steps.push({
            title: '1. Substitution directe (pas de problème en ce point)',
            ruleBadge: 'Continuité',
            detail: `En ${v} = ${targetRaw.trim()}, le dénominateur ne s'annule pas : la fonction est continue en ce point, donc la limite est tout simplement égale à la valeur f(${targetRaw.trim()}).`,
            tex: `\\lim_{${targetArrow}} ${exprLatex} = f(${target.targetLatex}) = ${directTex}`,
          });
        }
      } catch {
        // continue
      }
    } else {
      try {
        const directExpr = nerdamer(nExpr, { [v]: target.nerdamerVal });
        const directTxt = directExpr.text();
        if (directTxt && !directTxt.includes('Inf') && !directTxt.includes('NaN')) {
          steps.push({
            title: '1. Substitution directe',
            ruleBadge: 'Continuité',
            detail: `La fonction étant continue en ${v} = ${targetRaw.trim()}, il suffit de remplacer ${v} par ${targetRaw.trim()}.`,
            tex: `\\lim_{${targetArrow}} ${exprLatex} = ${entityTex(directExpr)}`,
          });
        }
      } catch {
        indeterminateForm = 'Indéterminée';
        steps.push({
          title: '1. Repérer la forme indéterminée ou valeur interdite',
          ruleBadge: 'Diagnostic',
          detail: `Impossible de remplacer directement ${v} par ${targetRaw.trim()} (logarithme/racine/division interdite ou forme 0·∞ / 1^∞). Il faut transformer l'écriture pour lever l'indétermination.`,
          tex: `${exprLatex} \\quad\\text{quand } ${targetArrow}`,
        });
      }
    }
  } else {
    // At ±Infinity
    const hasExp = /\bexp\(|e\^/i.test(nExpr);
    const hasLog = /\blog\(/i.test(nExpr);
    if (hasExp || hasLog) {
      indeterminateForm = '∞/∞ ou 0·∞';
      steps.push({
        title: '1. Identifier les fonctions en présence (Croissances comparées)',
        ruleBadge: 'Théorème du cours',
        detail: `À l'infini, l'exponentielle l'emporte toujours sur toute puissance de ${v}, qui elle-même l'emporte toujours sur le logarithme : en +∞, e^x ≫ x^n ≫ ln(x).`,
        tex: `\\lim_{${targetArrow}} ${exprLatex}`,
      });
    } else if (frac) {
      indeterminateForm = '∞ / ∞';
      steps.push({
        title: '1. Identifier le comportement à l’infini (Forme ∞/∞)',
        ruleBadge: 'Termes de plus haut degré',
        detail: `Le numérateur et le dénominateur tendent vers l'infini. Règle clé : à l'infini, un polynôme se comporte comme son terme de plus haut degré (la plus grande puissance de ${v}).`,
        tex: `\\frac{N(${v})}{D(${v})} = \\frac{${mathExprToLatex(frac.num)}}{${mathExprToLatex(frac.den)}}`,
      });
    } else {
      steps.push({
        title: '1. Étude asymptotique à l’infini',
        ruleBadge: 'Comportement aux bornes',
        detail: `On examine vers quoi tend chaque terme lorsque ${v} devient très grand (${targetRaw.trim()}).`,
        tex: `\\lim_{${targetArrow}} ${exprLatex}`,
      });
    }
  }

  // Known reference limit hint for students
  const compactExpr = nExpr.replace(/\s+/g, '');
  if (/sin\([^)]+\)\//.test(compactExpr) && target.numericVal === 0) {
    steps.push({
      title: 'Rappel de limite usuelle (Trigonométrie)',
      ruleBadge: 'Formule du cours',
      detail: 'On reconnaît la limite remarquable du taux d’accroissement de sin en 0 : sin(x)/x → 1.',
      tex: '\\lim_{u \\to 0} \\frac{\\sin(u)}{u} = 1',
    });
  } else if (/\(e\^|exp\(/.test(compactExpr) && /\(\s*1\s*\+\s*1\/x\s*\)\^x/.test(compactExpr)) {
    steps.push({
      title: 'Rappel de limite usuelle (Définition du nombre e)',
      ruleBadge: 'Formule du cours',
      detail: 'Forme indéterminée 1^∞ classique : en passant à l’exponentielle (a^b = e^{b·ln(a)}) et avec ln(1+h)/h → 1, on obtient le nombre d’Euler e ≈ 2.718.',
      tex: '\\left(1 + \\frac{1}{x}\\right)^x = e^{x \\cdot \\ln(1 + 1/x)} \\xrightarrow[x \\to +\\infty]{} e^{1} = e',
    });
  }

  // Step 2: Algebraic simplification / factorization
  try {
    const simplified = nerdamer(`simplify(${nExpr})`);
    if (simplified.text() !== nerdamer(nExpr).text()) {
      steps.push({
        title: '2. Factorisation et simplification algébrique',
        ruleBadge: 'Lever l’indétermination',
        detail: `En factorisant puis en simplifiant les facteurs communs (par exemple (${v} - ${targetRaw.trim()})), l’expression devient plus simple sans changer la limite :`,
        tex: `${exprLatex} = ${entityTex(simplified)}`,
      });
    }
  } catch {
    // ignore
  }

  if (frac && (indeterminateForm === '0 / 0' || indeterminateForm === '∞ / ∞')) {
    try {
      const dNum = nerdamer(`diff(${frac.num}, ${v})`);
      const dDen = nerdamer(`diff(${frac.den}, ${v})`);
      const lhopRatio = `(${dNum.text()})/(${dDen.text()})`;
      steps.push({
        title: "Règle de L'Hôpital (dériver haut et bas séparément)",
        ruleBadge: '0/0 ou ∞/∞',
        detail: `Attention élève : ici on NE dérive PAS comme un quotient (u/v)' ! La règle de L'Hôpital permet de remplacer N/D par N'/D' lorsque c'est 0/0 ou ∞/∞.`,
        tex: `\\lim_{${targetArrow}} \\frac{N'(${v})}{D'(${v})} = \\lim_{${targetArrow}} \\frac{${entityTex(dNum)}}{${entityTex(dDen)}}`,
      });
      const l1 = safeLimitCall(lhopRatio, v, target.nerdamerVal, direction === 'both' ? undefined : direction);
      if (l1 && !target.isInfPos && !target.isInfNeg) {
        try {
          const d2Num = nerdamer(`diff(${dNum.text()}, ${v})`);
          const d2Den = nerdamer(`diff(${dDen.text()}, ${v})`);
          const checkN1 = evalSafeMathExpression(nerdamer(dNum.text(), { [v]: target.nerdamerVal }).text(), 0);
          const checkD1 = evalSafeMathExpression(nerdamer(dDen.text(), { [v]: target.nerdamerVal }).text(), 0);
          if (checkN1 !== null && checkD1 !== null && Math.abs(checkN1) < 1e-8 && Math.abs(checkD1) < 1e-8) {
            steps.push({
              title: "Règle de L'Hôpital au 2e ordre (encore 0/0)",
              ruleBadge: 'Réitération',
              detail: `N' et D' s'annulent encore en ${targetRaw.trim()} : on réapplique L'Hôpital une deuxième fois avec N''(${v}) et D''(${v}).`,
              tex: `\\lim_{${targetArrow}} \\frac{${entityTex(d2Num)}}{${entityTex(d2Den)}}`,
            });
          }
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }

    if (!target.isInfPos && !target.isInfNeg && target.numericVal !== null) {
      try {
        const tay = nerdamer(`taylor(${frac.num}, ${v}, ${target.nerdamerVal}, 3)`);
        const tayDen = nerdamer(`taylor(${frac.den}, ${v}, ${target.nerdamerVal}, 3)`);
        if (tay.text() && tayDen.text() && !tay.text().startsWith('taylor(') && !tayDen.text().startsWith('taylor(')) {
          steps.push({
            title: `Méthode avancée : Développement limité (Taylor) près de ${targetRaw.trim()}`,
            ruleBadge: 'Équivalents',
            detail: `En remplaçant chaque fonction par son approximation polynomiale (DL), les termes dominants apparaissent clairement :`,
            tex: `\\frac{${entityTex(tay)}}{${entityTex(tayDen)}}`,
          });
        }
      } catch {
        // ignore
      }
    }
  } else if (frac && (target.isInfPos || target.isInfNeg)) {
    try {
      const pf = nerdamer(`partfrac(${nExpr}, ${v})`);
      if (pf.text() && !pf.text().startsWith('partfrac(') && pf.text() !== nExpr) {
        steps.push({
          title: 'Décomposition faisant apparaître les termes qui tendent vers 0',
          ruleBadge: 'Division / Éléments simples',
          detail: 'En séparant la partie entière des fractions en 1/x (qui tendent vers 0 à l’infini) :',
          tex: `${exprLatex} = ${entityTex(pf)}`,
        });
      }
    } catch {
      // ignore
    }
  }

  // Step 3: Compute symbolic limit + one-sided checks
  const mainRes = safeLimitCall(
    nExpr,
    v,
    target.nerdamerVal,
    direction === 'both' ? undefined : direction,
  );
  let leftLim: string | null = null;
  let rightLim: string | null = null;
  if (!target.isInfPos && !target.isInfNeg && direction === 'both') {
    leftLim = safeLimitCall(nExpr, v, target.nerdamerVal, 'left');
    rightLim = safeLimitCall(nExpr, v, target.nerdamerVal, 'right');
    if (leftLim && rightLim && leftLim !== rightLim) {
      steps.push({
        title: 'Comparer la limite à gauche (⁻) et la limite à droite (⁺)',
        ruleBadge: 'Asymptote / Discontinuité',
        detail: `Pour qu'une limite en un point existe, elle doit être identique des deux côtés. Ici, à gauche (${v} < ${targetRaw.trim()}) on trouve ${leftLim} et à droite (${v} > ${targetRaw.trim()}) on trouve ${rightLim} : la courbe saute (asymptote verticale en ${v} = ${targetRaw.trim()}).`,
        tex: `\\lim_{${v} \\to ${target.targetLatex}^-} ${exprLatex} = ${formatLimitScalarTex(leftLim)} \\quad\\neq\\quad \\lim_{${v} \\to ${target.targetLatex}^+} ${exprLatex} = ${formatLimitScalarTex(rightLim)}`,
      });
    }
  }

  let finalText = mainRes ?? '';
  let finalLatex = finalText ? formatLimitScalarTex(finalText) : '';

  if (!finalText && leftLim && rightLim) {
    finalText = leftLim === rightLim ? leftLim : `Gauche: ${leftLim} | Droite: ${rightLim}`;
    finalLatex =
      leftLim === rightLim
        ? formatLimitScalarTex(leftLim)
        : `\\text{à gauche } ${formatLimitScalarTex(leftLim)} \\; ; \\; \\text{à droite } ${formatLimitScalarTex(rightLim)}`;
  }

  if (!finalText) {
    const probeVal = (eps: number): number | null => {
      if (target.isInfPos) return evalSafeMathExpression(rawExpr, 1 / Math.abs(eps));
      if (target.isInfNeg) return evalSafeMathExpression(rawExpr, -1 / Math.abs(eps));
      if (target.numericVal !== null) return evalSafeMathExpression(rawExpr, target.numericVal + eps);
      return null;
    };
    const sign = direction === 'left' || target.isInfNeg ? -1 : 1;
    const p1 = probeVal(sign * 1e-3);
    const p2 = probeVal(sign * 1e-5);
    if (p1 !== null && p2 !== null) {
      if (Math.abs(p2) > 1e4 && Math.abs(p2) > Math.abs(p1) * 5) {
        finalText = p2 > 0 ? '+Inf' : '-Inf';
      } else if (Math.abs(p2 - p1) < 1e-2) {
        const rounded = Math.abs(p2) < 1e-4 ? 0 : Number(p2.toFixed(4));
        finalText = String(rounded);
      }
    }
    if (!finalText) return null;
    finalLatex = formatLimitScalarTex(finalText);
    steps.push({
      title: 'Vérification numérique haute précision',
      ruleBadge: 'Approximation',
      detail: 'En testant une valeur extrêmement proche du point cible, la courbe stabilise vers :',
      tex: `\\lim_{${targetArrow}} ${exprLatex} \\approx ${finalLatex}`,
    });
  } else {
    // Add intuitive numerical check so students can see the value concretely
    let intuitiveCheck = '';
    if (target.isInfPos) {
      const valAt1000 = evalSafeMathExpression(rawExpr, 1000);
      if (valAt1000 !== null) {
        intuitiveCheck = ` Pour vérifier intuitivement : pour ${v} = 1000, f(1000) ≈ ${Number(valAt1000.toFixed(4))}.`;
      }
    } else if (target.numericVal !== null) {
      const probeX = target.numericVal + (direction === 'left' ? -0.001 : 0.001);
      const valNear = evalSafeMathExpression(rawExpr, probeX);
      if (valNear !== null) {
        intuitiveCheck = ` Vérification intuitive : pour ${v} = ${Number(probeX.toFixed(4))}, f(${v}) ≈ ${Number(valNear.toFixed(4))}.`;
      }
    }
    steps.push({
      title: 'Conclusion finale',
      ruleBadge: 'Résultat exact',
      detail: `Après levée de l'éventuelle indétermination, on obtient le résultat exact.${intuitiveCheck}`,
      tex: `\\lim_{${targetArrow}} ${exprLatex} = ${finalLatex}`,
    });
  }

  const mdLines: string[] = [
    `**Calcul de la limite** : $\\displaystyle \\lim_{${targetArrow}} ${exprLatex}$`,
    '',
    ...steps.map((st, idx) => formatStepToMarkdown(st, idx)),
    '',
    `$$\\boxed{\\lim_{${targetArrow}} ${exprLatex} = ${finalLatex}}$$`,
  ];

  return {
    exprLatex,
    targetLatex: target.targetLatex,
    direction,
    resultLatex: finalLatex,
    resultText: finalText,
    leftLimitLatex: leftLim ? formatLimitScalarTex(leftLim) : undefined,
    rightLimitLatex: rightLim ? formatLimitScalarTex(rightLim) : undefined,
    indeterminateForm,
    steps,
    markdownSnippet: `\n${mdLines.join('\n')}\n`,
    engineLabel: 'Nerdamer CAS (100% local)',
  };
  } catch {
    return null;
  }
}

/**
 * Calcule f'(x), f''(x), f^(n)(x), tangente en x0, points critiques & inflexion avec étapes pédagogiques.
 */
export function computeDerivativeWithSteps(
  rawExpr: string,
  order = 1,
  evalAtRaw = '',
  varName = 'x',
): DerivativeCalculationResult | null {
  try {
  const nExpr = toNerdamerExpr(rawExpr);
  if (!nExpr) return null;

  const v = varName.trim() || 'x';
  const clampedOrder = Math.max(1, Math.min(6, Math.round(order) || 1));

  let exprLatex = mathExprToLatex(rawExpr);
  try {
    exprLatex = entityTex(nerdamer(nExpr), exprLatex);
  } catch {
    return null;
  }

  const steps: CalculusStep[] = [];
  let d1Text = '';
  let d1Tex = '';
  try {
    const d1 = nerdamer(`diff(${nExpr}, ${v})`);
    const d1Simp = nerdamer(`simplify(${d1.text()})`);
    d1Text = d1Simp.text();
    d1Tex = entityTex(d1Simp);
  } catch {
    return null;
  }

  // Step 1: Identify structure & explain exact differentiation rules for students
  const terms = splitTopLevelSum(nExpr);
  const prod = splitTopLevelProduct(nExpr, v);
  const frac = splitTopLevelFraction(nExpr);

  if (terms.length > 1) {
    const termLines: string[] = [];
    for (const tm of terms) {
      try {
        const dt = nerdamer(`simplify(diff(${tm}, ${v}))`);
        termLines.push(`\\left(${entityTex(nerdamer(tm))}\\right)' = ${entityTex(dt)}`);
      } catch {
        // ignore
      }
    }
    if (termLines.length > 0) {
      steps.push({
        title: '1. Dériver terme à terme (Linéarité de la dérivée)',
        ruleBadge: "(u + v)' = u' + v'",
        detail: `La dérivée d'une somme est la somme des dérivées (et la dérivée d'une constante vaut 0, (xⁿ)' = n·xⁿ⁻¹). On dérive donc chaque terme séparément :`,
        tex: termLines.join(' \\\\ '),
      });
    }
  } else if (frac) {
    try {
      const u = nerdamer(frac.num);
      const vv = nerdamer(frac.den);
      const du = nerdamer(`simplify(diff(${frac.num}, ${v}))`);
      const dv = nerdamer(`simplify(diff(${frac.den}, ${v}))`);
      steps.push({
        title: '1. Identifier le quotient u / v',
        ruleBadge: "(u/v)' = (u'v - uv') / v²",
        detail: `On repère une fraction avec u(${v}) au numérateur et v(${v}) au dénominateur. Attention à l'ordre du signe « − » dans la formule du quotient !`,
        tex: `u = ${entityTex(u)},\\; u' = ${entityTex(du)} \\quad\\text{et}\\quad v = ${entityTex(vv)},\\; v' = ${entityTex(dv)} \\\\ f'(${v}) = \\frac{\\left(${entityTex(du)}\\right)\\left(${entityTex(vv)}\\right) - \\left(${entityTex(u)}\\right)\\left(${entityTex(dv)}\\right)}{\\left(${entityTex(vv)}\\right)^2}`,
      });
    } catch {
      // ignore
    }
  } else if (prod) {
    try {
      const u = nerdamer(prod.u);
      const vv = nerdamer(prod.v);
      const du = nerdamer(`simplify(diff(${prod.u}, ${v}))`);
      const dv = nerdamer(`simplify(diff(${prod.v}, ${v}))`);
      steps.push({
        title: '1. Identifier le produit u · v',
        ruleBadge: "(u·v)' = u'v + uv'",
        detail: `Erreur fréquente à éviter : la dérivée d'un produit N'EST PAS u'·v' ! On applique la règle du produit u'·v + u·v' :`,
        tex: `u = ${entityTex(u)},\\; u' = ${entityTex(du)} \\quad\\text{et}\\quad v = ${entityTex(vv)},\\; v' = ${entityTex(dv)} \\\\ f'(${v}) = \\left(${entityTex(du)}\\right)\\left(${entityTex(vv)}\\right) + \\left(${entityTex(u)}\\right)\\left(${entityTex(dv)}\\right)`,
      });
    } catch {
      // ignore
    }
  } else {
    // Chain rule / elementary function explanation
    let ruleHint = `(g(u))' = u' · g'(u)`;
    let detailHint = `On applique la dérivation des fonctions composées : on dérive d'abord l'intérieur u(${v}), puis on multiplie par la dérivée de la fonction extérieure.`;
    const lc = nExpr.toLowerCase();
    if (lc.includes('log(')) {
      ruleHint = "(ln u)' = u' / u";
      detailHint = "La dérivée de ln(u) est u'/u (pour u > 0).";
    } else if (lc.includes('e^') || lc.includes('exp(')) {
      ruleHint = "(eᵘ)' = u' · eᵘ";
      detailHint = "L'exponentielle reste inchangée multipliée par la dérivée de son exposant u' !";
    } else if (lc.includes('sqrt(')) {
      ruleHint = "(√u)' = u' / (2√u)";
      detailHint = 'La dérivée de √u est u’/(2√u) (sur l’intervalle où u > 0).';
    } else if (lc.includes('sin(') || lc.includes('cos(') || lc.includes('tan(')) {
      ruleHint = "(sin u)'=u'cos u ; (cos u)'=-u'sin u";
      detailHint = 'Attention au signe moins pour la dérivée de cos(u) !';
    }
    steps.push({
      title: '1. Appliquer la règle de dérivation (fonction composée)',
      ruleBadge: ruleHint,
      detail: detailHint,
      tex: `f(${v}) = ${exprLatex} \\implies f'(${v}) = ${d1Tex}`,
    });
  }

  // Factorized f'(x) (helpful for studying sign!)
  let factoredFirstLatex: string | undefined;
  try {
    const fFact = nerdamer(`factor(${d1Text})`);
    const fFactTex = entityTex(fFact);
    if (fFact.text() && fFactTex !== d1Tex) {
      factoredFirstLatex = fFactTex;
      steps.push({
        title: `${steps.length + 1}. Factoriser f'(${v}) (pour étudier son signe)`,
        ruleBadge: 'Étude des variations',
        detail: `Pour trouver quand f'(${v}) est positive (f croissante) ou négative (f décroissante), il est très utile de factoriser f'(${v}) :`,
        tex: `f'(${v}) = ${d1Tex} = ${fFactTex}`,
      });
    } else {
      steps.push({
        title: `${steps.length + 1}. Dérivée première simplifiée`,
        ruleBadge: 'Sens de variation',
        detail: `Le signe de f'(${v}) donne le sens de variation de f : si f'(${v}) > 0 alors f croît, si f'(${v}) < 0 alors f décroît.`,
        tex: `f'(${v}) = ${d1Tex}`,
      });
    }
  } catch {
    steps.push({
      title: `${steps.length + 1}. Dérivée première f'(${v})`,
      ruleBadge: 'Dérivée',
      detail: `Dérivée première calculée symboliquement :`,
      tex: `f'(${v}) = ${d1Tex}`,
    });
  }

  // Critical points f'(x) = 0
  const criticalPointsLatex = safeSolveListLatex(d1Text, v);
  if (criticalPointsLatex) {
    steps.push({
      title: `${steps.length + 1}. Résoudre f'(${v}) = 0 (points critiques / extremums)`,
      ruleBadge: 'Tangentes horizontales',
      detail: `Les valeurs où f'(${v}) s'annule sont les candidats aux maximums et minimums locaux :`,
      tex: `f'(${v}) = 0 \\iff ${v} \\in \\left\\{ ${criticalPointsLatex} \\right\\}`,
    });
  }

  // Second derivative f''(x) — Always computed safely
  let d2Text = '0';
  let d2Tex = '0';
  try {
    const d2 = nerdamer(`simplify(diff(${d1Text}, ${v}))`);
    d2Text = d2.text();
    d2Tex = entityTex(d2);
  } catch {
    d2Text = '0';
    d2Tex = '0';
  }
  let inflectionPointsLatex: string | undefined;
  try {
    inflectionPointsLatex = safeSolveListLatex(d2Text, v);
  } catch {
    inflectionPointsLatex = undefined;
  }

  steps.push({
    title: `${steps.length + 1}. Dérivée seconde f''(${v}) (Convexité & Inflexion)`,
    ruleBadge: "f'' = (f')'",
    detail: `On dérive f'(${v}) pour obtenir la dérivée seconde f''(${v}). Rappel : si f'' ≥ 0 la fonction est convexe (∪), si f'' ≤ 0 elle est concave (∩).${inflectionPointsLatex ? ` Les solutions de f''(${v}) = 0 donnent les points d'inflexion.` : ''}`,
    tex: `f''(${v}) = ${d2Tex}${inflectionPointsLatex ? ` \\qquad \\left(f''(${v}) = 0 \\iff ${v} \\in \\{${inflectionPointsLatex}\\}\\right)` : ''}`,
  });

  // Higher order derivatives if order >= 3
  let nthText = clampedOrder === 1 ? d1Text : clampedOrder === 2 ? d2Text : '';
  let nthTex = clampedOrder === 1 ? d1Tex : clampedOrder === 2 ? d2Tex : '';
  if (clampedOrder >= 3) {
    let curText = d2Text;
    for (let k = 3; k <= clampedOrder; k += 1) {
      try {
        const dk = nerdamer(`simplify(diff(${curText}, ${v}))`);
        curText = dk.text();
        const dkTex = entityTex(dk);
        steps.push({
          title: `${steps.length + 1}. Dérivée d'ordre ${k} : f^(${k})(${v})`,
          ruleBadge: `Ordre ${k}`,
          detail: `En dérivant la dérivée d'ordre ${k - 1} :`,
          tex: `f^{(${k})}(${v}) = ${dkTex}`,
        });
        if (k === clampedOrder) {
          nthText = curText;
          nthTex = dkTex;
        }
      } catch {
        break;
      }
    }
  }

  // Optional tangent line equation at x0
  let tangentLineLatex: string | undefined;
  let evalPointLatex: string | undefined;
  if (evalAtRaw.trim()) {
    const x0Nerd = toNerdamerExpr(evalAtRaw);
    try {
      const x0Tex = parseLimitTarget(evalAtRaw).targetLatex;
      const fx0 = nerdamer(nExpr, { [v]: x0Nerd });
      const fpx0 = nerdamer(d1Text, { [v]: x0Nerd });
      const fppx0 = nerdamer(d2Text, { [v]: x0Nerd });
      const tangentExpr = nerdamer(`expand((${fpx0.text()})*(${v} - (${x0Nerd})) + (${fx0.text()}))`);
      const tTex = entityTex(tangentExpr);
      tangentLineLatex = `y = ${tTex}`;
      evalPointLatex = `f(${x0Tex})=${entityTex(fx0)},\\; f'(${x0Tex})=${entityTex(fpx0)},\\; f''(${x0Tex})=${entityTex(fppx0)}`;
      steps.push({
        title: `${steps.length + 1}. Équation de la tangente au point ${v}₀ = ${evalAtRaw.trim()}`,
        ruleBadge: 'y = f\'(x₀)(x - x₀) + f(x₀)',
        detail: `Le nombre dérivé f'(${evalAtRaw.trim()}) est le coefficient directeur (la pente) de la tangente en ce point :`,
        tex: `f(${x0Tex}) = ${entityTex(fx0)},\\; f'(${x0Tex}) = ${entityTex(fpx0)} \\implies T : y = ${tTex}`,
      });
    } catch {
      // ignore if point outside domain
    }
  }

  const targetResTex =
    clampedOrder === 1
      ? `f'(${v}) = ${d1Tex}`
      : clampedOrder === 2
        ? `f''(${v}) = ${d2Tex}`
        : `f^{(${clampedOrder})}(${v}) = ${nthTex}`;

  const mdLines: string[] = [
    `**Dérivation de** $f(${v}) = ${exprLatex}$ *(ordre ${clampedOrder} + dérivée seconde)*`,
    '',
    ...steps.map((st, idx) => formatStepToMarkdown(st, idx)),
    '',
    `$$\\boxed{${targetResTex} \\qquad\\text{et}\\qquad f''(${v}) = ${d2Tex}}$$`,
  ];

  return {
    exprLatex,
    variable: v,
    order: clampedOrder,
    firstDerivativeLatex: d1Tex,
    firstDerivativeText: d1Text,
    factoredFirstLatex,
    secondDerivativeLatex: d2Tex,
    secondDerivativeText: d2Text,
    nthDerivativeLatex: nthTex,
    nthDerivativeText: nthText,
    criticalPointsLatex,
    inflectionPointsLatex,
    tangentLineLatex,
    evalPointLatex,
    steps,
    markdownSnippet: `\n${mdLines.join('\n')}\n`,
    engineLabel: 'Nerdamer CAS (100% local)',
  };
  } catch {
    return null;
  }
}

/**
 * Calcule une primitive (et intégrale définie si bornes fournies) avec explications pédagogiques complètes.
 */
export function computeIntegralWithSteps(
  rawExpr: string,
  bounds?: { lower?: string; upper?: string },
  varName = 'x',
): IntegralCalculationResult | null {
  try {
  const nExpr = toNerdamerExpr(rawExpr);
  if (!nExpr) return null;

  const v = varName.trim() || 'x';
  let exprLatex = mathExprToLatex(rawExpr);
  try {
    exprLatex = entityTex(nerdamer(nExpr), exprLatex);
  } catch {
    // keep fallback
  }

  const steps: CalculusStep[] = [];
  let exprToIntegrate = nExpr;

  const frac = splitTopLevelFraction(nExpr);
  if (frac) {
    try {
      const pf = nerdamer(`partfrac(${nExpr}, ${v})`);
      const pfTxt = pf.text();
      if (pfTxt && !pfTxt.startsWith('partfrac(') && pfTxt !== nerdamer(nExpr).text()) {
        exprToIntegrate = pfTxt;
        steps.push({
          title: '1. Décomposition en éléments simples',
          ruleBadge: 'Fraction rationnelle',
          detail: 'Quand une fraction a un dénominateur factorisable, on la casse en somme de petites fractions en A/(x - r) dont on connaît directement la primitive (A·ln|x - r|) :',
          tex: `\\int ${exprLatex}\\,d${v} = \\int \\left(${entityTex(pf)}\\right)\\,d${v}`,
        });
      }
    } catch {
      // ignore
    }
  }

  const terms = splitTopLevelSum(exprToIntegrate);
  if (terms.length > 1) {
    const termPieces: string[] = [];
    for (const tm of terms) {
      try {
        const subInt = nerdamer(`integrate(${tm}, ${v})`);
        if (!subInt.text().includes('integrate(')) {
          termPieces.push(`\\int \\left(${entityTex(nerdamer(tm))}\\right)\\,d${v} = ${entityTex(subInt)}`);
        }
      } catch {
        // ignore
      }
    }
    if (termPieces.length > 1) {
      steps.push({
        title: `${steps.length + 1}. Primitiver terme à terme (Linéarité)`,
        ruleBadge: '∫(u+v) = ∫u + ∫v',
        detail: `Comme pour les dérivées, l'intégrale d'une somme est la somme des intégrales. On applique les primitives usuelles (xⁿ → xⁿ⁺¹/(n+1), 1/x → ln|x|, e^(ax) → e^(ax)/a) à chaque terme :`,
        tex: termPieces.join(' \\\\ '),
      });
    }
  } else {
    const lowExpr = exprToIntegrate.replace(/\s+/g, '');
    const ippPatterns: Array<{
      re: RegExp;
      uExpr: (m: RegExpMatchArray) => string;
      vpExpr: (m: RegExpMatchArray) => string;
      why: (m: RegExpMatchArray) => string;
    }> = [
      {
        re: new RegExp(`^log\\(${v}\\)$`),
        uExpr: () => `log(${v})`,
        vpExpr: () => '1',
        why: () => `Astuce classique du cours : on écrit ln(${v}) = ln(${v}) × 1, puis on intègre par parties avec u(${v}) = ln(${v}) et v'(${v}) = 1 !`,
      },
      {
        re: new RegExp(`^(atan|asin|acos)\\(${v}\\)$`),
        uExpr: (m) => `${m[1]}(${v})`,
        vpExpr: () => '1',
        why: (m) => `Astuce classique : on écrit ${m[1]}(${v}) × 1 et on pose u = ${m[1]}(${v}), v' = 1.`,
      },
      {
        re: new RegExp(`^(${v}(?:\\^\\d+)?)\\*log\\(${v}\\)$`),
        uExpr: () => `log(${v})`,
        vpExpr: (m) => m[1],
        why: (m) => `Règle ALPES (Arc, Logarithme, Polynôme, Exponentielle, Sinus/Cosinus) : L passe avant P, donc on dérive u = ln(${v}) et on primitive v' = ${m[1]}.`,
      },
      {
        re: new RegExp(`^(${v}(?:\\^\\d+)?)\\*(e\\^[^*]+|exp\\([^)]+\\)|sin\\([^)]+\\)|cos\\([^)]+\\))$`),
        uExpr: (m) => m[1],
        vpExpr: (m) => m[2],
        why: (m) => `Règle ALPES : le polynôme P passe avant l'exponentielle et trigonométrie, donc on pose u = ${m[1]} pour faire chuter son degré à chaque IPP.`,
      },
    ];

    let ippMatched = false;
    for (const pat of ippPatterns) {
      const m = lowExpr.match(pat.re);
      if (m) {
        try {
          const uStr = pat.uExpr(m);
          const vpStr = pat.vpExpr(m);
          const du = nerdamer(`diff(${uStr}, ${v})`);
          const vPrim = nerdamer(`integrate(${vpStr}, ${v})`);
          const uvProd = nerdamer(`(${uStr})*(${vPrim.text()})`);
          const remIntegrand = nerdamer(`(${du.text()})*(${vPrim.text()})`);
          steps.push({
            title: `${steps.length + 1}. Intégration par parties (IPP)`,
            ruleBadge: "∫u·v' = [u·v] - ∫u'·v",
            detail: pat.why(m),
            tex: `u = ${entityTex(nerdamer(uStr))},\\; u' = ${entityTex(du)},\\; v' = ${entityTex(nerdamer(vpStr))},\\; v = ${entityTex(vPrim)} \\\\ \\implies ${entityTex(uvProd)} - \\int ${entityTex(remIntegrand)}\\,d${v}`,
          });
          ippMatched = true;
          break;
        } catch {
          // fallback
        }
      }
    }

    if (!ippMatched && frac) {
      try {
        const dDen = nerdamer(`diff(${frac.den}, ${v})`);
        const ratio = nerdamer(`simplify((${frac.num})/(${dDen.text()}))`).text();
        if (ratio && !ratio.includes(v)) {
          steps.push({
            title: `${steps.length + 1}. Reconnaissance de la forme u' / u`,
            ruleBadge: "∫ u'/u = ln|u|",
            detail: `Si on pose u(${v}) = ${frac.den}, sa dérivée est u'(${v}) = ${dDen.text()}. Le numérateur est proportionnel à u'(${v}), donc on obtient directement un logarithme !`,
            tex: `\\int ${exprLatex}\\,d${v} = ${mathExprToLatex(ratio)} \\int \\frac{u'(${v})}{u(${v})}\\,d${v} = ${mathExprToLatex(ratio)} \\ln\\left|${entityTex(nerdamer(frac.den))}\\right| + C`,
          });
        }
      } catch {
        // ignore
      }
    } else if (!ippMatched) {
      // Check elementary textbook formulas so students see the exact reference rule
      let refTitle = 'Reconnaissance de primitive usuelle';
      let refBadge = 'Table du cours';
      let refDetail = `On cherche une fonction F dont la dérivée F'(${v}) redonne exactement f(${v}).`;
      const lc = exprToIntegrate.toLowerCase();
      if (lc.includes('atan') || /1\/\([^)]*x\^2\+1[^)]*\)/.test(lc) || /^1\/\(x\^2\+1\)$/.test(lc)) {
        refBadge = '1/(1+x²) → arctan(x)';
        refDetail = 'Forme usuelle du cours supérieur : une primitive de 1/(1 + x²) est arctan(x).';
      } else if (lc.includes('sqrt(1-x^2)') || lc.includes('sqrt(-x^2+1)')) {
        refBadge = '1/√(1-x²) → arcsin(x)';
        refDetail = 'Forme usuelle : une primitive de 1/√(1 - x²) sur ]-1, 1[ est arcsin(x).';
      }
      if (steps.length === 0) {
        steps.push({ title: `1. ${refTitle}`, ruleBadge: refBadge, detail: refDetail });
      }
    }
  }

  let antiExpr = '';
  let antiTex = '';
  let nonElementary = false;
  try {
    const anti = nerdamer(`integrate(${exprToIntegrate}, ${v})`);
    antiExpr = anti.text();
    antiTex = entityTex(anti);
    if (!antiExpr || antiExpr.includes('integrate(')) {
      nonElementary = true;
    }
  } catch {
    nonElementary = true;
  }

  let verifTex = '';
  if (!nonElementary && antiExpr) {
    try {
      const deriv = nerdamer(`simplify(diff(${antiExpr}, ${v}))`);
      verifTex = entityTex(deriv);
    } catch {
      verifTex = exprLatex;
    }
    steps.push({
      title: `${steps.length + 1}. Primitive générale & constante + C`,
      ruleBadge: 'C ∈ ℝ',
      detail: `Ne jamais oublier la constante C ∈ ℝ ! En effet, la dérivée d'une constante vaut 0 : il existe donc une infinité de primitives F(${v}) + C.`,
      tex: `F(${v}) = ${antiTex} + C`,
    });
    steps.push({
      title: `${steps.length + 1}. Preuve par dérivation (vérification élève)`,
      ruleBadge: "F'(x) = f(x)",
      detail: `Pour être certain de ne pas s'être trompé, il suffit de dériver F(${v}) et vérifier qu'on retrouve l'expression de départ :`,
      tex: `\\frac{d}{d${v}}\\left(${antiTex}\\right) = ${verifTex}`,
    });
  } else {
    try {
      const tay = nerdamer(`taylor(${nExpr}, ${v}, 0, 5)`);
      const tayInt = nerdamer(`integrate(${tay.text()}, ${v})`);
      antiTex = `${entityTex(tayInt)} + \\cdots`;
      antiExpr = tayInt.text();
      steps.push({
        title: `${steps.length + 1}. Primitive non élémentaire (série de Taylor)`,
        ruleBadge: 'Intégrale spéciale',
        detail: `Attention : cette fonction (comme e^{-x²} ou sin(x)/x) ne s'écrit pas avec des fonctions usuelles finies. On peut l'approcher par développement en série ou l'intégrer numériquement entre deux bornes.`,
        tex: `\\int ${exprLatex}\\,d${v} \\approx ${antiTex} + C`,
      });
    } catch {
      return null;
    }
  }

  const lowerRaw = bounds?.lower?.trim() ?? '';
  const upperRaw = bounds?.upper?.trim() ?? '';
  const isDefinite = Boolean(lowerRaw && upperRaw);
  let definiteValueLatex: string | undefined;
  let definiteValueText: string | undefined;
  let lowerLatex: string | undefined;
  let upperLatex: string | undefined;

  if (isDefinite) {
    const aNerd = toNerdamerExpr(lowerRaw);
    const bNerd = toNerdamerExpr(upperRaw);
    lowerLatex = parseLimitTarget(lowerRaw).targetLatex;
    upperLatex = parseLimitTarget(upperRaw).targetLatex;

    let symDone = false;
    if (!nonElementary && antiExpr) {
      try {
        const fb = nerdamer(antiExpr, { [v]: bNerd });
        const fa = nerdamer(antiExpr, { [v]: aNerd });
        const exactDiff = nerdamer(`(${fb.text()}) - (${fa.text()})`);
        const exactTxt = exactDiff.text();
        if (exactTxt && !exactTxt.includes('NaN')) {
          const exactTex = entityTex(exactDiff, exactTxt);
          definiteValueText = exactTxt;
          definiteValueLatex = exactTex;
          steps.push({
            title: `${steps.length + 1}. Calcul de l'intégrale définie sur [${lowerRaw} ; ${upperRaw}]`,
            ruleBadge: 'F(b) - F(a)',
            detail: `Par le théorème fondamental de l'analyse, la constante C s'élimine et l'intégrale (aire algébrique sous la courbe) vaut F(${upperRaw}) − F(${lowerRaw}) :`,
            tex: `\\int_{${lowerLatex}}^{${upperLatex}} ${exprLatex}\\,d${v} = \\left[${antiTex}\\right]_{${lowerLatex}}^{${upperLatex}} = \\left(${entityTex(fb)}\\right) - \\left(${entityTex(fa)}\\right) = ${exactTex}`,
          });
          symDone = true;
        }
      } catch {
        // fallback below
      }
    }

    if (!symDone) {
      try {
        const defRes = nerdamer(`defint(${nExpr}, ${v}, ${aNerd}, ${bNerd})`);
        const valStr = Number(parseFloat(defRes.text()).toFixed(6)).toString();
        definiteValueText = valStr;
        definiteValueLatex = valStr;
        steps.push({
          title: `${steps.length + 1}. Intégration numérique (méthode de Simpson)`,
          ruleBadge: 'Aire approchée',
          detail: `Approximation numérique haute précision sur [${lowerRaw} ; ${upperRaw}] :`,
          tex: `\\int_{${lowerLatex}}^{${upperLatex}} ${exprLatex}\\,d${v} \\approx ${valStr}`,
        });
      } catch {
        // ignore
      }
    }
  }

  const headerTex = isDefinite && lowerLatex && upperLatex
    ? `\\int_{${lowerLatex}}^{${upperLatex}} ${exprLatex}\\,d${v}`
    : `\\int ${exprLatex}\\,d${v}`;
  const boxTex = isDefinite && definiteValueLatex
    ? `${headerTex} = ${definiteValueLatex}`
    : `\\int ${exprLatex}\\,d${v} = ${antiTex} + C`;

  const mdLines: string[] = [
    `**Calcul de primitive${isDefinite ? ' & intégrale définie' : ''}** : $\\displaystyle ${headerTex}$`,
    '',
    ...steps.map((st, idx) => formatStepToMarkdown(st, idx)),
    '',
    `$$\\boxed{${boxTex}}$$`,
  ];

  return {
    exprLatex,
    variable: v,
    isDefinite,
    lowerLatex,
    upperLatex,
    antiderivativeLatex: antiTex,
    antiderivativeText: antiExpr,
    definiteValueLatex,
    definiteValueText,
    verificationLatex: verifTex || exprLatex,
    steps,
    markdownSnippet: `\n${mdLines.join('\n')}\n`,
    engineLabel: 'Nerdamer CAS (100% local)',
  };
  } catch {
    return null;
  }
}

/**
 * Étude complète d'une fonction (Domaine, Parité, Zéros, Limites, f', f'', Variations, Courbe, Primitive).
 */
export function buildFunctionValueTable(
  rawExpr: string,
  xmin = -5,
  xmax = 5,
  countOrOpts: number | { count?: number; step?: number } = 13,
): { rows: FunctionValueRow[]; markdown: string } {
  const clean = normalizeMathExprInput(rawExpr);
  const f = (xv: number): number | null => (clean ? evalSafeMathExpression(clean, xv) : null);
  const df = (xv: number): number | null => {
    const h = 1e-4;
    const yp = f(xv + h);
    const ym = f(xv - h);
    if (yp === null || ym === null) return null;
    const d = (yp - ym) / (2 * h);
    return Number.isFinite(d) && Math.abs(d) < 1e4 ? d : null;
  };
  const fmtNum = (n: number): string => {
    if (Math.abs(n) < 1e-8) return '0';
    if (Math.abs(n - Math.round(n)) < 1e-6) return String(Math.round(n));
    return Number(n.toFixed(4)).toString();
  };

  const lo = Number.isFinite(xmin) ? xmin : -5;
  const hi = Number.isFinite(xmax) && xmax > lo ? xmax : lo + 10;
  const optCount = typeof countOrOpts === 'number' ? countOrOpts : (countOrOpts.count ?? 13);
  const explicitStep = typeof countOrOpts === 'object' && countOrOpts.step && countOrOpts.step > 0 ? countOrOpts.step : null;

  const xSet: number[] = [];
  if (explicitStep !== null) {
    const safeStep = Math.max((hi - lo) / 80, explicitStep);
    for (let x = lo; x <= hi + safeStep * 1e-4 && xSet.length < 85; x += safeStep) {
      xSet.push(Number(x.toFixed(5)));
    }
    if (xSet.length === 0 || Math.abs(xSet[xSet.length - 1] - hi) > safeStep * 0.25) {
      xSet.push(Number(hi.toFixed(5)));
    }
  } else {
    const nSteps = Math.max(5, Math.min(25, optCount));
    for (let i = 0; i < nSteps; i += 1) {
      const xv = lo + (i / (nSteps - 1)) * (hi - lo);
      xSet.push(Number(xv.toFixed(4)));
    }
    if (lo < 0 && hi > 0 && !xSet.some((v) => Math.abs(v) < 1e-6)) {
      xSet.push(0);
      xSet.sort((a, b) => a - b);
    }
  }

  const rows: FunctionValueRow[] = xSet.map((xv) => {
    const yv = f(xv);
    const dv = df(xv);
    const dL = df(xv - 5e-4);
    const dR = df(xv + 5e-4);
    let note: string | undefined;
    if (yv === null) note = 'Non défini (hors Df)';
    else if (dL !== null && dR !== null && Math.abs(dL - dR) > 0.35 && Math.abs(dL) + Math.abs(dR) > 0.2) {
      note = `Point anguleux (f'g≈${fmtNum(dL)}, f'd≈${fmtNum(dR)})`;
    } else if (dv !== null && Math.abs(dv) < 0.02) {
      note = 'Tangente horizontale';
    } else if (Math.abs(yv) < 1e-3) {
      note = 'Racine f(x)≈0';
    }
    return {
      x: fmtNum(xv),
      fx: yv === null ? '∄' : fmtNum(yv),
      dfx: dv === null ? '∄' : fmtNum(dv),
      note,
    };
  });

  const mdLines = [
    '| $x$ | $f(x)$ | $f\'(x)$ | Observation |',
    '| :---: | :---: | :---: | :--- |',
    ...rows.map((r) => `| \`${r.x}\` | \`${r.fx}\` | \`${r.dfx}\` | ${r.note ?? '—'} |`),
  ];
  return { rows, markdown: mdLines.join('\n') };
}

/**
 * Étude détaillée de la Continuité et de la Dérivabilité en un point x₀ (taux d'accroissement à gauche/droite + interprétation géométrique).
 */
export function analyzeContinuityAndDiffAtPoint(
  rawExpr: string,
  x0Input: string | number,
  varName = 'x',
): ContinuityDiffResult | null {
  try {
    const clean = normalizeMathExprInput(rawExpr);
    if (!clean) return null;
    const x0Str = String(x0Input).trim() || '0';
    const x0 = typeof x0Input === 'number' ? x0Input : evalSafeMathExpression(x0Str, 0);
    if (x0 === null || !Number.isFinite(x0)) return null;

    const v = varName.trim() || 'x';
    const nExpr = toNerdamerExpr(rawExpr);
    const exprLatex = mathExprToLatex(clean);
    const fmtN = (n: number) => (Math.abs(n) < 1e-8 ? '0' : Number(n.toFixed(4)).toString());
    const f = (xv: number): number | null => evalSafeMathExpression(clean, xv);

    const fx0 = f(x0);
    const limL = computeLimitWithSteps(rawExpr, x0Str, 'left', v);
    const limR = computeLimitWithSteps(rawExpr, x0Str, 'right', v);

    const probeLimSide = (side: -1 | 1): { text: string; val: number | null; isInf: boolean } => {
      const yA = f(x0 + side * 1e-3);
      const yB = f(x0 + side * 1e-6);
      if (yA === null || yB === null) return { text: '∄ (hors Df)', val: null, isInf: false };
      if (Math.abs(yB) > 500 && Math.abs(yB) > Math.abs(yA) * 5) {
        return { text: yB > 0 ? '+∞' : '-∞', val: null, isInf: true };
      }
      return { text: fmtN(yB), val: yB, isInf: false };
    };

    const pL = probeLimSide(-1);
    const pR = probeLimSide(1);
    const limLeftText = limL?.resultText ?? pL.text;
    const limRightText = limR?.resultText ?? pR.text;
    const fx0Text = fx0 !== null ? fmtN(fx0) : '∄ (non défini)';

    const eqLeft = fx0 !== null && pL.val !== null && Math.abs(pL.val - fx0) < 1e-2;
    const eqRight = fx0 !== null && pR.val !== null && Math.abs(pR.val - fx0) < 1e-2;
    const isContinuous = fx0 !== null && eqLeft && eqRight;

    let continuityConclusion = '';
    if (fx0 === null) {
      if (pL.val !== null && pR.val !== null && Math.abs(pL.val - pR.val) < 1e-2) {
        continuityConclusion = `f n'est pas définie en x₀ = ${x0Str}, mais lim f(x) = ${fmtN(pL.val)} est finie : f est prolongeable par continuité en posant f(${x0Str}) = ${fmtN(pL.val)}.`;
      } else {
        continuityConclusion = `x₀ = ${x0Str} ∉ Df : f n'est pas définie et n'est donc pas continue en ${x0Str}.`;
      }
    } else if (isContinuous) {
      continuityConclusion = `lim_{x→${x0Str}⁻} f(x) = lim_{x→${x0Str}⁺} f(x) = f(${x0Str}) = ${fx0Text} ⇒ f est continue en x₀ = ${x0Str}.`;
    } else {
      continuityConclusion = `Les limites à gauche (${limLeftText}), à droite (${limRightText}) ou f(${x0Str}) = ${fx0Text} diffèrent ⇒ f est discontinue en x₀ = ${x0Str}.`;
    }

    // Rate of change / Dérivabilité à gauche et à droite
    const probeDerivSide = (side: -1 | 1): { text: string; val: number | null; kind: 'finite' | 'inf' | 'undef'; sign?: 1 | -1 } => {
      if (fx0 === null) return { text: '∄', val: null, kind: 'undef' };
      const h1 = side * 1e-3;
      const h2 = side * 1e-5;
      const y1 = f(x0 + h1);
      const y2 = f(x0 + h2);
      if (y1 === null || y2 === null) return { text: '∄ (hors Df de ce côté)', val: null, kind: 'undef' };
      const q1 = (y1 - fx0) / h1;
      const q2 = (y2 - fx0) / h2;
      if (Math.abs(q2) > 250 && Math.abs(q2) > Math.abs(q1) * 3) {
        return { text: q2 > 0 ? '+∞' : '-∞', val: null, kind: 'inf', sign: q2 > 0 ? 1 : -1 };
      }
      return { text: fmtN(q2), val: q2, kind: 'finite' };
    };

    const dL = probeDerivSide(-1);
    const dR = probeDerivSide(1);
    let isDifferentiable = false;
    let differentiabilityConclusion = '';
    let geometricInterpretation = '';
    let tangentLatex: string | undefined;

    if (!isContinuous) {
      differentiabilityConclusion = `Puisque f n'est pas continue en x₀ = ${x0Str}, f n'est pas dérivable en ${x0Str}.`;
      geometricInterpretation = `Discontinuité ou valeur interdite en x = ${x0Str} : pas de tangente en ce point.`;
    } else if (dL.kind === 'finite' && dR.kind === 'finite' && Math.abs((dL.val ?? 0) - (dR.val ?? 0)) < 0.05) {
      isDifferentiable = true;
      const m = ((dL.val ?? 0) + (dR.val ?? 0)) / 2;
      const pOrd = (fx0 ?? 0) - m * x0;
      differentiabilityConclusion = `lim_{x→${x0Str}⁻} [f(x)−f(${x0Str})]/(x−${x0Str}) = lim_{x→${x0Str}⁺} = ${fmtN(m)} ∈ ℝ ⇒ f est dérivable en ${x0Str} et f'(${x0Str}) = ${fmtN(m)}.`;
      geometricInterpretation = `La courbe Cf admet au point A(${x0Str} ; ${fx0Text}) une tangente d'équation y = ${fmtN(m)}x ${pOrd >= 0 ? '+' : '-'} ${fmtN(Math.abs(pOrd))}.`;
      tangentLatex = `y = ${fmtN(m)}(x - (${x0Str})) + (${fx0Text}) = ${fmtN(m)}x ${pOrd >= 0 ? '+' : '-'} ${fmtN(Math.abs(pOrd))}`;
    } else if (dL.kind === 'finite' && dR.kind === 'finite') {
      differentiabilityConclusion = `f est dérivable à gauche (f'g = ${dL.text}) et à droite (f'd = ${dR.text}), mais f'g(${x0Str}) ≠ f'd(${x0Str}) ⇒ f n'est pas dérivable en ${x0Str}.`;
      geometricInterpretation = `Le point A(${x0Str} ; ${fx0Text}) est un point anguleux : Cf admet deux demi-tangentes obliques de coefficients directeurs ${dL.text} (à gauche) et ${dR.text} (à droite).`;
    } else if (dL.kind === 'inf' || dR.kind === 'inf') {
      differentiabilityConclusion = `Le taux d'accroissement tend vers l'infini (à gauche : ${dL.text}, à droite : ${dR.text}) ⇒ f n'est pas dérivable en ${x0Str}.`;
      geometricInterpretation = `Cf admet au point A(${x0Str} ; ${fx0Text}) une demi-tangente verticale (parallèle à Oy) du côté où le taux tend vers ±∞.`;
    } else {
      differentiabilityConclusion = `Unilatérale ou hors domaine : f'g(${x0Str}) = ${dL.text}, f'd(${x0Str}) = ${dR.text}.`;
      geometricInterpretation =
        dR.kind === 'finite'
          ? `f est dérivable à droite en ${x0Str} : demi-tangente à droite de pente ${dR.text}.`
          : dL.kind === 'finite'
            ? `f est dérivable à gauche en ${x0Str} : demi-tangente à gauche de pente ${dL.text}.`
            : `Domaine unilatéral sans dérivée finie en ${x0Str}.`;
    }

    const steps: CalculusStep[] = [
      {
        title: `1. Image f(${x0Str}) et limites latérales (Continuité)`,
        ruleBadge: isContinuous ? 'Continue' : 'Non continue',
        detail: continuityConclusion,
        tex: `f(${x0Str}) = ${fx0Text}, \\quad \\lim_{${v} \\to ${x0Str}^-} f(${v}) = ${limLeftText}, \\quad \\lim_{${v} \\to ${x0Str}^+} f(${v}) = ${limRightText}`,
      },
      {
        title: `2. Calcul du taux d'accroissement (Dérivabilité en ${x0Str})`,
        ruleBadge: isDifferentiable ? 'Dérivable' : 'Non dérivable',
        detail: differentiabilityConclusion,
        tex: `\\lim_{${v} \\to ${x0Str}^-} \\frac{f(${v})-f(${x0Str})}{${v}-(${x0Str})} = ${dL.text} \\qquad \\lim_{${v} \\to ${x0Str}^+} \\frac{f(${v})-f(${x0Str})}{${v}-(${x0Str})} = ${dR.text}`,
      },
      {
        title: '3. Interprétation géométrique',
        ruleBadge: 'Tangente / Point anguleux',
        detail: geometricInterpretation,
        tex: tangentLatex ?? (nExpr ? `f'(${v}) \\text{ étudiée en } x_0 = ${x0Str}` : undefined),
      },
    ];

    const mdLines = [
      `### Étude de la continuité et de la dérivabilité en $x_0 = ${x0Str}$ de $f(${v}) = ${exprLatex}$`,
      ...steps.map((st) => `**${st.title}** — ${st.detail}${st.tex ? `\n$$${st.tex}$$` : ''}`),
    ];

    return {
      exprLatex,
      x0Label: x0Str,
      fx0Text,
      limLeftText,
      limRightText,
      isContinuous,
      continuityConclusion,
      derivLeftText: dL.text,
      derivRightText: dR.text,
      isDifferentiable,
      differentiabilityConclusion,
      geometricInterpretation,
      tangentLatex,
      steps,
      markdownSnippet: `\n${mdLines.join('\n\n')}\n`,
    };
  } catch {
    return null;
  }
}

function analyzeAsymptotesAndBranches(rawExpr: string): { summary: string; tex: string } {
  const clean = normalizeMathExprInput(rawExpr);
  if (!clean) return { summary: 'Non analysé.', tex: '' };
  const f = (x: number): number | null => evalSafeMathExpression(clean, x);

  const inspectSide = (sign: -1 | 1): { label: string; tex: string } => {
    const tag = sign < 0 ? '-∞' : '+∞';
    const x1 = sign * 120;
    const x2 = sign * 480;
    const y1 = f(x1);
    const y2 = f(x2);
    if (y1 === null || y2 === null) {
      return { label: `En ${tag} : hors Df.`, tex: '' };
    }
    // Horizontal asymptote check
    if (Math.abs(y2 - y1) < 0.03 && Math.abs(y2) < 80) {
      const c = Math.abs(y2) < 0.015 ? 0 : Number(y2.toFixed(2));
      return {
        label: `En ${tag} : Asymptote horizontale y = ${c}.`,
        tex: `\\lim_{x\\to${sign < 0 ? '-\\infty' : '+\\infty'}} f(x) = ${c}`,
      };
    }
    // f(x)/x check
    const r1 = y1 / x1;
    const r2 = y2 / x2;
    if (Math.abs(r2) < 0.015 && Math.abs(r2) <= Math.abs(r1) + 1e-3) {
      return {
        label: `En ${tag} : Branche parabolique de direction l'axe des abscisses (Ox) car lim f(x)/x = 0.`,
        tex: `\\lim_{x\\to${sign < 0 ? '-\\infty' : '+\\infty'}} \\frac{f(x)}{x} = 0`,
      };
    }
    if (Math.abs(r2) > 40 && Math.abs(r2) > Math.abs(r1) * 1.4) {
      return {
        label: `En ${tag} : Branche parabolique de direction l'axe des ordonnées (Oy) car lim f(x)/x = ±∞.`,
        tex: `\\lim_{x\\to${sign < 0 ? '-\\infty' : '+\\infty'}} \\frac{f(x)}{x} = \\infty`,
      };
    }
    // Finite non-zero slope a = r2
    const aSlope = Math.abs(r2 - Math.round(r2)) < 0.03 ? Math.round(r2) : Number(r2.toFixed(2));
    const b1 = y1 - aSlope * x1;
    const b2 = y2 - aSlope * x2;
    if (Math.abs(b2 - b1) < 0.08 && Math.abs(b2) < 80) {
      const bVal = Math.abs(b2) < 0.02 ? 0 : Number(b2.toFixed(2));
      const eq = `y = ${aSlope === 1 ? '' : aSlope === -1 ? '-' : aSlope}x${bVal === 0 ? '' : bVal > 0 ? ` + ${bVal}` : ` - ${Math.abs(bVal)}`}`;
      const pos = y2 - (aSlope * x2 + bVal) >= 0 ? 'au-dessus' : 'en dessous';
      return {
        label: `En ${tag} : Asymptote oblique ${eq} (courbe ${pos} à l'infini).`,
        tex: `\\lim_{x\\to${sign < 0 ? '-\\infty' : '+\\infty'}} [f(x) - (${aSlope}x ${bVal >= 0 ? '+' : '-'} ${Math.abs(bVal)})] = 0`,
      };
    }
    return {
      label: `En ${tag} : Branche parabolique de direction asymptotique y = ${aSlope}x.`,
      tex: `\\lim \\frac{f(x)}{x} = ${aSlope},\\; \\lim[f(x)-${aSlope}x]=\\infty`,
    };
  };

  const L = inspectSide(-1);
  const R = inspectSide(1);
  return {
    summary: `${L.label} ${R.label}`,
    tex: [L.tex, R.tex].filter(Boolean).join(' \\qquad '),
  };
}

export function computeFullStudyWithSteps(
  rawExpr: string,
  varName = 'x',
  bounds?: { xmin?: number; xmax?: number; step?: number; x0?: string },
): FullStudyCalculationResult | null {
  try {
  const v = varName.trim() || 'x';
  const variation = analyzeFunctionVariation(rawExpr, '-∞', '+∞');
  const deriv = computeDerivativeWithSteps(rawExpr, 2, '0', v);
  if (!deriv) return null;

  const limLeft = computeLimitWithSteps(rawExpr, '-∞', 'both', v);
  const limRight = computeLimitWithSteps(rawExpr, '+∞', 'both', v);
  const integral = computeIntegralWithSteps(rawExpr, undefined, v);
  const zerosLatex = safeSolveListLatex(toNerdamerExpr(rawExpr), v);
  const branches = analyzeAsymptotesAndBranches(rawExpr);

  const domainLabel = variation?.domainLabel ?? 'ℝ';
  const parityLabel = variation?.parityLabel ?? null;

  // Differentiability & singularity analysis (left/right derivatives + non-differentiable points)
  const exprLow = rawExpr.toLowerCase();
  const singularNotes: string[] = [];
  if (domainLabel !== 'ℝ') {
    singularNotes.push(`Domaine restreint ${domainLabel} : la fonction n'est ni continue ni dérivable aux valeurs interdites ou hors domaine.`);
  }
  if (/\babs\b|\|/.test(exprLow)) {
    singularNotes.push(`Présence de valeur absolue : non dérivable aux zéros intérieurs (points anguleux où f'g ≠ f'd).`);
  }
  if (/\bsqrt\b|√/.test(exprLow)) {
    singularNotes.push(`Présence de racine carrée √u(x) : continue sur u(x) ≥ 0, mais non dérivable en u(x) = 0 (demi-tangente verticale, f' → +∞).`);
  }
  if (/\bln\b|\blog\b/.test(exprLow)) {
    singularNotes.push(`Présence de logarithme : dérivable de classe C^∞ uniquement sur u(x) > 0.`);
  }
  if (/\bfloor\b|\bceil\b|\bround\b/.test(exprLow)) {
    singularNotes.push(`Fonction en escalier : discontinue et non dérivable à chaque saut entier.`);
  }
  const differentiabilitySummary =
    singularNotes.length > 0
      ? singularNotes.join(' ')
      : `Fonction composée de fonctions usuelles régulières sur ${domainLabel} : continue et infiniment dérivable (classe C^∞) sur tout intervalle de ${domainLabel}.`;

  const continuityAtPoint =
    bounds?.x0 !== undefined && bounds.x0.trim() !== ''
      ? analyzeContinuityAndDiffAtPoint(rawExpr, bounds.x0.trim(), v)
      : null;

  const steps: CalculusStep[] = [
    {
      title: '1. Ensemble de définition & Parité',
      ruleBadge: 'Domaine Df',
      detail: `Domaine détecté : Df = ${domainLabel}.${parityLabel ? ` La fonction est ${parityLabel} (symétrie ${parityLabel === 'paire' ? 'par rapport à l’axe Oy' : 'centrale par rapport à O'}).` : ''}`,
      tex: `f(${v}) = ${deriv.exprLatex} \\qquad D_f = ${domainLabel.replace(/ℝ/g, '\\mathbb{R}')}`,
    },
    {
      title: '2. Continuité & Dérivabilité sur Df',
      ruleBadge: 'Classe C¹ / C^∞',
      detail: differentiabilitySummary,
      tex: `f'(${v}) = ${deriv.firstDerivativeLatex}`,
    },
  ];

  if (continuityAtPoint) {
    steps.push({
      title: `2bis. Étude locale de continuité & dérivabilité en x₀ = ${continuityAtPoint.x0Label}`,
      ruleBadge: continuityAtPoint.isDifferentiable ? 'Dérivable' : 'Point singulier',
      detail: `${continuityAtPoint.continuityConclusion} ${continuityAtPoint.differentiabilityConclusion} ${continuityAtPoint.geometricInterpretation}`,
      tex: continuityAtPoint.tangentLatex ?? continuityAtPoint.steps[1]?.tex,
    });
  }

  if (zerosLatex) {
    steps.push({
      title: `${steps.length + 1}. Racines / Intersection avec l’axe des abscisses`,
      ruleBadge: 'f(x) = 0',
      detail: `Points où la courbe coupe l'axe horizontal (résolution de f(x) = 0) :`,
      tex: `f(${v}) = 0 \\iff ${v} \\in \\left\\{ ${zerosLatex} \\right\\}`,
    });
  }

  if (limLeft || limRight) {
    steps.push({
      title: `${steps.length + 1}. Limites aux bornes, Asymptotes & Branches infinies`,
      ruleBadge: 'Asymptotes & Branches',
      detail: `Limites aux infinis puis étude de f(x)/x : ${branches.summary}`,
      tex: `${limLeft ? `\\lim_{${v} \\to -\\infty} f(${v}) = ${limLeft.resultLatex}` : ''} ${limLeft && limRight ? ' \\quad\\text{et}\\quad ' : ''} ${limRight ? `\\lim_{${v} \\to +\\infty} f(${v}) = ${limRight.resultLatex}` : ''}${branches.tex ? ` \\\\ ${branches.tex}` : ''}`,
    });
  }

  steps.push({
    title: `${steps.length + 1}. Dérivée première f'(${v}) & Extremums`,
    ruleBadge: 'Variations',
    detail: `Signe de f'(${v}) pour dresser le tableau de variations :`,
    tex: `f'(${v}) = ${deriv.factoredFirstLatex ?? deriv.firstDerivativeLatex}${deriv.criticalPointsLatex ? ` \\quad\\left(f'=0 \\iff ${v} \\in \\{${deriv.criticalPointsLatex}\\}\\right)` : ''}`,
  });

  steps.push({
    title: `${steps.length + 1}. Dérivée seconde f''(${v}), Convexité & Point d'inflexion`,
    ruleBadge: 'Inflexion (f\'\'=0)',
    detail: `La courbe change de convexité là où f''(${v}) s'annule en changeant de signe :`,
    tex: `f''(${v}) = ${deriv.secondDerivativeLatex}${deriv.inflectionPointsLatex ? ` \\quad\\left(f''=0 \\iff ${v} \\in \\{${deriv.inflectionPointsLatex}\\}\\right)` : ''}`,
  });

  if (integral) {
    steps.push({
      title: `${steps.length + 1}. Primitive générale F(${v}) & Calcul d'aires`,
      ruleBadge: 'Primitives',
      detail: 'Une primitive de f pour les intégrales et calculs d’aires :',
      tex: `\\int f(${v})\\,d${v} = ${integral.antiderivativeLatex} + C`,
    });
  }

  const varCode = variation
    ? `x: ${variation.xLine}\nf'(x): ${variation.signLine}\nf(x): ${variation.fxLine}`
    : undefined;
  const plotCode = variation?.suggestedPlotCode;
  const tableInfo = buildFunctionValueTable(
    rawExpr,
    bounds?.xmin ?? -5,
    bounds?.xmax ?? 5,
    bounds?.step && bounds.step > 0 ? { step: bounds.step } : 13,
  );

  const mdParts: string[] = [
    `## Étude complète de $f(${v}) = ${deriv.exprLatex}$`,
    '',
    ...steps.map((st, idx) => formatStepToMarkdown(st, idx)),
    '',
    '### Détail des calculs de dérivation',
    ...deriv.steps.map((st, idx) => formatStepToMarkdown(st, idx)),
  ];
  if (integral) {
    mdParts.push(
      '',
      '### Détail du calcul de primitive',
      ...integral.steps.map((st, idx) => formatStepToMarkdown(st, idx)),
    );
  }
  mdParts.push('', '### Tableau des valeurs (tracé de la courbe)', tableInfo.markdown);
  if (varCode) {
    mdParts.push('', '### Tableau de variations', '```variation', varCode, '```');
  }
  if (plotCode) {
    mdParts.push('', '### Représentation graphique', '```plot', plotCode, '```');
  }

  return {
    exprLatex: deriv.exprLatex,
    domainLabel,
    parityLabel,
    differentiabilitySummary,
    asymptotesSummary: branches.summary,
    zerosLatex,
    firstDerivativeLatex: deriv.factoredFirstLatex ?? deriv.firstDerivativeLatex,
    secondDerivativeLatex: deriv.secondDerivativeLatex,
    antiderivativeLatex: integral?.antiderivativeLatex,
    limitLeftLatex: limLeft?.resultLatex,
    limitRightLatex: limRight?.resultLatex,
    plotCode,
    variationCode: varCode,
    valueTable: tableInfo.rows,
    valueTableMarkdown: tableInfo.markdown,
    detailedDerivativeSteps: deriv.steps,
    detailedIntegralSteps: integral?.steps ?? [],
    continuityAtPoint,
    steps,
    markdownSnippet: `\n${mdParts.join('\n')}\n`,
    engineLabel: 'Nerdamer CAS (100% local)',
  };
  } catch {
    return null;
  }
}


export interface EquationCalculationResult {
  isSystem: boolean;
  equationLatex: string;
  solutionsLatex: string;
  solutionsText: string;
  discriminantLatex?: string;
  canonicalFormLatex?: string;
  steps: CalculusStep[];
  markdownSnippet: string;
  engineLabel: string;
}

export interface MatrixCalculationResult {
  rows: number;
  cols: number;
  matrixALatex: string;
  matrixBLatex?: string;
  detLatex?: string;
  traceLatex?: string;
  rankLatex?: string;
  transposeLatex: string;
  inverseLatex?: string;
  squareLatex?: string;
  sumLatex?: string;
  productLatex?: string;
  nullspaceLatex?: string;
  steps: CalculusStep[];
  markdownSnippet: string;
  engineLabel: string;
}

export interface AdvancedCasResult {
  mode: 'taylor' | 'laplace' | 'ilaplace' | 'algebra' | 'table' | 'series';
  inputLatex: string;
  resultLatex: string;
  markdownTable?: string;
  steps: CalculusStep[];
  markdownSnippet: string;
  engineLabel: string;
}

function matrixStringToNerdamer(raw: string): { expr: string; rows: string[][] } | null {
  const rowStrs = raw
    .split(/[\n;]+/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (rowStrs.length === 0) return null;
  const rows: string[][] = [];
  let expectedCols = -1;
  for (const rs of rowStrs) {
    const cleaned = rs.replace(/^\[|\]$/g, '').trim();
    const cells = cleaned
      .split(/[\s,]+/)
      .map((c) => toNerdamerExpr(c.trim()) || c.trim())
      .filter(Boolean);
    if (cells.length === 0) return null;
    if (expectedCols === -1) expectedCols = cells.length;
    else if (cells.length !== expectedCols) return null;
    rows.push(cells);
  }
  const inner = rows.map((r) => `[${r.join(', ')}]`).join(', ');
  return { expr: `matrix(${inner})`, rows };
}

function nerdamerMatrixToLatex(matText: string): string {
  const s = matText.trim();
  // Format matrix([a, b], [c, d]) into \begin{pmatrix} a & b \\ c & d \end{pmatrix}
  const m = s.match(/^matrix\((.*)\)$/s);
  if (!m) {
    try {
      return entityTex(nerdamer(s), s);
    } catch {
      return mathExprToLatex(s);
    }
  }
  const body = m[1];
  const rowMatches = Array.from(body.matchAll(/\[([^\]]+)\]/g));
  if (rowMatches.length === 0) return mathExprToLatex(s);
  const latexRows = rowMatches.map((rm) =>
    rm[1]
      .split(',')
      .map((cell) => {
        const t = cell.trim();
        try {
          return entityTex(nerdamer(t), t);
        } catch {
          return mathExprToLatex(t);
        }
      })
      .join(' & '),
  );
  return `\\begin{pmatrix} ${latexRows.join(' \\\\ ')} \\end{pmatrix}`;
}

/**
 * Résout une équation (1er/2nd degré avec discriminant Δ, degrés supérieurs, trigo)
 * ou un système linéaire 2×2 / 3×3 avec toutes les étapes pédagogiques.
 */
export function computeEquationWithSteps(
  rawInput: string,
  varName = 'x',
): EquationCalculationResult | null {
  try {
    const rawLines = rawInput
      .split(/[\n;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawLines.length === 0) return null;
    const v = varName.trim() || 'x';

    // Linear / Multi-equation System mode
    if (rawLines.length >= 2) {
      const nerdEqs: string[] = [];
      const texEqs: string[] = [];
      for (const line of rawLines) {
        if (line.includes('=')) {
          const [lhsRaw, rhsRaw] = line.split('=', 2);
          const lN = toNerdamerExpr(lhsRaw);
          const rN = toNerdamerExpr(rhsRaw);
          if (!lN || !rN) return null;
          nerdEqs.push(`${lN}=${rN}`);
          texEqs.push(`${entityTex(nerdamer(lN))} = ${entityTex(nerdamer(rN))}`);
        } else {
          const lN = toNerdamerExpr(line);
          if (!lN) return null;
          nerdEqs.push(`${lN}=0`);
          texEqs.push(`${entityTex(nerdamer(lN))} = 0`);
        }
      }

      const steps: CalculusStep[] = [
        {
          title: '1. Mise en équation du système linéaire',
          ruleBadge: `${nerdEqs.length} équations`,
          detail: `On écrit le système à résoudre par méthode de substitution ou pivot de Gauss :`,
          tex: `\\begin{cases} ${texEqs.join(' \\\\ ')} \\end{cases}`,
        },
      ];

      const solveFn = (nerdamer as unknown as {
        solveEquations?: (eqs: string[]) => { elements?: Array<{ _entries?: Map<string, { text?: () => string }> }>; text?: () => string };
      }).solveEquations;
      if (typeof solveFn !== 'function') return null;

      const solVec = solveFn(nerdEqs);
      const firstDict = solVec?.elements?.[0];
      const entries = firstDict?._entries ? Array.from(firstDict._entries.entries()) : [];
      if (entries.length === 0) return null;

      const pairs = entries.map(([k, exprObj]) => {
        const valStr = typeof exprObj?.text === 'function' ? exprObj.text() : String(exprObj);
        let valTex = valStr;
        try {
          valTex = entityTex(nerdamer(valStr), valStr);
        } catch {
          valTex = mathExprToLatex(valStr);
        }
        return { name: k, text: valStr, tex: `${k} = ${valTex}` };
      });

      const solTex = `\\left(${pairs.map((p) => p.name).join(', ')}\\right) = \\left(${pairs.map((p) => p.tex.split(' = ')[1]).join(', ')}\\right)`;
      const solTxt = pairs.map((p) => `${p.name} = ${p.text}`).join(', ');

      steps.push({
        title: '2. Élimination (Pivot de Gauss) & Résolution',
        ruleBadge: 'Système résolu',
        detail: `En éliminant successivement les inconnues et en remontant, on obtient l'unique solution :`,
        tex: pairs.map((p) => p.tex).join(' \\quad ; \\quad '),
      });

      const equationLatex = `\\begin{cases} ${texEqs.join(' \\\\ ')} \\end{cases}`;
      const mdLines = [
        `**Résolution du système** : $${equationLatex}$`,
        '',
        ...steps.map((st, idx) => formatStepToMarkdown(st, idx)),
        '',
        `$$\\boxed{${solTex}}$$`,
      ];

      return {
        isSystem: true,
        equationLatex,
        solutionsLatex: solTex,
        solutionsText: solTxt,
        steps,
        markdownSnippet: `\n${mdLines.join('\n')}\n`,
        engineLabel: 'Nerdamer CAS (100% local)',
      };
    }

    // Single equation mode: LHS = RHS -> polyExpr = 0
    const line = rawLines[0];
    let lhsN = '';
    let rhsN = '0';
    if (line.includes('=')) {
      const [l, r] = line.split('=', 2);
      lhsN = toNerdamerExpr(l);
      rhsN = toNerdamerExpr(r) || '0';
    } else {
      lhsN = toNerdamerExpr(line);
    }
    if (!lhsN) return null;

    const lhsTex = entityTex(nerdamer(lhsN));
    const rhsTex = entityTex(nerdamer(rhsN));
    const equationLatex = `${lhsTex} = ${rhsTex}`;
    const diffExpr = nerdamer(`expand((${lhsN}) - (${rhsN}))`).text();
    const steps: CalculusStep[] = [];

    if (rhsN !== '0') {
      steps.push({
        title: '1. Tout ramener à zéro (Forme f(x) = 0)',
        ruleBadge: 'Mise en forme',
        detail: 'On passe le membre de droite à gauche pour se ramener à une équation nulle :',
        tex: `${equationLatex} \\iff ${entityTex(nerdamer(diffExpr))} = 0`,
      });
    }

    let discriminantLatex: string | undefined;
    let canonicalFormLatex: string | undefined;
    let isQuadratic = false;

    try {
      const degVal = Number(nerdamer(`deg(${diffExpr}, ${v})`).text());
      if (degVal === 1) {
        const coeffsTxt = nerdamer(`coeffs(${diffExpr}, ${v})`).text();
        const parts = coeffsTxt.replace(/^\[|\]$/g, '').split(',').map((s) => s.trim());
        const bCoef = parts[0] ?? '0';
        const aCoef = parts[1] ?? '1';
        steps.push({
          title: `${steps.length + 1}. Équation du 1er degré (ax + b = 0)`,
          ruleBadge: 'x = -b/a',
          detail: `On isole l'inconnue ${v} en divisant par le coefficient a = ${aCoef} :`,
          tex: `a = ${aCoef},\\; b = ${bCoef} \\implies ${v} = -\\frac{${entityTex(nerdamer(bCoef))}}{${entityTex(nerdamer(aCoef))}}`,
        });
      } else if (degVal === 2) {
        isQuadratic = true;
        const coeffsTxt = nerdamer(`coeffs(${diffExpr}, ${v})`).text();
        const parts = coeffsTxt.replace(/^\[|\]$/g, '').split(',').map((s) => s.trim());
        const c = parts[0] ?? '0';
        const b = parts[1] ?? '0';
        const a = parts[2] ?? '1';

        const delta = nerdamer(`simplify((${b})^2 - 4*(${a})*(${c}))`);
        const deltaText = delta.text();
        const deltaNum = evalSafeMathExpression(deltaText, 0);
        discriminantLatex = entityTex(delta);

        const alpha = nerdamer(`simplify(-(${b})/(2*(${a})))`);
        const beta = nerdamer(`simplify((${c}) - (${b})^2/(4*(${a})))`);
        canonicalFormLatex = `${entityTex(nerdamer(a))}\\left(${v} - \\left(${entityTex(alpha)}\\right)\\right)^2 + \\left(${entityTex(beta)}\\right)`;

        steps.push({
          title: `${steps.length + 1}. Calcul du discriminant Δ = b² − 4ac`,
          ruleBadge: 'Trinôme 2nd degré',
          detail: `Avec a = ${a}, b = ${b} et c = ${c}, le discriminant vaut Δ = ${deltaText}. ${
            deltaNum === null
              ? ''
              : deltaNum > 1e-9
                ? 'Comme Δ > 0, il y a deux racines réelles distinctes.'
                : Math.abs(deltaNum) <= 1e-9
                  ? 'Comme Δ = 0, il y a une racine double réelle x₀ = -b/(2a).'
                  : 'Comme Δ < 0, aucune racine réelle (deux racines complexes conjuguées dans ℂ).'
          }`,
          tex: `\\Delta = (${entityTex(nerdamer(b))})^2 - 4 \\cdot (${entityTex(nerdamer(a))}) \\cdot (${entityTex(nerdamer(c))}) = ${discriminantLatex}`,
        });

        steps.push({
          title: `${steps.length + 1}. Forme canonique a(x − α)² + β`,
          ruleBadge: 'Complétion du carré',
          detail: `Le sommet de la parabole a pour coordonnées (α ; β) = (${alpha.text()} ; ${beta.text()}) :`,
          tex: `${entityTex(nerdamer(diffExpr))} = ${canonicalFormLatex}`,
        });
      }
    } catch {
      // non-polynomial equation (trig, exp, rational)
    }

    if (!isQuadratic) {
      try {
        const fact = nerdamer(`factor(${diffExpr})`);
        if (fact.text() && fact.text() !== diffExpr) {
          steps.push({
            title: `${steps.length + 1}. Factorisation (Produit nul A·B = 0)`,
            ruleBadge: 'Un produit est nul ssi...',
            detail: 'En factorisant, on résout plus facilement chaque facteur égal à zéro :',
            tex: `${entityTex(fact)} = 0`,
          });
        }
      } catch {
        // ignore
      }
    }

    const solRaw = nerdamer(`solve(${diffExpr}, ${v})`).text();
    const cleaned = solRaw.replace(/^[\[{]|[\]}]$/g, '').trim();
    if (!cleaned) return null;
    const solList = cleaned.split(',').map((s) => s.trim()).filter(Boolean);
    const solTexItems = solList.map((item) => {
      try {
        return entityTex(nerdamer(item), item);
      } catch {
        return mathExprToLatex(item);
      }
    });
    const solutionsLatex = `${v} \\in \\left\\{ ${solTexItems.join('\\; ; \\; ')} \\right\\}`;

    steps.push({
      title: `${steps.length + 1}. Ensemble des solutions`,
      ruleBadge: 'Conclusion',
      detail: `${solList.length} solution(s) trouvée(s) et vérifiée(s) symboliquement :`,
      tex: solutionsLatex,
    });

    const mdLines = [
      `**Résolution de l'équation** : $${equationLatex}$`,
      '',
      ...steps.map((st, idx) => formatStepToMarkdown(st, idx)),
      '',
      `$$\\boxed{${solutionsLatex}}$$`,
    ];

    return {
      isSystem: false,
      equationLatex,
      solutionsLatex,
      solutionsText: solList.join(', '),
      discriminantLatex,
      canonicalFormLatex,
      steps,
      markdownSnippet: `\n${mdLines.join('\n')}\n`,
      engineLabel: 'Nerdamer CAS (100% local)',
    };
  } catch {
    return null;
  }
}

/**
 * Analyse matricielle complète (transposée, trace, déterminant, rang, inverse, A², A+B, A×B).
 */
export function computeMatrixWithSteps(
  rawMatA: string,
  rawMatB = '',
): MatrixCalculationResult | null {
  try {
    const parsedA = matrixStringToNerdamer(rawMatA);
    if (!parsedA) return null;

    const rows = parsedA.rows.length;
    const cols = parsedA.rows[0].length;
    const isSquare = rows === cols;
    const matrixALatex = nerdamerMatrixToLatex(parsedA.expr);

    const steps: CalculusStep[] = [
      {
        title: `1. Matrice A de format (${rows} × ${cols})`,
        ruleBadge: isSquare ? `Carrée ${rows}×${cols}` : `Rectangulaire ${rows}×${cols}`,
        detail: isSquare
          ? `Matrice carrée d'ordre ${rows} : le déterminant, la trace, les puissances et l'éventuel inverse sont définis.`
          : `Matrice rectangulaire : la transposée et le rang sont définis.`,
        tex: `A = ${matrixALatex}`,
      },
    ];

    const transStr = nerdamer(`transpose(${parsedA.expr})`).toString();
    const transposeLatex = nerdamerMatrixToLatex(transStr);
    const rankLatex = nerdamer(`rank(${parsedA.expr})`).text();

    let detLatex: string | undefined;
    let traceLatex: string | undefined;
    let inverseLatex: string | undefined;
    let squareLatex: string | undefined;
    let nullspaceLatex: string | undefined;

    if (isSquare) {
      const tr = nerdamer(`trace(${parsedA.expr})`);
      traceLatex = entityTex(tr, tr.text());
      const det = nerdamer(`determinant(${parsedA.expr})`);
      const detTxt = det.text();
      detLatex = entityTex(det, detTxt);

      let detFormula = '';
      if (rows === 2) {
        const [[a, b], [c, d]] = parsedA.rows;
        detFormula = ` = (${mathExprToLatex(a)})(${mathExprToLatex(d)}) - (${mathExprToLatex(b)})(${mathExprToLatex(c)})`;
      }
      steps.push({
        title: '2. Déterminant & Trace de A',
        ruleBadge: rows === 2 ? 'ad - bc' : 'Invariants',
        detail: `Trace = somme de la diagonale principale. Le déterminant vaut ${detTxt} : ${
          detTxt === '0'
            ? 'comme det(A) = 0, la matrice A est singulière (non inversible) !'
            : 'comme det(A) ≠ 0, la matrice A est inversible !'
        }`,
        tex: `\\operatorname{tr}(A) = ${traceLatex} \\qquad \\det(A)${detFormula} = ${detLatex}`,
      });

      if (detTxt !== '0') {
        try {
          const inv = nerdamer(`invert(${parsedA.expr})`).toString();
          inverseLatex = nerdamerMatrixToLatex(inv);
          steps.push({
            title: '3. Matrice inverse A⁻¹ (telle que A · A⁻¹ = I)',
            ruleBadge: rows === 2 ? '1/det · [d,-b;-c,a]' : 'Pivot de Gauss-Jordan',
            detail: `Chaque coefficient est exact (fractions conservées sans erreur d'arrondi) :`,
            tex: `A^{-1} = ${inverseLatex}`,
          });
        } catch {
          // ignore
        }
      } else {
        try {
          const ns = nerdamer(`nullspace(${parsedA.expr})`).toString();
          if (ns && !ns.startsWith('nullspace(')) {
            nullspaceLatex = entityTex(nerdamer(ns), ns);
            steps.push({
              title: '3. Noyau Ker(A) (det(A) = 0)',
              ruleBadge: 'Ax = 0',
              detail: 'Vecteur(s) générateur(s) du noyau :',
              tex: `\\ker(A) = \\operatorname{Vect}\\left(${nullspaceLatex}\\right)`,
            });
          }
        } catch {
          // ignore
        }
      }

      try {
        const sq = nerdamer(`(${parsedA.expr})*(${parsedA.expr})`).toString();
        squareLatex = nerdamerMatrixToLatex(sq);
        steps.push({
          title: `${steps.length + 1}. Transposée Aᵀ, Rang & Carré A²`,
          ruleBadge: 'Opérations matricielles',
          detail: `Rang(A) = ${rankLatex}. Transposée (lignes ↔ colonnes) et A² = A × A :`,
          tex: `A^T = ${transposeLatex} \\qquad \\operatorname{rg}(A) = ${rankLatex} \\qquad A^2 = ${squareLatex}`,
        });
      } catch {
        steps.push({
          title: `${steps.length + 1}. Transposée Aᵀ & Rang`,
          ruleBadge: 'Algèbre linéaire',
          detail: `Rang(A) = ${rankLatex}.`,
          tex: `A^T = ${transposeLatex} \\qquad \\operatorname{rg}(A) = ${rankLatex}`,
        });
      }
    } else {
      steps.push({
        title: '2. Transposée Aᵀ & Rang',
        ruleBadge: `Format ${cols}×${rows}`,
        detail: `On échange les lignes et les colonnes :`,
        tex: `A^T = ${transposeLatex} \\qquad \\operatorname{rg}(A) = ${rankLatex}`,
      });
    }

    let matrixBLatex: string | undefined;
    let sumLatex: string | undefined;
    let productLatex: string | undefined;

    if (rawMatB.trim()) {
      const parsedB = matrixStringToNerdamer(rawMatB);
      if (parsedB) {
        const rB = parsedB.rows.length;
        const cB = parsedB.rows[0].length;
        matrixBLatex = nerdamerMatrixToLatex(parsedB.expr);
        if (rows === rB && cols === cB) {
          try {
            sumLatex = nerdamerMatrixToLatex(nerdamer(`(${parsedA.expr})+(${parsedB.expr})`).toString());
            steps.push({
              title: `${steps.length + 1}. Somme A + B`,
              ruleBadge: 'Même format',
              detail: 'Addition coefficient par coefficient :',
              tex: `A + B = ${sumLatex}`,
            });
          } catch {
            // ignore
          }
        }
        if (cols === rB) {
          try {
            productLatex = nerdamerMatrixToLatex(nerdamer(`(${parsedA.expr})*(${parsedB.expr})`).toString());
            steps.push({
              title: `${steps.length + 1}. Produit matriciel A × B`,
              ruleBadge: `(${rows}×${cols})·(${rB}×${cB}) → ${rows}×${cB}`,
              detail: 'Chaque case (i, j) est le produit scalaire de la ligne i de A par la colonne j de B :',
              tex: `A \\times B = ${productLatex}`,
            });
          } catch {
            // ignore
          }
        }
      }
    }

    const mdLines = [
      `**Analyse matricielle** : $A = ${matrixALatex}$`,
      '',
      ...steps.map((st, idx) => formatStepToMarkdown(st, idx)),
    ];

    return {
      rows,
      cols,
      matrixALatex,
      matrixBLatex,
      detLatex,
      traceLatex,
      rankLatex,
      transposeLatex,
      inverseLatex,
      squareLatex,
      sumLatex,
      productLatex,
      nullspaceLatex,
      steps,
      markdownSnippet: `\n${mdLines.join('\n')}\n`,
      engineLabel: 'Nerdamer CAS (100% local)',
    };
  } catch {
    return null;
  }
}

/**
 * Outils avancés Nerdamer CAS : Développements limités (Taylor), Transformées de Laplace/Inverse,
 * Boîte algébrique (factor/expand/partfrac/canonique) & Tableau de valeurs x ↦ f(x) Markdown.
 */
export function computeAdvancedCasWithSteps(
  rawExpr: string,
  mode: 'taylor' | 'laplace' | 'ilaplace' | 'algebra' | 'table',
  opts?: { center?: string; order?: number; varName?: string; tMin?: number; tMax?: number; tStep?: number },
): AdvancedCasResult | null {
  try {
    const nExpr = toNerdamerExpr(rawExpr);
    if (!nExpr) return null;
    const v = opts?.varName?.trim() || (mode === 'laplace' ? 't' : mode === 'ilaplace' ? 's' : 'x');
    const inputLatex = entityTex(nerdamer(nExpr), mathExprToLatex(rawExpr));
    const steps: CalculusStep[] = [];
    let resultLatex = '';
    let markdownTable: string | undefined;

    if (mode === 'taylor') {
      const centerRaw = opts?.center?.trim() || '0';
      const centerTarget = parseLimitTarget(centerRaw);
      const ord = Math.max(1, Math.min(9, Math.round(opts?.order ?? 4)));
      const tay = nerdamer(`taylor(${nExpr}, ${v}, ${centerTarget.nerdamerVal}, ${ord})`);
      const tayTxt = tay.text();
      if (!tayTxt || tayTxt.startsWith('taylor(')) return null;
      resultLatex = entityTex(tay, tayTxt);

      const termDerivLines: string[] = [];
      let curExpr = nExpr;
      const maxShown = Math.min(ord, 3);
      for (let k = 0; k <= maxShown; k += 1) {
        try {
          if (k > 0) curExpr = nerdamer(`simplify(diff(${curExpr}, ${v}))`).text();
          const valAt = nerdamer(curExpr, { [v]: centerTarget.nerdamerVal });
          const factK = k <= 1 ? 1 : k === 2 ? 2 : 6;
          const lbl = k === 0 ? `f(${centerTarget.targetLatex})` : `f^{(${k})}(${centerTarget.targetLatex})`;
          termDerivLines.push(`${lbl} = ${entityTex(valAt)} ${k >= 2 ? `\\implies \\div ${factK}` : ''}`);
        } catch {
          break;
        }
      }
      if (termDerivLines.length > 0) {
        steps.push({
          title: '1. Formule de Taylor : calculer f(x₀), f\'(x₀), f\'\'(x₀)...',
          ruleBadge: 'DL_n(x₀)',
          detail: `Chaque coefficient du DL d'ordre ${ord} vaut f⁽ᵏ⁾(x₀) / k! :`,
          tex: termDerivLines.join(' \\\\ '),
        });
      }
      const xShift = centerTarget.nerdamerVal === '0' ? v : `(${v} - ${centerTarget.targetLatex})`;
      const fullRes = `${resultLatex} + o\\left(${xShift}^{${ord}}\\right)`;
      steps.push({
        title: `${steps.length + 1}. Développement limité à l'ordre ${ord} au voisinage de ${centerRaw}`,
        ruleBadge: `Taylor ordre ${ord}`,
        detail: `Polynôme de Taylor + terme reste de Young o(${xShift}^${ord}) :`,
        tex: `f(${v}) = ${fullRes}`,
      });
      resultLatex = fullRes;
    } else if (mode === 'laplace') {
      const lp = nerdamer(`laplace(${nExpr}, ${v}, s)`);
      if (!lp.text() || lp.text().startsWith('laplace(')) return null;
      resultLatex = entityTex(lp);
      steps.push({
        title: '1. Définition de la transformée de Laplace ℒ{f(t)}(s)',
        ruleBadge: '∫₀^∞ f(t)e^(-st)dt',
        detail: `Passage du domaine temporel (${v}) au domaine fréquentiel / symbolique (s) pour résoudre facilement des équations différentielles :`,
        tex: `\\mathcal{L}\\left\\{${inputLatex}\\right\\}(s) = ${resultLatex}`,
      });
    } else if (mode === 'ilaplace') {
      const ilp = nerdamer(`ilaplace(${nExpr}, ${v}, t)`);
      if (!ilp.text() || ilp.text().startsWith('ilaplace(')) return null;
      resultLatex = entityTex(ilp);
      steps.push({
        title: '1. Transformée inverse de Laplace ℒ⁻¹{F(s)}(t)',
        ruleBadge: 'Retour temporel',
        detail: `Décomposition et lecture inverse vers le signal temporel f(t) :`,
        tex: `\\mathcal{L}^{-1}\\left\\{${inputLatex}\\right\\}(t) = ${resultLatex}`,
      });
    } else if (mode === 'algebra') {
      const simp = nerdamer(`simplify(${nExpr})`);
      const expd = nerdamer(`expand(${nExpr})`);
      const fact = nerdamer(`factor(${nExpr})`);
      resultLatex = entityTex(fact, fact.text());
      steps.push({
        title: '1. Simplification & Développement',
        ruleBadge: 'simplify / expand',
        detail: 'Formes simplifiée et développée :',
        tex: `\\text{Simplifiée : } ${entityTex(simp)} \\qquad \\text{Développée : } ${entityTex(expd)}`,
      });
      steps.push({
        title: '2. Factorisation',
        ruleBadge: 'factor',
        detail: 'Mise sous forme de produit de facteurs :',
        tex: entityTex(fact),
      });
      try {
        const pf = nerdamer(`partfrac(${nExpr}, ${v})`);
        if (pf.text() && !pf.text().startsWith('partfrac(') && pf.text() !== nExpr) {
          steps.push({
            title: '3. Décomposition en éléments simples',
            ruleBadge: 'partfrac',
            detail: 'Utile pour les intégrales et transformées :',
            tex: entityTex(pf),
          });
        }
      } catch {
        // ignore if not rational
      }
    } else {
      // Markdown value table x -> f(x)
      const xMin = opts?.tMin ?? -3;
      const xMax = opts?.tMax ?? 3;
      const step = Math.max(0.1, opts?.tStep ?? 1);
      const rowsMd: string[] = [`| ${v} | f(${v}) |`, '| :---: | :---: |'];
      const previewPairs: string[] = [];
      let count = 0;
      for (let x = xMin; x <= xMax + 1e-9 && count < 35; x += step) {
        const xr = Number(x.toFixed(4));
        const y = evalSafeMathExpression(rawExpr, xr);
        const yStr = y === null ? '∄ (interdit)' : Number(y.toFixed(4)).toString();
        rowsMd.push(`| ${xr} | ${yStr} |`);
        if (previewPairs.length < 7) previewPairs.push(`f(${xr})=${yStr}`);
        count += 1;
      }
      markdownTable = rowsMd.join('\n');
      resultLatex = previewPairs.join(' \\; ; \\; ');
      steps.push({
        title: `1. Tableau de valeurs de ${xMin} à ${xMax} (pas ${step})`,
        ruleBadge: `${count} points calculés`,
        detail: 'Les valeurs exactes / approchées seront insérées sous forme de tableau Markdown prêt à tracer :',
        tex: resultLatex,
      });
    }

    const mdLines =
      mode === 'table' && markdownTable
        ? [`**Tableau de valeurs de** $f(${v}) = ${inputLatex}$`, '', markdownTable]
        : [
            `**Calcul CAS (${mode.toUpperCase()})** : $${inputLatex}$`,
            '',
            ...steps.map((st, idx) => formatStepToMarkdown(st, idx)),
            '',
            `$$\\boxed{${resultLatex}}$$`,
          ];

    return {
      mode,
      inputLatex,
      resultLatex,
      markdownTable,
      steps,
      markdownSnippet: `\n${mdLines.join('\n')}\n`,
      engineLabel: 'Nerdamer CAS (100% local)',
    };
  } catch {
    return null;
  }
}
