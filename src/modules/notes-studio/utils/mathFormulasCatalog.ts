export interface MathTemplateField {
  key: string;
  label: string;
  defaultValue: string;
  placeholder?: string;
}

export type MathCategory =
  | 'Base & Fractions'
  | 'Analyse & Calcul'
  | 'Algèbre & Matrices'
  | 'Géométrie & Trigo'
  | 'Stats & Probas'
  | 'Physique & Chimie'
  | 'Finance & Info'
  | 'Supérieur (Prépa / Fac)';

export interface VisualMathTemplate {
  id: string;
  name: string;
  category: MathCategory;
  fields: MathTemplateField[];
  buildTex: (v: Record<string, string>) => string;
}

export const SUPERIEUR_MATH_FORMULAS: VisualMathTemplate[] = [
  {
    id: 'sup-fourier-transform',
    name: 'Transformée de Fourier',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'fn', label: 'Fonction', defaultValue: 'f(t)' },
      { key: 'freq', label: 'Fréquence', defaultValue: '\\xi' },
    ],
    buildTex: (v) =>
      `\\hat{f}(${v.freq || '\\xi'}) = \\int_{-\\infty}^{+\\infty} ${v.fn || 'f(t)'} e^{-2\\pi i ${v.freq || '\\xi'} t}\\,dt`,
  },
  {
    id: 'sup-laplace',
    name: 'Transformée de Laplace',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'fn', label: 'Signal f(t)', defaultValue: 'f(t)' },
      { key: 'var', label: 'Variable s ou p', defaultValue: 's' },
    ],
    buildTex: (v) =>
      `\\mathcal{L}\\{f\\}(${v.var || 's'}) = \\int_{0}^{+\\infty} ${v.fn || 'f(t)'} e^{-${v.var || 's'}t}\\,dt`,
  },
  {
    id: 'sup-fourier-series',
    name: 'Série de Fourier trigonométrique',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'a0', label: 'Terme constant', defaultValue: 'a_0' },
      { key: 'an', label: 'Coeff cos (aₙ)', defaultValue: 'a_n' },
      { key: 'bn', label: 'Coeff sin (bₙ)', defaultValue: 'b_n' },
      { key: 'w', label: 'Pulsation ω', defaultValue: '\\omega' },
    ],
    buildTex: (v) =>
      `f(t) = ${v.a0 || 'a_0'} + \\sum_{n=1}^{+\\infty} \\left(${v.an || 'a_n'} \\cos(n${v.w || '\\omega'} t) + ${v.bn || 'b_n'} \\sin(n${v.w || '\\omega'} t)\\right)`,
  },
  {
    id: 'sup-taylor-young',
    name: 'Développement de Taylor-Young',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'fn', label: 'Fonction f', defaultValue: 'f' },
      { key: 'pt', label: 'Point a', defaultValue: 'a' },
      { key: 'ord', label: 'Ordre n', defaultValue: 'n' },
    ],
    buildTex: (v) =>
      `${v.fn || 'f'}(x) = \\sum_{k=0}^{${v.ord || 'n'}} \\frac{${v.fn || 'f'}^{(k)}(${v.pt || 'a'})}{k!}(x-${v.pt || 'a'})^k + o((x-${v.pt || 'a'})^{${v.ord || 'n'}})`,
  },
  {
    id: 'sup-ipp',
    name: 'Intégration par parties (IPP)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'a', label: 'Borne a', defaultValue: 'a' },
      { key: 'b', label: 'Borne b', defaultValue: 'b' },
      { key: 'u', label: 'Fonction u', defaultValue: 'u(t)' },
      { key: 'v', label: 'Fonction v', defaultValue: 'v(t)' },
    ],
    buildTex: (v) =>
      `\\int_{${v.a || 'a'}}^{${v.b || 'b'}} u'(t)v(t)\\,dt = \\left[${v.u || 'u(t)'}${v.v || 'v(t)'}\\right]_{${v.a || 'a'}}^{${v.b || 'b'}} - \\int_{${v.a || 'a'}}^{${v.b || 'b'}} u(t)v'(t)\\,dt`,
  },
  {
    id: 'sup-cauchy-schwarz',
    name: 'Inégalité de Cauchy-Schwarz',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'x', label: 'Vecteur / Fonction x', defaultValue: 'x' },
      { key: 'y', label: 'Vecteur / Fonction y', defaultValue: 'y' },
    ],
    buildTex: (v) =>
      `|\\langle ${v.x || 'x'}, ${v.y || 'y'} \\rangle| \\le \\|${v.x || 'x'}\\| \\cdot \\|${v.y || 'y'}\\|`,
  },
  {
    id: 'sup-norm-lp',
    name: 'Norme Lᵖ (Espaces fonctionnels)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'f', label: 'Fonction f', defaultValue: 'f' },
      { key: 'p', label: 'Exposant p', defaultValue: 'p' },
      { key: 'dom', label: 'Domaine', defaultValue: '\\Omega' },
    ],
    buildTex: (v) =>
      `\\|${v.f || 'f'}\\|_{${v.p || 'p'}} = \\left(\\int_{${v.dom || '\\Omega'}} |${v.f || 'f'}(x)|^{${v.p || 'p'}}\\,d\\mu(x)\\right)^{\\frac{1}{${v.p || 'p'}}}`,
  },
  {
    id: 'sup-convolution',
    name: 'Produit de convolution',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'f', label: 'f', defaultValue: 'f' },
      { key: 'g', label: 'g', defaultValue: 'g' },
    ],
    buildTex: (v) =>
      `(${v.f || 'f'} * ${v.g || 'g'})(t) = \\int_{-\\infty}^{+\\infty} ${v.f || 'f'}(\\tau)${v.g || 'g'}(t-\\tau)\\,d\\tau`,
  },
  {
    id: 'sup-stokes',
    name: 'Théorème de Stokes (Rotationnel)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'F', label: 'Champ vectoriel F', defaultValue: 'F' },
      { key: 'S', label: 'Surface Σ', defaultValue: '\\Sigma' },
    ],
    buildTex: (v) =>
      `\\iint_{${v.S || '\\Sigma'}} (\\nabla \\times \\vec{${v.F || 'F'}}) \\cdot d\\vec{S} = \\oint_{\\partial ${v.S || '\\Sigma'}} \\vec{${v.F || 'F'}} \\cdot d\\vec{\\ell}`,
  },
  {
    id: 'sup-green-ostrogradski',
    name: 'Théorème de Green-Ostrogradski',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'F', label: 'Champ vectoriel F', defaultValue: 'F' },
      { key: 'V', label: 'Volume V', defaultValue: 'V' },
    ],
    buildTex: (v) =>
      `\\iiint_{${v.V || 'V'}} (\\nabla \\cdot \\vec{${v.F || 'F'}})\\,dV = \\oiint_{\\partial ${v.V || 'V'}} \\vec{${v.F || 'F'}} \\cdot d\\vec{S}`,
  },
  {
    id: 'sup-eigenvalue',
    name: 'Valeurs & Vecteurs propres',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'A', label: 'Matrice A', defaultValue: 'A' },
      { key: 'v', label: 'Vecteur v', defaultValue: 'v' },
      { key: 'lam', label: 'Valeur propre λ', defaultValue: '\\lambda' },
    ],
    buildTex: (v) =>
      `${v.A || 'A'}\\vec{${v.v || 'v'}} = ${v.lam || '\\lambda'}\\vec{${v.v || 'v'}}, \\quad \\det(${v.A || 'A'} - ${v.lam || '\\lambda'} I_n) = 0`,
  },
  {
    id: 'sup-diagonalization',
    name: 'Diagonalisation A = P D P⁻¹',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'A', label: 'Matrice A', defaultValue: 'A' },
      { key: 'k', label: 'Puissance k', defaultValue: 'k' },
    ],
    buildTex: (v) =>
      `${v.A || 'A'} = P D P^{-1} \\implies ${v.A || 'A'}^{${v.k || 'k'}} = P D^{${v.k || 'k'}} P^{-1}`,
  },
  {
    id: 'sup-euler-complex',
    name: 'Forme exponentielle (Euler)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'r', label: 'Module r', defaultValue: 'r' },
      { key: 'th', label: 'Argument θ', defaultValue: '\\theta' },
    ],
    buildTex: (v) =>
      `z = ${v.r || 'r'} e^{i${v.th || '\\theta'}} = ${v.r || 'r'}(\\cos(${v.th || '\\theta'}) + i\\sin(${v.th || '\\theta'}))`,
  },
  {
    id: 'sup-edo-2nd',
    name: 'Équation différentielle ordre 2',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'p', label: 'Coeff p(x)', defaultValue: 'a' },
      { key: 'q', label: 'Coeff q(x)', defaultValue: 'b' },
      { key: 'g', label: 'Second membre', defaultValue: 'g(x)' },
    ],
    buildTex: (v) =>
      `y'' + ${v.p || 'a'} y' + ${v.q || 'b'} y = ${v.g || 'g(x)'}`,
  },
  {
    id: 'sup-gaussian-pdf',
    name: 'Loi Normale / Gaussienne 𝒩(μ, σ²)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'mu', label: 'Moyenne μ', defaultValue: '\\mu' },
      { key: 'sig', label: 'Écart-type σ', defaultValue: '\\sigma' },
    ],
    buildTex: (v) =>
      `f(x) = \\frac{1}{${v.sig || '\\sigma'}\\sqrt{2\\pi}} \\exp\\left(-\\frac{(x-${v.mu || '\\mu'})^2}{2${v.sig || '\\sigma'}^2}\\right)`,
  },
  {
    id: 'sup-stirling',
    name: 'Formule de Stirling (n!)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [{ key: 'n', label: 'Variable n', defaultValue: 'n' }],
    buildTex: (v) =>
      `${v.n || 'n'}! \\sim \\sqrt{2\\pi ${v.n || 'n'}} \\left(\\frac{${v.n || 'n'}}{e}\\right)^{${v.n || 'n'}}`,
  },
  {
    id: 'sup-bayes-total',
    name: 'Bayes généralisé (Prob. totales)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'A', label: 'Hypothèse Aᵢ', defaultValue: 'A_i' },
      { key: 'B', label: 'Événement B', defaultValue: 'B' },
    ],
    buildTex: (v) =>
      `P(${v.A || 'A_i'} \\mid ${v.B || 'B'}) = \\frac{P(${v.B || 'B'} \\mid ${v.A || 'A_i'}) P(${v.A || 'A_i'})}{\\sum_{j=1}^n P(${v.B || 'B'} \\mid A_j) P(A_j)}`,
  },
  {
    id: 'sup-schrodinger',
    name: 'Équation de Schrödinger (Quantique)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'psi', label: 'Fonction d’onde Ψ', defaultValue: '\\Psi' },
      { key: 'H', label: 'Hamiltonien H', defaultValue: 'H' },
    ],
    buildTex: (v) =>
      `i\\hbar \\frac{\\partial ${v.psi || '\\Psi'}}{\\partial t} = \\hat{${v.H || 'H'}} ${v.psi || '\\Psi'}`,
  },
  {
    id: 'sup-dirac-braket',
    name: 'Notation Bra-Ket de Dirac (Qubit)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'a', label: 'Amplitude α', defaultValue: '\\alpha' },
      { key: 'b', label: 'Amplitude β', defaultValue: '\\beta' },
    ],
    buildTex: (v) =>
      `|\\psi\\rangle = ${v.a || '\\alpha'}|0\\rangle + ${v.b || '\\beta'}|1\\rangle, \\quad \\langle \\phi | \\psi \\rangle`,
  },
  {
    id: 'sup-maxwell',
    name: 'Équations de Maxwell (Gauss & Faraday)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'E', label: 'Champ électrique E', defaultValue: 'E' },
      { key: 'B', label: 'Champ magnétique B', defaultValue: 'B' },
    ],
    buildTex: (v) =>
      `\\nabla \\cdot \\vec{${v.E || 'E'}} = \\frac{\\rho}{\\varepsilon_0}, \\quad \\nabla \\times \\vec{${v.E || 'E'}} = -\\frac{\\partial \\vec{${v.B || 'B'}}}{\\partial t}`,
  },
  {
    id: 'sup-navier-stokes',
    name: 'Navier-Stokes (Mécanique fluides)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'rho', label: 'Masse volumique ρ', defaultValue: '\\rho' },
      { key: 'mu', label: 'Viscosité μ', defaultValue: '\\mu' },
    ],
    buildTex: (v) =>
      `${v.rho || '\\rho'}\\left(\\frac{\\partial \\vec{v}}{\\partial t} + (\\vec{v}\\cdot\\nabla)\\vec{v}\\right) = -\\nabla p + ${v.mu || '\\mu'}\\nabla^2 \\vec{v} + \\vec{f}`,
  },
  {
    id: 'sup-heat-eq',
    name: 'Équation de la Chaleur / Diffusion',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'u', label: 'Température u', defaultValue: 'u' },
      { key: 'a', label: 'Diffusivité α', defaultValue: '\\alpha' },
    ],
    buildTex: (v) =>
      `\\frac{\\partial ${v.u || 'u'}}{\\partial t} = ${v.a || '\\alpha'} \\Delta ${v.u || 'u'}`,
  },
  {
    id: 'sup-einstein-tensor',
    name: 'Équation d’Einstein (Relativité Gén.)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [{ key: 'lam', label: 'Constante cosmologique Λ', defaultValue: '\\Lambda' }],
    buildTex: (v) =>
      `G_{\\mu\\nu} + ${v.lam || '\\Lambda'} g_{\\mu\\nu} = \\frac{8\\pi G}{c^4} T_{\\mu\\nu}`,
  },
  {
    id: 'sup-boltzmann',
    name: 'Entropie statistique de Boltzmann',
    category: 'Supérieur (Prépa / Fac)',
    fields: [{ key: 'om', label: 'Micro-états Ω', defaultValue: '\\Omega' }],
    buildTex: (v) => `S = k_B \\ln ${v.om || '\\Omega'}`,
  },
  {
    id: 'sup-gradient-descent',
    name: 'Descente de Gradient (Machine Learning)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'th', label: 'Paramètres θ', defaultValue: '\\theta' },
      { key: 'lr', label: 'Learning rate η', defaultValue: '\\eta' },
    ],
    buildTex: (v) =>
      `${v.th || '\\theta'}_{t+1} = ${v.th || '\\theta'}_t - ${v.lr || '\\eta'} \\nabla_{${v.th || '\\theta'}} \\mathcal{L}(${v.th || '\\theta'}_t)`,
  },
  {
    id: 'sup-attention',
    name: 'Attention Transformer (LLM / IA)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [{ key: 'dk', label: 'Dimension dₖ', defaultValue: 'd_k' }],
    buildTex: (v) =>
      `\\text{Attention}(Q,K,V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{${v.dk || 'd_k'}}}\\right)V`,
  },
  {
    id: 'sup-kl-div',
    name: 'Divergence de Kullback-Leibler',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'P', label: 'Distribution P', defaultValue: 'P' },
      { key: 'Q', label: 'Distribution Q', defaultValue: 'Q' },
    ],
    buildTex: (v) =>
      `D_{KL}(${v.P || 'P'} \\parallel ${v.Q || 'Q'}) = \\sum_{x} ${v.P || 'P'}(x) \\ln\\left(\\frac{${v.P || 'P'}(x)}{${v.Q || 'Q'}(x)}\\right)`,
  },
  {
    id: 'sup-black-scholes',
    name: 'EDP Black-Scholes (Finance Quant)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'sig', label: 'Volatilité σ', defaultValue: '\\sigma' },
      { key: 'r', label: 'Taux sans risque r', defaultValue: 'r' },
    ],
    buildTex: (v) =>
      `\\frac{\\partial V}{\\partial t} + \\frac{1}{2}${v.sig || '\\sigma'}^2 S^2 \\frac{\\partial^2 V}{\\partial S^2} + ${v.r || 'r'} S \\frac{\\partial V}{\\partial S} - ${v.r || 'r'} V = 0`,
  },
  {
    id: 'sup-parseval',
    name: 'Égalité de Parseval (Fourier)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [{ key: 'f', label: 'Signal f', defaultValue: 'f' }],
    buildTex: (v) =>
      `\\int_{-\\infty}^{+\\infty} |${v.f || 'f'}(t)|^2\\,dt = \\int_{-\\infty}^{+\\infty} |\\hat{${v.f || 'f'}}(\\xi)|^2\\,d\\xi`,
  },
  {
    id: 'sup-cauchy-integral',
    name: 'Formule intégrale de Cauchy (ℂ)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'f', label: 'Fonction holomorphe f', defaultValue: 'f' },
      { key: 'z0', label: 'Point z₀', defaultValue: 'z_0' },
    ],
    buildTex: (v) =>
      `${v.f || 'f'}(${v.z0 || 'z_0'}) = \\frac{1}{2\\pi i} \\oint_{\\gamma} \\frac{${v.f || 'f'}(z)}{z - ${v.z0 || 'z_0'}}\\,dz`,
  },
  {
    id: 'sup-cayley-hamilton',
    name: 'Théorème du rang (Algèbre lin.)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'f', label: 'Application u', defaultValue: 'u' },
      { key: 'E', label: 'Espace E', defaultValue: 'E' },
    ],
    buildTex: (v) =>
      `\\dim(${v.E || 'E'}) = \\dim(\\ker ${v.f || 'u'}) + \\text{rg}(${v.f || 'u'})`,
  },
  {
    id: 'sup-dalembert-wave',
    name: 'Équation des ondes (d’Alembert)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'u', label: 'Champ u', defaultValue: 'u' },
      { key: 'c', label: 'Célérité c', defaultValue: 'c' },
    ],
    buildTex: (v) =>
      `\\frac{\\partial^2 ${v.u || 'u'}}{\\partial t^2} - ${v.c || 'c'}^2 \\Delta ${v.u || 'u'} = 0`,
  },
  {
    id: 'sup-gibbs-free-energy',
    name: 'Enthalpie libre de Gibbs (ΔG)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'H', label: 'Enthalpie ΔH', defaultValue: '\\Delta H' },
      { key: 'T', label: 'Température T', defaultValue: 'T' },
      { key: 'S', label: 'Entropie ΔS', defaultValue: '\\Delta S' },
    ],
    buildTex: (v) =>
      `\\Delta G = ${v.H || '\\Delta H'} - ${v.T || 'T'}${v.S || '\\Delta S'}`,
  },
  {
    id: 'sup-z-transform',
    name: 'Transformée en Z (Traitement signal)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'x', label: 'Suite x[n]', defaultValue: 'x_n' },
      { key: 'z', label: 'Variable z', defaultValue: 'z' },
    ],
    buildTex: (v) =>
      `X(${v.z || 'z'}) = \\sum_{n=-\\infty}^{+\\infty} ${v.x || 'x_n'} ${v.z || 'z'}^{-n}`,
  },
  {
    id: 'sup-gram-schmidt',
    name: 'Orthonormalisation (Gram-Schmidt)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [
      { key: 'v', label: 'Vecteur vₖ', defaultValue: 'v_k' },
      { key: 'e', label: 'Base eⱼ', defaultValue: 'e_j' },
    ],
    buildTex: (v) =>
      `u_k = ${v.v || 'v_k'} - \\sum_{j=1}^{k-1} \\langle ${v.v || 'v_k'}, ${v.e || 'e_j'} \\rangle ${v.e || 'e_j'}`,
  },
  {
    id: 'sup-euler-gamma',
    name: 'Fonction Gamma d’Euler Γ(z)',
    category: 'Supérieur (Prépa / Fac)',
    fields: [{ key: 'z', label: 'Argument z', defaultValue: 'z' }],
    buildTex: (v) =>
      `\\Gamma(${v.z || 'z'}) = \\int_{0}^{+\\infty} t^{${v.z || 'z'}-1} e^{-t}\\,dt`,
  },
];

export const EXTRA_MATH_FORMULAS: VisualMathTemplate[] = [
  // ── Base & Fractions ───────────────────────────────────────────────────────
  {
    id: 'ext-cubic-id',
    name: 'Identité cubique (a + b)³',
    category: 'Base & Fractions',
    fields: [
      { key: 'a', label: 'a', defaultValue: 'a' },
      { key: 'b', label: 'b', defaultValue: 'b' },
    ],
    buildTex: (v) =>
      `(${v.a || 'a'} + ${v.b || 'b'})^3 = ${v.a || 'a'}^3 + 3${v.a || 'a'}^2${v.b || 'b'} + 3${v.a || 'a'}${v.b || 'b'}^2 + ${v.b || 'b'}^3`,
  },
  {
    id: 'ext-diff-squares',
    name: 'Identité remarquable a² - b²',
    category: 'Base & Fractions',
    fields: [
      { key: 'a', label: 'a', defaultValue: 'a' },
      { key: 'b', label: 'b', defaultValue: 'b' },
    ],
    buildTex: (v) =>
      `${v.a || 'a'}^2 - ${v.b || 'b'}^2 = (${v.a || 'a'} - ${v.b || 'b'})(${v.a || 'a'} + ${v.b || 'b'})`,
  },
  {
    id: 'ext-floor-ceil',
    name: 'Encadrement Partie entière ⌊x⌋',
    category: 'Base & Fractions',
    fields: [{ key: 'x', label: 'Réel x', defaultValue: 'x' }],
    buildTex: (v) =>
      `\\lfloor ${v.x || 'x'} \\rfloor \\le ${v.x || 'x'} < \\lfloor ${v.x || 'x'} \\rfloor + 1`,
  },
  {
    id: 'ext-congruence',
    name: 'Congruence modulo a ≡ b (mod n)',
    category: 'Base & Fractions',
    fields: [
      { key: 'a', label: 'a', defaultValue: 'a' },
      { key: 'b', label: 'b', defaultValue: 'b' },
      { key: 'n', label: 'Modulo n', defaultValue: 'n' },
    ],
    buildTex: (v) => `${v.a || 'a'} \\equiv ${v.b || 'b'} \\pmod{${v.n || 'n'}}`,
  },
  {
    id: 'ext-percent-inv',
    name: 'Retrouver prix initial après +t%',
    category: 'Base & Fractions',
    fields: [
      { key: 'pf', label: 'Valeur finale', defaultValue: '120' },
      { key: 't', label: 'Taux t (%)', defaultValue: '20' },
    ],
    buildTex: (v) =>
      `V_{\\text{init}} = \\frac{${v.pf || 'V_f'}}{1 + \\frac{${v.t || 't'}}{100}}`,
  },

  // ── Analyse & Calcul ───────────────────────────────────────────────────────
  {
    id: 'ext-arith-sum',
    name: 'Somme arithmétique (1 + 2 + … + n)',
    category: 'Analyse & Calcul',
    fields: [{ key: 'n', label: 'Rang n', defaultValue: 'n' }],
    buildTex: (v) =>
      `\\sum_{k=1}^{${v.n || 'n'}} k = \\frac{${v.n || 'n'}(${v.n || 'n'} + 1)}{2}`,
  },
  {
    id: 'ext-geom-sum',
    name: 'Somme géométrique (1 + q + … + qⁿ)',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'q', label: 'Raison q', defaultValue: 'q' },
      { key: 'n', label: 'Puissance max n', defaultValue: 'n' },
    ],
    buildTex: (v) =>
      `\\sum_{k=0}^{${v.n || 'n'}} ${v.q || 'q'}^k = \\frac{1 - ${v.q || 'q'}^{${v.n || 'n'}+1}}{1 - ${v.q || 'q'}}`,
  },
  {
    id: 'ext-deriv-prod',
    name: 'Dérivée d’un produit (uv)’',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'u', label: 'u', defaultValue: 'u' },
      { key: 'v', label: 'v', defaultValue: 'v' },
    ],
    buildTex: (v) =>
      `(${v.u || 'u'}${v.v || 'v'})' = ${v.u || 'u'}'${v.v || 'v'} + ${v.u || 'u'}${v.v || 'v'}'`,
  },
  {
    id: 'ext-deriv-quot',
    name: 'Dérivée d’un quotient (u/v)’',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'u', label: 'u', defaultValue: 'u' },
      { key: 'v', label: 'v', defaultValue: 'v' },
    ],
    buildTex: (v) =>
      `\\left(\\frac{${v.u || 'u'}}{${v.v || 'v'}}\\right)' = \\frac{${v.u || 'u'}'${v.v || 'v'} - ${v.u || 'u'}${v.v || 'v'}'}{${v.v || 'v'}^2}`,
  },
  {
    id: 'ext-deriv-comp',
    name: 'Dérivée composée (f ∘ g)’',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'f', label: 'f', defaultValue: 'f' },
      { key: 'g', label: 'g', defaultValue: 'g' },
    ],
    buildTex: (v) =>
      `(${v.f || 'f'} \\circ ${v.g || 'g'})'(x) = ${v.g || 'g'}'(x) \\cdot ${v.f || 'f'}'(${v.g || 'g'}(x))`,
  },
  {
    id: 'ext-taf',
    name: 'Théorème des accroissements finis',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'f', label: 'Fonction f', defaultValue: 'f' },
      { key: 'a', label: 'a', defaultValue: 'a' },
      { key: 'b', label: 'b', defaultValue: 'b' },
    ],
    buildTex: (v) =>
      `\\exists c \\in ]${v.a || 'a'}, ${v.b || 'b'}[, \\quad ${v.f || 'f'}(${v.b || 'b'}) - ${v.f || 'f'}(${v.a || 'a'}) = ${v.f || 'f'}'(c)(${v.b || 'b'} - ${v.a || 'a'})`,
  },
  {
    id: 'ext-lim-euler',
    name: 'Limite remarquable (1 + x/n)ⁿ = eˣ',
    category: 'Analyse & Calcul',
    fields: [{ key: 'x', label: 'Exposant x', defaultValue: 'x' }],
    buildTex: (v) =>
      `\\lim_{n \\to +\\infty} \\left(1 + \\frac{${v.x || 'x'}}{n}\\right)^n = e^{${v.x || 'x'}}`,
  },
  {
    id: 'ext-lim-sinx',
    name: 'Limite trigonométrique sin(x)/x',
    category: 'Analyse & Calcul',
    fields: [{ key: 'x', label: 'Variable x', defaultValue: 'x' }],
    buildTex: (v) =>
      `\\lim_{${v.x || 'x'} \\to 0} \\frac{\\sin(${v.x || 'x'})}{${v.x || 'x'}} = 1`,
  },
  {
    id: 'ext-triangle-ineq',
    name: 'Inégalité triangulaire |x + y|',
    category: 'Analyse & Calcul',
    fields: [
      { key: 'x', label: 'x', defaultValue: 'x' },
      { key: 'y', label: 'y', defaultValue: 'y' },
    ],
    buildTex: (v) =>
      `||${v.x || 'x'}| - |${v.y || 'y'}|| \\le |${v.x || 'x'} + ${v.y || 'y'}| \\le |${v.x || 'x'}| + |${v.y || 'y'}|`,
  },

  // ── Algèbre & Matrices ─────────────────────────────────────────────────────
  {
    id: 'ext-newton-binom',
    name: 'Binôme de Newton (a + b)ⁿ',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'a', defaultValue: 'a' },
      { key: 'b', label: 'b', defaultValue: 'b' },
      { key: 'n', label: 'Degré n', defaultValue: 'n' },
    ],
    buildTex: (v) =>
      `(${v.a || 'a'} + ${v.b || 'b'})^{${v.n || 'n'}} = \\sum_{k=0}^{${v.n || 'n'}} \\binom{${v.n || 'n'}}{k} ${v.a || 'a'}^{k} ${v.b || 'b'}^{${v.n || 'n'}-k}`,
  },
  {
    id: 'ext-det-2x2',
    name: 'Déterminant matrice 2×2',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'a', defaultValue: 'a' },
      { key: 'b', label: 'b', defaultValue: 'b' },
      { key: 'c', label: 'c', defaultValue: 'c' },
      { key: 'd', label: 'd', defaultValue: 'd' },
    ],
    buildTex: (v) =>
      `\\begin{vmatrix} ${v.a || 'a'} & ${v.b || 'b'} \\\\ ${v.c || 'c'} & ${v.d || 'd'} \\end{vmatrix} = ${v.a || 'a'}${v.d || 'd'} - ${v.b || 'b'}${v.c || 'c'}`,
  },
  {
    id: 'ext-matrix-3x3',
    name: 'Matrice 3×3 complète',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'r1', label: 'Ligne 1 (a & b & c)', defaultValue: '1 & 0 & 0' },
      { key: 'r2', label: 'Ligne 2 (d & e & f)', defaultValue: '0 & 1 & 0' },
      { key: 'r3', label: 'Ligne 3 (g & h & i)', defaultValue: '0 & 0 & 1' },
    ],
    buildTex: (v) =>
      `A = \\begin{pmatrix} ${v.r1 || '1 & 0 & 0'} \\\\ ${v.r2 || '0 & 1 & 0'} \\\\ ${v.r3 || '0 & 0 & 1'} \\end{pmatrix}`,
  },
  {
    id: 'ext-bezout',
    name: 'Identité de Bézout (Arithmétique)',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'a', defaultValue: 'a' },
      { key: 'b', label: 'b', defaultValue: 'b' },
    ],
    buildTex: (v) =>
      `\\exists (u,v) \\in \\mathbb{Z}^2, \\quad ${v.a || 'a'}u + ${v.b || 'b'}v = \\gcd(${v.a || 'a'}, ${v.b || 'b'})`,
  },
  {
    id: 'ext-fermat',
    name: 'Petit théorème de Fermat',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'a', label: 'Entier a', defaultValue: 'a' },
      { key: 'p', label: 'Nombre premier p', defaultValue: 'p' },
    ],
    buildTex: (v) =>
      `${v.a || 'a'}^{${v.p || 'p'}-1} \\equiv 1 \\pmod{${v.p || 'p'}}`,
  },
  {
    id: 'ext-demorgan',
    name: 'Lois de De Morgan (Ensembles)',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'A', label: 'Ensemble A', defaultValue: 'A' },
      { key: 'B', label: 'Ensemble B', defaultValue: 'B' },
    ],
    buildTex: (v) =>
      `\\overline{${v.A || 'A'} \\cup ${v.B || 'B'}} = \\overline{${v.A || 'A'}} \\cap \\overline{${v.B || 'B'}}`,
  },
  {
    id: 'ext-quant-limit',
    name: 'Définition ε-δ (Continuité / Limite)',
    category: 'Algèbre & Matrices',
    fields: [
      { key: 'f', label: 'Fonction f', defaultValue: 'f' },
      { key: 'a', label: 'Point a', defaultValue: 'a' },
      { key: 'L', label: 'Limite L', defaultValue: 'L' },
    ],
    buildTex: (v) =>
      `\\forall \\varepsilon > 0,\\; \\exists \\delta > 0:\\; |x-${v.a || 'a'}| < \\delta \\implies |${v.f || 'f'}(x)-${v.L || 'L'}| < \\varepsilon`,
  },

  // ── Géométrie & Trigo ──────────────────────────────────────────────────────
  {
    id: 'ext-alkashi',
    name: 'Théorème d’Al-Kashi (Cosinus)',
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
    id: 'ext-dot-product',
    name: 'Produit scalaire u · v',
    category: 'Géométrie & Trigo',
    fields: [
      { key: 'u', label: 'Vecteur u', defaultValue: 'u' },
      { key: 'v', label: 'Vecteur v', defaultValue: 'v' },
      { key: 'th', label: 'Angle θ', defaultValue: '\\theta' },
    ],
    buildTex: (v) =>
      `\\vec{${v.u || 'u'}} \\cdot \\vec{${v.v || 'v'}} = \\|\\vec{${v.u || 'u'}}\\| \\cdot \\|\\vec{${v.v || 'v'}}\\| \\cos(${v.th || '\\theta'})`,
  },
  {
    id: 'ext-circle-eq',
    name: 'Équation d’un cercle (Centre Ω, Rayon R)',
    category: 'Géométrie & Trigo',
    fields: [
      { key: 'a', label: 'x₀', defaultValue: 'x_0' },
      { key: 'b', label: 'y₀', defaultValue: 'y_0' },
      { key: 'R', label: 'Rayon R', defaultValue: 'R' },
    ],
    buildTex: (v) =>
      `(x - ${v.a || 'x_0'})^2 + (y - ${v.b || 'y_0'})^2 = ${v.R || 'R'}^2`,
  },
  {
    id: 'ext-trigo-sum',
    name: 'Formule d’addition cos(a + b)',
    category: 'Géométrie & Trigo',
    fields: [
      { key: 'a', label: 'Angle a', defaultValue: 'a' },
      { key: 'b', label: 'Angle b', defaultValue: 'b' },
    ],
    buildTex: (v) =>
      `\\cos(${v.a || 'a'} + ${v.b || 'b'}) = \\cos(${v.a || 'a'})\\cos(${v.b || 'b'}) - \\sin(${v.a || 'a'})\\sin(${v.b || 'b'})`,
  },

  // ── Stats & Probas ─────────────────────────────────────────────────────────
  {
    id: 'ext-binomial-law',
    name: 'Loi Binomiale B(n, p)',
    category: 'Stats & Probas',
    fields: [
      { key: 'n', label: 'Essais n', defaultValue: 'n' },
      { key: 'k', label: 'Succès k', defaultValue: 'k' },
      { key: 'p', label: 'Proba p', defaultValue: 'p' },
    ],
    buildTex: (v) =>
      `\\mathbb{P}(X = ${v.k || 'k'}) = \\binom{${v.n || 'n'}}{${v.k || 'k'}} ${v.p || 'p'}^{${v.k || 'k'}} (1 - ${v.p || 'p'})^{${v.n || 'n'} - ${v.k || 'k'}}`,
  },
  {
    id: 'ext-poisson-law',
    name: 'Loi de Poisson P(λ)',
    category: 'Stats & Probas',
    fields: [
      { key: 'k', label: 'Occurrences k', defaultValue: 'k' },
      { key: 'lam', label: 'Paramètre λ', defaultValue: '\\lambda' },
    ],
    buildTex: (v) =>
      `\\mathbb{P}(X = ${v.k || 'k'}) = e^{-${v.lam || '\\lambda'}} \\frac{${v.lam || '\\lambda'}^{${v.k || 'k'}}}{${v.k || 'k'}!}`,
  },
  {
    id: 'ext-pearson',
    name: 'Corrélation de Pearson r(X, Y)',
    category: 'Stats & Probas',
    fields: [
      { key: 'X', label: 'Variable X', defaultValue: 'X' },
      { key: 'Y', label: 'Variable Y', defaultValue: 'Y' },
    ],
    buildTex: (v) =>
      `r = \\frac{\\text{Cov}(${v.X || 'X'}, ${v.Y || 'Y'})}{\\sigma_{${v.X || 'X'}} \\sigma_{${v.Y || 'Y'}}} \\in [-1, 1]`,
  },
  {
    id: 'ext-conf-95',
    name: 'Intervalle de confiance (95%)',
    category: 'Stats & Probas',
    fields: [
      { key: 'm', label: 'Moyenne x̄', defaultValue: '\\bar{x}' },
      { key: 's', label: 'Écart-type σ', defaultValue: '\\sigma' },
      { key: 'n', label: 'Effectif n', defaultValue: 'n' },
    ],
    buildTex: (v) =>
      `IC_{95\\%} = \\left[${v.m || '\\bar{x}'} - 1.96\\frac{${v.s || '\\sigma'}}{\\sqrt{${v.n || 'n'}}},\\; ${v.m || '\\bar{x}'} + 1.96\\frac{${v.s || '\\sigma'}}{\\sqrt{${v.n || 'n'}}}\\right]`,
  },
  {
    id: 'ext-tchebychev',
    name: 'Inégalité de Bienaymé-Tchebychev',
    category: 'Stats & Probas',
    fields: [
      { key: 'X', label: 'Variable X', defaultValue: 'X' },
      { key: 'mu', label: 'Espérance μ', defaultValue: '\\mu' },
      { key: 'eps', label: 'Seuil ε', defaultValue: '\\varepsilon' },
    ],
    buildTex: (v) =>
      `\\mathbb{P}(|${v.X || 'X'} - ${v.mu || '\\mu'}| \\ge ${v.eps || '\\varepsilon'}) \\le \\frac{\\text{Var}(${v.X || 'X'})}{${v.eps || '\\varepsilon'}^2}`,
  },
  {
    id: 'ext-sigmoid',
    name: 'Fonction Sigmoïde σ(z) (IA / ML)',
    category: 'Stats & Probas',
    fields: [{ key: 'z', label: 'Logit z', defaultValue: 'z' }],
    buildTex: (v) => `\\sigma(${v.z || 'z'}) = \\frac{1}{1 + e^{-${v.z || 'z'}}}`,
  },

  // ── Physique & Chimie ──────────────────────────────────────────────────────
  {
    id: 'ext-newton2',
    name: '2ᵉ Loi de Newton (PFD)',
    category: 'Physique & Chimie',
    fields: [
      { key: 'm', label: 'Masse m', defaultValue: 'm' },
      { key: 'a', label: 'Accélération a', defaultValue: 'a' },
    ],
    buildTex: (v) => `\\sum \\vec{F}_{\\text{ext}} = ${v.m || 'm'} \\vec{${v.a || 'a'}}`,
  },
  {
    id: 'ext-kinetic',
    name: 'Énergie cinétique Ec = ½mv²',
    category: 'Physique & Chimie',
    fields: [
      { key: 'm', label: 'Masse m', defaultValue: 'm' },
      { key: 'v', label: 'Vitesse v', defaultValue: 'v' },
    ],
    buildTex: (v) => `E_c = \\frac{1}{2} ${v.m || 'm'} ${v.v || 'v'}^2`,
  },
  {
    id: 'ext-ideal-gas',
    name: 'Loi des gaz parfaits PV = nRT',
    category: 'Physique & Chimie',
    fields: [
      { key: 'P', label: 'Pression P', defaultValue: 'P' },
      { key: 'V', label: 'Volume V', defaultValue: 'V' },
      { key: 'n', label: 'Quantité n', defaultValue: 'n' },
      { key: 'T', label: 'Température T', defaultValue: 'T' },
    ],
    buildTex: (v) => `${v.P || 'P'}${v.V || 'V'} = ${v.n || 'n'} R ${v.T || 'T'}`,
  },
  {
    id: 'ext-snell',
    name: 'Réfraction Snell-Descartes',
    category: 'Physique & Chimie',
    fields: [
      { key: 'n1', label: 'Indice n₁', defaultValue: 'n_1' },
      { key: 'i1', label: 'Angle i₁', defaultValue: 'i_1' },
      { key: 'n2', label: 'Indice n₂', defaultValue: 'n_2' },
      { key: 'i2', label: 'Angle i₂', defaultValue: 'i_2' },
    ],
    buildTex: (v) =>
      `${v.n1 || 'n_1'} \\sin(${v.i1 || 'i_1'}) = ${v.n2 || 'n_2'} \\sin(${v.i2 || 'i_2'})`,
  },
  {
    id: 'ext-ph',
    name: 'pH d’une solution aqueuse',
    category: 'Physique & Chimie',
    fields: [{ key: 'c', label: 'Concentration [H₃O⁺]', defaultValue: '[H_3O^+]' }],
    buildTex: (v) => `\\text{pH} = -\\log_{10}\\left(${v.c || '[H_3O^+]'}\\right)`,
  },
  {
    id: 'ext-half-life',
    name: 'Décroissance radioactive N(t)',
    category: 'Physique & Chimie',
    fields: [
      { key: 'N0', label: 'Quantité initiale N₀', defaultValue: 'N_0' },
      { key: 'lam', label: 'Constante λ', defaultValue: '\\lambda' },
    ],
    buildTex: (v) => `N(t) = ${v.N0 || 'N_0'} e^{-${v.lam || '\\lambda'} t}`,
  },
  {
    id: 'ext-rlc-freq',
    name: 'Fréquence résonance circuit RLC',
    category: 'Physique & Chimie',
    fields: [
      { key: 'L', label: 'Inductance L', defaultValue: 'L' },
      { key: 'C', label: 'Capacité C', defaultValue: 'C' },
    ],
    buildTex: (v) => `f_0 = \\frac{1}{2\\pi \\sqrt{${v.L || 'L'}${v.C || 'C'}}}`,
  },

  // ── Finance & Info ─────────────────────────────────────────────────────────
  {
    id: 'ext-compound-int',
    name: 'Intérêts composés (Capital Cₙ)',
    category: 'Finance & Info',
    fields: [
      { key: 'C0', label: 'Capital C₀', defaultValue: 'C_0' },
      { key: 'r', label: 'Taux annuel r', defaultValue: 'r' },
      { key: 'n', label: 'Années n', defaultValue: 'n' },
    ],
    buildTex: (v) =>
      `C_{${v.n || 'n'}} = ${v.C0 || 'C_0'} (1 + ${v.r || 'r'})^{${v.n || 'n'}}`,
  },
  {
    id: 'ext-van',
    name: 'Valeur Actuelle Nette (VAN / NPV)',
    category: 'Finance & Info',
    fields: [
      { key: 'I0', label: 'Investissement I₀', defaultValue: 'I_0' },
      { key: 'r', label: 'Taux actualisation r', defaultValue: 'r' },
      { key: 'N', label: 'Horizon N', defaultValue: 'N' },
    ],
    buildTex: (v) =>
      `\\text{VAN} = -${v.I0 || 'I_0'} + \\sum_{t=1}^{${v.N || 'N'}} \\frac{CF_t}{(1 + ${v.r || 'r'})^t}`,
  },
  {
    id: 'ext-mse',
    name: 'Erreur Quadratique Moyenne (MSE)',
    category: 'Finance & Info',
    fields: [{ key: 'n', label: 'Échantillons n', defaultValue: 'n' }],
    buildTex: (v) =>
      `\\text{MSE} = \\frac{1}{${v.n || 'n'}} \\sum_{i=1}^{${v.n || 'n'}} (y_i - \\hat{y}_i)^2`,
  },
];
