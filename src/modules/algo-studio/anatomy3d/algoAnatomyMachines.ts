/**
 * Bespoke Gallery of 8 Animated 3D Physical Mechanical Machines (wheresryan22/anatomy style)
 * Each machine is a first-class SystemDesignScenario (`kind: 'anatomy_machine'`) with:
 * - Bilingual FR / EN narration steps & live telemetry readouts
 * - Interactive 3D orthographic camera (Azimuth / Elevation)
 * - Full compatibility with 4K 60 FPS Export, Piper Neural Voice-Off, Karaoke Subtitles,
 *   Carousel PDF/PNG, Social Copy/Hooks, and Batch Export.
 */

import {
  DEFAULT_AZIMUTH,
  DEFAULT_ELEVATION,
  drawAnatomyIsoGrid,
  drawAnatomyPacketCapsule,
  drawIsoBox,
  drawIsoCylinder,
  drawIsoDialGauge,
  drawIsoGear,
  drawIsoGlassTank,
  drawIsoTube,
  drawIsoWorkbenchPlinth,
  isoProject,
  type IsoProjection,
  makeIsoChassisStyle,
  makeIsoMetalStyle,
  type Point3,
} from './algoAnatomyIsoEngine.ts';
import type { AnatomyMachineScenario } from '../systemDesign/algoSystemDesignTypes.ts';
import {
  type BaseVideoExportOptions,
  drawKaraokeSubtitleBar,
  type VideoPalette,
} from '../mediaVideo/algoVideoExporter.ts';

export interface AnatomyMachineRenderOpts {
  cameraAzimuth?: number;
  cameraElevation?: number;
  speechProgress?: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function rrPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawFitted(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxW: number,
  weight: number,
  startPx: number,
  minPx: number,
  family: string,
  align: CanvasTextAlign = 'center',
): void {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return;
  let px = Math.max(minPx, Math.round(startPx));
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${px}px ${family}`;
  let w = ctx.measureText(clean).width;
  if (w > maxW && px > minPx) {
    px = Math.max(minPx, Math.min(px - 1, Math.floor((px * maxW) / Math.max(1, w)) + 1));
    ctx.font = `${weight} ${px}px ${family}`;
    w = ctx.measureText(clean).width;
    while (w > maxW && px > minPx) {
      px -= 1;
      ctx.font = `${weight} ${px}px ${family}`;
      w = ctx.measureText(clean).width;
    }
  }
  let out = clean;
  if (w > maxW) {
    let end = clean.length;
    while (end > 3 && ctx.measureText(`${clean.slice(0, end).trimEnd()}…`).width > maxW) end -= 1;
    out = `${clean.slice(0, end).trimEnd()}…`;
  }
  ctx.fillText(out, cx, cy);
}

function drawTag3D(
  ctx: CanvasRenderingContext2D,
  p3: Point3,
  proj: IsoProjection,
  text: string,
  accentHex: string,
  scale: number,
  isLight: boolean,
): void {
  const [sx, sy] = isoProject(p3, proj);
  ctx.save();
  ctx.font = `800 ${Math.round(13 * scale)}px "Cascadia Mono", Consolas, monospace`;
  const tw = Math.max(Math.round(64 * scale), Math.round(ctx.measureText(text).width + 20 * scale));
  const th = Math.round(24 * scale);
  rrPath(ctx, sx - tw / 2, sy - th / 2, tw, th, Math.round(8 * scale));
  ctx.fillStyle = isLight ? 'rgba(248,250,252,0.92)' : 'rgba(11,15,25,0.88)';
  ctx.fill();
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = Math.max(1.2, Math.round(1.6 * scale));
  ctx.stroke();
  ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, sx, sy + 0.5);
  ctx.restore();
}

function samplePath3(pts: Point3[], t: number): Point3 {
  if (pts.length === 1) return pts[0];
  const lens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(
      pts[i + 1][0] - pts[i][0],
      pts[i + 1][1] - pts[i][1],
      pts[i + 1][2] - pts[i][2],
    );
    lens.push(l);
    total += l;
  }
  if (total <= 1e-4) return pts[0];
  let rem = clamp01(t) * total;
  for (let i = 0; i < lens.length; i++) {
    if (rem <= lens[i] || i === lens.length - 1) {
      const f = lens[i] > 1e-4 ? clamp01(rem / lens[i]) : 0;
      return [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f,
        pts[i][2] + (pts[i + 1][2] - pts[i][2]) * f,
      ];
    }
    rem -= lens[i];
  }
  return pts[pts.length - 1];
}

function drawCapsule3D(
  ctx: CanvasRenderingContext2D,
  p3: Point3,
  proj: IsoProjection,
  label: string | undefined,
  colorHex: string,
  scale: number,
  isLight: boolean,
): void {
  const [sx, sy] = isoProject(p3, proj);
  drawAnatomyPacketCapsule(ctx, sx, sy, label, colorHex, scale * 0.92, isLight);
}

// ── 1. BESPOKE 3D MACHINE SCENARIO DEFINITIONS (8 BILINGUAL EXHIBITS) ────────

export const ANATOMY_MACHINE_SCENARIOS: AnatomyMachineScenario[] = [
  {
    id: 'mech_token_bucket',
    kind: 'anatomy_machine',
    machineId: 'mech_token_bucket',
    category: 'api',
    title: 'Rate Limiter · Réservoir 3D',
    subtitle: 'Machine Mécanique Token Bucket',
    accentHex: '#f59e0b',
    tags: ['rate-limit', 'token-bucket', 'api-gateway', '3d-anatomy', 'redis'],
    defaultDurationSec: 26,
    steps: [
      {
        badge: 'RÉSERVOIR PLEIN',
        caption: 'Le réservoir démarre rempli de 4 jetons dorés prêts à être consommés',
        readoutLabel: 'JETONS DISPONIBLES',
        readoutValue: '4 / 4 · 100%',
        soundCue: 'step',
      },
      {
        badge: 'REQUÊTE #1 · 200 OK',
        caption: 'La vanne s’ouvre : 1 jeton quitte le réservoir et traverse le conduit vers le serveur',
        readoutLabel: 'STATUT VANNE',
        readoutValue: '3 / 4 · 200 OK',
        soundCue: 'send',
      },
      {
        badge: 'PIC DE RAFALE (BURST)',
        caption: 'Une rafale vide les 3 derniers jetons — le seau absorbe le pic sans bloquer',
        readoutLabel: 'NIVEAU RÉSERVOIR',
        readoutValue: '0 / 4 · VIDE',
        soundCue: 'send',
      },
      {
        badge: 'HTTP 429 REJETÉ !',
        caption: 'Réservoir à sec : le clapet rouge dévie la requête en trop — le backend reste intact',
        readoutLabel: 'CLAPET SURPLUS',
        readoutValue: 'HTTP 429 BLOQUÉ',
        soundCue: 'error',
      },
      {
        badge: 'RECHARGE +1 JETON/S',
        caption: 'La buse en laiton réinjecte automatiquement de nouveaux jetons à cadence régulière',
        readoutLabel: 'DÉBIT RECHARGE',
        readoutValue: '+1 JETON / SEC',
        soundCue: 'lock',
      },
      {
        badge: 'DÉBIT STABILISÉ ✓',
        caption: 'Entrées et sorties s’équilibrent — trafic protégé sans jamais saturer le serveur',
        readoutLabel: 'SANTÉ BACKEND',
        readoutValue: 'NOMINAL · 200 OK',
        soundCue: 'success',
      },
    ],
    outroTakeaways: [
      'Token Bucket : Autorise de courtes rafales tout en plafonnant le débit moyen',
      'Protection matérielle : HTTP 429 rejette en périphérie avant de toucher la DB',
      'Implémentation : Compteur atomique Redis + script Lua en moins de 1 ms',
    ],
    en: {
      title: 'Rate Limiter · 3D Tank',
      subtitle: 'Token Bucket Mechanical Exhibit',
      steps: [
        {
          badge: 'FULL RESERVOIR',
          caption: 'The glass tank starts stocked with 4 brass tokens ready for burst traffic',
          readoutLabel: 'AVAILABLE TOKENS',
          readoutValue: '4 / 4 · 100%',
        },
        {
          badge: 'REQUEST #1 · 200 OK',
          caption: 'The bottom valve opens: 1 token exits down the 3D pipe to the backend rack',
          readoutLabel: 'VALVE STATUS',
          readoutValue: '3 / 4 · 200 OK',
        },
        {
          badge: 'BURST DRAIN',
          caption: 'A sudden spike drains the remaining 3 tokens smoothly without failing',
          readoutLabel: 'TANK LEVEL',
          readoutValue: '0 / 4 · EMPTY',
        },
        {
          badge: 'HTTP 429 REJECTED!',
          caption: 'Tank empty: the red overflow flap deflects excess traffic to protect the server',
          readoutLabel: 'OVERFLOW FLAP',
          readoutValue: 'HTTP 429 BLOCKED',
        },
        {
          badge: 'REFILL +1 TOKEN/S',
          caption: 'The overhead brass nozzle drips fresh tokens back at a constant refill rate',
          readoutLabel: 'REFILL RATE',
          readoutValue: '+1 TOKEN / SEC',
        },
        {
          badge: 'STEADY FLOW ✓',
          caption: 'Refill and consumption balance out — backend stays cool and responsive',
          readoutLabel: 'BACKEND HEALTH',
          readoutValue: 'NOMINAL · 200 OK',
        },
      ],
      outroTakeaways: [
        'Token Bucket: Absorbs short bursts while strictly bounding average throughput',
        'Edge Protection: HTTP 429 drops excess traffic before hitting core servers',
        'Production: Atomic Redis + Lua counter running in under 1 millisecond',
      ],
    },
  },
  {
    id: 'mech_circuit_breaker',
    kind: 'anatomy_machine',
    machineId: 'mech_circuit_breaker',
    category: 'backend',
    title: 'Circuit Breaker · Disjoncteur 3D',
    subtitle: 'Coupe-Circuit Mécanique Anti-Cascade',
    accentHex: '#ef4444',
    tags: ['circuit-breaker', 'resilience', 'microservices', '3d-anatomy', 'sre'],
    defaultDurationSec: 24,
    steps: [
      {
        badge: 'ÉTAT : CLOSED (FERMÉ)',
        caption: 'Le levier est verrouillé sur les barres cuivre — le courant traverse librement vers l’API',
        readoutLabel: 'TEMPÉRATURE CIRCUIT',
        readoutValue: '24°C · CLOSED',
        soundCue: 'send',
      },
      {
        badge: 'SURCHAUFFE · 5× HTTP 503',
        caption: 'Le serveur distant timeout 5 fois — la colonne thermique monte vite en zone rouge',
        readoutLabel: 'TAUX D’ERREURS',
        readoutValue: '92% · CRITIQUE',
        soundCue: 'error',
      },
      {
        badge: 'DISJONCTION → OPEN',
        caption: 'Le ressort déclenche le levier vers le haut ! Réponse Fallback en 1 ms sans attente',
        readoutLabel: 'COUPE-CIRCUIT',
        readoutValue: 'OPEN · FAIL FAST',
        soundCue: 'error',
      },
      {
        badge: 'SONDE HALF-OPEN',
        caption: 'Après refroidissement, le levier s’abaisse à mi-course et laisse passer 1 seule sonde',
        readoutLabel: 'TEST SANTÉ',
        readoutValue: 'HALF-OPEN · 1 REQ',
        soundCue: 'retry',
      },
      {
        badge: 'RÉENCLENCHÉ · CLOSED ✓',
        caption: 'La sonde revient 200 OK — le levier se referme proprement et le trafic reprend',
        readoutLabel: 'ÉTAT CIRCUIT',
        readoutValue: '28°C · CLOSED ✓',
        soundCue: 'success',
      },
    ],
    outroTakeaways: [
      '3 états physiques : CLOSED (normal) → OPEN (coupé) → HALF-OPEN (sonde de reprise)',
      'Anti-cascade : Empêche un partenaire lent d’épuiser tous vos threads en attente',
      'UX rapide : Retourne un fallback immédiat en 1 ms au lieu de 30 s de timeout',
    ],
    en: {
      title: 'Circuit Breaker · 3D Switch',
      subtitle: 'Mechanical Anti-Cascade Cutoff',
      steps: [
        {
          badge: 'STATE: CLOSED',
          caption: 'The mechanical lever locks onto the copper busbars — traffic flows freely to the API',
          readoutLabel: 'THERMAL LOAD',
          readoutValue: '24°C · CLOSED',
        },
        {
          badge: 'OVERLOAD · 5× HTTP 503',
          caption: 'The downstream API times out 5 times — the thermal gauge surges into the red zone',
          readoutLabel: 'ERROR RATE',
          readoutValue: '92% · CRITICAL',
        },
        {
          badge: 'TRIPPED → OPEN',
          caption: 'The spring snaps the heavy lever OPEN! Instant 1 ms fallback protects caller threads',
          readoutLabel: 'BREAKER STATE',
          readoutValue: 'OPEN · FAIL FAST',
        },
        {
          badge: 'HALF-OPEN PROBE',
          caption: 'After cooldown, the lever drops to half-detent and allows 1 health probe through',
          readoutLabel: 'HEALTH PROBE',
          readoutValue: 'HALF-OPEN · 1 REQ',
        },
        {
          badge: 'RESTORED · CLOSED ✓',
          caption: 'Probe returns 200 OK — the lever locks back down and full traffic resumes safely',
          readoutLabel: 'BREAKER STATE',
          readoutValue: '28°C · CLOSED ✓',
        },
      ],
      outroTakeaways: [
        '3 physical states: CLOSED (normal) → OPEN (cut off) → HALF-OPEN (probe)',
        'Stops cascading failures by cutting dead upstream dependencies instantly',
        'Delivers instant 1 ms fallback responses instead of 30s thread-blocking timeouts',
      ],
    },
  },
  {
    id: 'mech_cache_lock',
    kind: 'anatomy_machine',
    machineId: 'mech_cache_lock',
    category: 'backend',
    title: 'Cache Hit/Miss · Serrure 3D',
    subtitle: 'Cylindre à 5 Goupilles vs Disque SQL',
    accentHex: '#22d3ee',
    tags: ['redis', 'cache-aside', 'postgres', '3d-anatomy', 'latency'],
    defaultDurationSec: 24,
    steps: [
      {
        badge: 'CLÉ INSÉRÉE (KEY)',
        caption: 'La clé product:42 glisse dans le barillet RAM et soulève les 5 goupilles en laiton',
        readoutLabel: 'RECHERCHE RAM',
        readoutValue: 'GET product:42',
        soundCue: 'step',
      },
      {
        badge: 'CACHE MISS · BLOQUÉ',
        caption: 'Deux goupilles dépassent la ligne de cisaillement — clé absente en RAM !',
        readoutLabel: 'RÉSULTAT RAM',
        readoutValue: 'MISS (NIL)',
        soundCue: 'error',
      },
      {
        badge: 'REPLI DISQUE SQL · 45 MS',
        caption: 'Le conduit de dérivation interroge le tambour rotatif PostgreSQL sur disque',
        readoutLabel: 'LATENCE DISQUE',
        readoutValue: '45.0 MS · SQL',
        soundCue: 'send',
      },
      {
        badge: 'CALIBRAGE CACHE (SET)',
        caption: 'La donnée revient de SQL et aligne les 5 goupilles en RAM avec un TTL de 60 s',
        readoutLabel: 'HYDRATATION',
        readoutValue: 'SET TTL 60s',
        soundCue: 'lock',
      },
      {
        badge: 'CACHE HIT · 0,8 MS ✓',
        caption: 'Les 5 goupilles s’alignent pile sur la ligne ! Le barillet tourne — 56× plus rapide',
        readoutLabel: 'LATENCE RAM',
        readoutValue: '0.8 MS · HIT ✓',
        soundCue: 'success',
      },
    ],
    outroTakeaways: [
      'Cache-Aside : Lecture RAM d’abord, accès disque SQL uniquement en cas de MISS',
      'Accélération ×50 : 0,8 ms en mémoire vive contre 45 ms sur disque relationnel',
      'Toujours fixer un TTL ou une invalidation explicite lors des écritures',
    ],
    en: {
      title: 'Cache Hit/Miss · 3D Pin Lock',
      subtitle: '5-Pin RAM Cylinder vs SQL Storage Drum',
      steps: [
        {
          badge: 'KEY INSERTED',
          caption: 'Key product:42 slides into the RAM lock barrel, lifting all 5 brass pins',
          readoutLabel: 'RAM LOOKUP',
          readoutValue: 'GET product:42',
        },
        {
          badge: 'CACHE MISS · LOCKED',
          caption: 'Two pins misalign at the shear line — key is missing from RAM!',
          readoutLabel: 'RAM RESULT',
          readoutValue: 'MISS (NIL)',
        },
        {
          badge: 'SQL DISK FALLBACK · 45 MS',
          caption: 'The bypass conduit queries the rotating multi-platter PostgreSQL disk drum',
          readoutLabel: 'DISK LATENCY',
          readoutValue: '45.0 MS · SQL',
        },
        {
          badge: 'CACHE POPULATE (SET)',
          caption: 'SQL payload returns and calibrates all 5 RAM pins with a 60-second TTL',
          readoutLabel: 'HYDRATION',
          readoutValue: 'SET TTL 60s',
        },
        {
          badge: 'CACHE HIT · 0.8 MS ✓',
          caption: 'All 5 pins sit flush at the shear line! Barrel turns smoothly — 56× faster',
          readoutLabel: 'RAM LATENCY',
          readoutValue: '0.8 MS · HIT ✓',
        },
      ],
      outroTakeaways: [
        'Cache-Aside: Always probe RAM first; touch disk SQL only on cache MISS',
        '50× Speedup: 0.8 ms RAM access vs 45 ms rotational/SSD query execution',
        'Always pair with a TTL or explicit invalidation on write mutations',
      ],
    },
  },
  {
    id: 'mech_load_balancer',
    kind: 'anatomy_machine',
    machineId: 'mech_load_balancer',
    category: 'network',
    title: 'Load Balancer · Distributeur 3D',
    subtitle: 'Rotor L7 · Health Checks & Bascule',
    accentHex: '#3b82f6',
    tags: ['load-balancer', 'nginx', 'envoy', 'high-availability', '3d-anatomy'],
    defaultDurationSec: 24,
    steps: [
      {
        badge: 'COLLECTEUR ENTRANT',
        caption: 'Le trafic client arrive dans le distributeur rotatif central L7 en temps réel',
        readoutLabel: 'DÉBIT ENTRANT',
        readoutValue: '12 400 REQ/S',
        soundCue: 'step',
      },
      {
        badge: 'ROUND-ROBIN ×3 RACKS',
        caption: 'Le rotor répartit chaque requête à parts égales sur les racks A, B et C',
        readoutLabel: 'CHARGE CLUSTER',
        readoutValue: '38% / 38% / 38%',
        soundCue: 'send',
      },
      {
        badge: 'PANNE RACK B · OOM !',
        caption: 'Le rack B ne répond plus à la sonde /health — son voyant rouge s’allume',
        readoutLabel: 'SONDE /HEALTH',
        readoutValue: 'NODE B : DOWN',
        soundCue: 'error',
      },
      {
        badge: 'VANNE B CONDAMNÉE',
        caption: 'Le clapet ferme le conduit B : 100 % du trafic bascule proprement sur A et C',
        readoutLabel: 'BASCULE AUTO',
        readoutValue: 'A: 57% · C: 57%',
        soundCue: 'retry',
      },
      {
        badge: 'REPRISE ZÉRO COUPURE ✓',
        caption: 'Le rack B redémarre et valide /health — le rotor rouvre le conduit sans coupure',
        readoutLabel: 'DISPONIBILITÉ',
        readoutValue: '99.99% · 3/3 OK',
        soundCue: 'success',
      },
    ],
    outroTakeaways: [
      'Équilibrage : Round-Robin ou Least-Connections lisse la charge CPU du cluster',
      'Health Checks : Éjection automatique d’un serveur défaillant en quelques secondes',
      'Haute disponibilité : Zéro coupure visible pour les utilisateurs finaux',
    ],
    en: {
      title: 'Load Balancer · 3D Rotor',
      subtitle: 'L7 Distributor · Health Checks & Failover',
      steps: [
        {
          badge: 'INBOUND MANIFOLD',
          caption: 'Client requests stream into the central rotating L7 distributor gear',
          readoutLabel: 'INBOUND FLOW',
          readoutValue: '12,400 REQ/S',
        },
        {
          badge: 'ROUND-ROBIN ×3 RACKS',
          caption: 'The rotor indexes evenly across conduits A, B, and C — balanced 38% load',
          readoutLabel: 'CLUSTER LOAD',
          readoutValue: '38% / 38% / 38%',
        },
        {
          badge: 'NODE B FAULT · OOM!',
          caption: 'Rack B fails its /health probe and triggers its red overhead fault beacon',
          readoutLabel: '/HEALTH PROBE',
          readoutValue: 'NODE B: DOWN',
        },
        {
          badge: 'CONDUIT B ISOLATED',
          caption: 'The diverter seals Pipe B shut — 100% of traffic routes smoothly to A and C',
          readoutLabel: 'AUTO FAILOVER',
          readoutValue: 'A: 57% · C: 57%',
        },
        {
          badge: 'ZERO-DOWNTIME RECOVERY ✓',
          caption: 'Rack B boots back healthy — Pipe B reopens and load re-balances evenly',
          readoutLabel: 'UPTIME',
          readoutValue: '99.99% · 3/3 OK',
        },
      ],
      outroTakeaways: [
        'Distribution: Round-Robin or Least-Connections keeps cluster utilization balanced',
        'Health Checks: Automatically eject unhealthy nodes before users notice errors',
        'High Availability: Seamless zero-downtime failover and recovery',
      ],
    },
  },
  {
    id: 'mech_tcp_udp_rig',
    kind: 'anatomy_machine',
    machineId: 'mech_tcp_udp_rig',
    category: 'network',
    title: 'TCP vs UDP · Double Banc 3D',
    subtitle: 'Banc de Test Mécanique Comparatif',
    accentHex: '#8b5cf6',
    tags: ['tcp', 'udp', 'network', 'handshake', '3d-anatomy'],
    defaultDurationSec: 25,
    steps: [
      {
        badge: 'UDP : TIR DIRECT',
        caption: 'Banc gauche (UDP) : les paquets filent immédiatement sur la rampe ouverte sans attente',
        readoutLabel: 'BANC UDP',
        readoutValue: '0-RTT · RAPIDE',
        soundCue: 'send',
      },
      {
        badge: 'UDP : 2 CHUTES PERDUES',
        caption: 'Sans rail de retour, les paquets #2 et #4 tombent dans le vide — jamais réémis',
        readoutLabel: 'REÇUS UDP',
        readoutValue: '2 / 4 · PERTE',
        soundCue: 'error',
      },
      {
        badge: 'TCP : ENGRENAGE 3-WAY',
        caption: 'Banc droit (TCP) : le verrou mécanique SYN / SYN-ACK / ACK ferme d’abord le pont',
        readoutLabel: 'BANC TCP',
        readoutValue: 'HANDSHAKE OK',
        soundCue: 'lock',
      },
      {
        badge: 'TCP : PISTON RETRY + ACK',
        caption: 'Un paquet perdu déclenche le piston de réinjection + rail vert d’acquittement ACK',
        readoutLabel: 'CORRECTION TCP',
        readoutValue: 'RETRY #2 → ACK',
        soundCue: 'retry',
      },
      {
        badge: 'VERDICT : VITESSE VS ORDRE',
        caption: 'UDP privilégie le temps réel (jeux, voix) · TCP garantit 100 % d’intégrité (web, SQL)',
        readoutLabel: 'BILAN FINAL',
        readoutValue: 'UDP 2/4 · TCP 4/4',
        soundCue: 'success',
      },
    ],
    outroTakeaways: [
      'UDP : Latence minimale sans handshake ni ACK — idéal jeux, VoIP & streaming live',
      'TCP : Handshake 3-Way + ACK + réémission — 100 % des octets livrés dans l’ordre',
      'Arbitrage fondamental entre rapidité temps réel et fiabilité absolue',
    ],
    en: {
      title: 'TCP vs UDP · Twin 3D Test Rig',
      subtitle: 'Side-by-Side Mechanical Protocol Benchmark',
      steps: [
        {
          badge: 'UDP: INSTANT LAUNCH',
          caption: 'Left rig (UDP): packets fire straight down the open chute with zero setup delay',
          readoutLabel: 'UDP RIG',
          readoutValue: '0-RTT · FAST',
        },
        {
          badge: 'UDP: 2 DROPPED SLOTS',
          caption: 'With no ACK track, packets #2 and #4 drop off the gap and are never resent',
          readoutLabel: 'UDP RECEIVED',
          readoutValue: '2 / 4 · LOSS',
        },
        {
          badge: 'TCP: 3-WAY INTERLOCK',
          caption: 'Right rig (TCP): SYN / SYN-ACK / ACK gears mesh first to lock the bridge shut',
          readoutLabel: 'TCP RIG',
          readoutValue: 'HANDSHAKE OK',
        },
        {
          badge: 'TCP: RETRY PISTON + ACK',
          caption: 'A dropped packet triggers the side retry piston until its green ACK returns',
          readoutLabel: 'TCP RECOVERY',
          readoutValue: 'RETRY #2 → ACK',
        },
        {
          badge: 'VERDICT: SPEED VS ORDER',
          caption: 'UDP wins real-time speed (games, voice) · TCP guarantees 100% intact order (web, SQL)',
          readoutLabel: 'FINAL SCORE',
          readoutValue: 'UDP 2/4 · TCP 4/4',
        },
      ],
      outroTakeaways: [
        'UDP: Minimal latency, zero handshake or ACK — ideal for games, VoIP, and live video',
        'TCP: 3-Way Handshake + ACK + retransmission — 100% ordered lossless delivery',
        'Core engineering trade-off: raw real-time speed vs guaranteed integrity',
      ],
    },
  },
  {
    id: 'mech_db_sharding',
    kind: 'anatomy_machine',
    machineId: 'mech_db_sharding',
    category: 'api',
    title: 'DB Sharding · Trieur 3D',
    subtitle: 'Anneau de Hachage & 3 Tambours SQL',
    accentHex: '#a3e635',
    tags: ['sharding', 'database', 'postgres', 'replicas', '3d-anatomy'],
    defaultDurationSec: 24,
    steps: [
      {
        badge: 'ROUE DE HACHAGE O(1)',
        caption: 'La roue crantée hache chaque user_id pour orienter la capsule vers son shard exact',
        readoutLabel: 'ROUTAGE CLÉ',
        readoutValue: 'HASH(UID) % 3',
        soundCue: 'step',
      },
      {
        badge: 'ÉCRITURES PARALLÈLES ×3',
        caption: 'Les 3 conduits alimentent simultanément 3 tambours SQL primaires indépendants',
        readoutLabel: 'DÉBIT INSERT',
        readoutValue: '3× PRIMAIRES',
        soundCue: 'send',
      },
      {
        badge: 'FLUX WAL → RÉPLICA',
        caption: 'Le journal WAL réplique automatiquement en asynchrone vers le tambour Lecture',
        readoutLabel: 'RÉPLICATION WAL',
        readoutValue: 'LAG < 4 MS',
        soundCue: 'lock',
      },
      {
        badge: 'LECTURES DÉPORTÉES',
        caption: 'Les requêtes SELECT massives lisent le Réplica sans ralentir les écritures',
        readoutLabel: 'SPLIT R/W',
        readoutValue: '90% SELECT REPLICA',
        soundCue: 'send',
      },
      {
        badge: 'ÉCHELLE MULTI-TÉRAOCTETS ✓',
        caption: 'Écritures partitionnées et lectures répliquées — base dimensionnée à l’échelle mondiale',
        readoutLabel: 'CAPACITÉ TOTALE',
        readoutValue: '120K OPS/S ✓',
        soundCue: 'success',
      },
    ],
    outroTakeaways: [
      'Sharding : Partitionne les données par clé pour multiplier le débit d’écriture',
      'Read Replicas : Absorbe les lectures SELECT via le flux WAL asynchrone',
      'Attention : Choisir une clé de sharding équilibrée pour éviter les hot-shards',
    ],
    en: {
      title: 'DB Sharding · 3D Drum Sorter',
      subtitle: 'Hash Wheel & 3 Independent SQL Drums',
      steps: [
        {
          badge: 'O(1) HASH WHEEL',
          caption: 'The rotating hash gear computes each user_id bucket to pick the exact chute',
          readoutLabel: 'KEY ROUTER',
          readoutValue: 'HASH(UID) % 3',
        },
        {
          badge: '3× PARALLEL WRITES',
          caption: 'Three shaded chutes feed 3 independent primary SQL storage drums at once',
          readoutLabel: 'WRITE THROUGHPUT',
          readoutValue: '3× PRIMARIES',
        },
        {
          badge: 'WAL → READ REPLICA',
          caption: 'The rear WAL pipe continuously streams changes into the dedicated Read Replica drum',
          readoutLabel: 'WAL REPLICATION',
          readoutValue: 'LAG < 4 MS',
        },
        {
          badge: 'OFFLOADED READS',
          caption: 'Heavy SELECT queries hit the Read Replica while primaries stay fast for writes',
          readoutLabel: 'R/W SPLIT',
          readoutValue: '90% REPLICA READS',
        },
        {
          badge: 'HORIZONTAL SCALE ✓',
          caption: 'Partitioned writes plus replicated reads unlock global multi-terabyte capacity',
          readoutLabel: 'CLUSTER SPEED',
          readoutValue: '120K OPS/S ✓',
        },
      ],
      outroTakeaways: [
        'Sharding: Partitions rows across primaries to scale write throughput horizontally',
        'Read Replicas: Offload SELECT traffic asynchronously via the WAL stream',
        'Pick a high-cardinality shard key to avoid hot-spot bottlenecks',
      ],
    },
  },
  {
    id: 'mech_tls_vault',
    kind: 'anatomy_machine',
    machineId: 'mech_tls_vault',
    category: 'security',
    title: 'TLS 1.3 · Coffre Double Engrenage',
    subtitle: 'Échange ECDHE & Verrouillage 3 Pênes',
    accentHex: '#22d3ee',
    tags: ['tls', 'https', 'ecdhe', 'cryptography', '3d-anatomy'],
    defaultDurationSec: 24,
    steps: [
      {
        badge: '1. CLIENT HELLO · ECDHE',
        caption: 'L’engrenage client s’élance et transmet sa clé publique éphémère au serveur',
        readoutLabel: 'PHASE TLS 1.3',
        readoutValue: 'CLIENT HELLO',
        soundCue: 'send',
      },
      {
        badge: '2. CERTIFICAT X.509',
        caption: 'Le serveur renvoie son certificat signé par la CA + sa part publique ECDHE',
        readoutLabel: 'IDENTITÉ SERVEUR',
        readoutValue: 'X.509 VALIDÉ ✓',
        soundCue: 'lock',
      },
      {
        badge: '3. FORGE CLÉ PARTAGÉE',
        caption: 'Les deux engrenages s’imbriquent pour forger la même clé AES-256 sans jamais l’envoyer',
        readoutLabel: 'SECRET COMMUN',
        readoutValue: 'AES-256-GCM',
        soundCue: 'lock',
      },
      {
        badge: '4. VERROUILLAGE 3 PÊNES',
        caption: 'Le cylindre clé s’insère dans le coffre blindé — les 3 pênes d’acier claquent en position',
        readoutLabel: 'ÉTAT COFFRE',
        readoutValue: 'SCELLÉ · 1-RTT',
        soundCue: 'lock',
      },
      {
        badge: '5. TUNNEL HTTPS ACTIF ✓',
        caption: '1 seul aller-retour ! Toutes les requêtes HTTP circulent désormais chiffrées de bout en bout',
        readoutLabel: 'CHIFFREMENT',
        readoutValue: 'TLS 1.3 · ACTIF ✓',
        soundCue: 'success',
      },
    ],
    outroTakeaways: [
      'TLS 1.3 : Négociation complète en 1 seul aller-retour (1-RTT)',
      'ECDHE : Clé symétrique forgée des deux côtés sans jamais transiter sur le réseau',
      'Perfect Forward Secrecy : Clés éphémères détruites dès la fin de la session',
    ],
    en: {
      title: 'TLS 1.3 · Twin-Gear Vault',
      subtitle: 'ECDHE Key Forge & 3-Bolt Armored Lock',
      steps: [
        {
          badge: '1. CLIENT HELLO · ECDHE',
          caption: 'The client gear spins up and sends its ephemeral public share across the wire',
          readoutLabel: 'TLS 1.3 PHASE',
          readoutValue: 'CLIENT HELLO',
        },
        {
          badge: '2. X.509 CERTIFICATE',
          caption: 'The server replies with its CA-signed certificate plus its own ECDHE share',
          readoutLabel: 'SERVER IDENTITY',
          readoutValue: 'X.509 VERIFIED ✓',
        },
        {
          badge: '3. SHARED KEY FORGE',
          caption: 'Both gears mesh in sync to derive an identical AES-256 key without ever transmitting it',
          readoutLabel: 'SHARED SECRET',
          readoutValue: 'AES-256-GCM',
        },
        {
          badge: '4. 3-BOLT VAULT LOCK',
          caption: 'The forged key cylinder slides home — all 3 heavy steel bolts slam outward locked',
          readoutLabel: 'VAULT STATUS',
          readoutValue: 'SEALED · 1-RTT',
        },
        {
          badge: '5. HTTPS TUNNEL LIVE ✓',
          caption: 'Just 1 round trip! Every HTTP payload now glides end-to-end encrypted',
          readoutLabel: 'CIPHER SUITE',
          readoutValue: 'TLS 1.3 · ACTIVE ✓',
        },
      ],
      outroTakeaways: [
        'TLS 1.3: Complete secure handshake in a single network round trip (1-RTT)',
        'ECDHE: Both sides derive the shared key locally — it never crosses the wire',
        'Perfect Forward Secrecy: Ephemeral keys are discarded after each session',
      ],
    },
  },
  {
    id: 'mech_kafka_conveyor',
    kind: 'anatomy_machine',
    machineId: 'mech_kafka_conveyor',
    category: 'backend',
    title: 'Kafka Log · Convoyeur 3D',
    subtitle: '3 Partitions Append-Only & Têtes de Lecture',
    accentHex: '#f59e0b',
    tags: ['kafka', 'event-driven', 'streaming', 'partitions', '3d-anatomy'],
    defaultDurationSec: 25,
    steps: [
      {
        badge: '1. JOURNAL APPEND-ONLY',
        caption: 'Le bras presseur tamponne chaque événement immuable à la fin des 3 pistes P0, P1 et P2',
        readoutLabel: 'PARTITIONNEMENT',
        readoutValue: '3 PISTES · APPEND',
        soundCue: 'step',
      },
      {
        badge: '2. ORDRE GARANTI PAR CLÉ',
        caption: 'Tous les événements d’une même commande restent ordonnés sur la piste P1 (#0 → #3)',
        readoutLabel: 'CLÉ PARTITION',
        readoutValue: 'P1 : #0 #1 #2 #3',
        soundCue: 'send',
      },
      {
        badge: '3. LECTEURS INDÉPENDANTS',
        caption: 'La tête Facturation lit #3 pendant que la tête Analytics traite #1 à son propre rythme',
        readoutLabel: 'OFFSETS ACTIFS',
        readoutValue: 'GRP A:#3 · GRP B:#1',
        soundCue: 'send',
      },
      {
        badge: '4. REJEU TEMPOREL (REPLAY)',
        caption: 'Les blocs restent intacts : la tête Analytics recule à l’offset #0 pour tout rejouer !',
        readoutLabel: 'REJEU HISTORIQUE',
        readoutValue: 'SEEK OFFSET → #0',
        soundCue: 'retry',
      },
      {
        badge: '5. PARALLÉLISME MASSIF ✓',
        caption: 'Producteurs et groupes de consommateurs scalent librement sans jamais se bloquer',
        readoutLabel: 'DÉBIT CLUSTER',
        readoutValue: '3× PARALLÈLE ✓',
        soundCue: 'success',
      },
    ],
    outroTakeaways: [
      'Append-Only Log : Les événements restent persistés et rejouables à tout instant',
      'Partitions : Garantissent l’ordre strict par clé et le parallélisme horizontal',
      'Consumer Groups : Chaque service maintient son propre curseur d’offset',
    ],
    en: {
      title: 'Kafka Log · 3D Conveyor',
      subtitle: '3 Append-Only Partitions & Reader Heads',
      steps: [
        {
          badge: '1. APPEND-ONLY LOG',
          caption: 'The producer stamping arm appends immutable offset blocks onto tracks P0, P1, and P2',
          readoutLabel: 'PARTITIONS',
          readoutValue: '3 TRACKS · APPEND',
        },
        {
          badge: '2. STRICT KEY ORDER',
          caption: 'Every event sharing the same order_id lands strictly in sequence on Partition P1',
          readoutLabel: 'PARTITION KEY',
          readoutValue: 'P1: #0 #1 #2 #3',
        },
        {
          badge: '3. INDEPENDENT READERS',
          caption: 'Billing Head A reads offset #3 while Analytics Head B reads #1 at its own pace',
          readoutLabel: 'ACTIVE OFFSETS',
          readoutValue: 'GRP A:#3 · GRP B:#1',
        },
        {
          badge: '4. TIME-TRAVEL REPLAY',
          caption: 'Blocks stay immutable on the belt — Analytics rewinds cleanly to offset #0 to replay!',
          readoutLabel: 'OFFSET REWIND',
          readoutValue: 'SEEK OFFSET → #0',
        },
        {
          badge: '5. MASSIVE PARALLELISM ✓',
          caption: 'Producers and consumer groups scale independently with full audit replay',
          readoutLabel: 'THROUGHPUT',
          readoutValue: '3× PARALLEL ✓',
        },
      ],
      outroTakeaways: [
        'Append-Only Log: Events remain durable and replayable by any consumer at any time',
        'Partitions: Guarantee strict ordering per key while scaling horizontally',
        'Consumer Groups: Each downstream service tracks its own independent offset cursor',
      ],
    },
  },
];

// ── 2. BESPOKE 3D MECHANICAL GEOMETRY RENDERERS (8 MACHINES) ─────────────────

function renderTokenBucketMachine(
  ctx: CanvasRenderingContext2D,
  proj: IsoProjection,
  stepIdx: number,
  sub: number,
  scale: number,
  isLight: boolean,
): void {
  const lw = Math.max(1.1, 1.5 * scale);
  const chassis = makeIsoChassisStyle(isLight, lw);
  const brass = makeIsoMetalStyle('#f59e0b', isLight, lw);
  const steel = makeIsoMetalStyle('#64748b', isLight, lw);
  const cyan = makeIsoMetalStyle('#22d3ee', isLight, lw);
  const red = makeIsoMetalStyle('#ef4444', isLight, lw);

  drawIsoWorkbenchPlinth(ctx, 8.2, 6.2, proj, isLight, lw);

  // Compute physical token level (0..4) across the 6 steps
  let fillRatio = 1.0;
  let visibleTokens = 4;
  if (stepIdx === 0) {
    fillRatio = lerp(0.85, 1.0, easeOutCubic(sub));
    visibleTokens = 4;
  } else if (stepIdx === 1) {
    fillRatio = lerp(1.0, 0.75, easeInOutQuad(sub));
    visibleTokens = sub < 0.35 ? 4 : 3;
  } else if (stepIdx === 2) {
    fillRatio = lerp(0.75, 0.04, easeInOutQuad(sub));
    visibleTokens = Math.max(0, Math.round(lerp(3, 0, sub)));
  } else if (stepIdx === 3) {
    fillRatio = 0.04;
    visibleTokens = 0;
  } else if (stepIdx === 4) {
    fillRatio = lerp(0.05, 0.78, easeOutCubic(sub));
    visibleTokens = Math.min(3, Math.floor(sub * 3.6));
  } else {
    fillRatio = 0.62 + Math.sin(sub * Math.PI * 2) * 0.08;
    visibleTokens = 3;
  }

  // 1. Rear-Right 3U Backend Server Rack (receiving authorized tokens)
  const rackActive = stepIdx === 1 || stepIdx === 2 || stepIdx === 5;
  for (let b = 0; b < 3; b++) {
    drawIsoBox(
      ctx,
      { x: 1.75, y: -2.05, w: 1.9, d: 1.85, r: 0.14 },
      0.04 + b * 0.62,
      0.54,
      proj,
      b === 2 ? (rackActive ? cyan : steel) : chassis,
    );
  }
  drawTag3D(ctx, [2.7, -1.1, 2.35], proj, 'BACKEND API', rackActive ? '#22d3ee' : '#64748b', scale, isLight);

  // 2. Main Shaded 3D Pipe from Tank Valve -> Backend Rack
  const exitPipe: Point3[] = [
    [0.0, -0.2, 0.35],
    [1.2, -0.2, 0.35],
    [1.8, -1.0, 0.35],
  ];
  drawIsoTube(ctx, exitPipe, 9 * scale, proj, {
    bodyColor: stepIdx === 3 ? '#334155' : '#1e3a5f',
    highlightColor: stepIdx === 3 ? '#64748b' : '#38bdf8',
    borderColor: isLight ? '#0f172a' : '#020617',
  });

  // 3. Red HTTP 429 Overflow Reject Chute (front-left)
  const rejectPipe: Point3[] = [
    [-0.95, 0.55, 0.45],
    [-2.5, 1.35, 0.25],
    [-3.45, 2.0, 0.05],
  ];
  drawIsoTube(ctx, rejectPipe, 8 * scale, proj, {
    bodyColor: stepIdx === 3 ? '#991b1b' : '#334155',
    highlightColor: stepIdx === 3 ? '#fca5a5' : '#64748b',
    borderColor: isLight ? '#0f172a' : '#020617',
  });

  // Red Overflow Gate Flap block
  const flapZ = stepIdx === 3 ? lerp(0.55, 1.05, easeOutCubic(Math.min(1, sub * 2.5))) : 0.48;
  drawIsoBox(ctx, { x: -1.65, y: 0.65, w: 0.65, d: 0.55, r: 0.08 }, flapZ, 0.52, proj, stepIdx === 3 ? red : steel);
  if (stepIdx === 3) {
    drawTag3D(ctx, [-2.75, 1.85, 1.25], proj, '429 REJETÉ', '#ef4444', scale, isLight);
  }

  // 4. Bottom Metering Valve Housing under Glass Tank
  drawIsoBox(ctx, { x: -1.15, y: -1.15, w: 2.3, d: 2.3, r: 0.28 }, 0.02, 0.55, proj, chassis);
  // Valve handwheel / gear on front face
  drawIsoGear(
    ctx,
    -0.55,
    0.0,
    0.58,
    1.12,
    0.16,
    10,
    stepIdx === 1 || stepIdx === 2 || stepIdx === 5 ? sub * Math.PI * 2 : 0,
    proj,
    stepIdx === 3 ? red : brass,
  );

  // 5. Central Transparent Glass Token Tank (Anatomy Star Piece!)
  drawIsoGlassTank(ctx, -0.55, 0.0, 1.05, 0.78, 2.45, fillRatio, '#f59e0b', proj, isLight, lw);

  // Stacked physical 3D brass token coins visible inside tank
  for (let i = 0; i < visibleTokens; i++) {
    const coinZ = 0.92 + i * 0.44;
    drawIsoCylinder(ctx, -0.55, 0.0, 0.72, coinZ, 0.24, proj, brass, 22);
  }

  // 6. Overhead Brass Refill Pipe + Nozzle dripping golden tokens
  const refillPipe: Point3[] = [
    [-3.4, -1.6, 3.85],
    [-0.55, -1.6, 3.85],
    [-0.55, 0.0, 3.85],
    [-0.55, 0.0, 3.45],
  ];
  drawIsoTube(ctx, refillPipe, 7.5 * scale, proj, {
    bodyColor: '#b45309',
    highlightColor: '#fde68a',
    borderColor: isLight ? '#0f172a' : '#020617',
  });
  drawIsoCylinder(ctx, -0.55, 0.0, 0.34, 3.32, 0.28, proj, brass, 18);

  // Falling recharge token during step 4 & 5
  if (stepIdx === 4 || stepIdx === 5) {
    const dropT = (sub * 2) % 1;
    const dropZ = lerp(3.2, 1.8, easeInOutQuad(dropT));
    drawIsoCylinder(ctx, -0.55, 0.0, 0.42, dropZ, 0.2, proj, brass, 18);
  }

  // 7. Animated Capsules flowing through pipes
  if (stepIdx === 1) {
    drawCapsule3D(ctx, samplePath3(exitPipe, easeInOutQuad(sub)), proj, '200 OK', '#22d3ee', scale, isLight);
  } else if (stepIdx === 2) {
    for (let k = 0; k < 3; k++) {
      const kt = clamp01(sub * 1.4 - k * 0.24);
      if (kt > 0.02 && kt < 0.98) {
        drawCapsule3D(ctx, samplePath3(exitPipe, kt), proj, `#${k + 2}`, '#f59e0b', scale, isLight);
      }
    }
  } else if (stepIdx === 3) {
    drawCapsule3D(ctx, samplePath3(rejectPipe, easeOutCubic(sub)), proj, '429', '#ef4444', scale, isLight);
  } else if (stepIdx === 5) {
    drawCapsule3D(ctx, samplePath3(exitPipe, (sub * 1.5) % 1), proj, '200', '#22d3ee', scale, isLight);
  }

  // 8. Analog Industrial Pressure Gauge mounted on front-right plinth
  const [dialX, dialY] = isoProject([2.45, 1.85, 0.7], proj);
  drawIsoDialGauge(
    ctx,
    dialX,
    dialY,
    Math.round(44 * scale),
    fillRatio,
    stepIdx === 3 ? '#ef4444' : '#f59e0b',
    'TOKENS',
    `${visibleTokens}/4`,
    isLight,
  );
}

function renderCircuitBreakerMachine(
  ctx: CanvasRenderingContext2D,
  proj: IsoProjection,
  stepIdx: number,
  sub: number,
  scale: number,
  isLight: boolean,
): void {
  const lw = Math.max(1.1, 1.5 * scale);
  const chassis = makeIsoChassisStyle(isLight, lw);
  const copper = makeIsoMetalStyle('#f59e0b', isLight, lw);
  const steel = makeIsoMetalStyle('#64748b', isLight, lw);
  const red = makeIsoMetalStyle('#ef4444', isLight, lw);
  const cyan = makeIsoMetalStyle('#22d3ee', isLight, lw);

  drawIsoWorkbenchPlinth(ctx, 8.4, 6.0, proj, isLight, lw);

  // State parameters
  let leverAngle = 0; // 0 = CLOSED (flat), 1 = OPEN (up 60°), 0.45 = HALF-OPEN
  let thermalRatio = 0.18;
  if (stepIdx === 0) {
    leverAngle = 0;
    thermalRatio = 0.18;
  } else if (stepIdx === 1) {
    leverAngle = 0.04 * Math.sin(sub * Math.PI * 8); // vibrating under overload
    thermalRatio = lerp(0.25, 0.94, easeInOutQuad(sub));
  } else if (stepIdx === 2) {
    leverAngle = lerp(0, 1.0, easeOutCubic(Math.min(1, sub * 3.2)));
    thermalRatio = lerp(0.94, 0.72, sub);
  } else if (stepIdx === 3) {
    leverAngle = lerp(1.0, 0.42, easeInOutQuad(Math.min(1, sub * 2)));
    thermalRatio = lerp(0.68, 0.42, sub);
  } else {
    leverAngle = lerp(0.42, 0.0, easeOutCubic(Math.min(1, sub * 2.5)));
    thermalRatio = lerp(0.4, 0.22, sub);
  }

  const isTripped = stepIdx === 2;
  const isOverload = stepIdx === 1;

  // 1. Rear Thermal Glass Column Gauge
  drawIsoGlassTank(
    ctx,
    0.0,
    -1.9,
    0.62,
    0.1,
    2.45,
    thermalRatio,
    thermalRatio > 0.65 ? '#ef4444' : thermalRatio > 0.35 ? '#f59e0b' : '#22d3ee',
    proj,
    isLight,
    lw,
  );
  drawTag3D(ctx, [0.0, -1.9, 2.85], proj, 'THERMAL', thermalRatio > 0.65 ? '#ef4444' : '#f59e0b', scale, isLight);

  // 2. Left Client Input Block + Copper Busbar
  drawIsoBox(ctx, { x: -3.5, y: -0.9, w: 1.45, d: 1.8, r: 0.16 }, 0.04, 1.2, proj, chassis);
  drawIsoBox(ctx, { x: -2.05, y: -0.35, w: 1.55, d: 0.7, r: 0.06 }, 0.45, 0.26, proj, copper);

  // 3. Right Bank API Rack + Right Copper Busbar
  drawIsoBox(ctx, { x: 0.65, y: -0.35, w: 1.45, d: 0.7, r: 0.06 }, 0.45, 0.26, proj, copper);
  for (let b = 0; b < 3; b++) {
    drawIsoBox(
      ctx,
      { x: 2.1, y: -0.95, w: 1.55, d: 1.9, r: 0.14 },
      0.04 + b * 0.56,
      0.48,
      proj,
      b === 2 ? (isOverload || isTripped ? red : cyan) : chassis,
    );
  }
  drawTag3D(ctx, [2.85, 0.0, 2.15], proj, 'BANK API', isOverload || isTripped ? '#ef4444' : '#22d3ee', scale, isLight);

  // 4. Central Heavy Breaker Switch Housing + Contact Jaws
  drawIsoBox(ctx, { x: -0.95, y: -0.85, w: 1.9, d: 1.7, r: 0.18 }, 0.04, 0.48, proj, steel);
  // Pivot bracket left
  drawIsoCylinder(ctx, -0.58, 0.0, 0.24, 0.52, 0.48, proj, copper, 16);
  // Catch jaw right
  drawIsoBox(ctx, { x: 0.45, y: -0.32, w: 0.34, d: 0.64, r: 0.06 }, 0.52, 0.46, proj, copper);

  // 5. Pivoting 3D Mechanical Breaker Lever Arm (drawn via 3D shaded tube + red handle grip!)
  const rad = leverAngle * (Math.PI * 0.36);
  const armLen = 1.45;
  const tipX = -0.58 + Math.cos(rad) * armLen;
  const tipZ = 0.84 + Math.sin(rad) * armLen;
  drawIsoTube(
    ctx,
    [
      [-0.58, 0, 0.84],
      [tipX, 0, tipZ],
    ],
    10 * scale,
    proj,
    {
      bodyColor: isTripped ? '#dc2626' : stepIdx === 3 ? '#d97706' : '#0ea5e9',
      highlightColor: '#ffffff',
      borderColor: isLight ? '#0f172a' : '#020617',
    },
  );
  // Insulated handle grip cylinder at tip
  drawIsoCylinder(ctx, tipX, 0, 0.24, tipZ - 0.12, 0.28, proj, isTripped ? red : stepIdx === 3 ? copper : cyan, 16);

  // 6. Front-Left Local Fallback Module (activated when OPEN!)
  const fallbackPipe: Point3[] = [
    [-2.7, 0.9, 0.4],
    [-2.1, 1.95, 0.32],
    [-0.9, 1.95, 0.32],
  ];
  drawIsoTube(ctx, fallbackPipe, 7 * scale, proj, {
    bodyColor: isTripped ? '#0ea5e9' : '#334155',
    highlightColor: isTripped ? '#bae6fd' : '#64748b',
    borderColor: isLight ? '#0f172a' : '#020617',
    dashed: !isTripped,
  });
  drawIsoBox(ctx, { x: -1.0, y: 1.45, w: 1.5, d: 1.1, r: 0.14 }, 0.04, 0.72, proj, isTripped ? cyan : chassis);
  drawTag3D(ctx, [-0.25, 2.0, 1.12], proj, 'FALLBACK 1ms', isTripped ? '#22d3ee' : '#64748b', scale, isLight);

  // 7. Animated Current Capsules
  const mainFlow: Point3[] = [
    [-2.6, 0, 0.95],
    [0.0, 0, 0.95],
    [2.4, 0, 0.95],
  ];
  if (stepIdx === 0 || stepIdx === 4) {
    drawCapsule3D(ctx, samplePath3(mainFlow, (sub * 1.4) % 1), proj, '200 OK', '#22d3ee', scale, isLight);
  } else if (stepIdx === 1) {
    drawCapsule3D(ctx, samplePath3(mainFlow, 1 - (sub * 1.3) % 1), proj, '503 ERR', '#ef4444', scale, isLight);
  } else if (stepIdx === 2) {
    // Sparks at gap + capsule rerouted to Fallback!
    drawCapsule3D(ctx, samplePath3(fallbackPipe, (sub * 1.6) % 1), proj, 'CACHE', '#22d3ee', scale, isLight);
    const [gx, gy] = isoProject([0.55, 0, 0.95], proj);
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(2, 2.6 * scale);
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + sub * 8;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(a) * 18 * scale, gy + Math.sin(a) * 18 * scale);
      ctx.stroke();
    }
    ctx.restore();
  } else if (stepIdx === 3) {
    drawCapsule3D(ctx, samplePath3(mainFlow, easeInOutQuad(sub)), proj, 'PROBE', '#f59e0b', scale, isLight);
  }

  // 8. Analog Failure-Rate Dial on Front-Right
  const [dialX, dialY] = isoProject([2.5, 1.85, 0.65], proj);
  drawIsoDialGauge(
    ctx,
    dialX,
    dialY,
    Math.round(44 * scale),
    thermalRatio,
    thermalRatio > 0.65 ? '#ef4444' : thermalRatio > 0.35 ? '#f59e0b' : '#22d3ee',
    'ERRORS',
    `${Math.round(thermalRatio * 100)}%`,
    isLight,
  );
}

function renderCacheLockMachine(
  ctx: CanvasRenderingContext2D,
  proj: IsoProjection,
  stepIdx: number,
  sub: number,
  scale: number,
  isLight: boolean,
): void {
  const lw = Math.max(1.1, 1.5 * scale);
  const chassis = makeIsoChassisStyle(isLight, lw);
  const brass = makeIsoMetalStyle('#f59e0b', isLight, lw);
  const cyan = makeIsoMetalStyle('#22d3ee', isLight, lw);
  const red = makeIsoMetalStyle('#ef4444', isLight, lw);
  const steel = makeIsoMetalStyle('#64748b', isLight, lw);

  drawIsoWorkbenchPlinth(ctx, 8.4, 6.2, proj, isLight, lw);

  // 1. Rear-Right 3-Platter Rotating SQL Storage Drum
  const sqlSpinning = stepIdx === 2 || stepIdx === 3;
  const drumAngle = sqlSpinning ? sub * Math.PI * 2 : 0;
  drawIsoCylinder(ctx, 2.35, -1.55, 1.05, 0.05, 0.45, proj, chassis, 26);
  drawIsoCylinder(ctx, 2.35, -1.55, 1.08, 0.5, 0.14, proj, sqlSpinning ? cyan : steel, 26);
  drawIsoCylinder(ctx, 2.35, -1.55, 1.05, 0.64, 0.45, proj, chassis, 26);
  drawIsoCylinder(ctx, 2.35, -1.55, 1.08, 1.09, 0.14, proj, sqlSpinning ? cyan : steel, 26);
  drawIsoGear(ctx, 2.35, -1.55, 1.24, 0.92, 0.24, 12, drumAngle, proj, sqlSpinning ? cyan : steel);
  drawTag3D(ctx, [2.35, -1.55, 2.15], proj, 'POSTGRES SQL', sqlSpinning ? '#22d3ee' : '#64748b', scale, isLight);

  // 2. Curved 3D Miss-Bypass Pipe connecting RAM Lock Housing -> SQL Drum
  const missPipe: Point3[] = [
    [-0.1, -0.8, 0.45],
    [0.45, -1.55, 0.45],
    [1.35, -1.55, 0.45],
  ];
  drawIsoTube(ctx, missPipe, 8.5 * scale, proj, {
    bodyColor: sqlSpinning ? '#0284c7' : '#334155',
    highlightColor: sqlSpinning ? '#7dd3fc' : '#64748b',
    borderColor: isLight ? '#0f172a' : '#020617',
    dashed: !sqlSpinning,
  });

  // 3. Foreground Cutaway RAM Lock Housing (5-Pin Tumbler Barrel!)
  drawIsoBox(ctx, { x: -3.1, y: -0.55, w: 3.9, d: 2.15, r: 0.22 }, 0.04, 0.86, proj, chassis);
  // Highlight shear-line rail strip across top deck
  drawIsoBox(
    ctx,
    { x: -2.9, y: 0.28, w: 3.5, d: 0.48, r: 0.08 },
    0.9,
    0.1,
    proj,
    stepIdx === 4 ? cyan : stepIdx === 1 ? red : steel,
  );

  // 4. Sliding Keyblade entering from left
  const keySlide = stepIdx === 0 ? lerp(-1.5, 0, easeOutCubic(sub)) : 0;
  drawIsoBox(
    ctx,
    { x: -3.75 + keySlide, y: 0.36, w: 3.85, d: 0.32, r: 0.06 },
    0.34,
    0.26,
    proj,
    stepIdx === 4 ? cyan : brass,
  );

  // 5. Five Vertical Brass Tumbler Pins rising out of the cutaway housing!
  const pinHeightsMiss = [0.65, 0.65, 1.32, 1.24, 0.65]; // Pins 2 & 3 jam above shear line on MISS!
  const pinHeightsHit = [0.65, 0.65, 0.65, 0.65, 0.65]; // All 5 flush at shear line on HIT!
  for (let i = 0; i < 5; i++) {
    const px = -2.4 + i * 0.64;
    let h = 0.65;
    let isJammed = false;
    if (stepIdx === 0) {
      const wave = clamp01((sub - i * 0.12) * 3);
      h = lerp(0.35, pinHeightsMiss[i], easeOutCubic(wave));
    } else if (stepIdx === 1 || stepIdx === 2) {
      h = pinHeightsMiss[i];
      isJammed = i === 2 || i === 3;
    } else if (stepIdx === 3) {
      h = lerp(pinHeightsMiss[i], pinHeightsHit[i], easeInOutQuad(sub));
    } else {
      h = pinHeightsHit[i];
    }
    const pinStyle = isJammed ? red : stepIdx === 4 ? cyan : brass;
    drawIsoCylinder(ctx, px, 0.52, 0.2, 0.92, h, proj, pinStyle, 14);
  }
  drawTag3D(ctx, [-1.15, 0.52, 2.55], proj, 'REDIS RAM', stepIdx === 4 ? '#22d3ee' : stepIdx === 1 ? '#ef4444' : '#f59e0b', scale, isLight);

  // 6. Animated Capsules along Miss/Hydration Pipe
  if (stepIdx === 2) {
    drawCapsule3D(ctx, samplePath3(missPipe, easeInOutQuad(sub)), proj, 'SELECT', '#f59e0b', scale, isLight);
  } else if (stepIdx === 3) {
    drawCapsule3D(ctx, samplePath3(missPipe, 1 - easeInOutQuad(sub)), proj, 'ROW JSON', '#22d3ee', scale, isLight);
  } else if (stepIdx === 4) {
    const hitOut: Point3[] = [
      [0.8, 0.52, 0.8],
      [2.6, 1.3, 0.8],
    ];
    drawCapsule3D(ctx, samplePath3(hitOut, easeOutCubic(sub)), proj, 'HIT 0.8ms', '#22d3ee', scale, isLight);
  }

  // 7. Analog Latency Dial on front-right
  const [dialX, dialY] = isoProject([2.45, 1.95, 0.65], proj);
  const isFast = stepIdx === 4;
  drawIsoDialGauge(
    ctx,
    dialX,
    dialY,
    Math.round(44 * scale),
    isFast ? 0.08 : stepIdx === 2 ? 0.9 : 0.45,
    isFast ? '#22d3ee' : stepIdx === 2 ? '#ef4444' : '#f59e0b',
    'LATENCY',
    isFast ? '0.8ms' : stepIdx === 2 ? '45ms' : 'MISS',
    isLight,
  );
}

function renderLoadBalancerMachine(
  ctx: CanvasRenderingContext2D,
  proj: IsoProjection,
  stepIdx: number,
  sub: number,
  scale: number,
  isLight: boolean,
): void {
  const lw = Math.max(1.1, 1.5 * scale);
  const chassis = makeIsoChassisStyle(isLight, lw);
  const blue = makeIsoMetalStyle('#3b82f6', isLight, lw);
  const cyan = makeIsoMetalStyle('#22d3ee', isLight, lw);
  const red = makeIsoMetalStyle('#ef4444', isLight, lw);
  const steel = makeIsoMetalStyle('#64748b', isLight, lw);

  drawIsoWorkbenchPlinth(ctx, 8.6, 6.4, proj, isLight, lw);

  const nodeBDown = stepIdx === 2 || stepIdx === 3;
  const loads =
    stepIdx === 0
      ? [0.22, 0.22, 0.22]
      : stepIdx === 1
      ? [0.42, 0.42, 0.42]
      : stepIdx === 2
      ? [0.44, 0.96, 0.44]
      : stepIdx === 3
      ? [0.64, 0.0, 0.64]
      : [0.4, 0.38, 0.4];

  // 1. Three Rear Server Racks (A, B, C) with live 3D Glass Load Columns
  const rackCoords: Array<{ x: number; y: number; name: string }> = [
    { x: -2.55, y: -1.85, name: 'NODE A' },
    { x: 0.0, y: -2.05, name: 'NODE B' },
    { x: 2.55, y: -1.85, name: 'NODE C' },
  ];

  // 3 Branched Shaded 3D Conduits from central distributor [0, 0.85, 0.42] -> Racks A, B, C
  const pipes: Point3[][] = rackCoords.map((rc) => [
    [0, 0.85, 0.42],
    [rc.x * 0.65, -0.35, 0.42],
    [rc.x, rc.y + 0.75, 0.42],
  ]);

  pipes.forEach((pts, idx) => {
    const blocked = idx === 1 && stepIdx === 3;
    drawIsoTube(ctx, pts, 7.5 * scale, proj, {
      bodyColor: blocked ? '#450a0a' : idx === 1 && stepIdx === 2 ? '#991b1b' : '#1d4ed8',
      highlightColor: blocked ? '#ef4444' : '#93c5fd',
      borderColor: isLight ? '#0f172a' : '#020617',
      dashed: blocked,
    });
  });

  rackCoords.forEach((rc, idx) => {
    const isErr = idx === 1 && nodeBDown;
    for (let b = 0; b < 3; b++) {
      drawIsoBox(
        ctx,
        { x: rc.x - 0.72, y: rc.y - 0.65, w: 1.44, d: 1.3, r: 0.12 },
        0.04 + b * 0.48,
        0.4,
        proj,
        b === 2 ? (isErr ? red : blue) : chassis,
      );
    }
    // Live Glass Load Column standing next to each rack
    drawIsoGlassTank(
      ctx,
      rc.x,
      rc.y,
      0.34,
      1.52,
      1.25,
      loads[idx],
      isErr ? '#ef4444' : '#22d3ee',
      proj,
      isLight,
      lw * 0.85,
    );
    drawTag3D(ctx, [rc.x, rc.y, 3.05], proj, isErr ? 'NODE B ✕' : rc.name, isErr ? '#ef4444' : '#3b82f6', scale, isLight);
  });

  // 2. Central Rotating L7 Distributor Hub & Gear
  drawIsoCylinder(ctx, 0, 0.85, 1.15, 0.04, 0.68, proj, chassis, 24);
  drawIsoGear(ctx, 0, 0.85, 0.74, 1.04, 0.28, 10, sub * Math.PI * 2 + stepIdx, proj, blue);
  drawIsoCylinder(ctx, 0, 0.85, 0.36, 1.04, 0.32, proj, cyan, 16);

  // Inbound front pipe
  const inPipe: Point3[] = [
    [0, 3.0, 0.42],
    [0, 1.9, 0.42],
  ];
  drawIsoTube(ctx, inPipe, 9.5 * scale, proj, {
    bodyColor: '#0284c7',
    highlightColor: '#bae6fd',
    borderColor: isLight ? '#0f172a' : '#020617',
  });

  // 3. Animated Traffic Capsules across active conduits
  const activeIndices = stepIdx === 3 ? [0, 2] : [0, 1, 2];
  activeIndices.forEach((pIdx, k) => {
    const t = (sub * 1.4 + k * 0.33) % 1;
    const isBError = pIdx === 1 && stepIdx === 2;
    drawCapsule3D(
      ctx,
      samplePath3(pipes[pIdx], t),
      proj,
      isBError ? '503' : `REQ ${k + 1}`,
      isBError ? '#ef4444' : '#22d3ee',
      scale,
      isLight,
    );
  });

  // Closed Diverter Gate block on Pipe B during Step 3
  if (stepIdx === 3) {
    drawIsoBox(ctx, { x: -0.35, y: -0.55, w: 0.7, d: 0.45, r: 0.08 }, 0.25, 0.8, proj, red);
  }
  // Inbound capsule
  drawCapsule3D(ctx, samplePath3(inPipe, (sub * 1.8) % 1), proj, 'HTTP', '#f59e0b', scale, isLight);
  // Subtle pedestal label
  drawTag3D(ctx, [2.35, 1.85, 0.6], proj, 'L7 ROTOR', '#3b82f6', scale, isLight);
  // Extra decorative gear pin
  drawIsoCylinder(ctx, -2.5, 1.85, 0.26, 0.04, 0.28, proj, steel, 14);
}

function renderTcpUdpRigMachine(
  ctx: CanvasRenderingContext2D,
  proj: IsoProjection,
  stepIdx: number,
  sub: number,
  scale: number,
  isLight: boolean,
): void {
  const lw = Math.max(1.1, 1.5 * scale);
  const chassis = makeIsoChassisStyle(isLight, lw);
  const amber = makeIsoMetalStyle('#f59e0b', isLight, lw);
  const blue = makeIsoMetalStyle('#3b82f6', isLight, lw);
  const violet = makeIsoMetalStyle('#8b5cf6', isLight, lw);
  const red = makeIsoMetalStyle('#ef4444', isLight, lw);
  const cyan = makeIsoMetalStyle('#22d3ee', isLight, lw);

  drawIsoWorkbenchPlinth(ctx, 9.0, 6.2, proj, isLight, lw);

  // ── LEFT RIG: UDP OPEN FLYWHEEL CHUTE ──
  drawIsoBox(ctx, { x: -3.8, y: -2.2, w: 2.3, d: 1.2, r: 0.14 }, 0.04, 1.0, proj, amber);
  drawTag3D(ctx, [-2.65, -1.6, 1.42], proj, 'UDP SENDER', '#f59e0b', scale, isLight);

  // Open UDP Chute with physical break/gap in the middle
  const udpTop: Point3[] = [
    [-2.65, -1.0, 0.72],
    [-2.65, -0.05, 0.56],
  ];
  const udpBot: Point3[] = [
    [-2.65, 0.55, 0.46],
    [-2.65, 1.65, 0.3],
  ];
  drawIsoTube(ctx, udpTop, 8 * scale, proj, {
    bodyColor: '#b45309',
    highlightColor: '#fde68a',
    borderColor: isLight ? '#0f172a' : '#020617',
  });
  drawIsoTube(ctx, udpBot, 8 * scale, proj, {
    bodyColor: '#b45309',
    highlightColor: '#fde68a',
    borderColor: isLight ? '#0f172a' : '#020617',
  });

  // 4 UDP Receiver Slots at front-left
  for (let i = 0; i < 4; i++) {
    const sx = -3.75 + i * 0.62;
    const isLost = stepIdx >= 1 && (i === 1 || i === 3);
    const isFilled = stepIdx >= 1 && (i === 0 || i === 2);
    drawIsoBox(
      ctx,
      { x: sx, y: 1.65, w: 0.48, d: 0.72, r: 0.08 },
      0.04,
      isFilled ? 0.62 : 0.24,
      proj,
      isLost ? red : isFilled ? amber : chassis,
    );
  }

  // ── RIGHT RIG: TCP INTERLOCK + ACK TRACK + RETRY PISTON ──
  drawIsoBox(ctx, { x: 1.35, y: -2.2, w: 2.3, d: 1.2, r: 0.14 }, 0.04, 1.0, proj, blue);
  drawTag3D(ctx, [2.5, -1.6, 1.42], proj, 'TCP SENDER', '#3b82f6', scale, isLight);

  // 3-Way Mechanical Interlock Gears on TCP bridge
  const locked = stepIdx >= 2;
  const gearRot = stepIdx === 2 ? sub * Math.PI * 2 : locked ? Math.PI * 0.5 : 0;
  drawIsoGear(ctx, 1.85, -0.3, 0.58, 0.52, 0.2, 8, gearRot, proj, locked ? violet : chassis);
  drawIsoGear(ctx, 2.85, -0.3, 0.58, 0.52, 0.2, 8, -gearRot + 0.35, proj, locked ? cyan : chassis);

  // Primary TCP Delivery Rail + Parallel ACK Return Rail
  const tcpDown: Point3[] = [
    [2.15, -1.0, 0.58],
    [2.15, 1.65, 0.32],
  ];
  const tcpAck: Point3[] = [
    [3.05, 1.65, 0.32],
    [3.05, -1.0, 0.58],
  ];
  drawIsoTube(ctx, tcpDown, 8 * scale, proj, {
    bodyColor: locked ? '#1d4ed8' : '#334155',
    highlightColor: locked ? '#93c5fd' : '#64748b',
    borderColor: isLight ? '#0f172a' : '#020617',
  });
  drawIsoTube(ctx, tcpAck, 6.5 * scale, proj, {
    bodyColor: locked ? '#0e7490' : '#334155',
    highlightColor: locked ? '#67e8f9' : '#64748b',
    borderColor: isLight ? '#0f172a' : '#020617',
    dashed: !locked,
  });

  // Side Pneumatic Retry Piston on TCP rig (fires in step 3!)
  const pistonPush = stepIdx === 3 ? Math.sin(sub * Math.PI) * 0.55 : 0;
  drawIsoBox(ctx, { x: 0.45 + pistonPush, y: 0.15, w: 0.95, d: 0.55, r: 0.08 }, 0.35, 0.42, proj, stepIdx === 3 ? cyan : chassis);

  // 4 TCP Receiver Slots at front-right
  for (let i = 0; i < 4; i++) {
    const sx = 1.35 + i * 0.62;
    const isFilled = stepIdx >= 4 || (stepIdx === 3 && i <= 2);
    drawIsoBox(
      ctx,
      { x: sx, y: 1.65, w: 0.48, d: 0.72, r: 0.08 },
      0.04,
      isFilled ? 0.64 : 0.24,
      proj,
      isFilled ? blue : chassis,
    );
  }

  // Animated Capsules
  if (stepIdx === 0) {
    drawCapsule3D(ctx, samplePath3(udpTop, sub), proj, '#1', '#f59e0b', scale, isLight);
    drawCapsule3D(ctx, samplePath3(udpBot, sub), proj, '#3', '#f59e0b', scale, isLight);
  } else if (stepIdx === 1) {
    // Packet #2 dropping straight down into gap!
    drawCapsule3D(ctx, [-2.65, 0.25, lerp(0.55, -0.35, easeInOutQuad(sub))], proj, 'DROP ✕', '#ef4444', scale, isLight);
  } else if (stepIdx === 2) {
    drawCapsule3D(ctx, samplePath3(tcpDown, sub), proj, 'SYN', '#8b5cf6', scale, isLight);
    drawCapsule3D(ctx, samplePath3(tcpAck, sub), proj, 'SYN-ACK', '#22d3ee', scale, isLight);
  } else if (stepIdx === 3) {
    drawCapsule3D(ctx, samplePath3(tcpDown, sub), proj, 'RETRY #2', '#3b82f6', scale, isLight);
    drawCapsule3D(ctx, samplePath3(tcpAck, (sub + 0.5) % 1), proj, 'ACK 2', '#22d3ee', scale, isLight);
  } else {
    drawTag3D(ctx, [-2.65, 2.5, 1.05], proj, 'UDP: 2/4', '#ef4444', scale, isLight);
    drawTag3D(ctx, [2.5, 2.5, 1.05], proj, 'TCP: 4/4 ✓', '#22d3ee', scale, isLight);
  }
}

function renderDbShardingMachine(
  ctx: CanvasRenderingContext2D,
  proj: IsoProjection,
  stepIdx: number,
  sub: number,
  scale: number,
  isLight: boolean,
): void {
  const lw = Math.max(1.1, 1.5 * scale);
  const chassis = makeIsoChassisStyle(isLight, lw);
  const lime = makeIsoMetalStyle('#a3e635', isLight, lw);
  const cyan = makeIsoMetalStyle('#22d3ee', isLight, lw);
  const amber = makeIsoMetalStyle('#f59e0b', isLight, lw);

  drawIsoWorkbenchPlinth(ctx, 8.6, 6.4, proj, isLight, lw);

  // 1. Three Independent Primary SQL Storage Drums (Shards 0, 1, 2) + Rear Read Replica
  const shards: Array<{ x: number; y: number; name: string }> = [
    { x: -2.6, y: -0.95, name: 'SHARD 0' },
    { x: 0.0, y: -1.15, name: 'SHARD 1' },
    { x: 2.6, y: -0.95, name: 'SHARD 2' },
  ];
  const pipes: Point3[][] = shards.map((s) => [
    [0, 1.35, 0.55],
    [s.x * 0.72, 0.25, 0.45],
    [s.x, s.y + 0.72, 0.42],
  ]);
  pipes.forEach((pts) => {
    drawIsoTube(ctx, pts, 7.5 * scale, proj, {
      bodyColor: '#4d7c0f',
      highlightColor: '#d9f99d',
      borderColor: isLight ? '#0f172a' : '#020617',
    });
  });

  // WAL Replication Pipe from Shard 1 -> Read Replica
  const walPipe: Point3[] = [
    [0.0, -1.85, 0.65],
    [0.0, -2.5, 0.65],
    [2.1, -2.5, 0.65],
  ];
  drawIsoTube(ctx, walPipe, 6.5 * scale, proj, {
    bodyColor: stepIdx >= 2 ? '#b45309' : '#334155',
    highlightColor: stepIdx >= 2 ? '#fde68a' : '#64748b',
    borderColor: isLight ? '#0f172a' : '#020617',
    dashed: stepIdx < 2,
  });

  // Draw Read Replica drum behind Shard 2
  drawIsoCylinder(ctx, 2.55, -2.45, 0.68, 0.05, 0.44, proj, chassis, 20);
  drawIsoCylinder(ctx, 2.55, -2.45, 0.7, 0.49, 0.14, proj, stepIdx >= 2 ? cyan : chassis, 20);
  drawIsoCylinder(ctx, 2.55, -2.45, 0.68, 0.63, 0.44, proj, stepIdx >= 3 ? cyan : chassis, 20);
  drawTag3D(ctx, [2.55, -2.45, 1.55], proj, 'REPLICA R/O', stepIdx >= 2 ? '#22d3ee' : '#64748b', scale, isLight);

  // Draw the 3 Primary SQL Storage Drums
  shards.forEach((s, idx) => {
    const active = stepIdx === 1 || stepIdx === 4 || (stepIdx === 2 && idx === 1);
    drawIsoCylinder(ctx, s.x, s.y, 0.85, 0.05, 0.45, proj, chassis, 22);
    drawIsoCylinder(ctx, s.x, s.y, 0.88, 0.5, 0.12, proj, active ? lime : amber, 22);
    drawIsoCylinder(ctx, s.x, s.y, 0.85, 0.62, 0.48, proj, active ? lime : chassis, 22);
    drawTag3D(ctx, [s.x, s.y, 1.58], proj, s.name, active ? '#a3e635' : '#94a3b8', scale, isLight);
  });

  // 2. Central Rotating Hash-Ring Gear Wheel
  drawIsoCylinder(ctx, 0, 1.35, 1.15, 0.05, 0.48, proj, chassis, 24);
  drawIsoGear(ctx, 0, 1.35, 0.55, 1.06, 0.28, 12, sub * Math.PI * 2 + stepIdx * 0.8, proj, lime);
  drawTag3D(ctx, [0, 1.35, 1.48], proj, 'HASH RING', '#a3e635', scale, isLight);

  // 3. Animated Sharded Capsules & WAL Pulses
  if (stepIdx === 0 || stepIdx === 1 || stepIdx === 4) {
    pipes.forEach((pts, idx) => {
      const t = (sub * 1.45 + idx * 0.3) % 1;
      drawCapsule3D(ctx, samplePath3(pts, t), proj, `u_${idx + 1}`, '#a3e635', scale, isLight);
    });
  }
  if (stepIdx >= 2) {
    drawCapsule3D(ctx, samplePath3(walPipe, (sub * 1.5) % 1), proj, 'WAL', '#f59e0b', scale, isLight);
  }
  if (stepIdx >= 3) {
    const readOut: Point3[] = [
      [2.55, -2.45, 1.2],
      [3.65, -1.9, 1.4],
    ];
    drawCapsule3D(ctx, samplePath3(readOut, (sub * 1.6) % 1), proj, 'SELECT', '#22d3ee', scale, isLight);
  }

  // Throughput Dial
  const [dialX, dialY] = isoProject([-2.75, 1.9, 0.65], proj);
  drawIsoDialGauge(
    ctx,
    dialX,
    dialY,
    Math.round(42 * scale),
    stepIdx === 4 ? 0.94 : stepIdx >= 2 ? 0.72 : 0.48,
    '#a3e635',
    'OPS / S',
    stepIdx === 4 ? '120K' : stepIdx >= 2 ? '84K' : '45K',
    isLight,
  );
}

function renderTlsVaultMachine(
  ctx: CanvasRenderingContext2D,
  proj: IsoProjection,
  stepIdx: number,
  sub: number,
  scale: number,
  isLight: boolean,
): void {
  const lw = Math.max(1.1, 1.5 * scale);
  const chassis = makeIsoChassisStyle(isLight, lw);
  const cyan = makeIsoMetalStyle('#22d3ee', isLight, lw);
  const gold = makeIsoMetalStyle('#f59e0b', isLight, lw);
  const blue = makeIsoMetalStyle('#3b82f6', isLight, lw);
  const steel = makeIsoMetalStyle('#64748b', isLight, lw);

  drawIsoWorkbenchPlinth(ctx, 8.4, 6.2, proj, isLight, lw);

  // 1. Rear Armored Security Vault + 3 Heavy Locking Bolts
  const boltsExtended = stepIdx >= 3 ? (stepIdx === 3 ? easeOutCubic(sub) : 1) : 0;
  drawIsoBox(ctx, { x: -1.65, y: -2.45, w: 3.3, d: 1.95, r: 0.24 }, 0.04, 1.85, proj, chassis);
  drawIsoBox(
    ctx,
    { x: -1.15, y: -2.05, w: 2.3, d: 1.25, r: 0.16 },
    1.89,
    0.26,
    proj,
    stepIdx >= 3 ? cyan : steel,
  );

  // 3 Physical Throwing Steel Bolts protruding from left, right, and top of Vault
  const throwDist = 0.55 * boltsExtended;
  drawIsoBox(ctx, { x: -2.0 - throwDist, y: -1.7, w: 0.75, d: 0.42, r: 0.08 }, 0.78, 0.36, proj, boltsExtended > 0.5 ? cyan : steel);
  drawIsoBox(ctx, { x: 1.25 + throwDist, y: -1.7, w: 0.75, d: 0.42, r: 0.08 }, 0.78, 0.36, proj, boltsExtended > 0.5 ? cyan : steel);
  drawIsoCylinder(ctx, 0, -1.45, 0.3, 2.15, 0.25 + throwDist * 0.65, proj, boltsExtended > 0.5 ? gold : steel, 16);
  drawTag3D(ctx, [0, -1.45, 3.05], proj, stepIdx >= 3 ? 'VAULT SCELLÉ ✓' : 'TLS 1.3 VAULT', stepIdx >= 3 ? '#22d3ee' : '#64748b', scale, isLight);

  // 2. Two Interlocking Diffie-Hellman (ECDHE) Gears in the Foreground
  const spin = stepIdx === 0 ? sub * Math.PI : stepIdx >= 2 ? sub * Math.PI * 2 + stepIdx : sub * Math.PI * 1.2;
  drawIsoCylinder(ctx, -1.25, 1.05, 0.45, 0.04, 0.58, proj, chassis, 18);
  drawIsoCylinder(ctx, 1.25, 1.05, 0.45, 0.04, 0.58, proj, chassis, 18);
  drawIsoGear(ctx, -1.25, 1.05, 0.64, 1.12, 0.28, 10, spin, proj, blue);
  drawIsoGear(ctx, 1.25, 1.05, 0.64, 1.12, 0.28, 10, -spin + 0.32, proj, cyan);
  drawTag3D(ctx, [-1.85, 1.65, 1.38], proj, 'CLIENT ECDHE', '#3b82f6', scale, isLight);
  drawTag3D(ctx, [1.85, 1.65, 1.38], proj, 'SERVER ECDHE', '#22d3ee', scale, isLight);

  // 3. Forged Golden Symmetric AES-256 Key Cylinder sliding into the Armored Vault!
  if (stepIdx >= 2) {
    const keyY = stepIdx === 2 ? 0.55 : stepIdx === 3 ? lerp(0.55, -0.55, easeInOutQuad(sub)) : -0.55;
    const keyZ = stepIdx === 2 ? lerp(1.5, 0.85, easeOutCubic(sub)) : 0.85;
    drawIsoCylinder(ctx, 0, keyY, 0.42, keyZ, 0.56, proj, gold, 20);
    if (stepIdx === 2) {
      drawTag3D(ctx, [0, keyY, keyZ + 0.92], proj, 'AES-256 KEY', '#f59e0b', scale, isLight);
    }
  }

  // 4. Shaded Encrypted Bridge Pipe across the gears
  const bridge: Point3[] = [
    [-2.5, 0.1, 0.5],
    [0.0, 0.1, 0.5],
    [2.5, 0.1, 0.5],
  ];
  drawIsoTube(ctx, bridge, 7.5 * scale, proj, {
    bodyColor: stepIdx >= 4 ? '#0891b2' : '#334155',
    highlightColor: stepIdx >= 4 ? '#a5f3fc' : '#64748b',
    borderColor: isLight ? '#0f172a' : '#020617',
  });

  if (stepIdx === 0) {
    drawCapsule3D(ctx, samplePath3(bridge, easeInOutQuad(sub)), proj, 'HELLO', '#3b82f6', scale, isLight);
  } else if (stepIdx === 1) {
    drawCapsule3D(ctx, samplePath3(bridge, 1 - easeInOutQuad(sub)), proj, 'CERT X509', '#f59e0b', scale, isLight);
  } else if (stepIdx === 4) {
    drawCapsule3D(ctx, samplePath3(bridge, (sub * 1.4) % 1), proj, 'HTTPS TLS', '#22d3ee', scale, isLight);
  }
}

function renderKafkaConveyorMachine(
  ctx: CanvasRenderingContext2D,
  proj: IsoProjection,
  stepIdx: number,
  sub: number,
  scale: number,
  isLight: boolean,
): void {
  const lw = Math.max(1.1, 1.5 * scale);
  const chassis = makeIsoChassisStyle(isLight, lw);
  const amber = makeIsoMetalStyle('#f59e0b', isLight, lw);
  const cyan = makeIsoMetalStyle('#22d3ee', isLight, lw);
  const violet = makeIsoMetalStyle('#8b5cf6', isLight, lw);
  const steel = makeIsoMetalStyle('#64748b', isLight, lw);

  drawIsoWorkbenchPlinth(ctx, 8.8, 6.2, proj, isLight, lw);

  // 1. Three Parallel Isometric Conveyor Tracks (P0, P1, P2)
  const trackYs = [-1.65, 0.0, 1.65];
  const trackNames = ['P0', 'P1', 'P2'];

  trackYs.forEach((ty, tIdx) => {
    drawIsoBox(ctx, { x: -3.45, y: ty - 0.5, w: 6.9, d: 1.0, r: 0.14 }, 0.04, 0.28, proj, chassis);
    // Drive rollers at both ends
    drawIsoCylinder(ctx, -3.4, ty, 0.24, 0.06, 0.3, proj, steel, 14);
    drawIsoCylinder(ctx, 3.4, ty, 0.24, 0.06, 0.3, proj, steel, 14);
    drawTag3D(ctx, [-3.85, ty, 0.65], proj, trackNames[tIdx], tIdx === 1 ? '#f59e0b' : '#94a3b8', scale, isLight);

    // 4 Numbered Immutable Offset Blocks (#0..#3) sitting along each belt
    const blockCount = stepIdx === 0 && tIdx === 2 ? 3 : 4;
    for (let b = 0; b < blockCount; b++) {
      const bx = -2.45 + b * 1.42;
      const isFresh = stepIdx === 0 && b === 3;
      const zOff = isFresh ? lerp(1.4, 0.34, easeOutCubic(sub)) : 0.34;
      const highlight =
        (stepIdx === 1 && tIdx === 1) ||
        (stepIdx === 4 && b === Math.floor(sub * 4) % 4) ||
        isFresh;
      drawIsoBox(
        ctx,
        { x: bx, y: ty - 0.36, w: 0.96, d: 0.72, r: 0.1 },
        zOff,
        0.52,
        proj,
        highlight ? amber : tIdx === 1 ? cyan : steel,
      );
    }
  });

  // 2. Overhead Pneumatic Producer Stamping Arm on Left (Appends new events in Step 0!)
  const stampZ = stepIdx === 0 ? 1.55 - Math.sin(sub * Math.PI) * 0.52 : 1.75;
  drawIsoBox(ctx, { x: -3.2, y: -2.45, w: 0.62, d: 4.9, r: 0.1 }, 1.68, 0.3, proj, chassis);
  drawIsoCylinder(ctx, -2.9, 0.0, 0.36, stampZ, 0.42, proj, amber, 16);
  drawTag3D(ctx, [-2.9, -2.15, 2.38], proj, 'PRODUCER', '#f59e0b', scale, isLight);

  // 3. Two Independent Sliding Mechanical Consumer Reader Heads (Group A: Billing, Group B: Analytics)
  const headAX =
    stepIdx <= 1
      ? -1.0
      : stepIdx === 2
      ? lerp(-1.0, 2.2, easeInOutQuad(sub))
      : stepIdx === 4
      ? lerp(0.8, 2.4, (sub * 1.2) % 1)
      : 2.2;
  const headBX =
    stepIdx <= 1
      ? -2.0
      : stepIdx === 2
      ? lerp(-2.0, -0.55, easeInOutQuad(sub))
      : stepIdx === 3
      ? lerp(-0.55, -2.05, easeInOutQuad(sub)) // REWIND TO OFFSET #0!
      : lerp(-2.0, 1.8, sub);

  // Group A Reader Head (Cyan) on Track P1
  drawIsoBox(ctx, { x: headAX - 0.38, y: -0.45, w: 0.76, d: 0.9, r: 0.12 }, 1.05, 0.44, proj, cyan);
  drawTag3D(ctx, [headAX, 0.0, 1.9], proj, 'GRP A: BILLING', '#22d3ee', scale, isLight);

  // Group B Reader Head (Violet) on Track P2
  drawIsoBox(ctx, { x: headBX - 0.38, y: 1.2, w: 0.76, d: 0.9, r: 0.12 }, 1.05, 0.44, proj, violet);
  drawTag3D(
    ctx,
    [headBX, 1.65, 1.9],
    proj,
    stepIdx === 3 ? '◄ REPLAY #0' : 'GRP B: ANALYTICS',
    '#8b5cf6',
    scale,
    isLight,
  );
}

// ── 3. MAIN MASTER FRAME RENDERER FOR ALL 8 ANATOMY MACHINES ─────────────────

export function drawAnatomyMachineFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  scenario: AnatomyMachineScenario,
  stepIdx: number,
  subProgress: number,
  options: BaseVideoExportOptions,
  renderOpts?: AnatomyMachineRenderOpts,
): void {
  const totalSteps = Math.max(1, scenario.steps.length);
  const safeIdx = Math.max(0, Math.min(totalSteps - 1, stepIdx));
  const curStep = scenario.steps[safeIdx];
  const sub = clamp01(subProgress);
  const enterEase = easeOutCubic(Math.min(1, sub * 3.4));

  const scale = Math.min(width, height) / 1080;
  const isLandscape = width > height * 1.15;
  const topY = Math.round((isLandscape ? 58 : 145) * scale);
  const pillY = topY + Math.round((isLandscape ? 94 : 122) * scale);
  const cardX = Math.round(isLandscape ? width * 0.1 : width * 0.06);
  const cardW = width - cardX * 2;
  const cardY = pillY + Math.round((isLandscape ? 32 : 42) * scale);
  const cardBottomPad = Math.round((isLandscape ? 56 : 112) * scale);
  const cardH = Math.max(280 * scale, height - cardY - cardBottomPad);
  const bottomBandH = Math.round((isLandscape ? 70 : 104) * scale);

  // 1. 30° Isometric Blueprint Grid Background
  drawAnatomyIsoGrid(ctx, width, height, palette, scale);

  // 2. Tilted Title Pill
  const bannerColor = scenario.accentHex ?? palette.accent;
  const titleText = (options.title || scenario.title).trim();
  ctx.save();
  ctx.translate(width / 2, topY);
  ctx.rotate(-0.018);
  ctx.font = `900 ${Math.round((isLandscape ? 36 : 44) * scale)}px "Segoe UI", system-ui, sans-serif`;
  const titleW = Math.min(width * 0.86, Math.max(320 * scale, ctx.measureText(titleText).width + 64 * scale));
  const titleH = Math.round((isLandscape ? 58 : 70) * scale);
  rrPath(ctx, -titleW / 2 + 5 * scale, -titleH / 2 + 6 * scale, titleW, titleH, 16 * scale);
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fill();
  rrPath(ctx, -titleW / 2, -titleH / 2, titleW, titleH, 16 * scale);
  ctx.fillStyle = bannerColor;
  ctx.fill();
  ctx.fillStyle = '#090d14';
  drawFitted(
    ctx,
    titleText,
    0,
    2 * scale,
    titleW - 34 * scale,
    900,
    Math.round((isLandscape ? 34 : 42) * scale),
    Math.round(19 * scale),
    '"Segoe UI", system-ui, sans-serif',
  );
  ctx.restore();

  // 3. Subtitle
  ctx.fillStyle = palette.mutedText;
  drawFitted(
    ctx,
    options.subtitle || scenario.subtitle,
    width / 2,
    topY + Math.round((isLandscape ? 52 : 66) * scale),
    width * 0.84,
    600,
    Math.round((isLandscape ? 20 : 24) * scale),
    Math.round(13 * scale),
    '"Segoe UI", system-ui, sans-serif',
  );

  // 4. Step Pill ("1/6 RÉSERVOIR PLEIN")
  const stepPillText = `${safeIdx + 1}/${totalSteps}  ${curStep.badge}`;
  const popScale = 0.93 + 0.07 * enterEase;
  ctx.save();
  ctx.translate(width / 2, pillY);
  ctx.scale(popScale, popScale);
  ctx.font = `900 ${Math.round((isLandscape ? 21 : 25) * scale)}px "Cascadia Mono", Consolas, monospace`;
  const spW = Math.min(width * 0.82, Math.max(220 * scale, ctx.measureText(stepPillText).width + 44 * scale));
  const spH = Math.round((isLandscape ? 38 : 44) * scale);
  rrPath(ctx, -spW / 2 + 4 * scale, -spH / 2 + 4 * scale, spW, spH, 12 * scale);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  rrPath(ctx, -spW / 2, -spH / 2, spW, spH, 12 * scale);
  ctx.fillStyle = palette.isLight ? '#0f172a' : '#f8fafc';
  ctx.fill();
  ctx.fillStyle = palette.isLight ? '#ffffff' : '#090d14';
  drawFitted(
    ctx,
    stepPillText,
    0,
    1 * scale,
    spW - 24 * scale,
    900,
    Math.round((isLandscape ? 19 : 23) * scale),
    Math.round(13 * scale),
    '"Cascadia Mono", Consolas, monospace',
  );
  ctx.restore();

  // 5. Main Framed 3D Exhibit Card
  rrPath(ctx, cardX, cardY, cardW, cardH, Math.round(28 * scale));
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = Math.max(1.8, Math.round(2.4 * scale));
  ctx.stroke();

  // 6. Top Telemetry HUD Strip inside Card (Anatomy Technical Plate!)
  const stageH = cardH - bottomBandH;
  const hudPad = Math.round(22 * scale);
  const plateH = Math.round((isLandscape ? 42 : 52) * scale);
  if (curStep.readoutLabel || curStep.readoutValue) {
    const rw = Math.min(cardW * 0.62, Math.round(320 * scale));
    const rx = cardX + cardW - rw - hudPad;
    const ry = cardY + Math.round(18 * scale);
    rrPath(ctx, rx, ry, rw, plateH, Math.round(12 * scale));
    ctx.fillStyle = palette.isLight ? 'rgba(241,245,249,0.92)' : 'rgba(9,13,20,0.84)';
    ctx.fill();
    ctx.strokeStyle = bannerColor;
    ctx.lineWidth = Math.max(1.4, Math.round(1.8 * scale));
    ctx.stroke();
    ctx.fillStyle = palette.mutedText;
    drawFitted(
      ctx,
      curStep.readoutLabel ?? 'TELEMETRY',
      rx + Math.round(14 * scale),
      ry + Math.round(plateH * 0.3),
      rw - Math.round(28 * scale),
      700,
      Math.round((isLandscape ? 11 : 13) * scale),
      9,
      '"Cascadia Mono", Consolas, monospace',
      'left',
    );
    ctx.fillStyle = bannerColor;
    drawFitted(
      ctx,
      curStep.readoutValue ?? '',
      rx + Math.round(14 * scale),
      ry + Math.round(plateH * 0.72),
      rw - Math.round(28 * scale),
      900,
      Math.round((isLandscape ? 16 : 19) * scale),
      11,
      '"Cascadia Mono", Consolas, monospace',
      'left',
    );
  }

  // Left technical plate badge ("ANATOMY 3D · ISO 30°")
  const badgeW = Math.round((isLandscape ? 185 : 210) * scale);
  rrPath(ctx, cardX + hudPad, cardY + Math.round(18 * scale), badgeW, Math.round(30 * scale), Math.round(9 * scale));
  ctx.fillStyle = palette.isLight ? 'rgba(15,23,42,0.06)' : 'rgba(148,163,184,0.1)';
  ctx.fill();
  ctx.fillStyle = palette.mutedText;
  drawFitted(
    ctx,
    'ANATOMY 3D · ISO',
    cardX + hudPad + badgeW / 2,
    cardY + Math.round(33 * scale),
    badgeW - 14 * scale,
    800,
    Math.round((isLandscape ? 12 : 14) * scale),
    9,
    '"Cascadia Mono", Consolas, monospace',
  );

  // 7. Compute Dynamic 3D Orthographic Camera & Render the Active Mechanical Machine!
  const continuousPhase = (safeIdx + sub) / totalSteps;
  const azim =
    renderOpts?.cameraAzimuth !== undefined
      ? renderOpts.cameraAzimuth
      : DEFAULT_AZIMUTH + Math.sin(continuousPhase * Math.PI * 2) * 5.5;
  const elev = renderOpts?.cameraElevation !== undefined ? renderOpts.cameraElevation : DEFAULT_ELEVATION;

  // Responsive projection scale so the full ~9×6.4 unit workbench fills the stage cleanly in 9:16 & 16:9!
  const isoUnitScale = Math.min(cardW / 12.6, stageH / 8.8);
  const originX = cardX + cardW / 2;
  const originY = cardY + stageH * 0.62;
  const proj: IsoProjection = {
    origin: [originX, originY],
    scale: isoUnitScale,
    azimuth: azim,
    elevation: elev,
  };

  ctx.save();
  rrPath(ctx, cardX + 4, cardY + 4, cardW - 8, stageH - 6, Math.round(24 * scale));
  ctx.clip();

  switch (scenario.machineId) {
    case 'mech_token_bucket':
      renderTokenBucketMachine(ctx, proj, safeIdx, sub, scale, palette.isLight);
      break;
    case 'mech_circuit_breaker':
      renderCircuitBreakerMachine(ctx, proj, safeIdx, sub, scale, palette.isLight);
      break;
    case 'mech_cache_lock':
      renderCacheLockMachine(ctx, proj, safeIdx, sub, scale, palette.isLight);
      break;
    case 'mech_load_balancer':
      renderLoadBalancerMachine(ctx, proj, safeIdx, sub, scale, palette.isLight);
      break;
    case 'mech_tcp_udp_rig':
      renderTcpUdpRigMachine(ctx, proj, safeIdx, sub, scale, palette.isLight);
      break;
    case 'mech_db_sharding':
      renderDbShardingMachine(ctx, proj, safeIdx, sub, scale, palette.isLight);
      break;
    case 'mech_tls_vault':
      renderTlsVaultMachine(ctx, proj, safeIdx, sub, scale, palette.isLight);
      break;
    case 'mech_kafka_conveyor':
      renderKafkaConveyorMachine(ctx, proj, safeIdx, sub, scale, palette.isLight);
      break;
  }
  ctx.restore();

  // 8. Bottom Caption / Karaoke Subtitle Band
  const sepY = cardY + cardH - bottomBandH;
  ctx.fillStyle = palette.border;
  ctx.fillRect(cardX + Math.round(26 * scale), sepY, cardW - Math.round(52 * scale), Math.max(1, Math.round(1.5 * scale)));

  const captionCenterY = sepY + Math.round(bottomBandH / 2);
  if (options.includeSubtitles) {
    drawKaraokeSubtitleBar(
      ctx,
      width / 2,
      captionCenterY,
      cardW - Math.round(64 * scale),
      curStep.caption,
      renderOpts?.speechProgress ?? sub,
      palette,
      scale,
      Math.round((isLandscape ? 19 : 23) * scale),
    );
  } else {
    ctx.fillStyle = palette.mutedText;
    drawFitted(
      ctx,
      curStep.caption,
      width / 2,
      captionCenterY,
      cardW - Math.round(64 * scale),
      600,
      Math.round((isLandscape ? 18 : 22) * scale),
      Math.round(13 * scale),
      '"Segoe UI", system-ui, sans-serif',
    );
  }

  // 9. Watermark
  if (options.watermark.trim()) {
    ctx.fillStyle = palette.mutedText;
    drawFitted(
      ctx,
      options.watermark.trim(),
      width / 2,
      height - Math.round((isLandscape ? 28 : 54) * scale),
      width * 0.72,
      700,
      Math.round((isLandscape ? 18 : 22) * scale),
      Math.round(13 * scale),
      '"Cascadia Mono", Consolas, monospace',
    );
  }
}
