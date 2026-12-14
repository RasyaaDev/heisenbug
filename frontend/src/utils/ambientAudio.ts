export type AmbientSoundId =
  | 'lofi_chill'
  | 'soft_piano'
  | 'acoustic_guitar'
  | 'cafe_jazz'
  | 'silent';

export type ChimeVariant = 'focus_done' | 'break_done' | 'gentle';

export interface AmbientPresetMeta {
  id: AmbientSoundId;
  title: string;
  shortTitle: string;
  subtitle: string;
  settingsSubtitle: string;
  audioUrl?: string;
}

export const AMBIENT_PRESETS: readonly AmbientPresetMeta[] = [
  {
    id: 'lofi_chill',
    title: 'Lo-fi Santai',
    shortTitle: 'Lo-fi Santai',
    subtitle: 'Beat lofi hangat & gitar tenang (4:17)',
    settingsSubtitle: 'Lo-fi chill 4:17',
    audioUrl: '/timer/audio/lofi-chill.mp3',
  },
  {
    id: 'soft_piano',
    title: 'Piano Tenang',
    shortTitle: 'Piano Tenang',
    subtitle: 'Alunan solo piano lembut (3:50)',
    settingsSubtitle: 'Solo piano 3:50',
    audioUrl: '/timer/audio/soft-piano.mp3',
  },
  {
    id: 'acoustic_guitar',
    title: 'Gitar Akustik',
    shortTitle: 'Gitar Akustik',
    subtitle: 'Petikan gitar akustik santai (3:25)',
    settingsSubtitle: 'Akustik santai 3:25',
    audioUrl: '/timer/audio/acoustic-guitar.mp3',
  },
  {
    id: 'cafe_jazz',
    title: 'Kafe Jazz',
    shortTitle: 'Kafe Jazz',
    subtitle: 'Nuansa smooth jazz hangat (2:38)',
    settingsSubtitle: 'Smooth jazz 2:38',
    audioUrl: '/timer/audio/cafe-jazz.mp3',
  },
  {
    id: 'silent',
    title: 'Hening',
    shortTitle: 'Hening Total',
    subtitle: 'Fokus murni tanpa suara latar',
    settingsSubtitle: 'Tanpa suara latar',
  },
];

export type BotanicalCueKind = 'start' | 'rise' | 'phase' | 'soft' | 'complete';

const MAX_ELEMENT_VOLUME = 0.65;

let sharedAudioCtx: AudioContext | null = null;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export class BotanicalAmbientEngine {
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private audioEl: HTMLAudioElement | null = null;
  private fadeTimer: number | null = null;
  private stopNodesTimer: number | null = null;
  private activePreset: AmbientSoundId = 'silent';
  private lastTickAt = 0;
  private targetVolume = 0;

  private ensureContext(): { ctx: AudioContext; gain: GainNode } | null {
    const ctx = getSharedAudioContext();
    if (!ctx) return null;
    if (!this.masterGain || this.masterGain.context !== ctx) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(0, ctx.currentTime);
      this.masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    return { ctx, gain: this.masterGain };
  }

  private clearFadeTimer() {
    if (this.fadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private clearStopNodesTimer() {
    if (this.stopNodesTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.stopNodesTimer);
      this.stopNodesTimer = null;
    }
  }

  private clearActiveSources() {
    this.clearStopNodesTimer();
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {
        continue;
      }
    }
    this.activeNodes = [];
  }

  private stopAudioElement(immediate = false) {
    this.clearFadeTimer();
    const el = this.audioEl;
    if (!el) return;

    if (immediate || el.paused || el.volume <= 0.02) {
      el.pause();
      el.currentTime = 0;
      return;
    }

    const startVol = el.volume;
    const steps = 8;
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const ratio = Math.max(0, 1 - step / steps);
      el.volume = Math.max(0, Math.min(1, startVol * ratio * ratio));
      if (step >= steps) {
        this.clearFadeTimer();
        el.pause();
      }
    }, 28);
  }

  private rampAudioElementVolume(target: number) {
    const el = this.audioEl;
    if (!el) return;
    this.clearFadeTimer();
    const clampedTarget = Math.max(0, Math.min(1, target));
    const startVol = el.volume;
    if (Math.abs(startVol - clampedTarget) < 0.015) {
      el.volume = clampedTarget;
      return;
    }

    const steps = 10;
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const progress = step / steps;
      const eased = 1 - Math.pow(1 - progress, 2);
      el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * eased));
      if (step >= steps) {
        this.clearFadeTimer();
      }
    }, 28);
  }

  private createNoiseBuffer(ctx: AudioContext, color: 'pink' | 'brown'): AudioBuffer {
    const length = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let lastOut = 0;

    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      if (color === 'pink') {
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.05;
      } else {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 0.35;
      }
    }
    return buffer;
  }

  private startSynthesisFallback(preset: AmbientSoundId, volumePercent: number): void {
    const ensured = this.ensureContext();
    if (!ensured) return;
    const { ctx, gain } = ensured;

    this.clearActiveSources();
    const source = ctx.createBufferSource();
    source.buffer = this.createNoiseBuffer(ctx, preset === 'cafe_jazz' ? 'brown' : 'pink');
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = preset === 'soft_piano' ? 760 : 540;

    source.connect(filter);
    filter.connect(gain);
    source.start();
    this.activeNodes.push(source, filter);

    const clamped = Math.max(0, Math.min(100, volumePercent)) / 100;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
    gain.gain.setTargetAtTime(clamped * 0.35, now, 0.08);
  }

  async start(preset: AmbientSoundId, volumePercent: number): Promise<boolean> {
    if (preset === 'silent') {
      this.stop();
      return false;
    }

    const meta = AMBIENT_PRESETS.find((p) => p.id === preset);
    const clampedRatio = Math.max(0, Math.min(100, volumePercent)) / 100;
    this.targetVolume = clampedRatio * MAX_ELEMENT_VOLUME;

    if (typeof window === 'undefined' || typeof Audio === 'undefined' || !meta?.audioUrl) {
      this.activePreset = preset;
      this.startSynthesisFallback(preset, volumePercent);
      return true;
    }

    this.clearActiveSources();
    this.clearFadeTimer();

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.loop = true;
      this.audioEl.preload = 'metadata';
      this.audioEl.onerror = () => {
        if (this.activePreset !== 'silent') {
          this.startSynthesisFallback(
            this.activePreset,
            Math.round((this.targetVolume / MAX_ELEMENT_VOLUME) * 100),
          );
        }
      };
    }

    const el = this.audioEl;
    const isSamePreset = this.activePreset === preset && el.src.endsWith(meta.audioUrl);
    this.activePreset = preset;

    if (!isSamePreset) {
      el.pause();
      el.src = meta.audioUrl;
      el.currentTime = 0;
      el.volume = 0;
    }

    try {
      await el.play();
      this.rampAudioElementVolume(this.targetVolume);
      return true;
    } catch {
      return false;
    }
  }

  setVolume(volumePercent: number): void {
    const clamped = Math.max(0, Math.min(100, volumePercent)) / 100;
    this.targetVolume = clamped * MAX_ELEMENT_VOLUME;

    if (this.audioEl && !this.audioEl.paused) {
      this.rampAudioElementVolume(this.targetVolume);
    }
    if (this.masterGain && this.activeNodes.length > 0) {
      const ctx = this.masterGain.context;
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.setTargetAtTime(clamped * 0.35, now, 0.08);
    }
  }

  stop(): void {
    this.activePreset = 'silent';
    this.stopAudioElement(false);
    if (this.masterGain && this.activeNodes.length > 0) {
      const ctx = this.masterGain.context;
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.05);
      this.clearStopNodesTimer();
      this.stopNodesTimer = window.setTimeout(() => {
        this.clearActiveSources();
      }, 220);
    } else {
      this.clearActiveSources();
    }
  }

  unlock(): void {
    this.ensureContext();
  }

  private playTone(
    ctx: AudioContext,
    frequency: number,
    startTime: number,
    duration: number,
    peakGain: number,
  ): void {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, startTime);
    osc.connect(gain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.0001, startTime);
    harmonicGain.gain.linearRampToValueAtTime(peakGain * 0.24, startTime + 0.02);
    harmonicGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.65);
    harmonicGain.connect(ctx.destination);

    const harmonicOsc = ctx.createOscillator();
    harmonicOsc.type = 'triangle';
    harmonicOsc.frequency.setValueAtTime(frequency * 2, startTime);
    harmonicOsc.connect(harmonicGain);
    harmonicOsc.start(startTime);
    harmonicOsc.stop(startTime + duration * 0.7 + 0.04);
  }

  playCue(kind: BotanicalCueKind, volumePercent = 65): void {
    if (volumePercent <= 0) return;
    const ensured = this.ensureContext();
    if (!ensured) return;
    const { ctx } = ensured;
    const scale = (Math.max(0, Math.min(100, volumePercent)) / 100) * 0.19;
    const now = ctx.currentTime + 0.01;

    if (kind === 'start') {
      this.playTone(ctx, 392, now, 0.55, scale * 0.85);
      this.playTone(ctx, 523.25, now + 0.11, 0.85, scale);
      return;
    }

    if (kind === 'rise') {
      this.playTone(ctx, 440, now, 0.5, scale * 0.8);
      this.playTone(ctx, 587.33, now + 0.12, 0.9, scale);
      return;
    }

    if (kind === 'soft') {
      this.playTone(ctx, 493.88, now, 0.52, scale * 0.82);
      this.playTone(ctx, 392, now + 0.13, 0.95, scale * 0.92);
      return;
    }

    if (kind === 'complete') {
      this.playTone(ctx, 523.25, now, 0.65, scale * 0.85);
      this.playTone(ctx, 659.25, now + 0.13, 0.75, scale * 0.92);
      this.playTone(ctx, 783.99, now + 0.27, 1.25, scale);
      return;
    }

    this.playTone(ctx, 528, now, 0.85, scale * 0.9);
  }

  playWheelTick(direction: 1 | -1 = 1): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastTickAt < 26) return;
    this.lastTickAt = nowMs;

    const ensured = this.ensureContext();
    if (!ensured) return;
    const { ctx } = ensured;
    const now = ctx.currentTime + 0.002;

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.linearRampToValueAtTime(0.085, now + 0.002);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.017);
    clickGain.connect(ctx.destination);

    const clickOsc = ctx.createOscillator();
    clickOsc.type = 'triangle';
    const startFreq = direction > 0 ? 1180 : 1040;
    const endFreq = direction > 0 ? 390 : 330;
    clickOsc.frequency.setValueAtTime(startFreq, now);
    clickOsc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.015);
    clickOsc.connect(clickGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.02);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.045, now + 0.002);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
    bodyGain.connect(ctx.destination);

    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(direction > 0 ? 290 : 250, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(125, now + 0.02);
    bodyOsc.connect(bodyGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.026);
  }

  playWheelCarry(): void {
    const ensured = this.ensureContext();
    if (!ensured) return;
    const { ctx } = ensured;
    const now = ctx.currentTime + 0.004;
    this.playTone(ctx, 523.25, now, 0.14, 0.08);
    this.playTone(ctx, 783.99, now + 0.055, 0.22, 0.095);
  }

  playWheelThud(): void {
    const ensured = this.ensureContext();
    if (!ensured) return;
    const { ctx } = ensured;
    const now = ctx.currentTime + 0.002;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(84, now + 0.038);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.048);
  }

  async playChime(volumePercent: number, variant: ChimeVariant = 'gentle'): Promise<void> {
    if (volumePercent <= 0 || isReducedMotionPreferred()) return;
    const ensured = this.ensureContext();
    if (!ensured) return;
    const { ctx } = ensured;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }

    const baseGain = (Math.max(0, Math.min(100, volumePercent)) / 100) * 0.16;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.connect(ctx.destination);

    const notes =
      variant === 'focus_done'
        ? [
            { freq: 523.25, delay: 0, duration: 0.95 },
            { freq: 783.99, delay: 0.16, duration: 1.35 },
          ]
        : variant === 'break_done'
          ? [
              { freq: 392.0, delay: 0, duration: 0.75 },
              { freq: 493.88, delay: 0.14, duration: 0.85 },
              { freq: 587.33, delay: 0.28, duration: 1.25 },
            ]
          : [
              { freq: 528.0, delay: 0, duration: 0.9 },
              { freq: 659.25, delay: 0.15, duration: 1.2 },
            ];

    notes.forEach(({ freq, delay, duration }, idx) => {
      const startAt = now + delay;
      const gain = ctx.createGain();
      const peak = baseGain * (idx === notes.length - 1 ? 1 : 0.82);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(peak, startAt + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
      gain.connect(filter);

      const mainOsc = ctx.createOscillator();
      mainOsc.type = 'sine';
      mainOsc.frequency.setValueAtTime(freq * 0.994, startAt);
      mainOsc.frequency.exponentialRampToValueAtTime(freq, startAt + 0.025);
      mainOsc.connect(gain);
      mainOsc.onended = () => {
        try {
          mainOsc.disconnect();
          gain.disconnect();
          if (idx === notes.length - 1) {
            filter.disconnect();
          }
        } catch {
          return;
        }
      };
      mainOsc.start(startAt);
      mainOsc.stop(startAt + duration + 0.05);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.22, startAt);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration * 0.65);
      overtoneGain.connect(gain);

      const overtoneOsc = ctx.createOscillator();
      overtoneOsc.type = 'triangle';
      overtoneOsc.frequency.setValueAtTime(freq * 2, startAt);
      overtoneOsc.connect(overtoneGain);
      overtoneOsc.onended = () => {
        try {
          overtoneOsc.disconnect();
          overtoneGain.disconnect();
        } catch {
          return;
        }
      };
      overtoneOsc.start(startAt);
      overtoneOsc.stop(startAt + duration * 0.68);
    });
  }

  dispose(): void {
    this.stopAudioElement(true);
    if (this.audioEl) {
      this.audioEl.onerror = null;
      this.audioEl.src = '';
      this.audioEl = null;
    }
    this.clearActiveSources();
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }
  }
}
