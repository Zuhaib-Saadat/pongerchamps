// Faces, phrases and moves: their numbers go over the line, so an old game and a new one have to mean the same.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOW, DISCO, EMOTES, LOBBY, PAGES, STANDS, TYPING, PHRASES, PINS, RETIRED, TRICK, TWIST, answer, moveOf } from '../src/emotes.ts';
import { Lesson, STEPS } from '../src/app/lesson.ts';
import { Brain } from '../src/core/brain.ts';
import { Match } from '../src/core/match.ts';
import { RIVALS } from '../src/roster.ts';
import { Thumb, type ThumbEvent } from '../src/input/gesture.ts';
import { hear } from '../src/net/meeting.ts';

test('a number means the same for ever', () => {
  const is = (n: number) => EMOTES.get(n)?.text;
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(is), ['😂', '😎', '😱', '😭', '❤️', '🔥']);
  assert.deepEqual([20, 23, 26, 27, 30, 31, 32, 38, 40].map(is), [
    'Hello!',
    'Yes!',
    'Nice shot!',
    'Oops!',
    'Good game!',
    'Again!',
    'Thanks!',
    "We'll see!",
    'Next, please!',
  ]);
  assert.deepEqual([TRICK, DISCO, TWIST, BOW], [90, 91, 92, 93]);
  assert.deepEqual(
    [90, 91, 92, 93, 94, 95, 96, 97].map(n => EMOTES.get(n)!.act),
    ['trick', 'disco', 'twist', 'bow', 'guitar', 'robot', 'spin', 'cheer'],
  );
  assert.deepEqual([6, 11, 17].map(is), ['👏', '😡', '🏓']);
  assert.deepEqual([41, 47, 50, 58].map(is), ['Sorry!', 'Is that all?', 'Blame my racket!', 'No way!']);
  assert.deepEqual([59, 66, 67, 68, 70, 72, 76].map(is), [
    'One moment!',
    "I'm next!",
    'Give me a sec!',
    'Shorter games?',
    'Can I have control?',
    'Sure!',
    'Got to go soon!',
  ]);
  assert.deepEqual([100, 103, 105, 111].map(is), ['Haha', 'Crying', 'On fire', 'Hooray']);
  for (const n of EMOTES.keys()) assert.ok(Number.isInteger(n) && n >= 0 && n < 200, 'the meeting place passes on nothing above 199');
});
test('there is something to say at every moment, and it is short', () => {
  for (const l of Object.values(PHRASES)) {
    assert.equal(new Set(l).size, 2);
    assert.ok(l.every(n => EMOTES.get(n)?.kind === 'word'));
    assert.ok(l.reduce((a, n) => a + EMOTES.get(n)!.text.length, 0) <= 26, 'two have to fit side by side');
  }
});
test('the tray has everything once, and every picture can be drawn', () => {
  const all = PAGES.flatMap(p => [...p.all]),
    hidden = [...EMOTES.keys()].filter(n => !all.includes(n));
  assert.equal(new Set(all).size, all.length);
  for (const n of all) assert.ok(EMOTES.has(n));
  const offered = [...Object.values(PHRASES).flat(), ...LOBBY, ...STANDS, ...RETIRED];
  for (const n of hidden) assert.ok(offered.includes(n), `${EMOTES.get(n)!.text} is offered nowhere`);
  for (const [n, e] of EMOTES) {
    assert.equal(!!e.pose, e.kind === 'sticker' || e.kind === 'move', String(n));
    // Those for the lobby alone stand in a row that goes on to the side.
    if (e.kind === 'word') assert.ok(e.text.length <= (all.includes(n) ? 18 : 22), e.text);
  }
  assert.equal(PINS.length, new Set(PINS).size);
});
test('the computer waits with its serve while somebody chooses, and not for good', () => {
  const m = new Match({ first: 1 }),
    b = new Brain(m, 1, RIVALS[0]!.style, 3);
  let tossed = -1;
  m.readyT = 0.35;
  const go = (until: number, busy: boolean) => {
    for (; m.t < until && tossed < 0; ) {
      if (busy) b.linger(0.7);
      b.step();
      m.step();
      for (const e of m.drain()) if (e.type === 'toss') tossed = m.t;
    }
  };
  go(8, true);
  assert.equal(tossed, -1);
  go(12, false);
  assert.ok(tossed > 8.5 && tossed < 9.2, `served at ${tossed}`);
});
test('the lessons teach the racket trick, a dance, and the tray', () => {
  const l = new Lesson();
  l.n = STEPS.findIndex(s => s.says === 'move');
  assert.ok(l.n > 0);
  assert.equal(l.said(BOW, true), false);
  assert.equal(l.done, 0, 'nice, but not asked for');
  assert.equal(l.said(TRICK, true), false);
  assert.equal(l.done, 1);
  assert.match(l.nudge!, /sideways/);
  assert.equal(l.said(TRICK, true), false);
  assert.equal(l.done, 1, 'the same once more is not a dance');
  assert.equal(l.said(TWIST, true), true);
  assert.ok(l.complete);
  assert.ok(l.next());
  assert.equal(l.step.says, 'any');
  assert.equal(l.said(DISCO, true), false, 'a swipe is no tap');
  assert.equal(l.said(DISCO, false), true);
  assert.equal(l.next(), false, 'the last lesson');
});
test('the computer answers with something that exists, or with nothing', () => {
  for (const n of [...EMOTES.keys(), 77, -1, NaN])
    for (let r = 0; r < 1; r += 0.05) {
      const a = answer(n, r);
      assert.ok(a === null || EMOTES.has(a), `${n} ${r}`);
    }
  assert.equal(answer(TRICK, 0), TRICK);
  assert.equal(answer(TRICK, 0.99), null);
});
test('a swipe up throws the racket, sideways are the two dances, down is a bow', () => {
  assert.deepEqual([0, 30, -40, 90, 60, -90, -120, 180, -170].map(moveOf), [TRICK, TRICK, TRICK, DISCO, DISCO, TWIST, TWIST, BOW, BOW]);
  const way = (dx: number, dy: number) => {
    const l: ThumbEvent[] = [],
      t = new Thumb(e => l.push(e));
    t.down(1, 200, 600, 0);
    for (let i = 1; i <= 6; i++) t.move(1, 200 + (dx * i) / 6, 600 + (dy * i) / 6, i * 0.012);
    t.up(1, 200 + dx, 600 + dy, 0.08);
    const s = l.find(e => e.type === 'swing');
    assert.ok(s?.type === 'swing');
    return moveOf(s.way);
  };
  assert.deepEqual([way(0, -120), way(140, -20), way(-140, 30), way(10, 120)], [TRICK, DISCO, TWIST, BOW]);
});
test('what others send is a number, nothing else', () => {
  assert.deepEqual(hear({ room: 'emote', from: 'p2', what: 91 }), { room: 'emote', from: 'p2', what: 91 });
  assert.deepEqual(hear({ room: 'emote', from: 'p2', what: 'You smell' }), { room: 'emote', from: 'p2', what: 0 });
});

test('friends choose from phrases instead of typing, and every one of them is a phrase with a place on the line', () => {
  assert.equal(TYPING, false, 'the owner has decided so');
  for (const l of [LOBBY, STANDS]) {
    assert.equal(new Set(l).size, l.length);
    for (const n of l) assert.equal(EMOTES.get(n)?.kind, 'word');
  }
});
