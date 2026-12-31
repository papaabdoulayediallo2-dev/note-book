export interface MathLessonEntry {
  id: string;
  title: string;
  shortTitle: string;
  pdfFilename: string;
  pdfDecomposedFilename: string;
  casMode: 'study' | 'continuity' | 'complex' | 'sequence' | 'ode' | 'integral';
  summary: string;
  tags: string[];
  markdown: string;
}

export const MATH_LESSONS_CATALOG: MathLessonEntry[] = [
  {
    id: 'lesson-fonctions-problemes',
    title: 'Fonctions : Étude complète & Résolution de problèmes',
    shortTitle: 'Étude de fonctions',
    pdfFilename: 'Résolution de problèmes (1).pdf',
    pdfDecomposedFilename: 'Re\u0301solution de proble\u0300mes (1).pdf',
    casMode: 'study',
    summary: 'Domaine de définition, formes indéterminées, asymptotes, branches infinies, continuité/dérivabilité en x₀, dérivation, inflexion et bijection.',
    tags: ['maths', 'fonctions', 'derivee', 'continuite', 'asymptotes'],
    markdown: `# Fonctions numériques — Étude complète & Méthodologie

*Source du cours : \`Résolution de problèmes (1).pdf\`*

## 1. Domaine de définition $D_f$
Soient $P(x)$ et $Q(x)$ deux polynômes ou expressions usuelles :

| Expression | Condition d'existence |
| :--- | :--- |
| $\\dfrac{P(x)}{Q(x)}$ | $Q(x) \\neq 0$ |
| $\\sqrt{P(x)}$ | $P(x) \\ge 0$ |
| $\\dfrac{P(x)}{\\sqrt{Q(x)}}$ | $Q(x) > 0$ |
| $\\sqrt{\\dfrac{P(x)}{Q(x)}}$ | $\\dfrac{P(x)}{Q(x)} \\ge 0$ et $Q(x) \\neq 0$ |
| $\\ln(u(x))$ | $u(x) > 0$ |

> [!TIP] Fonctions définies par morceaux
> On détermine $D_{f_1}$ et $D_{f_2}$ sur chaque intervalle respectif puis $D_f = D_{f_1} \\cup D_{f_2}$.

---

## 2. Levée des Formes Indéterminées ($\\frac{0}{0}, \\frac{\\infty}{\\infty}, +\\infty - \\infty$)
- **Fraction rationnelle ($\\frac{0}{0}$ en $x_0$)** : factoriser numérateur et dénominateur par $(x - x_0)$ (division euclidienne / méthode d'Horner), puis simplifier.
- **Radical ($\\frac{0}{0}$ ou $\\infty - \\infty$)** : multiplier numérateur et dénominateur par **l'expression conjuguée**.
- **En $\\pm\\infty$** : factoriser par le terme dominant (attention : $\\sqrt{x^2} = |x| = -x$ quand $x \\to -\\infty$).

---

## 3. Asymptotes & Branches Infinies
1. **Asymptote horizontale** $y = a$ en $\\pm\\infty$ si $\\lim_{x\\to\\pm\\infty} f(x) = a$.
2. **Asymptote verticale** $x = a$ si $\\lim_{x\\to a^-} f(x) = \\pm\\infty$ ou $\\lim_{x\\to a^+} f(x) = \\pm\\infty$.
3. **Asymptote oblique** $y = ax + b$ ($a \\neq 0$) en $\\pm\\infty$ si $\\lim_{x\\to\\pm\\infty} [f(x) - (ax + b)] = 0$.
   - *Position relative* : étudier le signe de $f(x) - (ax + b)$.

**Étude des branches infinies lorsque $\\lim_{x\\to\\pm\\infty} f(x) = \\infty$** : on calcule $\\lim_{x\\to\\pm\\infty} \\dfrac{f(x)}{x}$ :
- Si $= 0$ : **Branche parabolique de direction l'axe des abscisses $(Ox)$**.
- Si $= \\pm\\infty$ : **Branche parabolique de direction l'axe des ordonnées $(Oy)$**.
- Si $= a \\in \\mathbb{R}^*$ : on calcule $\\lim_{x\\to\\pm\\infty} [f(x) - ax]$ :
  - Si $= b \\in \\mathbb{R}$ : **Asymptote oblique** $y = ax + b$.
  - Si $= \\pm\\infty$ : **Branche parabolique de direction la droite $y = ax$**.

---

## 4. Continuité & Dérivabilité en $x_0$
- **$f$ est continue en $x_0$** ssi $x_0 \\in D_f$ et $\\lim_{x\\to x_0^-} f(x) = \\lim_{x\\to x_0^+} f(x) = f(x_0)$.
- **Taux d'accroissement** : $\\lim_{x\\to x_0} \\dfrac{f(x) - f(x_0)}{x - x_0}$ :
  - Si $f'_g(x_0) = f'_d(x_0) = \\ell \\in \\mathbb{R}$ : **$f$ est dérivable en $x_0$**, tangente d'équation $y = f'(x_0)(x - x_0) + f(x_0)$.
  - Si $f'_g(x_0) \\neq f'_d(x_0)$ (finis) : **$f$ n'est pas dérivable en $x_0$**, **point anguleux** avec deux demi-tangentes.
  - Si la limite vaut $\\pm\\infty$ : **$f$ n'est pas dérivable**, **demi-tangente verticale** (cas classique de $\\sqrt{u(x)}$ quand $u(x_0)=0$).

---

## 5. Inflexion, Bijection & Réciproque $f^{-1}$
- **Point d'inflexion** : abscisse $x_I$ où $f''(x)$ s'annule **en changeant de signe** $\\implies I(x_I ; f(x_I))$.
- **Théorème de la Bijection** : si $f$ est continue et strictement monotone sur un intervalle $I$, elle réalise une bijection de $I$ vers $J = f(I)$ et admet une réciproque $f^{-1}$ de même sens de variation.

### Exemple type : $f(x) = \\dfrac{x^2}{1 - x}$
\`\`\`variation
x: -∞, 0, 1, 2, +∞
f'(x): -, 0, +, ||, +, 0, -
f(x): +∞, ↘, 0, ↗, +∞||-∞, ↗, -4, ↘, -∞
\`\`\`

\`\`\`plot
xmin=-4
xmax=5
ymin=-10
ymax=8
(x^2)/(1-x)
\`\`\`
`,
  },
  {
    id: 'lesson-ln-expo',
    title: 'Fonctions Logarithme (ln) et Exponentielle (exp)',
    shortTitle: 'Fonctions ln & exp',
    pdfFilename: 'FONCTION LN et EXPO.pdf',
    pdfDecomposedFilename: 'FONCTION LN et EXPO.pdf',
    casMode: 'study',
    summary: 'Propriétés algébriques, équations/inéquations avec changement de variable X=e^x, limites usuelles, dérivées et primitives ln|u|.',
    tags: ['maths', 'ln', 'exponentielle', 'limites', 'primitives'],
    markdown: `# Fonctions Logarithme Népérien ($\\ln$) & Exponentielle ($\\exp$)

*Source du cours : \`FONCTION LN et EXPO.pdf\`*

## 1. Définitions & Propriétés algébriques
- $\\ln : ]0 ; +\\infty[ \\to \\mathbb{R}$ et $\\exp : \\mathbb{R} \\to ]0 ; +\\infty[$ sont bijectives réciproques :
  $$\\forall x \\in \\mathbb{R},\\; e^x > 0 \\qquad \\ln(e^x) = x \\qquad e^{\\ln y} = y \\;(y > 0)$$
- $\\ln(a \\cdot b) = \\ln a + \\ln b$, $\\quad \\ln\\left(\\dfrac{a}{b}\\right) = \\ln a - \\ln b$, $\\quad \\ln(a^n) = n\\ln a$.
- $e^{a+b} = e^a \\cdot e^b$, $\\quad e^{a-b} = \\dfrac{e^a}{e^b}$, $\\quad (e^a)^n = e^{na}$, $\\quad e^0 = 1,\\; e^1 = e$.

---

## 2. Résolution d'équations & inéquations
- $\\ln A = \\ln B \\iff A = B$ (sous contrainte $A > 0, B > 0$).
- $e^A = e^B \\iff A = B$ et $e^A \\ge e^B \\iff A \\ge B$.
- **Astuce clé** (équations du type $3e^{2x} - 7e^x + 4 = 0$) : poser **$X = e^x > 0$**, résoudre $3X^2 - 7X + 4 = 0$ ($X_1 = 1, X_2 = \\frac{4}{3}$), puis revenir à $x = \\ln X \\implies S = \\{0 ; \\ln(\\frac{4}{3})\\}$.

---

## 3. Limites usuelles (Croissances comparées)
$$\\lim_{x\\to 0^+} x\\ln x = 0 \\qquad \\lim_{x\\to +\\infty} \\frac{\\ln x}{x} = 0 \\qquad \\lim_{x\\to 0} \\frac{\\ln(1+x)}{x} = 1$$
$$\\lim_{x\\to +\\infty} \\frac{e^x}{x^n} = +\\infty \\qquad \\lim_{x\\to -\\infty} x^n e^x = 0 \\qquad \\lim_{x\\to 0} \\frac{e^x - 1}{x} = 1$$

---

## 4. Dérivées & Primitives
- $(\\ln u)' = \\dfrac{u'}{u}$ (pour $u > 0$) et $(\\ln|u|)' = \\dfrac{u'}{u}$ (pour $u \\neq 0$).
- $(e^u)' = u' e^u$.
- **Primitive clé** : $\\displaystyle \\int \\frac{u'(x)}{u(x)}\\,dx = \\ln|u(x)| + C$ et $\\displaystyle \\int u'(x) e^{u(x)}\\,dx = e^{u(x)} + C$.
  - *Exemple du cours* : $\\displaystyle \\int \\frac{x}{x^2+1}\\,dx = \\frac{1}{2}\\ln(x^2+1) + C$.

\`\`\`plot
xmin=-3
xmax=5
ymin=-3
ymax=5
ln(x)
exp(x)
x
\`\`\`
`,
  },
  {
    id: 'lesson-complexes',
    title: 'Nombres Complexes, Équations dans ℂ & Similitudes',
    shortTitle: 'Nombres Complexes ℂ',
    pdfFilename: 'Résume nombre complexe.pdf',
    pdfDecomposedFilename: 'Re\u0301sume nombre complexe.pdf',
    casMode: 'complex',
    summary: 'Formes algébrique/trigo/exponentielle, Moivre, Euler & linéarisation, racines carrées & n-ièmes, équations dans ℂ, géométrie & similitudes.',
    tags: ['maths', 'complexes', 'similitudes', 'moivre', 'euler'],
    markdown: `# Nombres Complexes & Similitudes Directes Planes

*Source du cours : \`Résume nombre complexe.pdf\`*

## 1. Forme algébrique, Module, Argument & Forme exponentielle
Soit $z = a + ib$ ($a, b \\in \\mathbb{R}$, $i^2 = -1$) :
- **Conjugué** : $\\overline{z} = a - ib$, et $z \\cdot \\overline{z} = a^2 + b^2 = |z|^2$.
- **Module** : $r = |z| = \\sqrt{a^2 + b^2}$.
- **Argument** $\\theta = \\arg(z)\\;[2\\pi]$ : $\\cos\\theta = \\dfrac{a}{r}$ et $\\sin\\theta = \\dfrac{b}{r}$.
- **Forme trigonométrique & exponentielle** : $z = r(\\cos\\theta + i\\sin\\theta) = r e^{i\\theta}$.

---

## 2. Formules de Moivre & d'Euler (Linéarisation)
- **Moivre** : $(\\cos\\theta + i\\sin\\theta)^n = \\cos(n\\theta) + i\\sin(n\\theta)$ (utile pour calculer $(\\sqrt{3}+i)^{60}$).
- **Euler** :
  $$\\cos\\theta = \\frac{e^{i\\theta} + e^{-i\\theta}}{2} \\qquad \\sin\\theta = \\frac{e^{i\\theta} - e^{-i\\theta}}{2i}$$
  *Application (linéarisation)* : $\\cos^3 x = \\dfrac{1}{4}\\cos(3x) + \\dfrac{3}{4}\\cos x$.

---

## 3. Racines carrées d'un complexe & Équations dans $\\mathbb{C}$
Pour chercher $u = x + iy$ tel que $u^2 = z = a + ib$ (*ne jamais écrire $\\sqrt{z}$ avec $z \\in \\mathbb{C}$*) :
$$\\begin{cases} x^2 - y^2 = a \\\\ x^2 + y^2 = |z| \\\\ 2xy = b \\quad (\\text{donne le signe relatif de } x \\text{ et } y) \\end{cases}$$

- **Équation $az^2 + bz + c = 0$ dans $\\mathbb{C}$** : calculer $\\Delta = b^2 - 4ac$, trouver $\\delta$ tel que $\\delta^2 = \\Delta$, puis $z_{1,2} = \\dfrac{-b \\pm \\delta}{2a}$.
- **Racines $n$-ièmes de l'unité** ($z^n = 1$) : $z_k = e^{i\\frac{2k\\pi}{n}}$ pour $k \\in \\{0, 1, \\dots, n-1\\}$. Leur somme est toujours nulle.

---

## 4. Géométrie complexe & Reconnaissance de transformation $z' = az + b$
- $|z_B - z_A| = AB$ et $\\arg\\left(\\dfrac{z_C - z_A}{z_B - z_A}\\right) = \\left(\\overrightarrow{AB}, \\overrightarrow{AC}\\right)\\;[2\\pi]$.
- Pour $z' = az + b$ ($a \\in \\mathbb{C}^*, b \\in \\mathbb{C}$) :
  - **$a = 1$** : Translation de vecteur $\\vec{u}(b)$.
  - **$a \\in \\mathbb{R}^* \\setminus \\{1\\}$** : Homothétie de centre $\\Omega\\left(\\dfrac{b}{1-a}\\right)$ et rapport $k = a$.
  - **$a \\in \\mathbb{C}\\setminus\\mathbb{R}$ et $|a| = 1$** : Rotation de centre $\\Omega\\left(\\dfrac{b}{1-a}\\right)$ et angle $\\theta = \\arg(a)$.
  - **$a \\in \\mathbb{C}\\setminus\\mathbb{R}$ et $|a| \\neq 1$** : Similitude directe plane de centre $\\Omega\\left(\\dfrac{b}{1-a}\\right)$, rapport $k = |a|$ et angle $\\theta = \\arg(a)$.
`,
  },
  {
    id: 'lesson-suites',
    title: 'Suites Numériques (Récurrence, SA, SG & Limites)',
    shortTitle: 'Suites Numériques',
    pdfFilename: 'suite numérique.pdf',
    pdfDecomposedFilename: 'suite nume\u0301rique.pdf',
    casMode: 'sequence',
    summary: 'Récurrence, monotonie & théorème du point fixe f(ℓ)=ℓ, tableau complet SA vs SG, suites auxiliaires arithmético-géométriques et sommes.',
    tags: ['maths', 'suites', 'arithmetique', 'geometrique', 'recurrence'],
    markdown: `# Suites Numériques

*Source du cours : \`suite numérique.pdf\`*

## 1. Tableau récapitulatif : Suite Arithmétique (SA) vs Suite Géométrique (SG)

| Propriété | Suite Arithmétique (SA) | Suite Géométrique (SG) |
| :--- | :--- | :--- |
| **Définition** | $U_{n+1} - U_n = r$ (constante) | $\\dfrac{V_{n+1}}{V_n} = q$ (constante non nulle) |
| **Terme général (depuis $p$)** | $U_n = U_p + (n - p)r$ | $V_n = V_p \\cdot q^{n - p}$ |
| **Terme général (depuis $0$)** | $U_n = U_0 + nr$ | $V_n = V_0 \\cdot q^n$ |
| **Somme de $p$ à $n$** | $S_n = \\dfrac{U_p + U_n}{2}(n - p + 1)$ | $S_n = V_p \\cdot \\dfrac{1 - q^{n - p + 1}}{1 - q} \\; (q \\neq 1)$ |

---

## 2. Limite d'une raison géométrique $W_n = q^n$
- Si $q > 1$ : $\\lim q^n = +\\infty$.
- Si $q = 1$ : $\\lim q^n = 1$.
- Si $-1 < q < 1$ : $\\lim q^n = 0$.
- Si $q \\le -1$ : la limite n'existe pas.

---

## 3. Méthode des suites récurrentes & suite auxiliaire
1. **Sens de variation** : étudier le signe de $U_{n+1} - U_n$ (ou comparer $U_{n+1}/U_n$ à $1$ si $U_n > 0$).
2. **Convergence monotone** : toute suite croissante et majorée (ou décroissante et minorée) converge.
3. **Continuité d'une suite ($U_{n+1} = f(U_n)$)** : si $(U_n)$ converge vers $\\ell$ et $f$ est continue en $\\ell$, alors $\\ell$ est solution de **$f(x) = x$**.

### Application corrigée du cours ($U_0 = 2,\\; U_{n+1} = \\frac{2}{3}U_n + 1$, $V_n = U_n - 3$)
- $V_{n+1} = \\frac{2}{3}U_n + 1 - 3 = \\frac{2}{3}(U_n - 3) = \\frac{2}{3}V_n$ : $(V_n)$ est géométrique de raison $q = \\frac{2}{3}$ et $V_0 = -1$.
- Donc $V_n = -\\left(\\frac{2}{3}\\right)^n$, puis $U_n = 3 - \\left(\\frac{2}{3}\\right)^n \\xrightarrow[n\\to+\\infty]{} 3$.

\`\`\`chart
type=line
title=Convergence de U_{n+1} = (2/3)U_n + 1 (U_0 = 2)
xlabel=Rang n
ylabel=U_n
0, 2
1, 2.333
2, 2.556
3, 2.704
4, 2.802
5, 2.868
6, 2.912
\`\`\`
`,
  },
  {
    id: 'lesson-equa-diff',
    title: 'Équations Différentielles (1er & 2nd ordre)',
    shortTitle: 'Équations Diff.',
    pdfFilename: 'Équation différentielle.pdf',
    pdfDecomposedFilename: 'E\u0301quation diffe\u0301rentielle.pdf',
    casMode: 'ode',
    summary: 'Résolution du 1er ordre ay\'+by=0, du 2nd ordre ay\'\'+by\'+cy=0 par équation caractéristique (3 cas de Δ), second membre y=yh+yp et conditions initiales.',
    tags: ['maths', 'equa-diff', 'cauchy', 'exponentielle'],
    markdown: `# Équations Différentielles Linéaires

*Source du cours : \`Équation différentielle.pdf\`*

## 1. Équation différentielle du 1er ordre : $ay' + by = 0$
- En écrivant $y' = -\\dfrac{b}{a}y$, les solutions sur $\\mathbb{R}$ sont :
  $$y(x) = k\\,e^{-\\frac{b}{a}x} \\qquad (k \\in \\mathbb{R})$$
- Une **condition initiale** $f(x_0) = y_0$ détermine de façon unique la constante $k$.

---

## 2. Équation homogène du 2nd ordre : $ay'' + by' + cy = 0$
On forme **l'équation caractéristique** : $ar^2 + br + c = 0$, de discriminant $\\Delta = b^2 - 4ac$.

1. **Si $\\Delta > 0$** (deux racines réelles $r_1, r_2$) :
   $$y(x) = A\\,e^{r_1 x} + B\\,e^{r_2 x} \\qquad (A, B \\in \\mathbb{R})$$
2. **Si $\\Delta = 0$** (racine double $r_0 = -\\dfrac{b}{2a}$) :
   $$y(x) = (Ax + B)\\,e^{r_0 x} \\qquad (A, B \\in \\mathbb{R})$$
3. **Si $\\Delta < 0$** (deux racines conjuguées $\\alpha \\pm i\\beta$) :
   $$y(x) = e^{\\alpha x}\\left(A\\cos(\\beta x) + B\\sin(\\beta x)\\right) \\qquad (A, B \\in \\mathbb{R})$$

---

## 3. Équation avec second membre : $ay'' + by' + cy = g(x)$
- Si $h$ est une **solution particulière** de $(E')$, alors $f$ est solution de $(E') \\iff (f - h)$ est solution de l'équation homogène $(E)$.
- **Solution générale** : $y(x) = y_h(x) + y_p(x)$.

### Application corrigée du cours : $(E') : y'' - 2y' + y = -3x + 4$ avec $f(0) = 1,\\; f'(0) = 1$
1. Équation homogène $r^2 - 2r + 1 = 0 \\implies (r-1)^2 = 0 \\implies r_0 = 1$, donc $y_h(x) = (Ax + B)e^x$.
2. Solution particulière affine $h(x) = ax + b \\implies h(x) = -3x - 2$.
3. Générale : $f(x) = (Ax + B)e^x - 3x - 2$.
4. Conditions initiales : $f(0) = B - 2 = 1 \\implies B = 3$ ; $f'(0) = A + B - 3 = 1 \\implies A = 1$.
   $$\\boxed{f(x) = (x + 3)e^x - 3x - 2}$$

\`\`\`plot
xmin=-3
xmax=2
ymin=-6
ymax=12
(x+3)*exp(x) - 3*x - 2
\`\`\`
`,
  },
  {
    id: 'lesson-primitives',
    title: 'Primitives, Linéarisation & Aire entre deux courbes',
    shortTitle: 'Primitives & Intégrales',
    pdfFilename: 'Primitive.pdf',
    pdfDecomposedFilename: 'Primitive.pdf',
    casMode: 'integral',
    summary: 'Tableau complet des primitives (u\'uⁿ, u\'/u, u\'/√u, cos(ax+b)), linéarisation cos²x, intégration par parties, Chasles et aire ∫|f(x)-g(x)|dx.',
    tags: ['maths', 'primitives', 'integrale', 'aire', 'linearisation'],
    markdown: `# Primitives, Linéarisation & Calcul Intégral

*Source du cours : \`Primitive.pdf\`*

## 1. Tableau des Primitives Usuelles & Composées

| Fonction $f$ | Primitive $F$ (sur un intervalle $I$) |
| :--- | :--- |
| $0$ | $k \\;(k \\in \\mathbb{R})$ |
| $a \\;(a \\in \\mathbb{R}^*)$ | $ax + k$ |
| $ax^n \\;(n \\neq -1)$ | $\\dfrac{a}{n+1}x^{n+1} + k$ |
| $u'\\,u^n \\;(n \\neq -1)$ | $\\dfrac{1}{n+1}\\,u^{n+1} + k$ |
| $\\dfrac{u'}{u^n} \\;(n \\ge 2)$ | $-\\dfrac{1}{(n-1)\\,u^{n-1}} + k$ |
| $\\dfrac{u'}{\\sqrt{u}}$ et $\\dfrac{u'}{2\\sqrt{u}}$ | $2\\sqrt{u} + k \\quad$ et $\\quad \\sqrt{u} + k$ |
| $\\dfrac{u'}{u}$ | $\\ln|u| + k$ |
| $u'\\,e^u$ | $e^u + k$ |
| $u'\\cos u \\quad / \\quad u'\\sin u$ | $\\sin u + k \\quad / \\quad -\\cos u + k$ |
| $\\cos(ax+b) \\quad / \\quad \\sin(ax+b)$ | $\\dfrac{1}{a}\\sin(ax+b) + k \\quad / \\quad -\\dfrac{1}{a}\\cos(ax+b) + k$ |
| $1 + \\tan^2 x = \\dfrac{1}{\\cos^2 x}$ | $\\tan x + k$ |

---

## 2. Linéarisation Trigonométrique & Astuces du Cours
- **Linéarisation de $\\cos^2 x$ et $\\sin^2 x$** :
  $$\\cos^2 x = \\dfrac{1 + \\cos(2x)}{2} \\implies \\int \\cos^2 x\\,dx = \\dfrac{1}{2}x + \\dfrac{1}{4}\\sin(2x) + k$$
  $$\\sin^2 x = \\dfrac{1 - \\cos(2x)}{2} \\implies \\int \\sin^2 x\\,dx = \\dfrac{1}{2}x - \\dfrac{1}{4}\\sin(2x) + k$$
- **Exemples résolus (fiche \`Primitive.pdf\`)** :
  1. $f(x) = x^2(4-x^3)^8$ : on pose $u = 4-x^3,\\; u' = -3x^2 \\implies F(x) = -\\dfrac{(4-x^3)^9}{27} + k$.
  2. $f(x) = \\sin x\\cos^3 x$ : $u = \\cos x,\\; u' = -\\sin x \\implies F(x) = -\\dfrac{1}{4}\\cos^4 x + k$.
  3. $f(x) = \\dfrac{-2}{\\sqrt{5x+4}}$ : $u = 5x+4,\\; u'=5 \\implies F(x) = -\\dfrac{4}{5}\\sqrt{5x+4} + k$.
  4. $f(x) = (2x-1)\\sqrt{2x-1} = (2x-1)^{3/2} \\implies F(x) = \\dfrac{1}{5}(2x-1)^{5/2} + k$.
  5. **Intégration par parties** ($h(x) = x\\cos x$) : $\\int_a^b u'v = [uv]_a^b - \\int_a^b uv' \\implies \\int x\\cos x\\,dx = x\\sin x + \\cos x + k$.

---

## 3. Intégrales & Aire entre deux courbes
- **Relation de Chasles & Valeur moyenne** : $\\mu = \\dfrac{1}{b-a}\\int_a^b f(x)\\,dx$.
- **Aire du domaine compris entre $\\mathcal{C}_f$ et $\\mathcal{C}_g$ sur $[a ; b]$** (en unités d'aire) :
  $$\\mathcal{A} = \\int_a^b |f(x) - g(x)|\\,dx$$
  - Si $f(x) \\ge g(x)$ sur $[a;b]$, alors $\\mathcal{A} = \\int_a^b (f(x) - g(x))\\,dx$.

### Visualisation interactive : Aire entre $f(x) = x + 2$ et $g(x) = x^2$ sur $[-1 ; 2]$
\`\`\`plot
xmin=-2
xmax=3
ymin=-1
ymax=5
area=-1..2
x + 2
x^2
\`\`\`
`,
  },
];
