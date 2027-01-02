// Six little tunes, one per arena. Each is a loop of four bars with layers that join in as the rally gets longer. Two more belong to
// My player and the Tour, and three short melodies end a match or a run and leave it quiet.
// There is never more than one at a time: the old one fades out, then the new one begins.
import type { ArenaName } from '../render/arenas.ts';
import { Voices } from './voices.ts';

/** 16 steps per bar. Drums: x hit, o soft. Bass, arp: digits pick chord notes (0 the root, 3 the root an octave up). Tune: 1-7 notes of the scale, a-g an octave higher, - holds. */
interface Style {
  bpm: number;
  swing: number;
  root: number;
  minor?: boolean;
  /** Semitones above the root, one chord per bar. */
  chords: number[][];
  kick: string;
  snare: string;
  hat: string;
  extra: string;
  extraIs: 'shaker' | 'clap' | 'tom' | 'cow';
  bass: string;
  arp: string;
  tune: string[];
  voice: { chord: Voice; arp: Voice; tune: Voice; bass: Voice };
  stab: string;
  /** Every layer plays from the beginning, however little is going on. */
  full?: true;
  /** How loud all of it is, 1 unless said otherwise. */
  loud?: number;
  /** Plays once and ends. */
  once?: true;
  /** More voices beside the tune, written like it. up: semitones. */
  lines?: { voice: Voice; v: number; up?: number; bars: string[] }[];
}
export type TuneName = ArenaName | 'me' | 'tour' | 'won' | 'lost' | 'run';
type Voice = 'pluck' | 'mallet' | 'whistle' | 'steel' | 'brass' | 'organ' | 'synth' | 'bass' | 'sub';
const MAJOR = [0, 2, 4, 5, 7, 9, 11],
  MINOR = [0, 2, 3, 5, 7, 8, 10];

export const STYLES: Record<TuneName, Style> = {
  hall: {
    bpm: 114,
    swing: 0.16,
    root: 48,
    chords: [
      [0, 4, 7],
      [9, 12, 16],
      [5, 9, 12],
      [7, 11, 14],
    ],
    kick: 'x.......x.......',
    snare: '....o.......o...',
    hat: 'x.o.x.o.x.o.x.o.',
    extra: '..x...x...x...x.',
    extraIs: 'shaker',
    bass: '0...2...0...2...',
    stab: '....x..x....x..x',
    arp: '0.2.3.2.1.2.3.2.',
    tune: ['3.5.a-.5.6.53...', '1.3.6-.3.5.31...', '4.6.a-.a.g.6.5..', '5.7.b-.7.a.75...'],
    voice: { chord: 'pluck', arp: 'pluck', tune: 'whistle', bass: 'bass' },
  },
  forest: {
    bpm: 108,
    swing: 0.1,
    root: 43,
    chords: [
      [0, 4, 7],
      [9, 12, 16],
      [5, 9, 12],
      [7, 11, 14],
    ],
    kick: 'x.....x...x.....',
    snare: '........o.......',
    hat: 'o..o..o.o..o..o.',
    extra: 'x..x..x...x.x...',
    extraIs: 'tom',
    bass: '0.....0...2.....',
    stab: 'x...............',
    arp: '0.2.4.2.3.2.4.1.',
    tune: ['5--.3.5.6--.5...', '6--.5.3.a--.6...', 'a--.g.6.5--.6...', '5--.6.5.2-----..'],
    voice: { chord: 'organ', arp: 'mallet', tune: 'whistle', bass: 'bass' },
  },
  disco: {
    bpm: 120,
    swing: 0,
    root: 45,
    minor: true,
    chords: [
      [0, 3, 7],
      [8, 12, 15],
      [10, 14, 17],
      [7, 10, 14],
    ],
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    extra: '....x..x....x.x.',
    extraIs: 'clap',
    bass: '0.3.0.3.0.3.0.32',
    stab: '..x..x....x..x..',
    arp: '0123432101234321',
    tune: ['a-..5.a.c-..b.a.', 'a-..6.a.c-..b.a.', 'b-..g.b.d-..c.b.', '5-..7.b.7-..5...'],
    voice: { chord: 'synth', arp: 'synth', tune: 'synth', bass: 'sub' },
  },
  beach: {
    bpm: 100,
    swing: 0.12,
    root: 41,
    chords: [
      [0, 4, 7],
      [5, 9, 12],
      [7, 11, 14],
      [5, 9, 12],
    ],
    kick: '........x.......',
    snare: '........o.....o.',
    hat: 'x.o.x.o.x.o.x.oo',
    extra: 'x.xxx.xxx.xxx.xx',
    extraIs: 'shaker',
    bass: '0..0..2...1.0...',
    stab: '....x.......x...',
    arp: '..2...3...2...4.',
    tune: ['5.5.3.5.a-.5....', '6.6.4.6.a-.6....', '7.7.5.7.b-.a.7..', '6-.5-.4.3---....'],
    voice: { chord: 'organ', arp: 'steel', tune: 'steel', bass: 'bass' },
  },
  champs: {
    bpm: 126,
    swing: 0,
    root: 38,
    minor: true,
    chords: [
      [0, 3, 7],
      [8, 12, 15],
      [3, 7, 10],
      [10, 14, 17],
    ],
    kick: 'x..x..x.x..x..x.',
    snare: '....x.......x..o',
    hat: 'x.x.x.x.x.x.x.xx',
    extra: '....x.......x...',
    extraIs: 'clap',
    bass: '0.00.0.00.00.0.2',
    stab: 'x..x..x.....x...',
    arp: '0.2.3.4.3.2.3.4.',
    tune: ['5-.5.a--c--b.a..', 'a-.a.6--a--g.6..', '3-.5.g--c--b.g..', '7-.b.d--b--a.7..'],
    voice: { chord: 'brass', arp: 'synth', tune: 'brass', bass: 'sub' },
  },
  orbit: {
    bpm: 122,
    swing: 0,
    root: 43,
    chords: [
      [0, 4, 7],
      [4, 7, 11],
      [5, 9, 12],
      [7, 11, 14],
    ],
    kick: 'x...x...x...x.x.',
    snare: '....x.......x...',
    hat: '..o.x.o...o.x.o.',
    extra: 'x..x..x...x..x..',
    extraIs: 'shaker',
    bass: '0..0..0.3..0..2.',
    stab: 'x.....x.........',
    arp: '0.3.2.4.3.5.4.2.',
    tune: ['5-..a-..g-..c-..', 'b-..g-..e-..5-..', 'a-..c-..f-..e-..', 'd---b---g---7-..'],
    voice: { chord: 'organ', arp: 'mallet', tune: 'synth', bass: 'sub' },
  },
  // At home in front of the mirror: unhurried, a soft shuffle.
  me: {
    loud: 0.72,
    bpm: 92,
    swing: 0.22,
    root: 53,
    full: true,
    chords: [
      [0, 4, 7],
      [4, 7, 11],
      [5, 9, 12],
      [7, 11, 14],
      [9, 12, 16],
      [4, 7, 11],
      [2, 5, 9],
      [7, 11, 14],
    ],
    kick: 'o.........o.....',
    snare: '',
    hat: '....o.......o..o',
    extra: '..o...o...o...o.',
    extraIs: 'shaker',
    bass: '0.....0...2.....',
    stab: '..x...x.......x.',
    arp: '0...2...3...2...',
    tune: [
      '5---3...5.6.5...',
      '7---5...3.......',
      '6---5...4.3.4...',
      '5---2...........',
      'c---a...6.a.c...',
      '7---5...7.a.7...',
      '6---4...2.4.6...',
      '5-------..5.6.7.',
    ],
    voice: { chord: 'pluck', arp: 'mallet', tune: 'mallet', bass: 'bass' },
  },
  // Bags packed and off to the next town: a train on its rails and somebody whistling.
  tour: {
    bpm: 120,
    swing: 0.12,
    root: 50,
    full: true,
    chords: [
      [0, 4, 7],
      [0, 4, 7],
      [5, 9, 12],
      [0, 4, 7],
      [9, 12, 16],
      [5, 9, 12],
      [7, 11, 14],
      [7, 11, 14],
    ],
    kick: 'o.......o.......',
    snare: '....o.......o.oo',
    hat: 'o.ooo.ooo.ooo.oo',
    extra: '',
    extraIs: 'shaker',
    bass: '0...2...0...2...',
    stab: '....x.......x...',
    arp: '0.2.3.2.4.2.3.2.',
    tune: [
      '1.3.5---5.6.5.3.',
      '1.3.5---3-------',
      '4.6.a---a.b.a.6.',
      '5---3---1-------',
      '6.a.c---c.b.a.6.',
      '4.6.a---6-------',
      '5.7.b---d.c.b.7.',
      '5-------........',
    ],
    voice: { chord: 'pluck', arp: 'pluck', tune: 'whistle', bass: 'bass' },
  },
  // In C like the bells of stars, goals and levels, which ring at the same time.
  won: {
    loud: 1.15,
    bpm: 140,
    swing: 0,
    root: 48,
    full: true,
    once: true,
    chords: [
      [0, 4, 7],
      [7, 11, 14],
      [0, 4, 7],
    ],
    kick: 'x.......x.......',
    snare: '....o.....o.o...',
    hat: 'x...x...x...x...',
    extra: '',
    extraIs: 'clap',
    bass: '0...0...0...0...',
    stab: 'x.....x.........',
    arp: '',
    tune: ['3..3.5..a---5...', 'b..a.b..d---....', 'c.c.d.c.e-------'],
    lines: [
      { voice: 'brass', v: 0.05, up: -12, bars: ['1..1.3..5---3...', '7..6.7..b---....', 'a.a.b.a.c-------'] },
      { voice: 'steel', v: 0.055, bars: ['3..3.5..a---5...', 'b..a.b..d---....', 'c.c.d.c.e-------'] },
    ],
    voice: { chord: 'pluck', arp: 'pluck', tune: 'brass', bass: 'bass' },
  },
  // Begins a little sad and ends with the head up.
  lost: {
    bpm: 108,
    swing: 0,
    root: 48,
    full: true,
    once: true,
    chords: [
      [9, 12, 16],
      [5, 9, 12],
      [0, 4, 7],
    ],
    kick: '',
    snare: '',
    hat: '',
    extra: '',
    extraIs: 'shaker',
    bass: '0.......2.......',
    stab: 'x...............',
    arp: '0...2...4...2...',
    tune: ['c---b-a-6-------', '6---a---b-------', 'a---5---c-------'],
    voice: { chord: 'organ', arp: 'pluck', tune: 'mallet', bass: 'bass' },
  },
  // Winds down, and then looks up once more: it stops on a chord that wants to go on.
  run: {
    bpm: 124,
    swing: 0.1,
    root: 48,
    full: true,
    once: true,
    chords: [
      [0, 4, 7],
      [5, 9, 12],
      [7, 11, 14],
    ],
    kick: 'o...............',
    snare: '',
    hat: '',
    extra: 'o...o...o...o...',
    extraIs: 'shaker',
    bass: '0.......0.......',
    stab: 'x...............',
    arp: '',
    tune: ['e.c.a.5.e.c.a.5.', '4---3---2---1---', '5.7.b.d.e-------'],
    lines: [{ voice: 'pluck', v: 0.05, bars: ['5...3...5...3...', '6-------4-------', '2...5...7.......'] }],
    voice: { chord: 'pluck', arp: 'pluck', tune: 'steel', bass: 'bass' },
  },
};
/** Seconds in which the old tune fades out. The next one begins after that. */
export const FADE = 0.4;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** From which level on each layer plays. */
const JOIN = { chord: 0, bass: 0.12, hat: 0.24, extra: 0.4, kick: 0.32, snare: 0.44, arp: 0.6, tune: 0.0 } as const;

export class Music {
  private c: AudioContext;
  private out: AudioNode;
  private noise: AudioBuffer;
  private voices: Voices;
  private style: Style | null = null;
  private name: TuneName | null = null;
  /** What the notes of this tune go through, and those of earlier ones that are still fading. */
  private bus: GainNode | null = null;
  private old: { g: GainNode; till: number }[] = [];
  private step = 0;
  private at = 0;
  private start = 0;
  /** 0..1: how much is going on. */
  level = 0.3;
  private now = 0.3;
  /** The tune itself only in menus and in long rallies, or it would get on your nerves. */
  tune = true;
  /** Music is off in the settings: time goes on, but no notes are made. */
  silent = false;

  constructor(c: AudioContext, out: AudioNode, noise: AudioBuffer, voices = new Voices()) {
    this.c = c;
    this.out = out;
    this.noise = noise;
    this.voices = voices;
  }
  /** Only a change does something, so it can be said as often as one likes. null: quiet. */
  play(name: TuneName | null) {
    if (this.name === name) return;
    const t = this.c.currentTime;
    if (this.bus) {
      this.bus.gain.setValueAtTime(this.style?.loud ?? 1, t);
      this.bus.gain.linearRampToValueAtTime(0, t + FADE);
      this.old.push({ g: this.bus, till: t + FADE });
      this.bus = null;
    }
    this.name = name;
    this.style = name && STYLES[name];
    if (!name) return;
    this.bus = this.c.createGain();
    this.bus.gain.value = STYLES[name].loud ?? 1;
    this.bus.connect(this.out);
    this.step = 0;
    this.at = this.start = Math.max(t + 0.12, (this.old.at(-1)?.till ?? 0) + 0.08);
  }
  /** What plays now, or has played last and ended. */
  get playing() {
    return this.name;
  }
  /** A melody that is played once has come to its end. */
  get ended() {
    return !!this.name && !this.style;
  }
  get bpm() {
    return this.style?.bpm ?? 114;
  }
  /** Where the music is, in beats; null when it does not play. */
  get beat(): number | null {
    return this.style ? Math.max(0, ((this.c.currentTime - this.start) * this.style.bpm) / 60) : null;
  }

  /** Call often: plans the notes of the next moments. */
  update(dt: number) {
    const s = this.style;
    while (this.old.length && this.old[0]!.till + 0.05 < this.c.currentTime) this.old.shift()!.g.disconnect();
    if (!s) return;
    this.now += (this.level - this.now) * Math.min(1, dt * 1.6);
    const len = 15 / s.bpm;
    const last = s.once ? s.chords.length * 16 : Infinity;
    if (this.step >= last) {
      // The name stays, so that it does not begin again. Its last notes ring out.
      if (this.at + 1 < this.c.currentTime) this.style = null;
      return;
    }
    if (this.at < this.c.currentTime - 0.3) {
      const skip = Math.ceil((this.c.currentTime - this.at) / len);
      this.step += skip;
      this.at += skip * len;
    }
    while (this.step < last && this.at < this.c.currentTime + 0.16) {
      if (!this.silent) this.plan(s, this.step, this.at + (this.step % 2 ? s.swing * len : 0), len);
      this.step++;
      this.at += len;
    }
  }
  private vol(k: keyof typeof JOIN) {
    if (this.style?.full) return 1;
    const j = JOIN[k];
    return Math.min(1, Math.max(0, (this.now - j) / 0.12 + (j === 0 ? 1 : 0)));
  }

  private plan(s: Style, n: number, t: number, len: number) {
    const i = n % 16,
      bar = Math.floor(n / 16) % s.chords.length,
      chord = s.chords[bar]!,
      at = (p: string) => p[i] ?? '.',
      note = (d: number) => chord[d % 3]! + 12 * Math.floor(d / 3);
    const d = (p: string, k: keyof typeof JOIN, f: (v: number) => void) => {
      const c = at(p),
        v = this.vol(k);
      if (c !== '.' && v > 0.02) f(v * (c === 'o' ? 0.5 : 1));
    };
    d(s.kick, 'kick', v => this.kick(t, v));
    d(s.snare, 'snare', v => this.snare(t, v));
    d(s.hat, 'hat', v => this.hiss(t, 0.04, 8000, v * 0.11));
    d(s.extra, 'extra', v =>
      s.extraIs === 'shaker'
        ? this.hiss(t, 0.05, 5500, v * 0.07)
        : s.extraIs === 'clap'
          ? this.clap(t, v * 0.5)
          : this.tom(t, v, i % 6 ? 150 : 110),
    );
    const b = at(s.bass),
      vb = this.vol('bass');
    if (b !== '.' && vb > 0.02) this.voice(s.voice.bass, s.root - 12 + note(Number(b)), t, len * 1.8, 0.34 * vb);
    if (at(s.stab) !== '.')
      for (const x of chord)
        this.voice(
          s.voice.chord,
          s.root + (s.voice.chord === 'organ' ? 24 : 12) + x,
          t,
          s.voice.chord === 'organ' ? len * (s.stab[0] === 'x' ? 14 : 1.4) : len * 2.2,
          s.voice.chord === 'organ' ? 0.035 : 0.06,
        );
    const a = at(s.arp),
      va = this.vol('arp');
    if (a !== '.' && va > 0.02) this.voice(s.voice.arp, s.root + 12 + note(Number(a)), t, len * 1.6, 0.075 * va);
    if (this.tune || s.full || this.now > 0.82) this.sing(s, s.voice.tune, s.tune[bar]!, i, t, len, 0.085);
    for (const l of s.lines ?? []) this.sing(s, l.voice, l.bars[bar]!, i, t, len, l.v, l.up);
  }
  private sing(s: Style, by: Voice, m: string, i: number, t: number, len: number, v: number, shift = 0) {
    const c = m[i]!;
    if (c === '.' || c === '-') return;
    let hold = 1;
    while (m[i + hold] === '-') hold++;
    const up = c >= 'a' && c <= 'g',
      k = up ? c.charCodeAt(0) - 97 : Number(c) - 1;
    this.voice(by, s.root + 24 + shift + (s.minor ? MINOR : MAJOR)[k]! + (up ? 12 : 0), t, len * (hold + 0.7), v);
  }

  // ---- instruments -------------------------------------------------------------------------------------------------

  private env(t: number, a: number, d: number, v: number) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    this.voices.add(this.c.currentTime, g, v, t + a + d, [this.bus ?? this.out]);
    return g;
  }
  private osc(type: OscillatorType, f: number, t: number, end: number, to: AudioNode, detune = 0) {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = detune;
    o.connect(to);
    o.start(t);
    o.stop(end);
    return o;
  }
  private low(f0: number, f1: number, t: number, d: number, to: AudioNode, q = 1) {
    const l = this.c.createBiquadFilter();
    l.type = 'lowpass';
    l.Q.value = q;
    l.frequency.setValueAtTime(f0, t);
    l.frequency.exponentialRampToValueAtTime(f1, t + d);
    l.connect(to);
    return l;
  }
  private voice(k: Voice, n: number, t: number, d: number, v: number) {
    const f = hz(n);
    switch (k) {
      case 'pluck': {
        const g = this.env(t, 0.003, 0.26, v * 1.5),
          l = this.low(3200, 500, t, 0.2, g);
        this.osc('triangle', f, t, t + 0.3, l);
        this.osc('sawtooth', f, t, t + 0.3, this.quiet(l, 0.18));
        break;
      }
      case 'mallet': {
        const g = this.env(t, 0.002, 0.34, v * 1.7);
        this.osc('sine', f, t, t + 0.4, g);
        this.osc('sine', f * 3.93, t, t + 0.07, this.quiet(g, 0.35));
        break;
      }
      case 'whistle': {
        const g = this.env(t, 0.03, d, v * 0.9),
          o = this.osc('sine', f * 2, t, t + d + 0.1, g),
          w = this.c.createOscillator(),
          wg = this.c.createGain();
        w.frequency.value = 5.5;
        wg.gain.value = f * 0.014;
        w.connect(wg).connect(o.frequency);
        w.start(t + 0.08);
        w.stop(t + d + 0.1);
        break;
      }
      case 'steel': {
        const g = this.env(t, 0.003, 0.42, v * 1.3);
        this.osc('sine', f * 2, t, t + 0.5, g);
        this.osc('sine', f * 4.02, t, t + 0.25, this.quiet(g, 0.42));
        this.osc('triangle', f * 2, t, t + 0.5, this.quiet(g, 0.3), 9);
        break;
      }
      case 'brass': {
        const g = this.env(t, 0.025, d, v * 0.85),
          l = this.low(700, 2600, t, 0.07, g, 2);
        this.osc('sawtooth', f, t, t + d + 0.1, l, -6);
        this.osc('sawtooth', f, t, t + d + 0.1, l, 7);
        break;
      }
      case 'organ': {
        const g = this.env(t, 0.02, d, v);
        this.osc('sine', f, t, t + d + 0.1, g);
        this.osc('sine', f * 2, t, t + d + 0.1, this.quiet(g, 0.5));
        this.osc('triangle', f, t, t + d + 0.1, this.quiet(g, 0.4), 5);
        break;
      }
      case 'synth': {
        const g = this.env(t, 0.004, Math.min(d, 0.3), v),
          l = this.low(3600, 700, t, 0.18, g, 4);
        this.osc('square', f, t, t + 0.4, l, -5);
        this.osc('sawtooth', f, t, t + 0.4, this.quiet(l, 0.6), 6);
        break;
      }
      case 'bass': {
        const g = this.env(t, 0.006, Math.min(0.4, d + 0.1), v);
        this.osc('triangle', f, t, t + 0.55, g);
        this.osc('sine', f, t, t + 0.55, this.quiet(g, 0.6));
        break;
      }
      case 'sub': {
        const g = this.env(t, 0.004, 0.22, v * 0.9),
          l = this.low(900, 220, t, 0.16, g, 5);
        this.osc('sawtooth', f, t, t + 0.3, l);
        this.osc('square', f, t, t + 0.3, this.quiet(l, 0.4));
        break;
      }
    }
  }
  private quiet(to: AudioNode, v: number) {
    const g = this.c.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  }
  private kick(t: number, v: number) {
    const o = this.osc('sine', 130, t, t + 0.2, this.env(t, 0.002, 0.17, v * 0.5));
    o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
  }
  private tom(t: number, v: number, f: number) {
    const o = this.osc('sine', f * 1.5, t, t + 0.25, this.env(t, 0.002, 0.2, v * 0.26));
    o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
  }
  private hiss(t: number, d: number, f: number, v: number, type: BiquadFilterType = 'highpass', q = 0.7) {
    const s = this.c.createBufferSource(),
      b = this.c.createBiquadFilter();
    s.buffer = this.noise;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    s.connect(b).connect(this.env(t, 0.001, d, v));
    s.start(t, Math.random());
    s.stop(t + d + 0.05);
  }
  private snare(t: number, v: number) {
    this.hiss(t, 0.13, 1800, v * 0.17, 'highpass');
    this.osc('triangle', 190, t, t + 0.09, this.env(t, 0.001, 0.07, v * 0.14));
  }
  private clap(t: number, v: number) {
    for (const d of [0, 0.011, 0.023]) this.hiss(t + d, d > 0.02 ? 0.11 : 0.015, 1500, v * 0.3, 'bandpass', 1.2);
  }
}
