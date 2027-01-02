import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '../src/core/match.ts';
import {
  FAST,
  GOALS,
  LIFE,
  MOST,
  PAY,
  PLANS,
  Profile,
  dayOf,
  flat,
  further,
  goalOf,
  goalsOf,
  headStart,
  newMe,
  planAt,
  readMe,
  standing,
  step,
  swapsAt,
  times,
  upTo,
  type Gain,
  type Me,
} from '../src/profile.ts';
import { CROWN, lock } from '../src/wardrobe.ts';

let date = '2027-01-04';
const fresh = (me: Partial<Me> = {}) => {
  date = '2027-01-04';
  const p = new Profile({ ...newMe(), ...me }, () => date);
  p.begin();
  return p;
};
const hit = (shot: string, o: object = {}): GameEvent =>
  ({
    type: 'hit',
    side: 0,
    shot,
    grade: 'good',
    e: 0,
    x: 0,
    y: 1,
    z: 1,
    speed: 5,
    top: 0,
    bend: 1,
    charge: 0,
    stretch: 0,
    rally: 3,
    ...o,
  }) as GameEvent;
const lands = (x = 0): GameEvent => ({ type: 'bounce', side: 1, x, z: -1, speed: 4, top: 0, bend: 0 });
const back: GameEvent = {
  type: 'hit',
  side: 1,
  shot: 'drive',
  grade: 'good',
  e: 0,
  x: 0,
  y: 1,
  z: -1,
  speed: 5,
  top: 0,
  bend: 0,
  charge: 0,
  stretch: 0,
  rally: 4,
};
const point = (winner: 0 | 1, by: string | null = null): GameEvent =>
  ({ type: 'point', winner, why: 'winner', rally: 5, by, score: [1, 0] }) as GameEvent;
/** Without what is only counted for the titles. */
const paid = (l: Gain[]) => l.filter(x => x.type !== 'life');
/** The goals of the day out of the way, to look at the plain pay. */
const quiet = (p: Profile) => {
  void p.goals;
  p.me.day.done = [...p.me.day.goals];
  p.me.day.all = true;
  return p;
};

test('every level takes a little more than the one before, up to level 50', () => {
  assert.equal(step(1), 200);
  assert.equal(step(2), 240);
  assert.equal(step(50), 2160);
  assert.equal(step(80), 2160);
  assert.deepEqual(standing(0), { n: 1, into: 0, of: 200 });
  assert.deepEqual(standing(199), { n: 1, into: 199, of: 200 });
  assert.deepEqual(standing(200), { n: 2, into: 0, of: 240 });
  assert.equal(upTo(1), 0);
  assert.equal(upTo(5), 1040);
  for (const n of [2, 5, 17, 50, 51, 90]) {
    assert.equal(standing(upTo(n)).n, n);
    assert.equal(standing(upTo(n) - 1).n, n - 1);
  }
});
test('a ball that lands, a point and a finished match bring experience', () => {
  const p = quiet(fresh());
  p.on(hit('serve'));
  p.on({ type: 'bounce', side: 0, x: 0, z: 1, speed: 3, top: 0, bend: 0 });
  assert.equal(p.me.xp, 0, 'the first bounce of a serve is on the own side');
  p.on(lands());
  assert.equal(p.me.xp, 1);
  p.on(lands());
  assert.equal(p.me.xp, 1, 'the second bounce counts nothing');
  p.on(back);
  p.on(hit('drive'));
  p.on({ type: 'net', x: 0, y: 1, cord: false, speed: 3 });
  p.on(point(1));
  assert.equal(p.me.xp, 1, 'into the net');
  p.on(point(0));
  assert.equal(p.me.xp, 6);
  for (let i = 0; i < 20; i++) {
    p.on(hit('drive'));
    p.on(lands());
    p.on(back);
  }
  const was = p.me.xp;
  p.finish({ won: false });
  assert.equal(p.me.xp - was, PAY.done);
  assert.equal(p.haul().xp, p.me.xp);
  p.begin();
  assert.equal(p.haul().xp, 0);
  for (let i = 0; i < 20; i++) {
    p.on(hit('drive'));
    p.on(lands());
  }
  const now = p.me.xp;
  p.finish({ won: true });
  assert.equal(p.me.xp - now, PAY.won);
  assert.equal(p.me.style, 0, 'ordinary play brings levels, not style points');
  const got = p.haul().xp;
  p.me = { ...p.me, xp: p.me.xp + 5000 };
  assert.equal(p.haul().xp, got, 'what another tab has brought is not from this match');
  assert.deepEqual(p.haul().from, standing(p.me.xp - got));
});
test('giving a match away brings next to nothing', () => {
  const p = quiet(fresh());
  for (let i = 0; i < 40; i++) {
    p.begin();
    p.on(point(1));
    p.on(point(1));
    p.finish({ won: false });
  }
  assert.equal(p.me.xp, 0);
  assert.equal(p.me.day.n.games, undefined);
});

test('style points come from style shots that land, one for a good one and two for a perfect one, and from nothing else', () => {
  const p = quiet(fresh());
  let g = p.on(hit('turnaround'));
  assert.deepEqual(g, []);
  g = paid(p.on(lands()));
  assert.deepEqual(g, [{ type: 'style', n: 1, shot: 'turnaround', off: 'easy', shots: 1, times: 1, up: false }]);
  assert.equal(p.me.xp, PAY.land + PAY.flair);
  assert.equal(p.me.style, 1);
  assert.deepEqual(p.on(point(0, 'turnaround')), [], 'winning the point with it brings nothing more');
  p.on(hit('snake', { grade: 'perfect' }));
  g = paid(p.on(lands()));
  assert.deepEqual(g, [{ type: 'style', n: 2, shot: 'snake', off: 'easy', shots: 2, times: 1, up: false }]);
  assert.equal(p.me.style, 3);
  p.on(hit('turnaround'));
  p.on({ type: 'net', x: 0, y: 1, cord: false, speed: 3 });
  p.on(point(1));
  assert.equal(p.me.style, 3, 'into the net');
  for (let i = 0; i < 30; i++) {
    p.on(hit('smash', { grade: 'perfect' }));
    p.on(lands());
    p.on(back);
  }
  assert.equal(p.me.style, 3, 'ordinary shots bring none');
  const h = p.haul();
  assert.deepEqual([h.style, h.shots, h.raw, h.times], [3, 2, 3, 1]);
});
test('a style shot is worth more against a serve or a fast ball, and most against a smash', () => {
  const one = (theirs: GameEvent | null, grade = 'good') => {
      const p = quiet(fresh());
      if (theirs) p.on(theirs);
      p.on(hit('turnaround', { grade }));
      const g = p.on(lands()).find(x => x.type === 'style')!;
      assert.equal(p.me.style, g.n);
      return [g.n, g.off];
    },
    by = (shot: string, speed: number) => hit(shot, { side: 1, speed });
  for (const [ball, good, perfect, off] of [
    [by('drive', 4), 1, 2, 'easy'],
    [by('chop', FAST - 0.1), 1, 2, 'easy'],
    [by('serve', 3), 2, 3, 'serve'],
    [by('drive', FAST), 2, 3, 'fast'],
    [by('power', 7), 2, 3, 'fast'],
    [by('smash', 9), 3, 5, 'smash'],
    [by('smash', 5), 3, 5, 'smash'],
  ] as const) {
    assert.deepEqual(one(ball), [good, off]);
    assert.deepEqual(one(ball, 'perfect'), [perfect, off]);
    assert.equal(one(ball, 'late')[0], good, 'whatever lands without perfect timing');
  }
  const p = quiet(fresh());
  p.on(by('smash', 9));
  p.on(hit('drive'));
  p.on(lands());
  p.on(by('drive', 3));
  p.on(hit('snake', { grade: 'perfect' }));
  p.on(lands());
  assert.equal(p.me.style, 2, 'only the ball that was answered counts');
  p.on(by('smash', 9));
  p.begin();
  p.on(hit('snake'));
  p.on(lands());
  assert.equal(p.me.style, 3, 'a new match has forgotten it');
});
test('5, 10, 15 and 20 style shots in one match make all of them count more, and the next match begins anew', () => {
  assert.deepEqual([0, 4, 5, 9, 10, 14, 15, 19, 20, 99].map(times), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  assert.deepEqual([0, 4, 5, 13, 19, 20, 50].map(further), [5, 1, 5, 2, 1, null, null]);
  const p = quiet(fresh()),
    one = (grade = 'good') => {
      p.on(hit('snake', { grade }));
      const g = p.on(lands());
      p.on(back);
      return g.find(x => x.type === 'style')!;
    },
    l = [...Array(24)].map(() => one());
  assert.deepEqual(
    l.map(g => g.n),
    [1, 1, 1, 1, 6, 2, 2, 2, 2, 12, 3, 3, 3, 3, 18, 4, 4, 4, 4, 24, 1, 1, 1, 1],
    'what the earlier ones lack comes with the fifth, tenth ...; after the twentieth every one counts once',
  );
  assert.deepEqual(
    l.flatMap((g, i) => (g.up ? [i + 1] : [])),
    [5, 10, 15, 20],
  );
  assert.equal(p.me.style, MOST * 5 + 4);
  const h = p.haul();
  assert.deepEqual([h.style, h.shots, h.times], [104, 24, 5]);
  p.begin();
  assert.equal(one('perfect').n, 2, 'a new match');
  assert.equal(p.haul().shots, 1);
  assert.equal(p.me.style, 106);
  const q = quiet(fresh());
  for (let i = 0; i < 5; i++) {
    q.on(hit('turnaround', { grade: i % 2 ? 'perfect' : 'good' }));
    q.on(lands());
    q.on(point(i % 2 ? 0 : 1));
  }
  assert.equal(q.me.style, (3 * 1 + 2 * 2) * 2, 'points lost in between take nothing away');
});
test('coins come from points, matches, goals and levels', () => {
  const p = quiet(fresh());
  p.on(hit('drive'));
  p.on(lands());
  p.on(point(0));
  assert.equal(p.me.coins, PAY.beat);
  for (let i = 0; i < 6; i++) {
    p.on(hit('drive'));
    p.on(lands());
  }
  p.finish({ won: true });
  assert.equal(p.me.coins, PAY.beat + PAY.win);
  assert.equal(p.haul().coins, p.me.coins);
  assert.equal(p.me.style, 0);
  p.begin();
  assert.equal(p.haul().coins, 0);
  p.on(point(1));
  p.finish({ won: false });
  assert.equal(p.haul().coins, 0);
});

test('the goals of a day fit the level: more of them, harder ones, never two that count the same, and every goal gets its turn', () => {
  const seen = new Set<string>();
  let twice = 0,
    all = 0;
  for (const level of [1, 4, 5, 9, 10, 14, 19, 20, 24, 29, 34, 35, 60]) {
    const mix = planAt(level).mix;
    let last: string[] = [];
    for (let d = 0; d < 250; d++) {
      const day = dayOf(new Date(2026, 11, 1 + d)),
        l = goalsOf(day, level, last);
      assert.deepEqual(
        l.map(g => g.tier),
        [...mix],
        `level ${level}, ${day}`,
      );
      assert.equal(new Set(l.map(g => g.of)).size, mix.length);
      assert.ok(l.every(g => level >= g.from && level <= g.till));
      assert.deepEqual(goalsOf(day, level, last), l, 'the same for everybody');
      for (const g of l) {
        seen.add(g.id);
        all++;
        if (last.includes(g.id)) twice++;
      }
      last = l.map(g => g.id);
    }
  }
  assert.deepEqual(
    GOALS.filter(g => !seen.has(g.id)).map(g => g.id),
    [],
  );
  assert.equal(new Set(GOALS.map(g => g.id)).size, GOALS.length);
  assert.ok(twice < all * 0.03, `the same goal two days in a row: ${twice} of ${all}`);
  const worth = PLANS.map(p => p.mix.reduce((n, t) => n + PAY[t].xp, 0));
  worth.forEach((n, i) => assert.ok(i === 0 || n > worth[i - 1]! * 1.15, 'every step brings clearly more'));
  assert.ok(worth[0]! < 220 && worth.at(-1)! < 750);
});
test('goals from before they grew are still there, and nothing for show is asked of a beginner', () => {
  for (const id of [
    'land60',
    'perfect12',
    'won5',
    'chop10',
    'curve10',
    'block6',
    'lob4',
    'drop4',
    'games2',
    'turnaround1',
    'corner8',
    'power4',
    'land180',
    'perfect40',
    'won12',
    'smash5',
    'row15',
    'turnaround3',
    'snake2',
    'mult5',
    'tour1',
    'curve25',
    'run4',
    'row25',
    'land320',
    'won25',
    'turnaround6',
    'snake4',
    'smash12',
    'tour2',
    'perfect90',
  ])
    assert.ok(goalOf(id), id);
  for (const g of GOALS) {
    const from = { turnaround: 3, snake: 3, jump: 6, style: 5, hard: 12 }[g.of as 'jump'];
    if (from) assert.ok(g.from >= from, g.id);
  }
});
test('a goal pays once, as soon as it is reached', () => {
  const p = fresh(),
    g = goalOf('land60')!;
  void p.goals;
  p.me.day.goals = ['land60', 'tour1', 'row25'];
  const got: Gain[] = [];
  for (let i = 0; i < 70; i++) {
    p.on(hit('drive'));
    got.push(...p.on(lands()));
    if (i === 20) p.on(point(1));
    if (i === 58) assert.equal(p.goals[0]!.n, 59);
  }
  assert.deepEqual(
    got.filter(x => x.type === 'goal').map(x => x.goal.id),
    ['row25', 'land60'],
  );
  assert.ok(p.goals[0]!.done && p.goals[0]!.n === 60);
  assert.equal(p.me.day.n.row, 49, 'the lost ball ended the first row');
  assert.equal(p.goals[1]!.n, 0);
  assert.equal(p.me.xp, 70 + PAY[g.tier].xp + PAY.hard.xp);
  assert.equal(p.me.coins, PAY.easy.coins + PAY.hard.coins + PAY.level);
  assert.equal(p.me.style, 0);
  assert.deepEqual(
    got.filter(x => x.type === 'level'),
    [{ type: 'level', n: 2 }],
  );
  assert.deepEqual(
    p.haul().goals.map(x => x.id),
    ['row25', 'land60'],
  );
  assert.equal(p.haul().coins, p.me.coins);
  const coins = p.me.coins,
    last = p.finish({ won: true, tour: true }).find(x => x.type === 'goal')!;
  assert.ok(p.goals.every(x => x.done));
  assert.equal(last.all, planAt(2).all, 'and all of them together bring something on top');
  assert.equal(p.me.coins, coins + PAY.win + PAY.medium.coins + planAt(2).all);
  assert.ok(p.me.day.all);
});
test('a goal can be exchanged for another one that is just as hard and not reached yet: once a day, twice from level 20 on', () => {
  const q = fresh(),
    first = q.goals[0]!.goal;
  assert.equal(q.swap('nonsense'), false);
  assert.equal(q.swaps, 1);
  assert.ok(q.swap(first.id));
  assert.equal(q.goals[0]!.goal.tier, 'easy');
  assert.notEqual(q.goals[0]!.goal.of, first.of);
  assert.equal(q.swaps, 0);
  assert.equal(q.swap(q.goals[1]!.goal.id), false, 'once a day');
  assert.equal(new Set(q.goals.map(g => g.goal.of)).size, 4);
  date = '2027-01-05';
  assert.ok(q.swap(q.goals[2]!.goal.id));
  const r = fresh(),
    id0 = r.goals[0]!.goal.id;
  r.me.day.done = [id0];
  assert.equal(r.swap(id0), false, 'it is done');
  const p = fresh({ xp: upTo(20) }),
    id = p.goals[1]!.goal.id;
  assert.equal(swapsAt(19), 1);
  for (const g of GOALS) if (g.tier === 'medium' && g.of !== 'tour') p.me.day.n[g.of] = 999;
  if (!p.goals.some(g => g.goal.of === 'tour')) {
    assert.ok(p.swap(id));
    assert.equal(p.goals[1]!.goal.id, 'tour1', 'everything else is reached already');
    assert.equal(p.swaps, 1);
  }
});
test('everything for the titles is counted for ever', () => {
  const p = quiet(fresh()),
    by = (shot: string, speed: number) => hit(shot, { side: 1, speed });
  p.on(by('smash', 9));
  p.on(hit('turnaround', { grade: 'perfect' }));
  const l = p.on(lands()).filter(x => x.type === 'life');
  assert.deepEqual(l.map(x => x.of).sort(), ['five', 'hard', 'perfect', 'row', 'style', 'turnaround']);
  assert.deepEqual(
    l.find(x => x.of === 'five'),
    { type: 'life', of: 'five', was: 0, n: 1 },
  );
  p.on(by('drive', 3));
  p.on(hit('jump'));
  p.on(lands());
  assert.deepEqual(p.me.life, { five: 1, hard: 1, perfect: 1, row: 2, style: 2, turnaround: 1, jump: 1, smash: 1 });
  p.on(point(1));
  p.on(hit('drive'));
  p.on(lands());
  assert.equal(p.me.life.row, 2, 'the best one stays');
  for (let i = 0; i < 9; i++) {
    p.on(hit('drive'));
    p.on(lands());
  }
  p.finish({ won: true, tour: true, sweep: true });
  const ever: Me['life'] = p.me.life;
  assert.equal(ever.sweep, 1);
  p.begin();
  p.finish({ won: true, sweep: true });
  assert.equal(ever.sweep, 1, 'given away');
  assert.ok(Object.keys(p.me.life).every(k => (LIFE as readonly string[]).includes(k)));
});
test('the National Champion is paid once for ever, also after the game was closed', () => {
  const p = new Profile(newMe(), () => '2027-01-02');
  p.begin();
  const l = p.crown(),
    h = p.haul();
  assert.ok(l.some(g => g.type === 'life' && g.of === 'champion'));
  assert.ok(l.some(g => g.type === 'level'));
  assert.equal(h.xp, PAY.crown.xp);
  assert.equal(h.style, PAY.crown.style);
  assert.equal(h.coins, PAY.crown.coins + (p.level - 1) * PAY.level);
  const was = JSON.stringify(p.me);
  assert.deepEqual(p.crown(), []);
  assert.equal(JSON.stringify(p.me), was);
  const { me, points, life } = flat(p.me),
    q = new Profile(readMe(me, points, life)!, () => '2027-01-03');
  assert.deepEqual(q.crown(), []);
  assert.equal(q.me.style, PAY.crown.style);
  for (const i of CROWN) {
    const mine = { level: 1, own: [], stars: {} };
    assert.equal(lock(i.part, i.id, { ...mine, life: q.me.life }), null, i.id);
    assert.ok(lock(i.part, i.id, { ...mine, life: {} }), `${i.id} is locked before`);
  }
  assert.equal(CROWN.length, 4);
});
test('new goals at midnight; a clock that jumps back brings none', () => {
  const p = fresh();
  p.on(hit('drive'));
  p.on(lands());
  assert.equal(p.me.day.n.land, 1);
  date = '2027-01-05';
  assert.deepEqual(
    p.goals.map(g => g.goal.id),
    goalsOf(
      '2027-01-05',
      1,
      goalsOf('2027-01-04', 1).map(g => g.id),
    ).map(g => g.id),
  );
  assert.equal(p.me.day.n.land, undefined);
  p.on(hit('drive'));
  p.on(lands());
  date = '2027-01-04';
  void p.goals;
  assert.equal(p.me.day.date, '2027-01-05', 'somebody has travelled');
  assert.equal(p.me.day.n.land, 1);
  date = '2026-12-20';
  void p.goals;
  assert.equal(p.me.day.date, '2026-12-20', 'the clock was wrong before');
  date = 'nonsense';
  void p.goals;
  assert.equal(p.me.day.date, '2026-12-20');
});
test('buying takes coins or style points, once, and only if there are enough', () => {
  const p = fresh({ coins: 300, style: 80 });
  assert.equal(p.buy('cap', 400, 'coins'), false);
  assert.equal(p.buy('cap', 81, 'style'), false);
  assert.ok(p.buy('cap', 150, 'coins'));
  assert.deepEqual([p.me.coins, p.me.style], [150, 80]);
  assert.equal(p.buy('cap', 75, 'style'), false, 'it is there already');
  assert.equal(p.buy('x', 0, 'coins'), false);
  assert.ok(p.buy('bow', 75, 'style'));
  assert.deepEqual([p.me.coins, p.me.style], [150, 5]);
  assert.deepEqual(p.me.own, ['cap', 'bow']);
});
test('whoever has played before gets a head start, at most level 5', () => {
  assert.deepEqual(headStart({ learned: false, stars: 0, played: 0 }), newMe());
  const a = headStart({ learned: true, stars: 3, played: 6 });
  assert.equal(standing(a.xp).n, 2);
  assert.equal(a.coins, 40);
  assert.equal(a.style, 0);
  const b = headStart({ learned: true, stars: 24, played: 900 });
  assert.equal(standing(b.xp).n, 5);
  assert.equal(b.coins, 160);
  assert.equal(b.seen, 1);
});
test('junk in a saved game never stops it, and a good one comes back as it was', () => {
  for (const x of [null, 7, 'x', [], undefined]) assert.equal(readMe(x), null);
  assert.deepEqual(readMe({}), newMe());
  assert.deepEqual(readMe({ xp: 'many', style: -4, own: 'cap', day: { date: 'today', goals: 7, n: 'x' }, seen: 'x' }), newMe());
  assert.deepEqual(readMe({ xp: 1e99, own: ['cap', 'cap', 4, 'x'.repeat(50)] })!.own, ['cap']);
  const half = readMe({
    xp: 250,
    day: { date: '2027-01-04', goals: ['land60', 'nonsense'], done: ['land60', 'nonsense'], n: { land: 61, evil: 4, row: -3, won: 'x' } },
  })!;
  assert.equal(half.day.goals.length, 4, 'those of today stay, and others join them');
  assert.ok(half.day.goals.includes('land60'));
  assert.equal(new Set(half.day.goals.map(g => goalOf(g)!.of)).size, 4);
  assert.deepEqual(half.day.done, ['land60']);
  assert.deepEqual(half.day.n, { land: 61 });
  assert.deepEqual(
    [readMe({ style: 486 })!.coins, readMe({ style: 486 })!.style],
    [486, 48],
    'from before there were coins: everything stays as coins, and a tenth comes on top as style points',
  );
  assert.deepEqual([readMe({ style: 486 }, 7)!.coins, readMe({ style: 486 }, 7)!.style], [486, 7]);
  const p = fresh({ xp: 5000, coins: 77, style: 12, own: ['cap'] });
  p.on(hit('snake'));
  p.on(lands(1.1));
  p.swap(p.goals[1]!.goal.id);
  const disk = JSON.parse(JSON.stringify(flat(p.me)));
  assert.equal(disk.me.style, 77, 'an older game finds the coins where it looks for its points');
  assert.deepEqual(readMe(disk.me, disk.points, disk.life), p.me);
  assert.equal('life' in disk.me, false, 'an older game would drop it there');
  assert.deepEqual(readMe(disk.me, disk.points, { style: 'x', evil: 3, smash: 7.9 })!.life, { smash: 7 });
  assert.equal(readMe({ day: { date: '2027-01-04', swapped: true } })!.day.swapped, 1, 'from before there could be two');
});
