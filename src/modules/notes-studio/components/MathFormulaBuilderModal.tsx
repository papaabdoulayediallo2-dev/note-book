import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Layers,
  Pencil,
  Plus,
  Search,
  Sigma,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import {
  EXTRA_MATH_FORMULAS,
  type MathCategory,
  type MathTemplateField,
  type VisualMathTemplate,
  SUPERIEUR_MATH_FORMULAS,
} from '../utils/mathFormulasCatalog';
import {
  analyzeFunctionVariation,
  mathExprToLatex,
  normalizeMathExprInput,
  type AutoVariationResult,
} from '../utils/editorHelpers';
import {
  analyzeContinuityAndDiffAtPoint,
  computeAdvancedCasWithSteps,
  computeDerivativeWithSteps,
  computeEquationWithSteps,
  computeFullStudyWithSteps,
  computeIntegralWithSteps,
  computeLimitWithSteps,
  computeMatrixWithSteps,
  type AdvancedCasResult,
  type ContinuityDiffResult,
  type DerivativeCalculationResult,
  type EquationCalculationResult,
  type FullStudyCalculationResult,
  type IntegralCalculationResult,
  type LimitCalculationResult,
  type MatrixCalculationResult,
} from '../utils/calculusStepsEngine';
import {
  computeComplexCalcWithSteps,
  computeOdeWithSteps,
  computeSequenceWithSteps,
  type ComplexCalcResult,
  type OdeCalcResult,
  type SequenceCalcResult,
} from '../utils/mathCurriculumCas';
import {
  computeArithmeticHornerWithSteps,
  computeProbabilityWithSteps,
  type ArithmeticCalcResult,
  type ArithmeticSubMode,
  type ProbabilityCalcResult,
  type ProbabilitySubMode,
} from '../utils/mathProbaArithCas';
import {
  balanceChemicalEquation,
  computeMolarMass,
  PERIODIC_ELEMENTS,
  solveChemistryEquilibrium,
  type PhMode,
} from '../utils/chemistryEngine';
import {
  analyzeBinaryNumber,
  buildTruthTableAndKarnaugh,
  computeCacheGeometry,
  evaluateInteractiveCircuit,
  simulateCpuPipeline,
} from '../utils/compArchEngine';
import { LatexFreeFormulaEditor } from './LatexFreeFormulaEditor';
import { MathBlockView, MermaidBlockView } from './MathMermaidRenderer';
import {
  CircuitDiagramBlockView,
  DataChartBlockView,
  MathPlotBlockView,
  Plot3DBlockView,
  VariationTableBlockView,
} from './ScienceRenderers';

export type { MathTemplateField, MathCategory, VisualMathTemplate };

const MATH_VISUAL_LIBRARY: VisualMathTemplate[] = [
  // ── Base & Fractions ──────────────────────────────────────────────────────
  {
    id: 'fraction',
    name: 'Fraction simple',
    category: 'Base & Fractions',
    fields: [
      { key: 'num', label: 'Haut (numérateur)', defaultValue: '1' },
      { key: 'den', label: 'Bas (dénominateur)', defaultValue: '3' },
    ],
    buildTex: (v) => `\\frac{${v.num || 'a'}}{${v.den || 'b'}}`,
  },
  {
    id: 'sum-fractions',
    name: 'Addition de fractions',
    category: 'Base & Fractions',
    fields: [
      { key: 'a', label: 'Haut 1', defaultValue: 'a' },
      { key: 'b', label: 'Bas 1', defaultValue: 'b' },
      { key: 'op', label: 'Signe (+ ou -)', defaultValue: '+' },
      { key: 'c', label: 'Haut 2', defaultValue: 'c' },
      { key: 'd', label: 'Bas 2', defaultValue: 'd' },
    ],
    buildTex: (v) =>
      `\\frac{${v.a || 'a'}}{${v.b || 'b'}} ${v.op || '+'} \\frac{${v.c || 'c'}}{${v.d || 'd'}}`,
  },
  {
    id: 'sqrt',
    name: 'Racine carrée',
    category: 'Base & Fractions',
    fields: [{ key: 'val', label: 'Valeur sous racine', defaultValue: 'x^2 + y^2' }],
    buildTex: (v) => `\\sqrt{${v.val || 'x'}}`,
  },
  {
    id: 'nth-root',
    name: 'Racine n-ième',
    category: 'Base & Fractions',
    fields: [
      { key: 'n', label: 'Indice n', defaultValue: '3' },
      { key: 'val', label: 'Valeur', defaultValue: '27' },
    ],
    buildTex: (v) => `\\sqrt[${v.n || 'n'}]{${v.val || 'x'}}`,
  },
  {
    id: 'power-sub',
    name: 'Puissance & Indice',
    category: 'Base & Fractions',
    fields: [
      { key: 'base', label: 'Base', defaultValue: 'x' },
      { key: 'sub', label: 'Indice bas', defaultValue: 'i' },
      { key: 'sup', label: 'Exposant haut', defaultValue: '2' },
    ],
    buildTex: (v) =>
      `${v.base || 'x'}${v.sub ? `_{${v.sub}}` : ''}${v.sup ? `^{${v.sup}}` : ''}`,
  },
  {
    id: 'abs',
    name: 'Valeur absolue |x|',
    category: 'Base & Fractions',
    fields: [{ key: 'val', label: 'Expression', defaultValue: 'x - y' }],
    buildTex: (v) => `|${v.val || 'x'}|`,
  },
  {
    id: 'percent-change',
    name: 'Variation (%)',
    category: 'Base & Fractions',
    fields: [
      { key: 'fin', label: 'Valeur finale', defaultValue: '125' },
      { key: 'init', label: 'Valeur initiale', defaultValue: '100' },
    ],
    buildTex: (v) =>
      `\\frac{${v.fin || 'V_2'} - ${v.init || 'V_1'}}{${v.init || 'V_1'}} \\times 100\\%`,
  },
  {
    id: 'rule-three',
    name: 'Règle de 3 / Produit en croix',
    category: 'Base & Fractions',
    fields: [
      { key: 'b', label: 'Valeur B', defaultValue: '50' },
      { key: 'c', label: 'Multiplié par C', defaultValue: '3' },
      { key: 'a', label: 'Divisé par A', defaultValue: '10' },
    ],
    buildTex: (v) => `x = \\frac{${v.b || 'b'} \\times ${v.c || 'c'}}{${v.a || 'a'}}`,
  },
  {
    id: 'log-base',
    name: 'Logarithme & Exponentielle',
    category: 'Base & Fractions',
    fields: [
      { key: 'base', label: 'Base (ex: 10, 2, e)', defaultValue: '10' },
      { key: 'x', label: 'Valeur x', defaultValue: '100' },
      { key: 'res', label: 'Égal à (optionnel)', defaultValue: '2' },
    ],
    buildTex: (v) =>
      `\\log_{${v.base || 'a'}}(${v.x || 'x'})${v.res ? ` = ${v.res}` : ''}`,
  },
  {
    id: 'exp-e',
    name: 'Exponentielle (eˣ)',
    category: 'Base & Fractions',
    fields: [{ key: 'p', label: 'Exposant', defaultValue: 'x' }],
    buildTex: (v) => `e^{${v.p || 'x'}}`,
  },

  // ── Analyse & Calcul ──────────────────────────────────────────────────────
  {
    id: 'integral',
    name: 'Intégrale définie',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'low', label: 'Borne basse', defaultValue: '0' },
      { key: 'high', label: 'Borne haute', defaultValue: '1' },
      { key: 'expr', label: 'Expression', defaultValue: 'x^2' },
      { key: 'var', label: 'Variable', defaultValue: 'x' },
    ],
    buildTex: (v) =>
      `\\int_{${v.low || 'a'}}^{${v.high || 'b'}} ${v.expr || 'f(x)'} \\, d${v.var || 'x'}`,
  },
  {
    id: 'integral-indef',
    name: 'Primitive / Intégrale simple',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'expr', label: 'Fonction', defaultValue: 'f(x)' },
      { key: 'var', label: 'Variable', defaultValue: 'x' },
    ],
    buildTex: (v) => `\\int ${v.expr || 'f(x)'} \\, d${v.var || 'x'}`,
  },
  {
    id: 'double-integral',
    name: 'Intégrale double (∬)',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'dom', label: 'Domaine D', defaultValue: 'D' },
      { key: 'expr', label: 'Fonction', defaultValue: 'f(x, y)' },
    ],
    buildTex: (v) => `\\iint_{${v.dom || 'D'}} ${v.expr || 'f(x,y)'} \\, dx \\, dy`,
  },
  {
    id: 'sum',
    name: 'Somme (Sigma Σ)',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'idx', label: 'Indice', defaultValue: 'i' },
      { key: 'start', label: 'Départ', defaultValue: '1' },
      { key: 'end', label: 'Fin', defaultValue: 'n' },
      { key: 'term', label: 'Terme', defaultValue: 'x_i' },
    ],
    buildTex: (v) =>
      `\\sum_{${v.idx || 'i'}=${v.start || '1'}}^{${v.end || 'n'}} ${v.term || 'x_i'}`,
  },
  {
    id: 'prod',
    name: 'Produit (Pi ∏)',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'idx', label: 'Indice', defaultValue: 'i' },
      { key: 'start', label: 'Départ', defaultValue: '1' },
      { key: 'end', label: 'Fin', defaultValue: 'n' },
      { key: 'term', label: 'Facteur', defaultValue: 'a_i' },
    ],
    buildTex: (v) =>
      `\\prod_{${v.idx || 'i'}=${v.start || '1'}}^{${v.end || 'n'}} ${v.term || 'a_i'}`,
  },
  {
    id: 'derivative',
    name: 'Dérivée simple (df/dx)',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'fn', label: 'Fonction', defaultValue: 'f' },
      { key: 'var', label: 'Variable', defaultValue: 'x' },
    ],
    buildTex: (v) => `\\frac{d${v.fn || 'f'}}{d${v.var || 'x'}}`,
  },
  {
    id: 'second-derivative',
    name: 'Dérivée seconde (d²f/dx²)',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'fn', label: 'Fonction', defaultValue: 'f' },
      { key: 'var', label: 'Variable', defaultValue: 'x' },
    ],
    buildTex: (v) => `\\frac{d^2 ${v.fn || 'f'}}{d${v.var || 'x'}^2}`,
  },
  {
    id: 'partial-derivative',
    name: 'Dérivée partielle (∂f/∂x)',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'fn', label: 'Fonction', defaultValue: 'f' },
      { key: 'var', label: 'Variable', defaultValue: 'x' },
    ],
    buildTex: (v) => `\\frac{\\partial ${v.fn || 'f'}}{\\partial ${v.var || 'x'}}`,
  },
  {
    id: 'limit',
    name: 'Limite (lim)',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'var', label: 'Variable', defaultValue: 'x' },
      { key: 'to', label: 'Tend vers', defaultValue: '\\infty' },
      { key: 'expr', label: 'Expression', defaultValue: '\\frac{1}{x}' },
    ],
    buildTex: (v) =>
      `\\lim_{${v.var || 'x'} \\to ${v.to || '\\infty'}} ${v.expr || 'f(x)'}`,
  },
  {
    id: 'taylor',
    name: 'Série de Taylor',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'fn', label: 'Fonction', defaultValue: 'f(x)' },
      { key: 'a', label: 'Point a', defaultValue: '0' },
    ],
    buildTex: (v) =>
      `${v.fn || 'f(x)'} = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(${v.a || 'a'})}{n!}(x - ${v.a || 'a'})^n`,
  },

  // ── Algèbre & Matrices ────────────────────────────────────────────────────
  {
    id: 'linear-eq',
    name: 'Équation 1er degré',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'a', defaultValue: '3' },
      { key: 'b', label: 'b', defaultValue: '4' },
      { key: 'c', label: 'Résultat c', defaultValue: '19' },
    ],
    buildTex: (v) => `${v.a || 'a'}x + ${v.b || 'b'} = ${v.c || 'c'}`,
  },
  {
    id: 'quadratic-eq',
    name: 'Équation 2nd degré',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'a', defaultValue: '2' },
      { key: 'b', label: 'b', defaultValue: '5' },
      { key: 'c', label: 'c', defaultValue: '-3' },
    ],
    buildTex: (v) => `${v.a || 'a'}x^2 + ${v.b || 'b'}x + (${v.c || 'c'}) = 0`,
  },
  {
    id: 'discriminant',
    name: 'Discriminant (Δ = b² - 4ac)',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'b', label: 'b', defaultValue: '5' },
      { key: 'a', label: 'a', defaultValue: '2' },
      { key: 'c', label: 'c', defaultValue: '-3' },
    ],
    buildTex: (v) => `\\Delta = (${v.b || 'b'})^2 - 4(${v.a || 'a'})(${v.c || 'c'})`,
  },
  {
    id: 'quadratic-sol',
    name: 'Solutions x₁,₂',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'a', defaultValue: 'a' },
      { key: 'b', label: 'b', defaultValue: 'b' },
      { key: 'c', label: 'c', defaultValue: 'c' },
    ],
    buildTex: (v) =>
      `x = \\frac{-${v.b || 'b'} \\pm \\sqrt{${v.b || 'b'}^2 - 4${v.a || 'a'}${v.c || 'c'}}}{2${v.a || 'a'}}`,
  },
  {
    id: 'id-plus',
    name: 'Identité (a + b)²',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'Terme a', defaultValue: 'a' },
      { key: 'b', label: 'Terme b', defaultValue: 'b' },
    ],
    buildTex: (v) =>
      `(${v.a || 'a'} + ${v.b || 'b'})^2 = ${v.a || 'a'}^2 + 2${v.a || 'a'}${v.b || 'b'} + ${v.b || 'b'}^2`,
  },
  {
    id: 'id-diff-sq',
    name: 'Identité a² − b²',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'Terme a', defaultValue: 'a' },
      { key: 'b', label: 'Terme b', defaultValue: 'b' },
    ],
    buildTex: (v) =>
      `${v.a || 'a'}^2 - ${v.b || 'b'}^2 = (${v.a || 'a'} - ${v.b || 'b'})(${v.a || 'a'} + ${v.b || 'b'})`,
  },
  {
    id: 'system-2eq',
    name: 'Système à 2 équations { }',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'e1', label: 'Équation 1', defaultValue: '2x + y = 5' },
      { key: 'e2', label: 'Équation 2', defaultValue: 'x - y = 1' },
    ],
    buildTex: (v) => `\\begin{cases} ${v.e1 || 'x + y = 1'} \\\\ ${v.e2 || 'x - y = 0'} \\end{cases}`,
  },
  {
    id: 'matrix-2x2',
    name: 'Matrice 2×2',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'Haut gauche', defaultValue: '1' },
      { key: 'b', label: 'Haut droit', defaultValue: '2' },
      { key: 'c', label: 'Bas gauche', defaultValue: '3' },
      { key: 'd', label: 'Bas droit', defaultValue: '4' },
    ],
    buildTex: (v) =>
      `\\begin{pmatrix} ${v.a || 'a'} & ${v.b || 'b'} \\\\ ${v.c || 'c'} & ${v.d || 'd'} \\end{pmatrix}`,
  },
  {
    id: 'matrix-3x3',
    name: 'Matrice 3×3',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'r1', label: 'Ligne 1 (séparée par &)', defaultValue: '1 & 0 & 0' },
      { key: 'r2', label: 'Ligne 2', defaultValue: '0 & 1 & 0' },
      { key: 'r3', label: 'Ligne 3', defaultValue: '0 & 0 & 1' },
    ],
    buildTex: (v) =>
      `\\begin{bmatrix} ${v.r1 || '1 & 0 & 0'} \\\\ ${v.r2 || '0 & 1 & 0'} \\\\ ${v.r3 || '0 & 0 & 1'} \\end{bmatrix}`,
  },
  {
    id: 'vector-norm',
    name: 'Norme & Produit scalaire',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'u', label: 'Vecteur u', defaultValue: 'u' },
      { key: 'v', label: 'Vecteur v', defaultValue: 'v' },
      { key: 'ang', label: 'Angle θ', defaultValue: '\\theta' },
    ],
    buildTex: (v) =>
      `\\vec{${v.u || 'u'}} \\cdot \\vec{${v.v || 'v'}} = \\|\\vec{${v.u || 'u'}}\\| \\|\\vec{${v.v || 'v'}}\\| \\cos(${v.ang || '\\theta'})`,
  },

  // ── Géométrie & Trigo ─────────────────────────────────────────────────────
  {
    id: 'pythagore',
    name: 'Théorème de Pythagore',
    category: 'Géométrie & Trigo',
    fields: [
      { key: 'a', label: 'Côté a', defaultValue: '3' },
      { key: 'b', label: 'Côté b', defaultValue: '4' },
      { key: 'c', label: 'Hypoténuse c', defaultValue: '5' },
    ],
    buildTex: (v) => `${v.a || 'a'}^2 + ${v.b || 'b'}^2 = ${v.c || 'c'}^2`,
  },
  {
    id: 'distance-2d',
    name: 'Distance entre 2 points',
    category: 'Géométrie & Trigo',
    fields: [
      { key: 'dx', label: 'x₂ - x₁', defaultValue: 'x_2 - x_1' },
      { key: 'dy', label: 'y₂ - y₁', defaultValue: 'y_2 - y_1' },
    ],
    buildTex: (v) => `d = \\sqrt{(${v.dx || 'x_2-x_1'})^2 + (${v.dy || 'y_2-y_1'})^2}`,
  },
  {
    id: 'circle-area',
    name: 'Aire & Périmètre du disque',
    category: 'Géométrie & Trigo',
    fields: [{ key: 'r', label: 'Rayon r', defaultValue: 'r' }],
    buildTex: (v) => `A = \\pi ${v.r || 'r'}^2`,
  },
  {
    id: 'sphere-vol',
    name: 'Volume d’une sphère',
    category: 'Géométrie & Trigo',
    fields: [{ key: 'r', label: 'Rayon r', defaultValue: 'r' }],
    buildTex: (v) => `V = \\frac{4}{3} \\pi ${v.r || 'r'}^3`,
  },
  {
    id: 'trigo-id',
    name: 'Identité cos² + sin² = 1',
    category: 'Géométrie & Trigo',
    fields: [{ key: 't', label: 'Angle', defaultValue: '\\theta' }],
    buildTex: (v) => `\\cos^2(${v.t || '\\theta'}) + \\sin^2(${v.t || '\\theta'}) = 1`,
  },
  {
    id: 'al-kashi',
    name: 'Al-Kashi (Loi des cosinus)',
    category: 'Géométrie & Trigo',
    fields: [
      { key: 'a', label: 'Côté a', defaultValue: 'a' },
      { key: 'b', label: 'Côté b', defaultValue: 'b' },
      { key: 'c', label: 'Côté c', defaultValue: 'c' },
      { key: 'g', label: 'Angle γ', defaultValue: '\\gamma' },
    ],
    buildTex: (v) =>
      `${v.c || 'c'}^2 = ${v.a || 'a'}^2 + ${v.b || 'b'}^2 - 2${v.a || 'a'}${v.b || 'b'}\\cos(${v.g || '\\gamma'})`,
  },
  {
    id: 'euler',
    name: 'Formule d’Euler',
    category: 'Géométrie & Trigo',
    fields: [{ key: 't', label: 'Angle θ', defaultValue: '\\theta' }],
    buildTex: (v) =>
      `e^{i${v.t || '\\theta'}} = \\cos(${v.t || '\\theta'}) + i\\sin(${v.t || '\\theta'})`,
  },

  // ── Stats & Probas ────────────────────────────────────────────────────────
  {
    id: 'mean',
    name: 'Moyenne arithmétique',
    category: 'Stats & Probas',
    fields: [
      { key: 'n', label: 'Effectif n', defaultValue: 'n' },
      { key: 'xi', label: 'Valeurs', defaultValue: 'x_i' },
    ],
    buildTex: (v) =>
      `\\bar{x} = \\frac{1}{${v.n || 'n'}} \\sum_{i=1}^{${v.n || 'n'}} ${v.xi || 'x_i'}`,
  },
  {
    id: 'weighted-mean',
    name: 'Moyenne pondérée',
    category: 'Stats & Probas',
    fields: [
      { key: 'w', label: 'Poids', defaultValue: 'w_i' },
      { key: 'x', label: 'Valeurs', defaultValue: 'x_i' },
    ],
    buildTex: (v) =>
      `\\bar{x} = \\frac{\\sum ${v.w || 'w_i'} ${v.x || 'x_i'}}{\\sum ${v.w || 'w_i'}}`,
  },
  {
    id: 'variance',
    name: 'Variance (σ²)',
    category: 'Stats & Probas',
    fields: [
      { key: 'n', label: 'Effectif N', defaultValue: 'N' },
      { key: 'xi', label: 'Valeur', defaultValue: 'x_i' },
      { key: 'mu', label: 'Moyenne μ', defaultValue: '\\mu' },
    ],
    buildTex: (v) =>
      `\\sigma^2 = \\frac{1}{${v.n || 'N'}} \\sum_{i=1}^{${v.n || 'N'}} (${v.xi || 'x_i'} - ${v.mu || '\\mu'})^2`,
  },
  {
    id: 'stddev',
    name: 'Écart-type (σ)',
    category: 'Stats & Probas',
    fields: [
      { key: 'n', label: 'Effectif N', defaultValue: 'N' },
      { key: 'xi', label: 'Valeur', defaultValue: 'x_i' },
      { key: 'mu', label: 'Moyenne μ', defaultValue: '\\mu' },
    ],
    buildTex: (v) =>
      `\\sigma = \\sqrt{\\frac{1}{${v.n || 'N'}} \\sum_{i=1}^{${v.n || 'N'}} (${v.xi || 'x_i'} - ${v.mu || '\\mu'})^2}`,
  },
  {
    id: 'z-score',
    name: 'Score Z (Loi normale)',
    category: 'Stats & Probas',
    fields: [
      { key: 'x', label: 'Valeur x', defaultValue: 'x' },
      { key: 'mu', label: 'Moyenne μ', defaultValue: '\\mu' },
      { key: 's', label: 'Écart-type σ', defaultValue: '\\sigma' },
    ],
    buildTex: (v) => `Z = \\frac{${v.x || 'x'} - ${v.mu || '\\mu'}}{${v.s || '\\sigma'}}`,
  },
  {
    id: 'binom',
    name: 'Combinaison (k parmi n)',
    category: 'Stats & Probas',
    fields: [
      { key: 'n', label: 'Total n', defaultValue: 'n' },
      { key: 'k', label: 'Choix k', defaultValue: 'k' },
    ],
    buildTex: (v) =>
      `\\binom{${v.n || 'n'}}{${v.k || 'k'}} = \\frac{${v.n || 'n'}!}{${v.k || 'k'}!(${v.n || 'n'}-${v.k || 'k'})!}`,
  },
  {
    id: 'binomial-dist',
    name: 'Loi Binomiale P(X=k)',
    category: 'Stats & Probas',
    fields: [
      { key: 'n', label: 'Essais n', defaultValue: 'n' },
      { key: 'k', label: 'Succès k', defaultValue: 'k' },
      { key: 'p', label: 'Proba p', defaultValue: 'p' },
    ],
    buildTex: (v) =>
      `P(X=${v.k || 'k'}) = \\binom{${v.n || 'n'}}{${v.k || 'k'}} ${v.p || 'p'}^{${v.k || 'k'}} (1-${v.p || 'p'})^{${v.n || 'n'}-${v.k || 'k'}}`,
  },
  {
    id: 'bayes',
    name: 'Théorème de Bayes',
    category: 'Stats & Probas',
    fields: [
      { key: 'a', label: 'Événement A', defaultValue: 'A' },
      { key: 'b', label: 'Événement B', defaultValue: 'B' },
    ],
    buildTex: (v) =>
      `P(${v.a || 'A'}|${v.b || 'B'}) = \\frac{P(${v.b || 'B'}|${v.a || 'A'}) \\cdot P(${v.a || 'A'})}{P(${v.b || 'B'})}`,
  },

  // ── Physique & Chimie ─────────────────────────────────────────────────────
  {
    id: 'relativity',
    name: 'Énergie relativiste (E=mc²)',
    category: 'Physique & Chimie',
    fields: [
      { key: 'e', label: 'Énergie', defaultValue: 'E' },
      { key: 'm', label: 'Masse', defaultValue: 'm' },
      { key: 'c', label: 'Vitesse', defaultValue: 'c' },
    ],
    buildTex: (v) => `${v.e || 'E'} = ${v.m || 'm'}${v.c || 'c'}^2`,
  },
  {
    id: 'kinetic',
    name: 'Énergie cinétique',
    category: 'Physique & Chimie',
    fields: [
      { key: 'm', label: 'Masse m (kg)', defaultValue: '10' },
      { key: 'v', label: 'Vitesse v (m/s)', defaultValue: '5' },
    ],
    buildTex: (v) => `E_c = \\frac{1}{2} ${v.m || 'm'} \\cdot ${v.v || 'v'}^2`,
  },
  {
    id: 'newton-f',
    name: '2ème loi de Newton',
    category: 'Physique & Chimie',
    fields: [
      { key: 'm', label: 'Masse m', defaultValue: 'm' },
      { key: 'a', label: 'Accélération a', defaultValue: 'a' },
    ],
    buildTex: (v) => `\\vec{F} = ${v.m || 'm'} \\cdot \\vec{${v.a || 'a'}}`,
  },
  {
    id: 'gravity',
    name: 'Gravitation universelle',
    category: 'Physique & Chimie',
    fields: [
      { key: 'm1', label: 'Masse 1', defaultValue: 'm_1' },
      { key: 'm2', label: 'Masse 2', defaultValue: 'm_2' },
      { key: 'r', label: 'Distance r', defaultValue: 'r' },
    ],
    buildTex: (v) =>
      `F = G \\frac{${v.m1 || 'm_1'} ${v.m2 || 'm_2'}}{${v.r || 'r'}^2}`,
  },
  {
    id: 'ohm',
    name: 'Loi d’Ohm & Puissance',
    category: 'Physique & Chimie',
    fields: [
      { key: 'r', label: 'Résistance R', defaultValue: 'R' },
      { key: 'i', label: 'Intensité I', defaultValue: 'I' },
    ],
    buildTex: (v) => `U = ${v.r || 'R'} \\times ${v.i || 'I'}`,
  },
  {
    id: 'ideal-gas',
    name: 'Gaz parfaits (PV = nRT)',
    category: 'Physique & Chimie',
    fields: [
      { key: 'p', label: 'Pression P', defaultValue: 'P' },
      { key: 'v', label: 'Volume V', defaultValue: 'V' },
      { key: 'n', label: 'Moles n', defaultValue: 'n' },
      { key: 't', label: 'Température T (K)', defaultValue: 'T' },
    ],
    buildTex: (v) => `${v.p || 'P'}${v.v || 'V'} = ${v.n || 'n'}R${v.t || 'T'}`,
  },
  {
    id: 'molarity',
    name: 'Concentration molaire & pH',
    category: 'Physique & Chimie',
    fields: [
      { key: 'n', label: 'Quantité n (mol)', defaultValue: 'n' },
      { key: 'v', label: 'Volume V (L)', defaultValue: 'V' },
    ],
    buildTex: (v) => `C = \\frac{${v.n || 'n'}}{${v.v || 'V'}}`,
  },
  {
    id: 'ph',
    name: 'Calcul du pH',
    category: 'Physique & Chimie',
    fields: [{ key: 'c', label: 'Concentration [H₃O⁺]', defaultValue: '10^{-3}' }],
    buildTex: (v) => `\\text{pH} = -\\log_{10}(${v.c || 'C'})`,
  },

  // ── Finance & Info ────────────────────────────────────────────────────────
  {
    id: 'compound',
    name: 'Intérêts composés',
    category: 'Finance & Info',
    fields: [
      { key: 'c0', label: 'Capital initial', defaultValue: '1000' },
      { key: 't', label: 'Taux (ex: 0.05)', defaultValue: '0.05' },
      { key: 'n', label: 'Durée n', defaultValue: '10' },
    ],
    buildTex: (v) => `C_{${v.n || 'n'}} = ${v.c0 || 'C_0'}(1 + ${v.t || 't'})^{${v.n || 'n'}}`,
  },
  {
    id: 'van',
    name: 'Valeur Actuelle Nette (VAN)',
    category: 'Finance & Info',
    fields: [
      { key: 'i0', label: 'Investissement I₀', defaultValue: 'I_0' },
      { key: 'cf', label: 'Cash-Flow CFₜ', defaultValue: 'CF_t' },
      { key: 'r', label: 'Taux r', defaultValue: 'r' },
      { key: 'n', label: 'Périodes n', defaultValue: 'n' },
    ],
    buildTex: (v) =>
      `\\text{VAN} = -${v.i0 || 'I_0'} + \\sum_{t=1}^{${v.n || 'n'}} \\frac{${v.cf || 'CF_t'}}{(1+${v.r || 'r'})^t}`,
  },
  {
    id: 'margin',
    name: 'Taux de marge (%)',
    category: 'Finance & Info',
    fields: [
      { key: 'pv', label: 'Prix vente', defaultValue: 'PV' },
      { key: 'pa', label: 'Coût achat', defaultValue: 'PA' },
    ],
    buildTex: (v) =>
      `\\text{Marge} = \\frac{${v.pv || 'PV'} - ${v.pa || 'PA'}}{${v.pv || 'PV'}} \\times 100\\%`,
  },
  {
    id: 'big-o',
    name: 'Complexité Algorithmique O(...)',
    category: 'Finance & Info',
    fields: [
      { key: 'fn', label: 'Coût T(n)', defaultValue: 'T(n)' },
      { key: 'comp', label: 'Classe O(...)', defaultValue: 'n \\log n' },
    ],
    buildTex: (v) => `${v.fn || 'T(n)'} = O(${v.comp || 'n'})`,
  },
  {
    id: 'master-thm',
    name: 'Récurrence (Master Theorem)',
    category: 'Finance & Info',
    fields: [
      { key: 'a', label: 'Sous-problèmes a', defaultValue: '2' },
      { key: 'b', label: 'Division b', defaultValue: '2' },
      { key: 'f', label: 'Coût fusion f(n)', defaultValue: 'O(n)' },
    ],
    buildTex: (v) =>
      `T(n) = ${v.a || 'a'} T\\left(\\frac{n}{${v.b || 'b'}}\\right) + ${v.f || 'f(n)'}`,
  },
  {
    id: 'entropy',
    name: 'Entropie de Shannon H(X)',
    category: 'Finance & Info',
    fields: [{ key: 'p', label: 'Probabilité pᵢ', defaultValue: 'p_i' }],
    buildTex: (v) =>
      `H(X) = -\\sum_{i=1}^{n} ${v.p || 'p_i'} \\log_2(${v.p || 'p_i'})`,
  },
  ...EXTRA_MATH_FORMULAS,
  ...SUPERIEUR_MATH_FORMULAS,
];

const CUSTOM_FORMULAS_STORAGE_KEY = 'notebook_custom_math_formulas_v1';

interface SavedCustomFormula {
  id: string;
  name: string;
  tex: string;
}

function loadCustomFormulas(): SavedCustomFormula[] {
  try {
    const raw = localStorage.getItem(CUSTOM_FORMULAS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const QUICK_SYMBOLS: Array<{ display: string; tex: string; title: string }> = [
  { display: 'π', tex: '\\pi', title: 'Pi' },
  { display: 'α', tex: '\\alpha', title: 'Alpha' },
  { display: 'β', tex: '\\beta', title: 'Bêta' },
  { display: 'γ', tex: '\\gamma', title: 'Gamma' },
  { display: 'θ', tex: '\\theta', title: 'Thêta' },
  { display: 'λ', tex: '\\lambda', title: 'Lambda' },
  { display: 'μ', tex: '\\mu', title: 'Mu' },
  { display: 'σ', tex: '\\sigma', title: 'Sigma' },
  { display: 'Δ', tex: '\\Delta', title: 'Delta' },
  { display: 'Σ', tex: '\\Sigma', title: 'Sigma majuscule' },
  { display: 'Ω', tex: '\\Omega', title: 'Oméga' },
  { display: '±', tex: '\\pm', title: 'Plus ou moins' },
  { display: '×', tex: '\\times', title: 'Multiplier' },
  { display: '÷', tex: '\\div', title: 'Diviser' },
  { display: '·', tex: '\\cdot', title: 'Point' },
  { display: '=', tex: '=', title: 'Égal' },
  { display: '≤', tex: '\\le', title: 'Inférieur ou égal' },
  { display: '≥', tex: '\\ge', title: 'Supérieur ou égal' },
  { display: '≠', tex: '\\neq', title: 'Différent' },
  { display: '≈', tex: '\\approx', title: 'Environ égal' },
  { display: '→', tex: '\\to', title: 'Flèche' },
  { display: '⇒', tex: '\\implies', title: 'Implique' },
  { display: '⇔', tex: '\\iff', title: 'Équivalent à' },
  { display: '∀', tex: '\\forall', title: 'Pour tout' },
  { display: '∃', tex: '\\exists', title: 'Il existe' },
  { display: '∈', tex: '\\in', title: 'Appartient à' },
  { display: 'ℝ', tex: '\\mathbb{R}', title: 'Réels' },
  { display: 'ℕ', tex: '\\mathbb{N}', title: 'Entiers naturels' },
  { display: '∞', tex: '\\infty', title: 'Infini' },
  { display: '√', tex: '\\sqrt{x}', title: 'Racine carrée' },
  { display: 'x²', tex: '^2', title: 'Au carré' },
  { display: 'xⁿ', tex: '^{n}', title: 'Puissance n' },
  { display: 'xᵢ', tex: '_i', title: 'Indice i' },
];

const CONNECTORS: Array<{ id: string; label: string; tex: string }> = [
  { id: 'eq', label: '=', tex: ' = ' },
  { id: 'approx', label: '≈', tex: ' \\approx ' },
  { id: 'neq', label: '≠', tex: ' \\neq ' },
  { id: 'le', label: '≤', tex: ' \\le ' },
  { id: 'ge', label: '≥', tex: ' \\ge ' },
  { id: 'implies', label: '⇒', tex: ' \\implies ' },
  { id: 'iff', label: '⇔', tex: ' \\iff ' },
  { id: 'plus', label: '+', tex: ' + ' },
  { id: 'minus', label: '−', tex: ' - ' },
  { id: 'times', label: '×', tex: ' \\times ' },
  { id: 'div', label: '÷', tex: ' \\div ' },
  { id: 'newline', label: 'Nouvelle ligne', tex: ' \\\\ ' },
];

interface ComposedPart {
  id: string;
  label: string;
  tex: string;
  connectorAfter: string;
}

interface MathFormulaBuilderModalProps {
  theme: NotesThemePreset;
  initialMode?: 'library' | 'free' | 'science';
  initialScienceTool?: 'plot' | 'plot3d' | 'chart' | 'variation' | 'calculus' | 'chem' | 'circuit';
  initialCalcMode?: 'limit' | 'derivative' | 'integral' | 'continuity' | 'equation' | 'matrix' | 'complex' | 'sequence' | 'ode' | 'proba' | 'arith' | 'advanced' | 'study';
  onInsert: (markdownSnippet: string) => void;
  onClose: () => void;
}

class SafeMathPreviewBoundary extends React.Component<
  { fallback: React.ReactNode; resetKey: string; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; resetKey: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidUpdate(prevProps: { resetKey: string }) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export const MathFormulaBuilderModal: React.FC<MathFormulaBuilderModalProps> = ({
  theme,
  initialMode = 'library',
  initialScienceTool = 'plot',
  initialCalcMode = 'limit',
  onInsert,
  onClose,
}) => {
  const [editorMode, setEditorMode] = useState<'library' | 'free' | 'science'>(initialMode);
  const [scienceTool, setScienceTool] = useState<'plot' | 'plot3d' | 'chart' | 'variation' | 'calculus' | 'chem' | 'circuit'>(initialScienceTool);
  const [calcMode, setCalcMode] = useState<
    'limit' | 'derivative' | 'integral' | 'continuity' | 'equation' | 'matrix' | 'complex' | 'sequence' | 'ode' | 'proba' | 'arith' | 'advanced' | 'study'
  >(initialCalcMode);
  const [calcExpr, setCalcExpr] = useState<string>('sin(x)/x');
  const [calcVar, setCalcVar] = useState<string>('x');
  const [limTarget, setLimTarget] = useState<string>('0');
  const [limDir, setLimDir] = useState<'both' | 'left' | 'right'>('both');
  const [derivOrder, setDerivOrder] = useState<number>(2);
  const [derivEvalAt, setDerivEvalAt] = useState<string>('0');
  const [intLower, setIntLower] = useState<string>('');
  const [intUpper, setIntUpper] = useState<string>('');
  // Study & Continuity point states
  const [studyMin, setStudyMin] = useState<string>('-5');
  const [studyMax, setStudyMax] = useState<string>('5');
  const [studyStep, setStudyStep] = useState<string>('1');
  const [contX0, setContX0] = useState<string>('0');
  // Complex numbers states
  const [cpxSubMode, setCpxSubMode] = useState<'single' | 'ops' | 'quadratic' | 'geometry' | 'transform'>('single');
  const [cpxZ1, setCpxZ1] = useState<string>('1 + i');
  const [cpxZ2, setCpxZ2] = useState<string>('1 - i');
  const [cpxZ3, setCpxZ3] = useState<string>('3 - 2*i');
  const [cpxOp, setCpxOp] = useState<'add' | 'sub' | 'mul' | 'div'>('div');
  const [cpxPowerN, setCpxPowerN] = useState<number>(4);
  const [cpxRootN, setCpxRootN] = useState<number>(3);
  const [cpxCoefA, setCpxCoefA] = useState<string>('1');
  const [cpxCoefB, setCpxCoefB] = useState<string>('5 + i');
  const [cpxCoefC, setCpxCoefC] = useState<string>('6 + 7*i');
  const [cpxTrA, setCpxTrA] = useState<string>('1 + i');
  const [cpxTrB, setCpxTrB] = useState<string>('-1 - 3*i');
  // Sequences states
  const [seqMode, setSeqMode] = useState<'arith' | 'geom' | 'arith_geom' | 'recurrence'>('arith_geom');
  const [seqP, setSeqP] = useState<string>('0');
  const [seqUp, setSeqUp] = useState<string>('2');
  const [seqRQ, setSeqRQ] = useState<string>('0.5');
  const [seqB, setSeqB] = useState<string>('3');
  const [seqN, setSeqN] = useState<string>('10');
  const [seqExpr, setSeqExpr] = useState<string>('(2*x + 1)/(x + 2)');
  // ODE states
  const [odeOrder, setOdeOrder] = useState<1 | 2>(2);
  const [odeA, setOdeA] = useState<string>('1');
  const [odeB, setOdeB] = useState<string>('-3');
  const [odeC, setOdeC] = useState<string>('2');
  const [odeRhs, setOdeRhs] = useState<string>('0');
  const [odeX0, setOdeX0] = useState<string>('0');
  const [odeY0, setOdeY0] = useState<string>('1');
  const [odeDy0, setOdeDy0] = useState<string>('0');
  const [eqInput, setEqInput] = useState<string>('2*x^2 - 5*x + 2 = 0');
  const [matAInput, setMatAInput] = useState<string>('1, 2\n3, 4');
  const [matBInput, setMatBInput] = useState<string>('2, 0\n1, 2');
  const [advMode, setAdvMode] = useState<'taylor' | 'laplace' | 'ilaplace' | 'algebra' | 'table'>('taylor');
  const [advCenter, setAdvCenter] = useState<string>('0');
  const [advOrder, setAdvOrder] = useState<number>(5);
  // Probability states
  const [probSubMode, setProbSubMode] = useState<ProbabilitySubMode>('binomial');
  const [probN, setProbN] = useState<string>('10');
  const [probK, setProbK] = useState<string>('4');
  const [probP, setProbP] = useState<string>('0.4');
  const [probMu, setProbMu] = useState<string>('0');
  const [probSigma, setProbSigma] = useState<string>('1');
  const [probA, setProbA] = useState<string>('2');
  const [probB, setProbB] = useState<string>('6');
  const [probPA, setProbPA] = useState<string>('0.4');
  const [probPBA, setProbPBA] = useState<string>('0.85');
  const [probPBNA, setProbPBNA] = useState<string>('0.15');
  const [probLblA, setProbLblA] = useState<string>('A');
  const [probLblB, setProbLblB] = useState<string>('B');
  // Arithmetic & Horner states
  const [arithSubMode, setArithSubMode] = useState<ArithmeticSubMode>('horner');
  const [hornerPoly, setHornerPoly] = useState<string>('x^3 - 6*x^2 + 11*x - 6');
  const [hornerX0, setHornerX0] = useState<string>('2');
  const [arithA, setArithA] = useState<string>('168');
  const [arithB, setArithB] = useState<string>('120');
  const [arithC, setArithC] = useState<string>('24');
  const [arithModN, setArithModN] = useState<string>('11');
  const [arithPowK, setArithPowK] = useState<string>('10');
  const [tblMin, setTblMin] = useState<string>('-3');
  const [tblMax, setTblMax] = useState<string>('3');
  const [tblStep, setTblStep] = useState<string>('1');
  const [activeCalcInput, setActiveCalcInput] = useState<'expr' | 'limTarget' | 'intLower' | 'intUpper' | 'derivEvalAt'>('expr');
  const [calcKbGroup, setCalcKbGroup] = useState<'all' | 'alg' | 'trigo' | 'exp' | 'hyp'>('all');
  // Chemistry Studio states
  const [chemSubTab, setChemSubTab] = useState<'ce' | 'periodic' | 'molar' | 'ph' | 'balance'>('periodic');
  const [chemMolarFormula, setChemMolarFormula] = useState<string>('H2SO4');
  const [chemPhMode, setChemPhMode] = useState<PhMode>('buffer');
  const [chemConcA, setChemConcA] = useState<string>('0.1');
  const [chemConcB, setChemConcB] = useState<string>('0.15');
  const [chemPka, setChemPka] = useState<string>('4.75');
  const [chemE0, setChemE0] = useState<string>('0.77');
  const [chemNElec, setChemNElec] = useState<string>('1');
  const [chemQRatio, setChemQRatio] = useState<string>('10');
  const [chemEqInput, setChemEqInput] = useState<string>('Fe + O2 -> Fe2O3');
  const [chemElemFilter, setChemElemFilter] = useState<string>('');
  const calcExprRef = useRef<HTMLInputElement | null>(null);
  const limTargetRef = useRef<HTMLInputElement | null>(null);
  const intLowerRef = useRef<HTMLInputElement | null>(null);
  const intUpperRef = useRef<HTMLInputElement | null>(null);
  const derivEvalRef = useRef<HTMLInputElement | null>(null);

  const calcLimitResult = useMemo<LimitCalculationResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'limit') return null;
    try {
      return computeLimitWithSteps(calcExpr, limTarget, limDir, calcVar);
    } catch {
      return null;
    }
  }, [scienceTool, calcMode, calcExpr, limTarget, limDir, calcVar]);

  const calcDerivativeResult = useMemo<DerivativeCalculationResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'derivative') return null;
    try {
      return computeDerivativeWithSteps(calcExpr, derivOrder, derivEvalAt, calcVar);
    } catch {
      return null;
    }
  }, [scienceTool, calcMode, calcExpr, derivOrder, derivEvalAt, calcVar]);

  const calcIntegralResult = useMemo<IntegralCalculationResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'integral') return null;
    try {
      return computeIntegralWithSteps(
        calcExpr,
        intLower.trim() && intUpper.trim() ? { lower: intLower, upper: intUpper } : undefined,
        calcVar,
      );
    } catch {
      return null;
    }
  }, [scienceTool, calcMode, calcExpr, intLower, intUpper, calcVar]);

  const calcEquationResult = useMemo<EquationCalculationResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'equation') return null;
    try {
      return computeEquationWithSteps(eqInput, calcVar);
    } catch {
      return null;
    }
  }, [scienceTool, calcMode, eqInput, calcVar]);

  const calcMatrixResult = useMemo<MatrixCalculationResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'matrix') return null;
    try {
      return computeMatrixWithSteps(matAInput, matBInput);
    } catch {
      return null;
    }
  }, [scienceTool, calcMode, matAInput, matBInput]);

  const calcAdvancedResult = useMemo<AdvancedCasResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'advanced') return null;
    try {
      return computeAdvancedCasWithSteps(calcExpr, advMode, {
        center: advCenter,
        order: advOrder,
        varName: calcVar,
        tMin: Number.isFinite(parseFloat(tblMin)) ? parseFloat(tblMin) : -3,
        tMax: Number.isFinite(parseFloat(tblMax)) ? parseFloat(tblMax) : 3,
        tStep: Number.isFinite(parseFloat(tblStep)) ? parseFloat(tblStep) : 1,
      });
    } catch {
      return null;
    }
  }, [scienceTool, calcMode, calcExpr, advMode, advCenter, advOrder, calcVar, tblMin, tblMax, tblStep]);

  const calcFullStudyResult = useMemo<FullStudyCalculationResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'study') return null;
    try {
      const lo = parseFloat(studyMin.replace(',', '.'));
      const hi = parseFloat(studyMax.replace(',', '.'));
      const st = parseFloat(studyStep.replace(',', '.'));
      return computeFullStudyWithSteps(calcExpr, calcVar, {
        xmin: Number.isFinite(lo) ? lo : -5,
        xmax: Number.isFinite(hi) ? hi : 5,
        step: Number.isFinite(st) && st > 0 ? st : undefined,
        x0: contX0,
      });
    } catch {
      return null;
    }
  }, [scienceTool, calcMode, calcExpr, calcVar, studyMin, studyMax, studyStep, contX0]);

  const calcContinuityResult = useMemo<ContinuityDiffResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'continuity') return null;
    return analyzeContinuityAndDiffAtPoint(calcExpr, contX0, calcVar);
  }, [scienceTool, calcMode, calcExpr, contX0, calcVar]);

  const calcComplexResult = useMemo<ComplexCalcResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'complex') return null;
    return computeComplexCalcWithSteps({
      subMode: cpxSubMode,
      z1Raw: cpxZ1,
      z2Raw: cpxZ2,
      z3Raw: cpxZ3,
      op: cpxOp,
      powerN: cpxPowerN,
      rootN: cpxRootN,
      coefA: cpxCoefA,
      coefB: cpxCoefB,
      coefC: cpxCoefC,
      transformA: cpxTrA,
      transformB: cpxTrB,
    });
  }, [scienceTool, calcMode, cpxSubMode, cpxZ1, cpxZ2, cpxZ3, cpxOp, cpxPowerN, cpxRootN, cpxCoefA, cpxCoefB, cpxCoefC, cpxTrA, cpxTrB]);

  const calcSequenceResult = useMemo<SequenceCalcResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'sequence') return null;
    const p = parseInt(seqP, 10);
    const uP = parseFloat(seqUp.replace(',', '.'));
    const rq = parseFloat(seqRQ.replace(',', '.'));
    const bC = parseFloat(seqB.replace(',', '.'));
    const nT = parseInt(seqN, 10);
    if (!Number.isFinite(uP) || !Number.isFinite(rq)) return null;
    return computeSequenceWithSteps({
      mode: seqMode,
      pIndex: Number.isFinite(p) ? p : 0,
      uP,
      rOrQ: rq,
      bConst: Number.isFinite(bC) ? bC : 0,
      nTarget: Number.isFinite(nT) ? nT : 10,
      recurrenceExpr: seqExpr,
    });
  }, [scienceTool, calcMode, seqMode, seqP, seqUp, seqRQ, seqB, seqN, seqExpr]);

  const calcOdeResult = useMemo<OdeCalcResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'ode') return null;
    const a = parseFloat(odeA.replace(',', '.'));
    const b = parseFloat(odeB.replace(',', '.'));
    const c = parseFloat(odeC.replace(',', '.'));
    const rhs = parseFloat(odeRhs.replace(',', '.'));
    const x0 = odeX0.trim() ? parseFloat(odeX0.replace(',', '.')) : undefined;
    const y0 = odeY0.trim() ? parseFloat(odeY0.replace(',', '.')) : undefined;
    const dy0 = odeDy0.trim() ? parseFloat(odeDy0.replace(',', '.')) : undefined;
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) return null;
    return computeOdeWithSteps({
      order: odeOrder,
      a,
      b,
      c,
      rhsConst: Number.isFinite(rhs) ? rhs : 0,
      x0: Number.isFinite(x0) ? x0 : undefined,
      y0: Number.isFinite(y0) ? y0 : undefined,
      dy0: Number.isFinite(dy0) ? dy0 : undefined,
    });
  }, [scienceTool, calcMode, odeOrder, odeA, odeB, odeC, odeRhs, odeX0, odeY0, odeDy0]);

  const calcProbaResult = useMemo<ProbabilityCalcResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'proba') return null;
    const n = parseFloat(probN.replace(',', '.'));
    const k = parseFloat(probK.replace(',', '.'));
    const p = parseFloat(probP.replace(',', '.'));
    const mu = parseFloat(probMu.replace(',', '.'));
    const sigma = parseFloat(probSigma.replace(',', '.'));
    const a = parseFloat(probA.replace(',', '.'));
    const b = parseFloat(probB.replace(',', '.'));
    const pA = parseFloat(probPA.replace(',', '.'));
    const pBA = parseFloat(probPBA.replace(',', '.'));
    const pBNA = parseFloat(probPBNA.replace(',', '.'));
    return computeProbabilityWithSteps({
      subMode: probSubMode,
      n: Number.isFinite(n) ? n : 10,
      k: Number.isFinite(k) ? k : 3,
      p: Number.isFinite(p) ? p : 0.4,
      mu: Number.isFinite(mu) ? mu : 0,
      sigma: Number.isFinite(sigma) ? sigma : 1,
      a: Number.isFinite(a) ? a : 0,
      b: Number.isFinite(b) ? b : 5,
      pA: Number.isFinite(pA) ? pA : 0.4,
      pBgivenA: Number.isFinite(pBA) ? pBA : 0.85,
      pBgivenNotA: Number.isFinite(pBNA) ? pBNA : 0.15,
      labelA: probLblA,
      labelB: probLblB,
    });
  }, [scienceTool, calcMode, probSubMode, probN, probK, probP, probMu, probSigma, probA, probB, probPA, probPBA, probPBNA, probLblA, probLblB]);

  const calcArithResult = useMemo<ArithmeticCalcResult | null>(() => {
    if (scienceTool !== 'calculus' || calcMode !== 'arith') return null;
    const x0 = parseFloat(hornerX0.replace(',', '.'));
    const a = parseFloat(arithA.replace(',', '.'));
    const b = parseFloat(arithB.replace(',', '.'));
    const c = arithC.trim() ? parseFloat(arithC.replace(',', '.')) : undefined;
    const modN = parseFloat(arithModN.replace(',', '.'));
    const powerK = parseFloat(arithPowK.replace(',', '.'));
    return computeArithmeticHornerWithSteps({
      subMode: arithSubMode,
      polyInput: hornerPoly,
      x0: Number.isFinite(x0) ? x0 : 2,
      a: Number.isFinite(a) ? a : 168,
      b: Number.isFinite(b) ? b : 120,
      c: c !== undefined && Number.isFinite(c) ? c : undefined,
      modN: Number.isFinite(modN) ? modN : 11,
      powerK: Number.isFinite(powerK) ? powerK : 10,
    });
  }, [scienceTool, calcMode, arithSubMode, hornerPoly, hornerX0, arithA, arithB, arithC, arithModN, arithPowK]);

  const insertCalcSymbol = (tok: string, offsetFromEnd = 0) => {
    if (activeCalcInput === 'limTarget' && calcMode === 'limit') {
      insertIntoScienceInput(limTargetRef.current, limTarget, setLimTarget, tok, offsetFromEnd);
    } else if (activeCalcInput === 'intLower' && calcMode === 'integral') {
      insertIntoScienceInput(intLowerRef.current, intLower, setIntLower, tok, offsetFromEnd);
    } else if (activeCalcInput === 'intUpper' && calcMode === 'integral') {
      insertIntoScienceInput(intUpperRef.current, intUpper, setIntUpper, tok, offsetFromEnd);
    } else if (activeCalcInput === 'derivEvalAt' && calcMode === 'derivative') {
      insertIntoScienceInput(derivEvalRef.current, derivEvalAt, setDerivEvalAt, tok, offsetFromEnd);
    } else {
      insertIntoScienceInput(calcExprRef.current, calcExpr, setCalcExpr, tok, offsetFromEnd);
    }
  };
  const [plotDraft, setPlotDraft] = useState<string>('xmin=-6\nxmax=7\nymax=7\ncos(x)\n0.2*x^2 - 1');
  const [varAutoExpr, setVarAutoExpr] = useState<string>('x^3 - 3*x');
  const [varAutoMin, setVarAutoMin] = useState<string>('-∞');
  const [varAutoMax, setVarAutoMax] = useState<string>('+∞');
  const [varAutoLive, setVarAutoLive] = useState<boolean>(true);
  const [varAutoError, setVarAutoError] = useState<string | null>(null);
  const [varXDraft, setVarXDraft] = useState<string>('-∞, -1, 1, +∞');
  const [varSignDraft, setVarSignDraft] = useState<string>('+, 0, -, 0, +');
  const [varFxDraft, setVarFxDraft] = useState<string>('-∞, ↗, 2, ↘, -2, ↗, +∞');
  const [activeVarField, setActiveVarField] = useState<'x' | 'sign' | 'fx'>('fx');
  const [chemDraft, setChemDraft] = useState<string>('2H2 + O2 -> 2H2O');
  const [circuitDraft, setCircuitDraft] = useState<string>('[V:5V] -- [R:220Ω] -- [LED] -- [GND]');
  const [archSubTab, setArchSubTab] = useState<'circuit' | 'binary' | 'kmap' | 'pipeline' | 'cache'>('circuit');
  const [archToggledInputs, setArchToggledInputs] = useState<Record<string, 0 | 1>>({});
  const [binInput, setBinInput] = useState<string>('-42');
  const [binBits, setBinBits] = useState<8 | 16 | 32>(8);
  const [kmapVars, setKmapVars] = useState<2 | 3 | 4>(3);
  const [kmapExpr, setKmapExpr] = useState<string>('(A AND B) OR (NOT A AND C)');
  const [kmapOverrides, setKmapOverrides] = useState<Array<0 | 1> | null>(null);
  const [pipelineText, setPipelineText] = useState<string>('LW R1, 0(R2)\nADD R3, R1, R4\nSUB R5, R3, R6\nOR R7, R5, R8');
  const [pipelineForwarding, setPipelineForwarding] = useState<boolean>(true);
  const [cacheAddrBits, setCacheAddrBits] = useState<number>(32);
  const [cacheSizeBytes, setCacheSizeBytes] = useState<number>(4096);
  const [cacheBlockBytes, setCacheBlockBytes] = useState<number>(64);
  const [cacheWays, setCacheWays] = useState<number>(4);
  const [cacheHitNs, setCacheHitNs] = useState<number>(1);
  const [cacheMissPct, setCacheMissPct] = useState<number>(5);
  const [cacheMissPenaltyNs, setCacheMissPenaltyNs] = useState<number>(40);

  const archBinResult = useMemo(() => analyzeBinaryNumber(binInput, binBits), [binInput, binBits]);
  const archKmapResult = useMemo(
    () => buildTruthTableAndKarnaugh(kmapVars, kmapOverrides ?? undefined, kmapExpr),
    [kmapVars, kmapOverrides, kmapExpr],
  );
  const archPipelineResult = useMemo(
    () => simulateCpuPipeline(pipelineText.split('\n'), pipelineForwarding),
    [pipelineText, pipelineForwarding],
  );
  const archCacheResult = useMemo(
    () =>
      computeCacheGeometry({
        addressBits: cacheAddrBits,
        cacheBytes: cacheSizeBytes,
        blockBytes: cacheBlockBytes,
        ways: cacheWays,
        hitTimeNs: cacheHitNs,
        missRatePct: cacheMissPct,
        missPenaltyNs: cacheMissPenaltyNs,
      }),
    [cacheAddrBits, cacheSizeBytes, cacheBlockBytes, cacheWays, cacheHitNs, cacheMissPct, cacheMissPenaltyNs],
  );
  const archCircuitEval = useMemo(() => {
    const tokens = circuitDraft
      .trim()
      .split(/\s*--\s*|\s*->\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    const nodes = tokens.map((raw) => {
      const m = raw.match(/^\[([A-Za-z0-9_]+)(?::([^\]]+))?\]$/);
      if (m) return { kind: m[1].toUpperCase(), val: m[2] || '' };
      return { kind: 'TXT', val: raw.replace(/^\[|\]$/g, '') };
    });
    return { nodes, evalState: evaluateInteractiveCircuit(nodes, archToggledInputs) };
  }, [circuitDraft, archToggledInputs]);
  const [plot3dDraft, setPlot3dDraft] = useState<string>('xmin=-3\nxmax=3\nymin=-3\nymax=3\nz = sin(sqrt(x^2 + y^2))');
  const [chartDraft, setChartDraft] = useState<string>('type=scatter\ntitle=Chute libre (Mesures TP)\nxlabel=Temps (s)\nylabel=Distance (m)\nregression=true\n0, 0\n1, 4.9\n2, 19.6\n3, 44.1\n4, 78.4');
  const plotTaRef = useRef<HTMLTextAreaElement | null>(null);
  const varFnRef = useRef<HTMLInputElement | null>(null);
  const varXRef = useRef<HTMLInputElement | null>(null);
  const varSignRef = useRef<HTMLInputElement | null>(null);
  const varFxRef = useRef<HTMLInputElement | null>(null);
  const chemRef = useRef<HTMLInputElement | null>(null);
  const circuitRef = useRef<HTMLInputElement | null>(null);

  const varLiveAnalysis = useMemo<AutoVariationResult | null>(
    () => analyzeFunctionVariation(varAutoExpr, varAutoMin, varAutoMax),
    [varAutoExpr, varAutoMin, varAutoMax],
  );

  const insertIntoScienceInput = (
    el: HTMLInputElement | HTMLTextAreaElement | null,
    currentVal: string,
    setter: (v: string) => void,
    token: string,
    cursorOffsetFromEnd = 0,
  ) => {
    if (!el) {
      setter(currentVal ? `${currentVal}${token}` : token);
      return;
    }
    const start = el.selectionStart ?? currentVal.length;
    const end = el.selectionEnd ?? start;
    const next = currentVal.slice(0, start) + token + currentVal.slice(end);
    setter(next);
    const pos = Math.max(start, start + token.length + cursorOffsetFromEnd);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  };

  const applyAutoVariationResult = (exprVal: string, minVal: string, maxVal: string) => {
    const res = analyzeFunctionVariation(exprVal, minVal, maxVal);
    if (!res) {
      setVarAutoError("Impossible d'analyser cette fonction (ex: 2x^3 - 6x, ln(x)/x, √(4-x^2), |x^2-4|, tan(x)).");
      return;
    }
    setVarAutoError(null);
    setVarXDraft(res.xLine);
    setVarSignDraft(res.signLine);
    setVarFxDraft(res.fxLine);
  };

  const runAutoVariation = (exprOverride?: string, minOverride?: string, maxOverride?: string) => {
    const exprToRun = exprOverride ?? varAutoExpr;
    const minToRun = minOverride ?? varAutoMin;
    const maxToRun = maxOverride ?? varAutoMax;
    applyAutoVariationResult(exprToRun, minToRun, maxToRun);
  };

  const handleAutoExprChange = (nextExpr: string, nextMin = varAutoMin, nextMax = varAutoMax) => {
    setVarAutoExpr(nextExpr);
    if (varAutoLive && nextExpr.trim()) {
      applyAutoVariationResult(nextExpr, nextMin, nextMax);
    } else if (!nextExpr.trim()) {
      setVarAutoError(null);
    }
  };
  const [freeTex, setFreeTex] = useState<string>('f(x) = \\int_{0}^{1} x^2\\,dx = \\frac{1}{3}');
  const [customFormulas, setCustomFormulas] = useState<SavedCustomFormula[]>(() => loadCustomFormulas());
  const [category, setCategory] = useState<string>('Toutes');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('integral');
  const [fieldValues, setFieldValues] = useState<Record<string, Record<string, string>>>(() => {
    const init: Record<string, Record<string, string>> = {};
    for (const tpl of MATH_VISUAL_LIBRARY) {
      init[tpl.id] = Object.fromEntries(tpl.fields.map((f) => [f.key, f.defaultValue]));
    }
    return init;
  });
  const [activeFieldKey, setActiveFieldKey] = useState<string>('expr');
  const [quickFracNum, setQuickFracNum] = useState('1');
  const [quickFracDen, setQuickFracDen] = useState('3');
  const [manualOverrideTex, setManualOverrideTex] = useState<string | null>(null);

  // Combiner state (build multi-part equalities, chains, and systems visually)
  const [composedParts, setComposedParts] = useState<ComposedPart[]>([]);
  const [nextConnector, setNextConnector] = useState<string>(' = ');
  const [wrapAsSystem, setWrapAsSystem] = useState<boolean>(false);

  const customAsTemplates = useMemo<VisualMathTemplate[]>(
    () =>
      customFormulas.map((cf) => ({
        id: cf.id,
        name: cf.name,
        category: 'Base & Fractions',
        fields: [{ key: 'raw', label: 'Formule', defaultValue: cf.tex }],
        buildTex: (v) => v.raw ?? cf.tex,
      })),
    [customFormulas],
  );

  const allTemplates = useMemo(
    () => [...customAsTemplates, ...MATH_VISUAL_LIBRARY],
    [customAsTemplates],
  );

  const saveCustomFormula = (name: string, tex: string) => {
    const entry: SavedCustomFormula = { id: `custom-${Date.now()}`, name, tex };
    const next = [entry, ...customFormulas];
    setCustomFormulas(next);
    try {
      localStorage.setItem(CUSTOM_FORMULAS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const deleteCustomFormula = (id: string) => {
    const next = customFormulas.filter((c) => c.id !== id);
    setCustomFormulas(next);
    try {
      localStorage.setItem(CUSTOM_FORMULAS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const categories = [
    'Toutes',
    'Mes Formules',
    'Base & Fractions',
    'Analyse & Calcul',
    'Algèbre & Matrices',
    'Géométrie & Trigo',
    'Stats & Probas',
    'Physique & Chimie',
    'Finance & Info',
    'Supérieur (Prépa / Fac)',
  ];

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allTemplates.filter((t) => {
      const isCustom = t.id.startsWith('custom-');
      if (category === 'Mes Formules' && !isCustom) return false;
      if (category !== 'Toutes' && category !== 'Mes Formules' && t.category !== category) return false;
      if (!q) return true;
      return t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
    });
  }, [allTemplates, category, search]);

  const activeTpl = useMemo(
    () => allTemplates.find((t) => t.id === selectedId) ?? MATH_VISUAL_LIBRARY[0],
    [allTemplates, selectedId],
  );

  const activeFields = fieldValues[activeTpl.id] ?? Object.fromEntries(activeTpl.fields.map((f) => [f.key, f.defaultValue]));
  const singleTex = useMemo(
    () => manualOverrideTex ?? activeTpl.buildTex(activeFields),
    [activeTpl, activeFields, manualOverrideTex],
  );

  const combinedTex = useMemo(() => {
    if (composedParts.length === 0) return singleTex;
    let body = composedParts
      .map((p, idx) =>
        idx < composedParts.length - 1 ? `${p.tex}${p.connectorAfter}` : p.tex,
      )
      .join('');
    if (wrapAsSystem) {
      const sysLines = composedParts.map((p) => p.tex).join(' \\\\ ');
      body = `\\begin{cases} ${sysLines} \\end{cases}`;
    }
    return body;
  }, [composedParts, singleTex, wrapAsSystem]);

  const selectTemplate = (tpl: VisualMathTemplate) => {
    setSelectedId(tpl.id);
    setActiveFieldKey(tpl.fields[0]?.key ?? '');
    setManualOverrideTex(null);
  };

  const updateField = (key: string, val: string) => {
    setManualOverrideTex(null);
    setFieldValues((prev) => ({
      ...prev,
      [activeTpl.id]: {
        ...(prev[activeTpl.id] ?? {}),
        [key]: val,
      },
    }));
  };

  const appendToActiveField = (snippet: string) => {
    const targetKey = activeTpl.fields.some((f) => f.key === activeFieldKey)
      ? activeFieldKey
      : activeTpl.fields[0]?.key;
    if (!targetKey) return;
    const cur = activeFields[targetKey] ?? '';
    updateField(targetKey, cur ? `${cur}${snippet}` : snippet);
  };

  const addCurrentBlockToChain = () => {
    setComposedParts((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        label: activeTpl.name,
        tex: singleTex,
        connectorAfter: nextConnector,
      },
    ]);
  };

  const movePart = (idx: number, dir: -1 | 1) => {
    setComposedParts((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const tmp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = tmp;
      return copy;
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        className="w-full max-w-6xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Header */}
        <div
          className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Sigma className="w-4 h-4" style={{ color: theme.accent }} />
            <span>Atelier Formules & LaTeX ({allTemplates.length} modèles)</span>
            <div
              className="inline-flex items-center p-0.5 rounded-xl border text-[11px] font-semibold ml-2"
              style={{ background: theme.appBg, borderColor: theme.border }}
            >
              <button
                type="button"
                onClick={() => setEditorMode('library')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg cursor-pointer"
                style={{
                  background: editorMode === 'library' ? theme.accent : 'transparent',
                  color: editorMode === 'library' ? '#fff' : theme.muted,
                }}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Bibliothèque
              </button>
              <button
                type="button"
                onClick={() => {
                  if (combinedTex) setFreeTex(combinedTex);
                  setEditorMode('free');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg cursor-pointer"
                style={{
                  background: editorMode === 'free' ? theme.accent : 'transparent',
                  color: editorMode === 'free' ? '#fff' : theme.muted,
                }}
              >
                <Pencil className="w-3.5 h-3.5" />
                Éditeur Libre LaTeX
              </button>
              <button
                type="button"
                data-formula-science-tab="1"
                onClick={() => setEditorMode('science')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg cursor-pointer"
                style={{
                  background: editorMode === 'science' ? theme.accent : 'transparent',
                  color: editorMode === 'science' ? '#fff' : theme.muted,
                }}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Graphiques &amp; Variations
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editorMode === 'library' && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <Search className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Chercher (intégrale, matrice, Bayes, VAN...)"
                  className="bg-transparent outline-none w-52"
                />
              </div>
            )}
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {editorMode === 'science' ? (
          <>
            <div className="px-4 py-2 border-b flex flex-wrap gap-1.5 shrink-0" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
              {(
                [
                  ['plot', 'Graphique 2D / Polaire'],
                  ['plot3d', 'Surface 3D'],
                  ['chart', 'Graphique TP / Données'],
                  ['variation', 'Tableau de variations'],
                  ['calculus', 'Calculatrice CAS complète'],
                  ['chem', 'Équation Chimie (\\ce)'],
                  ['circuit', 'Schéma Circuit'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  data-science-tool-tab={id}
                  onClick={() => setScienceTool(id)}
                  className="px-3 py-1 rounded-lg border font-semibold cursor-pointer"
                  style={{
                    background: scienceTool === id ? theme.accentSoft : theme.cardBg,
                    borderColor: scienceTool === id ? theme.accent : theme.border,
                    color: scienceTool === id ? theme.accent : theme.muted,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-4 p-4 overflow-y-auto" style={{ background: theme.editorBg }}>
              <div className="space-y-3">
                {scienceTool === 'plot' && (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="font-bold" style={{ color: theme.heading }}>Courbes &amp; bornes (plot)</div>
                      <span className="text-[10px] opacity-75">Multiplication implicite &amp; fonctions complètes supportées</span>
                    </div>
                    <textarea
                      ref={plotTaRef}
                      value={plotDraft}
                      onChange={(e) => setPlotDraft(e.target.value)}
                      rows={6}
                      placeholder="xmin=-6&#10;xmax=6&#10;2x^3 - 6x&#10;|x^2 - 4|"
                      className="w-full p-2.5 rounded-xl border font-mono text-xs outline-none"
                      style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                    />
                    <div className="flex flex-wrap gap-1">
                      {[
                        ['π', 'pi', 0],
                        ['e', 'e', 0],
                        ['x²', '^2', 0],
                        ['x³', '^3', 0],
                        ['√()', 'sqrt()', -1],
                        ['|x|', '|x|', 0],
                        ['sin()', 'sin()', -1],
                        ['cos()', 'cos()', -1],
                        ['tan()', 'tan()', -1],
                        ['arcsin()', 'arcsin()', -1],
                        ['arctan()', 'arctan()', -1],
                        ['ln()', 'ln()', -1],
                        ['log()', 'log()', -1],
                        ['exp()', 'exp()', -1],
                        ['sh()', 'sh()', -1],
                        ['ch()', 'ch()', -1],
                        ['floor()', 'floor()', -1],
                      ].map(([lbl, sym, off]) => (
                        <button
                          key={String(lbl)}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            insertIntoScienceInput(plotTaRef.current, plotDraft, setPlotDraft, String(sym), Number(off));
                          }}
                          className="px-2 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer hover:opacity-85"
                          style={{ background: theme.cardBg, borderColor: theme.border, color: theme.accent }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ['+ Dérivée f\'(x)', '\nderivative=true'],
                        ['+ Tangente x₀=1', '\ntangent=1'],
                        ['+ Aire ∫[0..2]', '\narea=0..2'],
                      ].map(([lbl, directive]) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => {
                            const key = directive.trim().split('=')[0];
                            if (!plotDraft.includes(`${key}=`)) {
                              setPlotDraft((prev) => `${prev.trimEnd()}${directive}`);
                            }
                          }}
                          className="px-2 py-0.5 rounded-lg border font-mono text-[10.5px] font-semibold cursor-pointer hover:opacity-85"
                          style={{ background: theme.accentSoft, borderColor: theme.accent, color: theme.accent }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ['cos(x) & parabole', 'xmin=-6\nxmax=7\nymax=7\ncos(x)\n0.2*x^2 - 1'],
                        ['f + f\' + Tangente + Aire', 'xmin=-3\nxmax=4\nderivative=true\ntangent=1\narea=0..2\nx^3 - 3*x'],
                        ['Sin / Cos', 'xmin=-2*pi\nxmax=2*pi\nsin(x)\ncos(x)'],
                        ['Rationnelle 1/x', 'xmin=-5\nxmax=5\nymin=-6\nymax=6\n1/x'],
                        ['Demi-cercle √(4-x²)', 'xmin=-3\nxmax=3\nymin=-0.5\nymax=3\nsqrt(4-x^2)'],
                        ['Valeur absolue', 'xmin=-4\nxmax=4\n|x^2 - 4|'],
                        ['Oscillation amortie', 'xmin=0\nxmax=10\nexp(-0.2*x)*sin(3*x)'],
                        ['Polaire Cardioïde r(θ)', 'mode=polar\ntmin=0\ntmax=2*pi\nr(theta) = 2*(1 + cos(theta))'],
                        ['Polaire Rose r(θ)', 'mode=polar\ntmin=0\ntmax=2*pi\nr(theta) = 3*cos(4*theta)'],
                        ['Paramétrique Lissajous', 'mode=parametric\ntmin=0\ntmax=2*pi\nx(t) = 3*sin(3*t)\ny(t) = 3*sin(2*t)'],
                      ].map(([lbl, preset]) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => setPlotDraft(preset)}
                          className="px-2 py-1 rounded-lg border text-[11px] cursor-pointer hover:opacity-85"
                          style={{ background: theme.cardBg, borderColor: theme.border }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {scienceTool === 'plot3d' && (
                  <>
                    <div className="font-bold" style={{ color: theme.heading }}>Surface 3D z = f(x, y)</div>
                    <textarea
                      value={plot3dDraft}
                      onChange={(e) => setPlot3dDraft(e.target.value)}
                      rows={6}
                      placeholder="xmin=-3&#10;xmax=3&#10;ymin=-3&#10;ymax=3&#10;z = sin(sqrt(x^2 + y^2))"
                      className="w-full p-2.5 rounded-xl border font-mono text-xs outline-none"
                      style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ['Onde circulaire', 'xmin=-4\nxmax=4\nymin=-4\nymax=4\nz = sin(sqrt(x^2 + y^2))'],
                        ['Selle de cheval', 'xmin=-3\nxmax=3\nymin=-3\nymax=3\nz = x^2 - y^2'],
                        ['Paraboloïde', 'xmin=-3\nxmax=3\nymin=-3\nymax=3\nz = x^2 + y^2'],
                        ['Vagues cos(x)·sin(y)', 'xmin=-3\nxmax=3\nymin=-3\nymax=3\nz = cos(x)*sin(y)'],
                      ].map(([lbl, preset]) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => setPlot3dDraft(preset)}
                          className="px-2 py-1 rounded-lg border text-[11px] cursor-pointer hover:opacity-85"
                          style={{ background: theme.cardBg, borderColor: theme.border }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {scienceTool === 'chart' && (
                  <>
                    <div className="font-bold" style={{ color: theme.heading }}>Données expérimentales / Statistiques (chart)</div>
                    <textarea
                      value={chartDraft}
                      onChange={(e) => setChartDraft(e.target.value)}
                      rows={8}
                      placeholder="type=bar|pie|line|scatter&#10;title=Mon graphique&#10;regression=true&#10;Cat1, 12&#10;Cat2, 24"
                      className="w-full p-2.5 rounded-xl border font-mono text-xs outline-none"
                      style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ['Nuage + Régression TP', 'type=scatter\ntitle=Loi d\'Ohm U = R·I\nxlabel=Courant (mA)\nylabel=Tension (V)\nregression=true\n10, 2.2\n20, 4.5\n30, 6.7\n40, 8.9\n50, 11.1'],
                        ['Diagramme Barres', 'type=bar\ntitle=Résultats par module\nMaths, 16.5\nPhysique, 14\nSQL, 18\nAlgo, 15.5'],
                        ['Camembert / Secteurs', 'type=pie\ntitle=Répartition du temps\nCours, 45\nExercices, 35\nProjets, 20'],
                        ['Courbe temporelle', 'type=line\ntitle=Température (°C)\n0, 20\n2, 34\n4, 52\n6, 68\n8, 79'],
                      ].map(([lbl, preset]) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => setChartDraft(preset)}
                          className="px-2 py-1 rounded-lg border text-[11px] cursor-pointer hover:opacity-85"
                          style={{ background: theme.cardBg, borderColor: theme.border }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {scienceTool === 'variation' && (
                  <>
                    <div
                      data-auto-variation-panel="1"
                      className="p-2.5 rounded-xl border space-y-2"
                      style={{ background: theme.appBg, borderColor: theme.accent }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[11px]" style={{ color: theme.accent }}>
                          Analyse automatique complète depuis f(x)
                        </span>
                        <label className="inline-flex items-center gap-1 text-[10px] cursor-pointer select-none" style={{ color: theme.muted }}>
                          <input
                            type="checkbox"
                            checked={varAutoLive}
                            onChange={(e) => {
                              const on = e.target.checked;
                              setVarAutoLive(on);
                              if (on) runAutoVariation();
                            }}
                          />
                          Aperçu &amp; calcul en direct
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold">f(x)=</span>
                        <input
                          ref={varFnRef}
                          type="text"
                          value={varAutoExpr}
                          onChange={(e) => handleAutoExprChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              runAutoVariation();
                            }
                          }}
                          placeholder="ex: 2x^3 - 6x, ln(x)/x, √(4-x²), |x²-4|, tan(x)"
                          className="flex-1 min-w-[140px] px-2 py-1 rounded-lg border font-mono outline-none"
                          style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
                        />
                        <input
                          type="text"
                          value={varAutoMin}
                          onChange={(e) => {
                            const v = e.target.value;
                            setVarAutoMin(v);
                            if (varAutoLive) applyAutoVariationResult(varAutoExpr, v, varAutoMax);
                          }}
                          title="Borne gauche (ex: -∞, -pi, -5)"
                          className="w-12 px-1.5 py-1 rounded-lg border font-mono text-center outline-none"
                          style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
                        />
                        <span className="opacity-60">à</span>
                        <input
                          type="text"
                          value={varAutoMax}
                          onChange={(e) => {
                            const v = e.target.value;
                            setVarAutoMax(v);
                            if (varAutoLive) applyAutoVariationResult(varAutoExpr, varAutoMin, v);
                          }}
                          title="Borne droite (ex: +∞, pi, 5)"
                          className="w-12 px-1.5 py-1 rounded-lg border font-mono text-center outline-none"
                          style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
                        />
                        <button
                          type="button"
                          onClick={() => runAutoVariation()}
                          className="px-2.5 py-1 rounded-lg text-white font-semibold cursor-pointer hover:opacity-90"
                          style={{ background: theme.accent }}
                        >
                          Calculer
                        </button>
                      </div>

                      {/* Clavier mathématique complet pour f(x) */}
                      <div data-fx-math-keyboard="1" className="flex flex-wrap gap-1 pt-0.5">
                        {[
                          ['x', 'x', 0],
                          ['²', '^2', 0],
                          ['³', '^3', 0],
                          ['^()', '^()', -1],
                          ['/', '/', 0],
                          ['()', '()', -1],
                          ['√()', 'sqrt()', -1],
                          ['∛()', 'cbrt()', -1],
                          ['|x|', '|x|', 0],
                          ['ln()', 'ln()', -1],
                          ['log()', 'log()', -1],
                          ['exp()', 'exp()', -1],
                          ['sin()', 'sin()', -1],
                          ['cos()', 'cos()', -1],
                          ['tan()', 'tan()', -1],
                          ['arcsin', 'arcsin()', -1],
                          ['arccos', 'arccos()', -1],
                          ['arctan', 'arctan()', -1],
                          ['sh', 'sh()', -1],
                          ['ch', 'ch()', -1],
                          ['th', 'th()', -1],
                          ['floor', 'floor()', -1],
                          ['π', 'pi', 0],
                          ['e', 'e', 0],
                        ].map(([lbl, tok, off]) => (
                          <button
                            key={String(lbl)}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              insertIntoScienceInput(
                                varFnRef.current,
                                varAutoExpr,
                                (v) => handleAutoExprChange(v),
                                String(tok),
                                Number(off),
                              );
                            }}
                            className="px-1.5 py-0.5 rounded border font-mono text-[10px] cursor-pointer hover:opacity-85"
                            style={{ background: theme.cardBg, borderColor: theme.border, color: theme.accent }}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>

                      {/* Exemples variés couvrant tout type de fonction */}
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: 'x^3 - 3*x', fn: 'x^3 - 3*x', lo: '-∞', hi: '+∞' },
                          { label: '-x² + 4x', fn: '-x^2 + 4*x', lo: '-∞', hi: '+∞' },
                          { label: '1/x', fn: '1/x', lo: '-∞', hi: '+∞' },
                          { label: '(x²+1)/x', fn: '(x^2+1)/x', lo: '-∞', hi: '+∞' },
                          { label: 'ln(x)/x', fn: 'ln(x)/x', lo: '-∞', hi: '+∞' },
                          { label: 'x·e^-x', fn: 'x*exp(-x)', lo: '-∞', hi: '+∞' },
                          { label: 'e^-x²', fn: 'exp(-x^2)', lo: '-∞', hi: '+∞' },
                          { label: '√(4-x²)', fn: 'sqrt(4-x^2)', lo: '-∞', hi: '+∞' },
                          { label: '√(x²-4)', fn: 'sqrt(x^2-4)', lo: '-∞', hi: '+∞' },
                          { label: '|x²-4|', fn: '|x^2-4|', lo: '-∞', hi: '+∞' },
                          { label: 'sin(x)', fn: 'sin(x)', lo: '-pi', hi: 'pi' },
                          { label: 'tan(x)', fn: 'tan(x)', lo: '-3', hi: '3' },
                          { label: 'arctan(x)', fn: 'arctan(x)', lo: '-∞', hi: '+∞' },
                          { label: 'ch(x)', fn: 'cosh(x)', lo: '-∞', hi: '+∞' },
                        ].map((ex) => (
                          <button
                            key={ex.label}
                            type="button"
                            onClick={() => {
                              setVarAutoExpr(ex.fn);
                              setVarAutoMin(ex.lo);
                              setVarAutoMax(ex.hi);
                              runAutoVariation(ex.fn, ex.lo, ex.hi);
                            }}
                            className="px-1.5 py-0.5 rounded border font-mono text-[10px] cursor-pointer hover:opacity-85"
                            style={{ background: theme.cardBg, borderColor: theme.border }}
                          >
                            {ex.label}
                          </button>
                        ))}
                      </div>
                      {varAutoError && <div className="text-[10.5px] text-rose-400">{varAutoError}</div>}
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10.5px] font-semibold" style={{ color: theme.muted }}>
                        Clavier de symboles rapides (cliquer pour insérer dans le champ actif) :
                      </span>
                      <div data-variation-symbol-bar="1" className="flex flex-wrap gap-1">
                        {['-∞', '+∞', '∞', '↘', '↗', '→', '||', '0', '+', '-', 'π', 'e', '√', '±'].map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              if (activeVarField === 'x') insertIntoScienceInput(varXRef.current, varXDraft, setVarXDraft, sym);
                              else if (activeVarField === 'sign') insertIntoScienceInput(varSignRef.current, varSignDraft, setVarSignDraft, sym);
                              else insertIntoScienceInput(varFxRef.current, varFxDraft, setVarFxDraft, sym);
                            }}
                            className="px-2 py-0.5 rounded border font-mono font-bold text-xs cursor-pointer hover:opacity-85"
                            style={{ background: theme.cardBg, borderColor: theme.border, color: theme.heading }}
                          >
                            {sym}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span style={{ color: theme.muted }}>Valeurs de x (séparées par virgule)</span>
                      <input
                        ref={varXRef}
                        type="text"
                        value={varXDraft}
                        onFocus={() => setActiveVarField('x')}
                        onChange={(e) => setVarXDraft(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border font-mono outline-none"
                        style={{ background: theme.appBg, borderColor: activeVarField === 'x' ? theme.accent : theme.border, color: theme.text }}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span style={{ color: theme.muted }}>Signes de f&apos;(x) (-, 0, +, ||)</span>
                      <input
                        ref={varSignRef}
                        type="text"
                        value={varSignDraft}
                        onFocus={() => setActiveVarField('sign')}
                        onChange={(e) => setVarSignDraft(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border font-mono outline-none"
                        style={{ background: theme.appBg, borderColor: activeVarField === 'sign' ? theme.accent : theme.border, color: theme.text }}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span style={{ color: theme.muted }}>Variations de f(x) (valeurs et ↘ / ↗)</span>
                      <input
                        ref={varFxRef}
                        type="text"
                        value={varFxDraft}
                        onFocus={() => setActiveVarField('fx')}
                        onChange={(e) => setVarFxDraft(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border font-mono outline-none"
                        style={{ background: theme.appBg, borderColor: activeVarField === 'fx' ? theme.accent : theme.border, color: theme.text }}
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ['Min en 0', '-∞, 0, +∞', '-, 0, +', '+∞, ↘, 0, ↗, +∞'],
                        ['Max puis Min', '-∞, -1, 1, +∞', '+, 0, -, 0, +', '-∞, ↗, 2, ↘, -2, ↗, +∞'],
                        ['Valeur interdite (1/x)', '-∞, 0, +∞', '-, ||, -', '0, ↘, -∞||+∞, ↘, 0'],
                      ].map(([lbl, px, ps, pfx]) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => {
                            setVarXDraft(px);
                            setVarSignDraft(ps);
                            setVarFxDraft(pfx);
                          }}
                          className="px-2 py-1 rounded-lg border text-[11px] cursor-pointer hover:opacity-85"
                          style={{ background: theme.cardBg, borderColor: theme.border }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {scienceTool === 'calculus' && (
                  <div data-calculus-solver-panel="1" className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex flex-wrap p-0.5 rounded-xl border gap-0.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                        {(
                          [
                            ['limit', 'Limites', 'sin(x)/x'],
                            ['derivative', 'Dérivées', 'x^3 - 3*x'],
                            ['integral', 'Primitives & ∫', 'x*e^x'],
                            ['continuity', 'Continuité/Dériv. x₀', '|x^2 - 4|'],
                            ['complex', 'Complexes ℂ', 'sin(x)/x'],
                            ['sequence', 'Suites Uₙ', 'sin(x)/x'],
                            ['ode', 'Équa. Diff.', 'sin(x)/x'],
                            ['proba', 'Probas & Lois', 'sin(x)/x'],
                            ['arith', 'Arithm. & Horner', 'sin(x)/x'],
                            ['equation', 'Équations & Syst.', 'sin(x)/x'],
                            ['matrix', 'Matrices', 'sin(x)/x'],
                            ['advanced', 'DL · Laplace · Alg.', 'sin(x)'],
                            ['study', 'Étude complète', '(x^2+1)/x'],
                          ] as const
                        ).map(([mId, mLbl, defaultSample]) => (
                          <button
                            key={mId}
                            type="button"
                            onClick={() => {
                              setCalcMode(mId);
                              setActiveCalcInput('expr');
                              if (
                                (calcExpr === 'sin(x)/x' || calcExpr === 'x^3 - 3*x' || calcExpr === 'x*e^x' || calcExpr === '(x^2+1)/x' || calcExpr === 'sin(x)' || calcExpr === '|x^2 - 4|') &&
                                calcExpr !== defaultSample
                              ) {
                                setCalcExpr(defaultSample);
                              }
                            }}
                            className="px-2 py-1 rounded-lg font-semibold cursor-pointer text-[11px]"
                            style={{
                              background: calcMode === mId ? theme.accent : 'transparent',
                              color: calcMode === mId ? '#fff' : theme.muted,
                            }}
                          >
                            {mLbl}
                          </button>
                        ))}
                      </div>
                      <span className="text-[10px] opacity-75">Nerdamer CAS · 100% local</span>
                    </div>

                    {calcMode === 'complex' ? (
                      <div className="p-2.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                        <div className="flex flex-wrap gap-1">
                          {(
                            [
                              ['single', 'Forme, Moivre & Racines'],
                              ['ops', 'Opérations z₁, z₂'],
                              ['quadratic', 'az² + bz + c = 0 dans ℂ'],
                              ['geometry', 'Géométrie Triangle ABC'],
                              ['transform', 'Similitude z\'=az+b'],
                            ] as const
                          ).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setCpxSubMode(id)}
                              className="px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer"
                              style={{
                                background: cpxSubMode === id ? theme.accentSoft : theme.cardBg,
                                borderColor: cpxSubMode === id ? theme.accent : theme.border,
                                color: cpxSubMode === id ? theme.accent : theme.muted,
                              }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>

                        {cpxSubMode === 'single' && (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold">z =</span>
                              <input type="text" value={cpxZ1} onChange={(e) => setCpxZ1(e.target.value)} className="flex-1 min-w-[140px] px-2 py-1 rounded-lg border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} placeholder="ex: sqrt(3) + i" />
                              <span className="text-[11px]">zⁿ, n=</span>
                              <input type="number" min={1} max={100} value={cpxPowerN} onChange={(e) => setCpxPowerN(Number(e.target.value) || 2)} className="w-12 px-1.5 py-1 rounded border font-mono text-center" style={{ background: theme.cardBg, borderColor: theme.border }} />
                              <span className="text-[11px]">rac. k=</span>
                              <input type="number" min={2} max={12} value={cpxRootN} onChange={(e) => setCpxRootN(Number(e.target.value) || 3)} className="w-12 px-1.5 py-1 rounded border font-mono text-center" style={{ background: theme.cardBg, borderColor: theme.border }} />
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {['1 + i', 'sqrt(3) + i', '5 + 12*i', '8 - 6*i', '2*i', '-1 + i*sqrt(3)'].map((ex) => (
                                <button key={ex} type="button" onClick={() => setCpxZ1(ex)} className="px-2 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer" style={{ background: theme.cardBg, borderColor: theme.border }}>{ex}</button>
                              ))}
                            </div>
                          </div>
                        )}

                        {cpxSubMode === 'ops' && (
                          <div className="space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input type="text" value={cpxZ1} onChange={(e) => setCpxZ1(e.target.value)} className="px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} placeholder="z₁ = 1 + i" />
                              <select value={cpxOp} onChange={(e) => setCpxOp(e.target.value as 'add' | 'sub' | 'mul' | 'div')} className="px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }}>
                                <option value="div">z₁ / z₂ (Quotient)</option>
                                <option value="mul">z₁ × z₂ (Produit)</option>
                                <option value="add">z₁ + z₂ (Somme)</option>
                                <option value="sub">z₁ − z₂ (Différence)</option>
                              </select>
                              <input type="text" value={cpxZ2} onChange={(e) => setCpxZ2(e.target.value)} className="px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} placeholder="z₂ = 1 - i" />
                            </div>
                          </div>
                        )}

                        {cpxSubMode === 'quadratic' && (
                          <div className="space-y-2">
                            <div className="grid grid-cols-3 gap-2">
                              <label className="space-y-0.5"><span className="text-[10.5px]" style={{ color: theme.muted }}>a =</span><input type="text" value={cpxCoefA} onChange={(e) => setCpxCoefA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                              <label className="space-y-0.5"><span className="text-[10.5px]" style={{ color: theme.muted }}>b =</span><input type="text" value={cpxCoefB} onChange={(e) => setCpxCoefB(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                              <label className="space-y-0.5"><span className="text-[10.5px]" style={{ color: theme.muted }}>c =</span><input type="text" value={cpxCoefC} onChange={(e) => setCpxCoefC(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                ['z²-z+1=0', '1', '-1', '1'],
                                ['z²+(5+i)z+6+7i=0 (Bac)', '1', '5+i', '6+7*i'],
                                ['z²-6z+15+3i=0', '1', '-6', '15+3*i'],
                              ].map(([lbl, a, b, c]) => (
                                <button key={lbl} type="button" onClick={() => { setCpxCoefA(a); setCpxCoefB(b); setCpxCoefC(c); }} className="px-2 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer" style={{ background: theme.cardBg, borderColor: theme.border }}>{lbl}</button>
                              ))}
                            </div>
                          </div>
                        )}

                        {cpxSubMode === 'geometry' && (
                          <div className="grid grid-cols-3 gap-2">
                            <label className="space-y-0.5"><span className="text-[10.5px]" style={{ color: theme.muted }}>Affixe zA =</span><input type="text" value={cpxZ1} onChange={(e) => setCpxZ1(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                            <label className="space-y-0.5"><span className="text-[10.5px]" style={{ color: theme.muted }}>Affixe zB =</span><input type="text" value={cpxZ2} onChange={(e) => setCpxZ2(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                            <label className="space-y-0.5"><span className="text-[10.5px]" style={{ color: theme.muted }}>Affixe zC =</span><input type="text" value={cpxZ3} onChange={(e) => setCpxZ3(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          </div>
                        )}

                        {cpxSubMode === 'transform' && (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold">z&apos; = (</span>
                              <input type="text" value={cpxTrA} onChange={(e) => setCpxTrA(e.target.value)} className="w-28 px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} />
                              <span className="font-mono font-bold">)·z + (</span>
                              <input type="text" value={cpxTrB} onChange={(e) => setCpxTrB(e.target.value)} className="w-28 px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} />
                              <span className="font-mono font-bold">)</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                ['Homothétie k=-3', '-3', '2 - i'],
                                ['Rotation -π/2', '-i', '1 + i'],
                                ['Similitude (-1+i)', '-1 + i', '-1 - 2*i'],
                                ['Translation', '1', '3 - 2*i'],
                              ].map(([lbl, ta, tb]) => (
                                <button key={lbl} type="button" onClick={() => { setCpxTrA(ta); setCpxTrB(tb); }} className="px-2 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer" style={{ background: theme.cardBg, borderColor: theme.border }}>{lbl}</button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : calcMode === 'sequence' ? (
                      <div className="p-2.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                        <div className="flex flex-wrap gap-1">
                          {(
                            [
                              ['arith', 'Arithmétique (SA)'],
                              ['geom', 'Géométrique (SG)'],
                              ['arith_geom', 'Uₙ₊₁ = aUₙ + b'],
                              ['recurrence', 'Récurrente f(Uₙ)'],
                            ] as const
                          ).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setSeqMode(id)}
                              className="px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer"
                              style={{
                                background: seqMode === id ? theme.accentSoft : theme.cardBg,
                                borderColor: seqMode === id ? theme.accent : theme.border,
                                color: seqMode === id ? theme.accent : theme.muted,
                              }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                          <label className="space-y-0.5"><span>Indice p :</span><input type="number" min={0} value={seqP} onChange={(e) => setSeqP(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          <label className="space-y-0.5"><span>Uₚ =</span><input type="text" value={seqUp} onChange={(e) => setSeqUp(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          {seqMode !== 'recurrence' && (
                            <label className="space-y-0.5">
                              <span>{seqMode === 'arith' ? 'Raison r =' : seqMode === 'geom' ? 'Raison q =' : 'Coeff a ='}</span>
                              <input type="text" value={seqRQ} onChange={(e) => setSeqRQ(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} />
                            </label>
                          )}
                          {seqMode === 'arith_geom' && (
                            <label className="space-y-0.5"><span>Const. b =</span><input type="text" value={seqB} onChange={(e) => setSeqB(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          )}
                          <label className="space-y-0.5"><span>Jusqu&apos;à n =</span><input type="number" min={1} max={100} value={seqN} onChange={(e) => setSeqN(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                        </div>
                        {seqMode === 'recurrence' && (
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold">f(x) =</span>
                            <input type="text" value={seqExpr} onChange={(e) => setSeqExpr(e.target.value)} className="flex-1 px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} />
                          </div>
                        )}
                      </div>
                    ) : calcMode === 'ode' ? (
                      <div className="p-2.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => setOdeOrder(1)} className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer" style={{ background: odeOrder === 1 ? theme.accentSoft : theme.cardBg, borderColor: odeOrder === 1 ? theme.accent : theme.border }}>1er ordre (ay&apos; + by = d)</button>
                          <button type="button" onClick={() => setOdeOrder(2)} className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer" style={{ background: odeOrder === 2 ? theme.accentSoft : theme.cardBg, borderColor: odeOrder === 2 ? theme.accent : theme.border }}>2nd ordre (ay&apos;&apos; + by&apos; + cy = d)</button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <label className="space-y-0.5"><span>a =</span><input type="text" value={odeA} onChange={(e) => setOdeA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          <label className="space-y-0.5"><span>b =</span><input type="text" value={odeB} onChange={(e) => setOdeB(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          {odeOrder === 2 && (
                            <label className="space-y-0.5"><span>c =</span><input type="text" value={odeC} onChange={(e) => setOdeC(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          )}
                          <label className="space-y-0.5"><span>Second membre d =</span><input type="text" value={odeRhs} onChange={(e) => setOdeRhs(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[11px]">
                          <label className="space-y-0.5"><span>x₀ =</span><input type="text" value={odeX0} onChange={(e) => setOdeX0(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          <label className="space-y-0.5"><span>y(x₀) =</span><input type="text" value={odeY0} onChange={(e) => setOdeY0(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          {odeOrder === 2 && (
                            <label className="space-y-0.5"><span>y&apos;(x₀) =</span><input type="text" value={odeDy0} onChange={(e) => setOdeDy0(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            ['Δ>0 : y\'\'-3y\'+2y=0', 2, '1', '-3', '2', '0'],
                            ['Δ=0 : y\'\'-2y\'+y=0', 2, '1', '-2', '1', '0'],
                            ['Δ<0 : y\'\'+4y=0', 2, '1', '0', '4', '0'],
                            ['1er : 2y\'+4y=6', 1, '2', '4', '0', '6'],
                          ].map(([lbl, ord, a, b, c, d]) => (
                            <button key={String(lbl)} type="button" onClick={() => { setOdeOrder(ord as 1 | 2); setOdeA(String(a)); setOdeB(String(b)); setOdeC(String(c)); setOdeRhs(String(d)); }} className="px-2 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer" style={{ background: theme.cardBg, borderColor: theme.border }}>{lbl}</button>
                          ))}
                        </div>
                      </div>
                    ) : calcMode === 'proba' ? (
                      <div className="p-2.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                        <div className="flex flex-wrap gap-1">
                          {(
                            [
                              ['binomial', 'Binomiale B(n, p)'],
                              ['normal', 'Normale N(μ, σ²)'],
                              ['combinatorics', 'Dénombrement (n k)'],
                              ['tree', 'Arbre pondéré & Bayes'],
                            ] as const
                          ).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                setProbSubMode(id);
                                if (id === 'normal' && probA === '2' && probB === '6') {
                                  setProbA('-1');
                                  setProbB('1');
                                } else if (id === 'binomial' && probA === '-1') {
                                  setProbA('2');
                                  setProbB('6');
                                }
                              }}
                              className="px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer"
                              style={{
                                background: probSubMode === id ? theme.accentSoft : theme.cardBg,
                                borderColor: probSubMode === id ? theme.accent : theme.border,
                                color: probSubMode === id ? theme.accent : theme.muted,
                              }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                        {probSubMode === 'combinatorics' && (
                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <label className="space-y-0.5"><span>n (total) =</span><input type="number" min={0} max={170} value={probN} onChange={(e) => setProbN(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>k (choisis) =</span><input type="number" min={0} max={170} value={probK} onChange={(e) => setProbK(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          </div>
                        )}
                        {probSubMode === 'binomial' && (
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                            <label className="space-y-0.5"><span>n =</span><input type="number" min={1} max={200} value={probN} onChange={(e) => setProbN(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>p =</span><input type="text" value={probP} onChange={(e) => setProbP(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>k =</span><input type="number" min={0} value={probK} onChange={(e) => setProbK(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                            <label className="space-y-0.5"><span>a (min) =</span><input type="number" value={probA} onChange={(e) => setProbA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                            <label className="space-y-0.5"><span>b (max) =</span><input type="number" value={probB} onChange={(e) => setProbB(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          </div>
                        )}
                        {probSubMode === 'normal' && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                            <label className="space-y-0.5"><span>Moyenne μ =</span><input type="text" value={probMu} onChange={(e) => setProbMu(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>Écart-type σ =</span><input type="text" value={probSigma} onChange={(e) => setProbSigma(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>Borne a =</span><input type="text" value={probA} onChange={(e) => setProbA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                            <label className="space-y-0.5"><span>Borne b =</span><input type="text" value={probB} onChange={(e) => setProbB(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          </div>
                        )}
                        {probSubMode === 'tree' && (
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                            <label className="space-y-0.5"><span>Évt A :</span><input type="text" value={probLblA} onChange={(e) => setProbLblA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                            <label className="space-y-0.5"><span>P(A) =</span><input type="text" value={probPA} onChange={(e) => setProbPA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>Évt B :</span><input type="text" value={probLblB} onChange={(e) => setProbLblB(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                            <label className="space-y-0.5"><span>P_A(B) =</span><input type="text" value={probPBA} onChange={(e) => setProbPBA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>P_Ā(B) =</span><input type="text" value={probPBNA} onChange={(e) => setProbPBNA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          </div>
                        )}
                      </div>
                    ) : calcMode === 'arith' ? (
                      <div className="p-2.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                        <div className="flex flex-wrap gap-1">
                          {(
                            [
                              ['horner', 'Division Polynômes (Horner)'],
                              ['euclid', 'PGCD · Bézout · Dioph.'],
                              ['congruence', 'Congruences mod n'],
                            ] as const
                          ).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setArithSubMode(id)}
                              className="px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer"
                              style={{
                                background: arithSubMode === id ? theme.accentSoft : theme.cardBg,
                                borderColor: arithSubMode === id ? theme.accent : theme.border,
                                color: arithSubMode === id ? theme.accent : theme.muted,
                              }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                        {arithSubMode === 'horner' && (
                          <div className="space-y-2 text-[11px]">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold">P(x) =</span>
                              <input
                                type="text"
                                value={hornerPoly}
                                onChange={(e) => setHornerPoly(e.target.value)}
                                placeholder="x^3 - 6*x^2 + 11*x - 6 ou coefficients 1, -6, 11, -6"
                                className="flex-1 min-w-[180px] px-2 py-1 rounded border font-mono"
                                style={{ background: theme.cardBg, borderColor: theme.accent }}
                              />
                              <span className="font-mono font-bold">x₀ =</span>
                              <input
                                type="text"
                                value={hornerX0}
                                onChange={(e) => setHornerX0(e.target.value)}
                                className="w-16 px-2 py-1 rounded border font-mono text-center"
                                style={{ background: theme.cardBg, borderColor: theme.accent }}
                              />
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                ['x³-6x²+11x-6 (x₀=2)', 'x^3 - 6*x^2 + 11*x - 6', '2'],
                                ['x³-1 (x₀=1)', 'x^3 - 1', '1'],
                                ['2x³+x²-5x+2 (x₀=1)', '2*x^3 + x^2 - 5*x + 2', '1'],
                                ['x³+2x+12 (x₀=-2)', 'x^3 + 2*x + 12', '-2'],
                              ].map(([lbl, pStr, rStr]) => (
                                <button key={lbl} type="button" onClick={() => { setHornerPoly(pStr); setHornerX0(rStr); }} className="px-2 py-0.5 rounded border font-mono text-[10px] cursor-pointer" style={{ background: theme.cardBg, borderColor: theme.border }}>{lbl}</button>
                              ))}
                            </div>
                          </div>
                        )}
                        {arithSubMode === 'euclid' && (
                          <div className="grid grid-cols-3 gap-2 text-[11px]">
                            <label className="space-y-0.5"><span>a =</span><input type="number" value={arithA} onChange={(e) => setArithA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>b =</span><input type="number" value={arithB} onChange={(e) => setArithB(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>Second membre c (ax+by=c) :</span><input type="number" value={arithC} onChange={(e) => setArithC(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          </div>
                        )}
                        {arithSubMode === 'congruence' && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                            <label className="space-y-0.5"><span>a (a·x ≡ b) =</span><input type="number" value={arithA} onChange={(e) => setArithA(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>b =</span><input type="number" value={arithB} onChange={(e) => setArithB(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                            <label className="space-y-0.5"><span>Modulo n =</span><input type="number" min={2} value={arithModN} onChange={(e) => setArithModN(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.accent }} /></label>
                            <label className="space-y-0.5"><span>Exposant k (aᵏ mod n) =</span><input type="number" min={0} value={arithPowK} onChange={(e) => setArithPowK(e.target.value)} className="w-full px-2 py-1 rounded border font-mono" style={{ background: theme.cardBg, borderColor: theme.border }} /></label>
                          </div>
                        )}
                      </div>
                    ) : calcMode === 'equation' ? (
                      <div className="p-2.5 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
                        <div className="font-semibold text-[11px]" style={{ color: theme.heading }}>
                          Équation (1er/2nd degré Δ, factorisation, trigo) ou Système (1 ligne / équation)
                        </div>
                        <textarea
                          rows={4}
                          value={eqInput}
                          onChange={(e) => setEqInput(e.target.value)}
                          placeholder="ex: 2*x^2 - 5*x + 2 = 0&#10;ou système:&#10;2*x + y = 5&#10;x - y = 1"
                          className="w-full p-2 rounded-lg border font-mono text-xs outline-none"
                          style={{ background: theme.cardBg, borderColor: theme.accent, color: theme.text }}
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            ['Δ > 0 (2x²-5x+2=0)', '2*x^2 - 5*x + 2 = 0'],
                            ['Δ < 0 (x²+2x+5=0)', 'x^2 + 2*x + 5 = 0'],
                            ['Cubique (x³-6x²+11x-6=0)', 'x^3 - 6*x^2 + 11*x - 6 = 0'],
                            ['Système 2×2', '2*x + y = 5\nx - y = 1'],
                            ['Système 3×3', 'x + y + z = 6\n2*x - y + z = 3\nx + 2*y - z = 2'],
                            ['Trigo (2cos(x)-1=0)', '2*cos(x) - 1 = 0'],
                          ].map(([lbl, ex]) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => setEqInput(ex)}
                              className="px-2 py-0.5 rounded-lg border font-mono text-[10.5px] cursor-pointer hover:opacity-85"
                              style={{ background: theme.cardBg, borderColor: theme.border }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : calcMode === 'matrix' ? (
                      <div className="p-2.5 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <label className="space-y-1">
                            <span className="font-semibold text-[11px]" style={{ color: theme.heading }}>
                              Matrice A (lignes par Entrée ou « ; »)
                            </span>
                            <textarea
                              rows={4}
                              value={matAInput}
                              onChange={(e) => setMatAInput(e.target.value)}
                              className="w-full p-2 rounded-lg border font-mono text-xs outline-none"
                              style={{ background: theme.cardBg, borderColor: theme.accent, color: theme.text }}
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-semibold text-[11px]" style={{ color: theme.muted }}>
                              Matrice B optionnelle (pour A+B &amp; A×B)
                            </span>
                            <textarea
                              rows={4}
                              value={matBInput}
                              onChange={(e) => setMatBInput(e.target.value)}
                              className="w-full p-2 rounded-lg border font-mono text-xs outline-none"
                              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
                            />
                          </label>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            ['2×2 inversible', '1, 2\n3, 4', '2, 0\n1, 2'],
                            ['3×3 (det / inv / rg)', '2, -1, 0\n-1, 2, -1\n0, -1, 2', ''],
                            ['Singulière (Ker A)', '1, 2\n2, 4', ''],
                          ].map(([lbl, aStr, bStr]) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => {
                                setMatAInput(aStr);
                                setMatBInput(bStr);
                              }}
                              className="px-2 py-0.5 rounded-lg border font-mono text-[10.5px] cursor-pointer hover:opacity-85"
                              style={{ background: theme.cardBg, borderColor: theme.border }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                    <div className="p-2.5 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold">f({calcVar || 'x'})=</span>
                        <input
                          ref={calcExprRef}
                          type="text"
                          value={calcExpr}
                          onFocus={() => setActiveCalcInput('expr')}
                          onChange={(e) => setCalcExpr(e.target.value)}
                          placeholder="Tapez toute fonction : 2x^3 - 6x, ln(x)/x, √(4-x²), arcsin(x), th(x)..."
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border font-mono outline-none"
                          style={{
                            background: theme.cardBg,
                            borderColor: activeCalcInput === 'expr' ? theme.accent : theme.border,
                            color: theme.text,
                          }}
                        />
                        <span className="text-[10.5px] opacity-70">var:</span>
                        <input
                          type="text"
                          value={calcVar}
                          onChange={(e) => setCalcVar(e.target.value.replace(/[^a-zA-Z]/g, '').slice(0, 1) || 'x')}
                          className="w-8 px-1.5 py-1 rounded-lg border font-mono text-center outline-none"
                          style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
                        />
                      </div>

                      {/* Palette complète de symboles et fonctions mathématiques */}
                      <div data-calculus-full-keyboard="1" className="space-y-1.5 pt-1 border-t" style={{ borderColor: theme.border }}>
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[10px] font-semibold" style={{ color: theme.muted }}>
                            Clavier mathématique complet (insère dans le champ sélectionné) :
                          </span>
                          <div className="inline-flex gap-1 text-[10px]">
                            {(
                              [
                                ['all', 'Tout'],
                                ['alg', 'Algèbre'],
                                ['exp', 'Exp/Ln'],
                                ['trigo', 'Trigo'],
                                ['hyp', 'Hyp/Spéc.'],
                              ] as const
                            ).map(([gId, gLbl]) => (
                              <button
                                key={gId}
                                type="button"
                                onClick={() => setCalcKbGroup(gId)}
                                className="px-1.5 py-0.5 rounded border cursor-pointer"
                                style={{
                                  background: calcKbGroup === gId ? theme.accentSoft : theme.cardBg,
                                  borderColor: calcKbGroup === gId ? theme.accent : theme.border,
                                  color: calcKbGroup === gId ? theme.accent : theme.muted,
                                }}
                              >
                                {gLbl}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {[
                            ...(calcKbGroup === 'all' || calcKbGroup === 'alg'
                              ? [
                                  ['x', calcVar || 'x', 0],
                                  ['t', 't', 0],
                                  ['n', 'n', 0],
                                  ['π', 'pi', 0],
                                  ['e', 'e', 0],
                                  ['φ', 'phi', 0],
                                  ['-∞', '-∞', 0],
                                  ['+∞', '+∞', 0],
                                  ['∞', '∞', 0],
                                  ['+', '+', 0],
                                  ['−', '-', 0],
                                  ['×', '*', 0],
                                  ['÷', '/', 0],
                                  ['()', '()', -1],
                                  ['x²', '^2', 0],
                                  ['x³', '^3', 0],
                                  ['xⁿ', '^n', 0],
                                  ['⁻¹', '^(-1)', 0],
                                  ['^()', '^()', -1],
                                  ['√()', 'sqrt()', -1],
                                  ['∛()', 'cbrt()', -1],
                                  ['|x|', '|x|', 0],
                                  ['!', '!', 0],
                                  ['%', '%', 0],
                                ]
                              : []),
                            ...(calcKbGroup === 'all' || calcKbGroup === 'exp'
                              ? [
                                  ['e^()', 'e^()', -1],
                                  ['exp()', 'exp()', -1],
                                  ['ln()', 'ln()', -1],
                                  ['log₁₀()', 'log10()', -1],
                                  ['log₂()', 'log2()', -1],
                                ]
                              : []),
                            ...(calcKbGroup === 'all' || calcKbGroup === 'trigo'
                              ? [
                                  ['sin()', 'sin()', -1],
                                  ['cos()', 'cos()', -1],
                                  ['tan()', 'tan()', -1],
                                  ['cot()', 'cot()', -1],
                                  ['sec()', 'sec()', -1],
                                  ['csc()', 'csc()', -1],
                                  ['arcsin()', 'arcsin()', -1],
                                  ['arccos()', 'arccos()', -1],
                                  ['arctan()', 'arctan()', -1],
                                  ['arccot()', 'arccot()', -1],
                                ]
                              : []),
                            ...(calcKbGroup === 'all' || calcKbGroup === 'hyp'
                              ? [
                                  ['sh()', 'sh()', -1],
                                  ['ch()', 'ch()', -1],
                                  ['th()', 'th()', -1],
                                  ['coth()', 'coth()', -1],
                                  ['argsh()', 'argsh()', -1],
                                  ['argch()', 'argch()', -1],
                                  ['argth()', 'argth()', -1],
                                  ['floor()', 'floor()', -1],
                                  ['ceil()', 'ceil()', -1],
                                  ['round()', 'round()', -1],
                                  ['sign()', 'sign()', -1],
                                  ['fact()', 'fact()', -1],
                                ]
                              : []),
                          ].map(([lbl, tok, off]) => (
                            <button
                              key={`${lbl}-${tok}`}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                insertCalcSymbol(String(tok), Number(off));
                              }}
                              className="px-1.5 py-0.5 rounded border font-mono text-[10px] cursor-pointer hover:opacity-85"
                              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.accent }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>

                      {calcMode === 'limit' && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t" style={{ borderColor: theme.border }}>
                          <span className="font-mono font-semibold">{calcVar || 'x'} →</span>
                          <input
                            ref={limTargetRef}
                            type="text"
                            value={limTarget}
                            onFocus={() => setActiveCalcInput('limTarget')}
                            onChange={(e) => setLimTarget(e.target.value)}
                            className="w-20 px-2 py-1 rounded-lg border font-mono text-center outline-none"
                            style={{
                              background: theme.cardBg,
                              borderColor: activeCalcInput === 'limTarget' ? theme.accent : theme.border,
                              color: theme.text,
                            }}
                          />
                          {['0', '+∞', '-∞', '1', '-1', '2', 'e', 'pi/4', 'pi/2', 'pi'].map((pt) => (
                            <button
                              key={pt}
                              type="button"
                              onClick={() => setLimTarget(pt)}
                              className="px-1.5 py-0.5 rounded border font-mono text-[10px] cursor-pointer hover:opacity-85"
                              style={{
                                background: limTarget === pt ? theme.accentSoft : theme.cardBg,
                                borderColor: limTarget === pt ? theme.accent : theme.border,
                                color: limTarget === pt ? theme.accent : theme.text,
                              }}
                            >
                              {pt}
                            </button>
                          ))}
                          <select
                            value={limDir}
                            onChange={(e) => setLimDir(e.target.value as 'both' | 'left' | 'right')}
                            className="px-2 py-1 rounded-lg border text-[11px] outline-none"
                            style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
                          >
                            <option value="both">Bilatérale</option>
                            <option value="left">À gauche (⁻)</option>
                            <option value="right">À droite (⁺)</option>
                          </select>
                        </div>
                      )}

                      {calcMode === 'derivative' && (
                        <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t" style={{ borderColor: theme.border }}>
                          <span className="text-[11px]" style={{ color: theme.muted }}>Ordre :</span>
                          {[1, 2, 3, 4].map((ord) => (
                            <button
                              key={ord}
                              type="button"
                              onClick={() => setDerivOrder(ord)}
                              className="px-2 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer"
                              style={{
                                background: derivOrder === ord ? theme.accentSoft : theme.cardBg,
                                borderColor: derivOrder === ord ? theme.accent : theme.border,
                                color: derivOrder === ord ? theme.accent : theme.text,
                              }}
                            >
                              {ord === 1 ? "1re f'" : ord === 2 ? "2nde f''" : `${ord}e f⁽${ord}⁾`}
                            </button>
                          ))}
                          <span className="text-[11px] ml-1" style={{ color: theme.muted }}>Tangente en {calcVar || 'x'}₀ :</span>
                          <input
                            ref={derivEvalRef}
                            type="text"
                            value={derivEvalAt}
                            onFocus={() => setActiveCalcInput('derivEvalAt')}
                            onChange={(e) => setDerivEvalAt(e.target.value)}
                            placeholder="ex: 0, 1, pi/4"
                            className="w-16 px-2 py-0.5 rounded-lg border font-mono text-center outline-none"
                            style={{
                              background: theme.cardBg,
                              borderColor: activeCalcInput === 'derivEvalAt' ? theme.accent : theme.border,
                              color: theme.text,
                            }}
                          />
                        </div>
                      )}

                      {calcMode === 'integral' && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t" style={{ borderColor: theme.border }}>
                          <span className="text-[11px]" style={{ color: theme.muted }}>Bornes [a ; b] :</span>
                          <input
                            ref={intLowerRef}
                            type="text"
                            value={intLower}
                            onFocus={() => setActiveCalcInput('intLower')}
                            onChange={(e) => setIntLower(e.target.value)}
                            placeholder="a (ex: 0)"
                            className="w-16 px-2 py-1 rounded-lg border font-mono text-center outline-none"
                            style={{
                              background: theme.cardBg,
                              borderColor: activeCalcInput === 'intLower' ? theme.accent : theme.border,
                              color: theme.text,
                            }}
                          />
                          <span className="opacity-60">à</span>
                          <input
                            ref={intUpperRef}
                            type="text"
                            value={intUpper}
                            onFocus={() => setActiveCalcInput('intUpper')}
                            onChange={(e) => setIntUpper(e.target.value)}
                            placeholder="b (ex: pi)"
                            className="w-16 px-2 py-1 rounded-lg border font-mono text-center outline-none"
                            style={{
                              background: theme.cardBg,
                              borderColor: activeCalcInput === 'intUpper' ? theme.accent : theme.border,
                              color: theme.text,
                            }}
                          />
                          {[
                            ['[0;1]', '0', '1'],
                            ['[0;π]', '0', 'pi'],
                            ['[1;e]', '1', 'e'],
                            ['[-1;1]', '-1', '1'],
                          ].map(([lbl, lo, hi]) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => {
                                setIntLower(lo);
                                setIntUpper(hi);
                              }}
                              className="px-1.5 py-0.5 rounded border font-mono text-[10px] cursor-pointer"
                              style={{ background: theme.cardBg, borderColor: theme.border }}
                            >
                              {lbl}
                            </button>
                          ))}
                          {(intLower || intUpper) && (
                            <button
                              type="button"
                              onClick={() => {
                                setIntLower('');
                                setIntUpper('');
                              }}
                              className="px-1.5 py-0.5 rounded border text-[10px] cursor-pointer"
                              style={{ borderColor: theme.border, color: theme.muted }}
                            >
                              +C (indéfinie)
                            </button>
                          )}
                        </div>
                      )}

                      {calcMode === 'advanced' && (
                        <div className="space-y-2 pt-1.5 border-t" style={{ borderColor: theme.border }}>
                          <div className="flex flex-wrap gap-1">
                            {(
                              [
                                ['taylor', 'DL (Taylor)'],
                                ['laplace', 'Laplace ℒ'],
                                ['ilaplace', 'Inverse ℒ⁻¹'],
                                ['algebra', 'Algèbre (Fact/DES)'],
                                ['table', 'Tableau valeurs'],
                              ] as const
                            ).map(([id, lbl]) => (
                              <button
                                key={id}
                                type="button"
                                onClick={() => {
                                  setAdvMode(id);
                                  if (id === 'laplace' && (calcExpr === 'sin(x)' || calcExpr === 'sin(x)/x')) {
                                    setCalcExpr('t^2*e^(-3*t)');
                                    setCalcVar('t');
                                  } else if (id === 'ilaplace') {
                                    setCalcExpr('1/(s^2+4)');
                                    setCalcVar('s');
                                  } else if (id === 'taylor') {
                                    setCalcVar('x');
                                  }
                                }}
                                className="px-2 py-0.5 rounded border text-[10.5px] font-semibold cursor-pointer"
                                style={{
                                  background: advMode === id ? theme.accentSoft : theme.cardBg,
                                  borderColor: advMode === id ? theme.accent : theme.border,
                                  color: advMode === id ? theme.accent : theme.muted,
                                }}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                          {advMode === 'taylor' && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span>Au voisinage de x₀ =</span>
                              <input
                                type="text"
                                value={advCenter}
                                onChange={(e) => setAdvCenter(e.target.value)}
                                className="w-16 px-2 py-0.5 rounded border font-mono text-center outline-none"
                                style={{ background: theme.cardBg, borderColor: theme.border }}
                              />
                              <span>Ordre n =</span>
                              {[2, 3, 4, 5, 6].map((o) => (
                                <button
                                  key={o}
                                  type="button"
                                  onClick={() => setAdvOrder(o)}
                                  className="px-1.5 py-0.5 rounded border font-mono cursor-pointer"
                                  style={{
                                    background: advOrder === o ? theme.accentSoft : theme.cardBg,
                                    borderColor: advOrder === o ? theme.accent : theme.border,
                                  }}
                                >
                                  {o}
                                </button>
                              ))}
                            </div>
                          )}
                          {advMode === 'table' && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span>De</span>
                              <input type="text" value={tblMin} onChange={(e) => setTblMin(e.target.value)} className="w-12 px-1.5 py-0.5 rounded border font-mono text-center" style={{ background: theme.cardBg, borderColor: theme.border }} />
                              <span>à</span>
                              <input type="text" value={tblMax} onChange={(e) => setTblMax(e.target.value)} className="w-12 px-1.5 py-0.5 rounded border font-mono text-center" style={{ background: theme.cardBg, borderColor: theme.border }} />
                              <span>pas</span>
                              <input type="text" value={tblStep} onChange={(e) => setTblStep(e.target.value)} className="w-12 px-1.5 py-0.5 rounded border font-mono text-center" style={{ background: theme.cardBg, borderColor: theme.border }} />
                            </div>
                          )}
                        </div>
                      )}

                      {(calcMode === 'continuity' || calcMode === 'study') && (
                        <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t text-[11px]" style={{ borderColor: theme.border }}>
                          <span>Point test x₀ =</span>
                          <input
                            type="text"
                            value={contX0}
                            onChange={(e) => setContX0(e.target.value)}
                            className="w-14 px-1.5 py-0.5 rounded border font-mono text-center outline-none"
                            style={{ background: theme.cardBg, borderColor: theme.accent }}
                          />
                          {calcMode === 'study' && (
                            <>
                              <span>· Table Début :</span>
                              <input type="text" value={studyMin} onChange={(e) => setStudyMin(e.target.value)} className="w-12 px-1.5 py-0.5 rounded border font-mono text-center" style={{ background: theme.cardBg, borderColor: theme.border }} />
                              <span>Fin :</span>
                              <input type="text" value={studyMax} onChange={(e) => setStudyMax(e.target.value)} className="w-12 px-1.5 py-0.5 rounded border font-mono text-center" style={{ background: theme.cardBg, borderColor: theme.border }} />
                              <span>Pas :</span>
                              <input type="text" value={studyStep} onChange={(e) => setStudyStep(e.target.value)} className="w-12 px-1.5 py-0.5 rounded border font-mono text-center" style={{ background: theme.cardBg, borderColor: theme.accent }} />
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    )}

                    {calcMode !== 'equation' && calcMode !== 'matrix' && calcMode !== 'proba' && calcMode !== 'arith' && (
                    <div className="space-y-1">
                      <div className="text-[10.5px] font-semibold" style={{ color: theme.muted }}>
                        {calcMode === 'limit'
                          ? 'Exemples classiques de limites :'
                          : calcMode === 'derivative'
                            ? 'Exemples classiques de dérivées 1re & seconde :'
                            : calcMode === 'integral'
                              ? 'Exemples classiques de primitives & intégrales :'
                              : calcMode === 'advanced'
                                ? 'Exemples DL / Laplace / Algèbre :'
                                : 'Exemples d’études complètes de fonctions :'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {calcMode === 'limit'
                          ? [
                              ['sin(x)/x → 0', 'sin(x)/x', '0', 'both'],
                              ['(1-cos(x))/x² → 0', '(1-cos(x))/x^2', '0', 'both'],
                              ['(e^x-1)/x → 0', '(e^x-1)/x', '0', 'both'],
                              ['(1+1/x)^x → +∞', '(1+1/x)^x', '+∞', 'both'],
                              ['(x²-4)/(x-2) → 2', '(x^2-4)/(x-2)', '2', 'both'],
                              ['ln(x)/x → +∞', 'ln(x)/x', '+∞', 'both'],
                              ['(3x²+2x)/(x²-1) → +∞', '(3*x^2+2*x)/(x^2-1)', '+∞', 'both'],
                              ['1/x → 0', '1/x', '0', 'both'],
                            ].map(([lbl, fn, tgt, dr]) => (
                              <button
                                key={lbl}
                                type="button"
                                onClick={() => {
                                  setCalcExpr(fn);
                                  setLimTarget(tgt);
                                  setLimDir(dr as 'both' | 'left' | 'right');
                                }}
                                className="px-2 py-0.5 rounded-lg border font-mono text-[10.5px] cursor-pointer hover:opacity-85"
                                style={{ background: theme.cardBg, borderColor: theme.border }}
                              >
                                {lbl}
                              </button>
                            ))
                          : calcMode === 'derivative'
                            ? [
                                ['x³ - 3x', 'x^3 - 3*x', '1'],
                                ['x·e^x', 'x*e^x', '0'],
                                ['(x²+1)/(x-1)', '(x^2+1)/(x-1)', '0'],
                                ['ln(x)/x', 'ln(x)/x', 'e'],
                                ['sin(x²)', 'sin(x^2)', '0'],
                                ['√(x²+1)', 'sqrt(x^2+1)', '0'],
                                ['arctan(x)', 'arctan(x)', '1'],
                              ].map(([lbl, fn, x0]) => (
                                <button
                                  key={lbl}
                                  type="button"
                                  onClick={() => {
                                    setCalcExpr(fn);
                                    setDerivEvalAt(x0);
                                  }}
                                  className="px-2 py-0.5 rounded-lg border font-mono text-[10.5px] cursor-pointer hover:opacity-85"
                                  style={{ background: theme.cardBg, borderColor: theme.border }}
                                >
                                  {lbl}
                                </button>
                              ))
                            : calcMode === 'integral'
                              ? [
                                  ['x·e^x', 'x*e^x', '', ''],
                                  ['x²·e^x', 'x^2*e^x', '', ''],
                                  ['(2x+3)/(x²-1)', '(2*x+3)/(x^2-1)', '', ''],
                                  ['1/(x²+1)', '1/(x^2+1)', '', ''],
                                  ['1/√(1-x²)', '1/sqrt(1-x^2)', '', ''],
                                  ['x·sin(x)', 'x*sin(x)', '', ''],
                                  ['ln(x)', 'ln(x)', '', ''],
                                  ['x·ln(x)', 'x*ln(x)', '', ''],
                                  ['∫₀^π sin(x)dx', 'sin(x)', '0', 'pi'],
                                  ['∫₀¹ x²·e^x dx', 'x^2*e^x', '0', '1'],
                                ].map(([lbl, fn, lo, hi]) => (
                                  <button
                                    key={lbl}
                                    type="button"
                                    onClick={() => {
                                      setCalcExpr(fn);
                                      setIntLower(lo);
                                      setIntUpper(hi);
                                    }}
                                    className="px-2 py-0.5 rounded-lg border font-mono text-[10.5px] cursor-pointer hover:opacity-85"
                                    style={{ background: theme.cardBg, borderColor: theme.border }}
                                  >
                                    {lbl}
                                  </button>
                                ))
                              : calcMode === 'advanced'
                                ? [
                                    ['DL sin(x)', 'sin(x)', 'taylor', 'x'],
                                    ['DL e^x', 'e^x', 'taylor', 'x'],
                                    ['ℒ{t²e⁻³ᵗ}', 't^2*e^(-3*t)', 'laplace', 't'],
                                    ['ℒ⁻¹{1/(s²+4)}', '1/(s^2+4)', 'ilaplace', 's'],
                                    ['DES (2x+3)/(x²-1)', '(2*x+3)/(x^2-1)', 'algebra', 'x'],
                                    ['Table x²-3', 'x^2-3', 'table', 'x'],
                                  ].map(([lbl, fn, md, vr]) => (
                                    <button
                                      key={lbl}
                                      type="button"
                                      onClick={() => {
                                        setCalcExpr(fn);
                                        setAdvMode(md as 'taylor' | 'laplace' | 'ilaplace' | 'algebra' | 'table');
                                        setCalcVar(vr);
                                      }}
                                      className="px-2 py-0.5 rounded-lg border font-mono text-[10.5px] cursor-pointer hover:opacity-85"
                                      style={{ background: theme.cardBg, borderColor: theme.border }}
                                    >
                                      {lbl}
                                    </button>
                                  ))
                                : ['x^3 - 3*x', '(x^2+1)/x', 'x*exp(-x)', 'ln(x)/x', 'exp(-x^2)', 'sqrt(4-x^2)'].map((fn) => (
                                    <button
                                      key={fn}
                                      type="button"
                                      onClick={() => setCalcExpr(fn)}
                                      className="px-2 py-0.5 rounded-lg border font-mono text-[10.5px] cursor-pointer hover:opacity-85"
                                      style={{ background: theme.cardBg, borderColor: theme.border }}
                                    >
                                      {fn}
                                    </button>
                                  ))}
                      </div>
                    </div>
                    )}
                  </div>
                )}
                {scienceTool === 'chem' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold" style={{ color: theme.heading }}>Atelier Chimie hors-ligne</div>
                      <div className="flex flex-wrap gap-1">
                        {[
                          { id: 'periodic' as const, label: 'Tableau périodique (118)' },
                          { id: 'molar' as const, label: 'Masse molaire' },
                          { id: 'ph' as const, label: 'pH & Nernst' },
                          { id: 'balance' as const, label: 'Équilibreur \\ce' },
                          { id: 'ce' as const, label: 'Éditeur \\ce' },
                        ].map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setChemSubTab(st.id)}
                            className="px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer"
                            style={{
                              borderColor: chemSubTab === st.id ? theme.accent : theme.border,
                              background: chemSubTab === st.id ? theme.accentSoft : theme.appBg,
                              color: chemSubTab === st.id ? theme.accent : theme.muted,
                            }}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {chemSubTab === 'periodic' && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={chemElemFilter}
                            onChange={(e) => setChemElemFilter(e.target.value)}
                            placeholder="Filtrer élément (symbole, nom ou Z)..."
                            className="flex-1 px-2.5 py-1 rounded-lg border bg-transparent outline-none text-[11px]"
                            style={{ borderColor: theme.border, background: theme.appBg }}
                          />
                          <span className="text-[10.5px] opacity-70">Cliquer pour ajouter à {chemMolarFormula || 'formule'}</span>
                        </div>
                        <div className="grid grid-cols-9 sm:grid-cols-12 gap-1 max-h-52 overflow-y-auto p-1 rounded-lg border" style={{ borderColor: theme.border, background: theme.appBg }}>
                          {PERIODIC_ELEMENTS.filter((el) => {
                            const q = chemElemFilter.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              el.symbol.toLowerCase().includes(q) ||
                              el.name.toLowerCase().includes(q) ||
                              String(el.z) === q
                            );
                          }).map((el) => (
                            <button
                              key={el.z}
                              type="button"
                              onClick={() => {
                                setChemMolarFormula((prev) => `${prev}${el.symbol}`);
                                setChemDraft((prev) => `${prev}${el.symbol}`);
                              }}
                              title={`${el.z} ${el.name} — M = ${el.mass} g/mol`}
                              className="p-1 rounded border text-center cursor-pointer hover:opacity-85"
                              style={{ borderColor: theme.border, background: theme.cardBg }}
                            >
                              <div className="text-[8.5px] opacity-60 leading-none">{el.z}</div>
                              <div className="font-bold text-[11px] leading-tight" style={{ color: theme.accent }}>{el.symbol}</div>
                              <div className="text-[8px] font-mono opacity-65 truncate">{el.mass}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {chemSubTab === 'molar' && (() => {
                      let res: ReturnType<typeof computeMolarMass> | null = null;
                      let err = '';
                      try {
                        res = computeMolarMass(chemMolarFormula);
                      } catch (e) {
                        err = e instanceof Error ? e.message : String(e);
                      }
                      return (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1.5 items-center">
                            <input
                              type="text"
                              value={chemMolarFormula}
                              onChange={(e) => setChemMolarFormula(e.target.value)}
                              placeholder="Ex: Ca(OH)2, Al2(SO4)3, CuSO4·5H2O"
                              className="flex-1 px-2.5 py-1.5 rounded-lg border font-mono outline-none"
                              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                            />
                            {['H2O', 'H2SO4', 'Ca(OH)2', 'C6H12O6', 'CuSO4·5H2O'].map((f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => setChemMolarFormula(f)}
                                className="px-2 py-1 rounded border font-mono text-[10.5px] cursor-pointer"
                                style={{ borderColor: theme.border, background: theme.cardBg }}
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                          {err ? (
                            <div className="text-rose-400 text-[11px]">{err}</div>
                          ) : res && (
                            <div className="p-3 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.accent }}>
                              <div className="text-sm font-bold font-mono" style={{ color: theme.accent }}>
                                M({res.formula}) = {res.molarMass} g/mol
                              </div>
                              <div className="flex flex-wrap gap-2 text-[11px]">
                                {res.breakdown.map((b) => (
                                  <span key={b.symbol} className="px-2 py-0.5 rounded border" style={{ borderColor: theme.border, background: theme.cardBg }}>
                                    <strong>{b.symbol}</strong> ×{b.count} = {b.subtotal} g/mol ({b.pct}%)
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {chemSubTab === 'ph' && (() => {
                      const out = solveChemistryEquilibrium({
                        mode: chemPhMode,
                        concA: parseFloat(chemConcA.replace(',', '.')) || 0.1,
                        concB: parseFloat(chemConcB.replace(',', '.')) || 0.1,
                        pka: parseFloat(chemPka.replace(',', '.')) || 4.75,
                        e0: parseFloat(chemE0.replace(',', '.')) || 0.77,
                        nElectrons: parseFloat(chemNElec) || 1,
                        qRatio: parseFloat(chemQRatio.replace(',', '.')) || 1,
                      });
                      return (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <select
                              value={chemPhMode}
                              onChange={(e) => setChemPhMode(e.target.value as PhMode)}
                              className="p-1.5 rounded-lg border bg-transparent"
                              style={{ borderColor: theme.border, background: theme.appBg }}
                            >
                              <option value="strong_acid">Acide fort</option>
                              <option value="strong_base">Base forte</option>
                              <option value="weak_acid">Acide faible</option>
                              <option value="weak_base">Base faible</option>
                              <option value="buffer">Tampon (Henderson-Hasselbalch)</option>
                              <option value="nernst">Potentiel de Nernst (Redox)</option>
                            </select>
                            {chemPhMode !== 'nernst' ? (
                              <>
                                <input type="text" value={chemConcA} onChange={(e) => setChemConcA(e.target.value)} placeholder="[AH] mol/L" className="p-1.5 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} title="Concentration C ou [AH]" />
                                {(chemPhMode === 'weak_acid' || chemPhMode === 'weak_base' || chemPhMode === 'buffer') && (
                                  <input type="text" value={chemPka} onChange={(e) => setChemPka(e.target.value)} placeholder="pKa" className="p-1.5 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} title="pKa" />
                                )}
                                {chemPhMode === 'buffer' && (
                                  <input type="text" value={chemConcB} onChange={(e) => setChemConcB(e.target.value)} placeholder="[A⁻] mol/L" className="p-1.5 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} title="Concentration base conjuguée [A-]" />
                                )}
                              </>
                            ) : (
                              <>
                                <input type="text" value={chemE0} onChange={(e) => setChemE0(e.target.value)} placeholder="E° (V)" className="p-1.5 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                                <input type="text" value={chemNElec} onChange={(e) => setChemNElec(e.target.value)} placeholder="n e⁻" className="p-1.5 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                                <input type="text" value={chemQRatio} onChange={(e) => setChemQRatio(e.target.value)} placeholder="[Ox]/[Red]" className="p-1.5 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                              </>
                            )}
                          </div>
                          <div className="p-3 rounded-xl border space-y-1" style={{ background: theme.appBg, borderColor: theme.accent }}>
                            <div className="text-sm font-bold font-mono" style={{ color: theme.accent }}>
                              {out.unit} = {out.value} {out.unit === 'V' ? 'V' : ''}
                            </div>
                            <div className="text-[11px] opacity-80">{out.note}</div>
                          </div>
                        </div>
                      );
                    })()}

                    {chemSubTab === 'balance' && (() => {
                      let balanced: ReturnType<typeof balanceChemicalEquation> | null = null;
                      let err = '';
                      try {
                        balanced = balanceChemicalEquation(chemEqInput);
                      } catch (e) {
                        err = e instanceof Error ? e.message : String(e);
                      }
                      return (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            <input
                              type="text"
                              value={chemEqInput}
                              onChange={(e) => setChemEqInput(e.target.value)}
                              placeholder="Ex: Fe + O2 -> Fe2O3"
                              className="flex-1 px-2.5 py-1.5 rounded-lg border font-mono outline-none"
                              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                            />
                            {['H2 + O2 -> H2O', 'Fe + O2 -> Fe2O3', 'C3H8 + O2 -> CO2 + H2O', 'Al + HCl -> AlCl3 + H2'].map((ex) => (
                              <button
                                key={ex}
                                type="button"
                                onClick={() => setChemEqInput(ex)}
                                className="px-2 py-1 rounded border font-mono text-[10px] cursor-pointer"
                                style={{ borderColor: theme.border, background: theme.cardBg }}
                              >
                                {ex}
                              </button>
                            ))}
                          </div>
                          {err ? (
                            <div className="text-rose-400 text-[11px]">{err}</div>
                          ) : balanced && (
                            <div className="p-3 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.accent }}>
                              <div className="font-mono font-bold text-sm" style={{ color: theme.accent }}>
                                {balanced.balancedText}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {chemSubTab === 'ce' && (
                      <>
                        <input
                          ref={chemRef}
                          type="text"
                          value={chemDraft}
                          onChange={(e) => setChemDraft(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border font-mono outline-none"
                          style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                        />
                        <div className="flex flex-wrap gap-1">
                          {[' -> ', ' <=> ', ' <- ', '^+', '^-', '^2+', '^2-', ' v', ' ^'].map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                insertIntoScienceInput(chemRef.current, chemDraft, setChemDraft, sym);
                              }}
                              className="px-2 py-0.5 rounded border font-mono text-[11px] cursor-pointer hover:opacity-85"
                              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.accent }}
                            >
                              {sym.trim()}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            '2H2 + O2 -> 2H2O',
                            'H3O^+ + OH^- <=> 2H2O',
                            'Fe^3+ + 3OH^- -> Fe(OH)3 v',
                            'CaCO3 + 2HCl -> CaCl2 + H2O + CO2 ^',
                          ].map((rx) => (
                            <button
                              key={rx}
                              type="button"
                              onClick={() => setChemDraft(rx)}
                              className="px-2 py-1 rounded-lg border font-mono text-[11px] cursor-pointer hover:opacity-85"
                              style={{ background: theme.cardBg, borderColor: theme.border }}
                            >
                              {rx}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
                {scienceTool === 'circuit' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5 pb-1.5 border-b" style={{ borderColor: theme.border }}>
                      {(
                        [
                          { id: 'circuit', label: 'Portes & Circuits' },
                          { id: 'binary', label: 'Binaire / C2 / IEEE 754' },
                          { id: 'kmap', label: 'Table & Karnaugh' },
                          { id: 'pipeline', label: 'Pipeline CPU (IF..WB)' },
                          { id: 'cache', label: 'Mémoire Cache & AMAT' },
                        ] as const
                      ).map((tab) => {
                        const active = archSubTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setArchSubTab(tab.id)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors"
                            style={{
                              background: active ? theme.accent : theme.cardBg,
                              borderColor: active ? theme.accent : theme.border,
                              color: active ? '#fff' : theme.text,
                            }}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {archSubTab === 'circuit' && (
                      <>
                        <div className="font-bold" style={{ color: theme.heading }}>
                          Atelier Portes Logiques & Circuits interactifs
                        </div>
                        <input
                          ref={circuitRef}
                          type="text"
                          value={circuitDraft}
                          onChange={(e) => {
                            setCircuitDraft(e.target.value);
                            setArchToggledInputs({});
                          }}
                          className="w-full px-2.5 py-2 rounded-lg border font-mono outline-none"
                          style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                        />
                        <div className="flex flex-wrap gap-1">
                          {[
                            'Ω',
                            'µF',
                            'mA',
                            ' -- ',
                            '[IN:A=1]',
                            '[SW:B=0]',
                            '[AND]',
                            '[OR]',
                            '[NAND]',
                            '[NOR]',
                            '[XOR]',
                            '[NOT]',
                            '[DFF]',
                            '[MUX]',
                            '[OUT:S]',
                            '[R:1kΩ]',
                            '[C:10µF]',
                            '[LED]',
                            '[GND]',
                          ].map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                insertIntoScienceInput(circuitRef.current, circuitDraft, setCircuitDraft, sym);
                              }}
                              className="px-2 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer hover:opacity-85"
                              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.accent }}
                            >
                              {sym.trim()}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            '[IN:A=1] -- [IN:B=0] -- [XOR] -- [LED]',
                            '[IN:A=1] -- [IN:B=1] -- [NAND] -- [NOT] -- [OUT:Y]',
                            '[IN:CLK=1] -- [DFF] -- [MUX] -- [OUT:Q]',
                            '[V:5V] -- [R:220Ω] -- [LED] -- [GND]',
                            '[V:12V] -- [R1:1kΩ] -- [R2:2kΩ] -- [GND]',
                            '[V:12V] -- [R:1kΩ] -- [C:10µF] -- [GND]',
                          ].map((cStr) => (
                            <button
                              key={cStr}
                              type="button"
                              onClick={() => {
                                setCircuitDraft(cStr);
                                setArchToggledInputs({});
                              }}
                              className="px-2 py-1 rounded-lg border font-mono text-[11px] cursor-pointer hover:opacity-85"
                              style={{ background: theme.cardBg, borderColor: theme.border }}
                            >
                              {cStr}
                            </button>
                          ))}
                        </div>
                        {archCircuitEval.nodes.length > 0 && (
                          <div className="p-2.5 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold" style={{ color: theme.heading }}>
                                Simulation temps réel (cliquer sur IN / SW pour basculer 0 ↔ 1)
                              </span>
                              {archCircuitEval.evalState.outputSummary && (
                                <span
                                  className="px-2 py-0.5 rounded font-bold"
                                  style={{ background: theme.accentSoft, color: theme.accent }}
                                >
                                  {archCircuitEval.evalState.outputSummary}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {archCircuitEval.nodes.map((node, idx) => {
                                const state = archCircuitEval.evalState.nodeStates[idx];
                                const clickable = node.kind === 'IN' || node.kind === 'SW' || node.kind === 'V';
                                return (
                                  <React.Fragment key={`${node.kind}-${idx}`}>
                                    {idx > 0 && (
                                      <span
                                        className="font-mono font-bold text-xs"
                                        style={{
                                          color: archCircuitEval.evalState.wireStates[idx - 1] === 1 ? '#10b981' : theme.muted,
                                        }}
                                      >
                                        ━━▶
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      disabled={!clickable}
                                      onClick={() => {
                                        if (!clickable) return;
                                        const key = `${idx}:${node.val}`;
                                        const curBit = state ?? 1;
                                        setArchToggledInputs((prev) => ({
                                          ...prev,
                                          [key]: curBit === 1 ? 0 : 1,
                                        }));
                                      }}
                                      className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-bold ${
                                        clickable ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'
                                      }`}
                                      style={{
                                        background: state === 1 ? 'rgba(16,185,129,0.16)' : theme.cardBg,
                                        borderColor: state === 1 ? '#10b981' : theme.border,
                                        color: state === 1 ? '#10b981' : theme.text,
                                      }}
                                    >
                                      {node.kind}
                                      {node.val ? `:${node.val}` : ''}
                                      {state !== null ? ` [${state}]` : ''}
                                    </button>
                                  </React.Fragment>
                                );
                              })}
                            </div>
                            {archCircuitEval.evalState.analogSummary.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {archCircuitEval.evalState.analogSummary.map((line) => (
                                  <span
                                    key={line}
                                    className="px-2 py-0.5 rounded border font-mono text-[10.5px]"
                                    style={{ background: theme.cardBg, borderColor: theme.border, color: theme.heading }}
                                  >
                                    {line}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}

                    {archSubTab === 'binary' && (
                      <div className="space-y-2.5">
                        <div className="font-bold" style={{ color: theme.heading }}>
                          Codage Binaire, Complément à 2 & IEEE 754 (float32)
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={binInput}
                            onChange={(e) => setBinInput(e.target.value)}
                            placeholder="Ex: -42, 0xFF, 0b101101, 3.14"
                            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border font-mono text-xs outline-none"
                            style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                          />
                          {([8, 16, 32] as const).map((b) => (
                            <button
                              key={b}
                              type="button"
                              onClick={() => setBinBits(b)}
                              className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                              style={{
                                background: binBits === b ? theme.accentSoft : theme.cardBg,
                                borderColor: binBits === b ? theme.accent : theme.border,
                                color: binBits === b ? theme.accent : theme.text,
                              }}
                            >
                              {b} bits
                            </button>
                          ))}
                        </div>
                        <div className="p-2.5 rounded-xl border space-y-1.5 font-mono text-[11px]" style={{ background: theme.appBg, borderColor: theme.border }}>
                          <div>
                            <span style={{ color: theme.muted }}>Décimal : </span>
                            <strong style={{ color: theme.heading }}>{archBinResult.decimal}</strong> ·{' '}
                            <span style={{ color: theme.muted }}>Hex : </span>
                            <strong style={{ color: theme.accent }}>{archBinResult.hex}</strong> ·{' '}
                            <span style={{ color: theme.muted }}>Octal : </span>
                            <strong>{archBinResult.octal}</strong>
                          </div>
                          <div>
                            <span style={{ color: theme.muted }}>Complément à 2 ({archBinResult.bits}b) : </span>
                            <strong style={{ color: theme.heading }}>
                              {archBinResult.twosComplementBin.replace(/(.{4})/g, '$1 ').trim()}
                            </strong>
                          </div>
                          {archBinResult.ieee754 && (
                            <div className="flex flex-wrap items-center gap-1 pt-1">
                              <span style={{ color: theme.muted }}>IEEE 754 :</span>
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 font-bold" title="Bit de signe">
                                S={archBinResult.ieee754.signBit}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold" title="Exposant biaisé +127">
                                E={archBinResult.ieee754.exponentBits} (e={archBinResult.ieee754.exponentVal})
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold" title="Mantisse (23 bits)">
                                M={archBinResult.ieee754.mantissaBits}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {archSubTab === 'kmap' && (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold" style={{ color: theme.heading }}>
                            Table de vérité & Simplification de Karnaugh
                          </span>
                          <div className="flex items-center gap-1">
                            {([2, 3, 4] as const).map((nv) => (
                              <button
                                key={nv}
                                type="button"
                                onClick={() => {
                                  setKmapVars(nv);
                                  setKmapOverrides(null);
                                }}
                                className="px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer"
                                style={{
                                  background: kmapVars === nv ? theme.accentSoft : theme.cardBg,
                                  borderColor: kmapVars === nv ? theme.accent : theme.border,
                                  color: kmapVars === nv ? theme.accent : theme.text,
                                }}
                              >
                                {nv} var
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          type="text"
                          value={kmapExpr}
                          onChange={(e) => {
                            setKmapExpr(e.target.value);
                            setKmapOverrides(null);
                          }}
                          placeholder="Ex: (A AND B) OR (NOT A AND C)"
                          className="w-full px-2.5 py-1.5 rounded-lg border font-mono text-xs outline-none"
                          style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                        />
                        <div className="p-2 rounded-lg border font-mono text-xs" style={{ background: theme.accentSoft, borderColor: theme.accent, color: theme.accent }}>
                          Forme simplifiée minimale (Quine-McCluskey) : <strong>S = {archKmapResult.simplifiedSop}</strong>
                        </div>
                        <div className="max-h-40 overflow-y-auto rounded-lg border" style={{ borderColor: theme.border }}>
                          <table className="w-full text-center font-mono text-[11px]">
                            <thead>
                              <tr style={{ background: theme.cardBg, color: theme.heading }}>
                                {archKmapResult.varNames.map((vn) => (
                                  <th key={vn} className="py-1 px-2 border-b" style={{ borderColor: theme.border }}>
                                    {vn}
                                  </th>
                                ))}
                                <th className="py-1 px-2 border-b" style={{ borderColor: theme.border }}>
                                  S (cliquer)
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {archKmapResult.rows.map((row, idx) => (
                                <tr key={idx} className="border-b last:border-b-0" style={{ borderColor: theme.border }}>
                                  {row.inputs.map((inp, i2) => (
                                    <td key={i2} className="py-0.5 px-2">
                                      {inp}
                                    </td>
                                  ))}
                                  <td className="py-0.5 px-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const base = kmapOverrides ?? archKmapResult.rows.map((r) => r.output);
                                        const next = [...base];
                                        next[idx] = next[idx] === 1 ? 0 : 1;
                                        setKmapOverrides(next);
                                      }}
                                      className="px-2 py-0.2 rounded font-bold cursor-pointer"
                                      style={{
                                        background: row.output === 1 ? 'rgba(16,185,129,0.2)' : theme.cardBg,
                                        color: row.output === 1 ? '#10b981' : theme.muted,
                                      }}
                                    >
                                      {row.output}
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {archSubTab === 'pipeline' && (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold" style={{ color: theme.heading }}>
                            Simulateur Pipeline CPU 5 étages (IF · ID · EX · MEM · WB)
                          </span>
                          <label className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pipelineForwarding}
                              onChange={(e) => setPipelineForwarding(e.target.checked)}
                            />
                            Forwarding (Contournement EX/MEM)
                          </label>
                        </div>
                        <textarea
                          rows={4}
                          value={pipelineText}
                          onChange={(e) => setPipelineText(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border font-mono text-xs outline-none resize-none"
                          style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                        />
                        <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                          <span className="px-2 py-0.5 rounded border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                            Cycles totaux : <strong style={{ color: theme.accent }}>{archPipelineResult.totalCycles}</strong>
                          </span>
                          <span className="px-2 py-0.5 rounded border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                            CPI : <strong style={{ color: theme.heading }}>{archPipelineResult.cpi}</strong>
                          </span>
                          <span className="px-2 py-0.5 rounded border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                            Aléas RAW : <strong style={{ color: archPipelineResult.hazardsCount > 0 ? '#f59e0b' : '#10b981' }}>{archPipelineResult.hazardsCount}</strong>
                          </span>
                        </div>
                        <div className="overflow-x-auto rounded-lg border p-2" style={{ background: theme.appBg, borderColor: theme.border }}>
                          <table className="w-full font-mono text-[10.5px]">
                            <tbody>
                              {archPipelineResult.rows.map((r, rIdx) => (
                                <tr key={rIdx}>
                                  <td className="pr-2 py-0.5 whitespace-nowrap font-bold" style={{ color: theme.heading }}>
                                    {r.raw}
                                  </td>
                                  {Array.from({ length: archPipelineResult.totalCycles }, (_, cIdx) => {
                                    const cyc = cIdx + 1;
                                    const stageOffset = cyc - r.startCycle;
                                    const isStall =
                                      r.stallCycles > 0 &&
                                      cyc >= r.startCycle - r.stallCycles &&
                                      cyc < r.startCycle;
                                    const label = isStall
                                      ? 'STL'
                                      : stageOffset >= 0 && stageOffset < 5
                                        ? r.stages[stageOffset]
                                        : '';
                                    return (
                                      <td
                                        key={cIdx}
                                        className="px-1 py-0.5 text-center border"
                                        style={{
                                          borderColor: theme.border,
                                          background: isStall
                                            ? 'rgba(245,158,11,0.2)'
                                            : label
                                              ? theme.accentSoft
                                              : 'transparent',
                                          color: isStall ? '#f59e0b' : label ? theme.accent : theme.muted,
                                        }}
                                      >
                                        {label || '·'}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {archSubTab === 'cache' && (
                      <div className="space-y-2.5">
                        <div className="font-bold" style={{ color: theme.heading }}>
                          Organisation Mémoire Cache (Tag / Index / Offset) & AMAT
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                          <label className="space-y-0.5">
                            <span style={{ color: theme.muted }}>Bits d'adresse</span>
                            <input
                              type="number"
                              value={cacheAddrBits}
                              onChange={(e) => setCacheAddrBits(Number(e.target.value) || 32)}
                              className="w-full px-2 py-1 rounded border font-mono outline-none"
                              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span style={{ color: theme.muted }}>Taille Cache (octets)</span>
                            <input
                              type="number"
                              value={cacheSizeBytes}
                              onChange={(e) => setCacheSizeBytes(Number(e.target.value) || 1024)}
                              className="w-full px-2 py-1 rounded border font-mono outline-none"
                              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span style={{ color: theme.muted }}>Taille Bloc (octets)</span>
                            <input
                              type="number"
                              value={cacheBlockBytes}
                              onChange={(e) => setCacheBlockBytes(Number(e.target.value) || 64)}
                              className="w-full px-2 py-1 rounded border font-mono outline-none"
                              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span style={{ color: theme.muted }}>Associativité (ways)</span>
                            <input
                              type="number"
                              value={cacheWays}
                              onChange={(e) => setCacheWays(Number(e.target.value) || 1)}
                              className="w-full px-2 py-1 rounded border font-mono outline-none"
                              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span style={{ color: theme.muted }}>Hit Time (ns)</span>
                            <input
                              type="number"
                              step="0.1"
                              value={cacheHitNs}
                              onChange={(e) => setCacheHitNs(Number(e.target.value) || 0)}
                              className="w-full px-2 py-1 rounded border font-mono outline-none"
                              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span style={{ color: theme.muted }}>Miss Rate (%) / Pénalité (ns)</span>
                            <div className="flex gap-1">
                              <input
                                type="number"
                                step="0.5"
                                value={cacheMissPct}
                                onChange={(e) => setCacheMissPct(Number(e.target.value) || 0)}
                                className="w-1/2 px-1.5 py-1 rounded border font-mono outline-none"
                                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                              />
                              <input
                                type="number"
                                value={cacheMissPenaltyNs}
                                onChange={(e) => setCacheMissPenaltyNs(Number(e.target.value) || 0)}
                                className="w-1/2 px-1.5 py-1 rounded border font-mono outline-none"
                                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                              />
                            </div>
                          </label>
                        </div>
                        <div className="flex rounded-lg overflow-hidden border text-center font-mono text-[11px] font-bold" style={{ borderColor: theme.border }}>
                          <div className="flex-1 py-1.5 bg-indigo-500/20 text-indigo-300 border-r" style={{ borderColor: theme.border }}>
                            Tag : {archCacheResult.tagBits} bits
                          </div>
                          <div className="px-4 py-1.5 bg-amber-500/20 text-amber-300 border-r" style={{ borderColor: theme.border }}>
                            Index : {archCacheResult.indexBits} bits ({archCacheResult.numSets} sets)
                          </div>
                          <div className="px-4 py-1.5 bg-emerald-500/20 text-emerald-300">
                            Offset : {archCacheResult.offsetBits} bits
                          </div>
                        </div>
                        <div className="text-xs font-semibold" style={{ color: theme.heading }}>
                          Temps moyen d'accès mémoire (AMAT) = <span style={{ color: theme.accent }}>{archCacheResult.amatNs} ns</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="font-bold" style={{ color: theme.heading }}>Aperçu en direct</div>
                {scienceTool === 'plot' && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {plotDraft
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter((s) => s && !/^(xmin|xmax|ymin|ymax)\s*=/i.test(s))
                        .map((fnExpr, idx) => (
                          <div
                            key={`${idx}-${fnExpr}`}
                            className="px-2.5 py-1 rounded-lg border inline-flex items-center gap-2"
                            style={{ background: theme.appBg, borderColor: theme.border }}
                          >
                            <MathBlockView tex={`f_${idx + 1}(x) = ${mathExprToLatex(normalizeMathExprInput(fnExpr) || fnExpr)}`} theme={theme} />
                          </div>
                        ))}
                    </div>
                    <MathPlotBlockView code={plotDraft} theme={theme} />
                  </>
                )}
                {scienceTool === 'plot3d' && <Plot3DBlockView code={plot3dDraft} theme={theme} />}
                {scienceTool === 'chart' && <DataChartBlockView code={chartDraft} theme={theme} />}
                {scienceTool === 'variation' && (
                  <>
                    {varLiveAnalysis && (
                      <div
                        data-function-preview-card="1"
                        className="p-2.5 rounded-xl border space-y-2"
                        style={{ background: theme.appBg, borderColor: theme.border }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
                            Aperçu de la fonction
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                            <span
                              className="px-2 py-0.5 rounded-md border font-mono font-semibold"
                              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.heading }}
                            >
                              Df = {varLiveAnalysis.domainLabel}
                            </span>
                            {varLiveAnalysis.parityLabel && (
                              <span
                                className="px-2 py-0.5 rounded-md border font-semibold"
                                style={{ background: theme.accentSoft, borderColor: theme.accent, color: theme.accent }}
                              >
                                Fonction {varLiveAnalysis.parityLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        <div
                          className="px-3 py-1.5 rounded-lg border overflow-x-auto"
                          style={{ background: theme.cardBg, borderColor: theme.border }}
                        >
                          <MathBlockView tex={`f(x) = ${varLiveAnalysis.formulaLatex}`} theme={theme} />
                        </div>

                        {varLiveAnalysis.summaryPoints.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {varLiveAnalysis.summaryPoints.map((pt, pIdx) => (
                              <span
                                key={`${pt.xLabel}-${pIdx}`}
                                className="px-1.5 py-0.5 rounded border text-[10px] font-mono"
                                style={{
                                  background: theme.cardBg,
                                  borderColor: pt.kind === 'pole' ? '#ef4444' : theme.border,
                                  color: pt.kind === 'pole' ? '#ef4444' : theme.muted,
                                }}
                                title={pt.note}
                              >
                                {pt.kind === 'pole'
                                  ? `VI x=${pt.xLabel}`
                                  : pt.kind === 'corner'
                                    ? `Ang. (${pt.xLabel}; ${pt.yLabel})`
                                    : pt.kind === 'zero'
                                      ? `Extremum (${pt.xLabel}; ${pt.yLabel})`
                                      : `f(${pt.xLabel})=${pt.yLabel}`}
                              </span>
                            ))}
                          </div>
                        )}

                        <MathPlotBlockView code={varLiveAnalysis.suggestedPlotCode} theme={theme} compact />
                      </div>
                    )}
                    <VariationTableBlockView
                      code={`x: ${varXDraft}\nf'(x): ${varSignDraft}\nf(x): ${varFxDraft}`}
                      theme={theme}
                    />
                  </>
                )}
                {scienceTool === 'calculus' && (
                  <SafeMathPreviewBoundary
                    resetKey={`${calcMode}:${calcExpr}:${limTarget}:${derivEvalAt}:${intLower}:${intUpper}`}
                    fallback={
                      <div className="p-3 rounded-xl border text-amber-400" style={{ borderColor: theme.border }}>
                        Expression en cours de saisie (ex: complétez l&apos;exposant après ^).
                      </div>
                    }
                  >
                  <div data-calculus-steps-preview="1" className="space-y-2.5">
                    {(() => {
                      const activeSteps =
                        calcMode === 'limit'
                          ? calcLimitResult?.steps
                          : calcMode === 'derivative'
                            ? calcDerivativeResult?.steps
                            : calcMode === 'integral'
                              ? calcIntegralResult?.steps
                              : calcMode === 'continuity'
                                ? calcContinuityResult?.steps
                                : calcMode === 'complex'
                                  ? calcComplexResult?.steps
                                  : calcMode === 'sequence'
                                    ? calcSequenceResult?.steps
                                    : calcMode === 'ode'
                                      ? calcOdeResult?.steps
                                      : calcMode === 'proba'
                                        ? calcProbaResult?.steps
                                        : calcMode === 'arith'
                                          ? calcArithResult?.steps
                                          : calcMode === 'equation'
                                        ? calcEquationResult?.steps
                                        : calcMode === 'matrix'
                                          ? calcMatrixResult?.steps
                                          : calcMode === 'advanced'
                                            ? calcAdvancedResult?.steps
                                            : calcFullStudyResult?.steps;
                      if (!activeSteps) {
                        return (
                          <div className="p-3 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.border, color: theme.muted }}>
                            Expression en cours de saisie ou incomplète (ex: terminez votre puissance après <code>^</code>, ex. <code>x^2</code>, <code>sin(x)/x</code>, <code>x*e^x</code>).
                          </div>
                        );
                      }
                      return (
                        <>
                          <div className="p-2.5 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.accent }}>
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
                                {calcMode === 'limit'
                                  ? 'Résultat symbolique'
                                  : calcMode === 'derivative'
                                    ? `Dérivées f' & f'' (ordre ${calcDerivativeResult?.order ?? 2})`
                                    : calcMode === 'integral'
                                      ? calcIntegralResult?.isDefinite
                                        ? 'Intégrale définie & primitive'
                                        : 'Primitive générale'
                                      : calcMode === 'continuity'
                                        ? `Continuité & Dérivabilité en x₀ = ${calcContinuityResult?.x0Label}`
                                        : calcMode === 'complex'
                                          ? 'Nombres Complexes ℂ'
                                          : calcMode === 'sequence'
                                            ? calcSequenceResult?.kindLabel
                                            : calcMode === 'ode'
                                              ? `Équation Différentielle (${calcOdeResult?.order}ᵉʳ/²ᵉ ordre)`
                                              : calcMode === 'proba'
                                                ? 'Probabilités & Dénombrement'
                                                : calcMode === 'arith'
                                                  ? 'Arithmétique & Division Horner'
                                                  : calcMode === 'equation'
                                                ? calcEquationResult?.isSystem
                                                  ? 'Solution du système'
                                                  : 'Résolution d’équation'
                                                : calcMode === 'matrix'
                                                  ? `Matrice ${calcMatrixResult?.rows}×${calcMatrixResult?.cols}`
                                                  : calcMode === 'advanced'
                                                    ? `CAS Avancé (${advMode.toUpperCase()})`
                                                    : 'Fiche d’étude complète'}
                              </span>
                              <span className="opacity-70">100% local</span>
                            </div>
                            {calcMode === 'continuity' && calcContinuityResult && (
                              <MathBlockView tex={calcContinuityResult.tangentLatex ?? `f(${calcContinuityResult.x0Label}) = ${calcContinuityResult.fx0Text}`} theme={theme} />
                            )}
                            {calcMode === 'complex' && calcComplexResult && (
                              <MathBlockView tex={calcComplexResult.summaryLatex} theme={theme} />
                            )}
                            {calcMode === 'sequence' && calcSequenceResult && (
                              <MathBlockView tex={`${calcSequenceResult.explicitLatex} \\\\ ${calcSequenceResult.limitLatex}`} theme={theme} />
                            )}
                            {calcMode === 'ode' && calcOdeResult && (
                              <MathBlockView tex={calcOdeResult.particularLatex ?? calcOdeResult.generalLatex} theme={theme} />
                            )}
                            {calcMode === 'proba' && calcProbaResult && (
                              <MathBlockView tex={calcProbaResult.summaryLatex} theme={theme} />
                            )}
                            {calcMode === 'arith' && calcArithResult && (
                              <MathBlockView tex={calcArithResult.summaryLatex} theme={theme} />
                            )}
                            {calcMode === 'limit' && calcLimitResult && (
                              <MathBlockView
                                tex={`\\lim_{${calcVar || 'x'} \\to ${calcLimitResult.targetLatex}${calcLimitResult.direction === 'left' ? '^-' : calcLimitResult.direction === 'right' ? '^+' : ''}} ${calcLimitResult.exprLatex} = ${calcLimitResult.resultLatex}`}
                                theme={theme}
                              />
                            )}
                            {calcMode === 'derivative' && calcDerivativeResult && (
                              <MathBlockView
                                tex={`${calcDerivativeResult.order >= 3 ? `f^{(${calcDerivativeResult.order})}(${calcDerivativeResult.variable}) = ${calcDerivativeResult.nthDerivativeLatex} \\quad\\text{et}\\quad ` : ''}f'(${calcDerivativeResult.variable}) = ${calcDerivativeResult.factoredFirstLatex ?? calcDerivativeResult.firstDerivativeLatex} \\qquad f''(${calcDerivativeResult.variable}) = ${calcDerivativeResult.secondDerivativeLatex}`}
                                theme={theme}
                              />
                            )}
                            {calcMode === 'integral' && calcIntegralResult && (
                              <MathBlockView
                                tex={
                                  calcIntegralResult.isDefinite && calcIntegralResult.definiteValueLatex
                                    ? `\\int_{${calcIntegralResult.lowerLatex}}^{${calcIntegralResult.upperLatex}} ${calcIntegralResult.exprLatex}\\,d${calcIntegralResult.variable} = ${calcIntegralResult.definiteValueLatex}`
                                    : `\\int ${calcIntegralResult.exprLatex}\\,d${calcIntegralResult.variable} = ${calcIntegralResult.antiderivativeLatex} + C`
                                }
                                theme={theme}
                              />
                            )}
                            {calcMode === 'equation' && calcEquationResult && (
                              <MathBlockView tex={calcEquationResult.solutionsLatex} theme={theme} />
                            )}
                            {calcMode === 'matrix' && calcMatrixResult && (
                              <MathBlockView
                                tex={
                                  calcMatrixResult.inverseLatex
                                    ? `\\det(A) = ${calcMatrixResult.detLatex} \\qquad A^{-1} = ${calcMatrixResult.inverseLatex}`
                                    : calcMatrixResult.productLatex
                                      ? `A \\times B = ${calcMatrixResult.productLatex}`
                                      : `A = ${calcMatrixResult.matrixALatex} \\qquad \\operatorname{rg}(A) = ${calcMatrixResult.rankLatex}`
                                }
                                theme={theme}
                              />
                            )}
                            {calcMode === 'advanced' && calcAdvancedResult && (
                              calcAdvancedResult.markdownTable ? (
                                <pre className="p-2 rounded border font-mono text-[11px] overflow-x-auto" style={{ borderColor: theme.border }}>
                                  {calcAdvancedResult.markdownTable}
                                </pre>
                              ) : (
                                <MathBlockView tex={calcAdvancedResult.resultLatex} theme={theme} />
                              )
                            )}
                            {calcMode === 'study' && calcFullStudyResult && (
                              <MathBlockView
                                tex={`f(${calcVar || 'x'}) = ${calcFullStudyResult.exprLatex} \\qquad D_f = ${calcFullStudyResult.domainLabel.replace(/ℝ/g, '\\mathbb{R}')}`}
                                theme={theme}
                              />
                            )}
                          </div>

                          {activeSteps.map((st, sIdx) => (
                            <div
                              key={`${sIdx}-${st.title}`}
                              className="p-2.5 rounded-xl border space-y-1"
                              style={{ background: theme.appBg, borderColor: theme.border }}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="font-bold text-[11px]" style={{ color: theme.heading }}>{st.title}</span>
                                {st.ruleBadge && (
                                  <span
                                    className="px-1.5 py-0.5 rounded border text-[9.5px] font-mono"
                                    style={{ background: theme.accentSoft, borderColor: theme.accent, color: theme.accent }}
                                  >
                                    {st.ruleBadge}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] leading-relaxed" style={{ color: theme.muted }}>{st.detail}</div>
                              {st.tex && (
                                <div className="pt-1 overflow-x-auto">
                                  <MathBlockView tex={st.tex} theme={theme} />
                                </div>
                              )}
                            </div>
                          ))}

                          {calcMode === 'complex' && calcComplexResult && calcComplexResult.pointsToPlot.length > 0 && (() => {
                            const pts = calcComplexResult.pointsToPlot;
                            const maxC = Math.max(2, ...pts.map((p) => Math.max(Math.abs(p.re), Math.abs(p.im)))) * 1.25;
                            const sz = 200;
                            const toPx = (v: number) => sz / 2 + (v / maxC) * (sz / 2 - 18);
                            const toPy = (v: number) => sz / 2 - (v / maxC) * (sz / 2 - 18);
                            return (
                              <div className="p-2.5 rounded-xl border flex flex-col items-center gap-1" style={{ background: theme.appBg, borderColor: theme.border }}>
                                <div className="text-[10.5px] font-semibold" style={{ color: theme.accent }}>Plan Complexe (Repère d&apos;Argand)</div>
                                <svg width={sz} height={sz} viewBox={`0 0 ${sz} ${sz}`} className="rounded border" style={{ borderColor: theme.border, background: theme.cardBg }}>
                                  <line x1={8} y1={sz / 2} x2={sz - 8} y2={sz / 2} stroke={theme.border} strokeWidth={1.2} />
                                  <line x1={sz / 2} y1={8} x2={sz / 2} y2={sz - 8} stroke={theme.border} strokeWidth={1.2} />
                                  {pts.map((pt, pi) => (
                                    <g key={pi}>
                                      <line x1={sz / 2} y1={sz / 2} x2={toPx(pt.re)} y2={toPy(pt.im)} stroke={pt.color} strokeDasharray="3 2" strokeWidth={1.2} />
                                      <circle cx={toPx(pt.re)} cy={toPy(pt.im)} r={4} fill={pt.color} />
                                      <text x={toPx(pt.re) + 6} y={toPy(pt.im) - 4} fill={pt.color} fontSize={10} fontWeight={700}>{pt.label}</text>
                                    </g>
                                  ))}
                                </svg>
                              </div>
                            );
                          })()}
                          {calcMode === 'sequence' && calcSequenceResult?.chartCode && (
                            <DataChartBlockView code={calcSequenceResult.chartCode} theme={theme} />
                          )}
                          {calcMode === 'ode' && calcOdeResult?.plotCode && (
                            <MathPlotBlockView code={calcOdeResult.plotCode} theme={theme} compact />
                          )}
                          {calcMode === 'proba' && calcProbaResult?.binomialBars && calcProbaResult.binomialBars.length > 0 && (() => {
                            const bars = calcProbaResult.binomialBars;
                            const maxP = Math.max(1e-6, ...bars.map((b) => b.prob));
                            const w = 420;
                            const h = 140;
                            const pad = 22;
                            const bw = Math.max(3, (w - pad * 2) / bars.length - 2);
                            return (
                              <div className="p-2.5 rounded-xl border space-y-1" style={{ background: theme.appBg, borderColor: theme.border }}>
                                <div className="text-[10.5px] font-semibold" style={{ color: theme.accent }}>
                                  Diagramme de la Loi Binomiale (zone [a ; b] en vert)
                                </div>
                                <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="max-w-full rounded border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                                  {bars.map((bar, bi) => {
                                    const x = pad + (bi / bars.length) * (w - pad * 2);
                                    const bh = (bar.prob / maxP) * (h - pad * 2);
                                    const y = h - pad - bh;
                                    return (
                                      <g key={bar.k}>
                                        <rect x={x} y={y} width={bw} height={Math.max(1, bh)} rx={1.5} fill={bar.inRange ? '#10b981' : theme.accent} fillOpacity={bar.inRange ? 0.85 : 0.35} />
                                        {bars.length <= 20 && (
                                          <text x={x + bw / 2} y={h - 6} textAnchor="middle" fontSize={8.5} fill={theme.muted}>{bar.k}</text>
                                        )}
                                      </g>
                                    );
                                  })}
                                </svg>
                              </div>
                            );
                          })()}
                          {calcMode === 'proba' && calcProbaResult?.normalCurve && (() => {
                            const nc = calcProbaResult.normalCurve;
                            const w = 420;
                            const h = 150;
                            const pad = 24;
                            const loX = nc.mu - 4 * nc.sigma;
                            const hiX = nc.mu + 4 * nc.sigma;
                            const maxY = Math.max(1e-6, ...nc.points.map((pt) => pt.y));
                            const sx = (x: number) => pad + ((x - loX) / (hiX - loX)) * (w - pad * 2);
                            const sy = (y: number) => h - pad - (y / maxY) * (h - pad * 2);
                            const curveD = nc.points
                              .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${sx(pt.x).toFixed(1)} ${sy(pt.y).toFixed(1)}`)
                              .join(' ');
                            const zonePts = nc.points.filter((pt) => pt.inRange);
                            const zoneD =
                              zonePts.length >= 2
                                ? `${zonePts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${sx(pt.x).toFixed(1)} ${sy(pt.y).toFixed(1)}`).join(' ')} L ${sx(zonePts[zonePts.length - 1].x).toFixed(1)} ${(h - pad).toFixed(1)} L ${sx(zonePts[0].x).toFixed(1)} ${(h - pad).toFixed(1)} Z`
                                : '';
                            return (
                              <div className="p-2.5 rounded-xl border space-y-1" style={{ background: theme.appBg, borderColor: theme.border }}>
                                <div className="text-[10.5px] font-semibold" style={{ color: theme.accent }}>
                                  Courbe en cloche de Gauss N(μ={nc.mu}, σ²={nc.sigma}²) — zone P(a ≤ X ≤ b)
                                </div>
                                <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="max-w-full rounded border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                                  {zoneD && <path d={zoneD} fill="#10b981" fillOpacity={0.28} stroke="#10b981" strokeWidth={1} />}
                                  <path d={curveD} fill="none" stroke={theme.accent} strokeWidth={2} />
                                  <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke={theme.border} strokeWidth={1.2} />
                                  <line x1={sx(nc.mu)} y1={pad} x2={sx(nc.mu)} y2={h - pad} stroke={theme.muted} strokeDasharray="3 3" strokeWidth={1} />
                                  <text x={sx(nc.mu)} y={h - 6} textAnchor="middle" fontSize={9} fill={theme.heading}>μ={nc.mu}</text>
                                </svg>
                              </div>
                            );
                          })()}
                          {calcMode === 'proba' && calcProbaResult?.treeMermaid && (
                            <MermaidBlockView code={calcProbaResult.treeMermaid} theme={theme} />
                          )}
                          {calcMode === 'arith' && calcArithResult?.hornerTable && (() => {
                            const ht = calcArithResult.hornerTable;
                            return (
                              <div className="p-2.5 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                                <div className="font-bold text-[11px]" style={{ color: theme.accent }}>
                                  Tableau de division synthétique d&apos;Horner (x₀ = {ht.x0})
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-[11.5px] font-mono border-collapse border rounded" style={{ borderColor: theme.border }}>
                                    <tbody>
                                      <tr style={{ background: theme.cardBg }}>
                                        <td className="px-2 py-1 border font-bold" style={{ color: theme.muted }}>Coeff. P</td>
                                        {ht.coeffs.map((c, ci) => (
                                          <td key={ci} className="px-2.5 py-1 border text-center font-semibold">{Number(c.toFixed(4))}</td>
                                        ))}
                                      </tr>
                                      <tr>
                                        <td className="px-2 py-1 border font-bold" style={{ color: theme.accent }}>× ({ht.x0})</td>
                                        {ht.products.map((pr, pi) => (
                                          <td key={pi} className="px-2.5 py-1 border text-center" style={{ color: theme.accent }}>
                                            {pr === null ? '↓' : Number(pr.toFixed(4))}
                                          </td>
                                        ))}
                                      </tr>
                                      <tr style={{ background: theme.cardBg }}>
                                        <td className="px-2 py-1 border font-bold" style={{ color: theme.heading }}>Quotient / R</td>
                                        {ht.results.map((rv, ri) => {
                                          const isRem = ri === ht.results.length - 1;
                                          return (
                                            <td
                                              key={ri}
                                              className="px-2.5 py-1 border text-center font-bold"
                                              style={{
                                                background: isRem
                                                  ? Math.abs(rv) < 1e-8
                                                    ? 'rgba(16,185,129,0.18)'
                                                    : 'rgba(245,158,11,0.16)'
                                                  : undefined,
                                                color: isRem ? (Math.abs(rv) < 1e-8 ? '#10b981' : '#f59e0b') : theme.heading,
                                              }}
                                            >
                                              {Number(rv.toFixed(4))}
                                              {isRem ? ' (R)' : ''}
                                            </td>
                                          );
                                        })}
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            );
                          })()}
                          {calcMode === 'study' && calcFullStudyResult?.variationCode && (
                            <VariationTableBlockView code={calcFullStudyResult.variationCode} theme={theme} />
                          )}
                          {calcMode === 'study' && calcFullStudyResult?.valueTable && calcFullStudyResult.valueTable.length > 0 && (
                            <div className="p-2.5 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                              <div className="font-bold text-[11px]" style={{ color: theme.accent }}>Tableau des valeurs du tracé</div>
                              <div className="overflow-x-auto max-h-48 overflow-y-auto">
                                <table className="w-full text-[11px] font-mono border-collapse border rounded" style={{ borderColor: theme.border }}>
                                  <thead>
                                    <tr style={{ background: theme.cardBg }}>
                                      <th className="px-2 py-1 border-b border-r">x</th>
                                      <th className="px-2 py-1 border-b border-r">f(x)</th>
                                      <th className="px-2 py-1 border-b border-r">f&apos;(x)</th>
                                      <th className="px-2 py-1 border-b text-left">Observation</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {calcFullStudyResult.valueTable.map((r, ri) => (
                                      <tr key={ri}>
                                        <td className="px-2 py-0.5 border-b border-r text-center">{r.x}</td>
                                        <td className="px-2 py-0.5 border-b border-r text-center">{r.fx}</td>
                                        <td className="px-2 py-0.5 border-b border-r text-center">{r.dfx}</td>
                                        <td className="px-2 py-0.5 border-b text-left font-sans text-[10.5px]">{r.note ?? '—'}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                          {calcMode === 'study' && calcFullStudyResult?.plotCode && (
                            <MathPlotBlockView code={calcFullStudyResult.plotCode} theme={theme} compact />
                          )}
                        </>
                      );
                    })()}
                  </div>
                  </SafeMathPreviewBoundary>
                )}
                {scienceTool === 'chem' && (() => {
                  try {
                    if (chemSubTab === 'molar') return <MathBlockView tex={computeMolarMass(chemMolarFormula).latex} theme={theme} />;
                    if (chemSubTab === 'ph') {
                      const out = solveChemistryEquilibrium({
                        mode: chemPhMode,
                        concA: parseFloat(chemConcA.replace(',', '.')) || 0.1,
                        concB: parseFloat(chemConcB.replace(',', '.')) || 0.1,
                        pka: parseFloat(chemPka.replace(',', '.')) || 4.75,
                        e0: parseFloat(chemE0.replace(',', '.')) || 0.77,
                        nElectrons: parseFloat(chemNElec) || 1,
                        qRatio: parseFloat(chemQRatio.replace(',', '.')) || 1,
                      });
                      return <MathBlockView tex={out.formulaLatex} theme={theme} />;
                    }
                    if (chemSubTab === 'balance') {
                      return <MathBlockView tex={`\\ce{${balanceChemicalEquation(chemEqInput).balancedText}}`} theme={theme} />;
                    }
                  } catch {
                    // fallback to raw \ce draft
                  }
                  return <MathBlockView tex={`\\ce{${chemDraft}}`} theme={theme} />;
                })()}
                {scienceTool === 'circuit' && <CircuitDiagramBlockView code={circuitDraft} theme={theme} />}
              </div>
            </div>

            <div
              className="px-4 py-3 border-t flex flex-wrap items-center justify-end gap-2 shrink-0"
              style={{ borderColor: theme.border, background: theme.cardBg }}
            >
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: theme.border }}
              >
                Annuler
              </button>
              {scienceTool === 'variation' && varLiveAnalysis && (
                <button
                  type="button"
                  onClick={() => {
                    onInsert(
                      `\n$$f(x) = ${varLiveAnalysis.formulaLatex} \\qquad (D_f = ${varLiveAnalysis.domainLabel.replace(/ℝ/g, '\\mathbb{R}')})$$\n\n\`\`\`plot\n${varLiveAnalysis.suggestedPlotCode}\n\`\`\`\n\n\`\`\`variation\nx: ${varXDraft.trim()}\nf'(x): ${varSignDraft.trim()}\nf(x): ${varFxDraft.trim()}\n\`\`\`\n`,
                    );
                    onClose();
                  }}
                  className="px-3.5 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                  style={{ borderColor: theme.accent, color: theme.accent }}
                >
                  <TrendingUp className="w-3.5 h-3.5" /> Insérer f(x) + Courbe + Tableau
                </button>
              )}
              {scienceTool === 'calculus' &&
                (calcLimitResult || calcDerivativeResult || calcIntegralResult || calcContinuityResult || calcComplexResult || calcSequenceResult || calcOdeResult || calcProbaResult || calcArithResult || calcEquationResult || calcMatrixResult || calcAdvancedResult || calcFullStudyResult) && (
                <button
                  type="button"
                  onClick={() => {
                    if (calcMode === 'limit' && calcLimitResult) {
                      onInsert(
                        `\n$$\\lim_{${calcVar || 'x'} \\to ${calcLimitResult.targetLatex}${calcLimitResult.direction === 'left' ? '^-' : calcLimitResult.direction === 'right' ? '^+' : ''}} ${calcLimitResult.exprLatex} = ${calcLimitResult.resultLatex}$$\n`,
                      );
                    } else if (calcMode === 'derivative' && calcDerivativeResult) {
                      onInsert(
                        `\n$$f'(${calcDerivativeResult.variable}) = ${calcDerivativeResult.factoredFirstLatex ?? calcDerivativeResult.firstDerivativeLatex} \\qquad f''(${calcDerivativeResult.variable}) = ${calcDerivativeResult.secondDerivativeLatex}$$\n`,
                      );
                    } else if (calcMode === 'integral' && calcIntegralResult) {
                      const tex =
                        calcIntegralResult.isDefinite && calcIntegralResult.definiteValueLatex
                          ? `\\int_{${calcIntegralResult.lowerLatex}}^{${calcIntegralResult.upperLatex}} ${calcIntegralResult.exprLatex}\\,d${calcIntegralResult.variable} = ${calcIntegralResult.definiteValueLatex}`
                          : `\\int ${calcIntegralResult.exprLatex}\\,d${calcIntegralResult.variable} = ${calcIntegralResult.antiderivativeLatex} + C`;
                      onInsert(`\n$$${tex}$$\n`);
                    } else if (calcMode === 'continuity' && calcContinuityResult) {
                      onInsert(calcContinuityResult.markdownSnippet);
                    } else if (calcMode === 'complex' && calcComplexResult) {
                      onInsert(`\n$$${calcComplexResult.summaryLatex}$$\n`);
                    } else if (calcMode === 'sequence' && calcSequenceResult) {
                      onInsert(`\n$$${calcSequenceResult.explicitLatex}$$\n`);
                    } else if (calcMode === 'ode' && calcOdeResult) {
                      onInsert(`\n$$${calcOdeResult.particularLatex ?? calcOdeResult.generalLatex}$$\n`);
                    } else if (calcMode === 'proba' && calcProbaResult) {
                      onInsert(calcProbaResult.markdownSnippet);
                    } else if (calcMode === 'arith' && calcArithResult) {
                      onInsert(calcArithResult.markdownSnippet);
                    } else if (calcMode === 'equation' && calcEquationResult) {
                      onInsert(`\n$$${calcEquationResult.solutionsLatex}$$\n`);
                    } else if (calcMode === 'matrix' && calcMatrixResult) {
                      onInsert(`\n$$A = ${calcMatrixResult.matrixALatex}${calcMatrixResult.inverseLatex ? ` \\implies A^{-1} = ${calcMatrixResult.inverseLatex}` : ''}$$\n`);
                    } else if (calcMode === 'advanced' && calcAdvancedResult) {
                      onInsert(
                        calcAdvancedResult.markdownTable
                          ? `\n${calcAdvancedResult.markdownTable}\n`
                          : `\n$$${calcAdvancedResult.resultLatex}$$\n`,
                      );
                    } else if (calcMode === 'study' && calcFullStudyResult) {
                      onInsert(calcFullStudyResult.markdownSnippet);
                    }
                    onClose();
                  }}
                  className="px-3.5 py-1.5 rounded-lg border font-semibold cursor-pointer hover:opacity-90"
                  style={{ borderColor: theme.accent, color: theme.accent }}
                >
                  Insérer le résultat seul
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (scienceTool === 'plot') {
                    onInsert(`\n\`\`\`plot\n${plotDraft.trim()}\n\`\`\`\n`);
                  } else if (scienceTool === 'plot3d') {
                    onInsert(`\n\`\`\`plot3d\n${plot3dDraft.trim()}\n\`\`\`\n`);
                  } else if (scienceTool === 'chart') {
                    onInsert(`\n\`\`\`chart\n${chartDraft.trim()}\n\`\`\`\n`);
                  } else if (scienceTool === 'variation') {
                    onInsert(`\n\`\`\`variation\nx: ${varXDraft.trim()}\nf'(x): ${varSignDraft.trim()}\nf(x): ${varFxDraft.trim()}\n\`\`\`\n`);
                  } else if (scienceTool === 'calculus') {
                    const snippet =
                      calcMode === 'limit'
                        ? calcLimitResult?.markdownSnippet
                        : calcMode === 'derivative'
                          ? calcDerivativeResult?.markdownSnippet
                          : calcMode === 'integral'
                            ? calcIntegralResult?.markdownSnippet
                            : calcMode === 'continuity'
                              ? calcContinuityResult?.markdownSnippet
                              : calcMode === 'complex'
                                ? calcComplexResult?.markdownSnippet
                                : calcMode === 'sequence'
                                  ? calcSequenceResult?.markdownSnippet
                                  : calcMode === 'ode'
                                    ? calcOdeResult?.markdownSnippet
                                    : calcMode === 'proba'
                                      ? calcProbaResult?.markdownSnippet
                                      : calcMode === 'arith'
                                        ? calcArithResult?.markdownSnippet
                                        : calcMode === 'equation'
                                      ? calcEquationResult?.markdownSnippet
                                      : calcMode === 'matrix'
                                        ? calcMatrixResult?.markdownSnippet
                                        : calcMode === 'advanced'
                                          ? calcAdvancedResult?.markdownSnippet
                                          : calcFullStudyResult?.markdownSnippet;
                    if (!snippet) return;
                    onInsert(snippet);
                  } else if (scienceTool === 'chem') {
                    try {
                      if (chemSubTab === 'molar') {
                        onInsert(`\n$$${computeMolarMass(chemMolarFormula).latex}$$\n`);
                      } else if (chemSubTab === 'ph') {
                        const out = solveChemistryEquilibrium({
                          mode: chemPhMode,
                          concA: parseFloat(chemConcA.replace(',', '.')) || 0.1,
                          concB: parseFloat(chemConcB.replace(',', '.')) || 0.1,
                          pka: parseFloat(chemPka.replace(',', '.')) || 4.75,
                          e0: parseFloat(chemE0.replace(',', '.')) || 0.77,
                          nElectrons: parseFloat(chemNElec) || 1,
                          qRatio: parseFloat(chemQRatio.replace(',', '.')) || 1,
                        });
                        onInsert(`\n$$${out.formulaLatex}$$\n`);
                      } else if (chemSubTab === 'balance') {
                        onInsert(`\n${balanceChemicalEquation(chemEqInput).ceLatex}\n`);
                      } else {
                        onInsert(`\n$$\\ce{${chemDraft.trim()}}$$\n`);
                      }
                    } catch {
                      onInsert(`\n$$\\ce{${chemDraft.trim()}}$$\n`);
                    }
                  } else if (scienceTool === 'circuit') {
                    if (archSubTab === 'binary') {
                      onInsert(`\n${archBinResult.markdown}\n`);
                    } else if (archSubTab === 'kmap') {
                      onInsert(`\n${archKmapResult.markdown}\n`);
                    } else if (archSubTab === 'pipeline') {
                      onInsert(`\n${archPipelineResult.markdown}\n`);
                    } else if (archSubTab === 'cache') {
                      onInsert(`\n${archCacheResult.markdown}\n`);
                    } else {
                      onInsert(`\n\`\`\`circuit\n${circuitDraft.trim()}\n\`\`\`\n`);
                    }
                  } else {
                    onInsert(`\n\`\`\`circuit\n${circuitDraft.trim()}\n\`\`\`\n`);
                  }
                  onClose();
                }}
                className="px-4 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ background: theme.accent }}
              >
                <Check className="w-3.5 h-3.5" />{' '}
                {scienceTool === 'variation'
                  ? 'Insérer le tableau'
                  : scienceTool === 'calculus'
                    ? 'Insérer la résolution complète (avec étapes)'
                    : 'Insérer dans la note'}
              </button>
            </div>
          </>
        ) : editorMode === 'free' ? (
          <>
            <LatexFreeFormulaEditor
              theme={theme}
              value={freeTex}
              onChange={setFreeTex}
              onSaveCustomFormula={saveCustomFormula}
            />
            <div
              className="px-4 py-3 border-t flex flex-wrap items-center justify-end gap-2 shrink-0"
              style={{ borderColor: theme.border, background: theme.cardBg }}
            >
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: theme.border }}
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={!freeTex.trim()}
                onClick={() => {
                  onInsert(`$${freeTex.trim()}$`);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer disabled:opacity-40"
                style={{ borderColor: theme.accent, color: theme.accent }}
              >
                Insérer dans la ligne
              </button>
              <button
                type="button"
                disabled={!freeTex.trim()}
                onClick={() => {
                  onInsert(`\n$$\n${freeTex.trim()}\n$$\n`);
                  onClose();
                }}
                className="px-4 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                style={{ background: theme.accent }}
              >
                <Check className="w-3.5 h-3.5" /> Insérer la formule centrée
              </button>
            </div>
          </>
        ) : (
        <>

        {/* Category Pills */}
        <div
          className="px-4 py-2 border-b flex flex-wrap gap-1.5 shrink-0"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className="px-2.5 py-1 rounded-lg border font-medium cursor-pointer"
              style={{
                background: category === c ? theme.accentSoft : theme.cardBg,
                borderColor: category === c ? theme.accent : theme.border,
                color: category === c ? theme.accent : theme.muted,
              }}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Split Library + Visual Field Customizer & Equation Combiner */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left Visual Gallery */}
          <div
            className="w-[48%] border-r overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start"
            style={{ background: theme.listBg, borderColor: theme.border }}
          >
            {filteredTemplates.map((tpl) => {
              const isSelected = tpl.id === activeTpl.id;
              const previewTex = tpl.buildTex(
                Object.fromEntries(tpl.fields.map((f) => [f.key, f.defaultValue])),
              );
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => selectTemplate(tpl)}
                  className="p-2.5 rounded-xl border text-left cursor-pointer hover:opacity-95 flex flex-col justify-between"
                  style={{
                    background: isSelected ? theme.accentSoft : theme.cardBg,
                    borderColor: isSelected ? theme.accent : theme.border,
                  }}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-bold truncate" style={{ color: theme.heading }}>
                      {tpl.id.startsWith('custom-') ? `⭐ ${tpl.name}` : tpl.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-[9px] px-1.5 py-0.5 rounded opacity-75" style={{ background: theme.appBg }}>
                        {tpl.id.startsWith('custom-') ? 'Perso' : tpl.category.split(' ')[0]}
                      </span>
                      {tpl.id.startsWith('custom-') && (
                        <span
                          role="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteCustomFormula(tpl.id);
                          }}
                          className="text-rose-400 hover:opacity-80 px-1"
                          title="Supprimer cette formule personnalisée"
                        >
                          ×
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="pointer-events-none scale-90 origin-left -my-2">
                    <MathBlockView tex={previewTex} theme={theme} />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Customizer + Combiner */}
          <div className="w-[52%] flex flex-col min-h-0" style={{ background: theme.editorBg }}>
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {/* Live Final Preview (Single or Combined!) */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider mb-1 flex items-center justify-between" style={{ color: theme.muted }}>
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                    {composedParts.length > 0
                      ? `Équation combinée (${composedParts.length} blocs)`
                      : `Aperçu — ${activeTpl.name}`}
                  </span>
                  {composedParts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setComposedParts([]);
                        setWrapAsSystem(false);
                      }}
                      className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Réinitialiser l’assemblage
                    </button>
                  )}
                </div>
                <MathBlockView tex={combinedTex} theme={theme} />
              </div>

              {/* Composed Equation Chain / System Panel */}
              {composedParts.length > 0 && (
                <div className="p-3 rounded-xl border space-y-2" style={{ background: theme.cardBg, borderColor: theme.accent }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold flex items-center gap-1.5" style={{ color: theme.heading }}>
                      <Layers className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                      Blocs assemblés (égalités / système)
                    </span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={wrapAsSystem}
                        onChange={(e) => setWrapAsSystem(e.target.checked)}
                        className="accent-rose-500"
                      />
                      Présenter en système {'{'} ...
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {composedParts.map((part, idx) => (
                      <React.Fragment key={part.id}>
                        <div
                          className="flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px]"
                          style={{ background: theme.appBg, borderColor: theme.border }}
                        >
                          <button type="button" onClick={() => movePart(idx, -1)} className="opacity-60 hover:opacity-100 cursor-pointer">
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <span className="font-semibold" style={{ color: theme.heading }}>
                            {part.label}
                          </span>
                          <button type="button" onClick={() => movePart(idx, 1)} className="opacity-60 hover:opacity-100 cursor-pointer">
                            <ArrowRight className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setComposedParts((p) => p.filter((x) => x.id !== part.id))}
                            className="text-rose-400 hover:opacity-80 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>

                        {idx < composedParts.length - 1 && !wrapAsSystem && (
                          <select
                            value={part.connectorAfter}
                            onChange={(e) => {
                              const val = e.target.value;
                              setComposedParts((prev) =>
                                prev.map((x) => (x.id === part.id ? { ...x, connectorAfter: val } : x)),
                              );
                            }}
                            className="px-1.5 py-1 rounded border text-xs font-bold outline-none cursor-pointer"
                            style={{ background: theme.appBg, borderColor: theme.accent, color: theme.accent }}
                          >
                            {CONNECTORS.map((c) => (
                              <option key={c.id} value={c.tex}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {/* Simple Fields for Currently Selected Block */}
              <div className="space-y-2 p-3 rounded-xl border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold" style={{ color: theme.heading }}>
                    Valeurs de « {activeTpl.name} » :
                  </span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={nextConnector}
                      onChange={(e) => setNextConnector(e.target.value)}
                      className="px-1.5 py-1 rounded border text-[11px] outline-none"
                      style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                      title="Lien vers le bloc suivant"
                    >
                      {CONNECTORS.map((c) => (
                        <option key={c.id} value={c.tex}>
                          Lien : {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addCurrentBlockToChain}
                      className="px-2.5 py-1 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                      style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
                      title="Empiler cette formule dans l'équation composée pour combiner plusieurs égalités"
                    >
                      <Plus className="w-3.5 h-3.5" /> Combiner ce bloc
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeTpl.fields.map((f) => (
                    <label key={f.key} className="space-y-1">
                      <span className="text-[11px] block" style={{ color: theme.muted }}>
                        {f.label}
                      </span>
                      <input
                        type="text"
                        value={activeFields[f.key] ?? ''}
                        onFocus={() => setActiveFieldKey(f.key)}
                        onChange={(e) => updateField(f.key, e.target.value)}
                        placeholder={f.placeholder ?? f.defaultValue}
                        className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                        style={{
                          borderColor: activeFieldKey === f.key ? theme.accent : theme.border,
                          color: theme.heading,
                        }}
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Quick Fraction Builder & Visual Symbol Palette */}
              <div className="p-3 rounded-xl border space-y-2.5" style={{ background: theme.cardBg, borderColor: theme.border }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[11px]" style={{ color: theme.muted }}>
                    Insérer une fraction dans la case active :
                  </span>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={quickFracNum}
                      onChange={(e) => setQuickFracNum(e.target.value)}
                      className="w-10 px-1.5 py-0.5 rounded border bg-transparent text-center outline-none"
                      style={{ borderColor: theme.border }}
                    />
                    <span>/</span>
                    <input
                      type="text"
                      value={quickFracDen}
                      onChange={(e) => setQuickFracDen(e.target.value)}
                      className="w-10 px-1.5 py-0.5 rounded border bg-transparent text-center outline-none"
                      style={{ borderColor: theme.border }}
                    />
                    <button
                      type="button"
                      onClick={() => appendToActiveField(`\\frac{${quickFracNum || 'a'}}{${quickFracDen || 'b'}}`)}
                      className="px-2 py-0.5 rounded text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                      style={{ background: theme.accent }}
                    >
                      <Plus className="w-3 h-3" /> Fraction
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] mb-1.5" style={{ color: theme.muted }}>
                    Symboles & ensembles en 1 clic (ajoute dans la case sélectionnée) :
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {QUICK_SYMBOLS.map((sym) => (
                      <button
                        key={sym.display}
                        type="button"
                        onClick={() => appendToActiveField(sym.tex)}
                        title={sym.title}
                        className="px-2 py-1 rounded border text-xs font-serif hover:opacity-85 cursor-pointer"
                        style={{ background: theme.appBg, borderColor: theme.border, color: theme.heading }}
                      >
                        {sym.display}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Optional Collapsible Raw LaTeX */}
              <details className="text-[11px]" style={{ color: theme.muted }}>
                <summary className="cursor-pointer hover:opacity-85">
                  Avancé : voir ou retoucher la syntaxe générée (facultatif)
                </summary>
                <textarea
                  value={singleTex}
                  onChange={(e) => setManualOverrideTex(e.target.value)}
                  rows={2}
                  className="w-full mt-2 p-2 rounded-lg border font-mono text-xs bg-transparent outline-none"
                  style={{ borderColor: theme.border, color: theme.text }}
                />
              </details>
            </div>

            {/* Footer Insert Actions */}
            <div
              className="px-4 py-3 border-t flex flex-wrap items-center justify-end gap-2 shrink-0"
              style={{ borderColor: theme.border, background: theme.cardBg }}
            >
              <button
                type="button"
                onClick={() => {
                  setFreeTex(combinedTex);
                  setEditorMode('free');
                }}
                className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer mr-auto inline-flex items-center gap-1.5"
                style={{ borderColor: theme.border, color: theme.text }}
              >
                <Pencil className="w-3.5 h-3.5" style={{ color: theme.accent }} /> Modifier dans l’Éditeur Libre
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: theme.border }}
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onInsert(`$${combinedTex.trim()}$`);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
                style={{ borderColor: theme.accent, color: theme.accent }}
              >
                Insérer dans la ligne
              </button>
              <button
                type="button"
                onClick={() => {
                  onInsert(`\n$$\n${combinedTex.trim()}\n$$\n`);
                  onClose();
                }}
                className="px-4 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ background: theme.accent }}
              >
                <Check className="w-3.5 h-3.5" /> Insérer la formule centrée
              </button>
            </div>
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
};
