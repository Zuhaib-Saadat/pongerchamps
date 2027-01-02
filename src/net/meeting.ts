// The line to the place where phones meet (meet/worker.ts). Repairs itself: phones lose their connection all the time, and browsers
// cut it while the player is in another app sending the invitation.
import { TO } from '../core/match.ts';
import { pack } from './hello.ts';
import type { Link } from './link.ts';
import { isLength } from './online.ts';

export interface PersonView {
  id: string;
  name: string;
  here: boolean;
  /** Is on the line, but looks at another app. */
  apart: boolean;
  ready: boolean;
  wins: number;
  /** What they wear and their level, as the code of wardrobe.ts, and their hand. */
  look: string;
  hand: 1 | -1;
  /** What they call their pet, or nothing. */
  pet: string;
  /** What friends know them by. Empty: they have no friends yet. */
  desk: string;
}
/** The last match that was played to its end. n counts them. names: winner, loser. */
export interface LastView {
  n: number;
  won: string;
  lost: string;
  names: [string, string];
  score: [number, number];
}
export interface RoomView {
  kind: 'lobby' | 'random';
  you: string;
  pair: number;
  meet: number;
  rest: boolean;
  started: boolean;
  streak: { id: string; n: number };
  score: [number, number];
  /** Who served first in the running match. */
  first: 0 | 1;
  /** Goes up whenever play begins or goes on after a stop. */
  go: number;
  /** Who may choose the lobby's name and its arena. */
  host: string;
  title: string;
  arena: string;
  /** Points to win: in the next match, and in the running one. */
  to: number;
  plays: number;
  /** Respect from others that this phone has not booked yet, and the last match for which this player has given theirs. */
  thanks: { id: string; name: string }[];
  thanked: number;
  last: LastView | null;
  /** Who asks you to be friends, whom you have asked, and who has become your friend in this lobby. */
  asks: string[];
  asked: string[];
  pals: string[];
  /** Somebody sits in the stands and watches. */
  eyes: boolean;
  people: PersonView[];
}
export interface Talk {
  from: string;
  name: string;
  text: string;
  /** The number of the phrase or sticker, if it was not typed. */
  say?: number;
}
/** So many messages stay, to scroll back to. */
export const LINES = 100;
export type FromRoom =
  | ({ room: 'state' } & RoomView)
  | { room: 'score'; pair: number; score: [number, number] }
  | { room: 'talk'; all: boolean; chat: Talk[] }
  | { room: 'match'; code: string }
  | { room: 'looking' }
  | { room: 'seen'; by: 0 | 1; m: unknown }
  | { room: 'thrown'; from: string; what: number }
  | { room: 'emote'; from: string; what: number }
  | { room: 'ice'; ice: Ice[]; secs: number }
  | { room: 'nofriend' }
  | { room: 'sorry'; why: 'gone' | 'full' | 'elsewhere' };
/** A pass for the relay, see meet/pass.ts. */
export interface Ice {
  urls: string[];
  username: string;
  credential: string;
}
const WAY = /^(stun|turns?):[a-z0-9.-]{1,80}(:\d{1,5})?(\?transport=(udp|tcp))?$/;

const PULSE = '.',
  EVERY = 2000;
/** How long to wait before the next try, in milliseconds: quick at first, because a match may be waiting, and slower if nobody answers for a minute. If the place is down, not every phone has to knock all the time. */
export const patience = (tries: number, random = Math.random) =>
  tries < 8 ? Math.min(900, 300 * 2 ** tries) : (tries < 20 ? 4000 : 30000) * (0.75 + random() * 0.5);
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null,
  str = (x: unknown, most: number) => (typeof x === 'string' ? x.slice(0, most) : ''),
  int = (x: unknown) => (Number.isInteger(x) && Math.abs(x as number) < 1e9 ? (x as number) : 0);
const two = (x: unknown): [number, number] => (Array.isArray(x) ? [int(x[0]), int(x[1])] : [0, 0]);

const points = (x: unknown): number => (isLength(x) ? x : TO);

const ids = (x: unknown): string[] =>
  Array.isArray(x) ? x.slice(0, 20).filter((s): s is string => typeof s === 'string' && s.length < 20) : [];

/** Turns what the meeting place says into something the game can rely on, or null. */
export function hear(m: unknown): FromRoom | null {
  if (!obj(m)) return null;
  switch (m.room) {
    case 'state': {
      const s = obj(m.streak) ? m.streak : {},
        l = obj(m.last) ? m.last : null,
        names = l && Array.isArray(l.names) ? l.names : [];
      if (!Array.isArray(m.people)) return null;
      return {
        room: 'state',
        eyes: m.eyes !== false,
        kind: m.kind === 'random' ? 'random' : 'lobby',
        you: str(m.you, 20),
        pair: int(m.pair),
        meet: int(m.meet),
        rest: m.rest === true,
        started: m.started === true,
        streak: { id: str(s.id, 20), n: int(s.n) },
        score: two(m.score),
        first: m.first === 1 ? 1 : 0,
        go: int(m.go),
        host: str(m.host, 20),
        title: str(m.title, 24),
        arena: str(m.arena, 16) || 'mix',
        to: points(m.to),
        plays: points(m.plays),
        thanks: (Array.isArray(m.thanks) ? m.thanks : [])
          .slice(0, 20)
          .filter(obj)
          .map(t => ({ id: str(t.id, 60), name: str(t.name, 20) }))
          .filter(t => t.id),
        thanked: int(m.thanked),
        last: l && {
          n: int(l.n),
          won: str(l.won, 20),
          lost: str(l.lost, 20),
          names: [str(names[0], 20) || 'Player', str(names[1], 20) || 'Player'],
          score: two(l.score),
        },
        asks: ids(m.asks),
        asked: ids(m.asked),
        pals: ids(m.pals),
        people: m.people
          .slice(0, 20)
          .filter(obj)
          .map(p => ({
            id: str(p.id, 20),
            name: str(p.name, 20) || 'Player',
            here: p.here === true,
            apart: p.apart === true,
            ready: p.ready === true,
            wins: int(p.wins),
            look: str(p.look, 40),
            hand: p.hand === -1 ? (-1 as const) : (1 as const),
            pet: str(p.pet, 12),
            desk: /^[a-f0-9]{32}$/.test(str(p.desk, 40)) ? str(p.desk, 32) : '',
          })),
      };
    }
    case 'score':
      return { room: 'score', pair: int(m.pair), score: two(m.score) };
    case 'talk':
      return Array.isArray(m.chat)
        ? {
            room: 'talk',
            all: m.all === true,
            chat: m.chat
              .slice(-LINES)
              .filter(obj)
              .map(c => ({
                from: str(c.from, 20),
                name: str(c.name, 20),
                text: str(c.text, 140),
                ...(Number.isInteger(c.say) ? { say: int(c.say) } : {}),
              })),
          }
        : null;
    case 'match':
      return typeof m.code === 'string' && /^[a-z0-9]{6,16}$/.test(m.code) ? { room: 'match', code: m.code } : null;
    case 'seen':
      return { room: 'seen', by: m.by === 1 ? 1 : 0, m: m.m };
    case 'thrown':
      return { room: 'thrown', from: str(m.from, 20), what: int(m.what) };
    case 'emote':
      return { room: 'emote', from: str(m.from, 20), what: int(m.what) };
    case 'ice':
      return {
        room: 'ice',
        secs: Math.max(0, int(m.secs)),
        ice: (Array.isArray(m.ice) ? m.ice : [])
          .slice(0, 3)
          .filter(obj)
          .map(s => ({
            urls: (Array.isArray(s.urls) ? s.urls : []).slice(0, 4).filter((u): u is string => typeof u === 'string' && WAY.test(u)),
            username: str(s.username, 300),
            credential: str(s.credential, 300),
          }))
          .filter(s => s.urls.length),
      };
    case 'looking':
      return { room: 'looking' };
    case 'nofriend':
      return { room: 'nofriend' };
    case 'sorry':
      return { room: 'sorry', why: m.why === 'full' ? 'full' : m.why === 'elsewhere' ? 'elsewhere' : 'gone' };
    default:
      return null;
  }
}

export class Meeting implements Link {
  /** From the other player. */
  onMessage: (m: unknown) => void = () => {};
  /** From the meeting place itself. */
  onRoom: (m: FromRoom) => void = () => {};
  onLine: (up: boolean) => void = () => {};
  up = false;
  private ws: WebSocket | null = null;
  private url: () => string;
  private heard = 0;
  private tries = 0;
  private over = false;
  private again: ReturnType<typeof setTimeout> | undefined;
  private pulse: ReturnType<typeof setInterval>;

  /** Milliseconds without a sign after which the line counts as dead. */
  private deaf: number;

  /** every: how often it makes sure that the line is alive. */
  constructor(url: () => string, every = EVERY) {
    this.url = url;
    this.deaf = every * 3.25;
    this.pulse = setInterval(() => this.check(), every);
    document.addEventListener('visibilitychange', this.wake);
    addEventListener('online', this.wake);
    this.open();
  }

  private open() {
    clearTimeout(this.again);
    this.drop();
    this.heard = performance.now();
    let ws: WebSocket;
    try {
      ws = new WebSocket(...pack(this.url()));
    } catch {
      return this.retry();
    }
    this.ws = ws;
    ws.onopen = () => {
      this.heard = performance.now();
      this.tries = 0;
      this.up = true;
      if (document.hidden) this.seen();
      this.onLine(true);
    };
    ws.onmessage = e => {
      this.heard = performance.now();
      if (e.data === PULSE || typeof e.data !== 'string') return;
      let m: unknown;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (!obj(m) || !('room' in m)) return this.onMessage(m);
      const r = hear(m);
      if (!r) return;
      if (r.room === 'sorry' || r.room === 'match') this.close();
      this.onRoom(r);
    };
    ws.onclose = e => {
      if (this.ws !== ws) return;
      if (e.code === 4001) {
        this.close();
        this.onRoom({ room: 'sorry', why: 'elsewhere' });
      } else this.retry();
    };
    ws.onerror = () => {
      /* onclose follows */
    };
  }
  /** Lets go of the socket without listening to it any longer: a dead line can take minutes to notice that it is dead. */
  private drop() {
    const w = this.ws;
    this.ws = null;
    if (w) {
      w.onopen = w.onmessage = w.onclose = w.onerror = null;
      try {
        w.close();
      } catch {
        /* was never open */
      }
    }
  }
  private retry() {
    this.drop();
    if (this.over) return;
    if (this.up) {
      this.up = false;
      this.onLine(false);
    }
    if (this.tries === 6) this.onLine(false);
    clearTimeout(this.again);
    this.again = setTimeout(() => this.open(), patience(this.tries++));
  }
  /** Has tried for a while without getting through. */
  get failing() {
    return !this.up && this.tries > 5;
  }
  private check() {
    if (document.hidden) return;
    if (this.ws && performance.now() - this.heard > this.deaf) return this.retry();
    if (this.ws?.readyState === 1) this.ws.send(PULSE);
  }
  /** Tells whether the player looks at the game or at another app: the line may live on, but nobody answers. */
  private seen() {
    this.send({ to: 'here', on: !document.hidden });
  }
  /** Back from another app: find out at once whether the line is still there. */
  private wake = () => {
    if (this.over) return;
    this.seen();
    if (document.hidden) return;
    this.tries = 0;
    if (!this.ws || this.ws.readyState > 1) this.open();
    else {
      this.heard = Math.max(this.heard, performance.now() - this.deaf + 2500);
      this.check();
    }
  };

  /** Dials again at once, even if the line looks fine. */
  renew() {
    if (this.over) return;
    this.tries = 0;
    if (this.up) {
      this.up = false;
      this.onLine(false);
    }
    this.open();
  }

  send(m: unknown) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
  }
  close() {
    if (this.over) return;
    this.over = true;
    this.up = false;
    clearTimeout(this.again);
    clearInterval(this.pulse);
    document.removeEventListener('visibilitychange', this.wake);
    removeEventListener('online', this.wake);
    this.drop();
  }
}
