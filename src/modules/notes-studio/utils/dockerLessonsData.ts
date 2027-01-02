export interface DevopsLessonEntry {
  id: string;
  track: 'docker' | 'cicd';
  level: 'Fondamentaux' | 'Intermédiaire' | 'Avancé' | 'Production & Sécurité';
  title: string;
  shortTitle: string;
  summary: string;
  tags: string[];
  markdown: string;
}

export const DOCKER_LESSONS_CATALOG: DevopsLessonEntry[] = [
  {
    id: 'docker-01-architecture-containers',
    track: 'docker',
    level: 'Fondamentaux',
    title: '01 · Docker : Architecture interne & Cycle de vie complet des Conteneurs',
    shortTitle: 'Docker : Architecture & Conteneurs',
    summary:
      'Moteur dockerd/containerd/runc, Namespaces, Cgroups, Overlay2, anatomie complète de docker run et toutes les commandes de gestion des conteneurs.',
    tags: ['docker', 'conteneurs', 'linux', 'devops', 'commandes'],
    markdown: `# 01 · Docker : Architecture interne & Cycle de vie complet des Conteneurs

## 1. Machine Virtuelle (VM) vs Conteneur Docker

| Critère | Machine Virtuelle (VM) | Conteneur Docker |
| :--- | :--- | :--- |
| **Noyau (Kernel)** | OS invité complet avec son propre noyau | Partage le **noyau Linux de l’hôte** |
| **Isolation** | Hyperviseur matériel (KVM, VMware, Hyper-V) | **Namespaces** + **Cgroups** Linux |
| **Taille typique** | Plusieurs Go (2 Go à 20 Go) | Quelques Mo à ~300 Mo |
| **Temps de démarrage** | 20 à 90 secondes | **Quelques millisecondes à < 1 s** |
| **Surcoût RAM/CPU** | Élevé (OS complet par VM) | Quasi nul (processus isolés) |

> [!IMPORTANT] Sous Windows et macOS
> Docker ne tourne pas nativement sur le noyau Windows ou macOS : **Docker Desktop** (ou OrbStack / Rancher Desktop) lance une micro-VM Linux transparente (via **WSL2** sous Windows ou Virtualization.framework sous macOS) pour exécuter le démon Linux.

---

## 2. Architecture interne du moteur Docker (OCI)

\`\`\`mermaid
flowchart LR
  CLI["CLI (docker run / build / ps)"] -->|API REST via /var/run/docker.sock| DAEMON["dockerd (Docker Engine)"]
  DAEMON -->|gRPC| CTRD["containerd (Cycle de vie & Images)"]
  CTRD -->|Fork par conteneur| SHIM["containerd-shim (Survit au redémarrage de dockerd)"]
  SHIM -->|OCI Runtime Spec| RUNC["runc (Crée Namespaces & Cgroups)"]
  RUNC --> PROC["Processus Conteneur (PID 1 isolé)"]
\`\`\`

### Les 3 piliers noyau Linux d’un conteneur
1. **Namespaces (Isolation de visibilité)** :
   - \`pid\` : le conteneur ne voit que ses propres processus (son programme principal est **PID 1**).
   - \`net\` : pile réseau dédiée (interfaces \`eth0\`, IP, table de routage, ports).
   - \`mnt\` : système de fichiers racine isolé (\`/\`).
   - \`uts\` : nom d’hôte (\`hostname\`) dédié.
   - \`ipc\` : mémoire partagée / sémaphores isolés.
   - \`user\` : mapping des UID/GID (permet \`root\` dans le conteneur = utilisateur non privilégié sur l’hôte).
2. **Control Groups — Cgroups v1/v2 (Limitation des ressources)** :
   - Plafonne la RAM (\`--memory\`), le CPU (\`--cpus\`), les E/S disque et le nombre de processus (\`--pids-limit\` contre les fork-bombs).
3. **Union File System (\`overlay2\`)** :
   - Empile les couches **en lecture seule** de l’image (\`lowerdir\`) et ajoute **1 couche fine en lecture-écriture** (\`upperdir\`) propre à chaque conteneur via Copy-on-Write (CoW).

---

## 3. Installation & Vérification système

\`\`\`bash
# Vérifier client + serveur (démon), version API et architecture
docker version

# Diagnostic complet : driver stockage, cgroups, CPU, RAM, plugins Buildx/Compose
docker info

# Vérifier les contextes actifs (local vs serveur SSH distant vs Docker Desktop)
docker context ls
docker context use default

# Linux (systemd) : activer le démon et autoriser son utilisateur sans sudo
sudo systemctl enable --now docker containerd
sudo usermod -aG docker "$USER"
# Puis se déconnecter/reconnecter (ou newgrp docker)
\`\`\`

### Fichier de configuration global du démon (\`/etc/docker/daemon.json\`)
\`\`\`json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "storage-driver": "overlay2",
  "live-restore": true,
  "default-address-pools": [
    { "base": "172.30.0.0/16", "size": 24 }
  ]
}
\`\`\`
> \`"live-restore": true\` garde les conteneurs en vie même si \`dockerd\` redémarre lors d’une mise à jour.

---

## 4. Anatomie complète de \`docker run\` (tous les flags indispensables)

\`\`\`bash
docker run \\
  --name api-prod \\                          # Nom unique lisible du conteneur
  -d \\                                      # Mode détaché (arrière-plan)
  --restart unless-stopped \\                # Politique de redémarrage auto
  -p 127.0.0.1:8080:3000 \\                  # Port hôte (localhost uniquement) -> port conteneur
  --network app-net \\                       # Réseau bridge personnalisé (DNS interne actif)
  -v app_data:/var/lib/app \\                # Volume nommé persistant
  -v "$(pwd)/config.json:/app/config.json:ro" \\ # Bind mount en lecture seule (:ro)
  -e NODE_ENV=production \\                  # Variable d'environnement unitaire
  --env-file .env.prod \\                    # Chargement en masse depuis fichier .env
  -w /app \\                                 # Dossier de travail (PWD) à l'exécution
  -u 1001:1001 \\                            # UID:GID non-root
  --memory 512m \\                           # Limite stricte RAM (OOMKill si dépassée)
  --memory-swap 512m \\                      # Interdit le swap (512m = RAM seule)
  --cpus 1.5 \\                              # Quota max 1.5 cœur CPU
  --pids-limit 128 \\                        # Plafond processus/threads
  --read-only \\                             # Racine du conteneur en lecture seule
  --tmpfs /tmp:rw,noexec,nosuid,size=64m \\  # Zone temporaire volatile en RAM
  --cap-drop ALL \\                          # Retire toutes les capacités noyau Linux
  --cap-add NET_BIND_SERVICE \\              # Réautorise uniquement les ports < 1024 si besoin
  --security-opt no-new-privileges:true \\   # Empêche toute élévation de privilèges
  --health-cmd "curl -fsS http://localhost:3000/health || exit 1" \\
  --health-interval 15s \\
  --health-timeout 3s \\
  --health-retries 3 \\
  --health-start-period 20s \\
  --log-opt max-size=20m \\
  --log-opt max-file=5 \\
  mon-org/mon-api:1.4.2 \\
  node dist/server.js                       # Surcharge optionnelle de CMD
\`\`\`

### Politiques \`--restart\` comparées
| Valeur | Comportement |
| :--- | :--- |
| \`no\` | Ne redémarre jamais (défaut) |
| \`on-failure:5\` | Redémarre uniquement si le code de sortie $\\neq 0$ (max 5 essais) |
| \`always\` | Redémarre toujours, y compris au boot du démon même après \`docker stop\` manuel |
| \`unless-stopped\` | **Recommandé en production** : redémarre au crash/boot sauf si arrêté manuellement |

---

## 5. Toutes les commandes du cycle de vie d’un conteneur

\`\`\`mermaid
stateDiagram-v2
  [*] --> Created : docker create
  Created --> Running : docker start
  [*] --> Running : docker run
  Running --> Paused : docker pause
  Paused --> Running : docker unpause
  Running --> Exited : docker stop / fin PID 1
  Running --> Exited : docker kill (SIGKILL)
  Exited --> Running : docker start / restart
  Exited --> [*] : docker rm
\`\`\`

### Référence complète des commandes Conteneurs

\`\`\`bash
# 1. Lister les conteneurs
docker ps                                  # Uniquement ceux en cours d'exécution
docker ps -a                               # Tous (Running + Exited + Created)
docker ps -aq                              # Uniquement les IDs (pratique pour scripter)
docker ps --filter "status=exited" --filter "name=api"
docker ps --format "table {{.Names}}\\t{{.Status}}\\t{{.Ports}}"

# 2. Exécuter une commande DANS un conteneur actif
docker exec -it api-prod sh                # Shell interactif (ou bash)
docker exec -it -u 0 api-prod sh           # Forcer root pour déboguer
docker exec api-prod env                   # Inspecter les variables d'env actives

# 3. Logs & Diagnostics temps réel
docker logs api-prod                       # Tous les logs stdout/stderr
docker logs -f --tail 100 -t api-prod      # Suivre en direct les 100 dernières lignes + timestamps
docker logs --since "2027-01-01T10:00:00" --until 30m api-prod

# 4. Inspection profonde (JSON & Go templates)
docker inspect api-prod
docker inspect -f '{{.State.Status}} (Exit={{.State.ExitCode}}, OOM={{.State.OOMKilled}})' api-prod
docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' api-prod

# 5. Métriques, processus, ports et fichiers
docker stats                               # CPU / RAM / Net / Disk I/O en direct
docker stats --no-stream --format "table {{.Name}}\\t{{.CPUPerc}}\\t{{.MemUsage}}"
docker top api-prod                        # Liste des processus OS vus depuis l'hôte
docker port api-prod                       # Mapping des ports exposés
docker diff api-prod                       # Fichiers A(Ajoutés), C(Modifiés), D(Supprimés) dans upperdir
docker cp ./dump.sql pg-db:/tmp/dump.sql   # Copier Hôte -> Conteneur
docker cp api-prod:/app/logs/app.log .     # Copier Conteneur -> Hôte

# 6. Arrêt, Pause, Snapshot, Nettoyage
docker stop -t 15 api-prod                 # Envoie SIGTERM puis SIGKILL après 15s (défaut 10s)
docker kill -s SIGUSR1 api-prod            # Envoie un signal UNIX précis (défaut SIGKILL)
docker restart api-prod                    # Stop + Start propre
docker pause api-prod && docker unpause api-prod   # Gèle les processus (cgroups freezer)
docker wait api-prod                       # Bloque le shell jusqu'à l'arrêt et retourne l'Exit Code
docker rename ancien_nom nouveau_nom
docker update --memory 1g --cpus 2 api-prod # Modifie les limites cgroups À CHAUD sans redémarrer
docker commit -m "etat debug" api-prod debug-img:v1 # Créer une image depuis un conteneur (dépannage uniquement)
docker rm api-prod                         # Supprimer un conteneur arrêté
docker rm -f api-prod                      # Forcer arrêt + suppression
docker rm -v api-prod                      # Supprimer conteneur + ses volumes anonymes
docker container prune -f                  # Supprimer TOUS les conteneurs arrêtés
\`\`\`

> [!WARNING] Différence critique \`docker attach\` vs \`docker exec\`
> \`docker attach\` vous connecte directement au flux stdin/stdout du **PID 1** : faire \`Ctrl+C\` arrête le conteneur (sauf avec \`Ctrl+P Ctrl+Q\`). Utilisez **toujours \`docker exec -it <nom> sh\`** pour ouvrir un terminal secondaire sans risquer de tuer le service !
`,
  },
  {
    id: 'docker-02-images-dockerfile-multistage',
    track: 'docker',
    level: 'Intermédiaire',
    title: '02 · Docker : Images, Couches, Dockerfile exhaustif & Multi-Stage Builds',
    shortTitle: 'Dockerfile & Multi-Stage Builds',
    summary:
      'Toutes les commandes d’images, chaque instruction Dockerfile détaillée (ARG vs ENV, ENTRYPOINT vs CMD, mounts BuildKit), .dockerignore et 4 Dockerfiles multi-stage complets.',
    tags: ['docker', 'dockerfile', 'multistage', 'buildkit', 'images'],
    markdown: `# 02 · Docker : Images, Couches, Dockerfile exhaustif & Multi-Stage Builds

## 1. Anatomie d’une image & Système de cache en couches

Une image Docker est un assemblage ordonné de **couches en lecture seule** identifiées par leur condensat cryptographique SHA-256 :
- Chaque instruction \`FROM\`, \`RUN\`, \`COPY\`, \`ADD\` crée une nouvelle couche.
- **Règle d’or du cache** : dès qu’une couche change (ex. un fichier copié ou une ligne \`RUN\`), **toutes les couches suivantes sont invalidées** et recalculées.
- **Conséquence pratique** : toujours copier et installer les **dépendances** (\`package.json\`, \`requirements.txt\`, \`Cargo.toml\`, \`pom.xml\`) **AVANT** de copier tout le code source (\`COPY . .\`).

---

## 2. Toutes les commandes de gestion des Images

\`\`\`bash
# Télécharger une image depuis un registre
docker pull nginx:1.27-alpine
docker pull --platform linux/amd64 postgres:17-alpine
docker pull ghcr.io/mon-org/mon-app:1.2.0

# Lister les images locales
docker images
docker images -a --digests                 # Inclut couches intermédiaires et SHA256
docker image ls --filter "dangling=true"   # Images orphelines (<none>)

# Construire une image depuis un Dockerfile
docker build -t mon-app:1.0.0 .
docker build -f Dockerfile.prod -t registry.ex.com/app:1.0 -t registry.ex.com/app:latest .
docker build --no-cache --pull -t mon-app:fresh .
docker build --build-arg APP_VERSION=2.1.0 --target runner -t mon-app:prod .
docker build --progress=plain .            # Affiche la sortie brute complète de chaque étape

# Tagger et publier vers un registre
docker tag mon-app:1.0.0 ghcr.io/user/mon-app:1.0.0
docker push ghcr.io/user/mon-app:1.0.0

# Inspecter couches, historique et taille réelle
docker history --no-trunc mon-app:1.0.0
docker image inspect mon-app:1.0.0

# Transport hors-ligne (air-gapped) sans registre : save/load vs export/import
docker save -o mon-app_1.0.tar mon-app:1.0.0      # Conserve TOUTES les couches + métadonnées (CMD/ENV)
docker load -i mon-app_1.0.tar                     # Restaure l'image complète avec ses tags

# Nettoyage
docker rmi mon-app:1.0.0                   # Supprime un tag / une image
docker image prune                         # Supprime les images orphelines <none>
docker image prune -a --filter "until=168h" # Supprime les images inutilisées > 7 jours
docker system df -v                        # Audit complet disque : images, conteneurs, volumes, cache build
docker system prune -a --volumes           # Grand ménage total (DANGER : supprime volumes non rattachés)
\`\`\`

---

## 3. Référence exhaustive de TOUTES les instructions \`Dockerfile\`

| Instruction | Rôle exact | Piège fréquent / Bonne pratique |
| :--- | :--- | :--- |
| \`# syntax=docker/dockerfile:1\` | Active le parser BuildKit moderne | À mettre en **ligne 1** pour débloquer \`--mount=type=cache/secret\` |
| \`FROM img:tag AS stage\` | Définit l’image de base | Pinner la version (\`node:22-alpine\`), éviter \`latest\` en prod |
| \`ARG VAR=defaut\` | Variable **uniquement au build** | Disparait au runtime (sauf si re-déclarée avec \`ENV VAR=$VAR\`) |
| \`ENV KEY=val\` | Variable persistante **build + runtime** | Ne **jamais** y stocker de secret / mot de passe (visible dans \`docker history\`) |
| \`WORKDIR /app\` | Crée et change le dossier courant | Préférer à \`RUN cd ...\` ; toujours un chemin absolu |
| \`COPY src dest\` | Copie fichiers locaux ou d’un autre stage (\`--from=builder\`) | Utiliser \`--chown=1001:1001\` dès la copie pour éviter de dupliquer la couche |
| \`ADD src dest\` | Comme \`COPY\`, mais extrait les \`.tar.gz\` et télécharge les URLs | Préférer \`COPY\` (comportement prévisible) |
| \`RUN cmd\` | Exécute au build et fige le résultat dans une couche | Regrouper \`apt-get update && apt-get install -y --no-install-recommends ... && rm -rf /var/lib/apt/lists/*\` |
| \`EXPOSE 8080\` | Métadonnée documentaire de port écouté | Ne publie PAS le port (il faut \`-p\` ou \`ports:\`) |
| \`USER appuser\` | Bascule l’UID/GID pour les \`RUN\`, \`CMD\`, \`ENTRYPOINT\` suivants | Toujours passer en utilisateur **non-root** avant \`CMD\` |
| \`HEALTHCHECK\` | Commande périodique vérifiant l’état réel du service | Permet à \`depends_on: service_healthy\` d’attendre le démarrage |
| \`VOLUME ["/data"]\` | Crée un point de montage anonyme auto | Éviter dans un \`Dockerfile\` sauf nécessité : empêche les \`RUN\` suivants de modifier ce dossier |
| \`STOPSIGNAL SIGTERM\` | Signal envoyé par \`docker stop\` au PID 1 | Nginx utilise \`SIGQUIT\`, PostgreSQL \`SIGINT\`/\`SIGTERM\` |
| \`SHELL ["/bin/bash", "-o", "pipefail", "-c"]\` | Change l’interpréteur de \`RUN\` forme shell | Capture les erreurs dans les pipes \`cmd1 \\| cmd2\` |
| \`ENTRYPOINT [...]\` | Exécutable **principal** du conteneur | Toujours en **forme exec JSON** (\`["/app/bin"]\`) pour recevoir \`SIGTERM\` |
| \`CMD [...]\` | Arguments par défaut de \`ENTRYPOINT\` (ou commande par défaut) | Surchargeable en fin de \`docker run image <nouvelle_cmd>\` |

### Interaction exacte \`ENTRYPOINT\` + \`CMD\`
| ENTRYPOINT | CMD | Commande finale exécutée |
| :--- | :--- | :--- |
| *aucun* | \`["python", "app.py"]\` | \`python app.py\` |
| \`["python"]\` | \`["app.py"]\` | \`python app.py\` (et \`docker run img test.py\` devient \`python test.py\`) |
| Forme shell \`ENTRYPOINT app\` | \`CMD arg\` | \`/bin/sh -c "app"\` (**CMD ignoré et PID 1 = shell qui bloque SIGTERM ! À proscrire**) |

### Montages BuildKit rapides & sûrs (\`# syntax=docker/dockerfile:1\`)
\`\`\`dockerfile
# Cache persistant entre builds (pip, npm, cargo, apt) SANS grossir l'image finale !
RUN --mount=type=cache,target=/root/.cache/pip \\
    pip install -r requirements.txt

# Secret temporaire (clé npm/pip privée) JAMAIS inscrit dans l'image finale
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \\
    npm ci --omit=dev
\`\`\`
Commande correspondante : \`docker build --secret id=npmrc,src=$HOME/.npmrc -t app:1.0 .\`

---

## 4. Fichier \`.dockerignore\` complet

Toujours placer un \`.dockerignore\` à la racine du contexte de build pour éviter d’envoyer des Go inutiles au démon et éviter de fuiter des secrets :
\`\`\`gitignore
.git
.github
.gitignore
node_modules
dist
build
target
__pycache__
*.pyc
.venv
venv
.env
.env.*
*.log
*.tmp
coverage
.DS_Store
Thumbs.db
\`\`\`

---

## 5. Quatre \`Dockerfile\` Multi-Stage de Production complets

### A. Node.js / TypeScript (Build compilé + Runtime Alpine non-root)
\`\`\`dockerfile
# syntax=docker/dockerfile:1
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM deps AS builder
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S appgrp && adduser -S appusr -G appgrp
COPY --from=builder --chown=appusr:appgrp /app/package.json ./
COPY --from=builder --chown=appusr:appgrp /app/node_modules ./node_modules
COPY --from=builder --chown=appusr:appgrp /app/dist ./dist
USER appusr
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \\
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "dist/main.js"]
\`\`\`

### B. Python FastAPI / Uvicorn (Image fine avec utilisateur dédié)
\`\`\`dockerfile
# syntax=docker/dockerfile:1
FROM python:3.13-slim AS builder
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY requirements.txt ./
RUN --mount=type=cache,target=/root/.cache/pip \\
    pip install --upgrade pip && pip install -r requirements.txt

FROM python:3.13-slim AS runner
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PATH="/opt/venv/bin:$PATH"
RUN groupadd -r app && useradd -r -g app -d /app app
COPY --from=builder /opt/venv /opt/venv
COPY --chown=app:app src ./src
USER app
EXPOSE 8000
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
\`\`\`

### C. Rust (Binaire statique musl dans Alpine / Scratch < 15 Mo)
\`\`\`dockerfile
# syntax=docker/dockerfile:1
FROM rust:1.86-alpine AS builder
RUN apk add --no-cache musl-dev pkgconfig openssl-dev openssl-libs-static
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo "fn main() {}" > src/main.rs && cargo build --release && rm -rf src
COPY src ./src
RUN touch src/main.rs && cargo build --release --locked

FROM alpine:3.21 AS runner
RUN apk add --no-cache ca-certificates && adduser -D -H appuser
COPY --from=builder /app/target/release/mon-service /usr/local/bin/mon-service
USER appuser
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/mon-service"]
\`\`\`

### D. Java Spring Boot (Maven build + JRE Alpine léger)
\`\`\`dockerfile
# syntax=docker/dockerfile:1
FROM maven:3.9-eclipse-temurin-21-alpine AS builder
WORKDIR /app
COPY pom.xml ./
RUN --mount=type=cache,target=/root/.m2 mvn -B dependency:go-offline
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B package -DskipTests

FROM eclipse-temurin:21-jre-alpine AS runner
WORKDIR /app
RUN addgroup -S spring && adduser -S spring -G spring
COPY --from=builder --chown=spring:spring /app/target/*.jar app.jar
USER spring
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
\`\`\`
`,
  },
  {
    id: 'docker-03-volumes-networks',
    track: 'docker',
    level: 'Intermédiaire',
    title: '03 · Docker : Stockage persistant (Volumes, Bind, Tmpfs) & Réseau avancé',
    shortTitle: 'Volumes & Réseau Docker',
    summary:
      'Types de montages, backup/restauration de bases de données, pilotes réseau bridge/host/none/overlay/macvlan, DNS interne et outils de debug réseau.',
    tags: ['docker', 'volumes', 'network', 'dns', 'backup'],
    markdown: `# 03 · Docker : Stockage persistant & Réseau avancé

## 1. Les 3 modes de persistance Docker comparés

| Type | Emplacement hôte | Géré par Docker ? | Cas d’usage idéal |
| :--- | :--- | :--- | :--- |
| **Volume nommé** (\`pg_data:/data\`) | \`/var/lib/docker/volumes/<nom>/_data\` | **Oui** | Bases de données (PostgreSQL, Oracle, Redis), données critiques en production |
| **Bind Mount** (\`./src:/app\`) | Chemin exact choisi sur l’hôte | Non | Développement hot-reload, fichiers de config (\`nginx.conf\`) |
| **tmpfs** (\`--tmpfs /run\`) | Uniquement en **RAM hôte** (jamais sur disque) | Oui (volatile) | Tokens temporaires, caches rapides, conteneurs \`--read-only\` |

> [!TIP] Syntaxe moderne \`--mount\` vs \`-v\`
> \`--mount\` est plus explicite et **échoue immédiatement** si le dossier hôte d’un bind mount n’existe pas (là où \`-v\` crée silencieusement un dossier vide appartenant à \`root\` !).

\`\`\`bash
# Syntaxe --mount recommandée
docker run -d --name postgres \\
  --mount type=volume,source=pg_prod_data,target=/var/lib/postgresql/data \\
  postgres:17-alpine

docker run -d --name web \\
  --mount type=bind,source="$(pwd)/nginx.conf",target=/etc/nginx/nginx.conf,readonly \\
  nginx:1.27-alpine
\`\`\`

---

## 2. Toutes les commandes \`docker volume\` + Backup / Restauration

\`\`\`bash
# Gérer les volumes
docker volume create --label env=prod app_uploads
docker volume ls
docker volume inspect app_uploads          # Affiche Mountpoint réel et Options
docker volume rm app_uploads               # Échoue si utilisé par un conteneur (même arrêté)
docker volume prune                        # Supprime les volumes anonymes non rattachés
docker volume prune -a                     # Supprime TOUS les volumes inutilisés (y compris nommés !)
\`\`\`

### Sauvegarde et Restauration propre d’un volume sans outil tiers
\`\`\`bash
# BACKUP -> archive compressée sur le dossier courant de l'hôte
docker run --rm \\
  -v pg_prod_data:/source:ro \\
  -v "$(pwd)/backups:/backup" \\
  alpine:3.21 \\
  tar czf /backup/pg_prod_$(date +%F_%H%M).tar.gz -C /source .

# RESTAURATION -> réinjection dans un nouveau volume
docker volume create pg_restored_data
docker run --rm \\
  -v pg_restored_data:/target \\
  -v "$(pwd)/backups:/backup:ro" \\
  alpine:3.21 \\
  sh -c "tar xzf /backup/pg_prod_2027-01-02_1000.tar.gz -C /target"
\`\`\`

---

## 3. Architecture Réseau Docker & Drivers

\`\`\`mermaid
flowchart LR
  H["Hôte (0.0.0.0:8080)"] -->|Port mapping -p 8080:80| PROXY["reverse-proxy (bridge: front-net)"]
  PROXY -->|"DNS interne: http://api:3000"| API["api (front-net + back-net)"]
  API -->|"DNS interne: postgres:5432 (--internal)"| DB["postgres (bridge: back-net)"]
\`\`\`

| Driver réseau | Portée & comportement | Usage typique |
| :--- | :--- | :--- |
| \`bridge\` (défaut \`docker0\`) | Communication par IP uniquement (**PAS de DNS entre noms !**) | À éviter pour multi-services |
| **User-defined \`bridge\`** | **DNS interne automatique** par nom de conteneur/alias + isolation | **Standard multi-conteneurs sur 1 serveur** |
| \`host\` | Partage directement l’interface réseau de l’hôte (Linux uniquement) | Haute perf UDP/TCP sans NAT (ex. Prometheus exporter) |
| \`none\` | Aucune interface réseau sauf \`lo\` (loopback) | Batch hors-ligne / traitement de fichiers sensibles |
| \`overlay\` | Réseau VXLAN chiffré multi-serveurs | Docker Swarm |
| \`macvlan\` | Attribue une adresse MAC/IP réelle du LAN physique | Équipements legacy attendant une IP LAN dédiée |

---

## 4. Toutes les commandes \`docker network\`

\`\`\`bash
# Créer un réseau bridge privé avec sous-réseau explicite
docker network create \\
  --driver bridge \\
  --subnet 172.28.0.0/16 \\
  --gateway 172.28.0.1 \\
  app-backend

# Réseau 100% interne (sans accès Internet sortant pour la BDD)
docker network create --driver bridge --internal db-isolated

# Lister & inspecter (IPs, passerelle, conteneurs connectés)
docker network ls
docker network inspect app-backend

# Connecter / Déconnecter un conteneur à chaud + alias DNS multiples
docker network connect --alias db-primary app-backend postgres-prod
docker network disconnect app-backend postgres-prod

# Supprimer
docker network rm app-backend
docker network prune
\`\`\`

### Debug réseau entre conteneurs (\`netshoot\`)
\`\`\`bash
# Lancer une boîte à outils réseau complète dans le même namespace réseau qu'un conteneur cible
docker run --rm -it --network container:api-prod nicolaka/netshoot sh

# Ou tester le DNS interne Docker depuis le réseau du projet
docker run --rm -it --network app-backend nicolaka/netshoot sh -c "
  dig postgres-prod +short &&
  nc -zv postgres-prod 5432 &&
  curl -v http://api-prod:3000/health
"
\`\`\`
> Depuis un conteneur, atteindre un service qui tourne **directement sur la machine hôte** (hors Docker) : utilisez l’adresse DNS spéciale \`host.docker.internal\` (sous Linux, ajoutez \`--add-host=host.docker.internal:host-gateway\`).
`,
  },
  {
    id: 'docker-04-compose-v2-complete',
    track: 'docker',
    level: 'Intermédiaire',
    title: '04 · Docker Compose v2 : Orchestration complète, Variables, Healthchecks & Stacks',
    shortTitle: 'Docker Compose v2 complet',
    summary:
      'Toutes les commandes docker compose, structure complète compose.yml, depends_on service_healthy, profils, ancres YAML, secrets et stack full-stack prête à lancer.',
    tags: ['docker', 'compose', 'yaml', 'orchestration', 'fullstack'],
    markdown: `# 04 · Docker Compose v2 : Orchestration complète

## 1. Docker Compose v1 vs v2
- \`docker-compose\` (v1 en Python avec tiret) est **déprécié et obsolète**.
- \`docker compose\` (v2 en Go intégré au CLI Docker sans tiret) est le standard actuel avec support \`watch\`, profils, GPU et BuildKit.
- Nom de fichier prioritaire : \`compose.yml\` (ou \`compose.yaml\`, \`docker-compose.yml\` reste compatible).

---

## 2. Toutes les commandes \`docker compose\`

\`\`\`bash
# Cycle de vie principal
docker compose up -d                       # Crée réseaux, volumes et démarre en arrière-plan
docker compose up -d --build               # Reconstruit les images modifiées puis démarre
docker compose up -d --wait                # Attend que tous les HEALTHCHECK passent avant de rendre la main (idéal en CI !)
docker compose up -d --force-recreate      # Recrée tous les conteneurs même sans changement de config
docker compose up -d --remove-orphans      # Nettoie d'anciens services retirés du YAML
docker compose up -d --scale worker=4      # Démarre 4 réplicas du service worker

# Arrêt & nettoyage
docker compose stop                        # Arrête sans détruire les conteneurs
docker compose start                       # Redémarre des conteneurs stoppés
docker compose restart api                 # Redémarre 1 service précis
docker compose down                        # Arrête + supprime conteneurs & réseaux du projet
docker compose down -v --rmi local         # Détruit aussi les volumes du projet et images locales (DANGER BDD)

# Build, Registres & Inspection
docker compose build --no-cache --parallel
docker compose pull                        # Télécharge les nouvelles versions d'images distantes
docker compose push
docker compose ps -a
docker compose top
docker compose logs -f --tail=80 api db
docker compose exec api sh                 # Shell dans un conteneur déjà démarré
docker compose run --rm api npm run migrate # Lance un conteneur jetable ponctuel (migration, test)
docker compose config                      # Valide le YAML et affiche le fichier résolu avec .env !

# Surcharge multi-fichiers et Profils
docker compose -f compose.yml -f compose.prod.yml up -d
docker compose --profile debug --profile monitoring up -d

# Mode développement hot-reload (Compose >= 2.22)
docker compose watch
\`\`\`

---

## 3. Syntaxe complète de \`compose.yml\` (Production Full-Stack)

\`\`\`yaml
# Ancre YAML réutilisable pour factoriser la config commune
x-logging-default: &default-logging
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "3"

services:
  postgres:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: \${DB_NAME:-appdb}
      POSTGRES_USER: \${DB_USER:-appuser}
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    secrets:
      - db_password
    volumes:
      - pg_data:/var/lib/postgresql/data
      - ./db/init.sql:/docker-entrypoint-initdb.d/01-init.sql:ro
    networks:
      - backend-net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U \${DB_USER:-appuser} -d \${DB_NAME:-appdb}"]
      interval: 5s
      timeout: 3s
      retries: 10
      start_period: 10s
    logging: *default-logging

  redis:
    image: redis:7.4-alpine
    command: ["redis-server", "--appendonly", "yes"]
    volumes:
      - redis_data:/data
    networks:
      - backend-net
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5
    logging: *default-logging

  migrate:
    build:
      context: ./backend
      target: migrator
    environment:
      DATABASE_URL: postgres://\${DB_USER:-appuser}@postgres:5432/\${DB_NAME:-appdb}
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - backend-net
    restart: "no"

  api:
    build:
      context: ./backend
      dockerfile: Dockerfile
      target: runner
      args:
        APP_VERSION: \${APP_VERSION:-1.0.0}
    restart: unless-stopped
    env_file:
      - .env
    environment:
      PORT: "3000"
      REDIS_URL: redis://redis:6379
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      migrate:
        condition: service_completed_successfully
    networks:
      - frontend-net
      - backend-net
    deploy:
      resources:
        limits:
          cpus: "1.0"
          memory: 512M
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:3000/health"]
      interval: 15s
      timeout: 3s
      retries: 3
    develop:
      watch:
        - action: sync
          path: ./backend/src
          target: /app/src
        - action: rebuild
          path: ./backend/package.json
    logging: *default-logging

  nginx:
    image: nginx:1.27-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/default.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on:
      api:
        condition: service_healthy
    networks:
      - frontend-net
    logging: *default-logging

  adminer:
    image: adminer:4
    profiles: ["debug"]                    # Ne démarre QUE avec --profile debug !
    ports:
      - "127.0.0.1:8081:8080"
    networks:
      - backend-net

networks:
  frontend-net:
    driver: bridge
  backend-net:
    driver: bridge
    internal: true                         # La BDD n'a aucun accès sortant vers Internet

volumes:
  pg_data:
  redis_data:

secrets:
  db_password:
    file: ./secrets/db_password.txt
\`\`\`

### Ordre de résolution des variables d’environnement dans Compose
1. Variables déjà exportées dans le shell (\`export DB_USER=admin\`).
2. Variables définies dans le fichier \`.env\` adjacent à \`compose.yml\`.
3. Valeur par défaut inline (\`\${VAR:-defaut}\` si absente ou vide, \`\${VAR-defaut}\` si absente, \`\${VAR:?Message erreur obligatoire}\` pour bloquer si oubliée !).
`,
  },
  {
    id: 'docker-05-buildx-security-troubleshooting',
    track: 'docker',
    level: 'Production & Sécurité',
    title: '05 · Docker Expert : Buildx Multi-Arch, Registres, Sécurité & Diagnostic complet',
    shortTitle: 'Buildx, Sécurité & Debug Docker',
    summary:
      'Build multi-architecture amd64/arm64, docker buildx bake, GHCR/Docker Hub, durcissement rootless/cap-drop, scan Trivy/Scout, SBOM, Cosign et table des codes d’erreur.',
    tags: ['docker', 'buildx', 'securite', 'trivy', 'debug'],
    markdown: `# 05 · Docker Expert : Buildx Multi-Arch, Registres, Sécurité & Debug

## 1. Buildx & Images Multi-Architectures (\`amd64\` + \`arm64\`)

Indispensable quand vous développez sur Apple Silicon (\`arm64\`) ou Raspberry Pi et déployez sur serveurs Linux \`x86_64\` (\`amd64\`) ou AWS Graviton :

\`\`\`bash
# Lister les builders existants
docker buildx ls

# Créer et activer un builder docker-container supportant le multi-arch + cache avancé
docker buildx create --name multiarch-builder --driver docker-container --bootstrap --use

# Builder et pousser directement un manifeste multi-architecture sur un registre
docker buildx build \\
  --platform linux/amd64,linux/arm64 \\
  -t ghcr.io/mon-org/api:2.0.0 \\
  -t ghcr.io/mon-org/api:latest \\
  --cache-from type=registry,ref=ghcr.io/mon-org/api:buildcache \\
  --cache-to type=registry,ref=ghcr.io/mon-org/api:buildcache,mode=max \\
  --push \\
  .

# Inspecter le manifeste multi-plateforme publié
docker buildx imagetools inspect ghcr.io/mon-org/api:2.0.0
\`\`\`

---

## 2. Authentification Registres (Docker Hub, GitHub GHCR, Privé)

\`\`\`bash
# Docker Hub (via Token d'accès personnel, jamais mot de passe en clair)
echo "$DOCKERHUB_TOKEN" | docker login -u mon_user --password-stdin

# GitHub Container Registry (GHCR)
echo "$GHCR_PAT" | docker login ghcr.io -u mon_github_user --password-stdin

# GitLab Container Registry
echo "$GITLAB_TOKEN" | docker login registry.gitlab.com -u "$GITLAB_USER" --password-stdin

# Se déconnecter proprement
docker logout ghcr.io
\`\`\`

---

## 3. Sécurité & Durcissement en Production (Checklist complète)

1. **Image de base minimale** : \`distroless\`, \`alpine\`, \`debian-slim\` — zéro compilateur ni shell si inutile.
2. **Jamais root** : \`USER 10001:10001\` dans le \`Dockerfile\`.
3. **Système de fichiers racine immuable** : \`--read-only\` + \`--tmpfs /tmp\`.
4. **Capacités Linux minimales** : \`--cap-drop=ALL\` + \`--security-opt=no-new-privileges:true\`.
5. **Jamais monter \`/var/run/docker.sock\`** dans une appli exposée sur Internet (équivaut à un accès **root complet** sur l’hôte ! Préférer un proxy socket filtré en lecture seule).
6. **Lint, Scan CVE, SBOM et Signature** :

\`\`\`bash
# Linter le Dockerfile avant même le build (Hadolint)
docker run --rm -i hadolint/hadolint < Dockerfile

# Scanner une image avec Trivy (échoue si vulnérabilité CRITICAL/HIGH corrigeable)
trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 ghcr.io/mon-org/api:2.0.0

# Scanner avec Docker Scout
docker scout quickview ghcr.io/mon-org/api:2.0.0
docker scout cves ghcr.io/mon-org/api:2.0.0

# Générer un SBOM (inventaire logiciel SPDX/CycloneDX)
docker sbom ghcr.io/mon-org/api:2.0.0 --format spdx-json > sbom.spdx.json

# Signer l'image de façon cryptographique (Cosign / Sigstore)
cosign sign ghcr.io/mon-org/api@sha256:...
cosign verify ghcr.io/mon-org/api@sha256:...
\`\`\`

---

## 4. Guide complet de Dépannage & Codes de Sortie Linux

| Exit Code | Signification exacte | Cause typique & Solution immédiate |
| :--- | :--- | :--- |
| \`0\` | Succès normal | Le PID 1 s’est terminé volontairement (conteneur ponctuel, ou \`CMD\` trop court qui rend la main au lieu de rester au premier plan !) |
| \`1\` | Erreur applicative générique | Lire \`docker logs --tail 200 <nom>\` : variable env manquante, port occupé, exception au démarrage |
| \`125\` | Erreur du CLI/démon \`docker run\` | Flag invalide, volume introuvable, conflit de nom |
| \`126\` | Commande non exécutable | \`chmod +x entrypoint.sh\` manquant ou problème fins de ligne Windows \`CRLF\` (\`\\r\\n\` → passer en \`LF\`) |
| \`127\` | Commande introuvable | Binaire absent du \`$PATH\` ou mauvais stage \`COPY --from=builder\` |
| \`137\` | \`128 + 9 (SIGKILL)\` | **OOMKilled** (RAM dépassée) ou \`docker kill\` : vérifier \`docker inspect -f '{{.State.OOMKilled}}'\` et augmenter \`--memory\` ou corriger fuite mémoire |
| \`139\` | \`128 + 11 (SIGSEGV)\` | Erreur de segmentation (souvent binaire compilé \`glibc\` exécuté sur Alpine \`musl\`, ou mauvaise architecture CPU \`arm64\`/\`amd64\`) |
| \`143\` | \`128 + 15 (SIGTERM)\` | Arrêt propre demandé par \`docker stop\` / orchestrateur |

### Scénarios réels d’urgence
\`\`\`bash
# Un conteneur crash en boucle dès le démarrage (impossible d'utiliser docker exec)
# Solution : écraser son ENTRYPOINT avec un shell temporaire sur la même image !
docker run --rm -it --entrypoint sh mon-org/api:buggy

# Erreur "exec /entrypoint.sh: no such file or directory" alors que le fichier existe !
# Cause : script édité sous Windows en CRLF (\r\n)
sed -i 's/\\r$//' entrypoint.sh && chmod +x entrypoint.sh

# Port déjà utilisé par un autre processus hôte
ss -tulpn | grep :8080          # Linux
netstat -ano | findstr :8080     # Windows PowerShell
\`\`\`
`,
  },
];
