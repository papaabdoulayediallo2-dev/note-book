import React, { useMemo, useState } from 'react';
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
import { LatexFreeFormulaEditor } from './LatexFreeFormulaEditor';
import { MathBlockView } from './MathMermaidRenderer';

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

const CUSTOM_FORMULAS_STORAGE_KEY = 'cryptinel_custom_math_formulas_v1';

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
  onInsert: (markdownSnippet: string) => void;
  onClose: () => void;
}

export const MathFormulaBuilderModal: React.FC<MathFormulaBuilderModalProps> = ({
  theme,
  onInsert,
  onClose,
}) => {
  const [editorMode, setEditorMode] = useState<'library' | 'free'>('library');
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

        {editorMode === 'free' ? (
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
