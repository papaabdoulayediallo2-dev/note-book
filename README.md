# Note-Book

Application de prise de notes, Wiki personnel, bases de données relationnelles et tableau blanc infini (**open source**, autonome et multiplateforme : **Web**, **Windows**, **macOS**, **Linux**).

Application autonome de prise de notes, Wiki personnel, bases de données relationnelles et lecture native de documents (PDF, Word, PowerPoint, Excel) — utilisable directement dans un navigateur ou en application Desktop native (Tauri 2 + Rust).

---

## Fonctionnalités principales

- **Écriture & Wiki complet** : Markdown avancé, mode **Direct (WYSIWYG)**, mode **Éditeur / Split / Lecture**, blocs pliables, Callouts, Post-its pliés, colonnes, timelines, cartes KPI, table des matières `[TOC]`, support RTL (arabe, hébreu, persan).
- **Maths, Formules visuelles & Diagrammes** : moteur KaTeX/SVG intégré + éditeur de formules sans connaître LaTeX (340+ symboles et formules lycée/prépa/fac) + diagrammes Mermaid + coloration syntaxique (68+ langages dont Python, Rust, SQL/PL/SQL, Oracle SQL*Plus, TypeScript, C/C++).
- **Organisation souple** : Dossiers imbriqués (par cours/projets), `#tags` hiérarchiques (`#travail/rust`) avec 250+ icônes, `[[WikiLinks]]`, transclusion `![[Note#Section]]`, graphe de connaissances interactif, alias et renommage global automatique.
- **Bases de données & Canvas** : vues Tableau (formules `=SUM()`, `=AVG()`), Kanban, Calendrier, Timeline, Galerie et Liste + tableau blanc spatial infini (Canvas) + blocs synchronisés.
- **Productivité** : palette de commandes (`Ctrl+K` / `Cmd+K`), mode Présentation / Diaporama, Flashcards / révision espacée, raccourcis texte dynamiques (`\email`, `{{date}}`, `{{heure}}`, `{{uuid}}`), croquis à main levée & recadrage photo.
- **Sécurité & Exports** : chiffrement individuel par note (**AES-256-GCM + PBKDF2-HMAC-SHA256**), verrouillage par inactivité, exports `.md`, `.txt`, `.html` (interactif), `.pdf` (normal & interactif), `.docx`, `.rtf`, `.epub`, `.jpg`, `.textbundle`, sauvegarde `.zip` chiffrable et export Livre Wiki complet.
- **8 thèmes intégrés** : Bear Graphite, Papier Clair, Sépia, Nord Arctique, Contraste OLED, Obsidienne, Sombre sobre, Clair sobre.

---

## Démarrage rapide

### 1. Mode Web (sans installer Rust — fonctionne partout)

```bash
npm install
npm run vite
```

Ouvre ensuite `http://localhost:1420` dans ton navigateur : toutes tes notes, dossiers, bases et réglages sont sauvegardés localement dans le navigateur (`localStorage`) avec exports directs.

### 2. Mode Desktop natif (Tauri 2 — Windows / macOS / Linux)

Prérequis : [Node.js 20+](https://nodejs.org/) et [Rust](https://rustup.rs/) (avec WebView2 sous Windows, Xcode Command Line Tools sous macOS, ou `libwebkit2gtk-4.1-dev` sous Linux).

```bash
npm install
npm run dev
```

Pour générer les installeurs natifs (`.exe` / `.msi` / `.dmg` / `.AppImage`) :

```bash
npm run tauri build
```

---

## Commandes utiles

```bash
npm test       # Lance la suite de tests unitaires & contrats Notes
npm run build  # Compile TypeScript et génère le bundle Vite Web (dist/)
```

---

## Licence

Distribué sous licence [MIT](LICENSE).
