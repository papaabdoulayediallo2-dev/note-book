// Moteur hors-ligne Physique-Chimie : Tableau périodique (118 éléments),
// masse molaire avec parenthèses & hydrates, pH / Henderson-Hasselbalch / Nernst, et équilibreur \ce{...}.

export type ElementCategory =
  | 'nonmetal'
  | 'noble'
  | 'alkali'
  | 'alkaline'
  | 'metalloid'
  | 'halogen'
  | 'transition'
  | 'post_transition'
  | 'lanthanide'
  | 'actinide';

export interface PeriodicElement {
  z: number;
  symbol: string;
  name: string;
  mass: number;
  row: number;
  col: number;
  category: ElementCategory;
}

// Compact [Z, Symbol, French Name, Atomic Mass, Grid Row, Grid Col, Category]
const RAW_ELEMENTS: Array<[number, string, string, number, number, number, ElementCategory]> = [
  [1, 'H', 'Hydrogène', 1.008, 1, 1, 'nonmetal'],
  [2, 'He', 'Hélium', 4.0026, 1, 18, 'noble'],
  [3, 'Li', 'Lithium', 6.94, 2, 1, 'alkali'],
  [4, 'Be', 'Béryllium', 9.0122, 2, 2, 'alkaline'],
  [5, 'B', 'Bore', 10.81, 2, 13, 'metalloid'],
  [6, 'C', 'Carbone', 12.011, 2, 14, 'nonmetal'],
  [7, 'N', 'Azote', 14.007, 2, 15, 'nonmetal'],
  [8, 'O', 'Oxygène', 15.999, 2, 16, 'nonmetal'],
  [9, 'F', 'Fluor', 18.998, 2, 17, 'halogen'],
  [10, 'Ne', 'Néon', 20.18, 2, 18, 'noble'],
  [11, 'Na', 'Sodium', 22.99, 3, 1, 'alkali'],
  [12, 'Mg', 'Magnésium', 24.305, 3, 2, 'alkaline'],
  [13, 'Al', 'Aluminium', 26.982, 3, 13, 'post_transition'],
  [14, 'Si', 'Silicium', 28.085, 3, 14, 'metalloid'],
  [15, 'P', 'Phosphore', 30.974, 3, 15, 'nonmetal'],
  [16, 'S', 'Soufre', 32.06, 3, 16, 'nonmetal'],
  [17, 'Cl', 'Chlore', 35.45, 3, 17, 'halogen'],
  [18, 'Ar', 'Argon', 39.948, 3, 18, 'noble'],
  [19, 'K', 'Potassium', 39.098, 4, 1, 'alkali'],
  [20, 'Ca', 'Calcium', 40.078, 4, 2, 'alkaline'],
  [21, 'Sc', 'Scandium', 44.956, 4, 3, 'transition'],
  [22, 'Ti', 'Titane', 47.867, 4, 4, 'transition'],
  [23, 'V', 'Vanadium', 50.942, 4, 5, 'transition'],
  [24, 'Cr', 'Chrome', 51.996, 4, 6, 'transition'],
  [25, 'Mn', 'Manganèse', 54.938, 4, 7, 'transition'],
  [26, 'Fe', 'Fer', 55.845, 4, 8, 'transition'],
  [27, 'Co', 'Cobalt', 58.933, 4, 9, 'transition'],
  [28, 'Ni', 'Nickel', 58.693, 4, 10, 'transition'],
  [29, 'Cu', 'Cuivre', 63.546, 4, 11, 'transition'],
  [30, 'Zn', 'Zinc', 65.38, 4, 12, 'transition'],
  [31, 'Ga', 'Gallium', 69.723, 4, 13, 'post_transition'],
  [32, 'Ge', 'Germanium', 72.63, 4, 14, 'metalloid'],
  [33, 'As', 'Arsenic', 74.922, 4, 15, 'metalloid'],
  [34, 'Se', 'Sélénium', 78.971, 4, 16, 'nonmetal'],
  [35, 'Br', 'Brome', 79.904, 4, 17, 'halogen'],
  [36, 'Kr', 'Krypton', 83.798, 4, 18, 'noble'],
  [37, 'Rb', 'Rubidium', 85.468, 5, 1, 'alkali'],
  [38, 'Sr', 'Strontium', 87.62, 5, 2, 'alkaline'],
  [39, 'Y', 'Yttrium', 88.906, 5, 3, 'transition'],
  [40, 'Zr', 'Zirconium', 91.224, 5, 4, 'transition'],
  [41, 'Nb', 'Niobium', 92.906, 5, 5, 'transition'],
  [42, 'Mo', 'Molybdène', 95.95, 5, 6, 'transition'],
  [43, 'Tc', 'Technétium', 98, 5, 7, 'transition'],
  [44, 'Ru', 'Ruthénium', 101.07, 5, 8, 'transition'],
  [45, 'Rh', 'Rhodium', 102.91, 5, 9, 'transition'],
  [46, 'Pd', 'Palladium', 106.42, 5, 10, 'transition'],
  [47, 'Ag', 'Argent', 107.87, 5, 11, 'transition'],
  [48, 'Cd', 'Cadmium', 112.41, 5, 12, 'transition'],
  [49, 'In', 'Indium', 114.82, 5, 13, 'post_transition'],
  [50, 'Sn', 'Étain', 118.71, 5, 14, 'post_transition'],
  [51, 'Sb', 'Antimoine', 121.76, 5, 15, 'metalloid'],
  [52, 'Te', 'Tellure', 127.6, 5, 16, 'metalloid'],
  [53, 'I', 'Iode', 126.9, 5, 17, 'halogen'],
  [54, 'Xe', 'Xénon', 131.29, 5, 18, 'noble'],
  [55, 'Cs', 'Césium', 132.91, 6, 1, 'alkali'],
  [56, 'Ba', 'Baryum', 137.33, 6, 2, 'alkaline'],
  [57, 'La', 'Lanthane', 138.91, 8, 4, 'lanthanide'],
  [58, 'Ce', 'Cérium', 140.12, 8, 5, 'lanthanide'],
  [59, 'Pr', 'Praséodyme', 140.91, 8, 6, 'lanthanide'],
  [60, 'Nd', 'Néodyme', 144.24, 8, 7, 'lanthanide'],
  [61, 'Pm', 'Prométhium', 145, 8, 8, 'lanthanide'],
  [62, 'Sm', 'Samarium', 150.36, 8, 9, 'lanthanide'],
  [63, 'Eu', 'Europium', 151.96, 8, 10, 'lanthanide'],
  [64, 'Gd', 'Gadolinium', 157.25, 8, 11, 'lanthanide'],
  [65, 'Tb', 'Terbium', 158.93, 8, 12, 'lanthanide'],
  [66, 'Dy', 'Dysprosium', 162.5, 8, 13, 'lanthanide'],
  [67, 'Ho', 'Holmium', 164.93, 8, 14, 'lanthanide'],
  [68, 'Er', 'Erbium', 167.26, 8, 15, 'lanthanide'],
  [69, 'Tm', 'Thulium', 168.93, 8, 16, 'lanthanide'],
  [70, 'Yb', 'Ytterbium', 173.05, 8, 17, 'lanthanide'],
  [71, 'Lu', 'Lutécium', 174.97, 8, 18, 'lanthanide'],
  [72, 'Hf', 'Hafnium', 178.49, 6, 4, 'transition'],
  [73, 'Ta', 'Tantale', 180.95, 6, 5, 'transition'],
  [74, 'W', 'Tungstène', 183.84, 6, 6, 'transition'],
  [75, 'Re', 'Rhénium', 186.21, 6, 7, 'transition'],
  [76, 'Os', 'Osmium', 190.23, 6, 8, 'transition'],
  [77, 'Ir', 'Iridium', 192.22, 6, 9, 'transition'],
  [78, 'Pt', 'Platine', 195.08, 6, 10, 'transition'],
  [79, 'Au', 'Or', 196.97, 6, 11, 'transition'],
  [80, 'Hg', 'Mercure', 200.59, 6, 12, 'transition'],
  [81, 'Tl', 'Thallium', 204.38, 6, 13, 'post_transition'],
  [82, 'Pb', 'Plomb', 207.2, 6, 14, 'post_transition'],
  [83, 'Bi', 'Bismuth', 208.98, 6, 15, 'post_transition'],
  [84, 'Po', 'Polonium', 209, 6, 16, 'metalloid'],
  [85, 'At', 'Astate', 210, 6, 17, 'halogen'],
  [86, 'Rn', 'Radon', 222, 6, 18, 'noble'],
  [87, 'Fr', 'Francium', 223, 7, 1, 'alkali'],
  [88, 'Ra', 'Radium', 226, 7, 2, 'alkaline'],
  [89, 'Ac', 'Actinium', 227, 9, 4, 'actinide'],
  [90, 'Th', 'Thorium', 232.04, 9, 5, 'actinide'],
  [91, 'Pa', 'Protactinium', 231.04, 9, 6, 'actinide'],
  [92, 'U', 'Uranium', 238.03, 9, 7, 'actinide'],
  [93, 'Np', 'Neptunium', 237, 9, 8, 'actinide'],
  [94, 'Pu', 'Plutonium', 244, 9, 9, 'actinide'],
  [95, 'Am', 'Américium', 243, 9, 10, 'actinide'],
  [96, 'Cm', 'Curium', 247, 9, 11, 'actinide'],
  [97, 'Bk', 'Berkélium', 247, 9, 12, 'actinide'],
  [98, 'Cf', 'Californium', 251, 9, 13, 'actinide'],
  [99, 'Es', 'Einsteinium', 252, 9, 14, 'actinide'],
  [100, 'Fm', 'Fermium', 257, 9, 15, 'actinide'],
  [101, 'Md', 'Mendélévium', 258, 9, 16, 'actinide'],
  [102, 'No', 'Nobélium', 259, 9, 17, 'actinide'],
  [103, 'Lr', 'Lawrencium', 266, 9, 18, 'actinide'],
  [104, 'Rf', 'Rutherfordium', 267, 7, 4, 'transition'],
  [105, 'Db', 'Dubnium', 268, 7, 5, 'transition'],
  [106, 'Sg', 'Seaborgium', 269, 7, 6, 'transition'],
  [107, 'Bh', 'Bohrium', 270, 7, 7, 'transition'],
  [108, 'Hs', 'Hassium', 277, 7, 8, 'transition'],
  [109, 'Mt', 'Meitnérium', 278, 7, 9, 'transition'],
  [110, 'Ds', 'Darmstadtium', 281, 7, 10, 'transition'],
  [111, 'Rg', 'Roentgenium', 282, 7, 11, 'transition'],
  [112, 'Cn', 'Copernicium', 285, 7, 12, 'transition'],
  [113, 'Nh', 'Nihonium', 286, 7, 13, 'post_transition'],
  [114, 'Fl', 'Flérovium', 289, 7, 14, 'post_transition'],
  [115, 'Mc', 'Moscovium', 290, 7, 15, 'post_transition'],
  [116, 'Lv', 'Livermorium', 293, 7, 16, 'post_transition'],
  [117, 'Ts', 'Tennesse', 294, 7, 17, 'halogen'],
  [118, 'Og', 'Oganesson', 294, 7, 18, 'noble'],
];

export const PERIODIC_ELEMENTS: PeriodicElement[] = RAW_ELEMENTS.map(
  ([z, symbol, name, mass, row, col, category]) => ({ z, symbol, name, mass, row, col, category }),
);

const ELEMENT_BY_SYMBOL = new Map<string, PeriodicElement>(
  PERIODIC_ELEMENTS.map((el) => [el.symbol, el]),
);

function parseSinglePartCounts(part: string): Record<string, number> {
  // Clean ionic charges like ^2+, ^-, + / - trailing
  const cleaned = part.replace(/\^[0-9]*[+-]/g, '').replace(/[+-]+$/g, '').trim();
  if (!cleaned) return {};
  const leadMatch = cleaned.match(/^(\d+)(.+)$/);
  const leadMult = leadMatch ? parseInt(leadMatch[1], 10) : 1;
  const body = leadMatch ? leadMatch[2] : cleaned;

  const stack: Array<Record<string, number>> = [{}];
  let i = 0;
  while (i < body.length) {
    const ch = body[i];
    if (ch === '(' || ch === '[') {
      stack.push({});
      i += 1;
    } else if (ch === ')' || ch === ']') {
      if (stack.length <= 1) throw new Error(`Parenthèse fermante inattendue dans "${part}"`);
      const top = stack.pop()!;
      i += 1;
      let numStr = '';
      while (i < body.length && /\d/.test(body[i])) {
        numStr += body[i++];
      }
      const mult = numStr ? parseInt(numStr, 10) : 1;
      const target = stack[stack.length - 1];
      for (const [sym, cnt] of Object.entries(top)) {
        target[sym] = (target[sym] ?? 0) + cnt * mult;
      }
    } else if (/[A-Z]/.test(ch)) {
      let sym = ch;
      i += 1;
      while (i < body.length && /[a-z]/.test(body[i])) {
        sym += body[i++];
      }
      if (!ELEMENT_BY_SYMBOL.has(sym)) {
        throw new Error(`Élément chimique inconnu : "${sym}"`);
      }
      let numStr = '';
      while (i < body.length && /\d/.test(body[i])) {
        numStr += body[i++];
      }
      const mult = numStr ? parseInt(numStr, 10) : 1;
      const target = stack[stack.length - 1];
      target[sym] = (target[sym] ?? 0) + mult;
    } else {
      throw new Error(`Caractère invalide "${ch}" dans "${part}"`);
    }
  }
  if (stack.length !== 1) throw new Error(`Parenthèse non fermée dans "${part}"`);
  const out: Record<string, number> = {};
  for (const [sym, cnt] of Object.entries(stack[0])) {
    out[sym] = cnt * leadMult;
  }
  return out;
}

export function parseChemicalFormulaCounts(formula: string): Record<string, number> {
  const parts = formula.split(/[·.*]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) throw new Error('Formule chimique vide');
  const total: Record<string, number> = {};
  for (const p of parts) {
    const counts = parseSinglePartCounts(p);
    for (const [sym, cnt] of Object.entries(counts)) {
      total[sym] = (total[sym] ?? 0) + cnt;
    }
  }
  return total;
}

export interface MolarMassResult {
  formula: string;
  molarMass: number;
  breakdown: Array<{ symbol: string; name: string; count: number; atomicMass: number; subtotal: number; pct: number }>;
  latex: string;
}

export function computeMolarMass(formula: string): MolarMassResult {
  const counts = parseChemicalFormulaCounts(formula);
  let total = 0;
  const rows: MolarMassResult['breakdown'] = [];
  for (const [sym, count] of Object.entries(counts)) {
    const el = ELEMENT_BY_SYMBOL.get(sym)!;
    const subtotal = el.mass * count;
    total += subtotal;
    rows.push({ symbol: sym, name: el.name, count, atomicMass: el.mass, subtotal, pct: 0 });
  }
  rows.forEach((r) => {
    r.pct = total > 0 ? Math.round((r.subtotal / total) * 1000) / 10 : 0;
    r.subtotal = Math.round(r.subtotal * 1000) / 1000;
  });
  const molarMass = Math.round(total * 1000) / 1000;
  const latexTerms = rows.map((r) => `${r.count > 1 ? `${r.count}\\times ` : ''}M(${r.symbol})`).join(' + ');
  const latex = `M(\\ce{${formula.trim()}}) = ${latexTerms} = ${molarMass}\\text{ g/mol}`;
  return { formula: formula.trim(), molarMass, breakdown: rows, latex };
}

export type PhMode = 'strong_acid' | 'strong_base' | 'weak_acid' | 'weak_base' | 'buffer' | 'nernst';

export function solveChemistryEquilibrium(params: {
  mode: PhMode;
  concA: number;
  concB?: number;
  pka?: number;
  e0?: number;
  nElectrons?: number;
  qRatio?: number;
}): { value: number; unit: string; formulaLatex: string; note: string } {
  const cA = Math.max(1e-12, params.concA);
  const cB = Math.max(1e-12, params.concB ?? cA);
  const pka = params.pka ?? 4.75;

  switch (params.mode) {
    case 'strong_acid': {
      // Exact charge balance for strong acid in water: [H+] = 0.5*(C + sqrt(C^2 + 4e-14))
      const hPlus = 0.5 * (cA + Math.sqrt(cA * cA + 4e-14));
      const ph = Math.round(-Math.log10(hPlus) * 100) / 100;
      return {
        value: ph,
        unit: 'pH',
        formulaLatex: `\\text{pH} = -\\log([\\ce{H3O+}]) = -\\log(${cA}) \\approx ${ph}`,
        note: cA < 1e-6 ? 'Autoprotolyse de l’eau prise en compte.' : 'Dissociation totale (acide fort).',
      };
    }
    case 'strong_base': {
      const ohMinus = 0.5 * (cA + Math.sqrt(cA * cA + 4e-14));
      const ph = Math.round((14 + Math.log10(ohMinus)) * 100) / 100;
      return {
        value: ph,
        unit: 'pH',
        formulaLatex: `\\text{pH} = 14 + \\log([\\ce{OH-}]) = 14 + \\log(${cA}) \\approx ${ph}`,
        note: 'Base forte totalement dissociée à 25 °C (Ke = 10⁻¹⁴).',
      };
    }
    case 'weak_acid': {
      const ka = Math.pow(10, -pka);
      // Exact quadratic for [H+]: [H+]^2 + Ka*[H+] - Ka*C = 0
      const hPlus = 0.5 * (-ka + Math.sqrt(ka * ka + 4 * ka * cA));
      const ph = Math.round(-Math.log10(Math.max(1e-14, hPlus)) * 100) / 100;
      return {
        value: ph,
        unit: 'pH',
        formulaLatex: `\\text{pH} \\approx \\frac{1}{2}(\\text{p}K_a - \\log C) = ${ph} \\quad (\\text{p}K_a=${pka},\\;C=${cA}\\text{ mol/L})`,
        note: `Calcul exact via résolution de $K_a = \\frac{h^2}{C - h}$ ($h = ${hPlus.toExponential(2)}$ mol/L).`,
      };
    }
    case 'weak_base': {
      const kb = Math.pow(10, -(14 - pka));
      const ohMinus = 0.5 * (-kb + Math.sqrt(kb * kb + 4 * kb * cA));
      const ph = Math.round((14 + Math.log10(Math.max(1e-14, ohMinus))) * 100) / 100;
      return {
        value: ph,
        unit: 'pH',
        formulaLatex: `\\text{pH} \\approx 7 + \\frac{1}{2}(\\text{p}K_a + \\log C) = ${ph}`,
        note: 'Base faible conjuguée du couple de pKa indiqué.',
      };
    }
    case 'buffer': {
      const ph = Math.round((pka + Math.log10(cB / cA)) * 100) / 100;
      return {
        value: ph,
        unit: 'pH',
        formulaLatex: `\\text{pH} = \\text{p}K_a + \\log\\!\\left(\\frac{[\\ce{A-}]}{[\\ce{AH}]}\\right) = ${pka} + \\log\\!\\left(\\frac{${cB}}{${cA}}\\right) = ${ph}`,
        note: 'Relation d’Henderson-Hasselbalch (pouvoir tampon maximal autour de pH ≈ pKa ± 1).',
      };
    }
    case 'nernst': {
      const e0 = params.e0 ?? 0.77;
      const n = Math.max(1, Math.round(params.nElectrons ?? 1));
      const q = Math.max(1e-12, params.qRatio ?? 1);
      const val = Math.round((e0 + (0.05916 / n) * Math.log10(q)) * 1000) / 1000;
      return {
        value: val,
        unit: 'V',
        formulaLatex: `E = E^\\circ + \\frac{0{,}059}{n}\\log\\!\\left(\\frac{[\\text{Ox}]}{[\\text{Red}]}\\right) = ${e0} + \\frac{0{,}059}{${n}}\\log(${q}) = ${val}\\text{ V}`,
        note: 'Formule de Nernst à 25 °C (298 K).',
      };
    }
  }
}

// Rational Gaussian elimination stoichiometry balancer for equations like "Fe + O2 -> Fe2O3"
function gcdNum(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function lcmNum(a: number, b: number): number {
  return Math.abs((a * b) / gcdNum(a, b));
}

interface Rat { n: number; d: number }
function rat(n: number, d = 1): Rat {
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcdNum(n, d);
  return { n: n / g, d: d / g };
}
const rSub = (a: Rat, b: Rat) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
const rMul = (a: Rat, b: Rat) => rat(a.n * b.n, a.d * b.d);
const rDiv = (a: Rat, b: Rat) => rat(a.n * b.d, a.d * b.n);

export function balanceChemicalEquation(rawInput: string): {
  balancedText: string;
  ceLatex: string;
  coefficients: number[];
} {
  const arrowSplit = rawInput.split(/->|<=>|=>|=/);
  if (arrowSplit.length !== 2) {
    throw new Error('Utilisez "->" pour séparer réactifs et produits (ex: Fe + O2 -> Fe2O3).');
  }
  const splitSide = (s: string) =>
    s
      .split('+')
      .map((x) => x.trim().replace(/^\d+\s*/, ''))
      .filter(Boolean);

  const reactants = splitSide(arrowSplit[0]);
  const products = splitSide(arrowSplit[1]);
  if (reactants.length === 0 || products.length === 0) {
    throw new Error('Ajoutez au moins un réactif et un produit.');
  }

  const species = [...reactants, ...products];
  const parsed = species.map((sp) => parseChemicalFormulaCounts(sp));
  const elements = Array.from(new Set(parsed.flatMap((c) => Object.keys(c))));
  const rows = elements.length;
  const cols = species.length;

  // Build rational conservation matrix: reactants positive, products negative
  const mat: Rat[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const cnt = parsed[c][elements[r]] ?? 0;
      return rat(c < reactants.length ? cnt : -cnt, 1);
    }),
  );

  // RREF
  let pivotRow = 0;
  const pivotCols: number[] = [];
  for (let c = 0; c < cols && pivotRow < rows; c += 1) {
    let sel = -1;
    for (let r = pivotRow; r < rows; r += 1) {
      if (mat[r][c].n !== 0) {
        sel = r;
        break;
      }
    }
    if (sel === -1) continue;
    [mat[pivotRow], mat[sel]] = [mat[sel], mat[pivotRow]];
    const pv = mat[pivotRow][c];
    for (let j = c; j < cols; j += 1) mat[pivotRow][j] = rDiv(mat[pivotRow][j], pv);
    for (let r = 0; r < rows; r += 1) {
      if (r !== pivotRow && mat[r][c].n !== 0) {
        const factor = mat[r][c];
        for (let j = c; j < cols; j += 1) {
          mat[r][j] = rSub(mat[r][j], rMul(factor, mat[pivotRow][j]));
        }
      }
    }
    pivotCols.push(c);
    pivotRow += 1;
  }

  if (pivotCols.length !== cols - 1) {
    throw new Error('Impossible d’équilibrer de manière unique (vérifiez les atomes de chaque côté).');
  }

  const freeCol = Array.from({ length: cols }, (_, i) => i).find((c) => !pivotCols.includes(c))!;
  const vec: Rat[] = Array.from({ length: cols }, () => rat(0, 1));
  vec[freeCol] = rat(1, 1);
  pivotCols.forEach((pc, rIdx) => {
    vec[pc] = rat(-mat[rIdx][freeCol].n, mat[rIdx][freeCol].d);
  });

  let commonDen = 1;
  for (const v of vec) commonDen = lcmNum(commonDen, v.d);
  let ints = vec.map((v) => Math.round((v.n * commonDen) / v.d));
  if (ints[0] < 0) ints = ints.map((x) => -x);
  if (ints.some((x) => x <= 0)) {
    throw new Error('Coefficients stœchiométriques non strictement positifs (vérifiez la réaction).');
  }
  const overallGcd = ints.reduce((a, b) => gcdNum(a, b));
  ints = ints.map((x) => x / overallGcd);

  const fmtTerm = (coef: number, sp: string) => (coef === 1 ? sp : `${coef} ${sp}`);
  const left = reactants.map((sp, i) => fmtTerm(ints[i], sp)).join(' + ');
  const right = products.map((sp, i) => fmtTerm(ints[reactants.length + i], sp)).join(' + ');
  const arrow = rawInput.includes('<=>') ? '<=>' : '->';
  const balancedText = `${left} ${arrow} ${right}`;
  const ceLatex = `$$\\ce{${balancedText}}$$`;
  return { balancedText, ceLatex, coefficients: ints };
}
