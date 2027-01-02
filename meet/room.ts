// Who is in a lobby, who plays and who comes next. Winner stays: the first two of the line play, the loser goes to its end.
// Knows no network and no clock of its own, so that it can be tested; worker.ts gives it both.

import { isLength } from '../src/net/online.ts';

export interface Person {
  id: string;
  /** Only this person's phone knows it: with it they get their place back. */
  key: string;
  name: string;
  here: boolean;
  /** Is here, but looks at another app right now. */
  apart?: boolean;
  /** Has tapped "Play". */
  ready: boolean;
  /** Has gone back to the lobby in the middle of the match. */
  out?: boolean;
  wins: number;
  /** Since when they are away or apart, or in the pair. */
  since: number;
  /** What they wear and their level, as a code that only the game understands, and their hand. */
  look: string;
  hand: 1 | -1;
  /** What they call their pet. Lobbies only. */
  pet?: string;
  /** What friends know this player by, see desk.ts. Nothing that helps anybody else. */
  desk?: string;
}
export type Kind = 'lobby' | 'random';
export interface Data {
  kind: Kind;
  people: Person[];
  /** Changes with every new pair of players. */
  pair: number;
  /** Changes whenever both players are newly on the line. */
  meet: number;
  /** The match is over and the next one has not begun. */
  rest: boolean;
  started: boolean;
  /** The number of the last match of this pair that is over. After a break of the line a phone may still report that it is on. */
  done?: number;
  /** Matches in a row won by the first one. */
  streak: { id: string; n: number };
  score: [number, number];
  ids: number;
  empty: number;
  /** Who served first in the running match, as a place in the line. */
  first: 0 | 1;
  /** Goes up whenever play begins or goes on after a stop. */
  go: number;
  /** Who has opened the lobby and says how it looks. */ host: string;
  /** Empty: named after the host. */
  title: string;
  /** A place of the game, or 'mix' for another one every time. */
  arena: string;
  /** Points to win: what the next match is played to, and the running one. */
  to?: number;
  plays?: number;
  /** Respect for the other player of the last match, until their phone has booked it. */
  thanks?: Thanks[];
  last: Last | null;
  /** Who would like to be friends with whom. no: the other one would rather not, which is not told. */ asks?: {
    from: string;
    to: string;
    no?: boolean;
  }[];
  /** Who became friends here. */
  pals?: [string, string][];
}
/** The last match that was played to its end. n counts them. */
export interface Last {
  n: number;
  won: string;
  lost: string;
  /** Their names, because they may have left. */
  names: [string, string];
  score: [number, number];
}
export interface Thanks {
  /** The same one for ever, so that nobody books it twice. */
  id: string;
  n: number;
  from: string;
  to: string;
  name: string;
  got?: boolean;
}
const USUAL = 5;
/** What everybody may know. */
export interface View {
  room: 'state';
  kind: Kind;
  you: string;
  pair: number;
  meet: number;
  rest: boolean;
  started: boolean;
  streak: { id: string; n: number };
  score: [number, number];
  first: 0 | 1;
  go: number;
  host: string;
  title: string;
  arena: string;
  to: number;
  plays: number;
  /** Respect from others that your phone has not booked yet, and the number of the last match for which you have given yours. */
  thanks: { id: string; name: string }[];
  thanked: number;
  last: Last | null;
  /** Who asks you to be friends, whom you have asked, and who has become your friend here. */
  asks: string[];
  asked: string[];
  pals: string[];
  people: {
    id: string;
    name: string;
    here: boolean;
    apart: boolean;
    ready: boolean;
    wins: number;
    look: string;
    hand: 1 | -1;
    pet: string;
    desk: string;
  }[];
}
export type Sorry = 'gone' | 'full';

/** From a phone, so it can be anything. */
export interface Worn {
  look?: unknown;
  hand?: unknown;
  pet?: unknown;
}
const dress = (p: Person, o: Worn) => {
  p.look = typeof o.look === 'string' && /^[a-z0-9-]{1,40}$/i.test(o.look) ? o.look : 'hero';
  p.hand = Number(o.hand) === -1 ? -1 : 1;
  if (typeof o.pet === 'string') p.pet = clean(o.pet, 12);
};

export const MOST = { lobby: 8, random: 2 } as const;
/** Seconds: a player who is away while others wait; a player who does not tap "Play" or has left the match while others wait; somebody in the line who is away; a room with nobody in it. */
export const WAIT = { player: 40, ready: 60, line: 600, room: 3600 } as const;

const clean = (s: string, most: number) => [...s.replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim()].slice(0, most).join('').trim();
export const cleanName = (s: string) => clean(s, 14) || 'Player';
export const cleanChat = (s: string) => clean(s, 120);
export const cleanTitle = (s: string) => clean(s, 20);

export class Room {
  d: Data;
  constructor(kind: Kind, d?: Data) {
    this.d = {
      kind,
      people: [],
      pair: 0,
      meet: 0,
      rest: false,
      started: false,
      streak: { id: '', n: 0 },
      score: [0, 0],
      ids: 0,
      empty: 0,
      first: 0,
      go: 0,
      host: d?.people[0]?.id ?? '',
      title: '',
      arena: 'mix',
      to: USUAL,
      plays: USUAL,
      last: null,
      ...d,
    };
  }

  private get two(): [Person, Person] | null {
    const [a, b] = this.d.people;
    return a && b ? [a, b] : null;
  }
  /** Those in the line who could play. Whoever looks at the game comes before somebody who does not. */
  private waiting() {
    const l = this.d.people.slice(2).filter(p => p.here);
    return [...l.filter(p => !p.apart), ...l.filter(p => p.apart)];
  }
  find(id: string) {
    return this.d.people.find(p => p.id === id);
  }
  /** The one this player plays against, or null for somebody who only waits. */
  rival(id: string): Person | null {
    const t = this.two;
    return !t ? null : t[0].id === id ? t[1] : t[1].id === id ? t[0] : null;
  }

  /** Whoever opened the lobby. While they are away, the first one who is there. */
  get host(): string {
    const d = this.d;
    return (d.people.find(p => p.id === d.host && p.here) ?? d.people.find(p => p.here) ?? d.people[0])?.id ?? '';
  }
  /** Its name, its arena and the points to win. Only the host may choose. Returns whether anything has changed. */
  furnish(id: string, o: { title?: unknown; arena?: unknown; points?: unknown }): boolean {
    const d = this.d;
    if (d.kind !== 'lobby' || id !== this.host) return false;
    const was = [d.title, d.arena, d.to].join('/');
    if (typeof o.title === 'string') d.title = cleanTitle(o.title);
    if (typeof o.arena === 'string' && /^[a-z]{1,16}$/.test(o.arena)) d.arena = o.arena;
    if (isLength(o.points)) d.to = o.points;
    return was !== [d.title, d.arena, d.to].join('/');
  }
  /** Whoever is in control hands it to somebody else who is there, and no longer has it. */
  handOver(id: string, who: string): boolean {
    const p = this.find(who);
    if (this.d.kind !== 'lobby' || id !== this.host || id === who || !p?.here) return false;
    this.d.host = who;
    return true;
  }
  /** Respect for the other player, from one of the two who have just finished match n, once. Returns whether it counts. */
  respect(id: string, n: unknown, now: number): boolean {
    const l = this.d.last,
      to = l?.won === id ? l.lost : l?.lost === id ? l.won : '',
      me = this.find(id),
      all = (this.d.thanks ??= []);
    if (!l || l.n !== n || !me || !this.find(to) || all.some(t => t.n === n && t.from === id)) return false;
    all.push({ id: `${Math.floor(now)}-${n}-${id}`, n: l.n, from: id, to, name: me.name });
    return true;
  }
  /** Their phone has booked it. */
  took(id: string, which: string): boolean {
    const t = this.d.thanks?.find(x => x.to === id && x.id === which && !x.got);
    if (t) t.got = true;
    return !!t;
  }

  /** Lets somebody in, or back in. `make`: opens the lobby if there is none. */
  join(key: string, name: string, make: boolean, now: number, o: Worn = {}): Person | Sorry {
    const d = this.d,
      old = d.people.find(p => p.key === key);
    if (old) {
      if (o.look) dress(old, o);
      old.here = true;
      old.apart = false;
      old.name = name;
      old.since = now;
      if (this.rival(old.id)?.here) d.meet++;
      return old;
    }
    if (!d.people.length && !make) return 'gone';
    if (d.people.length >= MOST[d.kind]) return 'full';
    const p: Person = { id: `p${++d.ids}`, key, name, here: true, ready: false, wins: 0, since: now, look: 'hero', hand: 1 };
    if (o.look) dress(p, o);
    this.change(now, () => {
      d.people.push(p);
      if (d.rest && d.people.length > 2) this.turn();
    });
    return p;
  }
  /** Somebody would like to be friends with somebody else here. 'both': the other one has said so as well. */
  befriend(id: string, who: string): 'asked' | 'both' | null {
    const d = this.d,
      me = this.find(id),
      p = this.find(who);
    if (d.kind !== 'lobby' || !me?.desk || !p || p === me) return null;
    const l = (d.asks ??= []);
    if (p.desk && l.some(a => a.from === who && a.to === id)) return 'both';
    if (l.some(a => a.from === id && a.to === who)) return null;
    l.push({ from: id, to: who });
    return 'asked';
  }
  /** It is written down on both desks, or could not be. */
  befriended(id: string, who: string, ok: boolean) {
    const d = this.d;
    d.asks = (d.asks ?? []).filter(a => !(a.from === id && a.to === who) && !(a.from === who && a.to === id));
    if (ok && !this.pals(id).includes(who)) (d.pals ??= []).push([id, who]);
  }
  /** Rather not. The other one is not told, and cannot ask again in this lobby. */
  refuse(id: string, who: string): boolean {
    const a = (this.d.asks ?? []).find(x => x.from === who && x.to === id && !x.no);
    if (a) a.no = true;
    return !!a;
  }
  private pals(id: string) {
    return (this.d.pals ?? []).flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
  }
  /** Something else to wear, or the other hand. Returns whether anything has changed. */
  wear(id: string, o: Worn): boolean {
    const p = this.find(id);
    if (!p) return false;
    const was = [p.look, p.hand, p.pet].join();
    dress(p, o);
    return was !== [p.look, p.hand, p.pet].join();
  }
  /** The line broke. Their place is kept for a while. */
  away(id: string, now: number) {
    const p = this.find(id);
    if (p?.here) {
      p.here = false;
      p.since = now;
    }
    if (!this.d.people.some(x => x.here)) this.d.empty = now;
  }
  /** Went to another app, or is back. Returns whether anything has changed. */
  apart(id: string, on: boolean, now: number): boolean {
    const p = this.find(id);
    if (!p?.here || !!p.apart === on) return false;
    p.apart = on;
    p.since = now;
    return true;
  }
  /** One of the two says that nothing goes on: both introduce themselves again. Returns whether there is somebody to do it with. */
  again(id: string): boolean {
    if (!this.find(id)?.here || !this.rival(id)?.here) return false;
    this.d.meet++;
    return true;
  }
  leave(id: string, now: number) {
    this.change(now, () => {
      this.d.people = this.d.people.filter(p => p.id !== id);
    });
    this.forget();
    if (!this.d.people.some(x => x.here)) this.d.empty = now;
  }
  ready(id: string, pair: number, on = true, now = 0) {
    const p = this.find(id);
    if (!p || pair !== this.d.pair || !this.rival(id)) return;
    const out = !on && this.d.started;
    if (p.ready === on && !!p.out === out) return;
    p.ready = on;
    p.out = out;
    if (!on) p.since = now;
  }
  /** Play begins, or goes on after a stop. Both players say so. */
  started(id: string, pair: number, o: { n?: unknown; first?: unknown; points?: unknown } & Worn = {}) {
    const d = this.d,
      p = this.find(id);
    if (!p || pair !== d.pair || !this.rival(id) || this.old(o.n)) return;
    if (d.rest || !d.started) d.score = [0, 0];
    d.rest = false;
    d.started = true;
    p.out = false;
    dress(p, o);
    if (p === d.people[0]) {
      d.first = o.first === 1 ? 1 : 0;
      d.plays = isLength(o.points) ? o.points : USUAL;
      d.go++;
    }
  }
  /** The score as this player sees it. */
  scored(id: string, pair: number, me: number, you: number): boolean {
    const d = this.d;
    if (pair !== d.pair || !this.rival(id)) return false;
    d.score = d.people[0]!.id === id ? [me, you] : [you, me];
    return true;
  }
  /** Both players report the end; the first report counts. */
  over(id: string, pair: number, won: boolean, now: number, score: [number, number] = [0, 0], n?: unknown) {
    const d = this.d,
      me = this.find(id),
      other = this.rival(id);
    if (pair !== d.pair || !me || !other || d.rest || !d.started || this.old(n)) return;
    d.done = Number.isInteger(n) ? (n as number) : d.done;
    const w = won ? me : other,
      l = won ? other : me,
      [a, b] = score[0] !== score[1] ? score : d.score;
    w.wins++;
    d.last = { n: (d.last?.n ?? 0) + 1, won: w.id, lost: l.id, names: [w.name, l.name], score: [Math.max(a, b), Math.min(a, b)] };
    this.forget();
    d.streak = d.streak.id === w.id ? { id: w.id, n: d.streak.n + 1 } : { id: w.id, n: 1 };
    d.rest = true;
    d.started = false;
    for (const p of d.people) p.ready = p.out = false;
    if (this.waiting().length) this.change(now, () => this.turn());
  }
  private old(n: unknown) {
    return Number.isInteger(n) && (n as number) <= (this.d.done ?? -1);
  }
  /** Winner first, then the next one who is there, the loser last. */
  private turn() {
    const d = this.d,
      t = this.two!,
      w = d.streak.id === t[1].id ? t[1] : t[0],
      l = w === t[0] ? t[1] : t[0],
      next = this.waiting()[0];
    if (!next) return;
    d.people = [w, next, ...d.people.filter(p => p !== w && p !== l && p !== next), l];
  }
  /** Does something to the line and notices whether two others play now. */
  private change(now: number, f: () => void) {
    const d = this.d,
      was = this.two
        ?.map(p => p.id)
        .sort()
        .join();
    f();
    const t = this.two,
      is = t
        ?.map(p => p.id)
        .sort()
        .join();
    if (!this.find(d.host)) d.host = this.host;
    if (was === is) return;
    d.pair++;
    d.done = -1;
    d.rest = d.started = false;
    d.score = [0, 0];
    for (const p of d.people) p.ready = p.out = false;
    if (t) {
      for (const p of t) if (p.here) p.since = now;
      if (t[0].here && t[1].here) d.meet++;
    }
  }

  /** Nothing stays of those who have gone. */
  private forget() {
    const d = this.d;
    if (d.asks) d.asks = d.asks.filter(a => this.find(a.from) && this.find(a.to));
    // What was booked is only kept until the next match is over, so that nobody gives it twice.
    if (d.thanks) d.thanks = d.thanks.filter(t => this.find(t.to) && (!t.got || t.n === d.last?.n));
    if (d.pals) d.pals = d.pals.filter(([a, b]) => this.find(a) && this.find(b));
  }

  /** One of the two who could play, but sits in the lobby: has not tapped "Play", or has left the match. */
  private idle(p: Person) {
    return this.d.started ? !!p.out : !p.ready;
  }
  /** Deadlines: whoever keeps the others waiting loses their turn. Returns whether anything has changed. */
  tick(now: number): boolean {
    const d = this.d,
      before = JSON.stringify(d.people.map(p => p.id));
    this.change(now, () => {
      d.people = d.people.filter(
        (p, i) => p.here || now - p.since < (i < 2 && d.kind === 'lobby' ? WAIT.room : d.kind === 'random' ? WAIT.player : WAIT.line),
      );
      for (const p of this.two ?? []) {
        const next = this.waiting()[0],
          late = !p.here || p.apart ? now - p.since >= WAIT.player : this.idle(p) && now - p.since >= WAIT.ready;
        if (next && late) {
          const i = d.people.indexOf(p);
          d.people = d.people.filter(x => x !== p && x !== next);
          d.people.splice(i, 0, next);
          d.people.push(p);
        }
      }
    });
    this.forget();
    return before !== JSON.stringify(d.people.map(p => p.id));
  }
  /** When to look at the deadlines again. */
  next(now: number): number {
    const d = this.d;
    if (!d.people.some(p => p.here)) return Math.max(now + 1, d.empty + WAIT.room);
    let t = now + WAIT.room;
    const w = this.waiting().length > 0;
    d.people.forEach((p, i) => {
      if (!p.here) t = Math.min(t, p.since + (d.kind === 'random' || (i < 2 && w) ? WAIT.player : i < 2 ? WAIT.room : WAIT.line));
      else if (i < 2 && w && p.apart) t = Math.min(t, p.since + WAIT.player);
      else if (i < 2 && w && this.idle(p)) t = Math.min(t, p.since + WAIT.ready);
    });
    return Math.max(now + 1, t);
  }
  /** Nobody has been here for long. */
  dead(now: number) {
    return !this.d.people.some(p => p.here) && now - this.d.empty >= WAIT.room - 1;
  }

  view(you: string): View {
    const d = this.d;
    return {
      room: 'state',
      kind: d.kind,
      you,
      pair: d.pair,
      meet: d.meet,
      rest: d.rest,
      started: d.started,
      streak: d.streak,
      score: d.score,
      first: d.first,
      go: d.go,
      host: this.host,
      title: d.title,
      arena: d.arena,
      to: d.to ?? USUAL,
      plays: d.plays ?? USUAL,
      thanks: (d.thanks ?? []).filter(t => t.to === you && !t.got).map(({ id, name }) => ({ id, name: d.kind === 'lobby' ? name : '' })),
      thanked: Math.max(0, ...(d.thanks ?? []).filter(t => t.from === you).map(t => t.n)),
      last: d.last,
      asks: (d.asks ?? []).filter(a => a.to === you && !a.no).map(a => a.from),
      asked: (d.asks ?? []).filter(a => a.from === you).map(a => a.to),
      pals: this.pals(you),
      people: d.people.map(({ id, name, here, apart = false, ready, wins, look = 'hero', hand = 1, pet = '', desk = '' }) => ({
        id,
        name,
        here,
        apart: here && apart,
        ready,
        wins,
        look,
        hand,
        pet: d.kind === 'lobby' ? pet : '',
        desk: d.kind === 'lobby' ? desk : '',
      })),
    };
  }
}
