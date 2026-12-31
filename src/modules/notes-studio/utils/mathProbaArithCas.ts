import type { CalculusStep } from './calculusStepsEngine.ts';

export type ProbabilitySubMode = 'binomial' | 'normal' | 'combinatorics' | 'tree';
export type ArithmeticSubMode = 'horner' | 'euclid' | 'congruence';

export interface ProbabilityBinomialBar {
  k: number;
  prob: number;
  inRange: boolean;
}

export interface ProbabilityNormalPoint {
  x: number;
  y: number;
  inRange: boolean;
}

export interface ProbabilityCalcResult {
  subMode: ProbabilitySubMode;
  summaryLatex: string;
  steps: CalculusStep[];
  binomialBars?: ProbabilityBinomialBar[];
  normalCurve?: {
    mu: number;
    sigma: number;
    a: number;
    b: number;
    points: ProbabilityNormalPoint[];
  };
  treeMermaid?: string;
  markdownSnippet: string;
}

export interface HornerTableData {
  coeffs: number[];
  x0: number;
  products: (number | null)[];
  results: number[];
  quotientCoeffs: number[];
  remainder: number;
  quotientLatex: string;
  polyLatex: string;
}

export interface ArithmeticCalcResult {
  subMode: ArithmeticSubMode;
  summaryLatex: string;
  steps: CalculusStep[];
  hornerTable?: HornerTableData;
  markdownSnippet: string;
}

function fmtNum(v: number, digits = 4): string {
  if (!Number.isFinite(v)) return String(v);
  if (Math.abs(v) < 1e-12) return '0';
  const rounded = Math.round(v * 10 ** digits) / 10 ** digits;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function logGamma(n: number): number {
  const g = 7;
  const p = [
    0.9999999999998099, 676.5203681218851, -1259.1392167224028,
    771.3234287776531, -176.6150291621406, 12.507343278686905,
    -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7,
  ];
  if (n < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * n)) - logGamma(1 - n);
  const z = n - 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i += 1) x += p[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

export function combLogExact(n: number, k: number): number {
  if (k < 0 || k > n || !Number.isInteger(n) || !Number.isInteger(k)) return 0;
  if (k === 0 || k === n) return 1;
  const val = Math.exp(logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1));
  return Math.round(val);
}

export function binomialPmf(n: number, p: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  const lnC = logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);
  return Math.exp(lnC + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

export function erfApprox(x: number): number {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * ax);
  const y = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-ax * ax);
  return sign * y;
}

export function normalCdf(x: number, mu = 0, sigma = 1): number {
  return 0.5 * (1 + erfApprox((x - mu) / (sigma * Math.SQRT2)));
}

export function computeProbabilityWithSteps(opts: {
  subMode: ProbabilitySubMode;
  n?: number;
  k?: number;
  p?: number;
  mu?: number;
  sigma?: number;
  a?: number;
  b?: number;
  pA?: number;
  pBgivenA?: number;
  pBgivenNotA?: number;
  labelA?: string;
  labelB?: string;
}): ProbabilityCalcResult | null {
  const subMode = opts.subMode;

  if (subMode === 'combinatorics') {
    const n = Math.max(0, Math.min(170, Math.floor(opts.n ?? 10)));
    const k = Math.max(0, Math.min(n, Math.floor(opts.k ?? 3)));
    const comb = combLogExact(n, k);
    let arr = 1;
    for (let i = 0; i < k; i += 1) arr *= n - i;
    const puplet = Math.pow(n, k);
    let factN = 1;
    for (let i = 2; i <= Math.min(n, 25); i += 1) factN *= i;
    const factStr = n <= 20 ? String(factN) : `\\approx ${factN.toExponential(4)}`;
    const steps: CalculusStep[] = [
      {
        title: `1. Combinaison (tirage simultané sans ordre)`,
        ruleBadge: 'C(n,k)',
        detail: `Nombre de sous-ensembles de k = ${k} éléments pris parmi n = ${n} :`,
        tex: `\\binom{${n}}{${k}} = \\dfrac{${n}!}{${k}!(${n}-${k})!} = ${comb.toLocaleString('fr-FR').replace(/\s/g, '\\,')}`,
      },
      {
        title: '2. Arrangement (tirage successif sans remise, avec ordre)',
        ruleBadge: 'A(n,k)',
        detail: `Nombre de k-listes d’éléments distincts parmi ${n} :`,
        tex: `A_{${n}}^{${k}} = \\dfrac{${n}!}{(${n}-${k})!} = ${arr.toLocaleString('fr-FR').replace(/\s/g, '\\,')}`,
      },
      {
        title: '3. k-uplet (tirage successif avec remise) & Factorielle',
        ruleBadge: 'n^k',
        detail: `Permutations de ${n} éléments et listes avec remise de taille ${k} :`,
        tex: `${n}! = ${factStr} \\qquad ${n}^{${k}} = ${puplet.toLocaleString('fr-FR').replace(/\s/g, '\\,')}`,
      },
    ];
    const summaryLatex = `\\binom{${n}}{${k}} = ${comb} \\qquad A_{${n}}^{${k}} = ${arr}`;
    return {
      subMode,
      summaryLatex,
      steps,
      markdownSnippet: `\n$$${summaryLatex}$$\n`,
    };
  }

  if (subMode === 'binomial') {
    const n = Math.max(1, Math.min(200, Math.floor(opts.n ?? 10)));
    const p = Math.max(0, Math.min(1, opts.p ?? 0.5));
    const k = Math.max(0, Math.min(n, Math.floor(opts.k ?? Math.round(n * p))));
    const a = Math.max(0, Math.min(n, Math.floor(opts.a ?? 0)));
    const b = Math.max(a, Math.min(n, Math.floor(opts.b ?? k)));

    const mean = n * p;
    const variance = n * p * (1 - p);
    const std = Math.sqrt(variance);
    const pEqK = binomialPmf(n, p, k);
    let pRange = 0;
    const bars: ProbabilityBinomialBar[] = [];
    for (let i = 0; i <= n; i += 1) {
      const pr = binomialPmf(n, p, i);
      const inRange = i >= a && i <= b;
      if (inRange) pRange += pr;
      bars.push({ k: i, prob: pr, inRange });
    }

    const steps: CalculusStep[] = [
      {
        title: '1. Paramètres & Indicateurs',
        ruleBadge: 'X ~ B(n, p)',
        detail: `Pour X suivant B(${n} ; ${fmtNum(p)}) : espérance E(X) = np, variance V(X) = np(1-p), écart-type σ = √V(X).`,
        tex: `E(X) = ${fmtNum(mean)} \\qquad V(X) = ${fmtNum(variance)} \\qquad \\sigma(X) \\approx ${fmtNum(std)}`,
      },
      {
        title: `2. Probabilité ponctuelle P(X = ${k})`,
        ruleBadge: 'C(n,k) p^k (1-p)^(n-k)',
        detail: `Combinaison × succès^${k} × échecs^${n - k} :`,
        tex: `P(X = ${k}) = \\binom{${n}}{${k}} (${fmtNum(p)})^{${k}} (${fmtNum(1 - p)})^{${n - k}} \\approx ${fmtNum(pEqK, 5)}`,
      },
      {
        title: `3. Probabilité sur l’intervalle [${a} ; ${b}]`,
        ruleBadge: 'Somme cumulée',
        detail: `Somme de P(X = i) pour ${a} ≤ i ≤ ${b} :`,
        tex: `P(${a} \\le X \\le ${b}) = \\sum_{i=${a}}^{${b}} P(X=i) \\approx ${fmtNum(pRange, 5)}\\;(${fmtNum(pRange * 100, 2)}\\%)`,
      },
    ];
    const summaryLatex = `X \\sim \\mathcal{B}(${n};\\,${fmtNum(p)}) \\implies E(X)=${fmtNum(mean)},\\; P(${a}\\le X\\le ${b})\\approx ${fmtNum(pRange, 4)}`;
    return {
      subMode,
      summaryLatex,
      steps,
      binomialBars: bars.slice(0, 60),
      markdownSnippet: `\n$$${summaryLatex}$$\n$$P(X=${k}) \\approx ${fmtNum(pEqK, 5)}$$\n`,
    };
  }

  if (subMode === 'normal') {
    const mu = Number.isFinite(opts.mu) ? (opts.mu as number) : 0;
    const sigma = Math.max(1e-4, Number.isFinite(opts.sigma) ? (opts.sigma as number) : 1);
    const rawA = Number.isFinite(opts.a) ? (opts.a as number) : mu - sigma;
    const rawB = Number.isFinite(opts.b) ? (opts.b as number) : mu + sigma;
    const a = Math.min(rawA, rawB);
    const b = Math.max(rawA, rawB);
    const za = (a - mu) / sigma;
    const zb = (b - mu) / sigma;
    const pBetween = Math.max(0, Math.min(1, normalCdf(b, mu, sigma) - normalCdf(a, mu, sigma)));
    const pLessB = normalCdf(b, mu, sigma);
    const pMoreA = 1 - normalCdf(a, mu, sigma);

    const loX = mu - 4 * sigma;
    const hiX = mu + 4 * sigma;
    const points: ProbabilityNormalPoint[] = [];
    const nPts = 120;
    for (let i = 0; i <= nPts; i += 1) {
      const x = loX + (i / nPts) * (hiX - loX);
      const z = (x - mu) / sigma;
      const y = (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
      points.push({ x, y, inRange: x >= a && x <= b });
    }

    const steps: CalculusStep[] = [
      {
        title: '1. Changement de variable centré-réduit Z',
        ruleBadge: 'Z = (X - μ)/σ',
        detail: `On se ramène à la loi normale centrée réduite N(0, 1) pour utiliser la fonction de répartition Φ.`,
        tex: `z_a = \\dfrac{${fmtNum(a)} - ${fmtNum(mu)}}{${fmtNum(sigma)}} \\approx ${fmtNum(za, 3)} \\qquad z_b = \\dfrac{${fmtNum(b)} - ${fmtNum(mu)}}{${fmtNum(sigma)}} \\approx ${fmtNum(zb, 3)}`,
      },
      {
        title: `2. Probabilité P(${fmtNum(a)} ≤ X ≤ ${fmtNum(b)})`,
        ruleBadge: 'Φ(z_b) - Φ(z_a)',
        detail: `Aire sous la courbe en cloche entre a = ${fmtNum(a)} et b = ${fmtNum(b)} :`,
        tex: `P(${fmtNum(a)} \\le X \\le ${fmtNum(b)}) = \\Phi(${fmtNum(zb, 2)}) - \\Phi(${fmtNum(za, 2)}) \\approx ${fmtNum(pBetween, 5)}\\;(${fmtNum(pBetween * 100, 2)}\\%)`,
      },
      {
        title: '3. Queues de distribution & Règle des 68-95-99,7 %',
        ruleBadge: 'Repères',
        detail: `P(X ≤ ${fmtNum(b)}) ≈ ${fmtNum(pLessB, 4)} · P(X ≥ ${fmtNum(a)}) ≈ ${fmtNum(pMoreA, 4)} · Rappel : [μ±σ] ≈ 68,27%, [μ±2σ] ≈ 95,45%, [μ±3σ] ≈ 99,73%.`,
        tex: `P(\\mu - \\sigma \\le X \\le \\mu + \\sigma) \\approx 0.6827 \\qquad P(\\mu - 2\\sigma \\le X \\le \\mu + 2\\sigma) \\approx 0.9545`,
      },
    ];
    const summaryLatex = `X \\sim \\mathcal{N}(${fmtNum(mu)};\\,${fmtNum(sigma)}^2) \\implies P(${fmtNum(a)} \\le X \\le ${fmtNum(b)}) \\approx ${fmtNum(pBetween, 4)}`;
    return {
      subMode,
      summaryLatex,
      steps,
      normalCurve: { mu, sigma, a, b, points },
      markdownSnippet: `\n$$${summaryLatex}$$\n`,
    };
  }

  // Weighted probability tree + Bayes
  const pA = Math.max(0, Math.min(1, opts.pA ?? 0.4));
  const pNotA = 1 - pA;
  const pBA = Math.max(0, Math.min(1, opts.pBgivenA ?? 0.8));
  const pNotBA = 1 - pBA;
  const pBNotA = Math.max(0, Math.min(1, opts.pBgivenNotA ?? 0.15));
  const pNotBNotA = 1 - pBNotA;
  const pAB = pA * pBA;
  const pANotB = pA * pNotBA;
  const pNotAB = pNotA * pBNotA;
  const pNotANotB = pNotA * pNotBNotA;
  const pB = pAB + pNotAB;
  const pAByB = pB > 1e-12 ? pAB / pB : 0;
  const lblA = (opts.labelA || 'A').replace(/[^A-Za-z0-9_]/g, '') || 'A';
  const lblB = (opts.labelB || 'B').replace(/[^A-Za-z0-9_]/g, '') || 'B';

  const treeMermaid = [
    'flowchart LR',
    `  Root(("Ω")) -->|"${fmtNum(pA, 3)}"| A["${lblA}"]`,
    `  Root -->|"${fmtNum(pNotA, 3)}"| NA["non-${lblA}"]`,
    `  A -->|"${fmtNum(pBA, 3)}"| AB["${lblA} ∩ ${lblB} (${fmtNum(pAB, 4)})"]`,
    `  A -->|"${fmtNum(pNotBA, 3)}"| ANB["${lblA} ∩ non-${lblB} (${fmtNum(pANotB, 4)})"]`,
    `  NA -->|"${fmtNum(pBNotA, 3)}"| NAB["non-${lblA} ∩ ${lblB} (${fmtNum(pNotAB, 4)})"]`,
    `  NA -->|"${fmtNum(pNotBNotA, 3)}"| NANB["non-${lblA} ∩ non-${lblB} (${fmtNum(pNotANotB, 4)})"]`,
  ].join('\n');

  const steps: CalculusStep[] = [
    {
      title: '1. Probabilités des branches & feuilles (produit des poids)',
      ruleBadge: 'P(A ∩ B) = P(A)·P_A(B)',
      detail: `Chaque chemin multiplie les probabilités rencontrées ; la somme des feuilles vaut 1.`,
      tex: `P(${lblA} \\cap ${lblB}) = ${fmtNum(pA, 3)} \\times ${fmtNum(pBA, 3)} = ${fmtNum(pAB, 4)} \\qquad P(\\overline{${lblA}} \\cap ${lblB}) = ${fmtNum(pNotAB, 4)}`,
    },
    {
      title: '2. Formule des Probabilités Totales',
      ruleBadge: 'Partition {A, Ā}',
      detail: `On additionne tous les chemins menant à ${lblB} :`,
      tex: `P(${lblB}) = P(${lblA} \\cap ${lblB}) + P(\\overline{${lblA}} \\cap ${lblB}) = ${fmtNum(pAB, 4)} + ${fmtNum(pNotAB, 4)} = ${fmtNum(pB, 4)}`,
    },
    {
      title: `3. Probabilité conditionnelle inverse (Formule de Bayes)`,
      ruleBadge: 'Bayes',
      detail: `Sachant ${lblB} réalisé, probabilité que ${lblA} ait eu lieu :`,
      tex: `P_{${lblB}}(${lblA}) = \\dfrac{P(${lblA} \\cap ${lblB})}{P(${lblB})} = \\dfrac{${fmtNum(pAB, 4)}}{${fmtNum(pB, 4)}} \\approx ${fmtNum(pAByB, 4)}\\;(${fmtNum(pAByB * 100, 2)}\\%)`,
    },
  ];
  const summaryLatex = `P(${lblB}) = ${fmtNum(pB, 4)} \\qquad P_{${lblB}}(${lblA}) \\approx ${fmtNum(pAByB, 4)}`;
  return {
    subMode,
    summaryLatex,
    steps,
    treeMermaid,
    markdownSnippet: `\n$$${summaryLatex}$$\n\n\`\`\`mermaid\n${treeMermaid}\n\`\`\`\n`,
  };
}

/**
 * Parse un polynôme sous forme de coefficients (`1, -6, 11, -6`) ou d'expression (`x^3 - 6x^2 + 11x - 6`).
 */
export function parsePolynomialCoeffs(raw: string): number[] | null {
  const clean = raw.trim().replace(/,/g, ' ');
  if (!clean) return null;
  if (/^[\s0-9.+\-]+$/.test(clean) && !/[xX]/.test(clean)) {
    const nums = raw
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => Number(s));
    if (nums.length >= 2 && nums.every((n) => Number.isFinite(n))) {
      return nums;
    }
  }
  const normalized = raw
    .replace(/\s+/g, '')
    .replace(/\*/g, '')
    .replace(/−/g, '-')
    .replace(/([0-9)])([xX])/g, '$1*$2');
  const exprClean = normalized.replace(/\*/g, '');
  const withLeadPlus = exprClean.startsWith('+') || exprClean.startsWith('-') ? exprClean : `+${exprClean}`;
  const terms = withLeadPlus.match(/[+-][^+-]+/g);
  if (!terms || terms.length === 0) return null;
  const map = new Map<number, number>();
  let maxDeg = 0;
  for (const t of terms) {
    const m = t.match(/^([+-])(?:(\d+(?:\.\d+)?))?(?:[xX](?:\^(\d+))?)?$/);
    if (!m || (!m[2] && !t.toLowerCase().includes('x'))) return null;
    const sign = m[1] === '-' ? -1 : 1;
    const coef = m[2] !== undefined ? Number(m[2]) : 1;
    const hasX = t.toLowerCase().includes('x');
    const deg = hasX ? (m[3] !== undefined ? Number(m[3]) : 1) : 0;
    if (!Number.isFinite(coef) || !Number.isInteger(deg) || deg > 12) return null;
    maxDeg = Math.max(maxDeg, deg);
    map.set(deg, (map.get(deg) ?? 0) + sign * coef);
  }
  if (maxDeg < 1) return null;
  const coeffs: number[] = [];
  for (let d = maxDeg; d >= 0; d -= 1) {
    coeffs.push(map.get(d) ?? 0);
  }
  return coeffs;
}

export function coeffsToPolyLatex(coeffs: number[], variable = 'x'): string {
  const deg = coeffs.length - 1;
  const parts: string[] = [];
  coeffs.forEach((c, idx) => {
    const d = deg - idx;
    if (Math.abs(c) < 1e-10) return;
    const absC = Math.abs(c);
    const signStr = parts.length === 0 ? (c < 0 ? '-' : '') : c < 0 ? ' - ' : ' + ';
    const numStr = d === 0 || Math.abs(absC - 1) > 1e-9 ? fmtNum(absC, 4) : '';
    const varStr = d === 0 ? '' : d === 1 ? variable : `${variable}^{${d}}`;
    parts.push(`${signStr}${numStr}${varStr}`);
  });
  return parts.length > 0 ? parts.join('') : '0';
}

function extendedGcd(a: number, b: number): { g: number; u: number; v: number; steps: Array<{ a: number; b: number; q: number; r: number }> } {
  const divSteps: Array<{ a: number; b: number; q: number; r: number }> = [];
  let r0 = Math.abs(Math.trunc(a));
  let r1 = Math.abs(Math.trunc(b));
  let s0 = a >= 0 ? 1 : -1;
  let s1 = 0;
  let t0 = 0;
  let t1 = b >= 0 ? 1 : -1;
  while (r1 !== 0) {
    const q = Math.floor(r0 / r1);
    const r2 = r0 - q * r1;
    divSteps.push({ a: r0, b: r1, q, r: r2 });
    const s2 = s0 - q * s1;
    const t2 = t0 - q * t1;
    r0 = r1;
    r1 = r2;
    s0 = s1;
    s1 = s2;
    t0 = t1;
    t1 = t2;
  }
  return { g: r0, u: s0, v: t0, steps: divSteps };
}

function modPow(base: number, exp: number, mod: number): number {
  if (mod <= 1) return 0;
  let res = 1;
  let b = ((base % mod) + mod) % mod;
  let e = Math.max(0, Math.floor(exp));
  while (e > 0) {
    if (e % 2 === 1) res = (res * b) % mod;
    b = (b * b) % mod;
    e = Math.floor(e / 2);
  }
  return res;
}

function factorizeInt(n: number): Array<{ prime: number; exp: number }> {
  let rem = Math.abs(Math.trunc(n));
  const out: Array<{ prime: number; exp: number }> = [];
  for (let p = 2; p * p <= rem; p += 1) {
    if (rem % p === 0) {
      let exp = 0;
      while (rem % p === 0) {
        rem /= p;
        exp += 1;
      }
      out.push({ prime: p, exp });
    }
  }
  if (rem > 1) out.push({ prime: rem, exp: 1 });
  return out;
}

export function computeArithmeticHornerWithSteps(opts: {
  subMode: ArithmeticSubMode;
  polyInput?: string;
  x0?: number;
  a?: number;
  b?: number;
  c?: number;
  modN?: number;
  powerK?: number;
}): ArithmeticCalcResult | null {
  const subMode = opts.subMode;

  if (subMode === 'horner') {
    const coeffs = parsePolynomialCoeffs(opts.polyInput ?? 'x^3 - 6*x^2 + 11*x - 6');
    const x0 = Number.isFinite(opts.x0) ? (opts.x0 as number) : 2;
    if (!coeffs || coeffs.length < 2) return null;

    const products: (number | null)[] = [null];
    const results: number[] = [coeffs[0]];
    for (let i = 1; i < coeffs.length; i += 1) {
      const prod = results[i - 1] * x0;
      products.push(prod);
      results.push(coeffs[i] + prod);
    }
    const quotientCoeffs = results.slice(0, -1);
    const remainder = results[results.length - 1];
    const polyLatex = coeffsToPolyLatex(coeffs);
    const quotientLatex = coeffsToPolyLatex(quotientCoeffs);
    const factorTerm = x0 === 0 ? 'x' : x0 > 0 ? `(x - ${fmtNum(x0)})` : `(x + ${fmtNum(-x0)})`;
    const isRoot = Math.abs(remainder) < 1e-8;

    const steps: CalculusStep[] = [
      {
        title: `1. Initialisation du schéma d'Horner en x₀ = ${fmtNum(x0)}`,
        ruleBadge: `P(x) ÷ ${factorTerm}`,
        detail: `On place les coefficients de P(x) par degré décroissant (${coeffs.map((c) => fmtNum(c)).join(', ')}) et on abaisse le coefficient dominant aₙ = ${fmtNum(coeffs[0])}.`,
        tex: `P(x) = ${polyLatex}`,
      },
      {
        title: '2. Descente & Multiplications itératives par x₀',
        ruleBadge: 'b_k = a_k + b_{k-1}·x₀',
        detail: `À chaque colonne : on multiplie le résultat précédent par ${fmtNum(x0)}, puis on additionne verticalement avec le coefficient de P.`,
        tex: `Q(x) = ${quotientLatex} \\qquad R = P(${fmtNum(x0)}) = ${fmtNum(remainder)}`,
      },
      {
        title: isRoot ? '3. Factorisation exacte (R = 0 : racine trouvée !)' : '3. Division euclidienne avec reste non nul',
        ruleBadge: isRoot ? 'P(x₀) = 0' : 'P(x) = (x-x₀)Q(x) + R',
        detail: isRoot
          ? `${fmtNum(x0)} est racine de P(x), donc P(x) se factorise exactement par ${factorTerm}.`
          : `R = ${fmtNum(remainder)} ≠ 0, donc P(x₀) = ${fmtNum(remainder)}.`,
        tex: isRoot
          ? `P(x) = ${factorTerm}\\left(${quotientLatex}\\right)`
          : `P(x) = ${factorTerm}\\left(${quotientLatex}\\right) ${remainder >= 0 ? `+ ${fmtNum(remainder)}` : `- ${fmtNum(-remainder)}`}`,
      },
    ];

    if (isRoot && quotientCoeffs.length === 3) {
      const [qa, qb, qc] = quotientCoeffs;
      const delta = qb * qb - 4 * qa * qc;
      if (Math.abs(qa) > 1e-10) {
        if (delta >= 0) {
          const r1 = (-qb - Math.sqrt(delta)) / (2 * qa);
          const r2 = (-qb + Math.sqrt(delta)) / (2 * qa);
          steps.push({
            title: '4. Factorisation complète de Q(x) (trinôme du 2ⁿᵈ degré)',
            ruleBadge: `Δ = ${fmtNum(delta)} ≥ 0`,
            detail: `Discriminant Δ = ${fmtNum(delta)} : les deux autres racines réelles sont ${fmtNum(r1)} et ${fmtNum(r2)}.`,
            tex: `S_{\\mathbb{R}} = \\{${fmtNum(x0)};\\; ${fmtNum(r1)};\\; ${fmtNum(r2)}\\}`,
          });
        } else {
          const re = -qb / (2 * qa);
          const im = Math.sqrt(-delta) / (2 * qa);
          steps.push({
            title: '4. Racines complexes conjuguées dans ℂ',
            ruleBadge: `Δ = ${fmtNum(delta)} < 0`,
            detail: `Discriminant négatif : Q(x) admet deux racines complexes conjuguées.`,
            tex: `S_{\\mathbb{C}} = \\left\\{${fmtNum(x0)};\\; ${fmtNum(re)} - ${fmtNum(im)}i;\\; ${fmtNum(re)} + ${fmtNum(im)}i\\right\\}`,
          });
        }
      }
    }

    const summaryLatex = isRoot
      ? `${polyLatex} = ${factorTerm}\\left(${quotientLatex}\\right)`
      : `P(${fmtNum(x0)}) = ${fmtNum(remainder)}`;

    return {
      subMode,
      summaryLatex,
      steps,
      hornerTable: {
        coeffs,
        x0,
        products,
        results,
        quotientCoeffs,
        remainder,
        quotientLatex,
        polyLatex,
      },
      markdownSnippet: `\n$$${summaryLatex}$$\n`,
    };
  }

  if (subMode === 'euclid') {
    const a = Math.trunc(opts.a ?? 168);
    const b = Math.trunc(opts.b ?? 120);
    const c = opts.c !== undefined && Number.isFinite(opts.c) ? Math.trunc(opts.c) : null;
    if (a === 0 && b === 0) return null;

    const { g, u, v, steps: divSteps } = extendedGcd(a, b);
    const lcm = g > 0 ? Math.abs(a * b) / g : 0;
    const steps: CalculusStep[] = [
      {
        title: `1. Algorithme d'Euclide : divisions successives`,
        ruleBadge: 'PGCD',
        detail: `Le dernier reste non nul donne pgcd(${a}, ${b}) = ${g}.`,
        tex: divSteps.map((s) => `${s.a} = ${s.b} \\times ${s.q} + ${s.r}`).join(' \\\\ ') || `\\operatorname{pgcd}(${a}, ${b}) = ${g}`,
      },
      {
        title: '2. Identité de Bézout (Euclide étendu) & PPCM',
        ruleBadge: 'au + bv = d',
        detail: `Un couple de coefficients de Bézout est (u, v) = (${u}, ${v}) car (${a})·(${u}) + (${b})·(${v}) = ${a * u + b * v}.`,
        tex: `${a} \\times (${u}) + ${b} \\times (${v}) = ${g} \\qquad \\operatorname{ppcm}(${a}, ${b}) = ${lcm}`,
      },
    ];

    if (c !== null) {
      if (c % g === 0) {
        const mult = c / g;
        const xp = u * mult;
        const yp = v * mult;
        const stepX = b / g;
        const stepY = a / g;
        steps.push({
          title: `3. Équation diophantienne ${a}x + ${b}y = ${c}`,
          ruleBadge: `${g} | ${c}`,
          detail: `Comme d = ${g} divise ${c}, une solution particulière est (${xp}, ${yp}).`,
          tex: `S = \\left\\{(${xp} + ${stepX}k\\,;\\; ${yp} - ${stepY}k) \\mid k \\in \\mathbb{Z}\\right\\}`,
        });
      } else {
        steps.push({
          title: `3. Équation diophantienne ${a}x + ${b}y = ${c}`,
          ruleBadge: `${g} ∤ ${c}`,
          detail: `Comme pgcd(${a}, ${b}) = ${g} ne divise pas ${c}, l'équation n'admet aucune solution entière.`,
          tex: `S = \\emptyset`,
        });
      }
    }

    const summaryLatex = `\\operatorname{pgcd}(${a}, ${b}) = ${g} \\qquad (${a})(${u}) + (${b})(${v}) = ${g}`;
    return {
      subMode,
      summaryLatex,
      steps,
      markdownSnippet: `\n$$${summaryLatex}$$\n`,
    };
  }

  // Congruence mod n + fast modular power
  const a = Math.trunc(opts.a ?? 7);
  const b = Math.trunc(opts.b ?? 3);
  const n = Math.max(2, Math.trunc(opts.modN ?? 11));
  const k = Math.max(0, Math.trunc(opts.powerK ?? 10));
  const { g, u } = extendedGcd(a, n);
  const solvable = b % g === 0;
  const powRes = modPow(a, k, n);
  const factors = factorizeInt(n);
  const factorLatex = factors.map((f) => (f.exp > 1 ? `${f.prime}^{${f.exp}}` : `${f.prime}`)).join(' \\times ');

  let solTex = 'S = \\emptyset';
  let solDetail = `pgcd(${a}, ${n}) = ${g} ne divise pas ${b}, donc pas de solution.`;
  if (solvable) {
    const nRed = n / g;
    const bRed = b / g;
    const { u: inv } = extendedGcd(a / g, nRed);
    const x0 = (((inv * bRed) % nRed) + nRed) % nRed;
    if (g === 1) {
      const aInv = ((u % n) + n) % n;
      solTex = `a^{-1} \\equiv ${aInv} \\pmod{${n}} \\implies x \\equiv ${x0} \\pmod{${n}}`;
      solDetail = `Comme pgcd(${a}, ${n}) = 1, ${a} est inversible modulo ${n} (inverse = ${aInv}).`;
    } else {
      const sols = Array.from({ length: g }, (_, idx) => x0 + idx * nRed);
      solTex = `x \\equiv ${x0} \\pmod{${nRed}} \\quad (${sols.join(', ')}\\pmod{${n}})`;
      solDetail = `pgcd(${a}, ${n}) = ${g} divise ${b} : ${g} classes solutions modulo ${n}.`;
    }
  }

  const steps: CalculusStep[] = [
    {
      title: `1. Résolution de ${a}x ≡ ${b} (mod ${n})`,
      ruleBadge: `pgcd = ${g}`,
      detail: solDetail,
      tex: solTex,
    },
    {
      title: `2. Puissance modulaire rapide ${a}^${k} (mod ${n})`,
      ruleBadge: 'Exponentiation rapide',
      detail: `Par réductions successives modulo ${n} :`,
      tex: `${a}^{${k}} \\equiv ${powRes} \\pmod{${n}}`,
    },
    {
      title: `3. Décomposition en facteurs premiers de n = ${n}`,
      ruleBadge: factors.length === 1 && factors[0].exp === 1 ? 'Nombre premier' : 'Factorisation',
      detail: factors.length === 1 && factors[0].exp === 1 ? `${n} est premier.` : `${n} se factorise en produit de facteurs premiers :`,
      tex: `${n} = ${factorLatex}`,
    },
  ];
  const summaryLatex = `${a}^{${k}} \\equiv ${powRes} \\pmod{${n}} \\qquad ${solvable ? solTex : `${a}x \\equiv ${b}\\pmod{${n}}:\\;\\emptyset`}`;
  return {
    subMode,
    summaryLatex,
    steps,
    markdownSnippet: `\n$$${summaryLatex}$$\n`,
  };
}
