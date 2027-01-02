// Two phones, simulated: each runs its own match, joined by a slow and uneven line that also breaks, while both players keep pausing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Brain, type Player } from '../src/core/brain.ts';
import { LEAD, STEP, type Side } from '../src/core/constants.ts';
import { FEET } from '../src/core/help.ts';
import { Rng } from '../src/core/math.ts';
import { Match, TO } from '../src/core/match.ts';
import { flourish, isStyle, type Style } from '../src/core/shots.ts';
import { Duel, isOver, serverAt, type Busy } from '../src/net/duel.ts';
import { loop, type Link } from '../src/net/link.ts';
import { VERSION, read } from '../src/net/online.ts';
import { Wire, type Fast, type FastHost } from '../src/net/wire.ts';
import { Human, PEOPLE, showing } from '../tools/human.ts';

const who = (slip: number): Player => ({
  skill: { react: 0.25, legs: 1.6, slip, read: 0.8, place: 0.5, tempo: 1, power: 0.8 },
  taste: { drive: 4, curve: 1, chop: 1, drop: 0.3, block: 0.5, lob: 0.2, hard: 0.6, smash: 2 },
  habit: { back: 0.3, serveChop: 0.4, serveCurve: 0.4 },
});

/** One phone with somebody who plays, pauses now and then and always comes back. */
class Phone {
  /** Seconds between the throw and the serve, as sent and as seen. */
  sent: number[] = [];
  seen: number[] = [];
  private tossAt = [0, 0];
  /** Style shots: hit here, seen here, and how often the other one had been seen turning, or waiting for the low ball, before theirs arrived. */
  mine: Style[] = [];
  theirs: { shot: Style; ready: boolean }[] = [];
  duel: Duel;
  m: Match | null = null;
  brain: { step(): void } | null = null;
  over: [number, number][] = [];
  points: string[] = [];
  gaps: number[] = [];
  starts: { n: number; score: string; server: Side; to: number }[] = [];
  holds: string[] = [];
  /** Balls on a head: mine and theirs. rash: how often in a second somebody tries a style shot much too early. */
  bonks: Side[] = [];
  rash = 0;
  private warned = -9;
  /** When they are ready again, or null while nothing is needed. */
  back: number | null = null;
  paused = false;
  done = false;
  /** Only the line has stuttered: nobody has to do anything. */
  short = false;
  private now: () => number;
  private seed: number;
  private r: Rng;
  constructor(link: Link, now: () => number, seed: number, show = false) {
    this.now = now;
    this.seed = seed;
    this.r = new Rng(seed + 99);
    this.duel = new Duel(
      link,
      now,
      { look: 'hero', hand: 1 },
      {
        start: o => {
          this.starts.push({ n: o.n, score: o.score.join(), server: o.server, to: o.to });
          this.back = null;
          this.paused = this.done = false;
          this.m = new Match({ first: o.server, to: o.to, ...(show ? { help: [{ style: true, feet: FEET.some }, {}] } : {}) });
          this.m.score[0] = o.score[0];
          this.m.score[1] = o.score[1];
          this.brain = show ? new Human(this.m, 0, showing(PEOPLE[3]!, 0.5, 1), this.seed++) : new Brain(this.m, 0, who(0.16), this.seed++);
          return this.m;
        },
        held: why => {
          this.holds.push(why);
          this.back = null;
          this.short = why === 'sync' || why === 'silent';
        },
        finish: s => {
          this.done = true;
          this.over.push([...s]);
        },
        news: () => {},
      },
    );
  }
  pause(why: 'pause' | 'away') {
    this.duel.hold(why);
    this.paused = true;
    this.short = false;
    this.back = this.now() + 0.5 + this.r.next() * 3;
  }
  /** What the game does with it: whoever is not paused gets ready as soon as the other one is heard, after a short break at once. */
  live(t: number) {
    const d = this.duel;
    d.beat();
    if (!d.playing && !d.mine && d.other && !d.away && !this.done && this.back === null && d.silence < 1.2)
      this.back = this.short ? t : t + 1.2;
    if (this.back !== null && t >= this.back) {
      this.back = null;
      this.paused = false;
      d.ready();
    }
  }
  step() {
    if (!this.duel.playing) return;
    const m = this.m!,
      them = m.players[1];
    if (them.low || Math.abs(them.twirl) > 0.3) this.warned = m.t;
    this.duel.step();
    this.brain!.step();
    const inc = m.incoming[0];
    if (this.rash && inc && m.receiver === 0 && m.t < inc.t - LEAD - 0.25 && this.r.next() < this.rash * STEP)
      m.swing(0, flourish(this.r.next() < 0.5 ? 'snake' : 'turnaround', this.r.next() < 0.5 ? 1 : -1), m.t);
    m.step();
    for (const e of m.drain()) {
      this.duel.on(e);
      if (e.type === 'bonk') this.bonks.push(e.side);
      if (e.type === 'hit' && isStyle(e.shot)) {
        if (e.side) this.theirs.push({ shot: e.shot, ready: m.t - this.warned < 1 });
        else this.mine.push(e.shot);
      }
      if (e.type === 'toss') this.tossAt[e.side] = m.t;
      if (e.type === 'hit' && e.shot === 'serve') (e.side ? this.seen : this.sent).push(m.t - this.tossAt[e.side]!);
      if (e.type === 'point') this.points.push(e.score.join());
      if (e.type === 'over') {
        this.done = true;
        this.over.push([...e.score]);
      }
    }
  }
}
/** A direct way that loses packets and lets them overtake each other. It opens after a while and may close again. mute: from when to when nothing comes through, although it is open. */
interface Air {
  delay: number;
  jitter: number;
  loss: number;
  open: number;
  shut?: number;
  mute?: [number, number];
}
/** cuts: how often the long way breaks. gaps: when exactly, and for how long. */
interface Trouble {
  delay: number;
  jitter: number;
  seed: number;
  loss?: number;
  pauses?: number;
  cuts?: number;
  gaps?: [number, number][];
  most?: number;
  air?: Air;
  /** Both play style shots whenever they can. */
  show?: boolean;
  rash?: number;
  /** Somebody in the lobby keeps choosing other points to win. Each phone hears of it in its own time. */
  fickle?: boolean;
  until?: (a: Phone, b: Phone, t: number) => boolean;
}
function play({
  delay,
  jitter,
  seed,
  loss = 0,
  pauses = 0,
  cuts = 0,
  gaps = [],
  most = 1500,
  air,
  show,
  rash = 0,
  fickle,
  until,
}: Trouble) {
  const r = new Rng(seed),
    line = loop({ delay, jitter, loss, random: () => r.next() }),
    mind = new Rng(seed + 5),
    told: { at: number; to: number; d: Duel }[] = [],
    sky: { due: number; to: number; text: string }[] = [],
    hosts: (FastHost | null)[] = [null, null];
  let t = 0,
    joinAt = 0.1,
    g = 0;
  const up = () => !!air && t > air.open && !(air.shut && t > air.shut),
    mute = () => !!air?.mute && t > air.mute[0] && t < air.mute[1];
  const fast =
    (i: number) =>
    (_lead: boolean, host: FastHost): Fast => {
      hosts[i] = host;
      return {
        get open() {
          return up();
        },
        relay: false,
        send(text) {
          if (up() && !mute() && r.next() >= air!.loss) sky.push({ due: t + air!.delay + r.next() * air!.jitter, to: 1 - i, text });
        },
        signal() {},
        tick() {},
        again() {},
        close() {},
      };
    };
  const wires = [line.a, line.b].map((l, i) => new Wire(l, () => t, air ? fast(i) : null)),
    a = new Phone(wires[0]!, () => t, seed + 1, show),
    b = new Phone(wires[1]!, () => t, seed + 2, show),
    both = [a, b];
  a.rash = b.rash = rash;
  wires.forEach((w, i) => {
    const d = both[i]!.duel;
    w.onNew = () => d.joined(i as Side);
    w.onBack = () => d.back();
    w.onWay = () => d.measure();
  });
  for (; t < most && !(a.done && b.done) && !until?.(a, b, t); t += STEP) {
    if (joinAt && t >= joinAt) {
      joinAt = 0;
      g++;
      line.mend();
      wires.forEach((w, i) => w.meet(g, i === 0));
    }
    const was = both.map(x => (x.duel.playing && x.m!.phase === 'rally' && x.m!.hitter === 0 ? { ...x.m!.ball } : null));
    if (fickle && mind.next() < 0.08 * STEP + (t < STEP ? 1 : 0)) {
      const to = [3, 5, 7][Math.floor(mind.next() * 3)]!;
      for (const x of both) told.push({ at: t + mind.next() * 3, to, d: x.duel });
    }
    for (let i = 0; i < told.length; i++) if (told[i]!.at <= t) told[i]!.d.plays(told.splice(i--, 1)[0]!.to);
    line.tick(t);
    wires.forEach(w => w.tick());
    for (let i = 0; i < sky.length; i++)
      if (sky[i]!.due <= t) {
        const x = sky.splice(i--, 1)[0]!;
        hosts[x.to]?.text(x.text);
      }
    // Where the ball jumps to when the answer arrives.
    both.forEach((x, i) => {
      const w = was[i],
        b = x.m?.ball;
      if (w && b && x.duel.playing && x.m!.phase === 'rally' && x.m!.hitter === 1) x.gaps.push(Math.hypot(b.x - w.x, b.y - w.y, b.z - w.z));
    });
    for (const x of both) {
      x.live(t);
      x.step();
      if (!x.paused && x.m && !x.done && r.next() < pauses * STEP) x.pause(r.next() < 0.5 ? 'pause' : 'away');
    }
    if (!joinAt && r.next() < cuts * STEP) {
      line.cut();
      joinAt = t + 0.3 + r.next() * r.next() * 9;
    }
    if (!joinAt && gaps.length && t >= gaps[0]![0]) {
      line.cut();
      joinAt = t + gaps.shift()![1];
    }
  }
  return { a, b, t, wires };
}
const mirror = (s: string) => s.split(',').reverse().join();
function agree(o: ReturnType<typeof play>, note: string) {
  const { a, b, t } = o;
  assert.ok(
    a.done && b.done,
    `${note}: not finished after ${t.toFixed(0)} s, ${a.duel.score} against ${b.duel.score}, playing ${a.duel.playing} ${b.duel.playing}`,
  );
  assert.equal(a.over.at(-1)!.join(), mirror(b.over.at(-1)!.join()), note);
  const to = (a.starts.at(-1) ?? b.starts.at(-1)!).to;
  assert.ok(isOver(a.over.at(-1)!, to), note);
  for (const x of [a, b])
    assert.ok(
      x.starts.every(s => s.to === to),
      `${note}: a match keeps its length, ${JSON.stringify(x.starts)}`,
    );
  assert.equal(a.over.length, 1, note);
  assert.equal(b.over.length, 1, note);
}

for (const [name, delay, jitter] of [
  ['a good line', 0.02, 0.005],
  ['a slow, uneven line', 0.08, 0.04],
  ['a very slow line', 0.2, 0.08],
] as const)
  test(`two phones agree on every point over ${name}`, () => {
    const gaps: number[] = [];
    for (let seed = 1; seed <= 4; seed++) {
      const o = play({ delay, jitter, seed: seed * 7 });
      agree(o, `seed ${seed}`);
      assert.deepEqual(o.a.points, o.b.points.map(mirror));
      assert.equal(o.a.starts.length, 1);
      gaps.push(...o.a.gaps, ...o.b.gaps);
    }
    // Hidden by the flash of the hit as long as it is small.
    gaps.sort((x, y) => x - y);
    const usual = gaps[Math.floor(gaps.length / 2)]!;
    assert.ok(gaps.length > 40);
    assert.ok(usual > 0.001, 'measured nothing');
    assert.ok(usual < (delay > 0.1 ? 0.5 : 0.2), `usual jump ${usual.toFixed(2)} m`);
  });

test('style shots over the line: every point counts, each phone sees what the other one plays, and sees it coming', () => {
  const gaps: number[] = [];
  let n = 0,
    ready = 0,
    low = 0;
  for (const [delay, jitter] of [
    [0.03, 0.01],
    [0.09, 0.03],
  ] as const)
    for (let seed = 1; seed <= 3; seed++) {
      const o = play({ delay, jitter, seed: seed * 43, show: true });
      agree(o, `seed ${seed * 43}`);
      assert.deepEqual(o.a.points, o.b.points.map(mirror));
      gaps.push(...o.a.gaps, ...o.b.gaps);
      for (const [x, y] of [
        [o.a, o.b],
        [o.b, o.a],
      ] as const) {
        assert.deepEqual(
          y.theirs.map(s => s.shot),
          x.mine,
        );
        n += x.mine.length;
        ready += y.theirs.filter(s => s.ready).length;
        low += x.mine.filter(s => s === 'snake').length;
      }
    }
  gaps.sort((x, y) => x - y);
  assert.ok(n > 40 && low >= 5, `${n} style shots, ${low} of them snakes`);
  assert.ok(ready > n * 0.95, `${ready} of ${n} seen coming`);
  assert.ok(
    gaps[Math.floor(gaps.length * 0.5)]! < 0.2 && gaps[Math.floor(gaps.length * 0.95)]! < 0.7,
    `jumps ${gaps[gaps.length >> 1]!.toFixed(2)} and ${gaps[Math.floor(gaps.length * 0.95)]!.toFixed(2)} m`,
  );
});

test('a ball on the head is seen on both phones, and counts once', () => {
  let n = 0;
  for (const [delay, jitter] of [
    [0.03, 0.01],
    [0.12, 0.05],
  ] as const)
    for (let seed = 1; seed <= 3; seed++) {
      const o = play({ delay, jitter, seed: seed * 17, rash: 0.8 });
      agree(o, `seed ${seed * 17}`);
      assert.deepEqual(o.a.points, o.b.points.map(mirror));
      assert.deepEqual(
        o.b.bonks,
        o.a.bonks.map(s => 1 - s),
      );
      n += o.a.bonks.length;
    }
  assert.ok(n > 8, `${n} bonks`);
});
test('with a direct way next to a bad long one, every point still counts once, and the ball hardly jumps', () => {
  const gaps: number[] = [],
    long: number[] = [];
  for (let seed = 1; seed <= 6; seed++) {
    const bad = { delay: 0.225, jitter: 0.03, loss: 0.05, seed: seed * 17 },
      o = play({ ...bad, air: { delay: 0.04, jitter: 0.03, loss: 0.2, open: 0.5 } });
    agree(o, `seed ${seed}`);
    assert.deepEqual(o.a.points, o.b.points.map(mirror));
    assert.equal(o.a.starts.length, 1);
    assert.ok(o.a.duel.trip < 0.2, `measured ${o.a.duel.trip}`);
    assert.ok(o.wires[0]!.direct);
    gaps.push(...o.a.gaps, ...o.b.gaps);
    const p = play(bad);
    agree(p, `seed ${seed}, long way only`);
    long.push(...p.a.gaps, ...p.b.gaps);
  }
  const at = (l: number[], q: number) => [...l].sort((x, y) => x - y)[Math.floor(l.length * q)]!;
  assert.ok(at(gaps, 0.5) < 0.2 && at(gaps, 0.9) < 0.45, `direct: ${at(gaps, 0.5).toFixed(2)} and ${at(gaps, 0.9).toFixed(2)} m`);
  assert.ok(at(long, 0.5) < 0.5 && at(long, 0.9) < 1.1, `long way: ${at(long, 0.5).toFixed(2)} and ${at(long, 0.9).toFixed(2)} m`);
});

test('the direct way may open late, close in the middle of a rally or break together with everything else', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const o = play({
      delay: 0.12,
      jitter: 0.03,
      loss: 0.03,
      seed: seed * 19,
      air: { delay: 0.03, jitter: 0.05, loss: 0.3, open: seed * 2, shut: seed * 2 + 14 },
      ...(seed % 2 ? { pauses: 0.04, cuts: 0.02, most: 3000 } : {}),
    });
    agree(o, `seed ${seed * 19}`);
    assert.equal(o.wires[0]!.direct, false);
    if (seed % 2 === 0) assert.deepEqual(o.a.points, o.b.points.map(mirror));
  }
});

test('a serve never comes without warning, however much the line stutters', () => {
  let n = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const o = play({ delay: 0.2, jitter: 0.03, loss: 0.08, seed: seed * 23 }),
      least = Math.min(...o.a.sent, ...o.b.sent);
    for (const s of [...o.a.seen, ...o.b.seen]) {
      n++;
      assert.ok(s > least - 0.05, `${s.toFixed(2)} s, sent with ${least.toFixed(2)}`);
    }
  }
  assert.ok(n > 50);
});

test('what comes from another meeting, twice or as rubbish does no harm', () => {
  let t = 0,
    host!: FastHost,
    made = 0;
  const got: unknown[] = [],
    relay: Link = { send() {}, close() {}, onMessage() {} },
    w = new Wire(
      relay,
      () => t,
      (_l, h) => {
        host = h;
        made++;
        return { open: true, relay: false, send() {}, signal() {}, tick() {}, again() {}, close() {} };
      },
    );
  w.onMessage = m => got.push((m as { n: number }).n);
  const hello = { k: 'hi', v: VERSION, id: 'them', you: '', next: 1 };
  w.meet(4, true);
  relay.onMessage({ k: 'point', i: 1, n: 1 });
  for (const bad of [
    { ...hello, g: 3 },
    { ...hello, g: 4, id: '' },
    { ...hello, g: 4, id: 7 },
    { ...hello, g: 4, next: -1 },
  ])
    relay.onMessage(bad);
  assert.equal(made, 0, 'nobody has said hello yet');
  relay.onMessage({ ...hello, g: 4 });
  const m = (n: number, s = 4) => ({ k: 'point', s, i: n, n });
  relay.onMessage(m(1));
  relay.onMessage(m(1));
  relay.onMessage(m(9, 3));
  host.text(JSON.stringify([1, m(3)]));
  assert.deepEqual(got, [1]);
  host.text(JSON.stringify([1, m(2), m(3)]));
  relay.onMessage(m(2));
  relay.onMessage(m(4));
  assert.deepEqual(got, [1, 2, 3, 4]);
  for (const x of ['', '{', '7', 'null', '[]', '["a"]', '[1,null,4,[]]', '[-1,{}]', `[${'1,'.repeat(200)}1]`]) host.text(x);
  for (const x of [null, 5, [], 'x']) relay.onMessage(x);
  assert.equal(got.length, 4);
  t = 9;
  assert.equal(w.direct, false);
});

test('pauses at the worst moments and broken lines never lose a point or stop the match for good', () => {
  const lengths = new Set<number>();
  let holds = 0,
    again = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const o = play({ delay: 0.02 + (seed % 5) * 0.035, jitter: 0.02, seed: seed * 13, pauses: 0.05, cuts: 0.03, most: 3000, fickle: true });
    lengths.add(o.a.starts.at(-1)!.to);
    agree(o, `seed ${seed * 13}`);
    holds += o.a.holds.length + o.b.holds.length;
    again += o.a.starts.length;
    // Both begin every part of the match with the same score and the same server.
    const A = o.a.starts,
      B = o.b.starts;
    assert.equal(A.at(-1)!.score, mirror(B.at(-1)!.score));
    for (const x of A) for (const y of B) if (x.score === mirror(y.score)) assert.notEqual(x.server, y.server);
  }
  assert.equal(lengths.size, 3, 'played to 3, 5 and 7');
  assert.ok(holds > 100 && again > 150, `too little trouble to mean anything: ${holds} stops, ${again} starts`);
});

test('a rematch starts from nil and the other one serves first', () => {
  let t = 0;
  const line = loop({ delay: 0.03 }),
    a = new Phone(line.a, () => t, 1),
    b = new Phone(line.b, () => t, 2);
  a.duel.joined(0);
  b.duel.joined(1);
  const go = (secs: number, until: () => boolean) => {
    for (const end = t + secs; t < end && !until(); t += STEP) {
      line.tick(t);
      for (const x of [a, b]) {
        x.live(t);
        x.step();
      }
    }
  };
  go(1500, () => a.done && b.done);
  assert.ok(a.done && b.done);
  assert.equal(a.starts[0]!.server, 0);
  assert.equal(b.starts[0]!.server, 1);
  b.duel.ready();
  go(1, () => false);
  assert.ok(a.duel.theirs, 'the wish has not arrived');
  assert.equal(a.starts.length, 1);
  a.duel.ready();
  go(1, () => false);
  assert.equal(a.starts[1]!.n, 1);
  assert.equal(a.starts[1]!.score, '0,0');
  assert.equal(b.starts[1]!.score, '0,0');
  assert.equal(a.starts[1]!.server, 1);
  assert.equal(b.starts[1]!.server, 0);
});

test('points to win: both begin with what the first of the two has heard, and a running match keeps its length', () => {
  const o = pair(),
    a = o.sit(0, 11),
    b = o.sit(1, 12);
  o.meet();
  a.duel.plays(3);
  b.duel.plays(7);
  o.go(60, () => a.starts.length > 0 && b.starts.length > 0);
  assert.deepEqual([a.starts[0]!.to, b.starts[0]!.to], [3, 3]);
  a.duel.plays(7);
  a.pause('pause');
  o.go(900, () => a.done && b.done);
  assert.ok(a.starts.length > 1 && a.starts.every(s => s.to === 3) && b.starts.every(s => s.to === 3));
  assert.ok(Math.max(...a.over[0]!) < 7 && isOver(a.over[0]!, 3));
  // One is ready for the next match already when somebody changes it.
  a.duel.ready();
  o.go(0.5, () => false);
  a.duel.plays(5);
  assert.equal(a.duel.mine, null, 'gets ready again');
  a.duel.ready();
  o.go(0.5, () => false);
  b.duel.ready();
  o.go(1, () => false);
  assert.deepEqual([a.starts.at(-1)!.to, b.starts.at(-1)!.to, a.starts.at(-1)!.n], [5, 5, 1]);
});

test('the other hand, chosen between two matches, reaches the other phone and changes nothing else', () => {
  let t = 0;
  const line = loop({ delay: 0.03 }),
    a = new Phone(line.a, () => t, 5),
    b = new Phone(line.b, () => t, 6);
  a.duel.joined(0);
  b.duel.joined(1);
  const go = (secs: number) => {
    for (const end = t + secs; t < end; t += STEP) {
      line.tick(t);
      for (const x of [a, b]) x.duel.beat();
    }
  };
  go(0.5);
  assert.equal(b.duel.other!.hand, 1);
  a.duel.dressed({ look: 'gramps', hand: -1 });
  go(0.2);
  assert.deepEqual(b.duel.other, { look: 'gramps', hand: -1 });
  assert.deepEqual([...b.duel.score], [0, 0]);
  a.duel.ready();
  go(0.1);
  b.duel.dressed({ look: 'hero', hand: -1 });
  b.duel.ready();
  go(0.2);
  assert.ok(a.duel.playing && b.duel.playing);
  assert.equal(a.duel.other!.hand, -1);
});

/** Two phones on one long line, by hand. */
function pair(delay = 0.03) {
  let t = 0,
    g = 0;
  const line = loop({ delay }),
    phones: Phone[] = [],
    wires: Wire[] = [];
  const sit = (i: 0 | 1, seed: number) => {
    const w = (wires[i] = new Wire(i ? line.b : line.a, () => t, null)),
      p = (phones[i] = new Phone(w, () => t, seed));
    w.onNew = () => p.duel.joined(i);
    w.onBack = () => p.duel.back();
    return p;
  };
  return {
    line,
    sit,
    wires,
    get t() {
      return t;
    },
    meet() {
      g++;
      line.mend();
      wires.forEach((w, i) => w.meet(g, i === 0));
    },
    go(secs: number, until = () => false) {
      for (const end = t + secs; t < end && !until(); t += STEP) {
        line.tick(t);
        wires.forEach(w => w.tick());
        for (const x of phones) {
          x.live(t);
          x.step();
        }
      }
    },
  };
}

test('a short break is not even noticed as long as the phones hear each other directly', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const o = play({
      delay: 0.12,
      jitter: 0.03,
      seed: seed * 31,
      gaps: [
        [8, 1],
        [15, 6],
        [30, 20],
        [60, 3],
      ],
      air: { delay: 0.04, jitter: 0.03, loss: 0.15, open: 0.5 },
    });
    agree(o, `seed ${seed}`);
    assert.equal(o.a.holds.length + o.b.holds.length, 0, `seed ${seed}: ${o.a.holds} ${o.b.holds}`);
    assert.equal(o.a.starts.length, 1);
    assert.deepEqual(o.a.points, o.b.points.map(mirror));
  }
});

test('with nothing but the long way, up to three seconds are bridged, and nothing counts twice or is lost', () => {
  let stops = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const o = play({
      delay: 0.08,
      jitter: 0.03,
      seed: seed * 37,
      gaps: Array.from({ length: 12 }, (_, i) => [6 + i * 9.7, 0.4 + (i % 6) * 0.5]),
    });
    agree(o, `seed ${seed}`);
    stops += o.a.holds.length;
    assert.deepEqual(o.a.points, o.b.points.map(mirror));
  }
  assert.equal(stops, 0);
});

test('when both ways are gone for long, play stops on both phones and goes on by itself from the same score', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const o = play({
        delay: 0.08,
        jitter: 0.03,
        seed: seed * 41,
        gaps: [[12, 10]],
        air: { delay: 0.04, jitter: 0.03, loss: 0.1, open: 0.5, mute: [12, 22] },
        until: (_a, _b, t) => t > 26,
      }),
      { a, b } = o;
    assert.ok(a.duel.playing && b.duel.playing, `seed ${seed}`);
    assert.deepEqual([a.starts.length, b.starts.length], [2, 2]);
    assert.ok(a.holds.includes('silent') && b.holds.includes('silent'));
    assert.equal(a.starts[1]!.score, mirror(b.starts[1]!.score));
    assert.notEqual(a.starts[1]!.server, b.starts[1]!.server);
  }
});

test('the usual delay is not the whole truth: a ball waits for the slowest answer that has been seen just now', () => {
  const p = pair(0.05),
    a = p.sit(0, 1),
    b = p.sit(1, 2);
  p.meet();
  p.go(20, () => a.duel.playing && b.duel.playing);
  p.go(8);
  assert.ok(a.duel.trip < 0.15);
  assert.ok(a.duel.lag < 0.2);
  p.line.cut();
  p.go(1.6);
  assert.ok(a.duel.trip < 0.15, 'the middle of the last few has not changed');
  assert.ok(a.duel.lag > 0.5, `${a.duel.lag}`);
  p.meet();
  p.go(8);
  assert.ok(a.duel.lag < 0.2, 'and it is forgotten soon');
});

test('both ends always decide the same: go on, or begin anew', () => {
  const p = pair(),
    a = p.sit(0, 3);
  let b = p.sit(1, 4);
  const news = { a: 0, b: 0 };
  const count = () => {
    const [x, y] = p.wires,
      na = x!.onNew,
      nb = y!.onNew;
    x!.onNew = () => {
      news.a++;
      na();
    };
    y!.onNew = () => {
      news.b++;
      nb();
    };
  };
  count();
  p.meet();
  p.go(1);
  assert.deepEqual(news, { a: 1, b: 1 });
  for (let i = 0; i < 5; i++) {
    p.line.cut();
    p.go(0.4);
    p.meet();
    p.go(0.4);
  }
  assert.deepEqual(news, { a: 1, b: 1 }, 'they still know each other');
  // The hello of one is lost: the next one finds them again, on the same terms.
  p.line.cut();
  p.meet();
  p.line.cut();
  p.go(0.2);
  p.meet();
  p.go(0.5);
  assert.deepEqual(news, { a: 1, b: 1 });
  b = p.sit(1, 5);
  const wa = p.wires[0]!,
    nb = p.wires[1]!.onNew;
  p.wires[1]!.onNew = () => {
    news.b++;
    nb();
  };
  p.meet();
  p.go(0.5);
  assert.deepEqual(news, { a: 2, b: 2 }, 'somebody new');
  assert.ok(a.duel.other && b.duel.other);
  void wa;
  // Somebody new, and one hello of the two is lost.
  b = p.sit(1, 6);
  const n2 = p.wires[1]!.onNew;
  p.wires[1]!.onNew = () => {
    news.b++;
    n2();
  };
  p.line.mend();
  p.wires[0]!.meet(90, true);
  p.go(0.2);
  p.line.cut();
  p.wires[1]!.meet(90, false);
  p.go(0.2);
  p.line.mend();
  p.wires.forEach((w, i) => w.meet(91, !i));
  p.go(1);
  assert.ok(a.duel.other && b.duel.other);
  p.go(30, () => a.duel.playing && b.duel.playing);
  assert.ok(a.duel.playing && b.duel.playing);
});

test('whoever loads the page again gets the score back', () => {
  const p = pair(),
    a = p.sit(0, 5);
  let b = p.sit(1, 6);
  p.meet();
  const { go } = p;
  go(900, () => !!a.m && a.m.score[0] + a.m.score[1] >= 5);
  const was = a.m!.score.join();
  p.line.cut();
  b = p.sit(1, 8);
  go(0.5);
  p.meet();
  go(3);
  assert.equal(a.starts.at(-1)!.score, was);
  assert.equal(b.starts.at(-1)!.score, mirror(was));
  go(900, () => a.done && b.done);
  assert.deepEqual(a.over[0], [...b.over[0]!].reverse());
});

test('a game from before this one is told that it is too old, and the other way round', () => {
  const p = pair(),
    a = p.sit(0, 7),
    sent: Record<string, unknown>[] = [];
  p.line.b.onMessage = m => sent.push(m as Record<string, unknown>);
  p.wires[0]!.meet(1, true);
  p.go(0.2);
  // Its first word is what the old game knows as a hello, with another number.
  assert.equal(sent[0]!.k, 'hi');
  assert.equal(sent[0]!.v, VERSION);
  assert.equal(sent[0]!.g, 1);
  assert.equal('s' in sent[0]!, false);
  assert.equal(sent.length, 1, 'and nothing else');
  p.line.b.send({ k: 'hi', v: 2, look: 'hero', hand: 1, e: 1, n: 0, score: [0, 0], g: 1, i: 1 });
  p.go(0.2);
  assert.equal(a.duel.gap, 2 - VERSION);
  a.duel.ready();
  assert.equal(a.duel.mine, null);
});

test('a different version is noticed instead of misunderstood', () => {
  let t = 0;
  const line = loop({ delay: 0.03 }),
    a = new Phone(line.a, () => t, 5),
    b = new Phone(line.b, () => t, 6);
  a.duel.joined(0);
  b.duel.joined(1);
  const go = (secs: number) => {
    for (const end = t + secs; t < end; t += STEP) {
      line.tick(t);
      for (const x of [a, b]) {
        x.live(t);
        x.step();
      }
    }
  };
  go(5);
  assert.ok(a.duel.playing);
  b.duel.hold('pause');
  go(0.2);
  assert.ok(a.duel.away && !a.duel.playing);
  a.duel.joined(0);
  line.b.send({ k: 'hi', v: VERSION + 1, something: 'new' });
  go(0.2);
  assert.equal(a.duel.gap, 1);
  a.duel.ready();
  assert.equal(a.duel.mine, null);
});

test('who serves follows from the score, just as in the match itself', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const r = new Rng(seed),
      first = (seed % 2) as Side,
      m = new Match({ first, to: TO });
    while (m.phase !== 'over') {
      assert.equal(m.server, serverAt(m.score, first), m.score.join());
      m.remote = 1;
      m.phase = 'rally';
      m.hears({ k: 'point', mine: r.next() < 0.5, why: 'out' });
      const p = m.t;
      while (m.t < p + 2.2 && m.score.every(x => x < 99)) m.step();
      if (isOver(m.score)) break;
    }
    assert.ok(isOver(m.score));
  }
});

test('an incoming ball flies at its true speed, only the one flying away is slowed', () => {
  // Where the match has just stopped is chance: in some of them a ball is on its way over there.
  let slowed = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { a, b } = play({ delay: 0.08, jitter: 0.02, seed, most: 30 });
    for (const p of [a, b]) {
      if (p.m!.away < 1 && p.m!.away >= 0.6) slowed++;
      assert.ok(p.duel.trip > 0.12 && p.duel.trip < 0.24, `measured ${p.duel.trip}`);
    }
  }
  assert.ok(slowed > 0);
});

test('nonsense from the line is dropped', () => {
  const ball = { x: 0, y: 1, z: 1.5, vx: 0, vy: 1, vz: -4, top: 0, side: 0 },
    hit = { k: 'hit', ball, shot: 'drive', grade: 'good', charge: 0, stretch: 0, rally: 3 },
    hi = { k: 'hi', v: VERSION, look: 'hero', hand: 1, e: 0, n: 0, score: [0, 0] },
    st = { q: 1, e: 1, on: 'ready', n: 0, score: [0, 0], to: 0, wish: 5 };
  for (const k of ['set', 'ping']) assert.ok(read({ k, t: 1, st }));
  assert.ok(read({ k: 'hold', why: 'lobby', st }));
  assert.deepEqual(read({ k: 'miss', why: 'early', shot: 'snake', way: -1 }), { k: 'miss', why: 'early', shot: 'snake', way: -1 });
  for (const odd of [
    { shot: 'laser', way: 1 },
    { shot: 'snake', way: 7 },
    { shot: 'drive', way: 1 },
  ]) {
    const l = read({ k: 'miss', why: 'early', ...odd }) as { shot?: string; way?: number } | null;
    assert.ok(!l || !l.shot || (l.shot === 'snake' && Math.abs(l.way ?? 1) === 1), JSON.stringify(l));
  }
  assert.ok(read({ k: 'point', mine: true, why: 'bonk' }));
  assert.ok(read(hit));
  assert.ok(read(hi));
  for (const shot of ['turnaround', 'snake']) assert.ok(read({ ...hit, shot }));
  const pose = { k: 'pose', x: 0, z: 2, charge: 0 };
  assert.deepEqual(read(pose), { ...pose, turn: 0, low: false, leap: false });
  assert.deepEqual(read({ ...pose, turn: -0.5, low: true, leap: true }), { ...pose, turn: -0.5, low: true, leap: true });
  for (const turn of [7, NaN, 'x', null]) assert.deepEqual(read({ ...pose, turn, low: 1 }), { ...pose, turn: 0, low: false, leap: false });
  for (const bad of [
    null,
    4,
    'hit',
    [],
    {},
    { k: 'boom' },
    { ...hit, ball: null },
    { ...hit, ball: { ...ball, vz: 900 } },
    { ...hit, ball: { ...ball, x: NaN } },
    { ...hit, ball: { ...ball, y: '1' } },
    { ...hit, shot: 'laser' },
    { ...hit, rally: -1 },
    { k: 'pose', x: 99, z: 1, charge: 0 },
    { k: 'point', mine: 1, why: 'out' },
    { k: 'miss', why: 'bored' },
    { ...hi, hand: 2 },
    { ...hi, score: [1, 1000] },
    { ...hi, e: 0.5 },
    { k: 'set' },
    { k: 'set', st: { ...st, score: [0, '7'] } },
    { k: 'set', st: { ...st, on: 'bored' } },
    { k: 'set', st: { ...st, to: 4 } },
    { k: 'set', st: { ...st, wish: 0 } },
    { k: 'hold', st, why: 'lunch' },
    { k: 'ping', t: 1 },
    { k: 'ping', t: 1, st: { ...st, q: -1 } },
    { k: 'score', score: [1] },
  ])
    assert.equal(read(bad), null, JSON.stringify(bad));
});

/** Somebody with the real game in front of them: pauses, puts the phone away, goes back to the lobby, comes back, loads the page again. Gets ready by the same rules as keepUp() in game.ts. */
class Life {
  busy: Busy | null = null;
  till = 0;
  gripTill = 0;
  playing = 0;
  phone: Phone;
  private short = false;
  constructor(phone: Phone) {
    this.phone = phone;
  }
  take(why: Busy, t: number, secs: number) {
    this.busy = why;
    this.till = t + secs;
    this.gripTill = 0;
    this.short = false;
    this.phone.duel.hold(why);
  }
  live(t: number, quiet: boolean) {
    const d = this.phone.duel,
      h = this.phone.holds,
      last = h.length ? h.splice(0).at(-1)! : null;
    if (last) {
      this.gripTill = 0;
      this.short = last === 'sync' || last === 'silent';
    }
    // A phone that is put away draws nothing and says nothing of its own accord.
    if (this.busy === 'away' && t < this.till) return;
    if (this.busy && t >= this.till) this.busy = null;
    d.be(this.busy);
    d.beat();
    if (d.playing) {
      this.playing++;
      return;
    }
    if (this.busy || !d.other || d.mine || d.away || d.silence > 3 || quiet) {
      this.gripTill = 0;
      return;
    }
    if (!this.gripTill) this.gripTill = t + (this.short ? 0 : 1.35);
    if (t >= this.gripTill) {
      this.gripTill = 0;
      d.ready();
    }
  }
}
test('whatever both players do at the same time, the match always goes on once both are back', () => {
  let both = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const r = new Rng(seed),
      delay = 0.02 + r.next() * 0.25;
    let t = 0,
      g = 0,
      mendAt = 0.1;
    const line = loop({ delay, jitter: delay / 2, loss: 0.04, random: () => r.next() }),
      wires: Wire[] = [],
      lives: Life[] = [];
    const sit = (i: 0 | 1) => {
      const w = (wires[i] = new Wire(i ? line.b : line.a, () => t, null)),
        p = new Phone(w, () => t, seed * 10 + i);
      w.onNew = () => p.duel.joined(i);
      w.onBack = () => p.duel.back();
      lives[i] = new Life(p);
    };
    sit(0);
    sit(1);
    const tick = () => {
      t += 0.05;
      line.tick(t);
      if (mendAt && t >= mendAt) {
        mendAt = 0;
        g++;
        line.mend();
        wires.forEach((w, i) => w.meet(g, i === 0));
      }
      wires.forEach(w => w.tick());
      for (const l of lives) l.live(t, false);
    };
    const busy = (i: number) => lives[i]!.take((['pause', 'away', 'lobby'] as const)[Math.floor(r.next() * 3)]!, t, r.next() * 8);
    for (const end = 6 + r.next() * 25; t < end; ) {
      tick();
      const k = r.next();
      if (k < 0.01) busy(r.next() < 0.5 ? 0 : 1);
      else if (k < 0.016) {
        busy(0);
        busy(1);
        both++;
      } else if (k < 0.02 && !mendAt) {
        line.cut();
        mendAt = t + r.next() * 9;
      } else if (k < 0.022 && !mendAt) {
        line.cut();
        sit(r.next() < 0.5 ? 0 : 1);
        mendAt = t + 0.5;
      } else if (k > 0.995) lives[r.next() < 0.5 ? 0 : 1]!.phone.duel.plays([3, 5, 7][Math.floor(r.next() * 3)]!);
    }
    for (let i = 0; i < 20 * 22; i++) tick();
    const [a, b] = lives.map(l => l.phone.duel) as [Duel, Duel];
    assert.equal(a.to, b.to, `seed ${seed}: to ${a.to} and ${b.to}`);
    assert.ok(a.playing && b.playing, `seed ${seed}: ${a.playing} ${a.doing} ${!!a.mine} / ${b.playing} ${b.doing} ${!!b.mine}`);
  }
  assert.ok(both > 500, `${both} times both at once`);
});
test('two who look at another app at the same time do not wait for each other for ever', () => {
  let t = 0;
  const line = loop({ delay: 0.06 }),
    lives = [line.a, line.b].map((l, i) => new Life(new Phone(l, () => t, i))),
    [a, b] = lives.map(l => l.phone.duel) as [Duel, Duel];
  a.joined(0);
  b.joined(1);
  const go = (secs: number) => {
    for (const end = t + secs; t < end; t += 0.05) {
      line.tick(t);
      for (const l of lives) l.live(t, false);
    }
  };
  go(5);
  assert.ok(a.playing && b.playing);
  lives[0]!.take('away', t, 3);
  lives[1]!.take('away', t, 6);
  go(1);
  assert.ok(a.away && b.away && !a.playing && !b.playing);
  go(4);
  assert.ok(a.away, 'the other one is still away');
  assert.ok(!a.playing);
  go(5);
  assert.ok(a.playing && b.playing);
});
