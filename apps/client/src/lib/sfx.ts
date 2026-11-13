// Dashboard sound effects. Every effect has a Web Audio synthesised placeholder, so the app
// works with zero audio files. If public/sfx/<name>.mp3 exists, that file is used instead.

export type SfxName =
  | 'join'
  | 'roundIntro'
  | 'questionAppear'
  | 'tick'
  | 'timesUp'
  | 'reveal'
  | 'correct'
  | 'wrong'
  | 'capture'
  | 'lineBonus'
  | 'winner'
  | 'solve';

export const SFX_NAMES: SfxName[] = ['join', 'roundIntro', 'questionAppear', 'tick', 'timesUp', 'reveal', 'correct', 'wrong', 'capture', 'lineBonus', 'winner', 'solve'];

type Synth = (ctx: AudioContext, out: AudioNode, t: number) => void;

function tone(ctx: AudioContext, out: AudioNode, t: number, freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.3, slideTo?: number) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(ctx: AudioContext, out: AudioNode, t: number, dur: number, from: number, to: number, gain = 0.25) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(out);
  src.start(t);
}

const N = (semitonesFromA4: number) => 440 * Math.pow(2, semitonesFromA4 / 12);
const C5 = N(3);
const E5 = N(7);
const G5 = N(10);
const C6 = N(15);

const SYNTHS: Record<SfxName, Synth> = {
  join: (c, o, t) => tone(c, o, t, 660, 0.14, 'sine', 0.25, 1180),
  roundIntro: (c, o, t) => {
    noise(c, o, t, 0.9, 300, 4000, 0.18);
    [C5, E5, G5].forEach((f, i) => tone(c, o, t + 0.25 + i * 0.05, f / 2, 0.9, 'sawtooth', 0.08));
    tone(c, o, t + 0.25, C6, 0.9, 'triangle', 0.12);
  },
  questionAppear: (c, o, t) => {
    noise(c, o, t, 0.35, 6000, 500, 0.12);
    tone(c, o, t + 0.25, 1320, 0.25, 'triangle', 0.15);
  },
  tick: (c, o, t) => tone(c, o, t, 1100, 0.05, 'square', 0.08),
  timesUp: (c, o, t) => {
    tone(c, o, t, 140, 0.7, 'sawtooth', 0.22);
    tone(c, o, t, 147, 0.7, 'sawtooth', 0.18);
  },
  reveal: (c, o, t) => {
    tone(c, o, t, 880, 0.3, 'triangle', 0.2);
    tone(c, o, t + 0.12, 1320, 0.5, 'triangle', 0.2);
  },
  correct: (c, o, t) => [C5, E5, G5, C6].forEach((f, i) => tone(c, o, t + i * 0.07, f, 0.28, 'triangle', 0.18)),
  wrong: (c, o, t) => {
    tone(c, o, t, 320, 0.4, 'sawtooth', 0.16, 150);
    tone(c, o, t + 0.05, 300, 0.4, 'square', 0.06, 140);
  },
  capture: (c, o, t) => {
    tone(c, o, t, 520, 0.12, 'sine', 0.28, 900);
    tone(c, o, t + 0.08, 1560, 0.3, 'triangle', 0.12);
  },
  lineBonus: (c, o, t) => {
    for (let r = 0; r < 3; r++) [C5, E5, G5, C6].forEach((f, i) => tone(c, o, t + r * 0.28 + i * 0.06, f * (1 + r * 0.5), 0.25, 'triangle', 0.14));
    noise(c, o, t, 1.2, 2000, 9000, 0.08);
  },
  winner: (c, o, t) => {
    const notes = [N(-2), C5, E5, G5, E5, G5, C6];
    const times = [0, 0.18, 0.36, 0.54, 0.8, 0.98, 1.2];
    notes.forEach((f, i) => {
      tone(c, o, t + times[i]!, f, i === notes.length - 1 ? 1.2 : 0.3, 'sawtooth', 0.12);
      tone(c, o, t + times[i]!, f * 2, i === notes.length - 1 ? 1.2 : 0.3, 'triangle', 0.08);
    });
    noise(c, o, t + 1.2, 1.4, 1000, 8000, 0.1);
  },
  solve: (c, o, t) => {
    tone(c, o, t, E5, 0.25, 'sine', 0.2);
    tone(c, o, t + 0.1, G5 * 2, 0.4, 'sine', 0.15);
  },
};

class SfxPlayer {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private files = new Map<SfxName, AudioBuffer>();
  private volume = 0.8;
  private muted = false;

  /** Must be called from a user gesture (the "enable sound" click). */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.connect(this.ctx.destination);
      this.applyVolume();
      void this.loadOverrides();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  private async loadOverrides(): Promise<void> {
    for (const name of SFX_NAMES) {
      try {
        const res = await fetch(`/sfx/${name}.mp3`);
        if (!res.ok || !res.headers.get('content-type')?.includes('audio')) continue;
        this.files.set(name, await this.ctx!.decodeAudioData(await res.arrayBuffer()));
      } catch {
        /* no override: keep the synth */
      }
    }
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = volume;
    this.muted = muted;
    this.applyVolume();
  }

  private applyVolume(): void {
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
  }

  play(name: SfxName): void {
    const ctx = this.ctx;
    if (!ctx || !this.out || this.muted || ctx.state !== 'running') return;
    const file = this.files.get(name);
    if (file) {
      const src = ctx.createBufferSource();
      src.buffer = file;
      src.connect(this.out);
      src.start();
      return;
    }
    SYNTHS[name](ctx, this.out, ctx.currentTime + 0.01);
  }
}

export const sfx = new SfxPlayer();
