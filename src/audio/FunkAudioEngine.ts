import type {
  AutoRampConfig,
  FunkMeasure,
  MetronomeSound,
  SubdivisionMode,
} from '../types/funk';
import {
  clampBpm,
  computePendulumAngle,
  computeSixteenthSwingOffsetSec,
} from './metronomeMath';
import {
  playCountInClick,
  playFunkChord,
  playFunkChuck,
  playMetronomeVoice,
} from './funkGuitarSynth';

export interface AudioVisualSnapshot {
  isRunning: boolean;
  continuousBeat: number;
  angleDeg: number;
  currentBeatInBar: number; // 0..3
  currentSixteenthInBeat: number; // 0..3
  currentBarIndex: number;
  currentSlotIndex: number; // 0..15
  isCountIn: boolean;
  countInBeat: number; // 1..4 during count-in
  bpm: number;
}

export interface EngineCallbacks {
  onBpmAutoRamp?: (newBpm: number) => void;
  onBarCompleted?: (completedBars: number) => void;
}

export class FunkAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private metronomeGain: GainNode | null = null;
  private guitarGain: GainNode | null = null;

  private isRunning = false;
  private schedulerId: number | null = null;

  // Timing anchor ensures 150° pendulum phase stays continuous across live BPM changes
  private anchorAudioTime = 0;
  private anchorBeat = 0;
  private currentBpm = 84;

  // Lookahead scheduler state (in 16th-note slots: 4 slots = 1 beat, 16 slots = 1 bar)
  private nextSlotToSchedule = 0;
  private nextSlotTime = 0;
  private readonly lookaheadMs = 25;
  private readonly scheduleAheadSec = 0.11;

  private countInEnabled = true;
  private countInBeatsTotal = 0; // 4 when active, 0 otherwise
  private readonly beatsPerBar = 4;
  private readonly slotsPerBeat = 4;
  private readonly slotsPerBar = 16;

  // Active musical exercise
  private measures: FunkMeasure[] = [];
  private loopBarIndex: number | null = null;
  private barsPlayed = 0;
  private autoRamp: AutoRampConfig = { enabled: false, bpmStep: 2, everyBars: 4 };

  // Sound config
  private sound: MetronomeSound = 'funk-kit';
  private subdivision: SubdivisionMode = 'eighth';
  private swingAmount = 0;
  private enableGuitarRef = true;
  private metronomeVolume = 0.78;
  private guitarVolume = 0.72;

  private callbacks: EngineCallbacks = {};

  // Active guitar nodes so stop() cleanly kills ringing chords
  private activeNodes = new Set<AudioBufferSourceNode | OscillatorNode>();

  public setCallbacks(callbacks: EngineCallbacks): void {
    this.callbacks = callbacks;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.92;
      this.masterGain.connect(this.ctx.destination);

      this.metronomeGain = this.ctx.createGain();
      this.metronomeGain.gain.value = this.metronomeVolume;
      this.metronomeGain.connect(this.masterGain);

      this.guitarGain = this.ctx.createGain();
      this.guitarGain.gain.value = this.guitarVolume;
      this.guitarGain.connect(this.masterGain);
    }
    return this.ctx;
  }

  private registerNode = (node: AudioBufferSourceNode | OscillatorNode): void => {
    this.activeNodes.add(node);
    node.onended = () => {
      this.activeNodes.delete(node);
    };
  };

  public async resumeIfNeeded(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  }

  public setBpm(nextBpm: number): void {
    const clamped = clampBpm(nextBpm);
    if (clamped === this.currentBpm) return;

    if (this.isRunning && this.ctx) {
      const now = this.ctx.currentTime;
      const oldSecPerBeat = 60 / this.currentBpm;
      const newSecPerBeat = 60 / clamped;

      // Preserve exact continuous beat position so the 150° pendulum NEVER jumps
      const exactBeat = this.anchorBeat + (now - this.anchorAudioTime) / oldSecPerBeat;
      this.anchorBeat = exactBeat;
      this.anchorAudioTime = now;

      const nextSlotBeat = this.nextSlotToSchedule / this.slotsPerBeat - this.countInBeatsTotal;
      this.nextSlotTime = now + Math.max(0, (nextSlotBeat - exactBeat) * newSecPerBeat);
    }

    this.currentBpm = clamped;
  }

  public getBpm(): number {
    return this.currentBpm;
  }

  public setSound(sound: MetronomeSound): void {
    this.sound = sound;
  }

  public setSubdivision(mode: SubdivisionMode): void {
    this.subdivision = mode;
  }

  public setSwing(amount: number): void {
    this.swingAmount = Math.max(0, Math.min(0.45, amount));
  }

  public setEnableGuitarRef(enabled: boolean): void {
    this.enableGuitarRef = enabled;
  }

  public setCountInEnabled(enabled: boolean): void {
    this.countInEnabled = enabled;
  }

  public setMeasures(measures: FunkMeasure[]): void {
    this.measures = measures;
    if (this.loopBarIndex !== null && this.loopBarIndex >= measures.length) {
      this.loopBarIndex = null;
    }
  }

  public setLoopBarIndex(barIndex: number | null): void {
    if (barIndex !== null && barIndex >= 0 && barIndex < this.measures.length) {
      this.loopBarIndex = barIndex;
    } else {
      this.loopBarIndex = null;
    }
  }

  public setAutoRamp(config: AutoRampConfig): void {
    this.autoRamp = config;
  }

  public setMetronomeVolume(vol: number): void {
    this.metronomeVolume = Math.max(0, Math.min(1, vol));
    if (this.metronomeGain && this.ctx) {
      this.metronomeGain.gain.setTargetAtTime(this.metronomeVolume, this.ctx.currentTime, 0.02);
    }
  }

  public setGuitarVolume(vol: number): void {
    this.guitarVolume = Math.max(0, Math.min(1, vol));
    if (this.guitarGain && this.ctx) {
      this.guitarGain.gain.setTargetAtTime(this.guitarVolume, this.ctx.currentTime, 0.02);
    }
  }

  public async start(options?: {
    skipCountIn?: boolean;
    bpm?: number;
    resetBarCount?: boolean;
  }): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (typeof options?.bpm === 'number') {
      this.currentBpm = clampBpm(options.bpm);
    }

    if (options?.resetBarCount !== false) {
      this.barsPlayed = 0;
    }

    this.stopSchedulerOnly();
    this.stopActiveNodes();

    const useCountIn = !options?.skipCountIn && this.countInEnabled;
    this.countInBeatsTotal = useCountIn ? this.beatsPerBar : 0;

    const startTime = ctx.currentTime + 0.05;
    this.anchorBeat = -this.countInBeatsTotal;
    this.anchorAudioTime = startTime;
    this.nextSlotToSchedule = 0;
    this.nextSlotTime = startTime;
    this.isRunning = true;

    this.scheduler();
    this.schedulerId = window.setInterval(() => this.scheduler(), this.lookaheadMs);
  }

  public stop(): void {
    this.isRunning = false;
    this.stopSchedulerOnly();
    this.stopActiveNodes();
  }

  public async restartExercise(skipCountIn = false): Promise<void> {
    await this.start({ skipCountIn, bpm: this.currentBpm, resetBarCount: true });
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private stopSchedulerOnly(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private stopActiveNodes(): void {
    for (const node of this.activeNodes) {
      try {
        node.stop();
      } catch {
        // Already stopped
      }
    }
    this.activeNodes.clear();
  }

  private scheduler(): void {
    if (!this.isRunning || !this.ctx) return;

    while (this.nextSlotTime < this.ctx.currentTime + this.scheduleAheadSec) {
      this.scheduleSlot(this.nextSlotToSchedule, this.nextSlotTime);

      const secPer16th = 60 / this.currentBpm / this.slotsPerBeat;
      this.nextSlotTime += secPer16th;
      this.nextSlotToSchedule += 1;
    }
  }

  private scheduleSlot(absSlotIndex: number, baseWhen: number): void {
    if (!this.ctx || !this.metronomeGain || !this.guitarGain) return;

    const countInSlots = this.countInBeatsTotal * this.slotsPerBeat;
    const isCountIn = absSlotIndex < countInSlots;

    if (isCountIn) {
      if (absSlotIndex % this.slotsPerBeat === 0) {
        const beatNum = Math.floor(absSlotIndex / this.slotsPerBeat);
        playCountInClick(this.ctx, this.metronomeGain, baseWhen, beatNum === 0);
      }
      return;
    }

    const playSlot = absSlotIndex - countInSlots;
    const slotInBar = playSlot % this.slotsPerBar;
    const beatInBar = Math.floor(slotInBar / this.slotsPerBeat);
    const slotInBeat = (slotInBar % this.slotsPerBeat) as 0 | 1 | 2 | 3;

    // Apply pocket swing to odd 16th subdivisions (e & a)
    const swingOffset = computeSixteenthSwingOffsetSec(
      slotInBeat,
      this.currentBpm,
      this.swingAmount
    );
    const when = baseWhen + swingOffset;

    // Detect bar completion for Auto-Ramp & callbacks
    if (playSlot > 0 && slotInBar === 0) {
      this.barsPlayed += 1;
      const completedBars = this.barsPlayed;
      this.callbacks.onBarCompleted?.(completedBars);

      if (
        this.autoRamp.enabled &&
        this.autoRamp.everyBars > 0 &&
        completedBars % this.autoRamp.everyBars === 0
      ) {
        const nextBpm = clampBpm(this.currentBpm + this.autoRamp.bpmStep);
        if (nextBpm !== this.currentBpm) {
          this.setBpm(nextBpm);
          this.callbacks.onBpmAutoRamp?.(nextBpm);
        }
      }
    }

    // 1. Schedule Metronome / Funk Drum Kit
    playMetronomeVoice(
      this.ctx,
      this.metronomeGain,
      this.sound,
      beatInBar,
      slotInBeat,
      when,
      this.subdivision
    );

    // 2. Schedule Guitar Pro Tab Playback
    if (this.enableGuitarRef && this.measures.length > 0) {
      const barIndex =
        this.loopBarIndex !== null
          ? this.loopBarIndex
          : Math.floor(playSlot / this.slotsPerBar) % this.measures.length;
      const measure = this.measures[barIndex];
      const step = measure?.steps[slotInBar];
      if (!step) return;

      const secPer16th = 60 / this.currentBpm / this.slotsPerBeat;
      if (step.kind === 'chord') {
        playFunkChord(
          this.ctx,
          this.guitarGain,
          step,
          when,
          secPer16th,
          this.registerNode
        );
      } else if (step.kind === 'chuck') {
        const isHeavy = step.notes.length >= 4;
        playFunkChuck(
          this.ctx,
          this.guitarGain,
          when,
          step.strum,
          Boolean(step.accent),
          isHeavy,
          this.registerNode
        );
      }
    }
  }

  /**
   * Returns exact continuous visual state for 60fps 150° pendulum animation and tab playhead.
   */
  public getVisualSnapshot(): AudioVisualSnapshot {
    if (!this.isRunning || !this.ctx) {
      return {
        isRunning: false,
        continuousBeat: 0,
        angleDeg: computePendulumAngle(0),
        currentBeatInBar: 0,
        currentSixteenthInBeat: 0,
        currentBarIndex: this.loopBarIndex ?? 0,
        currentSlotIndex: -1,
        isCountIn: false,
        countInBeat: 0,
        bpm: this.currentBpm,
      };
    }

    const secPerBeat = 60 / this.currentBpm;
    const continuousBeat =
      this.anchorBeat + (this.ctx.currentTime - this.anchorAudioTime) / secPerBeat;
    const angleDeg = computePendulumAngle(continuousBeat);

    if (continuousBeat < 0) {
      const elapsedCountInBeats = continuousBeat + this.countInBeatsTotal;
      const countInBeat = Math.max(
        1,
        Math.min(this.countInBeatsTotal, Math.floor(elapsedCountInBeats) + 1)
      );
      return {
        isRunning: true,
        continuousBeat,
        angleDeg,
        currentBeatInBar: (countInBeat - 1) % this.beatsPerBar,
        currentSixteenthInBeat: Math.floor(
          ((elapsedCountInBeats % 1) + 1) % 1 * this.slotsPerBeat
        ),
        currentBarIndex: this.loopBarIndex ?? 0,
        currentSlotIndex: -1,
        isCountIn: true,
        countInBeat,
        bpm: this.currentBpm,
      };
    }

    const totalSlots = Math.floor(continuousBeat * this.slotsPerBeat);
    const slotInBar = totalSlots % this.slotsPerBar;
    const beatInBar = Math.floor(slotInBar / this.slotsPerBeat);
    const sixteenthInBeat = slotInBar % this.slotsPerBeat;
    const barCount = Math.max(1, this.measures.length);
    const barIndex =
      this.loopBarIndex !== null
        ? this.loopBarIndex
        : Math.floor(totalSlots / this.slotsPerBar) % barCount;

    return {
      isRunning: true,
      continuousBeat,
      angleDeg,
      currentBeatInBar: beatInBar,
      currentSixteenthInBeat: sixteenthInBeat,
      currentBarIndex: barIndex,
      currentSlotIndex: slotInBar,
      isCountIn: false,
      countInBeat: 0,
      bpm: this.currentBpm,
    };
  }
}
