// The line of a lobby: winner stays, nobody blocks the others, and nobody loses their place because of a bad line.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOST, Room, WAIT, cleanChat, cleanName, cleanTitle, type Person } from '../meet/room.ts';
import { hear } from '../src/net/meeting.ts';
import { Rng } from '../src/core/math.ts';

const key = (n: number) => String(n).padStart(32, '0'),
  names = (r: Room) => r.d.people.map(p => p.name).join(' ');
function lobby(...who: string[]) {
  const r = new Room('lobby');
  who.forEach((n, i) => r.join(key(i), n, i === 0, i));
  return r;
}
const get = (r: Room, name: string) => r.d.people.find(p => p.name === name)!;
function match(r: Room, winner: string, now = 100) {
  const w = get(r, winner);
  r.started(w.id, r.d.pair);
  r.over(w.id, r.d.pair, true, now);
}

test('the winner stays and the loser goes to the end of the line', () => {
  const r = lobby('Ann', 'Bob', 'Cat', 'Dan');
  assert.equal(names(r), 'Ann Bob Cat Dan');
  const first = r.d.pair;
  match(r, 'Bob');
  assert.equal(names(r), 'Bob Cat Dan Ann');
  assert.ok(r.d.pair > first);
  assert.equal(r.d.rest, false);
  match(r, 'Bob');
  assert.equal(names(r), 'Bob Dan Ann Cat');
  assert.deepEqual(r.d.streak, { id: get(r, 'Bob').id, n: 2 });
  match(r, 'Dan');
  assert.equal(names(r), 'Dan Ann Cat Bob');
  assert.equal(r.d.streak.n, 1);
  assert.equal(get(r, 'Bob').wins, 2);
});
test('both report the end, but it counts once', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    pair = r.d.pair,
    a = get(r, 'Ann'),
    b = get(r, 'Bob');
  r.started(a.id, pair);
  r.over(a.id, pair, true, 9);
  r.over(b.id, pair, false, 9);
  r.over(a.id, pair, true, 9);
  assert.equal(names(r), 'Ann Cat Bob');
  assert.equal(a.wins, 1);
  r.over(a.id, r.d.pair, true, 9);
  assert.equal(a.wins, 1, 'a match that never began cannot end');
});
test('with two there is no line: they stay together for a rematch, until a third one comes', () => {
  const r = lobby('Ann', 'Bob'),
    pair = r.d.pair;
  match(r, 'Bob');
  assert.equal(r.d.pair, pair);
  assert.ok(r.d.rest);
  r.join(key(7), 'Cat', false, 50);
  assert.equal(names(r), 'Bob Cat Ann');
  assert.ok(r.d.pair > pair);
  assert.equal(r.d.rest, false);
  const s = lobby('Ann', 'Bob');
  match(s, 'Bob');
  s.started(get(s, 'Ann').id, s.d.pair);
  s.join(key(7), 'Cat', false, 50);
  assert.equal(names(s), 'Ann Bob Cat', 'a running rematch is not interrupted');
});
test('a broken line keeps the place, for a while', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    pair = r.d.pair,
    meet = r.d.meet,
    b = get(r, 'Bob');
  r.started(b.id, pair);
  r.away(b.id, 100);
  assert.equal(r.d.pair, pair);
  assert.equal(r.next(100), 100 + WAIT.player);
  r.tick(100 + WAIT.player - 1);
  assert.equal(names(r), 'Ann Bob Cat');
  const back = r.join(key(1), 'Bob', false, 120) as Person;
  assert.equal(back.id, b.id);
  assert.equal(r.d.pair, pair);
  assert.ok(r.d.meet > meet);
  r.away(b.id, 200);
  assert.ok(r.tick(200 + WAIT.player));
  assert.equal(names(r), 'Ann Cat Bob');
  assert.ok(r.d.pair > pair);
});
test('whoever leaves in the middle of a match keeps their place for a minute, then the next one plays', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    pair = r.d.pair,
    [a, b] = [get(r, 'Ann').id, get(r, 'Bob').id];
  for (const id of [a, b]) r.ready(id, pair);
  for (const id of [a, b]) r.started(id, pair);
  assert.ok(!r.tick(5000), 'a long match is not interrupted');
  // Gone to the lobby and back at the table in time.
  r.ready(b, pair, false, 5000);
  assert.equal(r.next(5000), 5000 + WAIT.ready);
  r.ready(b, pair, true, 5030);
  assert.ok(!r.tick(5000 + WAIT.ready + 1));
  // The word that they are back was lost, but play goes on.
  r.ready(b, pair, false, 6000);
  r.started(b, pair);
  assert.ok(!r.tick(6000 + WAIT.ready + 1));
  r.ready(b, pair, false, 7000);
  r.ready(b, pair, false, 7050);
  assert.ok(!r.tick(7000 + WAIT.ready - 1));
  assert.ok(r.tick(7000 + WAIT.ready), 'saying it twice does not buy time');
  assert.equal(names(r), 'Ann Cat Bob');
  assert.equal(r.d.started, false);
  // With nobody waiting there is no hurry.
  const s = lobby('Ann', 'Bob');
  s.started(get(s, 'Ann').id, s.d.pair);
  s.ready(get(s, 'Bob').id, s.d.pair, false, 10);
  assert.ok(!s.tick(3000));
  assert.equal(s.d.started, true, 'the match can go on');
});
test('somebody who looks at another app keeps their place and their line, but nobody waits for them for long', () => {
  const r = lobby('Ann', 'Bob', 'Cat', 'Dan'),
    pair = r.d.pair,
    meet = r.d.meet,
    b = get(r, 'Bob'),
    c = get(r, 'Cat');
  r.started(b.id, pair);
  assert.ok(r.apart(b.id, true, 100));
  assert.ok(!r.apart(b.id, true, 101), 'said twice');
  assert.equal(r.d.pair, pair);
  assert.equal(r.d.meet, meet, 'their line is still there');
  assert.deepEqual(
    r.view('p1').people.map(p => [p.here, p.apart]),
    [
      [true, false],
      [true, true],
      [true, false],
      [true, false],
    ],
  );
  assert.equal(r.next(100), 100 + WAIT.player);
  assert.ok(!r.tick(100 + WAIT.player - 1));
  assert.ok(r.apart(b.id, false, 120));
  assert.ok(!r.tick(100 + WAIT.player + 5), 'was back in time');
  r.apart(b.id, true, 200);
  assert.ok(r.tick(200 + WAIT.player));
  assert.equal(names(r), 'Ann Cat Dan Bob');
  // Whoever looks at the game comes before somebody who does not.
  r.apart(get(r, 'Dan').id, true, 300);
  r.apart(b.id, false, 300);
  match(r, 'Ann', 310);
  assert.equal(names(r), 'Ann Bob Dan Cat');
  // The line breaks as well: that says more. Back on the line everything is forgotten.
  r.apart(c.id, true, 400);
  r.away(c.id, 410);
  assert.deepEqual(
    r
      .view('p1')
      .people.filter(p => p.name === 'Cat')
      .map(p => [p.here, p.apart]),
    [[false, false]],
  );
  r.join(key(2), 'Cat', false, 420);
  assert.equal(get(r, 'Cat').apart, false);
  assert.ok(!r.apart('p99', true, 1));
  const o = hear({ ...r.view('p1'), people: [{ id: 'p1', name: 'Ann', here: true }] });
  assert.ok(o?.room === 'state');
  assert.equal(o.people[0]!.apart, false, 'from an older meeting place');
});
test('after a break of the line a phone reports again, and nothing counts twice', () => {
  const r = lobby('Ann', 'Bob'),
    a = get(r, 'Ann'),
    b = get(r, 'Bob'),
    pair = r.d.pair,
    go = () => r.d.go;
  r.started(a.id, pair, { n: 0 });
  r.started(b.id, pair, { n: 0 });
  r.scored(a.id, pair, 6, 4);
  r.over(b.id, pair, false, 50, [4, 7], 0);
  assert.equal(a.wins, 1);
  const was = go();
  r.started(a.id, pair, { n: 0 });
  assert.ok(r.d.rest && !r.d.started, 'that match is over');
  assert.equal(go(), was);
  r.over(a.id, pair, true, 51, [7, 4], 0);
  assert.equal(a.wins, 1);
  r.started(a.id, pair, { n: 1 });
  r.started(b.id, pair, { n: 1 });
  r.scored(a.id, pair, 3, 2);
  r.started(a.id, pair, { n: 1 });
  assert.deepEqual(r.d.score, [3, 2], 'the same match goes on');
  r.over(a.id, pair, true, 60, [7, 4], 0);
  assert.equal(a.wins, 1, 'told late');
  r.over(a.id, pair, false, 70, [5, 7], 1);
  assert.equal(b.wins, 1);
  assert.equal(r.d.last!.n, 2);
  // A new pair counts from the beginning. A game from before does not count at all.
  r.join(key(9), 'Cat', false, 80);
  const next = r.d.people[1]!,
    now = r.d.pair;
  assert.ok(now > pair);
  r.started(next.id, now, { n: 0 });
  assert.ok(r.d.started);
  r.over(next.id, now, true, 90, [7, 1], 0);
  assert.equal(next.wins, 1);
  r.started(r.d.people[0]!.id, r.d.pair);
  assert.ok(r.d.started);
});
test('whoever does not start keeps nobody waiting', () => {
  const r = lobby('Ann', 'Bob', 'Cat');
  r.ready(get(r, 'Ann').id, r.d.pair);
  assert.ok(!r.tick(30));
  assert.ok(r.tick(1 + WAIT.ready));
  assert.equal(names(r), 'Ann Cat Bob');
  const alone = lobby('Ann', 'Bob');
  assert.ok(!alone.tick(1000), 'nobody waits, so there is no hurry');
});
test('somebody who leaves in the middle of a match makes room', () => {
  const r = lobby('Ann', 'Bob', 'Cat');
  r.started(get(r, 'Ann').id, r.d.pair);
  r.leave(get(r, 'Ann').id, 20);
  assert.equal(names(r), 'Bob Cat');
  assert.equal(r.d.started, false);
  r.leave(get(r, 'Cat').id, 21);
  r.leave(get(r, 'Bob').id, 22);
  assert.ok(!r.dead(23));
  assert.ok(r.dead(23 + WAIT.room));
});
test('a closed or a full lobby says so', () => {
  assert.equal(new Room('lobby').join(key(1), 'Ann', false, 0), 'gone');
  const r = new Room('lobby');
  for (let i = 0; i < MOST.lobby; i++) assert.notEqual(typeof r.join(key(i), `P${i}`, true, 0), 'string');
  assert.equal(r.join(key(99), 'Late', true, 0), 'full');
  assert.notEqual(r.join(key(3), 'P3', false, 0), 'full');
  const q = new Room('random');
  q.join(key(1), 'a', true, 0);
  q.join(key(2), 'b', true, 0);
  assert.equal(q.join(key(3), 'c', true, 0), 'full');
});
test('those who watch learn who serves first, with which racket, and when play begins again', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    a = get(r, 'Ann'),
    b = get(r, 'Bob'),
    pair = r.d.pair,
    go = r.d.go;
  r.started(b.id, pair, { first: 0, look: 'gramps', hand: -1 });
  assert.equal(r.d.go, go, 'only one of the two is counted');
  r.started(a.id, pair, { first: 1, look: 'no such <b>', hand: 7 });
  const v = r.view('p3');
  assert.equal(v.first, 1);
  assert.equal(v.go, go + 1);
  assert.ok(v.started);
  assert.deepEqual(
    v.people.map(p => [p.look, p.hand]),
    [
      ['hero', 1],
      ['gramps', -1],
      ['hero', 1],
    ],
  );
  r.started(get(r, 'Cat').id, pair, { first: 0 });
  assert.equal(r.d.go, go + 1, 'whoever waits cannot start anything');
  const old = JSON.parse(JSON.stringify(r.d)) as Partial<typeof r.d>;
  delete old.go;
  delete old.first;
  assert.equal(new Room('lobby', old as typeof r.d).view('p1').go, 0, 'a lobby from before still opens');
});
test('everybody sees what the others wear, from the moment they come in', () => {
  const r = new Room('lobby'),
    code = 'a0123456789abcdef-1c';
  r.join(key(1), 'Ann', true, 0, { look: code, hand: '-1' });
  r.join(key(2), 'Bob', false, 1);
  const seen = () => r.view('p2').people.map(p => [p.look, p.hand]);
  assert.deepEqual(
    seen(),
    [
      [code, -1],
      ['hero', 1],
    ],
    'an older game says nothing about it',
  );
  assert.ok(r.wear('p2', { look: 'polly', hand: 1 }));
  assert.ok(!r.wear('p2', { look: 'polly', hand: 1 }), 'nothing new');
  assert.ok(!r.wear('p9', { look: 'polly', hand: 1 }));
  assert.deepEqual(seen(), [
    [code, -1],
    ['polly', 1],
  ]);
  // Back after a break of the line, in something else. And an older game, which says nothing, keeps what is known.
  r.away('p1', 5);
  r.join(key(1), 'Ann', false, 6, { look: 'a1', hand: '1' });
  r.away('p2', 7);
  r.join(key(2), 'Bob', false, 8);
  assert.deepEqual(seen(), [
    ['a1', 1],
    ['polly', 1],
  ]);
  for (const bad of [7, null, '', '<b>', 'x y', 'a'.repeat(41), {}]) {
    r.wear('p2', { look: bad, hand: 'left' });
    assert.deepEqual(seen()[1], ['hero', 1]);
  }
  // Room for a longer code some day: neither the place nor the phones cut it off.
  const long = 'b' + 'z'.repeat(39);
  r.wear('p2', { look: long, hand: 1 });
  const m = hear(JSON.parse(JSON.stringify(r.view('p1'))));
  assert.equal(m?.room === 'state' && m.people[1]!.look, long);
});
test('whoever opened the lobby names it and chooses its arena, nobody else', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    a = get(r, 'Ann'),
    b = get(r, 'Bob');
  assert.equal(r.view('p2').host, a.id);
  assert.equal(r.view('p2').arena, 'mix', 'another one every match, until somebody chooses');
  assert.ok(!r.furnish(b.id, { title: 'Mine', arena: 'orbit' }));
  assert.ok(r.furnish(a.id, { title: '  Friday\n ping pong for all of us ', arena: 'orbit' }));
  assert.equal(r.d.title, 'Friday ping pong for');
  assert.equal(r.d.arena, 'orbit');
  assert.ok(!r.furnish(a.id, { arena: 'orbit' }), 'nothing new');
  for (const arena of ['', 'A B', '<b>', 'x'.repeat(40), 7, null]) assert.ok(!r.furnish(a.id, { arena }));
  assert.equal(r.d.title, 'Friday ping pong for', 'one can be changed without the other');
  match(r, 'Bob');
  assert.equal(r.d.arena, 'orbit');
  assert.equal(r.view(b.id).host, a.id, 'losing has nothing to do with it');
  r.away(a.id, 200);
  assert.equal(r.view(b.id).host, b.id, 'somebody has to be able to choose');
  r.join(key(0), 'Ann', false, 210);
  assert.equal(r.view(b.id).host, a.id);
  r.leave(a.id, 220);
  assert.equal(r.d.host, b.id);
  r.leave(b.id, 230);
  assert.equal(r.view('p3').host, get(r, 'Cat').id);
  const q = new Room('random');
  q.join(key(1), 'a', true, 0);
  assert.ok(!q.furnish('p1', { title: 'typed' }), 'strangers never see anything typed');
  assert.equal(cleanTitle(' '), '');
});
test('everybody learns how the last match ended', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    a = get(r, 'Ann'),
    b = get(r, 'Bob'),
    pair = r.d.pair;
  assert.equal(r.view('p1').last, null);
  r.started(a.id, pair);
  r.scored(a.id, pair, 4, 6);
  r.over(b.id, pair, true, 50, [7, 4]);
  r.over(a.id, pair, false, 50, [4, 7]);
  assert.deepEqual(r.view('p3').last, { n: 1, won: b.id, lost: a.id, names: ['Bob', 'Ann'], score: [7, 4] });
  r.leave(a.id, 60);
  assert.equal(r.view('p3').last!.names[1], 'Ann', 'also when the loser has gone');
  match(r, 'Cat');
  assert.equal(r.d.last!.n, 2);
  assert.deepEqual(r.d.last!.names, ['Cat', 'Bob']);
  // What the phone makes of it, from this meeting place and from an older one.
  const said = hear(JSON.parse(JSON.stringify(r.view('p3'))));
  assert.ok(said?.room === 'state');
  assert.deepEqual([said.last?.names, said.arena, said.host], [['Cat', 'Bob'], 'mix', b.id]);
  const old = { ...r.view('p3') } as Record<string, unknown>;
  for (const k of ['host', 'title', 'arena', 'last']) delete old[k];
  const o = hear(old);
  assert.ok(o?.room === 'state');
  assert.deepEqual([o.host, o.title, o.arena, o.last], ['', '', 'mix', null]);
  const d = JSON.parse(JSON.stringify(r.d)) as Partial<typeof r.d>;
  for (const k of ['host', 'title', 'arena', 'last'] as const) delete d[k];
  const back = new Room('lobby', d as typeof r.d);
  assert.equal(back.view('p3').host, back.d.people[0]!.id, 'a lobby from before still opens');
  assert.equal(back.d.arena, 'mix');
});
test('nobody gets to see the keys of the others', () => {
  const r = lobby('Ann', 'Bob');
  assert.ok(!JSON.stringify(r.view('p1')).includes(key(1)));
});
test('names and messages are cut to size', () => {
  assert.equal(cleanName('  \u0000\u202eA very long name indeed '), 'A very long na');
  assert.equal(cleanName(' \n '), 'Player');
  assert.equal(cleanChat('x'.repeat(500)).length, 120);
  assert.equal(cleanChat('hi\n\nthere'), 'hi there');
});
test('whatever happens: the players come first, nobody is there twice, and the room never gets stuck', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const g = new Rng(seed),
      r = new Room('lobby');
    let now = 0;
    r.join(key(0), 'P0', true, 0);
    for (let i = 0; i < 400; i++) {
      now += g.next() * 20;
      const n = Math.floor(g.next() * 10),
        p = r.d.people[Math.floor(g.next() * r.d.people.length)],
        k = g.next(),
        pair = r.d.pair,
        two = r.d.people
          .slice(0, 2)
          .map(x => x.id)
          .sort()
          .join();
      if (k < 0.25) r.join(key(n), `P${n}`, true, now);
      else if (!p) continue;
      else if (k < 0.32) r.apart(p.id, g.next() < 0.6, now);
      else if (k < 0.4) r.away(p.id, now);
      else if (k < 0.48) r.leave(p.id, now);
      else if (k < 0.65) r.ready(p.id, pair);
      else if (k < 0.8) r.started(p.id, pair);
      else r.over(p.id, pair, g.next() < 0.5, now);
      assert.ok(r.next(now) > now);
      if (g.next() < 0.5) r.tick(now);
      const l = r.d.people;
      assert.equal(new Set(l.map(x => x.id)).size, l.length);
      assert.equal(new Set(l.map(x => x.key)).size, l.length);
      assert.ok(l.length <= MOST.lobby);
      if (l.length > 1)
        assert.equal(
          r.d.pair !== pair,
          two !==
            l
              .slice(0, 2)
              .map(x => x.id)
              .sort()
              .join(),
          'a new pair always gets a new number',
        );
    }
    // Left alone, whoever is there gets to play.
    for (let i = 0; i < 5; i++) {
      now = r.next(now) + 0.1;
      r.tick(now);
    }
    const here = r.d.people.filter(x => x.here && !x.apart);
    if (here.length > 2) assert.ok(r.d.people[0]!.here && r.d.people[1]!.here, `seed ${seed}: ${JSON.stringify(r.d.people)}`);
  }
});
test('whoever gets stuck can ask for a new beginning, but only together with somebody who is there', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    [a, b, c] = ['Ann', 'Bob', 'Cat'].map(n => get(r, n).id) as [string, string, string],
    was = r.d.meet,
    pair = r.d.pair;
  assert.ok(r.again(a));
  assert.equal(r.d.meet, was + 1);
  assert.equal(r.d.pair, pair, 'the same two, the same match');
  assert.equal(r.again(c), false);
  r.away(b, 5);
  assert.equal(r.again(a), false);
  assert.equal(r.d.meet, was + 1);
});

test('points to win: only whoever is in control, only 3, 5 or 7, and the running match keeps its own', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    a = get(r, 'Ann').id,
    b = get(r, 'Bob').id;
  assert.deepEqual([r.view(a).to, r.view(a).plays], [5, 5]);
  assert.ok(!r.furnish(b, { points: 3 }));
  for (const points of [1, 4, 9, '3', null, {}]) assert.ok(!r.furnish(a, { points }));
  r.started(a, r.d.pair, { points: 5 });
  assert.ok(r.furnish(a, { points: 3 }));
  assert.deepEqual([r.view(b).to, r.view(b).plays], [3, 5]);
  r.started(a, r.d.pair, { n: 1, points: 3 });
  assert.equal(r.view(b).plays, 3);
  r.started(a, r.d.pair, { n: 2, points: 99 });
  assert.equal(r.view(b).plays, 5);
});
test('control goes to somebody who is there, from whoever has it, and then they have it alone', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    [a, b, c] = ['Ann', 'Bob', 'Cat'].map(n => get(r, n).id) as [string, string, string];
  assert.ok(!r.handOver(b, b) && !r.handOver(b, c) && !r.handOver(a, a) && !r.handOver(a, 'p9') && !r.handOver(a, ''));
  r.away(c, 5);
  assert.ok(!r.handOver(a, c), 'nobody is there to take it');
  assert.ok(r.handOver(a, b));
  assert.equal(r.view(a).host, b);
  assert.ok(!r.furnish(a, { arena: 'beach' }) && r.furnish(b, { arena: 'beach' }));
  assert.ok(!r.handOver(a, a));
  r.leave(b, 9);
  assert.equal(r.view(a).host, a, 'when they leave, somebody else has it');
  const s = new Room('random');
  s.join(key(1), 'x', true, 0);
  s.join(key(2), 'y', true, 0);
  assert.ok(!s.handOver('p1', 'p2'));
});
test('Respect: between the two who have just played, once each, and told until it is booked', () => {
  const r = lobby('Ann', 'Bob', 'Cat'),
    [a, b, c] = ['Ann', 'Bob', 'Cat'].map(n => get(r, n).id) as [string, string, string];
  assert.ok(!r.respect(a, 1, 50), 'nobody has played');
  match(r, 'Ann');
  assert.ok(!r.respect(c, 1, 50) && !r.respect(a, 2, 50) && !r.respect(a, '1', 50));
  assert.ok(r.respect(a, 1, 50));
  assert.ok(!r.respect(a, 1, 51), 'twice');
  assert.deepEqual([r.view(a).thanked, r.view(b).thanked], [1, 0]);
  const t = r.view(b).thanks;
  assert.deepEqual(
    t.map(x => x.name),
    ['Ann'],
  );
  assert.equal(r.view(c).thanks.length, 0);
  assert.ok(!r.took(a, t[0]!.id) && !r.took(b, 'x'));
  // Somebody else plays now, the line breaks and the place forgets everything but what it has written down.
  r.away(b, 60);
  const s = new Room('lobby', JSON.parse(JSON.stringify(r.d)));
  s.join(key(1), 'Bob', false, 70);
  assert.equal(s.view(b).thanks[0]!.id, t[0]!.id);
  assert.ok(s.took(b, t[0]!.id));
  assert.ok(!s.took(b, t[0]!.id));
  assert.equal(s.view(b).thanks.length, 0);
  assert.ok(!s.respect(a, 1, 99), 'booked is not forgotten');
  assert.ok(s.respect(b, 1, 99), 'and the other one may still give theirs');
  match(s, 'Cat');
  assert.ok(!s.respect(b, 1, 120), 'too late, the next match is over');
  assert.equal(s.view(a).thanks.length, 1, 'but what was given stays until it is booked');
  s.leave(a, 130);
  assert.ok((s.d.thanks ?? []).every(x => x.to !== a));
});
test('the name of a pet: in lobbies only, short, and a game without one is fine', () => {
  const r = new Room('lobby');
  r.join(key(1), 'Ann', true, 0, { look: 'hero', hand: 1, pet: '  Sir   Hops a lot and more ' });
  r.join(key(2), 'Bob', false, 0, { look: 'hero', hand: 1 });
  assert.deepEqual(
    r.view('p1').people.map(p => p.pet),
    ['Sir Hops a l', ''],
  );
  assert.ok(r.wear('p1', { look: 'hero', hand: 1, pet: 'Rex' }));
  assert.equal(r.view('p2').people[0]!.pet, 'Rex');
  const s = new Room('random');
  s.join(key(1), 'x', true, 0, { look: 'hero', hand: 1, pet: 'Rex' });
  assert.equal(s.view('p1').people[0]!.pet, '');
});
test('what the meeting place says about points, Respect and pets is checked, and may be missing', () => {
  const old = hear({ room: 'state', people: [{ id: 'p1' }] });
  assert.ok(old?.room === 'state');
  assert.deepEqual([old.to, old.plays, old.thanks, old.thanked, old.people[0]!.pet], [5, 5, [], 0, '']);
  const odd = hear({
    room: 'state',
    people: [{ pet: 'x'.repeat(99) }],
    to: 4,
    plays: '7',
    thanks: [1, { id: 7 }, { id: 'a', name: 'Ann' }],
    thanked: 2,
  });
  assert.ok(odd?.room === 'state');
  assert.deepEqual([odd.to, odd.plays, odd.thanks, odd.thanked, odd.people[0]!.pet.length], [5, 5, [{ id: 'a', name: 'Ann' }], 2, 12]);
});
