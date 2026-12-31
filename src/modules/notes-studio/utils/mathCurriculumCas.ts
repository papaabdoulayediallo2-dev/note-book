import type { CalculusStep } from './calculusStepsEngine.ts';
import { evalSafeMathVars } from './editorHelpers.ts';

function fmtNum(n: number, dec = 4): string {
  if (!Number.isFinite(n)) return '?';
  if (Math.abs(n) < 1e-9) return '0';
  if (Math.abs(n - Math.round(n)) < 1e-7) return String(Math.round(n));
  return Number(n.toFixed(dec)).toString();
}

function fmtSigned(n: number, suffix = ''): string {
  if (Math.abs(n) < 1e-9) return '';
  const sign = n >= 0 ? ' + ' : ' - ';
  const abs = Math.abs(n);
  if (suffix && Math.abs(abs - 1) < 1e-7) return `${sign}${suffix}`;
  return `${sign}${fmtNum(abs)}${suffix}`;
}

function formatComplexTex(re: number, im: number): string {
  const rZ = Math.abs(re) < 1e-8 ? 0 : re;
  const iZ = Math.abs(im) < 1e-8 ? 0 : im;
  if (rZ === 0 && iZ === 0) return '0';
  if (iZ === 0) return fmtNum(rZ);
  const imCoeff = Math.abs(Math.abs(iZ) - 1) < 1e-7 ? '' : fmtNum(Math.abs(iZ));
  if (rZ === 0) return `${iZ < 0 ? '-' : ''}${imCoeff}i`;
  return `${fmtNum(rZ)} ${iZ < 0 ? '-' : '+'} ${imCoeff}i`;
}

function formatAnglePiLatex(rad: number): string {
  // Normalize into (-pi, pi]
  let a = rad;
  while (a <= -Math.PI + 1e-9) a += 2 * Math.PI;
  while (a > Math.PI + 1e-9) a -= 2 * Math.PI;
  const known: Array<[number, string]> = [
    [0, '0'],
    [Math.PI / 6, '\\frac{\\pi}{6}'],
    [-Math.PI / 6, '-\\frac{\\pi}{6}'],
    [Math.PI / 4, '\\frac{\\pi}{4}'],
    [-Math.PI / 4, '-\\frac{\\pi}{4}'],
    [Math.PI / 3, '\\frac{\\pi}{3}'],
    [-Math.PI / 3, '-\\frac{\\pi}{3}'],
    [Math.PI / 2, '\\frac{\\pi}{2}'],
    [-Math.PI / 2, '-\\frac{\\pi}{2}'],
    [(2 * Math.PI) / 3, '\\frac{2\\pi}{3}'],
    [-(2 * Math.PI) / 3, '-\\frac{2\\pi}{3}'],
    [(3 * Math.PI) / 4, '\\frac{3\\pi}{4}'],
    [-(3 * Math.PI) / 4, '-\\frac{3\\pi}{4}'],
    [(5 * Math.PI) / 6, '\\frac{5\\pi}{6}'],
    [-(5 * Math.PI) / 6, '-\\frac{5\\pi}{6}'],
    [Math.PI, '\\pi'],
  ];
  for (const [val, tex] of known) {
    if (Math.abs(a - val) < 1e-3) return tex;
  }
  return `${fmtNum(a, 3)}\\text{ rad}`;
}

export interface ParsedComplexNum {
  re: number;
  im: number;
}

/**
 * Parse a complex number written as `a + bi`, `3 - 4i`, `2i`, `-5`, `i*sqrt(3)`, `2*cos(pi/4)+2*i*sin(pi/4)`.
 */
export function parseComplexInput(raw: string): ParsedComplexNum | null {
  let clean = raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(([^)]+)\)/g, 'sqrt($1)')
    .replace(/√(\d+(?:\.\d+)?)/g, 'sqrt($1)');
  if (!clean) return null;
  // Evaluate at i=0 -> Re, and i=1 minus Re -> Im (works cleanly for any linear expression in i!)
  const re = evalSafeMathVars(clean, { i: 0 });
  const at1 = evalSafeMathVars(clean, { i: 1 });
  if (re === null || at1 === null) return null;
  const im = at1 - re;
  if (!Number.isFinite(re) || !Number.isFinite(im)) return null;
  return { re, im };
}

function complexSqrtPair(re: number, im: number): [ParsedComplexNum, ParsedComplexNum] {
  const mod = Math.hypot(re, im);
  const xAbs = Math.sqrt(Math.max(0, (mod + re) / 2));
  const yAbs = Math.sqrt(Math.max(0, (mod - re) / 2));
  const x = xAbs;
  const y = im >= 0 ? yAbs : -yAbs;
  return [
    { re: x, im: y },
    { re: -x, im: -y },
  ];
}

// ── 1. Nombres Complexes (Cours Terminale S) ────────────────────────────────

export interface ComplexCalcResult {
  subMode: 'single' | 'ops' | 'quadratic' | 'geometry' | 'transform';
  summaryLatex: string;
  steps: CalculusStep[];
  pointsToPlot: Array<{ label: string; re: number; im: number; color: string }>;
  markdownSnippet: string;
}

export function computeComplexCalcWithSteps(opts: {
  subMode: 'single' | 'ops' | 'quadratic' | 'geometry' | 'transform';
  z1Raw: string;
  z2Raw?: string;
  z3Raw?: string;
  op?: 'add' | 'sub' | 'mul' | 'div';
  powerN?: number;
  rootN?: number;
  coefA?: string;
  coefB?: string;
  coefC?: string;
  transformA?: string;
  transformB?: string;
}): ComplexCalcResult | null {
  const steps: CalculusStep[] = [];
  const pointsToPlot: Array<{ label: string; re: number; im: number; color: string }> = [];

  if (opts.subMode === 'single') {
    const z = parseComplexInput(opts.z1Raw);
    if (!z) return null;
    const mod = Math.hypot(z.re, z.im);
    const arg = Math.atan2(z.im, z.re);
    const argTex = formatAnglePiLatex(arg);
    const nPow = Math.max(1, Math.min(100, Math.round(opts.powerN ?? 2)));
    const nRoot = Math.max(2, Math.min(12, Math.round(opts.rootN ?? 3)));
    const zTex = formatComplexTex(z.re, z.im);
    const conjTex = formatComplexTex(z.re, -z.im);

    pointsToPlot.push(
      { label: 'M(z)', re: z.re, im: z.im, color: '#38bdf8' },
      { label: "M'(z̄)", re: z.re, im: -z.im, color: '#f59e0b' },
    );

    steps.push({
      title: '1. Forme algébrique, Conjugué & Module',
      ruleBadge: 'Base dans ℂ',
      detail: `Pour z = ${zTex} : partie réelle Re(z) = ${fmtNum(z.re)}, partie imaginaire Im(z) = ${fmtNum(z.im)}.`,
      tex: `z = ${zTex}, \\quad \\overline{z} = ${conjTex}, \\quad |z| = \\sqrt{(${fmtNum(z.re)})^2 + (${fmtNum(z.im)})^2} = ${fmtNum(mod)}`,
    });

    if (mod > 1e-9) {
      steps.push({
        title: '2. Argument, Forme Trigonométrique & Exponentielle',
        ruleBadge: 'r·e^{iθ}',
        detail: `On factorise par |z| = ${fmtNum(mod)} pour identifier cos(θ) = ${fmtNum(z.re / mod)} et sin(θ) = ${fmtNum(z.im / mod)}.`,
        tex: `z = ${fmtNum(mod)}\\left(\\cos\\left(${argTex}\\right) + i\\sin\\left(${argTex}\\right)\\right) = ${fmtNum(mod)}e^{i\\left(${argTex}\\right)}`,
      });
    }

    // Moivre power z^n
    const powMod = Math.pow(mod, nPow);
    const powArg = arg * nPow;
    const powRe = powMod * Math.cos(powArg);
    const powIm = powMod * Math.sin(powArg);
    steps.push({
      title: `3. Puissance z^${nPow} (Formule de Moivre)`,
      ruleBadge: '(r·e^{iθ})ⁿ',
      detail: `Par la formule de Moivre : (cos θ + i sin θ)^n = cos(nθ) + i sin(nθ).`,
      tex: `z^{${nPow}} = (${fmtNum(mod)})^{${nPow}} e^{i \\cdot ${nPow} \\left(${argTex}\\right)} = ${formatComplexTex(powRe, powIm)}`,
    });

    // Square roots in C
    const [u1, u2] = complexSqrtPair(z.re, z.im);
    steps.push({
      title: '4. Racines carrées u = x + iy de z (u² = z)',
      ruleBadge: 'Système x, y',
      detail: `Résolution du système x² − y² = ${fmtNum(z.re)}, x² + y² = ${fmtNum(mod)} et 2xy = ${fmtNum(z.im)} (même signe que Im(z)) :`,
      tex: `u_1 = ${formatComplexTex(u1.re, u1.im)} \\qquad u_2 = ${formatComplexTex(u2.re, u2.im)}`,
    });

    // n-th roots
    if (mod > 1e-9) {
      const rn = Math.pow(mod, 1 / nRoot);
      const rootsList: string[] = [];
      for (let k = 0; k < nRoot; k += 1) {
        const th = (arg + 2 * Math.PI * k) / nRoot;
        const rk = rn * Math.cos(th);
        const ik = rn * Math.sin(th);
        rootsList.push(`w_${k} = ${fmtNum(rn)}e^{i(${formatAnglePiLatex(th)})} \\approx ${formatComplexTex(rk, ik)}`);
        pointsToPlot.push({ label: `w${k}`, re: rk, im: ik, color: '#10b981' });
      }
      steps.push({
        title: `5. Les ${nRoot} racines ${nRoot}-ièmes de z (w^${nRoot} = z)`,
        ruleBadge: 'Polygone régulier',
        detail: `Modules égaux à ${fmtNum(rn)}, arguments (θ + 2kπ)/${nRoot} pour k ∈ {0,…, ${nRoot - 1}} (leur somme est nulle) :`,
        tex: rootsList.join(' \\\\ '),
      });
    }

    const summaryLatex = `z = ${zTex} = ${fmtNum(mod)}e^{i(${argTex})}`;
    const mdLines = [
      `## Étude du nombre complexe $${zTex}$`,
      '',
      ...steps.map((s) => `### ${s.title}\n${s.detail}\n\n$$${s.tex}$$`),
    ];
    return { subMode: 'single', summaryLatex, steps, pointsToPlot, markdownSnippet: `\n${mdLines.join('\n\n')}\n` };
  }

  if (opts.subMode === 'ops') {
    const z1 = parseComplexInput(opts.z1Raw);
    const z2 = parseComplexInput(opts.z2Raw ?? '1-i');
    if (!z1 || !z2) return null;
    const z1T = formatComplexTex(z1.re, z1.im);
    const z2T = formatComplexTex(z2.re, z2.im);
    const op = opts.op ?? 'div';
    let res: ParsedComplexNum = { re: 0, im: 0 };
    let exprLabel = '';

    if (op === 'add') {
      res = { re: z1.re + z2.re, im: z1.im + z2.im };
      exprLabel = `(${z1T}) + (${z2T})`;
      steps.push({
        title: 'Addition des parties réelles et imaginaires',
        ruleBadge: 'z₁ + z₂',
        detail: `Re = ${fmtNum(z1.re)} + ${fmtNum(z2.re)}, Im = ${fmtNum(z1.im)} + ${fmtNum(z2.im)} :`,
        tex: `${exprLabel} = ${formatComplexTex(res.re, res.im)}`,
      });
    } else if (op === 'sub') {
      res = { re: z1.re - z2.re, im: z1.im - z2.im };
      exprLabel = `(${z1T}) - (${z2T})`;
      steps.push({
        title: 'Soustraction des parties réelles et imaginaires',
        ruleBadge: 'z₁ - z₂',
        detail: `Re = ${fmtNum(z1.re)} - ${fmtNum(z2.re)}, Im = ${fmtNum(z1.im)} - ${fmtNum(z2.im)} :`,
        tex: `${exprLabel} = ${formatComplexTex(res.re, res.im)}`,
      });
    } else if (op === 'mul') {
      res = {
        re: z1.re * z2.re - z1.im * z2.im,
        im: z1.re * z2.im + z1.im * z2.re,
      };
      exprLabel = `(${z1T})(${z2T})`;
      steps.push({
        title: 'Développement avec i² = −1',
        ruleBadge: 'z₁ × z₂',
        detail: `(ac − bd) + i(ad + bc) :`,
        tex: `${exprLabel} = (${fmtNum(z1.re * z2.re)} - ${fmtNum(z1.im * z2.im)}) + i(${fmtNum(z1.re * z2.im)} + ${fmtNum(z1.im * z2.re)}) = ${formatComplexTex(res.re, res.im)}`,
      });
    } else {
      const den = z2.re * z2.re + z2.im * z2.im;
      if (den < 1e-12) return null;
      const numRe = z1.re * z2.re + z1.im * z2.im;
      const numIm = z1.im * z2.re - z1.re * z2.im;
      res = { re: numRe / den, im: numIm / den };
      exprLabel = `\\frac{${z1T}}{${z2T}}`;
      const conj2T = formatComplexTex(z2.re, -z2.im);
      steps.push({
        title: '1. Multiplication par le conjugué du dénominateur',
        ruleBadge: 'Conjugué',
        detail: `On multiplie numérateur et dénominateur par z̄₂ = ${conj2T} (car z₂·z̄₂ = |z₂|² = ${fmtNum(den)}) :`,
        tex: `${exprLabel} = \\frac{(${z1T})(${conj2T})}{(${fmtNum(z2.re)})^2 + (${fmtNum(z2.im)})^2} = \\frac{${formatComplexTex(numRe, numIm)}}{${fmtNum(den)}} = ${formatComplexTex(res.re, res.im)}`,
      });
    }

    const rMod = Math.hypot(res.re, res.im);
    const rArg = formatAnglePiLatex(Math.atan2(res.im, res.re));
    steps.push({
      title: '2. Forme exponentielle du résultat',
      ruleBadge: '|Z| & arg(Z)',
      detail: `Module et argument du complexe obtenu :`,
      tex: `Z = ${formatComplexTex(res.re, res.im)} = ${fmtNum(rMod)}e^{i(${rArg})}`,
    });

    pointsToPlot.push(
      { label: 'z₁', re: z1.re, im: z1.im, color: '#3b82f6' },
      { label: 'z₂', re: z2.re, im: z2.im, color: '#f59e0b' },
      { label: 'Résultat', re: res.re, im: res.im, color: '#10b981' },
    );
    const summaryLatex = `${exprLabel} = ${formatComplexTex(res.re, res.im)}`;
    return {
      subMode: 'ops',
      summaryLatex,
      steps,
      pointsToPlot,
      markdownSnippet: `\n$$${summaryLatex}$$\n\n${steps.map((s) => `**${s.title}** : ${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n`,
    };
  }

  if (opts.subMode === 'quadratic') {
    const a = parseComplexInput(opts.coefA ?? '1');
    const b = parseComplexInput(opts.coefB ?? '-4');
    const c = parseComplexInput(opts.coefC ?? '13');
    if (!a || !b || !c || (Math.abs(a.re) < 1e-10 && Math.abs(a.im) < 1e-10)) return null;

    // Δ = b^2 - 4ac in C
    const b2Re = b.re * b.re - b.im * b.im;
    const b2Im = 2 * b.re * b.im;
    const ac4Re = 4 * (a.re * c.re - a.im * c.im);
    const ac4Im = 4 * (a.re * c.im + a.im * c.re);
    const dRe = b2Re - ac4Re;
    const dIm = b2Im - ac4Im;
    const deltaTex = formatComplexTex(dRe, dIm);

    steps.push({
      title: '1. Calcul du discriminant Δ = b² − 4ac dans ℂ',
      ruleBadge: 'Discriminant Δ',
      detail: `Équation (${formatComplexTex(a.re, a.im)})z² + (${formatComplexTex(b.re, b.im)})z + (${formatComplexTex(c.re, c.im)}) = 0 :`,
      tex: `\\Delta = (${formatComplexTex(b.re, b.im)})^2 - 4(${formatComplexTex(a.re, a.im)})(${formatComplexTex(c.re, c.im)}) = ${deltaTex}`,
    });

    const [deltaRoot] = complexSqrtPair(dRe, dIm);
    const deltaRootTex = formatComplexTex(deltaRoot.re, deltaRoot.im);
    steps.push({
      title: '2. Recherche d’une racine carrée δ de Δ (δ² = Δ)',
      ruleBadge: 'δ² = Δ',
      detail:
        Math.abs(dIm) < 1e-8 && dRe < 0
          ? `Δ = ${fmtNum(dRe)} = ${fmtNum(-dRe)}i² donc δ = i√${fmtNum(-dRe)} = ${deltaRootTex}.`
          : `Par résolution du système complexe x²−y² = ${fmtNum(dRe)}, x²+y² = ${fmtNum(Math.hypot(dRe, dIm))}, 2xy = ${fmtNum(dIm)} :`,
      tex: `\\delta = ${deltaRootTex}`,
    });

    const divBy2a = (nr: number, ni: number): ParsedComplexNum => {
      const ar = 2 * a.re;
      const ai = 2 * a.im;
      const den = ar * ar + ai * ai;
      return { re: (nr * ar + ni * ai) / den, im: (ni * ar - nr * ai) / den };
    };

    const z1 = divBy2a(-b.re - deltaRoot.re, -b.im - deltaRoot.im);
    const z2 = divBy2a(-b.re + deltaRoot.re, -b.im + deltaRoot.im);
    const z1T = formatComplexTex(z1.re, z1.im);
    const z2T = formatComplexTex(z2.re, z2.im);

    steps.push({
      title: '3. Calcul des solutions complexes z₁ et z₂',
      ruleBadge: 'z = (-b ± δ)/(2a)',
      detail: `Dans ℂ, toute équation du second degré admet deux racines (éventuellement confondues si Δ = 0) :`,
      tex: `z_1 = ${z1T} \\qquad z_2 = ${z2T}`,
    });

    pointsToPlot.push(
      { label: 'z₁', re: z1.re, im: z1.im, color: '#ef4444' },
      { label: 'z₂', re: z2.re, im: z2.im, color: '#10b981' },
    );
    const summaryLatex = `S = \\left\\{ ${z1T} \\;;\\; ${z2T} \\right\\}`;
    return {
      subMode: 'quadratic',
      summaryLatex,
      steps,
      pointsToPlot,
      markdownSnippet: `\n## Résolution dans $\\mathbb{C}$\n\n${steps.map((s) => `### ${s.title}\n${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n\n$$\\boxed{${summaryLatex}}$$\n`,
    };
  }

  if (opts.subMode === 'geometry') {
    const A = parseComplexInput(opts.z1Raw);
    const B = parseComplexInput(opts.z2Raw ?? '3+3i');
    const C = parseComplexInput(opts.z3Raw ?? '3-2i');
    if (!A || !B || !C) return null;

    // Ratio Z = (zA - zB) / (zC - zB)
    const numR = A.re - B.re;
    const numI = A.im - B.im;
    const denR = C.re - B.re;
    const denI = C.im - B.im;
    const denMod2 = denR * denR + denI * denI;
    if (denMod2 < 1e-12) return null;
    const qR = (numR * denR + numI * denI) / denMod2;
    const qI = (numI * denR - numR * denI) / denMod2;
    const qMod = Math.hypot(qR, qI);
    const qArg = Math.atan2(qI, qR);
    const AB = Math.hypot(numR, numI);
    const BC = Math.hypot(denR, denI);
    const AC = Math.hypot(A.re - C.re, A.im - C.im);

    steps.push({
      title: '1. Calcul des longueurs des côtés',
      ruleBadge: 'AB = |zB - zA|',
      detail: `Distances dans le repère orthonormé direct (O; u⃗, v⃗) :`,
      tex: `AB = ${fmtNum(AB)}, \\quad BC = ${fmtNum(BC)}, \\quad AC = ${fmtNum(AC)}`,
    });

    steps.push({
      title: '2. Quotient complexe Z = (zA − zB) / (zC − zB)',
      ruleBadge: 'Module & Angle',
      detail: `|Z| = BA/BC donne le rapport des longueurs, et arg(Z) donne l'angle orienté (BC⃗, BA⃗) :`,
      tex: `Z = ${formatComplexTex(qR, qI)} \\implies \\frac{BA}{BC} = ${fmtNum(qMod)}, \\quad \\left(\\overrightarrow{BC}, \\overrightarrow{BA}\\right) = ${formatAnglePiLatex(qArg)}\\;[2\\pi]`,
    });

    let nature = 'Triangle quelconque';
    const isIsoB = Math.abs(qMod - 1) < 1e-2;
    const isRightB = Math.abs(Math.abs(qArg) - Math.PI / 2) < 1e-2;
    const isFlat = Math.abs(qArg) < 1e-2 || Math.abs(Math.abs(qArg) - Math.PI) < 1e-2;
    if (isFlat) nature = 'Points A, B, C alignés !';
    else if (isIsoB && Math.abs(Math.abs(qArg) - Math.PI / 3) < 1e-2) nature = 'Triangle équilatéral';
    else if (isIsoB && isRightB) nature = 'Triangle rectangle et isocèle en B';
    else if (isRightB) nature = 'Triangle rectangle en B';
    else if (isIsoB) nature = 'Triangle isocèle en B';

    steps.push({
      title: '3. Nature géométrique de la figure',
      ruleBadge: 'Interprétation',
      detail: `Conclusion géométrique directe à partir du module et de l’argument de Z :`,
      tex: `\\text{Conclusion : } \\mathbf{${nature}}`,
    });

    pointsToPlot.push(
      { label: 'A', re: A.re, im: A.im, color: '#ef4444' },
      { label: 'B', re: B.re, im: B.im, color: '#3b82f6' },
      { label: 'C', re: C.re, im: C.im, color: '#10b981' },
    );

    return {
      subMode: 'geometry',
      summaryLatex: `\\frac{z_A - z_B}{z_C - z_B} = ${formatComplexTex(qR, qI)} \\implies \\text{${nature}}`,
      steps,
      pointsToPlot,
      markdownSnippet: `\n## Géométrie complexe ($A, B, C$)\n\n${steps.map((s) => `### ${s.title}\n${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n`,
    };
  }

  // Transform recognition: z' = a z + b
  const a = parseComplexInput(opts.transformA ?? '1+i');
  const b = parseComplexInput(opts.transformB ?? '-1-3i');
  if (!a || !b) return null;
  const aTex = formatComplexTex(a.re, a.im);
  const bTex = formatComplexTex(b.re, b.im);
  const aMod = Math.hypot(a.re, a.im);
  const aArg = Math.atan2(a.im, a.re);
  const aArgTex = formatAnglePiLatex(aArg);

  steps.push({
    title: '1. Forme complexe et écriture analytique (x\', y\')',
    ruleBadge: "z' = az + b",
    detail: `En posant z = x + iy et z' = x' + iy', on obtient les coordonnées de l'image :`,
    tex: `\\begin{cases} x' = ${fmtNum(a.re)}x ${fmtSigned(-a.im, 'y')} ${fmtSigned(b.re)} \\\\ y' = ${fmtNum(a.im)}x ${fmtSigned(a.re, 'y')} ${fmtSigned(b.im)} \\end{cases}`,
  });

  let summaryLatex = '';
  if (Math.abs(a.re - 1) < 1e-7 && Math.abs(a.im) < 1e-7) {
    summaryLatex = `\\text{Translation de vecteur } \\vec{u}(${fmtNum(b.re)}; ${fmtNum(b.im)})`;
    steps.push({
      title: '2. Identification : Translation',
      ruleBadge: 'a = 1',
      detail: `Comme a = 1, f est une translation de vecteur u⃗ d'affixe b = ${bTex}.`,
      tex: summaryLatex,
    });
  } else {
    // Center Ω = b / (1 - a)
    const dR = 1 - a.re;
    const dI = -a.im;
    const den = dR * dR + dI * dI;
    const omR = (b.re * dR + b.im * dI) / den;
    const omI = (b.im * dR - b.re * dI) / den;
    const omTex = formatComplexTex(omR, omI);
    pointsToPlot.push({ label: 'Ω (centre)', re: omR, im: omI, color: '#a855f7' });

    if (Math.abs(a.im) < 1e-7) {
      summaryLatex = `\\text{Homothétie } h\\left(\\Omega(${omTex}),\\, k=${fmtNum(a.re)}\\right)`;
      steps.push({
        title: '2. Identification : Homothétie',
        ruleBadge: 'a ∈ ℝ*\\{1}',
        detail: `Comme a = ${aTex} ∈ ℝ*\\{1}, f est une homothétie de centre Ω = b/(1−a) et de rapport k = a.`,
        tex: summaryLatex,
      });
    } else if (Math.abs(aMod - 1) < 1e-5) {
      summaryLatex = `\\text{Rotation } r\\left(\\Omega(${omTex}),\\, \\theta=${aArgTex}\\right)`;
      steps.push({
        title: '2. Identification : Rotation',
        ruleBadge: '|a| = 1',
        detail: `Comme a ∈ ℂ\\ℝ et |a| = 1, f est une rotation de centre Ω = b/(1−a) et d'angle θ = arg(a).`,
        tex: summaryLatex,
      });
    } else {
      summaryLatex = `\\text{Similitude directe } s\\left(\\Omega(${omTex}),\\, k=${fmtNum(aMod)},\\, \\theta=${aArgTex}\\right)`;
      steps.push({
        title: '2. Identification : Similitude directe plane',
        ruleBadge: '|a| ≠ 1',
        detail: `Comme a ∈ ℂ\\ℝ et |a| ≠ 1, f est une similitude directe de centre Ω, rapport k = |a| et angle θ = arg(a).`,
        tex: summaryLatex,
      });
    }
  }

  return {
    subMode: 'transform',
    summaryLatex,
    steps,
    pointsToPlot,
    markdownSnippet: `\n## Transformation complexe $z' = (${aTex})z + (${bTex})$\n\n${steps.map((s) => `### ${s.title}\n${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n`,
  };
}

// ── 2. Suites Numériques (SA, SG, Arithmético-géométrique, Récurrente) ─────

export interface SequenceCalcResult {
  kindLabel: string;
  explicitLatex: string;
  sumLatex: string;
  limitLatex: string;
  terms: Array<{ n: number; val: number }>;
  steps: CalculusStep[];
  chartCode: string;
  markdownSnippet: string;
}

export function computeSequenceWithSteps(opts: {
  mode: 'arith' | 'geom' | 'arith_geom' | 'recurrence';
  pIndex: number;
  uP: number;
  rOrQ: number; // reason r (arith), ratio q (geom), or coef a (arith_geom)
  bConst: number; // constant b for u_{n+1} = a*u_n + b
  nTarget: number;
  recurrenceExpr?: string; // for mode === 'recurrence', e.g. "(2*x+1)/(x+2)"
}): SequenceCalcResult | null {
  const p = Math.max(0, Math.round(opts.pIndex));
  const nT = Math.max(p + 1, Math.min(200, Math.round(opts.nTarget)));
  const uP = opts.uP;
  const steps: CalculusStep[] = [];
  const terms: Array<{ n: number; val: number }> = [];

  if (opts.mode === 'arith') {
    const r = opts.rOrQ;
    const u0 = uP - p * r;
    const uN = uP + (nT - p) * r;
    const sN = ((uP + uN) / 2) * (nT - p + 1);
    for (let k = p; k <= Math.min(p + 10, nT); k += 1) {
      terms.push({ n: k, val: uP + (k - p) * r });
    }
    const signB = fmtSigned(u0);
    const explicitLatex = `U_n = ${fmtNum(uP)} + (n - ${p})\\cdot(${fmtNum(r)}) = ${fmtNum(r)}n${signB}`;
    const sumLatex = `S = \\sum_{k=${p}}^{${nT}} U_k = \\frac{U_{${p}} + U_{${nT}}}{2}(${nT} - ${p} + 1) = ${fmtNum(sN)}`;
    const limitLatex =
      r > 0
        ? '\\lim_{n \\to +\\infty} U_n = +\\infty \\text{ (croissante)}'
        : r < 0
          ? '\\lim_{n \\to +\\infty} U_n = -\\infty \\text{ (décroissante)}'
          : `\\lim_{n \\to +\\infty} U_n = ${fmtNum(u0)} \\text{ (constante)}`;

    steps.push(
      {
        title: '1. Terme général Uₙ en fonction de n',
        ruleBadge: 'Uₙ = Uₚ + (n−p)r',
        detail: `Suite arithmétique de premier terme U_${p} = ${fmtNum(uP)} et de raison r = ${fmtNum(r)} :`,
        tex: explicitLatex,
      },
      {
        title: `2. Terme de rang n = ${nT} et Somme S`,
        ruleBadge: 'Somme SA',
        detail: `Nombre de termes : ${nT} − ${p} + 1 = ${nT - p + 1}. On applique S = (premier + dernier)/2 × nb_termes :`,
        tex: `U_{${nT}} = ${fmtNum(uN)} \\qquad ${sumLatex}`,
      },
      {
        title: '3. Sens de variation & Limite',
        ruleBadge: 'Signe de r',
        detail: `Puisque Uₙ₊₁ − Uₙ = r = ${fmtNum(r)}, la monotonie et la limite sont immédiates :`,
        tex: limitLatex,
      },
    );

    const chartLines = [
      'type=line',
      `title=Suite Arithmétique (r = ${fmtNum(r)})`,
      'xlabel=Rang n',
      'ylabel=U_n',
      ...terms.map((t) => `${t.n}, ${fmtNum(t.val)}`),
    ];
    return {
      kindLabel: 'Suite Arithmétique',
      explicitLatex,
      sumLatex,
      limitLatex,
      terms,
      steps,
      chartCode: chartLines.join('\n'),
      markdownSnippet: `\n## Suite Arithmétique ($r=${fmtNum(r)},\\, U_${p}=${fmtNum(uP)}$)\n\n${steps.map((s) => `### ${s.title}\n${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n`,
    };
  }

  if (opts.mode === 'geom') {
    const q = opts.rOrQ;
    const uN = uP * Math.pow(q, nT - p);
    const nb = nT - p + 1;
    const sN = Math.abs(q - 1) < 1e-9 ? uP * nb : uP * ((1 - Math.pow(q, nb)) / (1 - q));
    for (let k = p; k <= Math.min(p + 10, nT); k += 1) {
      terms.push({ n: k, val: uP * Math.pow(q, k - p) });
    }
    const explicitLatex = `V_n = ${fmtNum(uP)} \\cdot \\left(${fmtNum(q)}\\right)^{n - ${p}}`;
    const sumLatex =
      Math.abs(q - 1) < 1e-9
        ? `S = ${nb} \\cdot V_${p} = ${fmtNum(sN)}`
        : `S = V_${p} \\cdot \\frac{1 - (${fmtNum(q)})^{${nb}}}{1 - (${fmtNum(q)})} = ${fmtNum(sN)}`;
    const limitLatex =
      q > 1
        ? `\\lim_{n \\to +\\infty} V_n = ${uP >= 0 ? '+\\infty' : '-\\infty'}`
        : Math.abs(q) < 1
          ? '\\lim_{n \\to +\\infty} V_n = 0 \\text{ (convergente)}'
          : Math.abs(q - 1) < 1e-9
            ? `\\lim_{n \\to +\\infty} V_n = ${fmtNum(uP)}`
            : "\\lim_{n \\to +\\infty} V_n \\text{ n'existe pas (q } \\le -1\\text{)}";

    steps.push(
      {
        title: '1. Terme général Vₙ en fonction de n',
        ruleBadge: 'Vₙ = Vₚ·q^{n−p}',
        detail: `Suite géométrique de premier terme V_${p} = ${fmtNum(uP)} et de raison q = ${fmtNum(q)} :`,
        tex: explicitLatex,
      },
      {
        title: `2. Terme V_${nT} & Somme des ${nb} termes consécutifs`,
        ruleBadge: 'Somme SG',
        detail: `Formule S = Vₚ × (1 − q^(n−p+1)) / (1 − q) :`,
        tex: `V_{${nT}} = ${fmtNum(uN)} \\qquad ${sumLatex}`,
      },
      {
        title: '3. Limite de la suite géométrique',
        ruleBadge: 'Cas de q',
        detail: `Étude selon la position de la raison q par rapport à −1 et 1 :`,
        tex: limitLatex,
      },
    );

    const chartLines = [
      'type=line',
      `title=Suite Géométrique (q = ${fmtNum(q)})`,
      'xlabel=Rang n',
      'ylabel=V_n',
      ...terms.map((t) => `${t.n}, ${fmtNum(t.val)}`),
    ];
    return {
      kindLabel: 'Suite Géométrique',
      explicitLatex,
      sumLatex,
      limitLatex,
      terms,
      steps,
      chartCode: chartLines.join('\n'),
      markdownSnippet: `\n## Suite Géométrique ($q=${fmtNum(q)},\\, V_${p}=${fmtNum(uP)}$)\n\n${steps.map((s) => `### ${s.title}\n${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n`,
    };
  }

  if (opts.mode === 'arith_geom') {
    const a = opts.rOrQ;
    const b = opts.bConst;
    if (Math.abs(a - 1) < 1e-9) {
      return computeSequenceWithSteps({ ...opts, mode: 'arith', rOrQ: b });
    }
    const ell = b / (1 - a);
    const v0 = uP - ell;
    for (let k = p; k <= Math.min(p + 10, nT); k += 1) {
      terms.push({ n: k, val: v0 * Math.pow(a, k - p) + ell });
    }
    const uN = v0 * Math.pow(a, nT - p) + ell;
    const explicitLatex = `U_n = (${fmtNum(v0)})\\left(${fmtNum(a)}\\right)^{n - ${p}} + ${fmtNum(ell)}`;
    const sumLatex = `U_{${nT}} = ${fmtNum(uN)}`;
    const limitLatex =
      Math.abs(a) < 1
        ? `\\lim_{n \\to +\\infty} U_n = \\ell = ${fmtNum(ell)} \\text{ (converge vers le point fixe)}`
        : '\\text{Suite divergente car } |a| \\ge 1';

    steps.push(
      {
        title: '1. Point fixe ℓ = aℓ + b',
        ruleBadge: 'Point fixe',
        detail: `On résout ℓ = ${fmtNum(a)}ℓ + (${fmtNum(b)}) pour trouver la limite potentielle :`,
        tex: `(1 - (${fmtNum(a)}))\\ell = ${fmtNum(b)} \\implies \\ell = ${fmtNum(ell)}`,
      },
      {
        title: '2. Suite auxiliaire géométrique Vₙ = Uₙ − ℓ',
        ruleBadge: 'Vₙ₊₁ = a·Vₙ',
        detail: `Vₙ₊₁ = aUₙ + b − (aℓ + b) = a(Uₙ − ℓ) = aVₙ : (Vₙ) est géométrique de raison q = a = ${fmtNum(a)} et de premier terme V_${p} = U_${p} − ℓ = ${fmtNum(v0)}.`,
        tex: `V_n = (${fmtNum(v0)})\\left(${fmtNum(a)}\\right)^{n-${p}} \\implies ${explicitLatex}`,
      },
      {
        title: `3. Terme U_${nT} & Convergence`,
        ruleBadge: 'Limite',
        detail: `Comme |a| = ${fmtNum(Math.abs(a))} ${Math.abs(a) < 1 ? '< 1' : '≥ 1'} :`,
        tex: `${sumLatex} \\qquad ${limitLatex}`,
      },
    );

    const chartLines = [
      'type=line',
      `title=Suite U_{n+1} = ${fmtNum(a)}U_n ${fmtSigned(b)} (ℓ = ${fmtNum(ell)})`,
      'xlabel=Rang n',
      'ylabel=U_n',
      ...terms.map((t) => `${t.n}, ${fmtNum(t.val)}`),
    ];
    return {
      kindLabel: 'Suite Arithmético-Géométrique',
      explicitLatex,
      sumLatex,
      limitLatex,
      terms,
      steps,
      chartCode: chartLines.join('\n'),
      markdownSnippet: `\n## Suite Arithmético-Géométrique $U_{n+1} = ${fmtNum(a)}U_n ${fmtSigned(b)}$\n\n${steps.map((s) => `### ${s.title}\n${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n`,
    };
  }

  // General recurrence U_{n+1} = f(U_n)
  const expr = (opts.recurrenceExpr ?? '(2*x+1)/(x+2)').trim();
  let cur = uP;
  terms.push({ n: p, val: cur });
  for (let k = p + 1; k <= Math.min(p + 25, nT); k += 1) {
    const nxt = evalSafeMathVars(expr, { x: cur, u: cur });
    if (nxt === null || !Number.isFinite(nxt)) break;
    cur = nxt;
    terms.push({ n: k, val: cur });
  }
  const diffs = terms.slice(1).map((t, i) => t.val - terms[i].val);
  const mono =
    diffs.every((d) => d >= -1e-9)
      ? 'Suite croissante'
      : diffs.every((d) => d <= 1e-9)
        ? 'Suite décroissante'
        : 'Suite non monotone (oscillante)';
  const lastVal = terms[terms.length - 1]?.val ?? cur;
  const explicitLatex = `U_{n+1} = f(U_n), \\quad U_${p} = ${fmtNum(uP)}`;
  const sumLatex = `U_{${terms[terms.length - 1]?.n ?? p}} \\approx ${fmtNum(lastVal, 6)}`;
  const limitLatex = `\\text{${mono}} \\; ;\\; \\ell \\approx ${fmtNum(lastVal, 5)}`;

  steps.push(
    {
      title: '1. Premiers termes & Sens de variation',
      ruleBadge: 'U_{n+1} - U_n',
      detail: `Calcul itératif à partir de U_${p} = ${fmtNum(uP)} : ${terms.slice(0, 6).map((t) => `U_${t.n}=${fmtNum(t.val)}`).join(', ')}.`,
      tex: `\\text{Constatation : ${mono}}`,
    },
    {
      title: '2. Théorème du point fixe (Continuité)',
      ruleBadge: 'f(ℓ) = ℓ',
      detail: `Si (Uₙ) converge vers ℓ et f est continue en ℓ, alors ℓ est solution de f(x) = x.`,
      tex: limitLatex,
    },
  );

  return {
    kindLabel: 'Suite Récurrente U_{n+1} = f(U_n)',
    explicitLatex,
    sumLatex,
    limitLatex,
    terms: terms.slice(0, 12),
    steps,
    chartCode: ['type=line', 'title=Évolution de (U_n)', 'xlabel=n', 'ylabel=U_n', ...terms.slice(0, 14).map((t) => `${t.n}, ${fmtNum(t.val)}`)].join('\n'),
    markdownSnippet: `\n## Suite Récurrente $U_{n+1} = f(U_n)$\n\n${steps.map((s) => `### ${s.title}\n${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n`,
  };
}

// ── 3. Équations Différentielles (1er & 2nd ordre à coeff. constants) ──────

export interface OdeCalcResult {
  order: 1 | 2;
  generalLatex: string;
  particularLatex?: string;
  plotCode?: string;
  steps: CalculusStep[];
  markdownSnippet: string;
}

export function computeOdeWithSteps(opts: {
  order: 1 | 2;
  a: number;
  b: number;
  c: number; // for order 2: a y'' + b y' + c y = rhsConst
  rhsConst: number; // constant g(x) = d
  x0?: number;
  y0?: number;
  dy0?: number; // y'(x0) for order 2
}): OdeCalcResult | null {
  const { order, a, b, c, rhsConst } = opts;
  if (Math.abs(a) < 1e-10) return null;
  const steps: CalculusStep[] = [];

  if (order === 1) {
    // a y' + b y = rhsConst -> y' + (b/a) y = rhsConst/a
    if (Math.abs(b) < 1e-10) {
      const slope = rhsConst / a;
      const c0 = opts.y0 !== undefined ? opts.y0 - slope * (opts.x0 ?? 0) : 0;
      const gen = `y(x) = ${fmtNum(slope)}x + C`;
      const part = opts.y0 !== undefined ? `y(x) = ${fmtNum(slope)}x ${fmtSigned(c0)}` : undefined;
      steps.push({
        title: '1. Intégration directe (b = 0)',
        ruleBadge: '1er ordre',
        detail: `y' = ${fmtNum(slope)} ⇒ intégration immédiate :`,
        tex: part ?? gen,
      });
      return {
        order: 1,
        generalLatex: gen,
        particularLatex: part,
        plotCode: `xmin=-4\nxmax=4\n${slope}*x + ${c0}`,
        steps,
        markdownSnippet: `\n$$${part ?? gen}$$\n`,
      };
    }

    const lam = -b / a;
    const yp = rhsConst / b;
    const hasPart = Math.abs(rhsConst) > 1e-9;
    const gen = hasPart
      ? `y(x) = k\\,e^{${fmtNum(lam)}x} ${fmtSigned(yp)}`
      : `y(x) = k\\,e^{${fmtNum(lam)}x}`;

    steps.push({
      title: '1. Solution de l’équation homogène a y\' + b y = 0',
      ruleBadge: 'y\' = -(b/a)y',
      detail: `Les solutions de y' + (${fmtNum(b / a)})y = 0 sont de la forme k·e^{-(b/a)x} :`,
      tex: `y_h(x) = k\\,e^{${fmtNum(lam)}x} \\qquad (k \\in \\mathbb{R})`,
    });

    if (hasPart) {
      steps.push({
        title: '2. Solution particulière constante & Solution générale',
        ruleBadge: 'y = yh + yp',
        detail: `Pour g(x) = ${fmtNum(rhsConst)}, la constante yp = ${fmtNum(rhsConst)}/${fmtNum(b)} = ${fmtNum(yp)} convient :`,
        tex: gen,
      });
    }

    let particularLatex: string | undefined;
    let kVal = 1;
    if (opts.x0 !== undefined && opts.y0 !== undefined) {
      kVal = (opts.y0 - yp) / Math.exp(lam * opts.x0);
      particularLatex = hasPart
        ? `y(x) = ${fmtNum(kVal)}\\,e^{${fmtNum(lam)}x} ${fmtSigned(yp)}`
        : `y(x) = ${fmtNum(kVal)}\\,e^{${fmtNum(lam)}x}`;
      steps.push({
        title: `3. Condition initiale f(${fmtNum(opts.x0)}) = ${fmtNum(opts.y0)}`,
        ruleBadge: 'Constante k',
        detail: `On remplace x = ${fmtNum(opts.x0)} et y = ${fmtNum(opts.y0)} pour déterminer l’unique solution :`,
        tex: `k = \\frac{${fmtNum(opts.y0)} - (${fmtNum(yp)})}{e^{${fmtNum(lam * opts.x0)}}} = ${fmtNum(kVal)} \\implies \\boxed{${particularLatex}}`,
      });
    }

    const plotCode = `xmin=-3\nxmax=3\n${kVal}*exp(${lam}*x) + ${yp}`;
    return {
      order: 1,
      generalLatex: gen,
      particularLatex,
      plotCode,
      steps,
      markdownSnippet: `\n## Équation différentielle $${fmtNum(a)}y' ${fmtSigned(b, 'y')} = ${fmtNum(rhsConst)}$\n\n${steps.map((s) => `### ${s.title}\n${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n`,
    };
  }

  // Order 2: a y'' + b y' + c y = rhsConst
  const delta = b * b - 4 * a * c;
  steps.push({
    title: '1. Équation caractéristique ar² + br + c = 0',
    ruleBadge: 'Discriminant Δ',
    detail: `On forme le polynôme caractéristique associé à (${fmtNum(a)})y'' ${fmtSigned(b, "y'")} ${fmtSigned(c, 'y')} = 0 :`,
    tex: `${fmtNum(a)}r^2 ${fmtSigned(b, 'r')} ${fmtSigned(c)} = 0 \\qquad \\Delta = ${fmtNum(delta)}`,
  });

  const yp = Math.abs(c) > 1e-9 ? rhsConst / c : 0;
  const hasPart = Math.abs(rhsConst) > 1e-9 && Math.abs(c) > 1e-9;
  let yhTex = '';
  let plotExpr = '';
  let A = 1;
  let B = 1;

  if (delta > 1e-8) {
    const r1 = (-b - Math.sqrt(delta)) / (2 * a);
    const r2 = (-b + Math.sqrt(delta)) / (2 * a);
    yhTex = `A\\,e^{${fmtNum(r1)}x} + B\\,e^{${fmtNum(r2)}x}`;
    steps.push({
      title: '2. Δ > 0 : Deux racines réelles distinctes r₁ et r₂',
      ruleBadge: 'Δ > 0',
      detail: `r₁ = ${fmtNum(r1)} et r₂ = ${fmtNum(r2)} donc :`,
      tex: `y_h(x) = ${yhTex} \\qquad (A, B \\in \\mathbb{R})`,
    });
    if (opts.x0 !== undefined && opts.y0 !== undefined && opts.dy0 !== undefined) {
      const yAdj = opts.y0 - yp;
      const e1 = Math.exp(r1 * opts.x0);
      const e2 = Math.exp(r2 * opts.x0);
      A = (opts.dy0 - r2 * yAdj) / ((r1 - r2) * e1);
      B = (r1 * yAdj - opts.dy0) / ((r1 - r2) * e2);
    }
    plotExpr = `${A}*exp(${r1}*x) + ${B}*exp(${r2}*x) + ${yp}`;
  } else if (Math.abs(delta) <= 1e-8) {
    const r0 = -b / (2 * a);
    yhTex = `(Ax + B)\\,e^{${fmtNum(r0)}x}`;
    steps.push({
      title: '2. Δ = 0 : Racine double r₀',
      ruleBadge: 'Δ = 0',
      detail: `r₀ = −b/(2a) = ${fmtNum(r0)} donc :`,
      tex: `y_h(x) = ${yhTex}`,
    });
    if (opts.x0 !== undefined && opts.y0 !== undefined && opts.dy0 !== undefined) {
      const yAdj = opts.y0 - yp;
      const e0 = Math.exp(r0 * opts.x0);
      A = (opts.dy0 - r0 * yAdj) / e0;
      B = yAdj / e0 - A * opts.x0;
    }
    plotExpr = `(${A}*x + ${B})*exp(${r0}*x) + ${yp}`;
  } else {
    const alpha = -b / (2 * a);
    const beta = Math.sqrt(-delta) / (2 * Math.abs(a));
    const expPrefix = Math.abs(alpha) < 1e-8 ? '' : `e^{${fmtNum(alpha)}x}`;
    yhTex = `${expPrefix}\\left(A\\cos(${fmtNum(beta)}x) + B\\sin(${fmtNum(beta)}x)\\right)`;
    steps.push({
      title: '2. Δ < 0 : Racines complexes conjuguées α ± iβ',
      ruleBadge: 'Δ < 0',
      detail: `Partie réelle α = ${fmtNum(alpha)}, partie imaginaire β = ${fmtNum(beta)} :`,
      tex: `y_h(x) = ${yhTex}`,
    });
    if (opts.x0 !== undefined && opts.y0 !== undefined && opts.dy0 !== undefined && Math.abs(opts.x0) < 1e-6) {
      A = opts.y0 - yp;
      B = (opts.dy0 - alpha * A) / beta;
    }
    plotExpr = `exp(${alpha}*x)*(${A}*cos(${beta}*x) + ${B}*sin(${beta}*x)) + ${yp}`;
  }

  const gen = hasPart ? `y(x) = ${yhTex} ${fmtSigned(yp)}` : `y(x) = ${yhTex}`;
  if (hasPart) {
    steps.push({
      title: '3. Solution particulière constante & Solution générale',
      ruleBadge: 'y = yh + yp',
      detail: `yp = ${fmtNum(rhsConst)}/${fmtNum(c)} = ${fmtNum(yp)} :`,
      tex: gen,
    });
  }

  let particularLatex: string | undefined;
  if (opts.x0 !== undefined && opts.y0 !== undefined && opts.dy0 !== undefined) {
    particularLatex = `A = ${fmtNum(A)}, \\quad B = ${fmtNum(B)}`;
    steps.push({
      title: `4. Conditions initiales y(${fmtNum(opts.x0)}) = ${fmtNum(opts.y0)} et y'(${fmtNum(opts.x0)}) = ${fmtNum(opts.dy0)}`,
      ruleBadge: 'Système A, B',
      detail: `Résolution du système linéaire pour A et B :`,
      tex: particularLatex,
    });
  }

  return {
    order: 2,
    generalLatex: gen,
    particularLatex,
    plotCode: `xmin=-4\nxmax=4\n${plotExpr}`,
    steps,
    markdownSnippet: `\n## Équation différentielle $${fmtNum(a)}y'' ${fmtSigned(b, "y'")} ${fmtSigned(c, 'y')} = ${fmtNum(rhsConst)}$\n\n${steps.map((s) => `### ${s.title}\n${s.detail}\n$$${s.tex}$$`).join('\n\n')}\n`,
  };
}
