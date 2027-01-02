// What the phone remembers: settings, progress on the tour, and how late this player's swipes arrive.
import { EMOTES, PINS } from '../emotes.ts';
import { flat, headStart, newMe, readMe, type Me } from '../profile.ts';
import { readBorn, type Born } from './age.ts';
import { newCare, readCare, type Care } from '../care.ts';
import { PARTS, PLAIN, put, read, write } from '../wardrobe.ts';
export interface Settings {
  tilt: 'low' | 'mid' | 'high';
  /** Turn = place (like leaning) or turn = speed (like steering a car). */
  style: 'lean' | 'steer';
  feet: 'full' | 'some' | 'none';
  level: 'easy' | 'normal' | 'pro';
  ring: 'on' | 'fade' | 'off';
  swipe: 'short' | 'normal' | 'long';
  hand: 'right' | 'left';
  sound: number;
  music: number;
  buzz: boolean;
  calm: boolean;
  /** Faces, phrases and moves between the points: on offer, and shown when the other player uses them. */
  chat: boolean;
  picture: 'auto' | 'sharp' | 'fast';
}
export const DEFAULTS: Settings = {
  tilt: 'mid',
  style: 'lean',
  feet: 'some',
  level: 'normal',
  ring: 'on',
  swipe: 'normal',
  hand: 'right',
  sound: 0.8,
  music: 0.5,
  buzz: true,
  calm: false,
  chat: true,
  picture: 'auto',
};
/** The words each setting may have. Anything else in an old or broken file is ignored. */
const WORDS: { [K in keyof Settings]?: readonly Settings[K][] } = {
  tilt: ['low', 'mid', 'high'],
  style: ['lean', 'steer'],
  feet: ['full', 'some', 'none'],
  level: ['easy', 'normal', 'pro'],
  ring: ['on', 'fade', 'off'],
  swipe: ['short', 'normal', 'long'],
  hand: ['right', 'left'],
  picture: ['auto', 'sharp', 'fast'],
};
/** The best run of the endless rally. Every value is the best one ever, not necessarily from the same run. */
export interface Best {
  score: number;
  returns: number;
  streak: number;
  mult: number;
  beaten: number;
}
export type Level = Settings['level'];
export const LEVELS: readonly Level[] = ['easy', 'normal', 'pro'];
export interface Saved {
  settings: Settings;
  /** Stars per opponent, 1 to 3. Beaten means at least one. */
  stars: Record<string, number>;
  /** Endless rally: the most returns in one run, on any difficulty. */
  best: number;
  /** Records, one set per difficulty: a relaxed run should not make a normal one look small. */
  runs: Partial<Record<Level, Best>>;
  played: number;
  learned: boolean;
  /** How often a tip has been shown, so that it stops one day. */
  seen: { high: number; short: number; zone: number; trick: number; turn: number; snake: number; serve: number };
  lag: number;
  racket: string;
  /** The stickers next to the button of the tray. */
  pins: number[];
  /** What friends see in a lobby. Empty until the player has chosen one. */
  name: string;
  /** Experience, coins and style points, what was bought, and the goals of the day. */
  me: Me;
  /** What this player wears, as the code of wardrobe.ts. `racket` says the same about the racket to older games. */
  outfit: string;
  /** When the pet was looked after, and the goal for the week. */
  care: Care;
  /** Respect from others: on which day, how many of them brought coins, and the last ones that were booked, so that none counts twice. */
  respect: { day: string; n: number; ids: string[] };
  /** What each pet is called, by its kind. Friends in the same lobby see it. */
  petNames: Record<string, string>;
  /** The scenes that have been seen: Gramps in the park, and the ceremony for the National Champion. */
  told: { park: boolean; crown: boolean };
  /** The secret number of this player's desk at the meeting place, and whether there is one: only for those who have friends. */
  desk: string;
  pals: boolean;
  /** What was answered to "When were you born?", or null before that. Only on this phone. */
  born: Born | null;
}
/** The longest name for a pet. */
export const PET_NAME = 12;
export const KEY = 'pongerchamps';
const fresh = (): Saved => ({
  settings: { ...DEFAULTS },
  stars: {},
  best: 0,
  runs: {},
  played: 0,
  seen: { high: 0, short: 0, zone: 0, trick: 0, turn: 0, snake: 0, serve: 0 },
  learned: false,
  lag: 0.055,
  racket: 'hero',
  pins: [...PINS],
  name: '',
  me: newMe(),
  outfit: write(PLAIN),
  care: newCare(),
  respect: { day: '', n: 0, ids: [] },
  petNames: {},
  told: { park: false, crown: false },
  desk: '',
  pals: false,
  born: null,
});

/** The level and the locker once more. A tab with a game from before there was a locker may still be open somewhere, and it drops what it does not know. */
const SPARE = `${KEY}.me`;
/** Everything once more, as it was saved last. It is only read when the first one can't be: a file that was cut off would take all stars and records with it. */
const SAFE = `${KEY}.safe`;
/** How it is written down (see `flat`). */
export const whole = (s: Saved) => ({ ...s, ...flat(s.me) });
const inside = (raw: string | null): Record<string, unknown> => {
  try {
    const o: unknown = JSON.parse(raw ?? '{}');
    return typeof o === 'object' && o !== null && !Array.isArray(o) ? (o as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/** Names of pets: only short words for kinds that exist. */
const names = (x: unknown): Record<string, string> => {
  const r: Record<string, string> = {};
  if (typeof x === 'object' && x !== null)
    for (const id of PARTS.pet) {
      const v = Object.hasOwn(x, id) ? (x as Record<string, unknown>)[id] : null;
      if (id !== 'none' && typeof v === 'string' && v.trim()) r[id] = v.trim().slice(0, PET_NAME);
    }
  return r;
};

/** So many of the last ones are remembered: more than can ever wait at the meeting place. */
export const THANKS = 60;
const respects = (x: unknown): Saved['respect'] => {
  const o = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return {
    day: typeof o.day === 'string' ? o.day.slice(0, 10) : '',
    n: typeof o.n === 'number' && Number.isFinite(o.n) ? Math.max(0, Math.floor(o.n)) : 0,
    ids: (Array.isArray(o.ids) ? o.ids : []).filter((i): i is string => typeof i === 'string' && i.length <= 60).slice(-THANKS),
  };
};

/** Makes a whole saved game from whatever was found. */
export function parse(raw: string | null, spare: string | null = null): Saved {
  const base = fresh();
  try {
    const o = inside(raw) as Partial<Saved> & { points?: unknown; life?: unknown },
      two = inside(spare) as Partial<Saved> & { points?: unknown; life?: unknown },
      s = { ...base.settings } as Record<string, unknown>;
    // Only accept what has the right kind: a broken or old file must never stop the game.
    const num = (v: unknown, d: number, a: number, b: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
    for (const [k, v] of Object.entries(o.settings ?? {})) {
      if (!Object.hasOwn(s, k)) continue;
      const words = WORDS[k as keyof Settings] as readonly unknown[] | undefined,
        now = s[k];
      if (words ? words.includes(v) : typeof v === typeof now) s[k] = typeof now === 'number' ? num(v, now, 0, 1) : v;
    }
    const stars: Record<string, number> = {};
    for (const [k, v] of Object.entries(o.stars ?? {})) if (typeof v === 'number') stars[k] = Math.min(3, Math.max(0, Math.round(v)));
    const runs: Saved['runs'] = {},
      old = (o.runs ?? {}) as Record<string, Partial<Best> | null>;
    for (const l of LEVELS) {
      const r = Object.hasOwn(old, l) ? old[l] : null;
      if (r && typeof r === 'object')
        runs[l] = {
          score: Math.round(num(r.score, 0, 0, 1e9)),
          returns: Math.round(num(r.returns, 0, 0, 1e6)),
          streak: Math.round(num(r.streak, 0, 0, 1e6)),
          mult: Math.round(num(r.mult, 1, 1, 99)),
          beaten: Math.round(num(r.beaten, 0, 0, 1e5)),
        };
    }
    const seen = (o.seen && typeof o.seen === 'object' ? o.seen : {}) as Partial<Saved['seen']>,
      played = Math.round(num(o.played, 0, 0, 1e6)),
      learned = o.learned === true,
      racket = typeof o.racket === 'string' ? o.racket : base.racket;
    // From before there was a locker: the racket that was won on the tour stays in the hand, and what was reached counts for the level.
    const code = o.outfit ?? two.outfit,
      outfit = typeof code === 'string' ? read(code).outfit : put(PLAIN, 'racket', racket),
      me =
        readMe(o.me, o.points ?? two.points, o.life ?? two.life) ??
        readMe(two.me, two.points, two.life) ??
        headStart({ learned, played, stars: Object.values(stars).reduce((a, b) => a + b, 0) });
    // The longest streak is older than the title for it.
    const row = Math.max(0, ...Object.values(runs).map(r => r.streak));
    if (row > (me.life.row ?? 0)) me.life.row = row;
    return {
      settings: s as unknown as Settings,
      stars,
      best: num(o.best, 0, 0, 1e6),
      runs,
      played,
      seen: {
        high: num(seen.high, 0, 0, 99),
        short: num(seen.short, 0, 0, 99),
        zone: num(seen.zone, 0, 0, 99),
        trick: num(seen.trick, 0, 0, 99),
        turn: num(seen.turn, 0, 0, 99),
        snake: num(seen.snake, 0, 0, 99),
        serve: num(seen.serve, 0, 0, 99),
      },
      learned,
      lag: num(o.lag, base.lag, -0.04, 0.14),
      racket,
      pins:
        Array.isArray(o.pins) &&
        o.pins.length === PINS.length &&
        new Set(o.pins).size === PINS.length &&
        o.pins.every(n => EMOTES.has(n) && EMOTES.get(n)!.kind !== 'word')
          ? [...o.pins]
          : base.pins,
      name: typeof o.name === 'string' ? o.name.slice(0, 14) : '',
      me,
      outfit: write(outfit),
      care: readCare(o.care),
      respect: respects(o.respect),
      petNames: names(o.petNames),
      // Whoever has won on the tour before there was a story needs no invitation.
      told: { park: o.told?.park === true || Object.values(stars).some(n => n > 0), crown: o.told?.crown === true },
      desk: typeof o.desk === 'string' && /^[a-f0-9]{32}$/.test(o.desk) ? o.desk : '',
      pals: o.pals === true && typeof o.desk === 'string' && /^[a-f0-9]{32}$/.test(o.desk),
      born: readBorn(o.born),
    };
  } catch {
    return base;
  }
}

/** Whether a file can be read at all. */
const readable = (raw: string) => {
  try {
    const o: unknown = JSON.parse(raw);
    return typeof o === 'object' && o !== null && !Array.isArray(o);
  } catch {
    return false;
  }
};
/** What this tab has read or written last, and what a newer game has saved that this one knows nothing about: that stays. */
let known: string | null = null,
  rest: Record<string, unknown> = {};
export function load(): Saved {
  try {
    const found = localStorage.getItem(KEY),
      raw = found !== null && !readable(found) ? (localStorage.getItem(SAFE) ?? found) : found,
      s = parse(raw, localStorage.getItem(SPARE));
    known = found;
    rest = Object.fromEntries(Object.entries(inside(raw)).filter(([k]) => !Object.hasOwn(s, k) && k !== 'points' && k !== 'life'));
    return s;
  } catch {
    return fresh();
  }
}
/** Whether it has worked. */
export function store(s: Saved): boolean {
  try {
    const raw = JSON.stringify({ ...rest, ...whole(s) });
    localStorage.setItem(KEY, raw);
    known = raw;
    try {
      localStorage.setItem(SAFE, raw);
      localStorage.setItem(SPARE, JSON.stringify({ ...flat(s.me), outfit: s.outfit }));
    } catch {
      /* no room for a second one */
    }
    return true;
  } catch {
    return false; /* a private window or a full phone: the player is told, see `put` in game.ts */
  }
}
/** Back to the very first start. Writes an empty game instead of taking the file away, so that other tabs take it over and don't save the old one again. */
export function wipe(): Saved {
  const s = fresh();
  rest = {};
  store(s);
  try {
    for (const k of ['pongerchamps-runs', 'pongerchamps-seat', 'pongerchamps-errors']) localStorage.removeItem(k);
  } catch {
    /* nothing is kept here anyway */
  }
  return s;
}
/** Whether another tab has saved something since. An invitation often opens a second one. */
export function elsewhere(): boolean {
  try {
    const raw = localStorage.getItem(KEY);
    return raw !== null && raw !== known;
  } catch {
    return false;
  }
}
