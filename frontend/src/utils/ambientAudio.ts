export type AmbientSoundId = 'lofi_rain' | 'forest' | 'cafe' | 'silent';

export interface AmbientPresetMeta {
  id: AmbientSoundId;
  title: string;
  shortTitle: string;
  subtitle: string;
  settingsSubtitle: string;
}

export const AMBIENT_PRESETS: readonly AmbientPresetMeta[] = [
  {
    id: 'lofi_rain',
    title: 'Lo-fi Hujan',
    shortTitle: 'Lo-fi Hujan',
    subtitle: 'Rintik hujan lembut + beat pelan',
    settingsSubtitle: 'Rintik lembut + beat',
  },
  {
    id: 'forest',
    title: 'Hutan Pagi',
    shortTitle: 'Hutan Pagi',
    subtitle: 'Angin pagi dan gemerisik dedaunan',
    settingsSubtitle: 'Angin & dedaunan',
  },
  {
    id: 'cafe',
    title: 'Kafe Tenang',
    shortTitle: 'Kafe Tenang',
    subtitle: 'Suasana kerja hangat di kejauhan',
    settingsSubtitle: 'Suasana kerja samar',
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

export class BotanicalAmbientEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activePreset: AmbientSoundId = 'silent';
  private lastTickAt = 0;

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

  start(preset: AmbientSoundId, volumePercent: number): void {
    if (preset === 'silent') {
      this.stop();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (this.activePreset !== preset || this.activeNodes.length === 0) {
      this.clearActiveSources();
      this.activePreset = preset;

      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(ctx, preset === 'cafe' ? 'brown' : 'pink');
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      if (preset === 'lofi_rain') {
        filter.type = 'lowpass';
        filter.frequency.value = 1150;
      } else if (preset === 'forest') {
        filter.type = 'bandpass';
        filter.frequency.value = 680;
        filter.Q.value = 0.7;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 460;
      }

      source.connect(filter);
      filter.connect(this.masterGain);
      source.start();
      this.activeNodes.push(source, filter);

      if (preset === 'lofi_rain') {
        const chordGain = ctx.createGain();
        chordGain.gain.value = 0.045;
        chordGain.connect(this.masterGain);
        this.activeNodes.push(chordGain);

        for (const freq of [220, 261.63, 329.63]) {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;
          osc.connect(chordGain);
          osc.start();
          this.activeNodes.push(osc);
        }
      }
    }

    this.setVolume(volumePercent);
  }

  setVolume(volumePercent: number): void {
    if (!this.ctx || !this.masterGain) return;
    const clamped = Math.max(0, Math.min(100, volumePercent)) / 100;
    this.masterGain.gain.setTargetAtTime(clamped * 0.45, this.ctx.currentTime, 0.08);
  }

  stop(): void {
    this.activePreset = 'silent';
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    }
    this.clearActiveSources();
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
    const ctx = this.ensureContext();
    if (!ctx) return;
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

    const ctx = this.ensureContext();
    if (!ctx) return;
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
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.004;
    this.playTone(ctx, 523.25, now, 0.14, 0.08);
    this.playTone(ctx, 783.99, now + 0.055, 0.22, 0.095);
  }

  playWheelThud(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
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

  playChime(volumePercent: number): void {
    this.playCue('phase', volumePercent);
  }

  dispose(): void {
    this.clearActiveSources();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
