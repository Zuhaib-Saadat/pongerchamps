// What the interface shows. The game writes it, React reads it; React never looks into the 3D scene.
import { NOBODY, type PalsView } from './friends.ts';
import { useSyncExternalStore } from 'react';
import type { Side } from '../core/constants.ts';
import type { Moves } from '../input/controls.ts';
import type { Rival } from '../roster.ts';
import type { ClubView } from './club.ts';
import type { Way } from '../net/wire.ts';
import type { Haul } from '../profile.ts';
import type { Best, Level } from './save.ts';
import type { TaleView } from './tale.ts';

export type Screen =
  'boot' | 'title' | 'locker' | 'tour' | 'online' | 'lobby' | 'watch' | 'versus' | 'grip' | 'play' | 'result' | 'speed' | 'age' | 'story';
export type Tone = 'gold' | 'green' | 'blue' | 'orange' | 'red' | 'white' | 'violet';
/** A word that pops up next to the ball. */
export interface Call {
  id: number;
  x: number;
  y: number;
  text: string;
  sub?: string;
  tone: Tone;
  big?: boolean;
}
/** A word across the middle of the screen. */
export interface Banner {
  id: number;
  text: string;
  sub?: string;
  tone: Tone;
  big?: boolean;
  /** The next opponent of the endless rally introduces themself. */
  who?: Rival;
}
/** who: somebody in the stands, or the side of a player. */
export interface Bubble {
  id: number;
  who: string | Side;
  name: string;
  text: string;
  color: string;
}
/** What one of the two players says with a tap or a swipe, above their head. */
export interface Quip {
  id: number;
  text: string;
  /** An emoji is shown big. */
  big: boolean;
  /** The picture of a sticker. */
  img?: string;
}
export interface LessonView {
  n: number;
  of: number;
  title: string;
  text: string;
  need: number;
  done: number;
  show: Gesture;
  praise: boolean;
}
export type Gesture =
  | 'turn'
  | 'tip'
  | 'up'
  | 'aim'
  | 'down'
  | 'hold'
  | 'tap'
  | 'serve'
  | 'curve'
  | 'short'
  | 'trick'
  | 'dance'
  | 'choose'
  | 'circle'
  | 'snake'
  | 'jump';
/** The endless rally while it runs. */
export interface RunView {
  score: number;
  goal: number;
  balls: number;
  streak: number;
  mult: number;
  /** 0..1: how far to the next multiplier. */
  fed: number;
  beaten: number;
  broke: boolean;
  /** Takes the place of the record for a moment. */
  note: { id: number; text: string; tone: Tone } | null;
  plus: { id: number; points: number; extra: string } | null;
}
export interface RunResult {
  score: number;
  before: number;
  record: boolean;
  returns: number;
  streak: number;
  mult: number;
  beaten: number;
  place: string;
  best: Best;
  level: Level;
  news: { returns: boolean; streak: boolean; mult: boolean; beaten: boolean };
}
export interface Result {
  run: RunResult | null;
  /** What it has brought: experience, style points, goals. */
  haul: Haul | null;
  won: boolean;
  mode: 'match' | 'rally' | 'lesson' | 'friend';
  /** The lessons about the style shots, not the basics. */
  flair: boolean;
  score: [number, number];
  stars: number;
  newStars: boolean;
  unlocked: Rival | null;
  racket: Rival | null;
  perfect: number;
  hits: number;
  longest: number;
  smashes: number;
  fastest: number;
  timing: number;
  /** Titles that can be had since this match. */
  titles: string[];
}
/** What a match against somebody else is waiting for. */
export type Wait = 'grip' | 'them' | 'pause' | 'apart' | 'lobby' | 'line' | 'theirline' | 'version';
export interface Ui {
  screen: Screen;
  panel:
    | 'settings'
    | 'young'
    | 'pause'
    | 'sensor'
    | 'guide'
    | 'learn'
    | 'rules'
    | 'log'
    | 'second'
    | 'advert'
    | 'backup'
    | 'data'
    | 'scores'
    | 'friends'
    | 'control'
    | null;
  mode: 'demo' | 'match' | 'rally' | 'lesson' | 'friend' | 'watch';
  /** The phone does not let the game save anything, and the player has not been told yet. */ unkept: boolean;
  /** From the stands: who plays. */
  pair: [string, string];
  /** Gramps in the park or the ceremony, while the screen is `story`. */
  tale: TaleView | null;
  /** Online: why nothing is happening right now. */
  note: string | null;
  /** Something that a friend has just written. */
  bubble: Bubble | null;
  /** What the two players say, and while the ball rests the phrases on offer. trick: also says what a swipe does now. */
  quips: [Quip | null, Quip | null];
  quick: {
    words: readonly number[];
    trick: boolean;
    /** The ball lies in this player's hand: up is a serve now. */
    serve?: boolean;
  } | null;
  /** The tray with everything there is to say. */
  tray: boolean;
  /** Playing online: the lobby, and while a match is held up, why. */
  club: ClubView | null;
  wait: Wait | null;
  /** Milliseconds to the other phone and back. */
  trip: number;
  /** How the phones reach each other. */
  way: Way;
  rival: Rival | null;
  /** Against people: the level of the other one. 0: not known. */
  rank: number;
  /** And the plate under their name. */
  plate: string;
  score: [number, number];
  server: Side | null;
  rally: number;
  run: RunView | null;
  point: Side | null;
  /** A goal of the day or a new level, told while the ball rests. */ earned: { id: number; text: string; sub: string; tone: Tone } | null;
  call: Call | null;
  banner: Banner | null;
  hint: string | null;
  /** The middle of the tilt is being set because the player asked for it. */
  centring: boolean;
  /** The place for the thumb is marked. nudge: because it was somewhere else. */
  zone: 'show' | 'nudge' | null;
  lesson: LessonView | null;
  result: Result | null;
  moves: Moves;
  muted: boolean;
  saved: number;
  /** Friends, and who of them asks to play. */ pals: PalsView;
  /** In the lobby: what has become of a friendship or an invitation. */
  met: { text: string; ok: boolean } | null;
}
export const UI: Ui = {
  tale: null,
  screen: 'boot',
  panel: null,
  mode: 'demo',
  pair: ['', ''],
  note: null,
  unkept: false,
  bubble: null,
  quips: [null, null],
  quick: null,
  tray: false,
  club: null,
  wait: null,
  trip: 0,
  way: 'server',
  rival: null,
  rank: 0,
  plate: 'rookie',
  score: [0, 0],
  server: null,
  rally: 0,
  run: null,
  point: null,
  earned: null,
  call: null,
  banner: null,
  hint: null,
  centring: false,
  zone: null,
  lesson: null,
  result: null,
  moves: 'keys',
  muted: false,
  saved: 0,
  pals: NOBODY,
  met: null,
};

export class Store<T extends object> {
  private s: T;
  private subs = new Set<() => void>();
  constructor(s: T) {
    this.s = s;
  }
  get = () => this.s;
  set(o: Partial<T>) {
    this.s = { ...this.s, ...o };
    for (const f of this.subs) f();
  }
  sub = (f: () => void) => {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  };
}
export function useUi<R>(st: Store<Ui>, pick: (u: Ui) => R): R {
  return useSyncExternalStore(st.sub, () => pick(st.get()));
}
