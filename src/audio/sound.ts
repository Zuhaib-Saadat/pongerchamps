// Every sound of the game, made on the spot. It listens to the same match events as the graphics.
import { clamp, lerp } from '../core/math.ts';
import type { Side } from '../core/constants.ts';
import type { GameEvent, Match } from '../core/match.ts';
import type { RunEvent } from '../core/run.ts';
import { isStyle, smashes } from '../core/shots.ts';
import type { ArenaName } from '../render/arenas.ts';
import type { PetId } from '../render/pets.ts';
import { Music } from './music.ts';
import type { Scene } from './scene.ts';
import { Voices } from './voices.ts';

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

export class Sound {
  music: Music | null = null;
  private c: AudioContext | null = null;
  private fx!: GainNode;
  private tunes!: GainNode;
  private room!: ConvolverNode;
  private noise!: AudioBuffer;
  private claps!: AudioBuffer;
  private live = new Voices();
  private vol = { fx: 0.8, music: 0.5 };
  private wantTune: ArenaName | null = null;
  private windup: { o: OscillatorNode; g: GainNode } | null = null;
  private streak = 0;
  /** Which side is the listener's. */
  you: Side | null = 0;

  /** From a tap: browsers keep quiet until then. */
  start() {
    if (this.c) return this.wake();
    if (!this.listens) {
      this.listens = true;
      addEventListener('pointerup', () => this.wake());
    }
    const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!A) return;
    try {
      this.c = new A({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    const c = this.c,
      master = c.createDynamicsCompressor();
    master.threshold.value = -14;
    master.ratio.value = 5;
    master.attack.value = 0.002;
    master.release.value = 0.16;
    // A net under the loudest moments: bends peaks over instead of cutting them off.
    const pre = c.createGain(),
      soft = c.createWaveShaper(),
      bend = new Float32Array(1025);
    pre.gain.value = 0.66;
    for (let i = 0; i < bend.length; i++) {
      const x = (i / 512 - 1) / 0.66,
        a = Math.abs(x);
      bend[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22));
    }
    soft.curve = bend;
    master.connect(pre).connect(soft).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.fx = c.createGain();
    this.fx.connect(master);
    this.tunes = c.createGain();
    this.tunes.connect(master);
    // A small hall: a second of fading noise.
    const len = Math.floor(c.sampleRate * 0.9),
      ir = c.createBuffer(2, len, c.sampleRate);
    for (const ch of [0, 1]) {
      const x = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
    }
    this.room = c.createConvolver();
    this.room.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.16;
    this.room.connect(wet).connect(this.fx);
    this.claps = applause(c);
    this.live = new Voices();
    this.windup = null;
    this.music = new Music(c, this.tunes, this.noise, this.live);
    this.volumes(this.vol.fx, this.vol.music);
    void c.resume();
  }
  volumes(fx: number, music: number) {
    this.vol = { fx, music };
    if (!this.c) return;
    if (this.music) this.music.silent = !music;
    const t = this.c.currentTime;
    this.fx.gain.setTargetAtTime(fx * 0.95, t, 0.03);
    this.tunes.gain.setTargetAtTime(music * 0.62, t, 0.05);
  }
  /** The tune of the arena on the court. It plays as soon as the screen is one where that belongs. */
  arena(name: ArenaName) {
    this.wantTune = name;
  }
  private scene(s: Scene) {
    const m = this.music!,
      was = m.playing;
    // Everybody is back in the lobby: the melody of the match is heard to its end first.
    if (s === 'lobby' && (was === 'won' || was === 'lost') && !m.ended) return;
    m.play(s === 'arena' || s === 'lobby' ? this.wantTune : s);
  }
  sleep(on: boolean) {
    this.asleep = on;
    if (!this.c) return;
    if (on) void this.c.suspend();
    else this.wake();
  }
  private asleep = false;
  private listens = false;
  /** Since when a tap has asked for sound in vain, and since when the clock of the sound has stood still. In milliseconds, 0: all is well. */
  private asked = 0;
  private stuck = 0;
  private clock = -1;
  private looked = 0;
  /** A call or another app may have taken the sound away. */
  private wake() {
    const c = this.c;
    if (!c || this.asleep || c.state === 'running') return;
    this.asked ||= performance.now();
    if (c.state !== 'closed') void c.resume().catch(() => {});
  }
  /** Once a second: does it still sound? If asking again does not help, everything is set up anew. */
  private guard() {
    const c = this.c!,
      t = performance.now();
    if (this.asleep || t - this.looked < 1000) return;
    this.looked = t;
    if (c.state === 'running') {
      this.asked = 0;
      if (c.currentTime > this.clock) this.stuck = 0;
      else this.stuck ||= t;
      this.clock = c.currentTime;
    } else if (c.state !== 'closed') void c.resume().catch(() => {});
    if ((this.asked && t - this.asked > 2500) || (this.stuck && t - this.stuck > 2500)) {
      this.asked = this.stuck = 0;
      this.clock = -1;
      this.c = null;
      this.music = null;
      void c.close().catch(() => {});
      this.start();
    }
  }
  get beat() {
    return this.c?.state === 'running' ? (this.music?.beat ?? null) : null;
  }
  update(dt: number, level: number, tune: boolean, scene: Scene) {
    if (!this.c) return;
    this.guard();
    const m = this.music;
    if (!m) return;
    this.live.sweep(this.c.currentTime);
    m.level = level;
    m.tune = tune;
    this.scene(scene);
    m.update(dt);
  }

  // ---- building blocks ---------------------------------------------------------------------------------------------

  private out(v: number, a: number, d: number, pan = 0, wet = false, at = 0) {
    const c = this.c!,
      t = c.currentTime + at,
      g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    let end: AudioNode = g;
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = clamp(pan, -0.8, 0.8);
      g.connect(p);
      end = p;
    }
    this.live.add(c.currentTime, g, v, t + a + d, wet ? [this.fx, this.room] : [this.fx], end);
    return g;
  }
  private tone(
    type: OscillatorType,
    f0: number,
    f1: number,
    d: number,
    v: number,
    o: { a?: number; pan?: number; wet?: boolean; at?: number; low?: number } = {},
  ) {
    if (!this.c || !this.vol.fx) return;
    const t = this.c.currentTime + (o.at ?? 0),
      x = this.c.createOscillator(),
      g = this.out(v, o.a ?? 0.001, d, o.pan, o.wet, o.at);
    x.type = type;
    x.frequency.setValueAtTime(f0, t);
    x.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
    if (o.low) {
      const l = this.c.createBiquadFilter();
      l.type = 'lowpass';
      l.frequency.value = o.low;
      x.connect(l).connect(g);
    } else x.connect(g);
    x.start(t);
    x.stop(t + d + 0.06);
  }
  private hiss(
    type: BiquadFilterType,
    f0: number,
    f1: number,
    q: number,
    d: number,
    v: number,
    o: { a?: number; pan?: number; wet?: boolean; at?: number } = {},
  ) {
    if (!this.c || !this.vol.fx) return;
    const t = this.c.currentTime + (o.at ?? 0),
      s = this.c.createBufferSource(),
      b = this.c.createBiquadFilter();
    s.buffer = this.noise;
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + d);
    s.connect(b).connect(this.out(v, o.a ?? 0.001, d, o.pan, o.wet, o.at));
    s.start(t, Math.random() * 1.5);
    s.stop(t + d + 0.08);
  }
  /** Wood struck by a ball: two short clear tones and the click of the contact. Small speakers mostly play the upper one. */
  private knock(f: number, d: number, v: number, pan: number, click = 0.5) {
    this.tone('sine', f, f * 0.56, d, 0.66 * v, { pan, wet: true });
    this.tone('sine', f * 2.24, f * 1.95, d * 0.62, 0.3 * v, { pan, wet: true });
    this.hiss('bandpass', 2100, 1500, 1.2, 0.02, click * v, { pan });
  }
  private bell(n: number, v: number, at = 0, d = 0.34) {
    const f = 523.25 * 2 ** (n / 12);
    this.tone('sine', f, f, d, v, { at, wet: true });
    this.tone('sine', f * 2.01, f * 2.01, d * 0.6, v * 0.45, { at });
    this.tone('triangle', f, f, 0.05, v * 0.6, { at });
  }
  /** Many voices on one vowel, gliding from one pitch to another. */
  private voices(f0: number, f1: number, d: number, v: number, vowel: [number, number], n = 9) {
    if (!this.c || !this.vol.fx) return;
    const c = this.c,
      t = c.currentTime,
      g = this.out(v, 0.09, d, 0, true),
      a = c.createBiquadFilter(),
      b = c.createBiquadFilter();
    a.type = b.type = 'bandpass';
    a.frequency.value = vowel[0];
    b.frequency.value = vowel[1];
    a.Q.value = 3;
    b.Q.value = 4;
    a.connect(g);
    b.connect(g);
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(),
        k = 0.82 + Math.random() * 0.5,
        late = Math.random() * 0.09;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * k, t);
      o.frequency.linearRampToValueAtTime(f1 * k * (0.96 + Math.random() * 0.08), t + d * 0.7);
      const s = c.createGain();
      s.gain.value = 1 / n;
      o.connect(s);
      s.connect(a);
      s.connect(b);
      o.start(t + late);
      o.stop(t + d + 0.15);
    }
  }

  // ---- the audience ------------------------------------------------------------------------------------------------

  cheer(k: number) {
    if (!this.c) return;
    this.hiss('bandpass', 900, 1500, 0.5, 0.7 + 1.0 * k, 0.1 + 0.16 * k, { a: 0.12, wet: true });
    this.voices(300, 360, 0.55 + 0.6 * k, 0.1 + 0.2 * k, [760, 1250], 11);
    const s = this.c.createBufferSource(),
      g = this.c.createGain(),
      t = this.c.currentTime + 0.1;
    s.buffer = this.claps;
    s.playbackRate.value = 0.94 + Math.random() * 0.12;
    g.gain.setValueAtTime(0.1 + 0.3 * k, t);
    g.gain.setTargetAtTime(0, t + 0.35 + 1.1 * k, 0.28 + 0.3 * k);
    s.connect(g);
    this.live.add(this.c.currentTime, g, 0.1 + 0.3 * k, t + 2.4, [this.fx]);
    s.start(t, Math.random() * 0.4);
    s.stop(t + 2.4);
  }
  aww() {
    this.voices(300, 205, 0.8, 0.62, [560, 900], 10);
  }
  ooh(k: number) {
    this.voices(250 + 60 * k, 330 + 110 * k, 0.6, 0.26 + 0.4 * k, [460, 860], 9);
  }

  // ---- the match ---------------------------------------------------------------------------------------------------

  on(e: GameEvent, m: Match) {
    if (!this.c) return;
    const yours = (s: Side) => this.you === null || s === this.you;
    switch (e.type) {
      case 'hit': {
        const near = yours(e.side),
          v = near ? 1 : 0.62,
          pan = e.x * 0.45,
          dull = near ? 1 : 0.82;
        this.wind(false);
        const weak = e.grade === 'early' || e.grade === 'late';
        switch (e.shot) {
          case 'smash':
            this.hiss('bandpass', 1900 * dull, 800, 0.6, 0.14, 1.15 * v, { pan, wet: true });
            this.tone('square', 420, 95, 0.15, 0.6 * v, { wet: true, low: 2600 });
            this.tone('sine', 230, 52, 0.18, 0.7 * v, { wet: true });
            this.knock(620, 0.05, 0.7 * v, pan, 0.6);
            this.hiss('highpass', 3000, 5000, 0.7, 0.18, 0.16 * v, { a: 0.02, pan });
            break;
          // The jump smash: the same blow, harder, and a gong far above it.
          case 'jump':
            this.hiss('bandpass', 2100 * dull, 700, 0.6, 0.17, 1.25 * v, { pan, wet: true });
            this.tone('square', 460, 90, 0.18, 0.62 * v, { wet: true, low: 2800 });
            this.tone('sine', 240, 48, 0.22, 0.75 * v, { wet: true });
            this.knock(680, 0.055, 0.8 * v, pan, 0.7);
            this.hiss('highpass', 3000, 5600, 0.7, 0.24, 0.2 * v, { a: 0.02, pan });
            if (!weak) [7, 12, 19].forEach((n, i) => this.bell(n, 0.12 * v, 0.02 + i * 0.03, 0.4));
            break;
          case 'power':
            this.hiss('bandpass', 1900 * dull, 1000, 0.8, 0.075, 0.95 * v, { pan, wet: true });
            this.tone('square', 380, 120, 0.08, 0.34 * v, { pan, low: 2200 });
            this.tone('sine', 300, 90, 0.1, 0.6 * v, { pan });
            this.knock(600, 0.055, 1.05 * v, pan, 0.7);
            break;
          case 'chop':
          case 'drop':
            this.hiss('highpass', 3200, 1700, 0.8, 0.07, 0.22 * v, { a: 0.006, pan });
            this.knock(450 * dull, 0.045, 0.6 * v, pan, 0.2);
            break;
          case 'curve':
            this.hiss('bandpass', 2400, 1300, 1, 0.07, 0.34 * v, { a: 0.004, pan });
            this.knock(540 * dull, 0.05, 0.85 * v, pan, 0.3);
            break;
          // Shots for show. The turnaround: the air of the whole turn, a full hit, and three notes going round. The snake: brushed from below, and a note that slithers up and down.
          case 'turnaround':
            this.hiss('bandpass', 2300 * dull, 900, 0.8, 0.12, 0.8 * v, { pan, wet: true });
            this.knock(590 * dull, 0.055, 1.05 * v, pan, 0.6);
            if (!weak) [12, 16, 19].forEach((n, i) => this.bell(n, 0.1 * v, 0.03 + i * 0.055, 0.22));
            break;
          case 'snake':
            this.hiss('highpass', 3000, 1600, 0.8, 0.09, 0.26 * v, { a: 0.008, pan });
            this.knock(480 * dull, 0.05, 0.75 * v, pan, 0.25);
            this.tone('sine', 620, 1350, 0.1, 0.2 * v, { a: 0.012, at: 0.03, pan, wet: true });
            this.tone('sine', 1350, 760, 0.1, 0.2 * v, { a: 0.012, at: 0.14, pan, wet: true });
            this.tone('sine', 760, 1150, 0.09, 0.15 * v, { a: 0.012, at: 0.25, pan, wet: true });
            break;
          case 'block':
            this.knock(660 * dull, 0.036, 0.95 * v, pan, 0.35);
            break;
          case 'lob':
            this.tone('sine', 420 * dull, 520, 0.075, 0.5 * v, { pan, wet: true });
            break;
          default:
            this.knock((weak ? 370 : 530) * dull, weak ? 0.04 : 0.052, (weak ? 0.85 : 1) * v, pan, weak ? 0.25 : 0.55);
        }
        if (near && this.you !== null) {
          if (e.grade === 'perfect') {
            this.bell(12 + SCALE[Math.min(this.streak, SCALE.length - 1)]!, 0.085, 0.012);
            this.streak++;
          } else this.streak = 0;
        }
        if (e.rally >= 10 && e.rally % 5 === 0) this.ooh(clamp((e.rally - 5) / 25));
        else if (isStyle(e.shot) && !weak) this.ooh(0.4);
        break;
      }
      case 'bounce': {
        const v = lerp(0.24, 0.5, clamp(e.speed / 8));
        this.tone('sine', e.side === 0 ? 860 : 780, 610, 0.034, v, { pan: e.x * 0.45, wet: true });
        this.hiss('bandpass', 2700, 2300, 2, 0.009, v * 0.7, { pan: e.x * 0.45 });
        break;
      }
      case 'floor':
        this.tone('triangle', 430, 250, 0.055, clamp(e.speed / 9) * 0.55, { pan: e.x * 0.3 });
        break;
      case 'net':
        this.hiss('bandpass', 1300, 420, 0.5, 0.17, 0.44, { a: 0.004 });
        this.tone('triangle', 230, 130, 0.1, 0.34);
        if (e.cord) this.ooh(0.5);
        break;
      case 'whiff':
        this.wind(false);
        if (yours(e.side)) this.streak = 0;
        this.hiss('bandpass', 500, 1900, 1.1, 0.2, 0.7, { a: 0.05 });
        break;
      // A coconut, a spring that shakes itself out, and small birds.
      case 'bonk': {
        const pan = e.x * 0.45;
        this.wind(false);
        this.streak = 0;
        this.knock(780, 0.07, 1.25, pan, 0.25);
        this.tone('sine', 1180, 560, 0.09, 0.75, { pan, wet: true });
        this.tone('triangle', 520, 300, 0.13, 0.5, { pan });
        for (let i = 0; i < 6; i++)
          this.tone('sine', i % 2 ? 640 : 900 - i * 40, i % 2 ? 900 - i * 40 : 640, 0.055, 0.24 * (1 - i / 7), {
            at: 0.1 + i * 0.055,
            pan,
            wet: true,
          });
        for (const [at, f] of [
          [0.62, 1900],
          [0.74, 2250],
          [0.86, 1900],
          [1.12, 2050],
          [1.24, 2400],
        ] as const)
          this.tone('sine', f, f * 1.18, 0.07, 0.12, { at, pan, wet: true });
        this.voices(300, 210, 0.5, 0.34, [560, 1000], 9);
        break;
      }
      case 'swing':
        if (isStyle(e.shot)) this.hiss('bandpass', 600, 2300, 1.3, 0.16, 0.45 * (yours(e.side) ? 1 : 0.6), { a: 0.05 });
        else if (e.shot === 'power' || e.shot === 'smash') this.hiss('bandpass', 700, 2200, 1.2, 0.12, 0.3, { a: 0.03 });
        break;
      case 'refined':
        if (e.shot === 'curve' && e.was !== 'curve')
          this.hiss('bandpass', 1900, 1100, 1.2, 0.07, 0.2 * (yours(e.side) ? 1 : 0.6), { a: 0.01 });
        break;
      case 'toss':
        this.tone('sine', 420, 640, 0.07, 0.12);
        break;
      case 'let':
        this.tone('triangle', 660, 660, 0.12, 0.16);
        this.tone('triangle', 520, 520, 0.16, 0.16, { at: 0.13 });
        break;
      case 'point': {
        this.wind(false);
        this.streak = 0;
        const won = this.you === null || e.winner === this.you,
          big = e.rally >= 12 || smashes(e.by);
        this.flip(0.55);
        if (this.you === null) {
          this.cheer(0.15);
          break;
        }
        if (won) {
          [0, 4, 7, ...(big ? [12] : [])].forEach((n, i) => this.bell(n + 5, 0.13, 0.06 + i * 0.075, 0.4));
          this.cheer(big ? 0.75 : 0.35);
        } else {
          this.tone('triangle', 392, 370, 0.14, 0.17, { at: 0.05, wet: true });
          this.tone('triangle', 330, 262, 0.3, 0.17, { at: 0.2, wet: true });
          if (big) this.cheer(0.3);
          else this.aww();
        }
        break;
      }
      case 'over':
        if (this.you === null) break;
        // The music plays a melody for it. Without music there is at least this.
        if (this.vol.music) {
          if (e.winner === this.you) this.cheer(1);
        } else if (e.winner === this.you) {
          (
            [
              [0, 0],
              [0, 0.12],
              [0, 0.24],
              [4, 0.36],
              [7, 0.54],
              [4, 0.72],
              [7, 0.86],
              [12, 1.0],
            ] as const
          ).forEach(([n, at]) => {
            this.bell(n + 5, 0.15, 0.5 + at, 0.5);
            this.bell(n - 7, 0.09, 0.5 + at, 0.4);
          });
          this.cheer(1);
        } else
          [7, 5, 3, 0].forEach((n, i) =>
            this.tone('triangle', 330 * 2 ** (n / 12), 326 * 2 ** (n / 12), 0.3, 0.15, { at: 0.5 + i * 0.24, wet: true }),
          );
        break;
      case 'relay':
        this.tone('sine', 420, 1500, 0.32, 0.26, { a: 0.02, wet: true });
        this.hiss('bandpass', 700, 2600, 1, 0.34, 0.3, { a: 0.08 });
        break;
      case 'enter':
        this.hiss('bandpass', 2400, 600, 0.7, 0.3, 0.6, { a: 0.02, wet: true });
        this.tone('square', 520, 180, 0.12, 0.34, { wet: true, low: 2400 });
        [0, 7, 12].forEach((n, i) => this.bell(n + 5, 0.1, 0.05 + i * 0.05, 0.5));
        break;
      default:
        break;
    }
    void m;
  }

  /** The endless rally: points, multiplier, streaks and records. */
  run(e: RunEvent) {
    switch (e.type) {
      case 'mult':
        if (e.up) [0, 4, 7].forEach((n, i) => this.bell(e.now + 3 + n, 0.1 + 0.006 * e.now, i * 0.045, 0.3));
        else {
          this.tone('triangle', 520, 300, 0.22, 0.14, { at: 0.25, wet: true });
        }
        break;
      case 'streak': {
        const k = clamp(e.n / 60);
        SCALE.slice(0, 4 + Math.round(5 * k)).forEach((n, i) => this.bell(n + 7, 0.07 + 0.05 * k, i * 0.04, 0.3));
        if (e.n >= 10) this.cheer(0.25 + 0.6 * k);
        break;
      }
      case 'near':
        if (e.k < 1) [7, 12, ...(e.k > 0.8 ? [16] : [])].forEach((n, i) => this.bell(n, 0.12, i * 0.09, 0.4));
        else {
          (
            [
              [0, 0],
              [4, 0.09],
              [7, 0.18],
              [12, 0.3],
              [7, 0.42],
              [12, 0.52],
              [16, 0.64],
            ] as const
          ).forEach(([n, at]) => {
            this.bell(n + 5, 0.16, at, 0.6);
            this.bell(n - 7, 0.08, at, 0.4);
          });
          this.cheer(1);
        }
        break;
      case 'ball':
        [0, 4, 7, 12, 16, 19].forEach((n, i) => this.bell(n + 7, 0.12, 0.5 + i * 0.06, 0.3));
        break;
      default:
        break;
    }
  }

  /** The rising tone while a power shot is wound up. */
  wind(on: boolean) {
    if (!this.c) return;
    const t = this.c.currentTime;
    if (!on) {
      if (this.windup) {
        const { o, g } = this.windup;
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0, t, 0.02);
        o.stop(t + 0.12);
        setTimeout(() => g.disconnect(), 250);
        this.windup = null;
      }
      return;
    }
    if (this.windup) return;
    const o = this.c.createOscillator(),
      g = this.c.createGain(),
      f = this.c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(440, t + 0.62);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(2200, t + 0.62);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.3);
    o.connect(f).connect(g).connect(this.fx);
    o.start(t);
    this.windup = { o, g };
  }
  full() {
    this.bell(24, 0.07);
  }
  flip(at = 0) {
    for (const d of [0, 0.055, 0.1]) this.hiss('bandpass', 1900 - d * 6000, 900, 1.2, 0.034, 0.4, { at: at + d });
  }
  /** What the pet says: glad, sad, petted or eating. Everything lies where a phone can play it, and a glad one is never the same twice. */
  pet(id: PetId, mood: 'joy' | 'sad' | 'love' | 'eat', v = 1) {
    const r = 0.94 + Math.random() * 0.14,
      t = (type: OscillatorType, a: number, b: number, d: number, k: number, at = 0, low = 0) =>
        this.tone(type, a * r, b * r, d, k * v, { at, a: 0.012, wet: true, ...(low ? { low } : {}) });
    if (mood === 'eat') {
      for (let i = 0; i < 5; i++) {
        this.hiss('bandpass', 1500 + (i % 2) * 500, 900, 2.2, 0.05, 0.24 * v, { at: 0.25 + i * 0.5, a: 0.004 });
        this.tone('sine', 560, 420, 0.04, 0.1 * v, { at: 0.27 + i * 0.5 });
      }
      this.pet(id, 'joy', v * 0.7);
      return;
    }
    const sad = mood === 'sad',
      love = mood === 'love';
    switch (id) {
      // Two gliding notes make a meow, a fluttering low one a purr.
      case 'cat':
        if (sad) {
          t('sawtooth', 760, 470, 0.5, 0.11, 0, 1900);
          t('sine', 760, 470, 0.5, 0.14);
        } else {
          t('sawtooth', 620, 980, 0.13, 0.1, 0, 2300);
          t('sawtooth', 980, 640, 0.3, 0.12, 0.12, 2000);
          t('sine', 980, 640, 0.3, 0.14, 0.12);
        }
        if (love) for (let i = 0; i < 22; i++) this.hiss('bandpass', 620, 520, 2.5, 0.032, 0.16 * v, { at: 0.5 + i * 0.062, a: 0.006 });
        break;
      case 'dog':
        if (sad) {
          t('triangle', 940, 620, 0.42, 0.2);
          break;
        }
        for (const at of love ? [0] : [0, 0.19]) {
          t('sawtooth', 760, 330, 0.1, 0.24, at, 1700);
          t('square', 520, 260, 0.08, 0.12, at, 1500);
          this.hiss('bandpass', 1300, 700, 1, 0.07, 0.22 * v, { at });
        }
        if (love) for (let i = 0; i < 6; i++) this.hiss('bandpass', 1700, 1300, 1.2, 0.08, 0.1 * v, { at: 0.35 + i * 0.19, a: 0.03 });
        break;
      case 'bunny':
        if (sad) {
          t('sine', 1250, 900, 0.22, 0.13);
          break;
        }
        [0, 0.11, ...(love ? [0.3, 0.4] : [])].forEach((at, i) => t('sine', 1350 + i * 90, 1800, 0.07, 0.17, at));
        break;
      // Ferrets chuckle: dook, dook, dook.
      case 'ferret':
        if (sad) {
          t('triangle', 820, 520, 0.3, 0.17);
          break;
        }
        for (let i = 0; i < (love ? 7 : 5); i++) t('triangle', 560 + (i % 3) * 70, 860 + (i % 2) * 90, 0.055, 0.22, i * 0.085, 2600);
        break;
      case 'parrot':
        if (sad) {
          t('sawtooth', 980, 560, 0.34, 0.13, 0, 2600);
          break;
        }
        t('sawtooth', 1150, 1700, 0.09, 0.14, 0, 3400);
        t('sawtooth', 1700, 900, 0.17, 0.16, 0.08, 3200);
        this.hiss('bandpass', 2400, 1500, 1.4, 0.18, 0.16 * v, { at: 0.05 });
        if (love) [0.34, 0.47, 0.6].forEach((at, i) => t('sine', 1200 + i * 260, 1500 + i * 260, 0.09, 0.13, at));
        break;
      case 'bee': {
        const n = sad ? 1 : love ? 3 : 2;
        for (let i = 0; i < n; i++) {
          t('sawtooth', sad ? 620 : 520 + i * 90, sad ? 430 : 820 + i * 90, 0.24, 0.12, i * 0.2, 1900);
          t('square', sad ? 610 : 527 + i * 90, sad ? 424 : 812 + i * 90, 0.24, 0.06, i * 0.2, 1700);
        }
        break;
      }
      // Claws click, and there are bubbles.
      case 'crab':
        if (sad) {
          t('triangle', 760, 480, 0.26, 0.17);
          break;
        }
        (love ? [0, 0.1, 0.34, 0.44] : [0, 0.09, 0.2, 0.29]).forEach((at, i) => {
          t('square', i % 2 ? 1500 : 1150, i % 2 ? 1200 : 950, 0.028, 0.15, at, 3200);
          this.hiss('bandpass', 2300, 1700, 2, 0.03, 0.24 * v, { at });
        });
        if (love) for (let i = 0; i < 5; i++) t('sine', 700 + i * 120, 1250 + i * 130, 0.06, 0.11, 0.62 + i * 0.1);
        break;
      // Ribbit: two rattling notes, the second one higher.
      case 'frog':
        if (sad) {
          for (let i = 0; i < 6; i++) t('sawtooth', 640 - i * 30, 560 - i * 30, 0.03, 0.13, i * 0.045, 1700);
          break;
        }
        for (let n = 0; n < (love ? 3 : 2); n++) {
          const at = n * 0.36;
          for (let i = 0; i < 4; i++) t('sawtooth', 560, 620, 0.028, 0.18, at + i * 0.034, 1900);
          for (let i = 0; i < 4; i++) t('sawtooth', 880 + i * 40, 960 + i * 40, 0.028, 0.2, at + 0.16 + i * 0.03, 2400);
        }
        break;
      case 'hummingbird':
        if (sad) {
          t('sine', 2100, 1500, 0.2, 0.1);
          break;
        }
        for (let i = 0; i < (love ? 6 : 4); i++) t('sine', i % 2 ? 2500 : 2050, i % 2 ? 2100 : 2600, 0.05, 0.12, i * 0.075);
        break;
    }
  }
  click(kind: 'yes' | 'no' | 'soft' = 'yes') {
    if (kind === 'yes') {
      this.tone('triangle', 620, 930, 0.06, 0.2);
      this.tone('sine', 1240, 1400, 0.05, 0.07, { at: 0.03 });
    } else if (kind === 'no') this.tone('triangle', 520, 340, 0.08, 0.17);
    else this.tone('sine', 900, 1000, 0.03, 0.09);
  }
  /** A friend in the stands says or throws something. Soft: whoever plays has to hear the ball. */
  pop() {
    if (this.c) this.tone('sine', 520, 980, 0.07, 0.11);
  }
  /** Somebody says something with a face, a phrase or a move. */
  emote(kind: string) {
    if (kind === 'trick') {
      [0.2, 0.42, 0.64, 0.86].forEach((at, i) =>
        this.hiss('bandpass', 700 + 260 * (1.5 - Math.abs(i - 1.5)), 1500, 1.6, 0.1, 0.22, { at }),
      );
      this.tone('triangle', 1150, 620, 0.05, 0.22, { at: 1.02 });
    } else if (kind === 'disco' || kind === 'twist')
      for (let i = 0; i < 4; i++) {
        this.hiss('bandpass', 1500, 1300, 1.4, 0.05, 0.3, { at: 0.1 + i * 0.435 });
        this.bell([0, 7, 3, 12][i]! + (kind === 'twist' ? 2 : 0), 0.06, 0.1 + i * 0.435, 0.16);
      }
    else if (kind === 'bow') {
      this.bell(7, 0.06, 0.1, 0.2);
      this.bell(0, 0.06, 0.3, 0.3);
    } else this.pop();
  }
  star(i: number) {
    this.bell([12, 16, 19][i] ?? 24, 0.16, 0, 0.6);
  }
  /** A goal of the day is reached, a new level, something bought. */
  goal() {
    [12, 16, 19].forEach((n, i) => this.bell(n, 0.13, i * 0.07, 0.35));
  }
  level() {
    (
      [
        [7, 0],
        [12, 0.1],
        [16, 0.2],
        [19, 0.3],
        [24, 0.42],
      ] as const
    ).forEach(([n, at]) => {
      this.bell(n, 0.15, at, 0.55);
      this.bell(n - 12, 0.07, at, 0.4);
    });
  }
  buy() {
    this.bell(19, 0.13, 0, 0.18);
    this.bell(24, 0.15, 0.09, 0.45);
    this.tone('triangle', 700, 1500, 0.12, 0.1, { at: 0.02 });
  }
  spot() {
    this.bell(16, 0.12);
    this.bell(19, 0.1, 0.07);
  }
}

/** Three seconds of clapping hands, worked out once: building sixty claps at the moment of the point would cost a picture. */
function applause(c: AudioContext): AudioBuffer {
  const n = Math.floor(c.sampleRate * 3),
    b = c.createBuffer(2, n, c.sampleRate),
    l = b.getChannelData(0),
    r = b.getChannelData(1),
    dt = 1 / c.sampleRate;
  for (let i = 0; i < 150; i++) {
    const at = Math.floor(Math.random() * (n - 0.04 * c.sampleRate)),
      f = 1100 + Math.random() * 1200,
      v = 0.25 + Math.random() * 0.4,
      side = 0.2 + Math.random() * 0.6,
      w = 2 * Math.PI * f * dt,
      k = Math.exp(-dt / 0.0011);
    let y1 = 0,
      y2 = 0;
    // A hand clap is a click ringing in the hollow of the palms: noise that dies in milliseconds, sent through one resonance.
    for (let j = 0; j < 0.03 * c.sampleRate; j++) {
      const x = (Math.random() * 2 - 1) * Math.exp((-j * dt) / 0.0035) * (1 - k),
        y = x + 2 * k * Math.cos(w) * y1 - k * k * y2;
      y2 = y1;
      y1 = y;
      l[at + j]! += y * v * (1 - side) * 9;
      r[at + j]! += y * v * side * 9;
    }
  }
  return b;
}
