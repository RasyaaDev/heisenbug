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

const MAX_ELEMENT_VOLUME = 0.65;

export class BotanicalAmbientEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private audioEl: HTMLAudioElement | null = null;
  private fadeTimer: number | null = null;
  private activePreset: AmbientSoundId = 'silent';
  private targetVolume = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private clearFadeTimer() {
    if (this.fadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private clearActiveSources() {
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
      el.volume = Math.max(0, Math.min(1, startVol * ratio));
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
      el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * progress));
      if (step >= steps) {
        this.clearFadeTimer();
      }
    }, 30);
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
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.clearActiveSources();
    const source = ctx.createBufferSource();
    source.buffer = this.createNoiseBuffer(ctx, preset === 'cafe_jazz' ? 'brown' : 'pink');
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = preset === 'soft_piano' ? 760 : 540;

    source.connect(filter);
    filter.connect(this.masterGain);
    source.start();
    this.activeNodes.push(source, filter);

    const clamped = Math.max(0, Math.min(100, volumePercent)) / 100;
    this.masterGain.gain.setTargetAtTime(clamped * 0.35, ctx.currentTime, 0.08);
  }

  start(preset: AmbientSoundId, volumePercent: number): void {
    if (preset === 'silent') {
      this.stop();
      return;
    }

    const meta = AMBIENT_PRESETS.find((p) => p.id === preset);
    const clampedRatio = Math.max(0, Math.min(100, volumePercent)) / 100;
    this.targetVolume = clampedRatio * MAX_ELEMENT_VOLUME;

    if (typeof window === 'undefined' || typeof Audio === 'undefined' || !meta?.audioUrl) {
      this.activePreset = preset;
      this.startSynthesisFallback(preset, volumePercent);
      return;
    }

    this.clearActiveSources();
    this.clearFadeTimer();

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.loop = true;
      this.audioEl.preload = 'none';
      this.audioEl.onerror = () => {
        if (this.activePreset !== 'silent') {
          this.startSynthesisFallback(this.activePreset, Math.round((this.targetVolume / MAX_ELEMENT_VOLUME) * 100));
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

    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.rampAudioElementVolume(this.targetVolume);
        })
        .catch(() => {
          return;
        });
    } else {
      this.rampAudioElementVolume(this.targetVolume);
    }
  }

  setVolume(volumePercent: number): void {
    const clamped = Math.max(0, Math.min(100, volumePercent)) / 100;
    this.targetVolume = clamped * MAX_ELEMENT_VOLUME;

    if (this.audioEl && !this.audioEl.paused) {
      this.rampAudioElementVolume(this.targetVolume);
    }
    if (this.ctx && this.masterGain && this.activeNodes.length > 0) {
      this.masterGain.gain.setTargetAtTime(clamped * 0.35, this.ctx.currentTime, 0.08);
    }
  }

  stop(): void {
    this.activePreset = 'silent';
    this.stopAudioElement(false);
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    }
    this.clearActiveSources();
  }

  playChime(volumePercent: number, variant: ChimeVariant = 'gentle'): void {
    if (volumePercent <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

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
      mainOsc.frequency.setValueAtTime(freq, startAt);
      mainOsc.connect(gain);
      mainOsc.start(startAt);
      mainOsc.stop(startAt + duration + 0.05);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.22, startAt);
      overtoneGain.connect(gain);

      const overtoneOsc = ctx.createOscillator();
      overtoneOsc.type = 'triangle';
      overtoneOsc.frequency.setValueAtTime(freq * 2, startAt);
      overtoneOsc.connect(overtoneGain);
      overtoneOsc.start(startAt);
      overtoneOsc.stop(startAt + duration * 0.65);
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
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
