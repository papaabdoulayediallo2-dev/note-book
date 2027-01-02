// Moteur hors-ligne d'Architecture des Ordinateurs, Électronique & Logique Booléenne

export interface CircuitNodeItem {
  kind: string;
  val: string;
}

export interface EvaluatedCircuitState {
  nodeStates: Array<0 | 1 | null>;
  wireStates: Array<0 | 1 | null>;
  hasLogic: boolean;
  hasAnalog: boolean;
  analogSummary: string[];
  outputSummary: string;
}

function parseSiUnitValue(raw: string, baseUnit: 'ohm' | 'f' | 'v'): number | null {
  const s = raw.trim().toLowerCase().replace(',', '.').replace(/ω/g, 'ohm');
  const m = s.match(/^([+-]?\d+(?:\.\d+)?)\s*([a-zµ]*)$/);
  if (!m) return null;
  const num = parseFloat(m[1]);
  if (!Number.isFinite(num)) return null;
  const unit = m[2];
  let mult = 1;
  if (unit.startsWith('k')) mult = 1e3;
  else if (unit.startsWith('meg') || unit === 'm' && baseUnit === 'ohm') mult = 1e6;
  else if (unit.startsWith('m') && baseUnit !== 'ohm') mult = 1e-3;
  else if (unit.startsWith('u') || unit.startsWith('µ')) mult = 1e-6;
  else if (unit.startsWith('n')) mult = 1e-9;
  else if (unit.startsWith('p')) mult = 1e-12;
  return num * mult;
}

export function evaluateInteractiveCircuit(
  nodes: CircuitNodeItem[],
  toggledInputs: Record<string, 0 | 1>,
): EvaluatedCircuitState {
  const nodeStates: Array<0 | 1 | null> = nodes.map(() => null);
  const wireStates: Array<0 | 1 | null> = nodes.slice(0, -1).map(() => null);
  const logicKinds = new Set(['IN', 'SW', 'AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR', 'NOT', 'LED', 'OUT', 'DFF', 'SR', 'MUX', 'ADD']);

  let hasLogic = false;
  let hasAnalog = false;
  const inputsSeen: Array<0 | 1> = [];

  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i];
    const k = n.kind.toUpperCase();
    if (logicKinds.has(k)) hasLogic = true;
    if (k === 'R' || k === 'C' || k === 'V' || k === 'GND') hasAnalog = true;

    if (k === 'IN' || k === 'SW') {
      const key = `${i}:${n.val}`;
      const defVal: 0 | 1 = n.val.includes('=0') || n.val.trim() === '0' ? 0 : 1;
      const bit: 0 | 1 = toggledInputs[key] !== undefined ? toggledInputs[key] : defVal;
      nodeStates[i] = bit;
      inputsSeen.push(bit);
    } else if (k === 'V') {
      const key = `${i}:${n.val}`;
      const bit: 0 | 1 = toggledInputs[key] !== undefined ? toggledInputs[key] : 1;
      nodeStates[i] = bit;
      if (inputsSeen.length === 0) inputsSeen.push(bit);
    } else {
      const prevSig: 0 | 1 = i > 0 && nodeStates[i - 1] !== null ? (nodeStates[i - 1] as 0 | 1) : 1;
      const inp0: 0 | 1 = inputsSeen[0] ?? prevSig;
      const inp1: 0 | 1 = inputsSeen[1] ?? prevSig;
      if (k === 'NOT') {
        nodeStates[i] = prevSig === 1 ? 0 : 1;
      } else if (k === 'AND') {
        nodeStates[i] = inp0 === 1 && inp1 === 1 ? 1 : 0;
      } else if (k === 'OR') {
        nodeStates[i] = inp0 === 1 || inp1 === 1 ? 1 : 0;
      } else if (k === 'NAND') {
        nodeStates[i] = !(inp0 === 1 && inp1 === 1) ? 1 : 0;
      } else if (k === 'NOR') {
        nodeStates[i] = !(inp0 === 1 || inp1 === 1) ? 1 : 0;
      } else if (k === 'XOR') {
        nodeStates[i] = inp0 !== inp1 ? 1 : 0;
      } else if (k === 'XNOR') {
        nodeStates[i] = inp0 === inp1 ? 1 : 0;
      } else if (k === 'LED' || k === 'OUT' || k === 'DFF' || k === 'SR' || k === 'MUX' || k === 'ADD') {
        nodeStates[i] = prevSig;
      } else if (k === 'R' || k === 'C') {
        nodeStates[i] = prevSig;
      } else if (k === 'GND') {
        nodeStates[i] = 0;
      } else {
        nodeStates[i] = prevSig;
      }
    }
    if (i > 0) {
      wireStates[i - 1] = nodeStates[i - 1];
    }
  }

  // Compute analog RC / Ohm / Voltage Divider metrics if applicable
  const voltages = nodes.filter((n) => n.kind === 'V').map((n) => parseSiUnitValue(n.val, 'v')).filter((v): v is number => v !== null);
  const resistors = nodes.filter((n) => n.kind.startsWith('R')).map((n) => parseSiUnitValue(n.val, 'ohm')).filter((v): v is number => v !== null);
  const caps = nodes.filter((n) => n.kind === 'C').map((n) => parseSiUnitValue(n.val, 'f')).filter((v): v is number => v !== null);
  const analogSummary: string[] = [];

  if (voltages.length > 0 && resistors.length > 0) {
    const vIn = voltages[0];
    const rSum = resistors.reduce((a, b) => a + b, 0);
    if (rSum > 0) {
      const currentMa = (vIn / rSum) * 1000;
      analogSummary.push(`R_eq = ${rSum >= 1000 ? `${(rSum / 1000).toFixed(2)} kΩ` : `${rSum.toFixed(1)} Ω`}`);
      analogSummary.push(`I = ${currentMa.toFixed(2)} mA`);
      if (resistors.length >= 2) {
        const vDiv = vIn * (resistors[1] / rSum);
        analogSummary.push(`V_div(R2) = ${vDiv.toFixed(2)} V`);
      }
    }
  }
  if (resistors.length > 0 && caps.length > 0) {
    const r = resistors[0];
    const c = caps[0];
    const tau = r * c;
    const fc = 1 / (2 * Math.PI * tau);
    analogSummary.push(`τ = ${tau < 1e-3 ? `${(tau * 1e6).toFixed(1)} µs` : `${(tau * 1000).toFixed(2)} ms`}`);
    analogSummary.push(`f_c = ${fc >= 1000 ? `${(fc / 1000).toFixed(2)} kHz` : `${fc.toFixed(2)} Hz`}`);
  }

  const lastOut = nodeStates.slice().reverse().find((v, idx) => {
    const origIdx = nodeStates.length - 1 - idx;
    return nodes[origIdx].kind !== 'GND' && v !== null;
  });
  const outputSummary = lastOut === 1 ? 'État final : HIGH (1)' : lastOut === 0 ? 'État final : LOW (0)' : '';

  return { nodeStates, wireStates, hasLogic, hasAnalog, analogSummary, outputSummary };
}

// ── Binary / Two's Complement / IEEE 754 Float32 ─────────────────────────────

export interface NumberRepresentationResult {
  decimal: number;
  bits: number;
  unsignedBin: string;
  twosComplementBin: string;
  hex: string;
  octal: string;
  ieee754?: {
    signBit: string;
    exponentBits: string;
    exponentVal: number;
    mantissaBits: string;
    hex: string;
  };
  markdown: string;
}

export function analyzeBinaryNumber(rawInput: string, bits: 8 | 16 | 32 = 8): NumberRepresentationResult {
  const cleaned = rawInput.trim().toLowerCase();
  let num = 0;
  if (cleaned.startsWith('0b')) num = parseInt(cleaned.slice(2), 2);
  else if (cleaned.startsWith('0x')) num = parseInt(cleaned.slice(2), 16);
  else num = parseFloat(cleaned.replace(',', '.'));
  if (!Number.isFinite(num)) num = 0;

  const intVal = Math.trunc(num);
  const mask = bits === 32 ? 0xffffffff : (1 << bits) - 1;
  const twosNum = (intVal & mask) >>> 0;
  const twosBin = twosNum.toString(2).padStart(bits, '0');
  const unsignedBin = Math.abs(intVal).toString(2).padStart(bits, '0');
  const hex = '0x' + twosNum.toString(16).toUpperCase().padStart(bits / 4, '0');
  const octal = '0o' + twosNum.toString(8);

  // Float32 IEEE 754 exact via DataView
  const buf = new ArrayBuffer(4);
  const dv = new DataView(buf);
  dv.setFloat32(0, num, false);
  const u32 = dv.getUint32(0, false);
  const fBin = u32.toString(2).padStart(32, '0');
  const signBit = fBin.slice(0, 1);
  const exponentBits = fBin.slice(1, 9);
  const exponentVal = parseInt(exponentBits, 2) - 127;
  const mantissaBits = fBin.slice(9);
  const fHex = '0x' + u32.toString(16).toUpperCase().padStart(8, '0');

  const fmtBin = twosBin.replace(/(.{4})/g, '$1 ').trim();
  const markdown = [
    `> **Représentation binaire (${bits} bits) de \`${num}\`**`,
    `> - Complément à 2 : \`${fmtBin}\` · Hex : \`${hex}\` · Octal : \`${octal}\``,
    `> - **IEEE 754 (float32)** : \`${signBit}\` | \`${exponentBits}\` ($e=${exponentVal}$) | \`${mantissaBits}\` (\`${fHex}\`)`,
  ].join('\n');

  return {
    decimal: num,
    bits,
    unsignedBin,
    twosComplementBin: twosBin,
    hex,
    octal,
    ieee754: { signBit, exponentBits, exponentVal, mantissaBits, hex: fHex },
    markdown,
  };
}

// ── Boolean Expression, Truth Table & Karnaugh Simplifier ────────────────────

export function evaluateBooleanExpr(expr: string, vars: Record<string, 0 | 1>): 0 | 1 {
  let s = expr
    .replace(/AND|&&|\*/gi, '&&')
    .replace(/OR|\|\||\+/gi, '||')
    .replace(/XOR|\^/gi, '!==')
    .replace(/NOT\s+|!/gi, '!')
    .replace(/\b1\b/g, 'true')
    .replace(/\b0\b/g, 'false');

  for (const [k, v] of Object.entries(vars)) {
    s = s.replace(new RegExp(`\\b${k}\\b`, 'gi'), v === 1 ? 'true' : 'false');
  }
  if (!/^[truefals!&|()\s=]+$/i.test(s)) return 0;
  try {
    const fn = new Function(`return Boolean(${s});`) as () => boolean;
    return fn() ? 1 : 0;
  } catch {
    return 0;
  }
}

export interface TruthTableAndKmapResult {
  varNames: string[];
  rows: Array<{ inputs: number[]; output: 0 | 1 }>;
  simplifiedSop: string;
  mintermIds: number[];
  markdown: string;
}

export function buildTruthTableAndKarnaugh(
  numVars: 2 | 3 | 4,
  outputsOverride?: Array<0 | 1>,
  expr?: string,
): TruthTableAndKmapResult {
  const varNames = ['A', 'B', 'C', 'D'].slice(0, numVars);
  const total = 1 << numVars;
  const rows: Array<{ inputs: number[]; output: 0 | 1 }> = [];
  const mintermIds: number[] = [];

  for (let m = 0; m < total; m += 1) {
    const inputs = varNames.map((_, bitIdx) => (m >> (numVars - 1 - bitIdx)) & 1);
    const varMap = Object.fromEntries(varNames.map((vn, idx) => [vn, inputs[idx] as 0 | 1]));
    const out: 0 | 1 = outputsOverride
      ? (outputsOverride[m] ?? 0)
      : expr
        ? evaluateBooleanExpr(expr, varMap)
        : 0;
    rows.push({ inputs, output: out });
    if (out === 1) mintermIds.push(m);
  }

  // Exact Quine-McCluskey minimal SOP (fast for <= 4 vars)
  let simplifiedSop = '0';
  if (mintermIds.length === total) {
    simplifiedSop = '1';
  } else if (mintermIds.length > 0) {
    const countOnes = (x: number) => x.toString(2).split('').filter((c) => c === '1').length;
    interface Imp { bits: string; minterms: number[]; used: boolean }
    let current: Imp[] = mintermIds.map((m) => ({
      bits: m.toString(2).padStart(numVars, '0'),
      minterms: [m],
      used: false,
    }));
    const primes: Imp[] = [];

    while (current.length > 0) {
      const nextMap = new Map<string, Imp>();
      for (let i = 0; i < current.length; i += 1) {
        for (let j = i + 1; j < current.length; j += 1) {
          const a = current[i];
          const b = current[j];
          if (Math.abs(countOnes(parseInt(a.bits.replace(/-/g, '0'), 2)) - countOnes(parseInt(b.bits.replace(/-/g, '0'), 2))) > 1) {
            continue;
          }
          let diffIdx = -1;
          let diffs = 0;
          for (let k = 0; k < numVars; k += 1) {
            if (a.bits[k] !== b.bits[k]) {
              diffs += 1;
              diffIdx = k;
              if (diffs > 1) break;
            }
          }
          if (diffs === 1) {
            a.used = true;
            b.used = true;
            const mergedBits = a.bits.slice(0, diffIdx) + '-' + a.bits.slice(diffIdx + 1);
            if (!nextMap.has(mergedBits)) {
              nextMap.set(mergedBits, {
                bits: mergedBits,
                minterms: Array.from(new Set([...a.minterms, ...b.minterms])).sort((x, y) => x - y),
                used: false,
              });
            }
          }
        }
      }
      for (const imp of current) {
        if (!imp.used && !primes.some((p) => p.bits === imp.bits)) primes.push(imp);
      }
      current = Array.from(nextMap.values());
    }

    // Greedy essential cover
    const uncovered = new Set(mintermIds);
    const chosen: Imp[] = [];
    while (uncovered.size > 0 && primes.length > 0) {
      let best = primes[0];
      let bestCov = -1;
      for (const p of primes) {
        const cov = p.minterms.filter((m) => uncovered.has(m)).length;
        if (cov > bestCov) {
          bestCov = cov;
          best = p;
        }
      }
      if (bestCov <= 0) break;
      chosen.push(best);
      best.minterms.forEach((m) => uncovered.delete(m));
    }

    simplifiedSop = chosen
      .map((imp) => {
        const lits: string[] = [];
        for (let k = 0; k < numVars; k += 1) {
          if (imp.bits[k] === '1') lits.push(varNames[k]);
          else if (imp.bits[k] === '0') lits.push(`${varNames[k]}'`);
        }
        return lits.length > 0 ? lits.join('·') : '1';
      })
      .join(' + ');
  }

  const hdr = `| ${varNames.join(' | ')} | S |`;
  const sep = `| ${varNames.map(() => '---').join(' | ')} | --- |`;
  const bodyRows = rows.map((r) => `| ${r.inputs.join(' | ')} | **${r.output}** |`);
  const markdown = [
    `> **Table de vérité & Simplification de Karnaugh** : \`S = ${simplifiedSop}\``,
    '',
    hdr,
    sep,
    ...bodyRows,
    '',
  ].join('\n');

  return { varNames, rows, simplifiedSop, mintermIds, markdown };
}

// ── CPU 5-Stage Pipeline & Cache AMAT Simulator ──────────────────────────────

export interface PipelineInstructionRow {
  raw: string;
  dest: string | null;
  srcs: string[];
  isLoad: boolean;
  startCycle: number;
  stallCycles: number;
  stages: string[]; // 'IF', 'ID', 'EX', 'MEM', 'WB', 'STALL'
}

export function simulateCpuPipeline(
  rawLines: string[],
  forwardingEnabled: boolean,
): {
  rows: PipelineInstructionRow[];
  totalCycles: number;
  cpi: number;
  hazardsCount: number;
  markdown: string;
} {
  const instrs = rawLines.map((l) => l.trim()).filter(Boolean);
  const parsed = instrs.map((line) => {
    const clean = line.replace(/,/g, ' ').replace(/\(/g, ' ').replace(/\)/g, ' ');
    const toks = clean.split(/\s+/).filter(Boolean);
    const op = (toks[0] || '').toUpperCase();
    const isLoad = op === 'LW' || op === 'LD' || op === 'LOAD';
    const isStore = op === 'SW' || op === 'ST' || op === 'STORE';
    const dest = !isStore && toks[1] ? toks[1].toUpperCase() : null;
    const srcs = (isStore ? toks.slice(1) : toks.slice(2))
      .map((t) => t.toUpperCase())
      .filter((t) => /^R\d+$|^X\d+$|^\$?[A-Z]\d+$/.test(t));
    return { raw: line, dest, srcs, isLoad };
  });

  const rows: PipelineInstructionRow[] = [];
  let hazardsCount = 0;

  for (let i = 0; i < parsed.length; i += 1) {
    const cur = parsed[i];
    let stall = 0;
    if (i > 0) {
      const prev = rows[i - 1];
      const hasRawPrev = prev.dest && cur.srcs.includes(prev.dest);
      if (hasRawPrev) {
        if (forwardingEnabled) {
          if (parsed[i - 1].isLoad) {
            stall = 1; // Load-use 1 cycle bubble even with forwarding
            hazardsCount += 1;
          }
        } else {
          stall = 2; // Classic WB->ID stall
          hazardsCount += 1;
        }
      } else if (!forwardingEnabled && i > 1) {
        const prev2 = rows[i - 2];
        if (prev2.dest && cur.srcs.includes(prev2.dest)) {
          stall = 1;
          hazardsCount += 1;
        }
      }
    }
    const baseStart = i === 0 ? 1 : rows[i - 1].startCycle + 1 + stall;
    const stages = ['IF', 'ID', 'EX', 'MEM', 'WB'];
    rows.push({
      raw: cur.raw,
      dest: cur.dest,
      srcs: cur.srcs,
      isLoad: cur.isLoad,
      startCycle: baseStart,
      stallCycles: stall,
      stages,
    });
  }

  const totalCycles = rows.length === 0 ? 0 : rows[rows.length - 1].startCycle + 4;
  const cpi = rows.length === 0 ? 0 : Math.round((totalCycles / rows.length) * 100) / 100;
  const markdown = [
    `> **Pipeline CPU RISC 5 étages (${forwardingEnabled ? 'avec Forwarding' : 'sans Forwarding'})**`,
    `> - Instructions : **${rows.length}** · Cycles totaux : **${totalCycles}** · **CPI = ${cpi}** · Aléas détectés : **${hazardsCount}**`,
  ].join('\n');

  return { rows, totalCycles, cpi, hazardsCount, markdown };
}

export function computeCacheGeometry(params: {
  addressBits: number;
  cacheBytes: number;
  blockBytes: number;
  ways: number;
  hitTimeNs: number;
  missRatePct: number;
  missPenaltyNs: number;
}): {
  numSets: number;
  offsetBits: number;
  indexBits: number;
  tagBits: number;
  amatNs: number;
  markdown: string;
} {
  const bBytes = Math.max(4, params.blockBytes);
  const cBytes = Math.max(bBytes, params.cacheBytes);
  const ways = Math.max(1, params.ways);
  const numBlocks = Math.max(1, Math.floor(cBytes / bBytes));
  const numSets = Math.max(1, Math.floor(numBlocks / ways));
  const offsetBits = Math.round(Math.log2(bBytes));
  const indexBits = Math.max(0, Math.round(Math.log2(numSets)));
  const tagBits = Math.max(1, params.addressBits - indexBits - offsetBits);
  const mr = Math.max(0, Math.min(1, params.missRatePct / 100));
  const amatNs = Math.round((params.hitTimeNs + mr * params.missPenaltyNs) * 100) / 100;

  const markdown = [
    `> **Organisation Cache & AMAT** (${ways === 1 ? 'Direct-Mapped' : `${ways}-way Associative`})`,
    `> - Découpage adresse (${params.addressBits} bits) : **Tag = ${tagBits} bits** · **Index = ${indexBits} bits** (${numSets} sets) · **Offset = ${offsetBits} bits**`,
    `> - **AMAT** = ${params.hitTimeNs} + ${params.missRatePct}% × ${params.missPenaltyNs} = **${amatNs} ns**`,
  ].join('\n');

  return { numSets, offsetBits, indexBits, tagBits, amatNs, markdown };
}
