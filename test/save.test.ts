import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS, elsewhere, load, parse, store, wipe } from '../src/app/save.ts';
import { newMe, standing } from '../src/profile.ts';
import { PLAIN, idOf, put, read as wear, write } from '../src/wardrobe.ts';

const disk = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  },
  configurable: true,
});
const read = (v: unknown) => {
  disk.clear();
  disk.set('pongerchamps', typeof v === 'string' ? v : JSON.stringify(v));
  return load();
};

test('progress and settings survive closing the game', () => {
  disk.clear();
  const s = load();
  assert.deepEqual(s.settings, DEFAULTS);
  assert.equal(s.learned, false);
  s.stars['gramps'] = 3;
  s.told.park = true;
  s.best = 41;
  s.lag = 0.08;
  s.racket = 'gramps';
  s.learned = true;
  s.settings.level = 'pro';
  s.settings.music = 0;
  s.me.xp = 777;
  s.me.coins = 60;
  s.me.style = 11;
  s.me.own.push('cap');
  s.outfit = write(put(put(PLAIN, 'racket', 'gramps'), 'head', 'cap'));
  store(s);
  assert.deepEqual(load(), s);
});
test('records of the endless rally survive, one set per difficulty, and junk in them does not', () => {
  disk.clear();
  const s = load();
  assert.deepEqual(s.runs, {});
  assert.equal(s.played, 0);
  s.runs.normal = { score: 12345, returns: 60, streak: 31, mult: 7, beaten: 8 };
  s.runs.easy = { score: 5, returns: 1, streak: 1, mult: 1, beaten: 0 };
  s.played = 4;
  s.seen.high = 2;
  store(s);
  assert.equal(load().me.life.row, 31, 'the longest streak is older than the title for it');
  s.me.life.row = 31;
  assert.deepEqual(load(), s);
  for (const runs of ['x', 7, null, [], { normal: null }, { normal: 3 }, { nobody: { score: 9 } }])
    assert.deepEqual(read({ runs }).runs, {});
  assert.deepEqual(read({ runs: { pro: { score: 'many', returns: -4, mult: 0, beaten: 2.4 } } }).runs, {
    pro: { score: 0, returns: 0, streak: 0, mult: 1, beaten: 2 },
  });
  assert.deepEqual(read({ seen: 'x' }).seen, { high: 0, short: 0, zone: 0, trick: 0, turn: 0, snake: 0, serve: 0 });
  assert.equal(read({ seen: { high: 3, short: 'x' } }).seen.high, 3);
  assert.equal(read({ seen: { high: 3, trick: 'x' } }).seen.trick, 0);
  assert.deepEqual(read({ best: 41 }).runs, {});
  assert.equal(read({ best: 41 }).best, 41); // from before there were scores
});
test('a broken, old or tampered file never stops the game', () => {
  for (const junk of [
    '',
    '{',
    'null',
    '[]',
    '7',
    '"x"',
    { settings: null },
    { settings: 5, stars: 'x', best: 'many', lag: null, racket: 9 },
    { stars: { gramps: 'three' } },
  ]) {
    const s = read(junk);
    assert.deepEqual(s.settings, DEFAULTS);
    assert.deepEqual(s.stars, {});
    assert.equal(s.best, 0);
    assert.equal(s.lag, 0.055);
  }
  const s = read({
    settings: { level: 'impossible', tilt: 7, sound: 40, music: -3, buzz: 'yes', calm: true, constructor: 'x', nonsense: 1 },
    stars: { polly: 99, chip: -4 },
    best: 1e99,
    lag: 5,
  });
  assert.deepEqual(s.settings, { ...DEFAULTS, sound: 1, music: 0, calm: true });
  assert.deepEqual(s.stars, { polly: 3, chip: 0 });
  assert.equal(s.best, 1e6);
  assert.equal(s.lag, 0.14);
});
test('a file from an older version keeps what it has and gets the rest from the defaults', () => {
  const s = read({ settings: { hand: 'left' }, stars: { gramps: 1 } });
  assert.deepEqual(s.settings, { ...DEFAULTS, hand: 'left' });
  assert.equal(s.stars['gramps'], 1);
  assert.equal(s.racket, 'hero');
  assert.equal(s.outfit, write(PLAIN));
  assert.equal(s.me.xp, 30);
  assert.deepEqual(s.pins, [100, 101, 103, 105]);
  assert.deepEqual(read({ pins: [0, 91, 100, 5] }).pins, [0, 91, 100, 5]);
  for (const pins of [[0, 0, 1, 2], [1, 2, 3], [20, 1, 2, 3], ['x', 1, 2, 3], 'x', [777, 1, 2, 3]])
    assert.deepEqual(read({ pins }).pins, [100, 101, 103, 105], 'junk, or a phrase, which has no picture');
  assert.equal(s.settings.chat, true, 'emotes are on for everybody who has played before');
  assert.equal(read({ settings: { chat: false } }).settings.chat, false);
  assert.equal(read({ settings: { chat: 'no' } }).settings.chat, true);
});
test('whoever played before there was a locker keeps their racket and starts higher, but only once', () => {
  const s = read({ racket: 'polly', stars: { gramps: 3, polly: 2 }, learned: true, played: 12 });
  assert.equal(idOf(wear(s.outfit).outfit, 'racket'), 'polly');
  assert.equal(s.me.xp, 60 + 5 * 30 + 12 * 12);
  assert.equal(standing(s.me.xp).n, 2);
  assert.equal(s.me.coins, 40);
  s.stars['chip'] = 3;
  store(s);
  assert.equal(load().me.xp, s.me.xp);
  assert.deepEqual(read({}).me, newMe());
  assert.equal(read({ outfit: 'junk', racket: 'polly' }).outfit, write(PLAIN));
  assert.equal(read({ outfit: 7, racket: 'nobody' }).outfit, write(PLAIN));
  assert.deepEqual(read({ me: 'x' }).me, newMe());
});
test('Gramps comes to whoever has not won on the tour yet, and a champion from before gets the ceremony', () => {
  assert.deepEqual(read({}).told, { park: false, crown: false });
  assert.deepEqual(read({ stars: { gramps: 1 } }).told, { park: true, crown: false });
  assert.deepEqual(read({ stars: { gramps: 0 }, told: { park: 'yes' } }).told, { park: false, crown: false });
  const s = read({ stars: { grand: 2 }, told: { park: true, crown: true } });
  assert.deepEqual(s.told, { park: true, crown: true });
  store(s);
  assert.deepEqual(load().told, s.told);
});
test('several tabs: what another one has saved is noticed, and neither an older nor a newer game destroys anything', () => {
  disk.clear();
  const s = load();
  assert.ok(!elsewhere(), 'nothing there yet');
  s.me.xp = 900;
  s.me.coins = 55;
  s.me.style = 8;
  s.me.own.push('comet');
  s.outfit = write(put(PLAIN, 'trail', 'comet'));
  store(s);
  assert.ok(!elsewhere(), 'that was this one');
  // Another tab of this version.
  const other = JSON.parse(disk.get('pongerchamps')!);
  other.me.xp = 1000;
  disk.set('pongerchamps', JSON.stringify(other));
  assert.ok(elsewhere());
  assert.equal(load().me.xp, 1000);
  assert.ok(!elsewhere());
  // A tab from before there was a locker writes only what it knows.
  store({ ...s, me: { ...s.me, xp: 1000 } });
  const { me: _, outfit: __, ...old } = JSON.parse(disk.get('pongerchamps')!);
  disk.set('pongerchamps', JSON.stringify({ ...old, best: 77 }));
  assert.ok(elsewhere());
  const back = load();
  assert.deepEqual([back.best, back.me.xp, back.me.coins, back.me.style, back.me.own, back.outfit], [77, 1000, 55, 8, ['comet'], s.outfit]);
  // A newer game has put something in there: it stays.
  disk.set('pongerchamps', JSON.stringify({ ...back, pets: ['cat'] }));
  const l = load();
  assert.ok(!('pets' in l));
  l.best = 78;
  store(l);
  assert.deepEqual(JSON.parse(disk.get('pongerchamps')!).pets, ['cat']);
  assert.equal(load().best, 78);
  // From before there were coins: the points become coins, and a tenth of them comes on top as style points, once.
  const was = read({ learned: true, me: { xp: 900, style: 486, own: ['cap'], day: {}, seen: 3 } });
  assert.deepEqual([was.me.coins, was.me.style], [486, 48]);
  was.me.coins = 5000;
  store(was);
  assert.deepEqual([load().me.coins, load().me.style], [5000, 48]);
  // Somebody has cleared the storage while the game is open: what it remembers is not thrown away.
  disk.clear();
  assert.ok(!elsewhere());
});
test('a file that was cut off takes nothing with it, because there is a second one', () => {
  disk.clear();
  const s = load();
  s.stars.gramps = 3;
  s.runs.normal = { score: 900, returns: 40, streak: 12, mult: 3, beaten: 2 };
  s.name = 'Anna';
  s.settings.hand = 'left';
  assert.equal(store(s), true);
  const good = disk.get('pongerchamps')!,
    all = load();
  assert.equal(all.stars.gramps, 3);
  for (let i = 0; i < good.length; i += 7) {
    disk.set('pongerchamps', good.slice(0, i));
    assert.deepEqual(load(), all);
  }
  store(s);
  assert.ok(!elsewhere());
  assert.equal(disk.get('pongerchamps'), good, 'whole again');
  disk.delete('pongerchamps.safe');
  disk.set('pongerchamps', good.slice(0, 50));
  assert.deepEqual(load().stars, {}, 'from before there was a second one: as it always was');
});
test('a phone that refuses to save says so', () => {
  const was = localStorage.setItem;
  localStorage.setItem = () => {
    throw new Error('full');
  };
  try {
    assert.equal(store(load()), false);
  } finally {
    localStorage.setItem = was;
  }
});
test('starting over leaves nothing behind, not even in the spare copies', () => {
  disk.clear();
  const s = parse(null);
  s.me.xp = 5000;
  s.stars.gramps = 3;
  s.desk = 'a'.repeat(32);
  s.pals = true;
  s.name = 'Ann';
  store(s);
  disk.set('pongerchamps-runs', '[]');
  disk.set('pongerchamps-seat', 'x');
  disk.set('another-game', 'stays');
  wipe();
  assert.deepEqual(load(), parse(null));
  for (const [k, v] of disk) assert.ok(k === 'another-game' || !/gramps|Ann|aaaa|5000/.test(v), k);
  assert.ok(!disk.has('pongerchamps-seat') && !disk.has('pongerchamps-runs') && disk.has('another-game'));
  disk.set('pongerchamps', '{broken');
  assert.equal(load().me.xp, 0);
});
