import type { FunkStep, MetronomeSound, StrumDir, SubdivisionMode } from '../types/funk';
import { noteToMidi } from '../data/chords';

const bufferCache = new Map<string, AudioBuffer>();
let cachedNoiseBuffer: AudioBuffer | null = null;

function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

/**
 * Generates and caches a crisp clean electric guitar (Strat-like position 4) plucked buffer
 * using Karplus-Strong physical modeling with bright upper-harmonic retention.
 */
export function getElectricGuitarBuffer(
  ctx: BaseAudioContext,
  midi: number,
  durationSec = 1.6
): AudioBuffer {
  const key = `${ctx.sampleRate}-${midi}`;
  const existing = bufferCache.get(key);
  if (existing) return existing;

  const sampleRate = ctx.sampleRate;
  const freq = 440 * Math.pow(2, (midi - 69) / 12);
  const periodSamples = Math.max(2, Math.round(sampleRate / freq));
  const totalSamples = Math.floor(sampleRate * durationSec);

  const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const out = buffer.getChannelData(0);

  // Excitation burst with bright single-coil pick transient
  const ring = new Float32Array(periodSamples);
  let lastNoise = 0;
  for (let i = 0; i < periodSamples; i++) {
    const white = Math.random() * 2 - 1;
    // Slight comb + high-frequency tilt for crisp Strat attack
    const shaped = white * 0.72 + (white - lastNoise) * 0.28;
    lastNoise = white;
    ring[i] = shaped;
  }

  // Higher strings decay faster naturally
  const damping = midi >= 64 ? 0.992 : midi >= 55 ? 0.9945 : 0.996;
  const brightBlend = midi >= 60 ? 0.62 : 0.56;

  let idx = 0;
  for (let i = 0; i < totalSamples; i++) {
    const nextIdx = (idx + 1) % periodSamples;
    const current = ring[idx];
    out[i] = current;

    // Classic KS lowpass feedback tilted slightly brighter for clean electric funk bite
    const filtered = (current * brightBlend + ring[nextIdx] * (1 - brightBlend)) * damping;
    ring[idx] = filtered;
    idx = nextIdx;
  }

  // Micro-fade at end to prevent clicks
  const fadeSamples = Math.min(256, Math.floor(totalSamples * 0.05));
  for (let i = 0; i < fadeSamples; i++) {
    out[totalSamples - 1 - i] *= i / fadeSamples;
  }

  // Quick normalized peak
  let peak = 0;
  for (let i = 0; i < Math.min(periodSamples * 4, totalSamples); i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  const norm = peak > 0.001 ? 0.78 / peak : 1;
  for (let i = 0; i < totalSamples; i++) {
    out[i] *= norm;
  }

  bufferCache.set(key, buffer);
  return buffer;
}

/**
 * Plays a realistic percussive muted guitar "chicka" / chuck.
 */
export function playFunkChuck(
  ctx: AudioContext,
  dest: AudioNode,
  when: number,
  strum: StrumDir,
  accent: boolean,
  heavy: boolean,
  registerNode: (node: AudioBufferSourceNode | OscillatorNode) => void
): void {
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = getNoiseBuffer(ctx);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(strum === 'D' ? 1650 : 2380, when);
  bandpass.Q.setValueAtTime(heavy ? 1.4 : 2.1, when);

  const highShelf = ctx.createBiquadFilter();
  highShelf.type = 'highpass';
  highShelf.frequency.setValueAtTime(650, when);

  const gain = ctx.createGain();
  const vol = accent ? 0.44 : heavy ? 0.27 : 0.14;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(vol, when + 0.0025);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + (heavy ? 0.038 : 0.026));

  noiseSrc.connect(highShelf);
  highShelf.connect(bandpass);
  bandpass.connect(gain);
  gain.connect(dest);

  registerNode(noiseSrc);
  noiseSrc.start(when);
  noiseSrc.stop(when + 0.055);

  // Subtle woody fretboard thump for heavy/accented chucks
  if (heavy || accent) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(strum === 'D' ? 390 : 480, when);
    osc.frequency.exponentialRampToValueAtTime(140, when + 0.028);

    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(accent ? 0.16 : 0.09, when);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.032);

    osc.connect(thumpGain);
    thumpGain.connect(dest);

    registerNode(osc);
    osc.start(when);
    osc.stop(when + 0.04);
  }
}

/**
 * Plays a funk guitar chord, triad, single-note bubble, or double-stop with
 * directional strum stagger, staccato left-hand choke, accents, and slide pitch ramps.
 */
export function playFunkChord(
  ctx: AudioContext,
  dest: AudioNode,
  step: FunkStep,
  when: number,
  secPer16th: number,
  registerNode: (node: AudioBufferSourceNode | OscillatorNode) => void
): void {
  const playableNotes = step.notes.filter((n) => n.fret !== 'x');
  if (playableNotes.length === 0) return;

  // Strum order: Down = low E (6) -> high e (1); Up = high e (1) -> low E (6)
  const ordered = [...playableNotes].sort((a, b) =>
    step.strum === 'D' ? b.string - a.string : a.string - b.string
  );

  const staggerSec = ordered.length > 1 ? 0.0055 : 0;
  const noteCountNorm = 1 / Math.sqrt(Math.max(1, ordered.length));
  const baseVol = (step.accent ? 0.56 : 0.38) * noteCountNorm;
  const isHammerOrPull = step.technique === 'hammer' || step.technique === 'pull';

  const durationSec = step.staccato
    ? Math.min(secPer16th * 0.56, 0.095)
    : Math.max(secPer16th * Math.max(1, step.duration16ths) * 0.94, 0.11);

  ordered.forEach((note, idx) => {
    const fret = note.fret as number;
    const midi = noteToMidi(note.string, fret);
    const noteStart = when + idx * staggerSec;

    const src = ctx.createBufferSource();
    src.buffer = getElectricGuitarBuffer(ctx, midi);

    // Slide-up / slide-down pitch ramp (1 semitone glide over ~42ms)
    if (step.technique === 'slide-up') {
      src.playbackRate.setValueAtTime(Math.pow(2, -1 / 12), noteStart);
      src.playbackRate.exponentialRampToValueAtTime(1.0, noteStart + 0.044);
    } else if (step.technique === 'slide-down') {
      src.playbackRate.setValueAtTime(1.0, noteStart);
      src.playbackRate.exponentialRampToValueAtTime(Math.pow(2, -1 / 12), noteStart + Math.min(0.085, durationSec * 0.8));
    }

    // Subtle Strat brightness + body filter
    const filter = ctx.createBiquadFilter();
    filter.type = 'peaking';
    filter.frequency.setValueAtTime(2400, noteStart);
    filter.Q.setValueAtTime(1.1, noteStart);
    filter.gain.setValueAtTime(step.accent ? 3.5 : 1.5, noteStart);

    const gain = ctx.createGain();
    const attack = isHammerOrPull ? 0.008 : 0.002;
    const amp = isHammerOrPull ? baseVol * 0.85 : baseVol;

    gain.gain.setValueAtTime(0.0001, noteStart);
    gain.gain.linearRampToValueAtTime(amp, noteStart + attack);
    gain.gain.setValueAtTime(amp * 0.88, noteStart + Math.max(attack + 0.005, durationSec * 0.72));
    gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + durationSec + 0.022);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    registerNode(src);
    src.start(noteStart);
    src.stop(noteStart + durationSec + 0.045);
  });
}

function playKick(ctx: AudioContext, dest: AudioNode, when: number, gainLevel: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(155, when);
  osc.frequency.exponentialRampToValueAtTime(46, when + 0.095);

  gain.gain.setValueAtTime(gainLevel, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.19);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(when);
  osc.stop(when + 0.21);
}

function playSnare(ctx: AudioContext, dest: AudioNode, when: number, gainLevel: number): void {
  // Crisp noise snap
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2100, when);
  filter.Q.setValueAtTime(0.85, when);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(gainLevel * 0.85, when);
  nGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.115);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(dest);
  noise.start(when);
  noise.stop(when + 0.13);

  // Body ping
  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(195, when);
  body.frequency.exponentialRampToValueAtTime(125, when + 0.05);
  const bGain = ctx.createGain();
  bGain.gain.setValueAtTime(gainLevel * 0.45, when);
  bGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.075);
  body.connect(bGain);
  bGain.connect(dest);
  body.start(when);
  body.stop(when + 0.085);
}

function playHiHat(ctx: AudioContext, dest: AudioNode, when: number, gainLevel: number): void {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(6800, when);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainLevel, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.032);

  noise.connect(hp);
  hp.connect(gain);
  gain.connect(dest);
  noise.start(when);
  noise.stop(when + 0.04);
}

function playWoodOrRim(
  ctx: AudioContext,
  dest: AudioNode,
  when: number,
  freq: number,
  gainLevel: number,
  rimStyle: boolean
): void {
  const osc = ctx.createOscillator();
  osc.type = rimStyle ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(freq, when);
  if (rimStyle) {
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, when + 0.025);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainLevel, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + (rimStyle ? 0.032 : 0.055));

  osc.connect(gain);
  gain.connect(dest);
  osc.start(when);
  osc.stop(when + 0.07);
}

/**
 * Schedules the metronome click or funk drum groove voice for a 16th-note slot.
 */
export function playMetronomeVoice(
  ctx: AudioContext,
  dest: AudioNode,
  sound: MetronomeSound,
  beatInBar: number, // 0..3
  slotInBeat: 0 | 1 | 2 | 3, // 0=beat, 1=e, 2=&, 3=a
  when: number,
  subdivision: SubdivisionMode
): void {
  if (sound === 'muted') return;

  const isBeatOne = beatInBar === 0 && slotInBeat === 0;
  const isQuarter = slotInBeat === 0;
  const isEighth = slotInBeat === 2;
  const isSixteenth = slotInBeat === 1 || slotInBeat === 3;
  const slotInBar = beatInBar * 4 + slotInBeat;

  if (sound === 'woodblock') {
    if (isQuarter) {
      playWoodOrRim(ctx, dest, when, isBeatOne ? 1240 : 880, isBeatOne ? 0.52 : 0.36, false);
    } else if (isEighth && (subdivision === 'eighth' || subdivision === 'sixteenth')) {
      playWoodOrRim(ctx, dest, when, 680, 0.16, false);
    } else if (isSixteenth && subdivision === 'sixteenth') {
      playWoodOrRim(ctx, dest, when, 540, 0.085, false);
    }
    return;
  }

  if (sound === 'rimclick') {
    if (isQuarter) {
      playWoodOrRim(ctx, dest, when, isBeatOne ? 1750 : 1280, isBeatOne ? 0.45 : 0.3, true);
    } else if (isEighth && (subdivision === 'eighth' || subdivision === 'sixteenth')) {
      playWoodOrRim(ctx, dest, when, 960, 0.14, true);
    } else if (isSixteenth && subdivision === 'sixteenth') {
      playWoodOrRim(ctx, dest, when, 820, 0.08, true);
    }
    return;
  }

  if (sound === 'backbeat-2-4') {
    if (isQuarter) {
      if (beatInBar === 0 || beatInBar === 2) {
        playKick(ctx, dest, when, beatInBar === 0 ? 0.58 : 0.46);
      } else {
        playSnare(ctx, dest, when, 0.48);
      }
    }
    if (isEighth && (subdivision === 'eighth' || subdivision === 'sixteenth')) {
      playHiHat(ctx, dest, when, 0.14);
    } else if (isSixteenth && subdivision === 'sixteenth') {
      playHiHat(ctx, dest, when, 0.075);
    }
    return;
  }

  if (sound === 'funk-kit') {
    // Classic tight funk beat: kick on 1, a-of-2 (11), 3& (10) pocket variation
    if (slotInBar === 0) {
      playKick(ctx, dest, when, 0.62);
    } else if (slotInBar === 7 || slotInBar === 10) {
      playKick(ctx, dest, when, 0.36);
    }
    // Crisp backbeat snare on 2 & 4
    if (slotInBar === 4 || slotInBar === 12) {
      playSnare(ctx, dest, when, 0.5);
    } else if (slotInBar === 9 || slotInBar === 15) {
      // Subtle ghost snare
      playSnare(ctx, dest, when, 0.11);
    }
    // Tight closed hi-hat groove
    if (isQuarter) {
      playHiHat(ctx, dest, when, 0.22);
    } else if (isEighth && (subdivision === 'eighth' || subdivision === 'sixteenth')) {
      playHiHat(ctx, dest, when, 0.15);
    } else if (isSixteenth && subdivision === 'sixteenth') {
      playHiHat(ctx, dest, when, 0.09);
    }
  }
}

export function playCountInClick(
  ctx: AudioContext,
  dest: AudioNode,
  when: number,
  isFirst: boolean
): void {
  playWoodOrRim(ctx, dest, when, isFirst ? 1480 : 1040, isFirst ? 0.48 : 0.34, true);
}
