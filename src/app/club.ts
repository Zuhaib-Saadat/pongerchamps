// Playing online, seen from this phone: the lobby with its line and its chat, or somebody unknown, and the duel with whoever is opposite.
import type { Side } from '../core/constants.ts';
import { Duel, type Hooks } from '../net/duel.ts';
import { LINES, Meeting, type FromRoom, type PersonView, type RoomView, type Talk } from '../net/meeting.ts';
import { VERSION } from '../net/online.ts';
import { Direct, canDirect } from '../net/direct.ts';
import { Wire, type Way } from '../net/wire.ts';

/** Where the phones meet. Set when the game is built; without it the game has no online mode. */
export const MEET: string = (import.meta.env?.VITE_MEET ?? '').replace(/^http/, 'ws').replace(/\/$/, '');

/** Matches against strangers are built and tested, but closed until enough people play. This alone opens them. */
export const STRANGERS: boolean = false;

export type ClubState = 'connecting' | 'looking' | 'open' | 'offline' | 'left' | 'gone' | 'full' | 'elsewhere';
export interface ClubView {
  kind: 'lobby' | 'random';
  state: ClubState;
  link: string;
  you: string;
  room: RoomView | null;
  chat: Talk[];
  name: string;
  /** Whom you play against now, or null while you wait for your turn. */
  foe: PersonView | null;
  /** The other one would like to begin (again). */
  wants: boolean;
  /** The meeting place has not answered for a while. */ stuck: boolean;
  /** Their game is newer (1) or older (-1) than this one. */
  gap: number;
  /** 0: you play. 1: you are next. */
  place: number;
}

/** For strangers, and until you have chosen a name. Nothing that somebody has typed is ever shown to a stranger. */
const NICKS = [
  'Net Nellie',
  'Sir Slice',
  'Topspin Tina',
  'Loop Lucy',
  'Backhand Bo',
  'Paddle Pat',
  'Choppy Charlie',
  'Smashing Sam',
  'Lob Rob',
  'Doctor Spin',
  'Ace Alice',
  'Bounce Bee',
  'Rally Sally',
  'Curve Carl',
  'Drop Dora',
  'Deuce Lou',
];
const hash = (s: string) => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};
export const nick = (s: string) => NICKS[hash(s) % NICKS.length]!;
const letters = (n: number, of: string) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => of[b % of.length]).join('');
/** No letters that look alike. */
const newCode = () => letters(8, 'abcdefghjkmnpqrstuvwxyz23456789');
/** Lets this phone have its place back after a broken line or a reload. A random number, nothing about the player. */
function key(): string {
  const K = 'pongerchamps-seat';
  try {
    const k = localStorage.getItem(K);
    if (k && /^[a-f0-9]{32}$/.test(k)) return k;
    const n = letters(32, '0123456789abcdef');
    localStorage.setItem(K, n);
    return n;
  } catch {
    return (FALLBACK ??= letters(32, '0123456789abcdef'));
  }
}
let FALLBACK: string | undefined;
export const seat = key;
/** A new number for this player's desk. */
export const secret = () => letters(32, '0123456789abcdef');
export const codeFrom = (search: string) => {
  const c = new URLSearchParams(search).get('with')?.toLowerCase() ?? '';
  return /^[a-z0-9]{6,16}$/.test(c) ? c : null;
};

/** What this player looks like to others. */
export interface Card {
  look: string;
  hand: 1 | -1;
  /** What they call their pet. Only ever sent to a lobby. */
  pet: string;
}
export interface Host extends Omit<Hooks, 'news'> {
  /** Something to show has changed. */ news(): void;
  /** Somebody else is opposite now, or nobody. */
  swapped(foe: PersonView | null, was: string | null): void;
  /** Somebody has just written something. */ said(line: Talk): void;
  /** Somebody in the stands has thrown an emoji. */
  thrown(from: string, what: number): void;
  /** A friendship could not be written down. */ nofriend(): void;
  /** Somebody says something with a face, a phrase or a move. */ emoted(from: string, what: number): void;
  /** For those who watch: what one of the two players has told the other one. */
  seen(by: Side, m: unknown): void;
}

export class Club {
  duel: Duel | null = null;
  readonly kind: 'lobby' | 'random';
  code: string | null;
  private line: Meeting;
  private wire: Wire | null = null;
  private view: ClubView;
  private pair = -1;
  private meet = -1;
  private host: Host;
  private me: () => Card;
  private desk: () => string;
  private result: { n: number; won: boolean; score: readonly [number, number] } | null = null;
  private deafAt = 0;
  private aloneAt = 0;
  private shut = false;
  private looking = false;
  /** The pass for the relay, until when it is good, and who is waiting for it. */
  private pass: RTCIceServer[] = [];
  private passTill = 0;
  private askedAt = -1e9;
  private eager: (() => void)[] = [];
  /** The match that is being played, by its number, and whether "Play" was tapped. After a break of the line everything is reported again: something may have been lost with the old one. */
  private running: { n: number; score: readonly [number, number]; to: number } | null = null;
  private keen = false;
  /** Has gone back to the lobby in the middle of a match. */
  private out = false;
  private returned = false;
  /** What this player has just chosen for the lobby: shown at once, before the meeting place has confirmed it. */
  private wish: { title?: string; arena?: string; to?: number; at: number } | null = null;
  private wishing: ReturnType<typeof setTimeout> | undefined;

  constructor(
    kind: 'lobby' | 'random',
    code: string | null,
    name: string,
    me: () => Card,
    host: Host,
    /** The number of this player's desk, or nothing. */ desk: () => string = () => '',
  ) {
    this.kind = kind;
    this.desk = desk;
    this.host = host;
    this.me = () => (kind === 'lobby' ? me() : { ...me(), pet: '' });
    this.code = kind === 'lobby' ? (code ?? newCode()) : null;
    this.view = {
      kind,
      state: 'connecting',
      link: this.code ? `${location.origin}${location.pathname}?with=${this.code}` : '',
      you: '',
      room: null,
      chat: [],
      name: name || nick(key()),
      foe: null,
      wants: false,
      stuck: false,
      gap: 0,
      place: 0,
    };
    this.line = this.dial(code === null);
  }
  private dial(make: boolean): Meeting {
    // Somebody who opened the lobby may open it again if the place has forgotten it in the meantime.
    const l = new Meeting(() =>
      this.kind === 'random' && !this.code
        ? `${MEET}/queue/anybody${VERSION}?key=${key()}`
        : `${MEET}/${this.kind}/${this.code}?key=${key()}${make || this.kind === 'random' ? '&make=1' : ''}${this.kind === 'lobby' ? `&name=${encodeURIComponent(this.view.name)}${this.desk() ? `&desk=${this.desk()}` : ''}` : ''}${this.kind === 'lobby' ? `&pet=${encodeURIComponent(this.me().pet)}` : ''}&look=${this.me().look}&hand=${this.me().hand}`,
    );
    l.onRoom = m => {
      if (l === this.line) this.told(m);
    };
    l.onLine = up => {
      if (l === this.line) this.lineUp(up);
    };
    return l;
  }

  get now(): ClubView {
    const d = this.duel;
    return { ...this.view, wants: !!d?.theirs && d.silence < 6, gap: d?.gap ?? 0, stuck: this.line.failing };
  }
  get foe() {
    return this.view.foe;
  }
  get room() {
    return this.view.room;
  }
  get state() {
    return this.view.state;
  }
  get place() {
    return this.view.place;
  }
  /** How the two phones hear each other: straight, over a relay nearby, or only through the meeting place. */
  get way(): Way {
    return this.wire?.way ?? 'server';
  }

  // A match goes on without this line as long as the phones hear each other directly. Whether they do is for the duel to notice.
  private lineUp(up: boolean) {
    if (up && this.looking) this.line.send({ to: 'watch', on: true });
    this.returned = up;
    if (!up) {
      this.meet = -1;
      this.view.state = this.view.room || this.kind === 'random' ? 'offline' : 'connecting';
    }
    this.host.news();
  }

  private told(m: FromRoom) {
    const v = this.view;
    switch (m.room) {
      case 'looking':
        v.state = 'looking';
        break;
      case 'match':
        this.code = m.code;
        v.state = 'connecting';
        this.aloneAt = performance.now();
        this.line = this.dial(true);
        break;
      case 'ice':
        this.pass = m.ice;
        this.passTill = performance.now() + (m.secs - (m.ice.length ? 300 : 0)) * 1000;
        this.eager.splice(0).forEach(f => f());
        return;
      case 'sorry':
        this.duel?.lost();
        this.wire?.shut();
        if (this.kind === 'random' && m.why !== 'elsewhere') return this.another();
        v.state = m.why;
        this.swap(null);
        break;
      case 'score':
        if (v.room && v.room.pair === m.pair) v.room = { ...v.room, score: m.score };
        break;
      case 'talk':
        v.chat = m.all ? m.chat : [...v.chat, ...m.chat].slice(-LINES);
        if (!m.all) m.chat.forEach(l => this.host.said(l));
        break;
      case 'thrown':
        if (m.from !== v.you) this.host.thrown(m.from, m.what);
        return;
      case 'emote':
        if (m.from !== v.you) this.host.emoted(m.from, m.what);
        return;
      case 'seen':
        return this.host.seen(m.by, m.m);
      case 'nofriend':
        return this.host.nofriend();
      case 'state':
        this.seats(m);
        break;
    }
    this.host.news();
  }

  private seats(r: RoomView) {
    const v = this.view,
      i = r.people.findIndex(p => p.id === r.you),
      plays = i >= 0 && i < 2 && r.people.length > 1;
    if (this.kind === 'random')
      r = {
        ...r,
        title: '',
        arena: 'mix',
        last: r.last && { ...r.last, names: ['', ''] },
        people: r.people.map(p => ({ ...p, name: nick(this.code! + p.id) })),
      };
    if (this.wish && performance.now() - this.wish.at < 1500) {
      const { title, arena, to } = this.wish;
      r = { ...r, ...(title === undefined ? {} : { title }), ...(arena === undefined ? {} : { arena }), ...(to ? { to } : {}) };
    }
    v.room = r;
    v.you = r.you;
    v.place = Math.max(0, i - 1);
    v.state = this.kind === 'random' && !plays ? (this.pair >= 0 || v.state === 'left' ? 'left' : 'connecting') : 'open';
    if (!plays) {
      this.pair = this.meet = -1;
      this.duel = null;
      this.wire?.shut();
      return this.swap(null);
    }
    const foe = r.people[1 - i]!;
    this.aloneAt = 0;
    if (r.pair !== this.pair) {
      this.pair = r.pair;
      this.meet = -1;
      this.result = this.running = null;
      this.keen = this.out = false;
      this.wire?.shut();
      // A stranger must not learn this phone's address, so there everything goes through the meeting place.
      const now = () => performance.now() / 1000,
        w = (this.wire = new Wire(
          this.line,
          now,
          this.kind === 'lobby' && canDirect() ? (lead, host) => new Direct(lead, host, this.relay) : null,
        )),
        d = (this.duel = new Duel(w, now, this.me(), this.host));
      w.onWay = () => d.measure();
      w.onNew = () => d.joined(i as Side);
      w.onBack = () => d.back();
      this.swap(foe);
    } else v.foe = foe;
    this.wire!.watched = r.eyes;
    this.duel!.plays(r.to);
    if (this.result && r.rest) this.result = null;
    const met = foe.here && r.meet !== this.meet;
    if (met) {
      this.meet = r.meet;
      this.wire!.meet(r.meet, i === 0);
    }
    if (met || this.returned) this.report();
    this.returned = false;
  }
  /** A pass for the relay, or nothing if there is none. Whoever waits for it does not wait long. */
  private relay = (): Promise<RTCIceServer[]> => {
    const t = performance.now();
    if (t < this.passTill) return Promise.resolve(this.pass);
    if (t - this.askedAt > 15000) {
      this.askedAt = t;
      this.line.send({ to: 'ice' });
    }
    return new Promise(done => {
      const end = () => {
          clearTimeout(late);
          done(performance.now() < this.passTill ? this.pass : []);
        },
        late = setTimeout(end, 1500);
      this.eager.push(end);
    });
  };
  private swap(foe: PersonView | null) {
    const was = this.view.foe?.name ?? null;
    this.view.foe = foe;
    if (foe || was) this.host.swapped(foe, was);
  }

  // ---- what this phone reports ---------------------------------------------------------------------------------------

  private tell(to: string, o: object = {}) {
    this.line.send({ to, pair: this.pair, ...o });
  }
  private tellResult() {
    const r = this.result;
    if (r) this.tell('over', { n: r.n, won: r.won, me: r.score[0], you: r.score[1] });
  }
  private report() {
    const r = this.running;
    if (this.result) this.tellResult();
    else if (r && !this.out) this.begun(r.score, r.n, r.to);
    else if (this.keen) this.willing();
  }
  /** "Play" was tapped: the others see that it will begin. */
  willing(on = true) {
    this.keen = on;
    this.out = !on;
    this.tell('ready', { on });
  }
  /** Match number n is on. In every other one the other player serves first. */
  begun(score: readonly [number, number], n: number, to: number) {
    this.running = { n, score: [score[0], score[1]], to };
    this.result = null;
    this.tell('start', { n, first: n % 2, points: to, ...this.me() });
    this.scored(score);
  }
  scored(s: readonly [number, number]) {
    if (this.running) this.running.score = [s[0], s[1]];
    if (this.view.room?.people[0]?.id === this.view.you) this.tell('score', { me: s[0], you: s[1] });
  }
  over(score: readonly [number, number]) {
    this.result = { n: this.running?.n ?? 0, won: score[0] > score[1], score: [score[0], score[1]] };
    this.running = null;
    this.keen = false;
    this.tellResult();
  }
  /** Sits down in the stands, or gets up again. */
  watch(on: boolean) {
    this.looking = on;
    this.line.send({ to: 'watch', on });
  }
  emote(what: number) {
    this.line.send({ to: 'emote', what });
  }
  /** Whoever is in control chooses the lobby's name, its arena and the points to win. */
  furnish(o: { title?: string; arena?: string; to?: number }) {
    const v = this.view;
    if (!v.room || v.room.host !== v.you) return;
    this.wish = { ...(this.wish && performance.now() - this.wish.at < 1500 ? this.wish : {}), ...o, at: performance.now() };
    v.room = { ...v.room, ...o };
    clearTimeout(this.wishing);
    this.wishing = setTimeout(() => {
      if (this.wish) this.line.send({ to: 'house', title: this.wish.title, arena: this.wish.arena, points: this.wish.to });
    }, 250);
    this.host.news();
  }
  /** Would like to be friends with somebody in the lobby, or says yes to them. */
  befriend(who: string, key: string) {
    this.line.send({ to: 'friend', who, desk: key });
  }
  /** Hands the lobby to somebody else in it. */
  handOver(who: string) {
    this.line.send({ to: 'control', who });
  }
  /** Respect for the other player of match n of this lobby. */
  respect(n: number) {
    this.line.send({ to: 'respect', n });
  }
  /** Respect from somebody else is booked. */
  took(id: string) {
    this.line.send({ to: 'took', id });
  }
  refuse(who: string) {
    this.line.send({ to: 'nofriend', who });
  }
  throw(what: number) {
    this.line.send({ to: 'throw', what });
  }
  /** Two quick messages, or one while the line is away for a moment, are sent as soon as the meeting place takes them. */
  chat(what: number | string) {
    if (this.unsaid.length < 6) this.unsaid.push(what);
    this.utter();
  }
  private unsaid: (number | string)[] = [];
  private spokeAt = -9999;
  private utter() {
    const t = performance.now();
    if (!this.unsaid.length || !this.line.up || this.view.state !== 'open' || t - this.spokeAt < 800) return;
    this.spokeAt = t;
    const what = this.unsaid.shift()!;
    this.line.send({ to: 'chat', ...(typeof what === 'number' ? { say: what } : { text: what }) });
  }
  /** Another outfit, the other hand or a new level. */
  wears() {
    const me = this.me(),
      is = [me.look, me.hand, me.pet].join();
    if (is === this.worn) return;
    this.worn = is;
    this.line.send({ to: 'wear', ...me });
    this.duel?.dressed(me);
  }
  private worn = '';
  rename(name: string) {
    this.view.name = name || nick(key());
    this.line.send({ to: 'name', name: this.view.name });
    this.host.news();
  }

  /** Once per picture. */
  beat() {
    const d = this.duel,
      t = performance.now();
    this.wire?.tick();
    d?.beat();
    this.utter();
    if (d && d.silence > 6 && t - this.deafAt > 5000 && !document.hidden) {
      this.deafAt = t;
      this.tell('deaf');
    }
    // Both are there, but they have never heard of each other, or nothing goes on although it could: they introduce themselves again.
    if (d && this.foe?.here && !this.foe.apart && this.line.up && !d.other) this.mute ||= t;
    else this.mute = 0;
    if (d && !document.hidden && t - this.metAt > 12000 && (d.stalled > 10 || (this.mute && t - this.mute > 7000))) this.anew();
    // Paired up with somebody who never came.
    if (this.kind === 'random' && this.aloneAt && t - this.aloneAt > 12000) this.another();
  }
  private mute = 0;
  private metAt = 0;
  private anew() {
    this.metAt = performance.now();
    this.mute = 0;
    this.wire?.forget();
    this.line.send({ to: 'again' });
  }
  /** The same by hand, with a new line to the meeting place as well. */
  renew() {
    this.metAt = performance.now();
    this.mute = 0;
    this.wire?.forget();
    this.line.renew();
  }
  /** Looks for somebody else. */
  another() {
    this.wire?.shut();
    this.line.send({ to: 'leave' });
    this.line.close();
    this.code = null;
    this.aloneAt = 0;
    this.pair = this.meet = -1;
    this.duel = null;
    Object.assign(this.view, { state: 'connecting', room: null, foe: null, chat: [] });
    if (!this.shut) this.line = this.dial(true);
    this.host.news();
  }
  leave() {
    this.shut = true;
    this.wire?.shut();
    this.line.send({ to: 'leave' });
    this.line.close();
    this.duel = null;
  }
}
