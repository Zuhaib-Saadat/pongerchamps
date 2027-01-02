// Joins a match on this phone with the same match on another one. On both phones the owner is side 0 and stands at the bottom.
//
// Who decides? Each phone judges its own racket and every ball that flies TOWARDS its own player. So a hit you felt is never taken back.
// How is the delay hidden? A ball flying at you always has its true speed, or your timing would be worth nothing. Only the ball flying
// away from you is slowed by just as much as the answer needs to come back, usually less than a tenth.
import type { Ball } from '../core/ball.ts';
import { clamp } from '../core/math.ts';
import type { GameEvent, Match } from '../core/match.ts';
import { isStyle, type Grade, type ShotKind } from '../core/shots.ts';

/** Goes up whenever two different versions could no longer play each other. */
export const VERSION = 10;
const SHOTS: readonly string[] = [
    'drive',
    'curve',
    'chop',
    'drop',
    'block',
    'lob',
    'power',
    'smash',
    'serve',
    'turnaround',
    'snake',
    'jump',
  ] satisfies ShotKind[],
  GRADES: readonly string[] = ['perfect', 'good', 'early', 'late', 'miss'] satisfies Grade[];
const WHYS = ['winner', 'ace', 'missed', 'out', 'net', 'short', 'bonk'],
  MISSES = ['early', 'late', 'reach'];
/** Seconds. */
const LINGER = 1;
export type Tally = [me: number, you: number];
/** Belongs to a running match. */
type Told = Parameters<Match['hears']>[0];
export type Heard =
  | Exclude<Told, { k: 'hit' }>
  | (Extract<Told, { k: 'hit' }> & { /** For a serve: seconds since the ball was thrown up. */ since?: number })
  | { k: 'score'; score: Tally };
/** What a phone is doing: in the match; ready; there but not ready; paused; in another app; in the lobby; or its match has ended. */
const DOING = ['play', 'ready', 'here', 'pause', 'away', 'lobby', 'over'] as const;
export type Doing = (typeof DOING)[number];
/** How things stand on a phone. Said whenever something changes and repeated every second. q: the newest one counts. `e` counts the interruptions, see duel.ts. */
export interface State {
  q: number;
  e: number;
  on: Doing;
  n: number;
  score: Tally;
  /** Points to win in match n, or 0 as long as it has not begun. wish: what this phone would begin it with. */
  to: number;
  wish: number;
}
/** What a match may be played to. */
export const POINTS = [3, 5, 7] as const;
export const isLength = (x: unknown): x is number => (POINTS as readonly unknown[]).includes(x);
/** Belongs to the meeting: who is there, who is ready, who needs a moment. */
export type Talk =
  | { k: 'hi'; v: number; look: string; hand: 1 | -1; e: number; n: number; score: Tally; to: number }
  | { k: 'set'; st: State }
  | { k: 'hold'; st: State; why: 'pause' | 'away' | 'lobby' | 'sync' }
  | { k: 'ping'; t: number; st: State }
  | { k: 'pong'; t: number };
const TALK: readonly string[] = ['hi', 'set', 'hold', 'ping', 'pong'] satisfies Talk['k'][];
export const isTalk = (m: Heard | Talk): m is Talk => TALK.includes(m.k);

/** Turns whatever came over the line into a message, or null. Nothing from outside is trusted: wrong kinds and wild numbers are dropped. */
export function read(x: unknown): Heard | Talk | null {
  if (typeof x !== 'object' || x === null) return null;
  const o = x as Record<string, unknown>,
    num = (v: unknown, a: number, b: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b ? v : null),
    one = (v: unknown, l: readonly string[]) => typeof v === 'string' && l.includes(v);
  const whole = (v: unknown, b: number) => (Number.isInteger(v) ? num(v, 0, b) : null),
    tally = (v: unknown): Tally | null => {
      if (!Array.isArray(v) || v.length !== 2) return null;
      const a = whole(v[0], 99),
        b = whole(v[1], 99);
      return a === null || b === null ? null : [a, b];
    };
  const state = (v: unknown): State | null => {
    if (typeof v !== 'object' || v === null) return null;
    const s = v as Record<string, unknown>,
      q = whole(s.q, 1e9),
      e = whole(s.e, 1e9),
      n = whole(s.n, 1e6),
      score = tally(s.score);
    if ((s.to !== 0 && !isLength(s.to)) || !isLength(s.wish)) return null;
    return q === null || e === null || n === null || !score || !one(s.on, DOING)
      ? null
      : { q, e, on: s.on as Doing, n, score, to: s.to, wish: s.wish };
  };
  switch (o.k) {
    case 'toss':
    case 'catch':
    case 'let':
      return { k: o.k };
    case 'pose': {
      const a = num(o.x, -3, 3),
        z = num(o.z, 0, 5),
        c = num(o.charge, 0, 1);
      return a === null || z === null || c === null
        ? null
        : { k: 'pose', x: a, z, charge: c, turn: num(o.turn, -1, 1) ?? 0, low: o.low === true, leap: o.leap === true };
    }
    case 'miss':
      return one(o.why, MISSES)
        ? {
            k: 'miss',
            why: o.why as 'early',
            ...(typeof o.shot === 'string' && isStyle(o.shot) ? { shot: o.shot, way: o.way === -1 ? -1 : 1 } : {}),
          }
        : null;
    case 'point':
      return typeof o.mine === 'boolean' && one(o.why, WHYS) ? { k: 'point', mine: o.mine, why: o.why as 'out' } : null;
    case 'hit': {
      const b = o.ball as Record<string, unknown> | null;
      if (typeof b !== 'object' || b === null || !one(o.shot, SHOTS) || !one(o.grade, GRADES)) return null;
      const v = [
        num(b.x, -4, 4),
        num(b.y, 0, 4),
        num(b.z, -1, 5),
        num(b.vx, -20, 20),
        num(b.vy, -20, 20),
        num(b.vz, -20, 0),
        num(b.top, -2, 2),
        num(b.side, -2, 2),
        num(o.charge, 0, 1),
        num(o.stretch, 0, 1),
        num(o.rally, 1, 1e6),
      ];
      if (v.includes(null)) return null;
      const [bx, y, z, vx, vy, vz, top, side, charge, stretch, rally] = v as number[];
      const ball: Ball = { x: bx!, y: y!, z: z!, vx: vx!, vy: vy!, vz: vz!, top: top!, side: side! };
      return {
        k: 'hit',
        ball,
        shot: o.shot as ShotKind,
        grade: o.grade as Grade,
        charge: charge!,
        stretch: stretch!,
        rally: rally!,
        more: o.more === true,
        ...(o.shot === 'serve' ? { since: num(o.since, 0, 1.5) ?? 0 } : {}),
      };
    }
    case 'score': {
      const s = tally(o.score);
      return s && { k: 'score', score: s };
    }
    // Only the version is needed from somebody with another one: everything else may have changed.
    case 'hi': {
      const v = whole(o.v, 1e6),
        e = whole(o.e, 1e9),
        n = whole(o.n, 1e6),
        s = tally(o.score);
      if (v !== null && v !== VERSION) return { k: 'hi', v, look: '', hand: 1, e: 0, n: 0, score: [0, 0], to: 0 };
      return v === null || e === null || n === null || !s || typeof o.look !== 'string' || (o.hand !== 1 && o.hand !== -1)
        ? null
        : { k: 'hi', v, look: o.look.slice(0, 40), hand: o.hand, e, n, score: s, to: isLength(o.to) ? o.to : 0 };
    }
    case 'set': {
      const st = state(o.st);
      return st && { k: 'set', st };
    }
    case 'hold': {
      const st = state(o.st);
      return st && one(o.why, ['pause', 'away', 'lobby', 'sync']) ? { k: 'hold', st, why: o.why as 'pause' } : null;
    }
    case 'ping': {
      const t = num(o.t, 0, 1e12),
        st = state(o.st);
      return t === null || !st ? null : { k: 'ping', t, st };
    }
    case 'pong': {
      const t = num(o.t, 0, 1e12);
      return t === null ? null : { k: 'pong', t };
    }
    default:
      return null;
  }
}

export class Online {
  /** Seconds that the next answer will need, there and back. Kept up to date by the duel. */
  trip = 0.1;
  private m: Match;
  private send: (m: Heard) => void;
  private now: () => number;
  private nextPose = 0;
  private lastPose = '';
  private tossAt = 0;
  private lateAt = 0;
  /** Has arrived, but too early. */
  private kept: Heard[] = [];

  constructor(match: Match, send: (m: Heard) => void, now: () => number) {
    this.m = match;
    this.send = send;
    this.now = now;
    match.remote = 1;
    match.legsOf[1] = 7; // the other player's feet follow their messages closely
  }

  /** Before every step of the match. */
  step() {
    while (this.kept.length && !this.early(this.kept[0]!)) this.apply(this.kept.shift()!);
    this.hover();
    const t = this.now(),
      p = this.m.players[0];
    if (t < this.nextPose) return;
    this.nextPose = t + 0.05;
    const lead = 0.06,
      msg = {
        k: 'pose',
        x: +clamp(p.x + p.vx * lead, -3, 3).toFixed(3),
        z: +clamp(p.z + p.vz * lead, 0, 5).toFixed(3),
        charge: p.winding ? +clamp(p.charge, 0.01, 1).toFixed(2) : 0,
        ...(p.twirl ? { turn: +clamp(p.twirl, -1, 1).toFixed(2) } : {}),
        ...(this.m.incoming[0]?.low ? { low: true } : {}),
        ...(p.leap ? { leap: true } : {}),
      } as const,
      text = JSON.stringify(msg);
    if (text !== this.lastPose) {
      this.lastPose = text;
      this.send(msg);
    }
  }

  /** With every event of the match on this phone. */
  on(e: GameEvent) {
    const m = this.m;
    switch (e.type) {
      case 'toss':
      case 'catch':
        if (e.side === 0) {
          this.tossAt = m.t;
          this.send({ k: e.type });
        }
        break;
      case 'whiff':
        if (e.side === 0) this.send({ k: 'miss', why: e.why, ...e.dizzy });
        break;
      case 'hit':
        if (e.side === 0) {
          this.send({
            k: 'hit',
            ball: { ...m.ball },
            shot: e.shot,
            grade: e.grade,
            charge: e.charge,
            stretch: e.stretch,
            rally: e.rally,
            more: false,
            ...(e.shot === 'serve' ? { since: +(m.t - this.tossAt).toFixed(3) } : {}),
          });
          this.last = e;
          this.slow();
        }
        break;
      case 'refined':
        if (e.side === 0 && this.last) {
          const l = this.last;
          this.send({
            k: 'hit',
            ball: { ...m.ball },
            shot: e.shot,
            grade: l.grade,
            charge: l.charge,
            stretch: l.stretch,
            rally: l.rally,
            more: true,
          });
          this.slow();
        }
        break;
      // Only what was decided here: a ball that flew to this player.
      case 'let':
        if (m.hitter === 1) this.send({ k: 'let' });
        break;
      case 'point':
        if (m.hitter === 1) {
          this.send({ k: 'point', mine: e.winner === 0, why: e.why });
          this.send({ k: 'score', score: e.score });
        }
        break;
      default:
        break;
    }
  }
  private last: Extract<GameEvent, { type: 'hit' }> | null = null;

  /** Stretches the flight of the ball that has just left, by the time the answer will need. */
  private slow() {
    const m = this.m;
    m.away = 1;
    this.lateAt = 0;
    const inc = m.incoming[1],
      fly = inc ? Math.max(0.3, inc.t - m.t) : 0.9;
    this.usual = m.away = clamp(fly / (fly + this.trip), 0.6, 1);
  }
  private usual = 1;
  private wasLow = false;

  /** The answer is late, as it often is on a long way: the ball lingers at their racket for a moment instead of flying on and jumping back. */
  private hover() {
    const m = this.m,
      inc = m.incoming[1],
      low = m.players[1].low || m.players[1].leap,
      now = low && !this.wasLow;
    this.wasLow = low;
    if (m.phase !== 'rally' || m.hitter !== 0 || this.trip < 0.15) return;
    if (now && this.lateAt > 0 && inc && m.t < inc.t) {
      this.lateAt = 0;
      m.away = this.usual;
    } // no, they let it drop: it flies on
    if (!this.lateAt) {
      if (inc && m.t >= inc.t) {
        this.lateAt = m.t;
        m.away = 0.12;
      }
    } else if (m.away < 1 && m.t > this.lateAt + LINGER) m.away = 1;
  }

  /** After a hiccup of the line the throw and the serve arrive together. Then the serve waits, so that there is as much warning as there was over there. */
  private early(msg: Heard) {
    const m = this.m;
    return msg.k === 'hit' && m.phase === 'serve' && m.tossT !== null && m.t < m.tossT + (msg.since ?? 0) - 0.02;
  }

  hear(msg: Heard) {
    if (msg.k !== 'pose' && (this.kept.length || this.early(msg))) this.kept.push(msg);
    else this.apply(msg);
  }
  private apply(msg: Heard) {
    if (msg.k === 'score') {
      this.m.score[0] = msg.score[1];
      this.m.score[1] = msg.score[0];
      return;
    }
    // After a miss the ball simply flies on, but not if it is still going to meet a head: that comes with the point.
    if (msg.k === 'miss' && !msg.shot) this.lateAt = this.m.away = 1;
    this.m.hears(msg);
  }
}
