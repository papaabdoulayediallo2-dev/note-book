import type { DevopsLessonEntry } from './dockerLessonsData.ts';

export const CICD_LESSONS_CATALOG: DevopsLessonEntry[] = [
  {
    id: 'cicd-06-git-mastery',
    track: 'cicd',
    level: 'Fondamentaux',
    title: '06 · Git complet pour la CI/CD : Commandes, Branching, Rebase & SemVer',
    shortTitle: 'Git complet pour la CI/CD',
    summary:
      'Architecture Git, toutes les commandes quotidiennes et avancées (merge, rebase, bisect, reflog, cherry-pick, stash, tags), Trunk-Based vs GitFlow et Conventional Commits.',
    tags: ['git', 'cicd', 'semver', 'workflows', 'commandes'],
    markdown: `# 06 · Git complet pour la CI/CD : Commandes & Workflows

## 1. Les 4 zones d’un dépôt Git

\`\`\`mermaid
flowchart LR
  WD["Working Directory (Fichiers disques)"] -->|git add| STG["Staging / Index"]
  STG -->|git commit| REPO["Dépôt Local (.git)"]
  REPO -->|git push / git push --tags| REM["Remote (GitHub / GitLab)"]
  REM -->|git fetch / pull| REPO
\`\`\`

---

## 2. Toutes les commandes Git essentielles et avancées

### Initialisation & Configuration
\`\`\`bash
git config --global user.name "Prénom Nom"
git config --global user.email "email@domaine.com"
git config --global init.defaultBranch main
git config --global pull.rebase true
git config --global core.autocrlf input        # Indispensable pour éviter les bugs CRLF dans Docker/CI !

git init
git clone https://github.com/org/projet.git
git clone --depth 1 --branch v1.2.0 https://github.com/org/projet.git # Shallow clone rapide en CI
\`\`\`

### Travail quotidien & Annulations sûres
\`\`\`bash
git status -sb
git diff                                     # Changements non indexés
git diff --staged                            # Changements prêts à être commités
git add fichier.ts
git add -A                                   # Tous les fichiers (y compris suppressions)
git add -p                                   # Sélection interactive hunk par hunk (propre !)

git commit -m "feat(auth): ajouter JWT OIDC"
git commit --amend --no-edit                 # Compléter le dernier commit (uniquement si pas encore poussé)

# Annuler proprement selon la zone
git restore fichier.ts                       # Annuler modification locale non indexée
git restore --staged fichier.ts              # Sortir du staging sans perdre les modifs
git revert <sha>                             # Crée un NOUVEAU commit inverse (SÛR sur branche partagée/main !)
git reset --soft HEAD~1                      # Annule le commit mais garde les fichiers en staging
git reset --mixed HEAD~1                     # Annule commit + staging (garde les fichiers sur disque)
git reset --hard HEAD~1                      # DESTRUCTIF : supprime commit + modifications locales
git clean -fd                                # Supprime les fichiers/dossiers non suivis
\`\`\`

### Branches, Merge vs Rebase, Stash & Historique
\`\`\`bash
git branch -a                                # Branches locales + distantes
git switch -c feat/docker-compose            # Crée et bascule sur une nouvelle branche
git switch main

# Intégrer du code
git merge --no-ff feat/api                   # Merge avec commit de fusion traçable
git merge --squash feat/api                  # Regroupe tous les commits de la branche en 1 seul changement
git rebase main                              # Réapplique nos commits au sommet de main (historique linéaire)
git rebase -i HEAD~4                         # Réécriture interactive : pick, reword, squash, fixup, drop
git cherry-pick <sha>                        # Récupérer un commit précis (hotfix sur release)

# Mettre de côté temporairement
git stash push -u -m "wip avant hotfix"      # Inclut les fichiers non suivis (-u)
git stash list
git stash pop                                # Réapplique et retire du stash
git stash apply stash@{0}                    # Réapplique en gardant dans la pile

# Investigation & Urgence
git log --oneline --graph --decorate --all -n 25
git blame -L 40,65 src/server.ts             # Qui a modifié ces lignes et dans quel commit
git bisect start && git bisect bad && git bisect good v1.0.0 # Recherche binaire automatique du commit buggé
git reflog                                   # Filet de sécurité ultime (retrouve tout commit effacé < 30j)
\`\`\`

### Remotes, Tags & Release CI
\`\`\`bash
git remote -v
git fetch --all --prune --tags               # Nettoie les branches supprimées côté serveur
git pull --rebase origin main
git push -u origin feat/api
git push --force-with-lease origin feat/api  # Force sûr après rebase (refuse d'écraser si un collègue a poussé)

# Tags annotés (déclenchent les pipelines de Release !)
git tag -a v1.2.3 -m "Release v1.2.3 : Docker + CI/CD"
git push origin v1.2.3
git push origin --tags
git tag -d v1.2.3 && git push origin :refs/tags/v1.2.3 # Supprimer tag local + distant
\`\`\`

---

## 3. Stratégies de Branching pour la CI/CD

| Stratégie | Fonctionnement | Quand l’utiliser |
| :--- | :--- | :--- |
| **Trunk-Based Development** | Branches courtes (< 1–2 jours) fusionnées en continu sur \`main\`, Feature Flags | **Standard CI/CD moderne**, SaaS, déploiements quotidiens multiples |
| **GitHub Flow** | \`main\` toujours déployable + Pull Requests avec checks CI obligatoires → merge → deploy | Équipes agiles, API web, applications cloud |
| **GitFlow** | \`main\` + \`develop\` + \`feature/*\` + \`release/*\` + \`hotfix/*\` | Logiciels versionnés installés chez clients / apps mobiles à cycles longs |

### Conventional Commits & Semantic Versioning (\`MAJEUR.MINEUR.CORRECTIF\`)
- \`fix: ...\` → incrémente **PATCH** (\`1.2.3\` → \`1.2.4\`)
- \`feat: ...\` → incrémente **MINOR** (\`1.2.3\` → \`1.3.0\`)
- \`feat!: ...\` ou \`BREAKING CHANGE:\` → incrémente **MAJOR** (\`1.2.3\` → \`2.0.0\`)
- \`ci:\`, \`build:\`, \`docs:\`, \`refactor:\`, \`test:\`, \`chore:\` → clarté d’audit automatique du changelog.
`,
  },
  {
    id: 'cicd-07-fundamentals-architecture',
    track: 'cicd',
    level: 'Fondamentaux',
    title: '07 · CI/CD : Concepts complets, Architecture d’un Pipeline, Cache & Artefacts',
    shortTitle: 'CI/CD : Concepts & Architecture',
    summary:
      'Continuous Integration vs Delivery vs Deployment, anatomie complète d’un pipeline moderne, cache vs artefacts, matrices, DAG et pyramide des tests.',
    tags: ['cicd', 'pipeline', 'architecture', 'tests', 'artefacts'],
    markdown: `# 07 · CI/CD : Concepts complets & Architecture d’un Pipeline

## 1. Continuous Integration vs Delivery vs Deployment

| Notion | Signification exacte | Frontière de l’automatisation |
| :--- | :--- | :--- |
| **CI — Continuous Integration** | À chaque commit/PR : compilation, lint, tests automatisés, scan de sécurité et empaquetage | S’arrête à la validation du build & création de l’artefact / image Docker |
| **CD — Continuous Delivery** | Tout livrable validé est prêt en permanence ; déploiement automatisé en **Staging** et **approbation manuelle** en **Production** | Gate humaine avant la Prod |
| **CD — Continuous Deployment** | Chaque commit vert traverse toute la chaîne et part automatiquement en **Production sans intervention humaine** | De \`git push\` jusqu’au trafic réel (+ rollback auto sur alarme) |

---

## 2. Pipeline canonique de bout en bout

\`\`\`mermaid
flowchart LR
  GIT["Git Push / PR"] --> LINT["1. Lint & Format"]
  LINT --> BUILD["2. Build & Types"]
  BUILD --> TEST["3. Tests Unitaires & Intégration"]
  TEST --> SEC["4. Scan SAST / Deps / Secrets"]
  SEC --> PKG["5. Docker Build + Trivy Scan + Push Registry"]
  PKG --> STG["6. Déploiement Staging + Smoke Tests"]
  STG -->|Validation manuelle ou auto| PROD["7. Déploiement Prod Zero-Downtime"]
  PROD --> MON["8. Healthcheck & Rollback Auto"]
\`\`\`

---

## 3. Mécanismes clés d’un pipeline fiable et rapide

### Cache vs Artefacts (à ne jamais confondre !)
| Critère | **Cache** (\`actions/cache\`) | **Artefacts** (\`upload-artifact\`) |
| :--- | :--- | :--- |
| **Objectif** | Accélérer les runs suivants (réutiliser \`node_modules\`, \`~/.cargo\`, \`~/.cache/pip\`) | Transmettre les **livrables exacts** d’un job à un autre (ex. binaire compilé, rapport JUnit, couvertures, installeur \`.exe\`/\`.deb\`) |
| **Fiabilité garantie ?** | Non (peut expirer / miss ; clé basée sur \`hashFiles('package-lock.json')\`) | **Oui** (lié strictement à l’exécution courante) |
| **Rétention** | Quelques jours après dernier accès | Configurée explicitement (\`retention-days: 14\`) |

### Règles d’or d’ingénierie CI/CD
1. **Build once, deploy everywhere** : on compile/construit **UNE seule fois** l’image Docker taguée par digest/SHA (\`v1.4.2-abc1234\`) et on promeut exactement ce même binaire de Staging vers Production (en ne changeant que la config/secrets d’environnement).
2. **Fail Fast** : exécuter en premier les vérifications rapides (< 30 s : lint, \`tsc --noEmit\`, \`cargo check\`) avant les tests lourds ou builds multi-plateformes.
3. **Runners éphémères & idempotence** : un job relancé 2 fois sur le même commit doit produire le même résultat sans état caché résiduel.
4. **Tests avec vrais services** : utiliser \`services:\` (PostgreSQL, Redis) ou **Testcontainers** en CI au lieu de mocker la base SQL sur des requêtes critiques.
`,
  },
  {
    id: 'cicd-08-github-actions-complete',
    track: 'cicd',
    level: 'Avancé',
    title: '08 · GitHub Actions de A à Z : Syntaxe YAML complète, Matrices, OIDC & GHCR',
    shortTitle: 'GitHub Actions complet',
    summary:
      'Tous les triggers on:, permissions, concurrency, strategy.matrix, services DB, GITHUB_OUTPUT/STEP_SUMMARY, workflows réutilisables, OIDC cloud et YAML complet de prod.',
    tags: ['github-actions', 'cicd', 'yaml', 'ghcr', 'oidc'],
    markdown: `# 08 · GitHub Actions de A à Z (Référence complète)

Emplacement obligatoire des fichiers : \`.github/workflows/<nom>.yml\`.

## 1. Tous les déclencheurs (\`on:\`) & filtres utiles

\`\`\`yaml
on:
  push:
    branches: [main, "release/**"]
    tags: ["v*.*.*"]
    paths-ignore: ["**.md", "docs/**"]   # Évite de relancer la CI pour une simple doc
  pull_request:
    branches: [main]
    types: [opened, synchronize, reopened, ready_for_review]
  workflow_dispatch:                       # Bouton manuel avec formulaire d'entrée dans l'UI GitHub
    inputs:
      environment:
        description: "Environnement cible"
        type: choice
        options: [staging, production]
        default: staging
      dry_run:
        type: boolean
        default: false
  schedule:
    - cron: "0 3 * * 1"                    # Tous les lundis à 03h00 UTC (audit sécurité nocturne)
  release:
    types: [published]
  workflow_call:                           # Rend ce workflow réutilisable par d'autres dépôts/workflows !
    inputs:
      image_tag:
        required: true
        type: string
\`\`\`

---

## 2. Sécurité, Concurrence, Contextes & Sorties de Steps

| Directive / Expression | Utilité exacte |
| :--- | :--- |
| \`permissions: contents: read\` | Principe du moindre privilège sur \`GITHUB_TOKEN\` (toujours déclarer explicitement) |
| \`concurrency: { group: ..., cancel-in-progress: true }\` | Annule automatiquement les vieux builds CI d’une même PR dès qu’un nouveau push arrive (**économie énorme de minutes**) |
| \`\${{ github.sha }}\` / \`\${{ github.ref_name }}\` | Commit exact / nom de branche ou tag |
| \`\${{ secrets.MA_CLE }}\` | Secret chiffré (jamais affiché dans les logs) |
| \`\${{ vars.MON_PARAM }}\` | Variable de configuration non secrète |
| \`\${{ hashFiles('**/package-lock.json') }}\` | Empreinte de cache déterministe |
| \`if: \${{ success() }}\` / \`failure()\` / \`always()\` | Conditionner une étape selon le succès/échec précédent |
| \`$GITHUB_OUTPUT\` | Passer une variable d’une step A vers une step B ou d’un job à un autre |
| \`$GITHUB_STEP_SUMMARY\` | Écrire un rapport Markdown riche directement sous l’onglet du run GitHub |

---

## 3. Workflow complet de Production (CI + Matrice + Services BDD + Buildx GHCR + Déploiement OIDC/Environnement)

\`\`\`yaml
name: CI-CD Production Full Pipeline

on:
  push:
    branches: [main]
    tags: ["v*.*.*"]
  pull_request:
    branches: [main]
  workflow_dispatch:

# Moindre privilège global ; chaque job n'ajoute que ce dont il a besoin
permissions:
  contents: read

concurrency:
  group: ci-\${{ github.workflow }}-\${{ github.ref }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}

env:
  REGISTRY: ghcr.io
  IMAGE_NAME: \${{ github.repository }}

jobs:
  quality-and-tests:
    name: Qualité & Tests (Node \${{ matrix.node }})
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        node: [20, 22]
    services:
      postgres:
        image: postgres:17-alpine
        env:
          POSTGRES_USER: ci
          POSTGRES_PASSWORD: ci_password
          POSTGRES_DB: app_test
        ports: ["5432:5432"]
        options: >-
          --health-cmd pg_isready
          --health-interval 5s
          --health-timeout 3s
          --health-retries 10
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Node.js + cache npm intégré
        uses: actions/setup-node@v4
        with:
          node-version: \${{ matrix.node }}
          cache: npm

      - name: Installer dépendances figées
        run: npm ci

      - name: Typecheck & Lint
        run: npm run check

      - name: Tests d'intégration contre PostgreSQL
        env:
          DATABASE_URL: postgres://ci:ci_password@localhost:5432/app_test
        run: npm test

      - name: Publier résumé Markdown du job
        if: always()
        run: |
          echo "### Résultat Node \${{ matrix.node }}" >> "$GITHUB_STEP_SUMMARY"
          echo "- Commit : \\\`\${{ github.sha }}\\\`" >> "$GITHUB_STEP_SUMMARY"

  docker-build-scan-push:
    name: Build Docker Multi-Arch + Trivy + GHCR
    needs: [quality-and-tests]
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write                      # Nécessaire pour pousser vers ghcr.io
      security-events: write               # Nécessaire pour onglet Security / SARIF
    outputs:
      image_digest: \${{ steps.build.outputs.digest }}
    steps:
      - uses: actions/checkout@v4

      - name: Setup QEMU & Docker Buildx
        uses: docker/setup-qemu-action@v3
      - uses: docker/setup-buildx-action@v3

      - name: Login GitHub Container Registry
        uses: docker/login-action@v3
        with:
          registry: \${{ env.REGISTRY }}
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}

      - name: Générer Tags & Labels OCI automatiques
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: \${{ env.REGISTRY }}/\${{ env.IMAGE_NAME }}
          tags: |
            type=semver,pattern={{version}}
            type=sha,prefix=sha-
            type=raw,value=latest,enable={{is_default_branch}}

      - name: Build image locale pour scan Trivy avant push
        uses: docker/build-push-action@v6
        with:
          context: .
          load: true
          tags: local-scan:ci
          cache-from: type=gha
          cache-to: type=gha,mode=max

      - name: Scan vulnérabilités Trivy (bloquant si CRITICAL)
        uses: aquasecurity/trivy-action@0.30.0
        with:
          image-ref: local-scan:ci
          severity: CRITICAL,HIGH
          ignore-unfixed: true
          exit-code: "1"

      - name: Build Multi-Arch & Push vers GHCR
        id: build
        uses: docker/build-push-action@v6
        with:
          context: .
          platforms: linux/amd64,linux/arm64
          push: true
          tags: \${{ steps.meta.outputs.tags }}
          labels: \${{ steps.meta.outputs.labels }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  deploy-production:
    name: Déploiement Production (Approbbation requise)
    needs: [docker-build-scan-push]
    if: startsWith(github.ref, 'refs/tags/v')
    runs-on: ubuntu-latest
    environment:
      name: production
      url: https://app.exemple.com
    steps:
      - name: Déployer par digest immuable via SSH
        run: |
          echo "Déploiement de \${{ env.REGISTRY }}/\${{ env.IMAGE_NAME }}@\${{ needs.docker-build-scan-push.outputs.image_digest }}"
\`\`\`

---

## 4. Explication détaillée ligne par ligne de TOUT le workflow ci-dessus

### En-tête, Permissions & Concurrence
- \`permissions: contents: read\` : restreint \`GITHUB_TOKEN\` au **strict minimum** en lecture seule. Chaque job déclare ensuite uniquement ses droits supplémentaires (\`packages: write\` pour pousser une image sur GHCR, \`security-events: write\` pour envoyer des rapports SARIF Trivy/CodeQL dans l’onglet *Security*).
- \`concurrency:\`
  - \`group: ci-\${{ github.workflow }}-\${{ github.ref }}\` : regroupe toutes les exécutions appartenant à la **même branche ou PR**.
  - \`cancel-in-progress: \${{ github.event_name == 'pull_request' }}\` : annule **uniquement** les anciens runs d’une Pull Request quand un nouveau commit est poussé — **jamais** sur \`push main\` ni sur un tag de release pour ne pas interrompre un déploiement en cours !

### Job 1 : \`quality-and-tests\`
- \`strategy: fail-fast: false\` : par défaut (\`true\`), si Node 20 échoue, GitHub tue immédiatement le job Node 22. Avec \`false\`, **toutes les versions continuent** pour savoir si l’erreur est spécifique à une version ou globale.
- \`matrix: node: [20, 22]\` : duplique automatiquement le job sur deux machines virtuelles en parallèle (avec \`\${{ matrix.node }}\` injecté dans chaque étape).
- \`services: postgres:\` : lance un conteneur PostgreSQL **en parallèle du job** sur le réseau du runner.
  - \`ports: ["5432:5432"]\` expose le port 5432 directement sur \`localhost\` du runner (c’est pourquoi \`DATABASE_URL\` utilise \`@localhost:5432\`).
  - \`options: >-\` : l’opérateur YAML \`>-\` plie les lignes en une seule chaîne séparée par des espaces sans retour final.
  - \`--health-cmd pg_isready\` + \`--health-retries 10\` : GitHub Actions **bloque le démarrage des \`steps\`** jusqu’à ce que PostgreSQL réponde réellement prêt, évitant les erreurs aléatoires *Connection refused* !
- \`uses: actions/checkout@v4\` : clone le dépôt au commit exact (\`fetch-depth: 1\` par défaut = rapide). Si vous comparez l’historique Git (\`git diff\` ou tags), ajoutez \`with: { fetch-depth: 0 }\`.
- \`uses: actions/setup-node@v4\` avec \`cache: npm\` : installe Node ET met automatiquement en cache le dossier npm selon \`package-lock.json\`.
- \`run: npm ci\` (et non \`npm install\` !) : **Clean Install** déterministe qui lit strictement \`package-lock.json\` sans jamais le modifier et échoue si \`package.json\` diverge du lockfile.
- \`>> "$GITHUB_STEP_SUMMARY"\` : redirige du Markdown vers ce fichier spécial pour afficher un **tableau récapitulatif visuel** directement dans la page GitHub du workflow (même en échec grâce à \`if: always()\`).

### Job 2 : \`docker-build-scan-push\`
- \`needs: [quality-and-tests]\` : empêche ce job de démarrer tant que **toute la matrice** (\`Node 20\` + \`Node 22\`) n’est pas verte.
- \`if: github.event_name == 'push'\` : ne pousse jamais d’image vers le registre sur une simple Pull Request non mergée (sécurité !).
- \`outputs: image_digest: \${{ steps.build.outputs.digest }}\` : exporte l’empreinte \`sha256:...\` calculée par le step \`id: build\` pour la passer au job suivant via \`\${{ needs.docker-build-scan-push.outputs.image_digest }}\`.
- \`docker/setup-qemu-action@v3\` + \`docker/setup-buildx-action@v3\` : installe les émulateurs CPU QEMU pour compiler du \`linux/arm64\` sur une machine \`x86_64\` et configure BuildKit.
- \`docker/metadata-action@v5\` (\`id: meta\`) : génère proprement les tags & labels OCI selon la branche/tag Git :
  - \`type=semver,pattern={{version}}\` : si le tag Git est \`v1.4.2\`, crée le tag Docker \`1.4.2\`.
  - \`type=sha,prefix=sha-\` : crée toujours un tag unique par commit (\`sha-9f21c3a\`).
  - \`type=raw,value=latest,enable={{is_default_branch}}\` : pose \`:latest\` **uniquement** sur la branche par défaut (\`main\`).
- **Pourquoi deux actions \`build-push-action\` ?**
  - Passe 1 : \`load: true\` charge l’image dans le démon Docker **local** du runner (sans pousser) afin que \`trivy-action\` puisse la scanner et **bloquer le pipeline** (\`exit-code: "1"\`) avant qu’une image vulnérable n’atteigne le registre !
  - Passe 2 : \`push: true\` + \`platforms: linux/amd64,linux/arm64\` réutilise les couches déjà en cache (\`cache-from: type=gha\` / \`cache-to: type=gha,mode=max\`) et publie le manifeste multi-arch sur \`ghcr.io\`.

### Job 3 : \`deploy-production\` & OIDC
- \`if: startsWith(github.ref, 'refs/tags/v')\` : ne s’exécute que lorsqu’un tag de version (\`v1.0.0\`, \`v2.1.3\`) est poussé.
- \`environment: name: production\` : déclenche une **pause d’approbation manuelle** (configurée dans *Settings → Environments → production*) et débloque les secrets réservés uniquement à la production.
- **Authentification Cloud OIDC sans clé secrète** (AWS/GCP/Azure) : en ajoutant \`permissions: id-token: write\`, GitHub délivre un jeton JWT éphémère à ce job précis pour obtenir des droits cloud temporaires sans jamais stocker de mot de passe statique dans \`secrets\`.

---

## 5. Syntaxe avancée PowerShell / Shell / Monorepo en CI (ex. Windows & Rust/Tauri)

Dans les workflows hybrides Linux/Windows (ex. build natif Windows + Android), on retrouve ces directives essentielles :
- \`shell: pwsh\` : force PowerShell Core (\`pwsh\`) sur **tous** les OS (plus homogène que \`powershell\` 5.1 ou \`cmd\`).
- \`$ErrorActionPreference = 'Stop'\` : oblige PowerShell à **arrêter immédiatement** le script si une cmdlet PowerShell échoue (équivalent de \`set -e\` en Bash).
- \`if ($LASTEXITCODE -ne 0) { throw "Build failed ($LASTEXITCODE)" }\` : **vital sous Windows !** En PowerShell, un programme externe (\`cargo\`, \`npm\`, script \`.ps1\`, \`.exe\`) qui retourne un code d’erreur ne déclenche PAS \`$ErrorActionPreference\` tout seul — il faut toujours tester \`$LASTEXITCODE\`.
- \`echo "::error::Message"\` / \`echo "::notice::Message"\` : commandes de workflow GitHub qui affichent des **annotations rouges ou bleues** directement sur la ligne du fichier ou le résumé de PR.
- \`Swatinem/rust-cache@v2\` avec \`workspaces: src-tauri -> target\` : indispensable dans un projet où Cargo vit dans un sous-dossier \`src-tauri/\` (monorepo Vite/React + Tauri) : indique à \`rust-cache\` où trouver \`Cargo.lock\` et \`target/\`.
`,
  },
  {
    id: 'cicd-09-gitlab-ci-complete',
    track: 'cicd',
    level: 'Avancé',
    title: '09 · GitLab CI/CD complet : .gitlab-ci.yml, Rules, DAG, Artifacts & Runners',
    shortTitle: 'GitLab CI/CD complet',
    summary:
      'Anatomie complète de .gitlab-ci.yml, rules vs only, DAG needs:, cache par lockfile, artifacts JUnit, Docker-in-Docker vs Kaniko, Review Apps et GitLab Runners.',
    tags: ['gitlab-ci', 'cicd', 'yaml', 'runners', 'docker'],
    markdown: `# 09 · GitLab CI/CD complet (\`.gitlab-ci.yml\`)

## 1. Architecture GitLab CI/CD & Runners

- **GitLab Server** orchestre les pipelines lus depuis \`.gitlab-ci.yml\` à la racine du dépôt.
- **GitLab Runners** (agents Go autonomes) exécutent chaque job dans un exécuteur :
  - \`docker\` (recommandé : environnement propre par job)
  - \`kubernetes\` (pods éphémères auto-scalés)
  - \`shell\` (directement sur la machine — attention aux résidus !)

\`\`\`bash
# Enregistrer un Runner Docker sur un serveur Linux
sudo gitlab-runner register \\
  --non-interactive \\
  --url "https://gitlab.com/" \\
  --token "$RUNNER_AUTHENTICATION_TOKEN" \\
  --executor "docker" \\
  --docker-image "alpine:3.21" \\
  --description "runner-docker-prod"
\`\`\`

---

## 2. Mots-clés essentiels de \`.gitlab-ci.yml\`

| Mot-clé | Rôle exact |
| :--- | :--- |
| \`stages\` | Ordre global des phases (\`lint\`, \`test\`, \`build\`, \`scan\`, \`deploy\`) |
| \`workflow: rules\` | Contrôle quand le **pipeline entier** démarre (évite les doublons branche + Merge Request !) |
| \`image\` / \`services\` | Image principale du job + conteneurs annexes (PostgreSQL, Redis, Docker-in-Docker) |
| \`rules:\` | Remplace les anciens \`only/except\` : \`if:\`, \`changes:\`, \`exists:\`, \`when: manual/always/on_failure\` |
| \`needs:\` | Crée un **DAG** (lance un job dès que sa dépendance exacte finit, sans attendre toute la stage) |
| \`cache:\` | Réutilise \`node_modules/\`, \`.venv/\`, \`target/\` entre pipelines (clé \`files: [package-lock.json]\`) |
| \`artifacts:\` | Conserve binaires, dist, rapports \`reports: junit:\` ou \`coverage_report:\` pour les jobs suivants & l’UI |
| \`environment:\` | Enregistre le déploiement (\`staging\`, \`production\`, ou dynamique \`review/$CI_COMMIT_REF_SLUG\`) + bouton Stop |
| \`resource_group:\` | Verrou mutuel : empêche 2 pipelines de déployer en même temps sur le même environnement ! |

---

## 3. Pipeline \`.gitlab-ci.yml\` complet (Test + Build Docker + Trivy + Deploy)

\`\`\`yaml
stages:
  - verify
  - package
  - security
  - deploy

variables:
  DOCKER_TLS_CERTDIR: "/certs"
  IMAGE_TAG: "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA"

workflow:
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS'
      when: never
    - if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH'
    - if: '$CI_COMMIT_TAG =~ /^v\\d+\\.\\d+\\.\\d+$/'

lint-and-test:
  stage: verify
  image: node:22-alpine
  services:
    - name: postgres:17-alpine
      alias: postgres
  variables:
    POSTGRES_DB: app_test
    POSTGRES_USER: ci
    POSTGRES_PASSWORD: ci_password
    DATABASE_URL: "postgres://ci:ci_password@postgres:5432/app_test"
  cache:
    key:
      files:
        - package-lock.json
    paths:
      - .npm/
    policy: pull-push
  script:
    - npm ci --cache .npm --prefer-offline
    - npm run check
    - npm run build
  artifacts:
    when: always
    expire_in: 7 days
    paths:
      - dist/

build-docker-image:
  stage: package
  needs: ["lint-and-test"]
  image: docker:27
  services:
    - docker:27-dind
  rules:
    - if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH || $CI_COMMIT_TAG'
  before_script:
    - echo "$CI_JOB_TOKEN" | docker login "$CI_REGISTRY" -u "$CI_REGISTRY_USER" --password-stdin
  script:
    - docker build --pull -t "$IMAGE_TAG" .
    - docker push "$IMAGE_TAG"
    - |
      if [ -n "$CI_COMMIT_TAG" ]; then
        docker tag "$IMAGE_TAG" "$CI_REGISTRY_IMAGE:$CI_COMMIT_TAG"
        docker push "$CI_REGISTRY_IMAGE:$CI_COMMIT_TAG"
      fi

trivy-container-scan:
  stage: security
  needs: ["build-docker-image"]
  image:
    name: aquasec/trivy:latest
    entrypoint: [""]
  rules:
    - if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH || $CI_COMMIT_TAG'
  script:
    - trivy image --exit-code 1 --severity CRITICAL --no-progress "$IMAGE_TAG"

deploy-staging:
  stage: deploy
  needs: ["build-docker-image", "trivy-container-scan"]
  image: alpine:3.21
  resource_group: staging-deploy
  environment:
    name: staging
    url: https://staging.exemple.com
  rules:
    - if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH'
  script:
    - echo "Déploiement automatique staging de $IMAGE_TAG"

deploy-production:
  stage: deploy
  needs: ["build-docker-image", "trivy-container-scan"]
  image: alpine:3.21
  resource_group: production-deploy
  environment:
    name: production
    url: https://app.exemple.com
  rules:
    - if: '$CI_COMMIT_TAG =~ /^v\\d+\\.\\d+\\.\\d+$/'
      when: manual
  allow_failure: false
  script:
    - echo "Déploiement production validé pour $CI_COMMIT_TAG ($IMAGE_TAG)"
\`\`\`

---

## 4. Explication détaillée bloc par bloc de \`.gitlab-ci.yml\`

1. **\`variables:\` globales & Docker-in-Docker TLS**
   - \`DOCKER_TLS_CERTDIR: "/certs"\` : quand on utilise le service \`docker:27-dind\`, le démon Docker démarre automatiquement en HTTPS avec des certificats TLS créés dans \`/certs\`. Le conteneur client \`docker:27\` lit ce même dossier partagé pour se connecter de façon chiffrée sans erreur de socket.
   - \`$CI_REGISTRY_IMAGE\` et \`$CI_COMMIT_SHORT_SHA\` : variables fournies gratuitement par GitLab (adresse du registre du projet + 8 premiers caractères du commit).
2. **\`workflow: rules\` (anti double-pipeline)**
   - Sans ce bloc, pousser un commit sur une branche liée à une Merge Request lance **2 pipelines** (1 pour la branche, 1 pour la MR).
   - La règle \`if: '$CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS' / when: never\` coupe le pipeline redondant de branche dès qu’une MR est ouverte !
3. **\`services: postgres\` + \`alias: postgres\`**
   - Contrairement à GitHub Actions (où un service écoute sur \`localhost\`), GitLab CI relie chaque job et ses services sur un **réseau Docker isolé** : on contacte donc la BDD via son **nom d’hôte DNS \`postgres:5432\`** défini par \`alias:\` !
4. **\`cache:\` avec \`key: files: [package-lock.json]\` & \`policy: pull-push\`**
   - Calcule une clé de cache basée sur le hash de \`package-lock.json\`. Si le fichier ne change pas, \`npm ci --cache .npm --prefer-offline\` réutilise les paquets locaux sans retélécharger depuis npmjs.org.
   - Sur un job qui n’installe pas de nouveaux paquets, mettez \`policy: pull\` pour économiser la ré-upload du cache en fin de job.
5. **\`artifacts: when: always / expire_in: 7 days\`**
   - \`when: always\` sauvegarde \`dist/\` ou vos rapports de tests **même si le job échoue** (indispensable pour consulter les logs/captures d’échec Playwright ou JUnit !) tout en purgeant automatiquement après 7 jours (\`expire_in\`).
6. **\`before_script: echo "$CI_JOB_TOKEN" | docker login ...\`**
   - \`$CI_JOB_TOKEN\` est un jeton temporaire généré **uniquement pour la durée du job** : aucune clé personnelle à créer ou renouveler pour pousser dans le GitLab Container Registry interne !
7. **Pourquoi \`entrypoint: [""]\` sur \`trivy-container-scan\` ?**
   - L’image officielle \`aquasec/trivy\` définit un \`ENTRYPOINT ["trivy"]\`. Or GitLab Runner lance les lignes \`script:\` dans un shell \`sh -c ...\`. Sans \`entrypoint: [""]\` qui réinitialise le point d’entrée, Docker exécuterait \`trivy sh -c "trivy image ..."\` et planterait immédiatement !
8. **\`needs:\`, \`resource_group:\`, \`when: manual\` & \`allow_failure: false\`**
   - \`needs: ["build-docker-image", "trivy-container-scan"]\` forme un **DAG** : \`deploy\` démarre dès la fin exacte de ces deux jobs sans attendre les autres jobs éventuels du stage \`security\`.
   - \`resource_group: production-deploy\` agit comme un **verrou mutex** : si deux tags sont poussés à 10 secondes d’intervalle, le second attend que le premier finisse complètement son déploiement.
   - \`when: manual\` combiné à \`allow_failure: false\` **bloque** le pipeline en attente d’un clic humain d’approbation sur GitLab avant de passer au vert complet.
`,
  },
  {
    id: 'cicd-10-multi-stack-pipelines',
    track: 'cicd',
    level: 'Intermédiaire',
    title: '10 · Pipelines CI/CD complets par Stack : Node/TS, Python, Rust/Tauri, Java & Oracle/SQL',
    shortTitle: 'Pipelines par Langage & SQL',
    summary:
      'Recettes CI complètes prêtes à copier pour TypeScript/Vite, Python (ruff+mypy+pytest), Rust/Tauri, Java Maven et migrations Oracle/PostgreSQL (Flyway & SQLcl).',
    tags: ['cicd', 'python', 'rust', 'oracle', 'typescript'],
    markdown: `# 10 · Pipelines CI/CD complets par Écosystème

## 1. TypeScript / Node.js / Vite
\`\`\`yaml
- uses: actions/setup-node@v4
  with: { node-version: 22, cache: npm }
- run: npm ci
- run: npx tsc --noEmit
- run: npm test
- run: npm run build
\`\`\`

---

## 2. Python (Ruff + Mypy + Pytest + Coverage bloquant)
\`\`\`yaml
- uses: actions/setup-python@v5
  with:
    python-version: "3.13"
    cache: pip
- run: |
    python -m pip install --upgrade pip
    pip install -r requirements.txt ruff mypy pytest pytest-cov
- run: ruff check .
- run: ruff format --check .
- run: mypy src
- run: pytest --cov=src --cov-fail-under=80 --junitxml=junit.xml
\`\`\`

---

## 3. Rust & Applications Desktop Tauri (Cross-Platform Linux/Windows/macOS)
\`\`\`yaml
jobs:
  rust-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
        with:
          components: rustfmt, clippy
      - uses: Swatinem/rust-cache@v2
      - run: cargo fmt --all -- --check
      - run: cargo clippy --workspace --all-targets -- -D warnings
      - run: cargo test --workspace --locked

  tauri-release:
    needs: [rust-check]
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-22.04, windows-latest, macos-latest]
    runs-on: \${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - uses: dtolnay/rust-toolchain@stable
      - uses: Swatinem/rust-cache@v2
      - name: Dépendances système Linux WebKitGTK
        if: matrix.os == 'ubuntu-22.04'
        run: |
          sudo apt-get update
          sudo apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf
      - run: npm ci
      - uses: tauri-apps/tauri-action@v0
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        with:
          tagName: v__VERSION__
          releaseName: "App v__VERSION__"
          args: \${{ matrix.args }}
\`\`\`

### Explication détaillée des commandes & options de ces stacks
- **Node/TS (\`tsc --noEmit\` vs \`npm run build\`)** : \`tsc --noEmit\` vérifie strictement tous les types TypeScript **sans écrire de fichiers** (\`Fail Fast\` en quelques secondes), alors que \`vite build\` génère le bundle minifié final de production.
- **Python (\`ruff\` + \`mypy\` + \`pytest --cov-fail-under=80 --junitxml=junit.xml\`)** :
  - \`ruff check .\` vérifie les erreurs/imports inutilisés ; \`ruff format --check .\` vérifie le formatage sans modifier les fichiers (échoue s’il n’est pas formaté).
  - \`pytest --cov=src --cov-fail-under=80\` échoue automatiquement si la couverture de tests tombe sous **80 %** ; \`--junitxml\` génère un rapport XML exploitable par GitHub/GitLab.
- **Rust & Tauri** :
  - \`dtolnay/rust-toolchain@stable\` avec \`components: rustfmt, clippy\` installe le compilateur officiel et les deux vérificateurs statiques.
  - \`cargo fmt --all -- --check\` échoue si le code Rust n’est pas formaté (\`cargo fmt\` non appliqué).
  - \`cargo clippy --workspace --all-targets -- -D warnings\` transforme **tout warning Clippy en erreur bloquante** (\`-D warnings\`) sur tout le workspace (librairies, binaires, tests, exemples via \`--all-targets\`).
  - \`cargo test --workspace --locked\` garantit que Cargo utilise **exactement** les versions figées dans \`Cargo.lock\` sans rien mettre à jour en cachette.
  - \`libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf\` : paquets natifs requis sur Ubuntu pour compiler la WebView Tauri et packager les AppImages.
  - \`tauri-apps/tauri-action@v0\` avec \`tagName: v__VERSION__\` lit automatiquement la version de \`package.json\`/\`tauri.conf.json\`, compile l’installeur natif de chaque OS (\`.exe\`/\`.msi\`, \`.dmg\`, \`.AppImage\`/\`.deb\`) et attache tous les binaires à la GitHub Release via \`GITHUB_TOKEN\`.

---

## 4. Bases de données Oracle / PostgreSQL en CI/CD (Migrations versionnées)

Ne **jamais** modifier une base de production à la main : chaque évolution de schéma passe par des scripts numérotés (\`V001__create_tables.sql\`, \`V002__add_indexes.sql\`) testés dans un conteneur éphémère en CI !

### Pipeline Flyway contre Oracle Free / PostgreSQL en CI
\`\`\`bash
# 1. Démarrer une base Oracle ou PostgreSQL jetable dans le runner CI
docker run -d --name db-ci \\
  -e ORACLE_PASSWORD=ci_secret \\
  -p 1521:1521 \\
  gvenzl/oracle-free:23-slim-faststart

# 2. Valider l'intégrité des checksums et appliquer toutes les migrations
docker run --rm --network host \\
  -v "$(pwd)/migrations:/flyway/sql:ro" \\
  flyway/flyway:11 \\
  -url="jdbc:oracle:thin:@//localhost:1521/FREEPDB1" \\
  -user=SYSTEM -password=ci_secret \\
  validate migrate info

# 3. Exécuter un test SQL*Plus / SQLcl de non-régression automatisé
cat <<'EOF' | sqlplus -S "app/pass@localhost:1521/FREEPDB1"
WHENEVER SQLERROR EXIT SQL.SQLCODE
SET SERVEROUTPUT ON
BEGIN
  DBMS_OUTPUT.PUT_LINE('Verification package PL/SQL OK');
END;
/
EXIT 0;
EOF
\`\`\`

### Explication détaillée des options Oracle / Flyway ci-dessus
- \`--network host\` sur le conteneur \`flyway\` : lui permet de joindre directement \`localhost:1521\` du runner où écoute le conteneur \`db-ci\`.
- \`validate migrate info\` (3 commandes Flyway enchaînées) :
  - \`validate\` vérifie qu’aucun ancien script SQL déjà appliqué n’a été modifié en douce (checksum SHA).
  - \`migrate\` applique uniquement les nouveaux scripts \`V0xx__...\`.
  - \`info\` imprime le tableau complet d’état de toutes les migrations dans les logs CI.
- \`cat <<'EOF' | sqlplus -S ...\` :
  - \`'EOF'\` entre guillemets simples empêche Bash d’interpréter d’éventuels \`$VAR\` à l’intérieur du script SQL.
  - \`-S\` (Silent) supprime les bannières SQL\*Plus pour n’afficher que la sortie utile.
  - \`WHENEVER SQLERROR EXIT SQL.SQLCODE\` : **indispensable en CI !** Sans cette ligne, SQL\*Plus continue même après une erreur Oracle \`ORA-xxxx\` et renvoie \`0\` (le job CI passerait vert malgré une erreur SQL !).
  - Le \`/\` seul sur une ligne après \`END;\` déclenche l’exécution effective du bloc PL/SQL dans SQL\*Plus.

> [!WARNING] Règle d’or des migrations sans coupure (Expand & Contract)
> Pour déployer sans bloquer les anciennes instances API pendant le rolling update : ne supprimez/renommez **jamais** une colonne en 1 seule fois. Ajoutez d’abord la nouvelle colonne (\`Expand\`), déployez le code écrivant dans les deux, migrez les données, puis supprimez l’ancienne colonne au déploiement suivant (\`Contract\`).
`,
  },
  {
    id: 'cicd-11-deploy-strategies-k8s-proxy',
    track: 'cicd',
    level: 'Production & Sécurité',
    title: '11 · Déploiement Continu Zero-Downtime, Nginx/Traefik, Kubernetes & Rollbacks',
    shortTitle: 'Déploiement Zero-Downtime & Rollback',
    summary:
      'Stratégies Recreate/Rolling/Blue-Green/Canary, script de déploiement SSH + Docker Compose sûr, Traefik HTTPS auto, fondamentaux Kubernetes (Deployment/Ingress/Probes) et rollback rapide.',
    tags: ['cd', 'zero-downtime', 'traefik', 'kubernetes', 'rollback'],
    markdown: `# 11 · Déploiement Continu Zero-Downtime, Reverse Proxy & Rollback

## 1. Comparatif des Stratégies de Déploiement

| Stratégie | Coupure de service ? | Coût infra | Rollback | Principe |
| :--- | :--- | :--- | :--- | :--- |
| **Recreate** | Oui (quelques sec/min) | 1x | Moyen | Stoppe tout l’ancien, démarre le nouveau (à réserver à la dev/staging) |
| **Rolling Update** | **Non** | 1x (+1 pod) | Rapide | Remplace les instances une par une dès que \`ready == true\` |
| **Blue / Green** | **Non** (bascule instantanée) | **2x** | **< 1 sec** | 2 environnements identiques ; le Load Balancer bascule 100% du trafic de Blue → Green |
| **Canary Release** | **Non** | ~1.1x | Très rapide | Envoie 5% → 25% → 100% du trafic réel vers la nouvelle version en surveillant les erreurs HTTP 5xx |

\`\`\`mermaid
flowchart LR
  LB["Load Balancer / Reverse Proxy"] -->|95% trafic| V1["Blue v1.4.0 (Actuel)"]
  LB -->|5% trafic Canary| V2["Green v1.5.0 (Nouveau)"]
\`\`\`

---

## 2. Déploiement automatisé SSH + Docker Compose (Sans coupure avec \`--wait\`)

\`\`\`bash
# Script exécuté côté serveur depuis GitHub Actions / GitLab CI via SSH
set -euo pipefail

cd /opt/mon-app
export IMAGE_TAG="\${1:?Tag ou digest obligatoire}"

# 1. Authentification registre et pull AVANT d'arrêter l'ancien service
docker compose pull api

# 2. Remplacement propre : attend que le HEALTHCHECK passe avant de valider
docker compose up -d --wait --remove-orphans api

# 3. Smoke test HTTP externe immédiat ; si KO, rollback automatique !
if ! curl -fsS --retry 5 --retry-delay 2 https://app.exemple.com/health; then
  echo "ERREUR HEALTHCHECK -> Rollback automatique !" >&2
  IMAGE_TAG="$PREVIOUS_IMAGE_TAG" docker compose up -d --wait api
  exit 1
fi

# 4. Conserver les 3 dernières images pour rollback instantané hors-ligne
docker image prune -f --filter "until=72h"
\`\`\`

### Explication ligne par ligne du script SSH de déploiement
- \`set -euo pipefail\` : mode strict Bash indispensable en CI/CD :
  - \`-e\` : arrête immédiatement le script à la moindre commande retournant un code $\\neq 0$.
  - \`-u\` : fait échouer le script si une variable n’est pas définie (évite un \`rm -rf /$UNSET_VAR\` catastrophique !).
  - \`-o pipefail\` : dans un pipe \`cmd1 | cmd2\`, échoue si \`cmd1\` échoue même si \`cmd2\` réussit.
- \`export IMAGE_TAG="\${1:?Tag ou digest obligatoire}"\` : exige que le 1er argument du script soit non vide ; sinon affiche le message d’erreur et quitte immédiatement.
- \`docker compose pull api\` **avant** \`up\` : télécharge l’image pendant que l’ancienne version sert toujours les utilisateurs (temps d’indisponibilité réduit à la seule bascule).
- \`docker compose up -d --wait --remove-orphans api\` : remplace le conteneur et **attend** que son \`HEALTHCHECK\` passe au vert avant de continuer vers le smoke test.
- \`curl -fsS --retry 5 --retry-delay 2\` : \`-f\` fait échouer \`curl\` sur HTTP 404/500 (sinon \`curl\` retourne 0 même sur erreur 500 !), \`-sS\` masque la barre de progression tout en affichant l’erreur réseau éventuelle, et \`--retry 5\` tolère 10 s de chauffe.
- \`>&2\` : envoie le message d’alerte sur \`stderr\` (flux erreur) puis restaure \`$PREVIOUS_IMAGE_TAG\` et quitte avec \`exit 1\` pour signaler l’échec au pipeline CI.

---

## 3. Reverse Proxy Traefik v3 (HTTPS Let’s Encrypt automatique devant Docker)

\`\`\`yaml
services:
  traefik:
    image: traefik:v3.3
    command:
      - "--providers.docker=true"
      - "--providers.docker.exposedbydefault=false"
      - "--entrypoints.web.address=:80"
      - "--entrypoints.web.http.redirections.entrypoint.to=websecure"
      - "--entrypoints.websecure.address=:443"
      - "--certificatesresolvers.le.acme.tlschallenge=true"
      - "--certificatesresolvers.le.acme.email=ops@exemple.com"
      - "--certificatesresolvers.le.acme.storage=/letsencrypt/acme.json"
    ports: ["80:80", "443:443"]
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - letsencrypt_data:/letsencrypt

  api:
    image: ghcr.io/mon-org/api:1.5.0
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.api.rule=Host(\`api.exemple.com\`)"
      - "traefik.http.routers.api.entrypoints=websecure"
      - "traefik.http.routers.api.tls.certresolver=le"
      - "traefik.http.services.api.loadbalancer.server.port=3000"
\`\`\`

### Explication des directives Traefik ci-dessus
- \`--providers.docker=true\` : Traefik écoute en direct les événements Docker pour découvrir les nouveaux conteneurs sans recharger de configuration manuelle.
- \`--providers.docker.exposedbydefault=false\` : **sécurité essentielle** — aucun conteneur (PostgreSQL, Redis, interne) n’est exposé sur Internet sauf s’il déclare explicitement le label \`traefik.enable=true\`.
- \`redirections.entrypoint.to=websecure\` : redirige tout trafic HTTP (:80) vers HTTPS (:443).
- \`acme.tlschallenge=true\` + \`storage=/letsencrypt/acme.json\` : obtient et renouvelle automatiquement les certificats TLS gratuits Let’s Encrypt et les persiste dans le volume \`letsencrypt_data\`.
- \`/var/run/docker.sock:ro\` : monté en **lecture seule (\`:ro\`)** pour limiter l’exposition du démon.
- \`loadbalancer.server.port=3000\` : indique à Traefik vers quel port interne du conteneur \`api\` router les requêtes HTTPS entrantes.

---

## 4. Fondamentaux Kubernetes pour la CI/CD

### Manifeste \`Deployment\` avec Rolling Update & Probes obligatoires
\`\`\`yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-prod
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 0                    # Aucune perte de capacité pendant le déploiement !
      maxSurge: 1
  selector:
    matchLabels: { app: api-prod }
  template:
    metadata:
      labels: { app: api-prod }
    spec:
      securityContext:
        runAsNonRoot: true
        runAsUser: 10001
      containers:
        - name: api
          image: ghcr.io/mon-org/api:sha-9f21c3a
          ports: [{ containerPort: 3000 }]
          readinessProbe:                  # Trafic envoyé UNIQUEMENT si OK
            httpGet: { path: /readyz, port: 3000 }
            initialDelaySeconds: 5
            periodSeconds: 5
          livenessProbe:                   # Redémarre le pod si bloqué
            httpGet: { path: /healthz, port: 3000 }
            initialDelaySeconds: 15
            periodSeconds: 15
          resources:
            requests: { cpu: "100m", memory: "128Mi" }
            limits: { cpu: "500m", memory: "512Mi" }
\`\`\`

### Explication détaillée des champs Kubernetes ci-dessus
- \`maxUnavailable: 0\` + \`maxSurge: 1\` sur 3 réplicas : Kubernetes crée d’abord **1 nouveau pod (4e)**, attend que sa \`readinessProbe\` passe, puis éteint un ancien pod — il y a donc **toujours au moins 3 pods sains actifs** (zéro coupure).
- \`securityContext: runAsNonRoot: true / runAsUser: 10001\` : bloque le démarrage si l’image essaie de tourner en \`root\`.
- \`image: ...:sha-9f21c3a\` : tag immuable de commit (on ne met **jamais** \`:latest\` en Kubernetes car un redémarrage de pod pourrait tirer une version différente silencieusement).
- **Différence vitale \`readinessProbe\` vs \`livenessProbe\`** :
  - \`readinessProbe\` (\`/readyz\`) : détermine si le pod reçoit du **trafic utilisateur**. S’il échoue temporairement (ex. pic de charge ou reconnexion BDD), Kubernetes le retire du Service Load Balancer **sans le tuer**.
  - \`livenessProbe\` (\`/healthz\`) : vérifie si le processus est **vivant** (pas en deadlock). En cas d’échec répété, Kubernetes tue et **redémarre** le pod.
- \`resources.requests\` vs \`limits\` :
  - \`requests\` (\`100m\` = 0.1 CPU, \`128Mi\` RAM) : ressources **garanties** pour placer le pod sur un nœud libre.
  - \`limits\` : plafond maximal strict (\`OOMKilled\` si la RAM dépasse \`512Mi\`, bridage temps CPU si \`> 500m\`).

### Commandes \`kubectl\` indispensables après un déploiement CD
\`\`\`bash
kubectl apply -f k8s/
kubectl rollout status deployment/api-prod --timeout=120s
kubectl rollout history deployment/api-prod
kubectl rollout undo deployment/api-prod                     # Rollback instantané version N-1 !
kubectl get pods -l app=api-prod -o wide
kubectl logs -l app=api-prod --tail=100 -f
kubectl describe pod <pod-name>                              # Indispensable pour comprendre CrashLoopBackOff / ImagePullBackOff
\`\`\`
`,
  },
  {
    id: 'cicd-12-devsecops-cheatsheet',
    track: 'cicd',
    level: 'Production & Sécurité',
    title: '12 · DevSecOps, Chaîne d’Approvisionnement & Mémo Ultime Commandes',
    shortTitle: 'DevSecOps & Mémo Commandes',
    summary:
      'Shift-Left Security complet (Gitleaks, Trivy, Semgrep, Hadolint, Actionlint, Cosign/SBOM), métriques DORA et aide-mémoire complet de toutes les commandes.',
    tags: ['devsecops', 'securite', 'cheatsheet', 'docker', 'cicd'],
    markdown: `# 12 · DevSecOps, Supply Chain & Mémo Commandes Complet

## 1. Contrôles de Sécurité Shift-Left (à intégrer dans chaque pipeline)

| Couche | Menace couverte | Outil standard | Commande CI exacte |
| :--- | :--- | :--- | :--- |
| **Secrets** | Clés API, mots de passe commités | **Gitleaks** | \`gitleaks detect --source . --verbose --redact\` |
| **Code (SAST)** | Injections SQL, XSS, RCE | **Semgrep / CodeQL** | \`semgrep scan --config auto --error\` |
| **Dépendances (SCA)** | CVE connues dans npm/pip/cargo | **Audit natif** | \`npm audit --audit-level=high\` / \`cargo audit\` / \`pip-audit\` |
| **Dockerfile Lint** | \`latest\`, \`root\`, cache sale | **Hadolint** | \`hadolint Dockerfile\` |
| **Workflow Lint** | Injection bash via \`github.event\` | **Actionlint** | \`actionlint\` |
| **Conteneur / IaC** | OS/librairies vulnérables, K8s non sûr | **Trivy** | \`trivy fs --scanners vuln,misconfig,secret .\` |
| **Signature / SBOM** | Falsification d’image (Supply Chain) | **Cosign + Syft** | \`cosign sign image@sha256:...\` |

> [!CAUTION] Vulnérabilité classique GitHub Actions : Injection de Script !
> Ne **jamais** interpoler directement \`\${{ github.event.pull_request.title }}\` ou \`\${{ github.head_ref }}\` dans un bloc \`run:\` bash ! Un attaquant peut nommer sa PR \`"; curl ... #\` et exécuter du code arbitraire sur le runner. Passez-les toujours via \`env: PR_TITLE: \${{ ... }}\` et quotez \`"$PR_TITLE"\`.

### Épinglage sécurisé des Actions GitHub tierces
\`\`\`yaml
# Vulnérable si le tag v4 du mainteneur tiers est compromis :
- uses: actions/checkout@v4

# Sécurisé (recommandé en production / entreprise) : SHA exact immuable
- uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
\`\`\`

---

## 2. Les 4 Métriques DORA pour piloter la performance DevOps
1. **Deployment Frequency** : fréquence des déploiements en production.
2. **Lead Time for Changes** : temps entre un \`git commit\` et son arrivée en production.
3. **Change Failure Rate** : % de déploiements causant un incident ou un rollback.
4. **MTTR (Mean Time to Recovery)** : temps moyen pour restaurer le service après incident.

---

## 3. Mémo Ultime — Toutes les commandes à connaître

\`\`\`bash
# ======================== DOCKER ========================
docker ps -a                                 # Tous les conteneurs
docker run -d --name c1 -p 8080:80 nginx     # Lancer un conteneur détaché
docker exec -it c1 sh                        # Entrer dans le conteneur actif
docker logs -f --tail 50 c1                  # Logs temps réel
docker inspect -f '{{.State.OOMKilled}}' c1  # Diagnostic OOM / état JSON
docker stats --no-stream                     # CPU / RAM live
docker build -t app:1.0 .                    # Build image depuis Dockerfile
docker buildx build --platform linux/amd64,linux/arm64 -t org/app:1.0 --push .
docker history --no-trunc app:1.0            # Inspecter les couches
docker volume ls && docker network ls        # Stockage & réseaux
docker system df -v                          # Espace disque consommé
docker system prune -af                      # Nettoyer caches/conteneurs/images inutilisés

# ==================== DOCKER COMPOSE ====================
docker compose up -d --build --wait          # Démarrer & attendre HEALTHCHECK
docker compose down                          # Arrêter & supprimer conteneurs/réseaux
docker compose ps && docker compose logs -f  # État & logs agrégés
docker compose exec api sh                   # Shell dans le service api
docker compose run --rm api pytest           # Tâche ponctuelle jetable
docker compose config                        # Vérifier YAML + variables .env résolues

# ========================= GIT ==========================
git status -sb && git log --oneline --graph -n 15
git switch -c feat/ma-feature
git add -p && git commit -m "feat: description"
git fetch --prune && git rebase origin/main
git push --force-with-lease origin feat/ma-feature
git revert <sha>                             # Annuler un commit sans réécrire l'historique
git tag -a v1.0.0 -m "Release" && git push origin v1.0.0

# ================== GITHUB CLI & KUBE ===================
gh workflow list                             # Lister les workflows Actions
gh workflow run ci.yml -f env=staging        # Déclencher manuellement depuis le terminal
gh run watch                                 # Suivre un pipeline CI en direct dans le terminal
gh run view --log-failed                     # Afficher uniquement les logs du step en échec
kubectl rollout status deployment/api-prod   # Suivre mise à jour K8s
kubectl rollout undo deployment/api-prod     # Rollback instantané
\`\`\`
`,
  },
];
