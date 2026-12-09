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

export class BotanicalAmbientEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activePreset: AmbientSoundId = 'silent';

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

  playChime(volumePercent: number): void {
    if (volumePercent <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const gain = ctx.createGain();
    const vol = (Math.max(0, Math.min(100, volumePercent)) / 100) * 0.22;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, now);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 1.45);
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
