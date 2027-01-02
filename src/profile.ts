// What a player builds up over the days: experience and levels, coins and style points to spend, and goals for every day.
// It only listens to the match and adds up. It has no influence on the ball, knows no browser, and is told what day it is.
import type { GameEvent } from './core/match.ts';
import { RUN } from './core/run.ts';
import { isStyle, smashes, type Grade, type ShotKind, type Style } from './core/shots.ts';

/** What everything brings: xp for the level, coins for the locker. Style points come from style shots and from nothing else. */
export const PAY = {
  land: 1,
  point: 5,
  done: 8,
  won: 15,
  /** Experience for a style shot that lands. Its style points are in WORTH. */
  flair: 2,
  easy: { xp: 40, coins: 15 },
  medium: { xp: 70, coins: 25 },
  hard: { xp: 100, coins: 35 },
  top: { xp: 130, coins: 50 },
  /** Coins for a new level, for a point or an opponent beaten, and for a match that is won. */
  level: 40,
  beat: 1,
  win: 5,
  /** Coins for Respect from the other player after a match online, and for how many a day: two friends could farm them with quick matches. */
  respect: 10,
  respects: 10,
  /** For becoming National Champion, once for ever. */
  crown: { xp: 500, coins: 300, style: 100 },
} as const;
/** What a style shot has answered: the harder the ball, the more it is worth. */
export type Answered = 'easy' | 'serve' | 'fast' | 'smash';
/** From this speed on (60 km/h on the screen) a ball leaves about 0.65 seconds. */
export const FAST = 5.5;
/** The speed of a ball as it stands on the screen. */
export const kmh = (v: number) => Math.round(v * 11);
/** Style points for a style shot that lands, and for one that is timed perfectly as well. */
export const WORTH: Readonly<Record<Answered, { good: number; perfect: number }>> = {
  easy: { good: 1, perfect: 2 },
  serve: { good: 2, perfect: 3 },
  fast: { good: 2, perfect: 3 },
  smash: { good: 3, perfect: 5 },
};
const kindOf = (shot: ShotKind, speed: number): Answered =>
  smashes(shot) ? 'smash' : shot === 'serve' ? 'serve' : speed >= FAST ? 'fast' : 'easy';
/** So many style shots in one match or one run, and the style points of the first 20 count so many times. Whoever masters them earns the most,
 *  but a run that never ends does not bring more by the minute than a match: every further one counts once. */
export const MOST = 20;
export const TIMES: readonly (readonly [shots: number, times: number])[] = [
  [20, 5],
  [15, 4],
  [10, 3],
  [5, 2],
];
export const times = (shots: number) => TIMES.find(([n]) => shots >= n)?.[1] ?? 1;
/** How many more style shots until everything counts more, or null at the top. */
export const further = (shots: number) => {
  const l = TIMES.filter(([n]) => n > shots);
  return l.length ? l.at(-1)![0] - shots : null;
};

// ---- levels ----------------------------------------------------------------------------------------------------------

/** Experience from level n to the next one: a little more every time, up to level 50. After that every level takes the same. */
export const step = (n: number) => 200 + 40 * (Math.min(n, 50) - 1);
export interface Standing {
  n: number;
  into: number;
  of: number;
}
export function standing(xp: number): Standing {
  let n = 1,
    left = Math.max(0, Math.floor(xp));
  while (left >= step(n)) left -= step(n++);
  return { n, into: left, of: step(n) };
}
/** All the experience it takes to reach level n. */
export function upTo(n: number) {
  let xp = 0;
  for (let i = 1; i < n; i++) xp += step(i);
  return xp;
}

// ---- goals -----------------------------------------------------------------------------------------------------------

/** What is counted during a day. Those in BEST are the best of the day, the others are added up. Only add at the end. */
export const COUNTS = [
  'land',
  'perfect',
  'won',
  'games',
  'tour',
  'chop',
  'curve',
  'block',
  'lob',
  'drop',
  'power',
  'smash',
  'turnaround',
  'snake',
  'corner',
  'row',
  'mult',
  'run',
  'jump',
  'style',
  'hard',
] as const;
export type Count = (typeof COUNTS)[number];
const BEST: ReadonlySet<Count> = new Set<Count>(['row', 'mult', 'run']);
export type Tier = 'easy' | 'medium' | 'hard' | 'top';
export interface Goal {
  id: string;
  tier: Tier;
  text: string;
  of: Count;
  need: number;
  /** Offered from this level on, and up to that one. */
  from: number;
  till: number;
}
type Rung = [need: number, tier: Tier, from?: number, till?: number];
const ladder = (of: Count, text: (n: number) => string, from: number, ...l: Rung[]): Goal[] =>
  l.map(([need, tier, a = from, b = Infinity]) => ({
    id: `${of}${need}`,
    tier,
    text: text(need),
    of,
    need,
    from: Math.max(from, a),
    till: b,
  }));
const many =
  (one: string, more = `${one}s`) =>
  (n: number) =>
    `Land ${n === 1 ? `a ${one}` : `${n} ${more}`}`;
/** One ladder for everything that is counted. The level of the player decides which rungs are offered. Every goal can be reached alone, in the
 *  endless rally or on the tour. Their ids are in saved games: add as many as you like, never change or remove one. */
export const GOALS: readonly Goal[] = [
  ...ladder(
    'land',
    n => `Land ${n} balls`,
    1,
    [40, 'easy', 1, 9],
    [60, 'easy', 1, 19],
    [100, 'medium', 1, 9],
    [120, 'easy', 20],
    [180, 'medium', 5, 34],
    [250, 'medium', 35],
    [320, 'hard', 10],
    [450, 'top', 20],
  ),
  ...ladder(
    'perfect',
    n => `Hit ${n} balls perfectly`,
    1,
    [8, 'easy', 1, 9],
    [12, 'easy'],
    [25, 'medium', 1, 9],
    [40, 'medium', 5],
    [65, 'hard', 10, 34],
    [90, 'hard', 20],
    [130, 'top', 20],
  ),
  ...ladder('won', n => `Win ${n} points`, 1, [5, 'easy', 1, 19], [8, 'easy', 5], [12, 'medium'], [25, 'hard', 10], [40, 'top', 20]),
  ...ladder('chop', many('chop'), 1, [5, 'easy', 1, 9], [10, 'easy', 3], [20, 'medium'], [35, 'hard', 10]),
  ...ladder('curve', many('curve'), 1, [5, 'easy', 1, 9], [10, 'easy', 3], [25, 'medium'], [45, 'hard', 10]),
  ...ladder('block', many('block'), 1, [3, 'easy', 1, 9], [6, 'easy'], [14, 'medium', 5]),
  ...ladder('lob', many('lob'), 1, [2, 'easy', 1, 9], [4, 'easy'], [10, 'medium', 5]),
  ...ladder('drop', many('drop shot'), 1, [2, 'easy', 1, 9], [4, 'easy'], [10, 'medium', 5]),
  ...ladder('games', n => `Finish ${n} matches or runs`, 1, [2, 'easy'], [4, 'medium'], [7, 'hard', 20]),
  ...ladder('corner', n => `Land ${n} balls in the corners`, 1, [8, 'easy'], [20, 'medium'], [40, 'hard', 10], [70, 'top', 35]),
  ...ladder('power', many('power drive'), 1, [4, 'easy'], [10, 'medium', 3], [20, 'hard', 10]),
  ...ladder('smash', many('smash', 'smashes'), 1, [2, 'easy', 1, 14], [5, 'medium'], [12, 'hard', 10], [20, 'top', 20]),
  ...ladder(
    'row',
    n => `Return ${n} balls in a row`,
    1,
    [10, 'easy', 1, 9],
    [15, 'medium', 1, 19],
    [25, 'hard', 5, 34],
    [40, 'hard', 15],
    [60, 'top', 20],
  ),
  ...ladder('mult', n => `Reach ×${n} in the endless rally`, 1, [3, 'easy', 1, 9], [5, 'medium'], [8, 'hard', 10]),
  ...ladder('run', n => `Beat ${n} opponents in one run`, 1, [2, 'easy', 1, 14], [4, 'medium'], [7, 'hard', 10], [12, 'top', 30]),
  ...ladder('tour', n => `Win ${n === 1 ? 'a match' : `${n} matches`} on the tour`, 1, [1, 'medium'], [2, 'hard', 5], [4, 'top', 20]),
  // For show: first once the basics sit, and the hard ones later.
  ...ladder(
    'turnaround',
    n => (n === 1 ? 'Land a shot around the world' : `Land ${n} shots around the world`),
    3,
    [1, 'easy', 3, 19],
    [3, 'medium'],
    [6, 'hard', 8],
    [12, 'top', 20],
  ),
  ...ladder('snake', many('snake'), 3, [1, 'easy', 3, 19], [2, 'medium'], [4, 'hard', 8], [8, 'top', 20]),
  ...ladder('jump', many('jump smash', 'jump smashes'), 6, [1, 'medium', 6, 24], [3, 'hard', 10], [6, 'top', 20]),
  ...ladder('style', many('style shot'), 5, [4, 'medium', 5, 24], [10, 'hard', 12], [20, 'top', 20]),
  ...ladder(
    'hard',
    n =>
      n === 1 ? 'Land a style shot against a serve, a fast ball or a smash' : `Land ${n} style shots against serves, fast balls or smashes`,
    12,
    [1, 'medium', 12, 29],
    [3, 'hard', 15],
    [6, 'top', 25],
  ),
];
const byId = new Map(GOALS.map(g => [g.id, g]));
export const goalOf = (id: string) => byId.get(id);

/** How many goals of which kind there are in a day, from which level on, and the coins for finishing all of them. */
export const PLANS: readonly { from: number; mix: readonly Tier[]; all: number }[] = [
  { from: 1, mix: ['easy', 'easy', 'easy', 'medium'], all: 25 },
  { from: 5, mix: ['easy', 'easy', 'medium', 'medium', 'medium'], all: 30 },
  { from: 10, mix: ['easy', 'easy', 'medium', 'medium', 'hard', 'hard'], all: 40 },
  { from: 20, mix: ['easy', 'medium', 'medium', 'medium', 'hard', 'hard', 'top'], all: 50 },
  { from: 35, mix: ['easy', 'medium', 'medium', 'medium', 'hard', 'hard', 'top', 'top'], all: 60 },
];
export const planAt = (level: number) => PLANS.findLast(p => level >= p.from) ?? PLANS[0]!;
/** So many goals a day can be exchanged for others. */
export const swapsAt = (level: number) => (level >= 20 ? 2 : 1);

/** Days since 1970, or null if it is no date. */
const number = (date: string): number | null => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date);
  return m ? Math.floor(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) / 864e5) : null;
};
/** The day it is here, in words that can be compared. */
/** The Monday of the week that this day is in. */
export const monday = (date: string): string => {
  const n = number(date);
  if (n === null) return '';
  const d = new Date((n - ((n + 3) % 7)) * 864e5);
  return d.toISOString().slice(0, 10);
};
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The same for everybody on this day, in an order that looks like none. */
const mixed = (date: string, id: string) => {
  let h = 2166136261;
  for (const c of date + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
};
/** What can be offered on this day, the best choice first: what was not there the day before (`last`), and is counted differently. */
function offers(tier: Tier, date: string, level: number, last: readonly string[]): Goal[] {
  const kinds = new Set(last.map(id => byId.get(id)?.of)),
    stale = (g: Goal) => (last.includes(g.id) ? 2 : kinds.has(g.of) ? 1 : 0);
  return GOALS.filter(g => g.tier === tier && level >= g.from && level <= g.till).sort(
    (a, b) => stale(a) - stale(b) || mixed(date, a.id) - mixed(date, b.id),
  );
}
/** The goals of a day for somebody at this level, never two that count the same. have: those that are there already. */
export function goalsOf(date: string, level: number, last: readonly string[] = [], have: readonly string[] = []): Goal[] {
  const l = have.map(id => byId.get(id)!),
    left = [...planAt(level).mix];
  for (const g of l) {
    const i = left.indexOf(g.tier);
    left.splice(i < 0 ? 0 : i, 1);
  }
  // The hard ones choose first: there are the fewest of them.
  for (const t of [...left].reverse()) {
    const g = offers(t, date, level, last).find(g => !l.some(x => x.of === g.of));
    if (g) l.push(g);
  }
  const at: Tier[] = ['easy', 'medium', 'hard', 'top'];
  return l.sort((a, b) => at.indexOf(a.tier) - at.indexOf(b.tier));
}

// ---- what is kept ----------------------------------------------------------------------------------------------------

export interface Day {
  date: string;
  goals: string[];
  done: string[];
  /** So many of them have been exchanged for others. */
  swapped: number;
  /** All of them were reached, and that was paid for. */
  all: boolean;
  n: Partial<Record<Count, number>>;
}
export interface Me {
  xp: number;
  coins: number;
  style: number;
  /** What was bought in the locker. */
  own: string[];
  day: Day;
  /** Up to which level the player has seen what it brought. */
  seen: number;
  /** Everything that is counted for ever, for the titles. */
  life: Partial<Record<Life, number>>;
}
/** What is counted for ever. hard: style shots against a serve, a fast ball or a smash. five: those worth 5. row: the most returns in a row. sweep: matches won without losing a point. champion: everybody on the tour is beaten, at most 1. Only add at the end. */
export const LIFE = [
  'style',
  'turnaround',
  'snake',
  'jump',
  'smash',
  'perfect',
  'hard',
  'five',
  'row',
  'sweep',
  'care',
  'respect',
  'champion',
] as const;
export type Life = (typeof LIFE)[number];
const blank = (): Day => ({ date: '', goals: [], done: [], swapped: 0, all: false, n: {} });
export const newMe = (): Me => ({ xp: 0, coins: 0, style: 0, own: [], day: blank(), seen: 1, life: {} });

/** Whoever has played before there were levels does not begin at nothing. At most level 5. */
export function headStart(o: { learned: boolean; stars: number; played: number }): Me {
  const xp = Math.min(upTo(5), (o.learned ? 60 : 0) + o.stars * 30 + Math.min(30, o.played) * 12),
    n = standing(xp).n;
  return { ...newMe(), xp, coins: (n - 1) * PAY.level, seen: 1 };
}

/** In a saved game the coins stand where the style points stood before there were coins: the same prices, and a tab with an older game cannot
 *  spoil anything. The style points of today and the counts for ever lie beside it (`points`, `life`), where an older game leaves them alone. Whoever has none yet gets a tenth of what they had, on top. */
export const flat = ({ coins, style, life, ...me }: Me) => ({ me: { ...me, style: coins }, points: style, life });
/** From a saved game: only what has the right kind. */
export function readMe(x: unknown, points?: unknown, life?: unknown): Me | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>,
    whole = (v: unknown, most: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(most, Math.max(0, Math.floor(v))) : 0),
    words = (v: unknown, most: number) =>
      Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && s.length < 24))].slice(0, most) : [];
  const d = (typeof o.day === 'object' && o.day !== null ? o.day : {}) as Record<string, unknown>,
    day = blank(),
    n = (typeof d.n === 'object' && d.n !== null ? d.n : {}) as Record<string, unknown>;
  if (typeof d.date === 'string' && number(d.date) !== null) {
    day.date = d.date;
    day.goals = words(d.goals, 8).filter(g => byId.has(g));
    day.done = words(d.done, 12).filter(g => byId.has(g));
    day.swapped = d.swapped === true ? 1 : whole(d.swapped, 9);
    day.all = d.all === true;
    for (const k of COUNTS) {
      const v = whole(n[k], 1e6);
      if (v) day.n[k] = v;
    }
    // From before there were more than three: those of today stay, and others join them.
    if (day.goals.length < 4) day.goals = goalsOf(day.date, standing(whole(o.xp, 1e7)).n, [], day.goals).map(g => g.id);
  }
  const ever: Me['life'] = {},
    l = (typeof life === 'object' && life !== null ? life : {}) as Record<string, unknown>;
  for (const k of LIFE) {
    const v = whole(l[k], 1e7);
    if (v) ever[k] = v;
  }
  const xp = whole(o.xp, 1e7),
    coins = whole(o.style, 1e6);
  return {
    xp,
    coins,
    style: points === undefined ? Math.floor(coins / 10) : whole(points, 1e6),
    own: words(o.own, 200),
    day,
    seen: Math.max(1, Math.min(standing(xp).n, whole(o.seen, 1e4))),
    life: ever,
  };
}

// ---- listening to a match --------------------------------------------------------------------------------------------

export type Gain =
  | {
      type: 'style';
      /** Style points that this shot has brought, with everything that now counts more. */
      n: number;
      shot: Style;
      /** The ball it has answered. */
      off: Answered;
      /** The how manieth style shot of this match, and how many times they count. */
      shots: number;
      times: number;
      /** They count more from this one on. */
      up: boolean;
    }
  | { type: 'goal'; goal: Goal /** It was the last one of today: so many coins on top. */; all: number }
  | { type: 'level'; n: number }
  | { type: 'life'; of: Life; was: number; n: number };
/** What a match or a run has brought, for the card at its end. */
export interface Haul {
  from: Standing;
  to: Standing;
  xp: number;
  coins: number;
  style: number;
  /** Style shots that have landed, what they are worth by themselves, and how many times they count. */
  shots: number;
  raw: number;
  times: number;
  goals: Goal[];
}

export class Profile {
  me: Me;
  /** What day it is. Set from outside before anything is counted. */
  private today: () => string;
  private shot: { kind: ShotKind; grade: Grade; off: Answered } | null = null;
  /** The ball that is on its way to this player. */
  private ball: Answered = 'easy';
  private row = 0;
  private landed = 0;
  private out: Gain[] = [];
  /** Since the match or the run began. */
  private got = 0;
  private coins = 0;
  private style = 0;
  private shots = 0;
  private raw = 0;
  /** Of those after the first 20. */
  private more = 0;
  private met: Goal[] = [];
  constructor(me: Me, today: () => string) {
    this.me = me;
    this.today = today;
  }

  get level() {
    return standing(this.me.xp).n;
  }
  /** Those of today, how far each one is, and whether it is done. */
  get goals(): { goal: Goal; n: number; done: boolean }[] {
    const d = this.day();
    return d.goals.map(id => {
      const g = byId.get(id)!,
        done = d.done.includes(id);
      return { goal: g, n: done ? g.need : Math.min(g.need, d.n[g.of] ?? 0), done };
    });
  }

  /** At midnight there are new goals. A clock that jumps back by a day (somebody has travelled) changes nothing. */
  private day(): Day {
    const d = this.me.day,
      date = this.today(),
      a = number(d.date),
      b = number(date);
    if (b === null || d.date === date || (a !== null && b < a && a - b < 2)) return d;
    return (this.me.day = { ...blank(), date, goals: goalsOf(date, this.level, d.goals).map(g => g.id) });
  }

  /** How many goals can still be exchanged today. */
  get swaps() {
    return Math.max(0, swapsAt(this.level) - this.day().swapped);
  }
  /** Another goal, just as hard, instead of this one. Never one that is reached already. */
  swap(id: string): boolean {
    const d = this.day(),
      i = d.goals.indexOf(id),
      g = byId.get(id);
    if (i < 0 || !g || !this.swaps || d.done.includes(id)) return false;
    const others = d.goals.filter(x => x !== id).map(x => byId.get(x)!.of),
      next = offers(g.tier, d.date, this.level, d.goals).find(x => !others.includes(x.of) && x.of !== g.of && (d.n[x.of] ?? 0) < x.need);
    if (!next) return false;
    d.goals[i] = next.id;
    d.swapped++;
    return true;
  }

  /** A match or a run begins. */
  begin() {
    this.shot = null;
    this.ball = 'easy';
    this.row = this.landed = this.coins = this.style = this.shots = this.raw = this.more = this.got = 0;
    this.met = [];
  }
  haul(): Haul {
    const xp = this.me.xp;
    return {
      from: standing(xp - this.got),
      to: standing(xp),
      xp: this.got,
      coins: this.coins,
      style: this.style,
      shots: this.shots,
      raw: this.raw + this.more,
      times: times(this.shots),
      goals: this.met,
    };
  }

  /** With every event of a match that this player plays, as side 0. */
  on(e: GameEvent): Gain[] {
    this.out = [];
    switch (e.type) {
      case 'hit':
        if (e.side === 0) this.shot = { kind: e.shot, grade: e.grade, off: this.ball };
        else {
          this.shot = null;
          this.ball = kindOf(e.shot, e.speed);
        }
        break;
      case 'refined':
        if (e.side === 0 && this.shot) this.shot.kind = e.shot;
        break;
      // The first bounce over there, not the second.
      case 'bounce':
        if (e.side === 1 && this.shot) {
          this.lands(this.shot, e.x);
          this.shot = null;
        }
        break;
      case 'point':
        this.shot = null;
        if (e.winner !== 0) {
          this.row = 0;
          break;
        }
        this.count('won');
        this.pay(PAY.beat);
        this.gain(PAY.point);
        break;
      default:
        break;
    }
    return this.out;
  }
  /** The match or the run is over. Whoever gives it away has not landed much, and gets as little. */
  finish(o: { won: boolean; tour?: boolean /** Without losing a point. */; sweep?: boolean }): Gain[] {
    this.out = [];
    if (this.landed >= 5) {
      if (o.won && o.sweep) this.ever('sweep');
      this.count('games');
      if (o.won && o.tour) this.count('tour');
      if (o.won) this.pay(PAY.win);
    }
    this.gain(Math.min(this.landed, o.won ? PAY.won : PAY.done));
    return this.out;
  }
  /** The best of the day: the multiplier, or the opponents beaten in one run. */
  best(what: 'mult' | 'run', n: number): Gain[] {
    this.out = [];
    this.count(what, n);
    return this.out;
  }

  private lands(s: { kind: ShotKind; grade: Grade; off: Answered }, x: number) {
    const k = s.kind;
    this.landed++;
    this.gain(PAY.land);
    if (isStyle(k)) {
      this.gain(PAY.flair);
      this.flair(k, s.off, s.grade === 'perfect');
    }
    this.count('land');
    if (s.grade === 'perfect') {
      this.count('perfect');
      this.ever('perfect');
    }
    if (smashes(k)) this.ever('smash');
    if (Math.abs(x) >= RUN.cornerX) this.count('corner');
    if (k !== 'serve') {
      this.count('row', ++this.row);
      if (this.row > (this.me.life.row ?? 0)) this.ever('row');
      if (k !== 'drive') this.count(k);
    }
  }
  /** As soon as they count more, all those of this match do: what is missing comes with this shot. */
  private flair(shot: Style, off: Answered, perfect: boolean) {
    this.count('style');
    this.ever('style');
    this.ever(shot);
    if (off !== 'easy') {
      this.count('hard');
      this.ever('hard');
    }
    const was = times(this.shots),
      now = times(++this.shots),
      one = WORTH[off][perfect ? 'perfect' : 'good'];
    if (one === WORTH.smash.perfect) this.ever('five');
    if (this.shots > MOST) this.more += one;
    else this.raw += one;
    const n = this.raw * now + this.more - this.style;
    this.style += n;
    this.me.style += n;
    this.out.push({ type: 'style', n, shot, off, shots: this.shots, times: now, up: now > was });
  }
  private ever(k: Life) {
    const was = this.me.life[k] ?? 0;
    this.me.life[k] = was + 1;
    this.out.push({ type: 'life', of: k, was, n: was + 1 });
  }
  private pay(coins: number) {
    this.me.coins += coins;
    this.coins += coins;
  }
  private count(k: Count, n = 1) {
    const d = this.day();
    d.n[k] = BEST.has(k) ? Math.max(d.n[k] ?? 0, n) : (d.n[k] ?? 0) + n;
    for (const id of d.goals) {
      const g = byId.get(id)!;
      if (g.of !== k || d.n[k]! < g.need || d.done.includes(id)) continue;
      d.done.push(id);
      this.met.push(g);
      this.pay(PAY[g.tier].coins);
      let all = 0;
      if (!d.all && d.goals.every(x => d.done.includes(x))) {
        d.all = true;
        this.pay((all = planAt(this.level).all));
      }
      this.out.push({ type: 'goal', goal: g, all });
      this.gain(PAY[g.tier].xp);
    }
  }
  private gain(xp: number) {
    const a = this.level;
    this.me.xp += xp;
    this.got += xp;
    for (let n = a + 1, b = this.level; n <= b; n++) {
      this.pay(PAY.level);
      this.out.push({ type: 'level', n });
    }
  }

  /** Somebody has looked after their pet. won: a whole week of it is done, top: at the most there is. */
  tend(xp: number, coins: number, top: boolean): Gain[] {
    this.out = [];
    this.pay(coins);
    this.gain(xp);
    if (top) this.ever('care');
    return this.out;
  }

  /** Somebody has given this player Respect. paid: how many have brought coins today. Returns what this one brings. */
  honoured(paid: number): number {
    this.out = [];
    const coins = paid < PAY.respects ? PAY.respect : 0;
    this.ever('respect');
    this.pay(coins);
    return coins;
  }

  /** Everybody on the tour is beaten. Only the first time brings something. */
  crown(): Gain[] {
    this.out = [];
    if (this.me.life.champion) return this.out;
    this.ever('champion');
    this.pay(PAY.crown.coins);
    this.style += PAY.crown.style;
    this.me.style += PAY.crown.style;
    this.gain(PAY.crown.xp);
    return this.out;
  }

  /** Buys something with coins or with style points, if there is enough of them. */
  buy(id: string, price: number, by: 'coins' | 'style'): boolean {
    if (this.me.own.includes(id) || !(price > 0) || this.me[by] < price) return false;
    this.me[by] -= price;
    this.me.own.push(id);
    return true;
  }
}
