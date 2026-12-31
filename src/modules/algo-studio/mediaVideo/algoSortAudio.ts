import type { SortStep } from '../algorithms/algoGridAndSortEngine.ts';

export type SortSoundProfile = 'classic' | 'retro' | 'marimba';

let sharedCtx: AudioContext | null = null;
let activeSweepTimers: number[] = [];
let recorderDestNode: MediaStreamAudioDestinationNode | null = null;

export function createSortAudioRecordStream(): { stream: MediaStream; cleanup: () => void } | null {
  const ctx = getAudioContext();
  if (!ctx || typeof ctx.createMediaStreamDestination !== 'function') return null;
  const dest = ctx.createMediaStreamDestination();
  recorderDestNode = dest;

  // Keep a continuous silent PCM carrier flowing so Chromium/WebView2's MediaRecorder muxer
  // never stalls waiting for audio packets between notes.
  let silentOsc: OscillatorNode | null = null;
  let silentGain: GainNode | null = null;
  try {
    silentOsc = ctx.createOscillator();
    silentGain = ctx.createGain();
    silentGain.gain.setValueAtTime(0.00001, ctx.currentTime);
    silentOsc.connect(silentGain);
    silentGain.connect(dest);
    silentOsc.start();
  } catch {}

  return {
    stream: dest.stream,
    cleanup: () => {
      if (recorderDestNode === dest) recorderDestNode = null;
      try {
        silentOsc?.stop();
        silentOsc?.disconnect();
        silentGain?.disconnect();
      } catch {}
    },
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/**
 * Exponential pitch mapping (180 Hz .. 1680 Hz) just like "The Sound of Sorting" / viral sorting reels.
 */
export function valueToSortFreq(value: number, minVal: number, maxVal: number): number {
  const span = maxVal - minVal;
  const t = span > 0 ? Math.max(0, Math.min(1, (value - minVal) / span)) : 0.5;
  return Math.round(180 * Math.pow(9.333, t) * 10) / 10;
}

export function stopSortVictorySweep(): void {
  for (const id of activeSweepTimers) {
    window.clearTimeout(id);
  }
  activeSweepTimers = [];
}

export function playSortTone(
  freqHz: number,
  durationMs: number,
  volume: number,
  profile: SortSoundProfile,
  delayMs = 0,
): void {
  const ctx = getAudioContext();
  if (!ctx || !Number.isFinite(freqHz) || freqHz <= 0) return;

  const now = ctx.currentTime + Math.max(0, delayMs) / 1000;
  const durSec = Math.max(0.025, Math.min(0.22, durationMs / 1000));
  const peakGain = Math.max(0.005, Math.min(0.22, volume * (profile === 'retro' ? 0.1 : 0.16)));

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  if (profile === 'classic') {
    osc.type = 'triangle';
  } else if (profile === 'retro') {
    osc.type = 'square';
  } else {
    osc.type = 'sine';
  }

  osc.frequency.setValueAtTime(freqHz, now);

  // Soft low-pass filter for square wave so retro mode stays crisp and never harsh
  if (profile === 'retro') {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3600, freqHz * 3.2), now);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(ctx.destination);
  if (recorderDestNode) {
    gain.connect(recorderDestNode);
  }

  // Click-free ADSR envelope
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.004);
  if (profile === 'marimba') {
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
  } else {
    gain.gain.setValueAtTime(peakGain * 0.85, now + durSec * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
  }

  osc.start(now);
  osc.stop(now + durSec + 0.015);
}

/**
 * Triggers the real-time pitched audio cue for the current sorting step.
 */
export function playSortStepSound(
  step: SortStep,
  minVal: number,
  maxVal: number,
  profile: SortSoundProfile,
  volume: number,
  speedMs: number,
  movedValues?: number[],
): void {
  const arr = step.array;
  if (arr.length === 0) return;

  const baseDur = Math.max(32, Math.min(95, Math.round(speedMs * 0.55)));

  // 1. Final victory sweep ("Terminé") — iconic rapid ascending scale!
  if (step.action.toLowerCase() === 'terminé') {
    playSortVictorySweep(arr, minVal, maxVal, profile, volume);
    return;
  }

  // 2. Active swap / physical movement -> prominent pitched double-blip or transfer chime
  if (step.swapping.length > 0 || (movedValues && movedValues.length > 0)) {
    const vals =
      step.swapping.length > 0
        ? step.swapping.filter((i) => i >= 0 && i < arr.length).map((i) => arr[i])
        : (movedValues ?? []).slice(0, 2);
    if (vals.length >= 2) {
      playSortTone(valueToSortFreq(vals[0], minVal, maxVal), baseDur, volume, profile, 0);
      playSortTone(
        valueToSortFreq(vals[1], minVal, maxVal),
        baseDur,
        volume * 0.9,
        profile,
        Math.min(26, Math.round(baseDur * 0.35)),
      );
    } else if (vals.length === 1) {
      playSortTone(valueToSortFreq(vals[0], minVal, maxVal), baseDur, volume, profile, 0);
    }
    return;
  }

  // 3. Comparison -> lighter short blip
  if (step.comparing.length > 0) {
    const idx = step.comparing[step.comparing.length - 1];
    if (idx >= 0 && idx < arr.length) {
      playSortTone(valueToSortFreq(arr[idx], minVal, maxVal), Math.round(baseDur * 0.72), volume * 0.62, profile, 0);
    }
    return;
  }

  // 4. Pivot / Key selection -> focused ping
  if (step.pivot !== undefined && step.pivot >= 0 && step.pivot < arr.length) {
    playSortTone(valueToSortFreq(arr[step.pivot], minVal, maxVal), baseDur, volume * 0.75, profile, 0);
  }
}

/**
 * Iconic ascending sweep across the sorted array at completion (just like Instagram sorting videos!).
 */
export function playSortVictorySweep(
  sortedArray: number[],
  minVal: number,
  maxVal: number,
  profile: SortSoundProfile,
  volume: number,
): void {
  stopSortVictorySweep();
  if (sortedArray.length === 0 || typeof window === 'undefined') return;
  const stepDelay = Math.max(18, Math.min(48, Math.round(520 / Math.max(1, sortedArray.length))));
  sortedArray.forEach((val, idx) => {
    const tid = window.setTimeout(() => {
      playSortTone(valueToSortFreq(val, minVal, maxVal), stepDelay + 35, volume * 0.85, profile, 0);
    }, idx * stepDelay);
    activeSweepTimers.push(tid);
  });
}

// ── Offline Sample-Accurate Audio Rendering for Master MP4 (WebCodecs) ───────

export interface ScheduledAudioNote {
  timeSec: number;
  freqHz: number;
  durationMs: number;
  volume: number;
}

/**
 * Computes the exact scheduled Instagram-style notes for a single sorting step (pure, deterministic).
 */
export function collectSortStepAudioNotes(
  step: SortStep,
  timeSec: number,
  minVal: number,
  maxVal: number,
  stepDurMs: number,
  movedValues?: number[],
): ScheduledAudioNote[] {
  const arr = step.array;
  if (arr.length === 0 || step.action.toLowerCase() === 'terminé') return [];

  const baseDur = Math.max(32, Math.min(95, Math.round(stepDurMs * 0.55)));
  const out: ScheduledAudioNote[] = [];

  if (step.swapping.length > 0 || (movedValues && movedValues.length > 0)) {
    const vals =
      step.swapping.length > 0
        ? step.swapping.filter((i) => i >= 0 && i < arr.length).map((i) => arr[i])
        : (movedValues ?? []).slice(0, 2);
    if (vals.length >= 2) {
      out.push({ timeSec, freqHz: valueToSortFreq(vals[0], minVal, maxVal), durationMs: baseDur, volume: 0.85 });
      const offsetSec = Math.min(0.026, (baseDur * 0.35) / 1000);
      out.push({
        timeSec: timeSec + offsetSec,
        freqHz: valueToSortFreq(vals[1], minVal, maxVal),
        durationMs: baseDur,
        volume: 0.76,
      });
    } else if (vals.length === 1) {
      out.push({ timeSec, freqHz: valueToSortFreq(vals[0], minVal, maxVal), durationMs: baseDur, volume: 0.85 });
    }
    return out;
  }

  if (step.comparing.length > 0) {
    const idx = step.comparing[step.comparing.length - 1];
    if (idx >= 0 && idx < arr.length) {
      out.push({
        timeSec,
        freqHz: valueToSortFreq(arr[idx], minVal, maxVal),
        durationMs: Math.round(baseDur * 0.72),
        volume: 0.54,
      });
    }
    return out;
  }

  if (step.pivot !== undefined && step.pivot >= 0 && step.pivot < arr.length) {
    out.push({
      timeSec,
      freqHz: valueToSortFreq(arr[step.pivot], minVal, maxVal),
      durationMs: baseDur,
      volume: 0.65,
    });
  }
  return out;
}

export function collectSortVictoryAudioNotes(
  sortedArray: number[],
  startTimeSec: number,
  minVal: number,
  maxVal: number,
): ScheduledAudioNote[] {
  if (sortedArray.length === 0) return [];
  const stepDelayMs = Math.max(18, Math.min(48, Math.round(520 / Math.max(1, sortedArray.length))));
  return sortedArray.map((val, idx) => ({
    timeSec: startTimeSec + (idx * stepDelayMs) / 1000,
    freqHz: valueToSortFreq(val, minVal, maxVal),
    durationMs: stepDelayMs + 35,
    volume: 0.78,
  }));
}

export function collectGenericSceneAudioNotes(
  sampledIndices: number[],
  totalSteps: number,
  stepDurMs: number,
  sortDurationMs: number,
): ScheduledAudioNote[] {
  const out: ScheduledAudioNote[] = [];
  const dur = Math.max(30, Math.min(95, Math.round(stepDurMs * 0.55)));
  for (let s = 1; s < sampledIndices.length; s++) {
    const origIdx = sampledIndices[s];
    const ratio = totalSteps > 1 ? origIdx / (totalSteps - 1) : 0.5;
    out.push({
      timeSec: (s * stepDurMs) / 1000,
      freqHz: valueToSortFreq(ratio * 100, 0, 100),
      durationMs: dur,
      volume: 0.68,
    });
  }
  const victoryNotes = [523.25, 659.25, 783.99, 1046.5];
  const finStartSec = sortDurationMs / 1000;
  victoryNotes.forEach((hz, i) => {
    out.push({
      timeSec: finStartSec + i * 0.065,
      freqHz: hz,
      durationMs: 140,
      volume: 0.76,
    });
  });
  return out;
}

export type AmbientMusicStyle = 'none' | 'lofi_chill' | 'tech_pulse' | 'deep_focus';

export const AMBIENT_MUSIC_LABELS: Record<AmbientMusicStyle, string> = {
  none: 'Aucune ambiance',
  lofi_chill: 'Lo-Fi Chill',
  tech_pulse: 'Tech Pulse',
  deep_focus: 'Deep Focus',
};

export interface ScheduledVoiceCue {
  timeSec: number;
  wavBase64: string;
  maxDurationSec?: number;
  gain?: number;
  /** Optional pre-decoded AudioBuffer + trimmed slice bounds (avoids double decoding & leading silence lag). */
  decodedBuffer?: AudioBuffer;
  trimStartSec?: number;
  trimDurationSec?: number;
}

export interface DecodedVoiceClip {
  buffer: AudioBuffer;
  trimStartSec: number;
  trimmedDurationSec: number;
}

/**
 * Finds the exact start/end sample bounds of speech inside a PCM AudioBuffer,
 * stripping leading & trailing silence so voiceover starts crisply on frame 0 of each step.
 */
export function trimAudioBufferSilence(
  buffer: AudioBuffer,
  threshold = 0.008,
): { startSec: number; endSec: number; trimmedDurationSec: number } {
  const sr = Math.max(1, buffer.sampleRate);
  const len = buffer.length;
  if (len === 0) return { startSec: 0, endSec: 0, trimmedDurationSec: 0 };

  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;

  let first = 0;
  while (first < len) {
    const a = Math.abs(ch0[first]);
    const b = ch1 ? Math.abs(ch1[first]) : 0;
    if (a >= threshold || b >= threshold) break;
    first++;
  }
  if (first >= len) {
    return { startSec: 0, endSec: len / sr, trimmedDurationSec: len / sr };
  }

  let last = len - 1;
  while (last > first) {
    const a = Math.abs(ch0[last]);
    const b = ch1 ? Math.abs(ch1[last]) : 0;
    if (a >= threshold || b >= threshold) break;
    last--;
  }

  // Keep tiny 18ms attack & 35ms release cushion so consonants & breath tails never clip
  const padLead = Math.round(sr * 0.018);
  const padTail = Math.round(sr * 0.035);
  const startSample = Math.max(0, first - padLead);
  const endSample = Math.min(len, last + 1 + padTail);
  const startSec = startSample / sr;
  const endSec = endSample / sr;
  return {
    startSec,
    endSec,
    trimmedDurationSec: Math.max(0.08, endSec - startSec),
  };
}

/**
 * Decodes an array of base64 WAV clips once and computes their exact silence-trimmed durations
 * so the video timeline can lock every step precisely to its real spoken duration.
 */
export async function decodeAndMeasureVoiceClips(
  wavBase64List: string[],
  sampleRate = 48000,
): Promise<Array<DecodedVoiceClip | null>> {
  if (typeof OfflineAudioContext === 'undefined' || wavBase64List.length === 0) {
    return wavBase64List.map(() => null);
  }
  const decCtx = new OfflineAudioContext(1, 128, sampleRate);
  const results: Array<DecodedVoiceClip | null> = [];

  for (const b64 of wavBase64List) {
    if (!b64 || b64.length < 44) {
      results.push(null);
      continue;
    }
    try {
      const rawBuf = decodeBase64ToArrayBuffer(b64);
      if (rawBuf.byteLength < 44) {
        results.push(null);
        continue;
      }
      const decoded = await decCtx.decodeAudioData(rawBuf.slice(0));
      const trimmed = trimAudioBufferSilence(decoded);
      results.push({
        buffer: decoded,
        trimStartSec: trimmed.startSec,
        trimmedDurationSec: trimmed.trimmedDurationSec,
      });
    } catch {
      results.push(null);
    }
  }
  return results;
}

export interface OfflineAudioMixOptions {
  ambientStyle?: AmbientMusicStyle;
  voiceCues?: ScheduledVoiceCue[];
  sfxGain?: number;
}

function decodeBase64ToArrayBuffer(b64: string): ArrayBuffer {
  const clean = b64.replace(/^data:audio\/[^;]+;base64,/, '').trim();
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

function scheduleAmbientMusicBed(
  ctx: OfflineAudioContext,
  musicBus: GainNode,
  totalDurationSec: number,
  style: Exclude<AmbientMusicStyle, 'none'>,
): void {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(
    style === 'lofi_chill' ? 1450 : style === 'tech_pulse' ? 2100 : 1200,
    0,
  );
  filter.connect(musicBus);

  if (style === 'lofi_chill') {
    // Warm Lo-Fi jazz Rhodes chords at 80 BPM (Dm9 -> G13 -> Cmaj9 -> A7) + soft kick pulse
    const beatSec = 60 / 80;
    const barSec = beatSec * 4;
    const chords = [
      [146.83, 220.0, 261.63, 329.63], // Dm9
      [196.0, 246.94, 329.63, 392.0], // G13
      [130.81, 196.0, 246.94, 293.66], // Cmaj9
      [110.0, 164.81, 207.65, 293.66], // A7sus
    ];
    let barIdx = 0;
    for (let t = 0; t < totalDurationSec; t += barSec) {
      const chord = chords[barIdx % chords.length];
      const dur = Math.min(barSec - 0.04, totalDurationSec - t);
      if (dur > 0.08) {
        chord.forEach((hz, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(hz, t);
          osc.detune.setValueAtTime((idx % 2 === 0 ? -1 : 1) * 4, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(idx === 0 ? 0.12 : 0.075, t + 0.06);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          osc.connect(g);
          g.connect(filter);
          osc.start(t);
          osc.stop(Math.min(totalDurationSec, t + dur + 0.02));
        });
      }
      // Subtle muted kick on beats 1 and 3
      for (const beatOff of [0, beatSec * 2]) {
        const kt = t + beatOff;
        if (kt + 0.14 >= totalDurationSec) break;
        const kick = ctx.createOscillator();
        const kg = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(118, kt);
        kick.frequency.exponentialRampToValueAtTime(42, kt + 0.11);
        kg.gain.setValueAtTime(0.16, kt);
        kg.gain.exponentialRampToValueAtTime(0.0001, kt + 0.13);
        kick.connect(kg);
        kg.connect(filter);
        kick.start(kt);
        kick.stop(kt + 0.14);
      }
      barIdx++;
    }
    return;
  }

  if (style === 'tech_pulse') {
    // Sleek 116 BPM cyber pulse: filtered bass + pentatonic pluck arpeggio
    const stepSec = 60 / 116 / 2; // eighth notes
    const bassProg = [55.0, 43.65, 65.41, 49.0]; // A1, F1, C2, G1
    const arpNotes = [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63];
    let step = 0;
    for (let t = 0; t < totalDurationSec; t += stepSec) {
      const bar = Math.floor(step / 8);
      if (step % 4 === 0) {
        const bassHz = bassProg[bar % bassProg.length];
        const bOsc = ctx.createOscillator();
        const bg = ctx.createGain();
        bOsc.type = 'sawtooth';
        bOsc.frequency.setValueAtTime(bassHz, t);
        const bDur = Math.min(stepSec * 3.6, totalDurationSec - t);
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.09, t + 0.015);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.04, bDur));
        bOsc.connect(bg);
        bg.connect(filter);
        bOsc.start(t);
        bOsc.stop(Math.min(totalDurationSec, t + bDur + 0.02));
      }
      const arpHz = arpNotes[step % arpNotes.length];
      const pOsc = ctx.createOscillator();
      const pg = ctx.createGain();
      pOsc.type = 'triangle';
      pOsc.frequency.setValueAtTime(arpHz, t);
      const pDur = Math.min(stepSec * 0.72, totalDurationSec - t);
      if (pDur > 0.02) {
        pg.gain.setValueAtTime(0.0001, t);
        pg.gain.linearRampToValueAtTime(step % 2 === 0 ? 0.065 : 0.042, t + 0.008);
        pg.gain.exponentialRampToValueAtTime(0.0001, t + pDur);
        pOsc.connect(pg);
        pg.connect(filter);
        pOsc.start(t);
        pOsc.stop(Math.min(totalDurationSec, t + pDur + 0.02));
      }
      step++;
    }
    return;
  }

  // deep_focus: lush slow-moving ambient harmonic pad
  const padSec = 4.0;
  const pads = [
    [130.81, 196.0, 246.94, 293.66],
    [110.0, 164.81, 196.0, 246.94],
    [87.31, 130.81, 164.81, 196.0],
    [98.0, 146.83, 196.0, 246.94],
  ];
  let idx = 0;
  for (let t = 0; t < totalDurationSec; t += padSec) {
    const chord = pads[idx % pads.length];
    const dur = Math.min(padSec + 0.25, totalDurationSec - t);
    if (dur > 0.2) {
      chord.forEach((hz, k) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t);
        osc.detune.setValueAtTime((k - 1.5) * 3, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.075, t + Math.min(0.65, dur * 0.35));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        g.connect(filter);
        osc.start(t);
        osc.stop(Math.min(totalDurationSec, t + dur + 0.02));
      });
    }
    idx++;
  }
}

/**
 * Renders all scheduled SFX notes + optional ambient music bed + synchronized voiceover cues
 * offline into a crisp 48 kHz stereo PCM AudioBuffer with automatic smooth gain ducking.
 */
export async function renderScheduledNotesOffline(
  notes: ScheduledAudioNote[],
  totalDurationSec: number,
  profile: SortSoundProfile,
  sampleRate = 48000,
  mixOptions?: OfflineAudioMixOptions,
): Promise<AudioBuffer | null> {
  if (typeof OfflineAudioContext === 'undefined') return null;
  const totalFrames = Math.max(sampleRate, Math.ceil(totalDurationSec * sampleRate));
  const ctx = new OfflineAudioContext(2, totalFrames, sampleRate);

  const sfxBus = ctx.createGain();
  const hasVoice = Boolean(mixOptions?.voiceCues && mixOptions.voiceCues.length > 0);
  sfxBus.gain.setValueAtTime(mixOptions?.sfxGain ?? (hasVoice ? 0.72 : 1.0), 0);
  sfxBus.connect(ctx.destination);

  for (const note of notes) {
    if (!Number.isFinite(note.freqHz) || note.freqHz <= 0 || note.timeSec < 0 || note.timeSec >= totalDurationSec) {
      continue;
    }
    const now = note.timeSec;
    const durSec = Math.max(0.025, Math.min(0.22, note.durationMs / 1000));
    const peakGain = Math.max(0.005, Math.min(0.22, note.volume * (profile === 'retro' ? 0.1 : 0.16)));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = profile === 'classic' ? 'triangle' : profile === 'retro' ? 'square' : 'sine';
    osc.frequency.setValueAtTime(note.freqHz, now);

    if (profile === 'retro') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(3600, note.freqHz * 3.2), now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(sfxBus);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.004);
    if (profile === 'marimba') {
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    } else {
      gain.gain.setValueAtTime(peakGain * 0.85, now + durSec * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    }

    osc.start(now);
    osc.stop(Math.min(totalDurationSec, now + durSec + 0.015));
  }

  // Decode & schedule synchronized Voice-Off cues (collect ducking windows)
  const duckWindows: Array<{ start: number; end: number }> = [];
  if (mixOptions?.voiceCues && mixOptions.voiceCues.length > 0) {
    const voiceBus = ctx.createGain();
    voiceBus.gain.setValueAtTime(1.08, 0);
    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.setValueAtTime(2800, 0);
    presence.Q.setValueAtTime(1.1, 0);
    presence.gain.setValueAtTime(2.5, 0);
    voiceBus.connect(presence);
    presence.connect(ctx.destination);

    for (const vc of mixOptions.voiceCues) {
      if ((!vc.decodedBuffer && !vc.wavBase64) || vc.timeSec < 0 || vc.timeSec >= totalDurationSec) continue;
      try {
        let decoded = vc.decodedBuffer;
        let trimStart = vc.trimStartSec ?? 0;
        let trimDur = vc.trimDurationSec;
        if (!decoded) {
          const rawBuf = decodeBase64ToArrayBuffer(vc.wavBase64);
          if (rawBuf.byteLength < 44) continue;
          decoded = await ctx.decodeAudioData(rawBuf.slice(0));
          const trimmed = trimAudioBufferSilence(decoded);
          trimStart = trimmed.startSec;
          trimDur = trimmed.trimmedDurationSec;
        }
        const clipDur = Math.max(0.05, trimDur ?? Math.max(0.05, decoded.duration - trimStart));
        const src = ctx.createBufferSource();
        src.buffer = decoded;
        // Keep natural 1.0x speed whenever possible; only gently tighten (max 1.18x) if strictly bounded
        let rate = 1.0;
        if (vc.maxDurationSec && clipDur > vc.maxDurationSec && vc.maxDurationSec > 0.4) {
          rate = Math.min(1.18, Math.max(1.0, clipDur / vc.maxDurationSec));
        }
        src.playbackRate.setValueAtTime(rate, vc.timeSec);
        const cg = ctx.createGain();
        const peakGain = vc.gain ?? 1.0;
        const effDur = Math.min(clipDur / rate, Math.max(0.05, totalDurationSec - vc.timeSec));
        // Soft 12ms micro-fade at clip boundaries to guarantee zero clicks
        cg.gain.setValueAtTime(0.001, vc.timeSec);
        cg.gain.linearRampToValueAtTime(peakGain, Math.min(totalDurationSec, vc.timeSec + 0.012));
        if (effDur > 0.05) {
          cg.gain.setValueAtTime(peakGain, Math.max(vc.timeSec + 0.015, vc.timeSec + effDur - 0.02));
          cg.gain.linearRampToValueAtTime(0.001, Math.min(totalDurationSec, vc.timeSec + effDur));
        }
        src.connect(cg);
        cg.connect(voiceBus);

        src.start(vc.timeSec, trimStart, Math.min(clipDur, effDur * rate));
        duckWindows.push({ start: vc.timeSec, end: Math.min(totalDurationSec, vc.timeSec + effDur) });
      } catch {
        // Ignore single malformed cue without breaking export
      }
    }
  }

  // Schedule procedural Ambient Music bed with automatic smooth gain ducking during narration
  const ambientStyle = mixOptions?.ambientStyle ?? 'none';
  if (ambientStyle !== 'none') {
    const musicBus = ctx.createGain();
    const baseLevel = 0.24;
    const duckLevel = 0.08;
    musicBus.gain.setValueAtTime(0.001, 0);
    musicBus.gain.linearRampToValueAtTime(baseLevel, Math.min(0.45, totalDurationSec * 0.1));

    // Merge overlapping duck windows cleanly
    duckWindows.sort((a, b) => a.start - b.start);
    const merged: Array<{ start: number; end: number }> = [];
    for (const w of duckWindows) {
      const prev = merged[merged.length - 1];
      if (prev && w.start <= prev.end + 0.25) {
        prev.end = Math.max(prev.end, w.end);
      } else {
        merged.push({ ...w });
      }
    }
    for (const w of merged) {
      const tIn = Math.max(0.05, w.start - 0.06);
      const tOut = Math.min(totalDurationSec - 0.05, w.end + 0.16);
      musicBus.gain.setValueAtTime(baseLevel, tIn);
      musicBus.gain.linearRampToValueAtTime(duckLevel, Math.min(totalDurationSec, tIn + 0.08));
      musicBus.gain.setValueAtTime(duckLevel, Math.max(tIn + 0.09, w.end));
      musicBus.gain.linearRampToValueAtTime(baseLevel, tOut);
    }

    // Clean fade-out at end of video
    if (totalDurationSec > 0.6) {
      musicBus.gain.setValueAtTime(baseLevel, Math.max(0.1, totalDurationSec - 0.4));
      musicBus.gain.linearRampToValueAtTime(0.0001, totalDurationSec - 0.02);
    }
    musicBus.connect(ctx.destination);
    scheduleAmbientMusicBed(ctx, musicBus, totalDurationSec, ambientStyle);
  }

  return ctx.startRendering();
}
